import { LibrarySearch } from '../LibraryControls';
import type { UserKpi } from './user-kpi-api';
import type { CatalogueKpi } from './catalogue-charts';
import React, { useState } from 'react';
import { Plus, GripVertical, ChartNoAxesCombined, Copy, Trash2, Layers, Star, ChartLine, ChartPie, CircleDot, Gauge, Hash, ChartColumn, Table2, SlidersHorizontal, ArrowUp, ArrowDown, Pencil, ChartArea, ChartScatter, Spline, Activity, Clock3, Axis3D, Palette, Eye, EyeOff, Check } from 'lucide-react';
import ActionMenu from './ActionMenu';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { KpiCheck, KpiSection, SearchChoice } from './KpiControls';
import { Button } from '@/components/ui/button';
import { TreeBranch, TreeLeaf } from './WorkspaceTree';
import TimeRangeSelector from './TimeRangeSelector';
import { AGGREGATIONS, type TemporalAggregation } from './temporal-aggregation';
import { NETWORK_KPIS, NETWORK_KPI_FAVORITES_KEY } from './network-kpis';
import { accepts, graphColor, graphKinds, graphSeries, KPI_DRAG, newGraphId, numericXOptions, KPI_DIMENSIONS, SERIES_COLORS, type DimensionDisplay, type KpiDimension, unitFor, type AxisSide, type Graph, type GraphSeries } from './visual-graph';
import type { TimeRange } from './time-range';

type T=(text:string)=>string;
export function GraphResources({t,english,onKpi,definitions=NETWORK_KPIS}:{t:T;english:boolean;definitions?:readonly CatalogueKpi[] | undefined;onKpi?:((kpi:string)=>void)|undefined}) {
  const [query,setQuery]=useState('');
  const [family,setFamily]=useState('');
  const displayed=definitions.filter(k=>(!family||k.group===family)&&(english?k.en??k.name:k.name).toLowerCase().includes(query.trim().toLowerCase()));
  const [favorites]=useState<string[]>(()=>{
    try {
      const value:unknown=JSON.parse(localStorage.getItem(NETWORK_KPI_FAVORITES_KEY)??'[]');
      return Array.isArray(value)?value.filter((item):item is string=>typeof item==='string'):[];
    } catch { return []; }
  });
  const favoriteKpis=displayed.filter(k=>favorites.includes(k.id));
  const rows=(items:typeof displayed)=>items.map(k=>{
    const label=english?k.en??k.name:k.name;
    return <TreeLeaf key={k.id} label={label} accessibleLabel={label} detail={k.unit} icon={ChartNoAxesCombined} onSelect={onKpi?()=>onKpi(k.id):undefined}
      onDragStart={onKpi?event=>{event.dataTransfer.setData(KPI_DRAG,k.id);event.dataTransfer.effectAllowed='copy';}:undefined}
      action={onKpi&&<Button type="button" variant="ghost" size="icon" className="kpi-tree-action" aria-label={t('Ajouter')+' '+label} onClick={()=>onKpi(k.id)}><Plus size={14}/></Button>}/>;
  });
  const families=[...new Set(definitions.map(k=>k.group))].filter(group=>group!=='mine'&&group!=='shared');
  return <div className="kpi-tree-resources">
    <div className="query-filter-toolbar kpi-sidebar-filters-shared">
      <LibrarySearch value={query} onChange={setQuery} label={t('Rechercher un KPI')} placeholder={t('Rechercher un KPI…')} clear={t('Effacer la recherche')}/>
      <select className="kpi-control" aria-label={t('Technologie ou famille KPI')} value={family} onChange={event=>setFamily(event.target.value)}><option value="">{t('Toutes technologies')}</option>{families.map(group=><option key={group} value={group}>{t(group)}</option>)}</select>
    </div>
    <div className="kpi-tree-scroll scroll-thin">
      <TreeBranch label={t('KPI système')} count={displayed.filter(k=>k.group!=='mine'&&k.group!=='shared').length} initialOpen forceOpen={!!query} icon={Layers}>
        {[...new Set(displayed.map(k=>k.group))].filter(group=>group!=='mine'&&group!=='shared').map(group=>{const items=displayed.filter(k=>k.group===group);return <TreeBranch key={group} label={t(group)} count={items.length} initialOpen forceOpen={!!query}>{rows(items)}</TreeBranch>;})}
      </TreeBranch>
      {(['mine','shared'] as const).map(group=>{const items=displayed.filter(k=>k.group===group);return <TreeBranch key={group} label={t(group==='mine'?'Mes KPI':'KPI partagés')} count={items.length} initialOpen forceOpen={!!query}>{rows(items)}</TreeBranch>;})}
      <TreeBranch label={t('Favoris')} count={favoriteKpis.length} icon={Star}>{rows(favoriteKpis)}</TreeBranch>
    </div></div>;
}

const seriesHex=['#0E7490','#D97706','#8B5CF6','#2563EB','#15803D','#64748B'] as const;
const seriesColorNames=['POLARIS','Amber','Violet','Blue','Green','Slate'] as const;

function SeriesColor({value,onChange,label}:{value:string;onChange:(value:string)=>void;label:string}) {
  const [draft,setDraft]=useState<{base:string;text:string}>();
  const resolved=value.startsWith('#')?value.toUpperCase():seriesHex[SERIES_COLORS.indexOf(value as typeof SERIES_COLORS[number])]??seriesHex[0];
  return <div className="kpi-form-row"><span>{label}</span><div className="kpi-color-swatches" role="group" aria-label={label}>
    {SERIES_COLORS.map((token,index)=><button type="button" key={token} title={seriesColorNames[index]} aria-label={seriesColorNames[index]}
      aria-pressed={resolved===seriesHex[index]} style={{background:graphColor(token)}} onClick={()=>{setDraft(undefined);onChange(token);}}>{resolved===seriesHex[index]&&<Check size={12} color="white" aria-hidden="true"/>}</button>)}
    <input type="color" aria-label={label} value={resolved} onChange={event=>{setDraft(undefined);onChange(event.target.value.toUpperCase());}}/>
    <input type="text" aria-label={label+' HEX'} maxLength={7} value={draft?.base===value?draft.text:resolved}
      onBlur={()=>setDraft(undefined)} onChange={event=>{
        const text=event.target.value.toUpperCase();
        if(/^#[0-9A-F]{6}$/.test(text)){setDraft(undefined);onChange(text);}
        else setDraft({base:value,text});
      }} style={{width:'10ch'}}/>
  </div></div>;
}

const kinds={cartesian:'Cartesian',pie:'Pie',donut:'Donut',card:'Single Value',gauge:'Gauge',table:'Table',histogram:'Histogram'} as const;
const seriesModes={line:'Line',bar:'Vertical bars',points:'Scatter',area:'Area','line-points':'Line + Points','area-points':'Area + Points',step:'Step line'} as const;
const seriesIcons={line:ChartLine,bar:ChartColumn,points:ChartScatter,area:ChartArea,'line-points':Spline,'area-points':ChartNoAxesCombined,step:Activity};
const dimensionModes:Record<DimensionDisplay,[string,string]>={
  line:['Line','Courbe'],'line-points':['Line with points','Courbe avec points'],area:['Area','Aire'],
  'stacked-area':['Stacked area','Aire empilée'],'grouped-bars':['Grouped bars','Barres groupées'],
  'stacked-bars':['Stacked bars','Barres empilées'],'percent-bars':['100% stacked bars','Barres empilées à 100 %'],
  table:['Table','Tableau'],
};
const dimensionLabels:Record<KpiDimension,[string,string]>={
  cause:['Cause','Cause'],cell_id:['Cell ID','Identifiant de cellule'],
  registration_type:['Registration type','Type d’enregistrement'],attach_type:['Attach type','Type d’attachement'],
  update_type:['Update type','Type de mise à jour'],rrc_establishment_cause:['RRC establishment cause','Cause d’établissement RRC'],
  pdu_session_type:['PDU session type','Type de session PDU'],
};
const kindIcons={cartesian:ChartLine,pie:ChartPie,donut:CircleDot,card:Hash,gauge:Gauge,histogram:ChartColumn,table:Table2};
const tabIcons={Data:Clock3,Display:Palette,Axes:Axis3D,Series:SlidersHorizontal};
const seriesDrag='application/x-polaris-series';
const settingsFrench:Record<string,string>={
  Color:'Couleur',Visualization:'Visualisation',Axis:'Axe', 'Y Left':'Y gauche', 'Y Right':'Y droit',
  Opacity:'Opacité','Line style':'Style du trait','Line width':'Épaisseur du trait','Point size':'Taille des points',
  'Point shape':'Forme des points','Bar width':'Largeur des barres','Date format':'Format de date',
  'Tick count':'Graduations',Labels:'Libellés','Axis title':'Titre de l’axe',Decimals:'Décimales',
  Logarithmic:'Logarithmique',Threshold:'Seuil','Threshold value':'Valeur du seuil',Label:'Libellé',
  Background:'Arrière-plan',Title:'Titre',Legend:'Légende',Grid:'Grille',Tooltip:'Infobulle',
  Cartesian:'Cartésien',Pie:'Secteurs',Donut:'Anneau','Single Value':'Valeur unique',Gauge:'Jauge',Histogram:'Histogramme',Table:'Tableau',
  Line:'Courbe','Vertical bars':'Barres verticales',Scatter:'Nuage de points',Area:'Aire','Line + Points':'Courbe avec points',
  'Area + Points':'Aire avec points','Step line':'Courbe en escalier','Reset color':'Rétablir la couleur',
  'Fill color':'Couleur du remplissage','Fill opacity':'Opacité du remplissage','Area border':'Contour de l’aire',
  'Stack compatible bars':'Empiler les barres compatibles','Maximum bar width':'Largeur maximale des barres','Bar radius':'Arrondi des barres','Bar labels':'Valeurs des barres',
  'Cause categories':'Catégories de causes','Numeric KPI':'KPI numérique','Common time buckets':'Tranches temporelles communes','X-axis source':'Source de l’axe X','Timestamp':'Horodatage','Distribution intervals':'Classes de distribution',
  'Category order':'Ordre des catégories','Observed order':'Ordre observé',Alphabetical:'Alphabétique','Number of bins':'Nombre de classes','Bin width':'Largeur des classes','Frequency percentage':'Fréquence en pourcentage',
};
export default function GraphSettings({definitions=NETWORK_KPIS,userKpis=[],graph,title,range,aggregation,now,english,dashboard=false,t:translate,onGraph,onTitle,onTimeValidity}:{definitions?:readonly CatalogueKpi[] | undefined;userKpis?:readonly UserKpi[];graph:Graph;title:string;range:TimeRange;aggregation:TemporalAggregation;now:number;english:boolean;dashboard?:boolean;t:T;onGraph:(g:Graph)=>void;onTitle:(s:string)=>void;onTimeValidity:(valid:boolean)=>void}) {
  const t=(value:string)=>english?translate(value):settingsFrench[value]??translate(value);
  const choice=(label:string,value:string,items:readonly {value:string;label:string;disabled?:boolean}[],onChange:(value:string)=>void)=>
    <div className="kpi-form-row"><span>{label}</span><SearchChoice label={label} value={value} options={items} onChange={onChange} english={english}/></div>;
  const [manualAxes,setManualAxes]=useState<AxisSide[]>([]);
  const [tab,setTab]=useState<keyof typeof tabIcons>('Data');
  const [active,setActive]=useState<string>();
  const series=graph.series.find(s=>s.id===active);
  const xOptions=numericXOptions(graph);
  const scatterX=graph.kind==='cartesian'&&!!graph.xSeries;
  const grouping=graph.dimensions??[];
  const groupingKpi=graph.series.length===1?userKpis.find(kpi=>'user:'+kpi.id===graph.series[0]?.kpi):undefined;
  const canGroup=groupingKpi?.count==='messages'&&!groupingKpi.divided_by;
  const showSeriesType=!grouping.length&&graph.kind==='cartesian'&&series?.id!==graph.xSeries;
  const set=(change:Partial<Graph>)=>{
    const next={...graph,...change};
    if(change.time||change.aggregation)delete next.legacyStep;
    if(next.series.length!==1){
      delete next.dimensions;
      delete next.dimensionDisplay;
    }
    if(next.kind!=='cartesian'||!next.series.some(item=>item.id===next.xSeries)||next.series.length<2)delete next.xSeries;
    onGraph(next);
  };
  const update=(change:Partial<GraphSeries>)=>{if(series)set({series:graph.series.map(s=>s.id===series.id?{...s,...change}:s)});};
  const moveSeries=(from:string,to:string)=>{
    const fromIndex=graph.series.findIndex(item=>item.id===from),toIndex=graph.series.findIndex(item=>item.id===to);
    if(fromIndex<0||toIndex<0||fromIndex===toIndex)return;
    const items=[...graph.series], item=items.splice(fromIndex,1)[0];if(item){items.splice(toIndex,0,item);set({series:items});}
  };
  return <><div className="visual-settings-tabs" aria-label={t('Graph Settings')}>{(['Data','Display','Axes','Series'] as const).map(name=><button type="button" key={name} onClick={()=>setTab(name)} aria-pressed={tab===name}>{React.createElement(tabIcons[name],{size:14,'aria-hidden':true})}{(english?name:{Data:'Données',Display:'Affichage',Axes:'Axes',Series:'Séries'}[name])}</button>)}</div>
    <div className="visual-settings-scroll">
    <div hidden={tab!=='Data'}>
      <SearchChoice value="" label={t('Ajouter une série')} placeholder={t('Ajouter une série')} english={english} disabled={graph.series.length>=12} options={definitions.map(kpi=>({
        value:kpi.id,label:(english?kpi.en??kpi.name:kpi.name)+(kpi.unit?' · '+kpi.unit:''),
        disabled:!accepts(graph,kpi.id,'left',undefined,definitions)&&!accepts(graph,kpi.id,'right',undefined,definitions),
      }))} onChange={kpi=>{
        const axis=accepts(graph,kpi,'left',undefined,definitions)?'left':accepts(graph,kpi,'right',undefined,definitions)?'right':undefined;
        if(!axis)return;
        const item=graphSeries(kpi,graph.series.length,axis);
        if(scatterX)item.kind='points';
        const next={...graph,series:[...graph.series,item]};
        const compatible=graphKinds(next,definitions);
        set({series:next.series,kind:compatible.includes(next.kind)?next.kind:compatible[0]!});
        setActive(item.id);
      }}/>
      <TimeRangeSelector inline value={range} aggregation={aggregation} onDraftValidity={onTimeValidity}
        onChange={(time,interval)=>set({time,aggregation:interval})} now={now} english={english}/>
      {choice(english?'Automatic refresh':'Actualisation automatique',String(graph.refreshSeconds??0),[
        {value:'0',label:english?'Off':'Désactivée'},{value:'60',label:'60 s'},{value:'300',label:'5 min'},
      ],value=>{const next={...graph};if(value==='0')delete next.refreshSeconds;else next.refreshSeconds=Number(value);onGraph(next);})}
      {canGroup&&<KpiSection title={t('Grouper par')} initialOpen>
        {KPI_DIMENSIONS.map(field=><KpiCheck key={field} checked={grouping.includes(field)}
          disabled={!grouping.includes(field)&&grouping.length>=2} onChange={checked=>{
            const dimensions=checked?[...grouping,field]:grouping.filter(item=>item!==field);
            if(dimensions.length)set({dimensions,kind:'cartesian'});
            else{
              const {dimensions:_dimensions,dimensionDisplay:_display,...next}=graph;
              onGraph(next);
            }
          }}>{dimensionLabels[field][english?0:1]}</KpiCheck>)}
      </KpiSection>}
      {userKpis.filter(kpi=>graph.series.some(item=>item.kpi==='user:'+kpi.id)).map(kpi=><KpiSection key={kpi.id} title={kpi.name}>
        <dl className="dashboard-kpi-source">
          <dt>{t('Dimensions')}</dt><dd>{[kpi.interface,kpi.message,kpi.attribute].filter(Boolean).join(' · ')}</dd>
          {kpi.attribute&&<><dt>{t('Filtres du KPI')}</dt><dd>{kpi.values?.join(', ')??t('Toutes les valeurs')}</dd></>}
          <dt>{t('Grouper par')}</dt><dd>{kpi.group_by==='value'?kpi.attribute:t('Aucun')}</dd>
        </dl>
      </KpiSection>)}
    </div>
    {tab==='Series'&&<>
      {graph.series.map((s,index)=><React.Fragment key={s.id}><div className="visual-series-row" draggable onDragStart={event=>event.dataTransfer.setData(seriesDrag,s.id)} onDragOver={event=>{if(event.dataTransfer.types.includes(seriesDrag))event.preventDefault();}} onDrop={event=>{event.preventDefault();moveSeries(event.dataTransfer.getData(seriesDrag),s.id);}}>
        <GripVertical size={13}/><span className="visual-color-swatch" style={{background:graphColor(s.color)}} aria-hidden="true"/>
        <button type="button" aria-expanded={series?.id===s.id} onClick={()=>setActive(series?.id===s.id?undefined:s.id)}>{s.alias||(english?definitions.find(k=>k.id===s.kpi)?.en:undefined)||definitions.find(k=>k.id===s.kpi)?.name||s.kpi}</button>
        <span className="visual-series-mode">{t(seriesModes[s.kind])} · {s.axis==='left'?t('Y gauche'):t('Y droit')}</span>
        <Button type="button" size="icon" variant="ghost" aria-label={t('Visible')} aria-pressed={s.visible} onClick={()=>set({series:graph.series.map(item=>item.id===s.id?{...item,visible:!item.visible}:item)})}>{s.visible?<Eye/>:<EyeOff/>}</Button>
        <ActionMenu label={t('Actions de la série')}>
          <DropdownMenuItem onSelect={()=>setActive(s.id)}><SlidersHorizontal/>{english?'Settings':'Réglages'}</DropdownMenuItem>
          <DropdownMenuItem onSelect={()=>{setActive(s.id);requestAnimationFrame(()=>document.getElementById('series-alias-'+s.id)?.focus());}}><Pencil/>{t('Renommer')}</DropdownMenuItem>
          <DropdownMenuItem disabled={index===0} onSelect={()=>moveSeries(s.id,graph.series[index-1]!.id)}><ArrowUp/>{english?'Move up':'Monter'}</DropdownMenuItem>
          <DropdownMenuItem disabled={index===graph.series.length-1} onSelect={()=>moveSeries(s.id,graph.series[index+1]!.id)}><ArrowDown/>{english?'Move down':'Descendre'}</DropdownMenuItem>
          <DropdownMenuItem disabled={graph.series.length>=12||!!grouping.length||s.kpi==='kpi.causes.top'} onSelect={()=>{const copy={...s,id:newGraphId()};set({series:[...graph.series,copy],kind:'cartesian'});setActive(copy.id);}}><Copy/>{t('Dupliquer')}</DropdownMenuItem>
          <DropdownMenuItem onSelect={()=>{const next={...graph,series:graph.series.filter(item=>item.id!==s.id)};const compatible=graphKinds(next,definitions);set({series:next.series,kind:compatible.includes(next.kind)?next.kind:compatible[0]!});if(active===s.id)setActive(undefined);}}><Trash2/>{t('Retirer')}</DropdownMenuItem>
        </ActionMenu>
      </div>
      {series?.id===s.id&&<fieldset>
        <label>{t('Alias')}<input id={'series-alias-'+series.id} value={series.alias} maxLength={60} onChange={e=>update({alias:e.target.value})}/></label>
        <SeriesColor key={series.id} label={t('Color')} value={series.color} onChange={color=>update({color})}/>
        <Button type="button" variant="ghost" size="sm" onClick={()=>update({color:SERIES_COLORS[graph.series.indexOf(series)%SERIES_COLORS.length]!})}>{t('Reset color')}</Button>
        <div className="kpi-form-row"><span>{t('Visualization')}</span><SearchChoice label={t('Visualization')} value={series.kind} disabled={!showSeriesType} english={english} options={Object.entries(seriesModes).map(([value,label])=>{const Icon=seriesIcons[value as keyof typeof seriesIcons];return {value,label:t(label),disabled:scatterX&&value!=='points',icon:<Icon size={14} aria-hidden="true"/>};})} onChange={value=>update({kind:value as GraphSeries['kind']})}/></div>
        {series.id!==graph.xSeries&&choice(t('Axis'),series.axis,(['left','right'] as const).map(value=>({value,label:t(value==='left'?'Y Left':'Y Right'),disabled:!accepts(graph,series.kpi,value,series.id,definitions)})),value=>update({axis:value as AxisSide}))}
        {showSeriesType&&(['line','line-points','area','area-points'] as const).some(kind=>kind===series.kind)&&
          <KpiCheck checked={series.kind.endsWith('-points')} onChange={value=>{
            const area=series.kind.startsWith('area');
            update({kind:area?(value?'area-points':'area'):(value?'line-points':'line')});
          }}>{english?'Show points':'Afficher les points'}</KpiCheck>}
        <KpiSection title={t('Options avancées')}>
        {series.kpi!=='kpi.causes.top'&&<label>{t('Agrégation temporelle')}<select value={series.aggregation??''} onChange={event=>{
          if(event.target.value)update({aggregation:event.target.value as TemporalAggregation});
          else {const {aggregation:_previous,...keep}=series;set({series:graph.series.map(item=>item.id===series.id?keep:item)});}
        }}><option value="">{t('Graphique')}</option>{AGGREGATIONS.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>}
        <label>{t('Opacity')}<input type="number" min={0.05} max={1} step={0.05} value={series.opacity} onChange={e=>{const value=e.target.valueAsNumber;if(value>=.05&&value<=1)update({opacity:value});}}/></label>
        {series.kind!=='bar'&&series.kind!=='points'&&<><label>{t('Line style')}<select value={series.dash} onChange={e=>update({dash:e.target.value as GraphSeries['dash']})}>{['solid','dashed','dotted'].map(value=><option key={value}>{value}</option>)}</select></label><label>{t('Line width')}<input type="number" min={1} max={6} step=".25" value={series.width} onChange={e=>{const value=e.target.valueAsNumber;if(value>=1&&value<=6)update({width:value});}}/></label></>}
        {(series.kind==='points'||series.kind==='line-points'||series.kind==='area-points')&&<><label>{t('Point size')}<input type="number" min={1} max={12} value={series.pointSize} onChange={e=>{const value=e.target.valueAsNumber;if(value>=1&&value<=12)update({pointSize:value});}}/></label><label>{t('Point shape')}<select value={series.pointShape} onChange={e=>update({pointShape:e.target.value as GraphSeries['pointShape']})}><option>circle</option><option>square</option></select></label></>}
        {(series.kind==='area'||series.kind==='area-points')&&<>
          <SeriesColor key={series.id+'-fill'} label={t('Fill color')} value={series.areaColor??series.color} onChange={areaColor=>update({areaColor})}/>
          <label>{t('Fill opacity')}<input type="number" min={0} max={1} step=".05" value={series.areaOpacity??.12} onChange={e=>{const n=e.target.valueAsNumber;if(n>=0&&n<=1)update({areaOpacity:n});}}/></label>
          <KpiCheck checked={series.areaBorder!==false} onChange={areaBorder=>update({areaBorder})}>{t('Area border')}</KpiCheck>
        </>}
        {series.kind==='bar'&&<>
          <label>{t('Maximum bar width')}<input type="number" min={2} max={80} value={series.maxBarWidth??''} onChange={e=>{const n=e.target.valueAsNumber;if(n>=2&&n<=80)update({maxBarWidth:n});else if(e.target.value===''){const {maxBarWidth:_,...rest}=series;set({series:graph.series.map(item=>item.id===series.id?rest:item)});}}}/></label>
          <label>{t('Bar radius')}<input type="number" min={0} max={12} step=".5" value={series.barRadius??2.5} onChange={e=>{const n=e.target.valueAsNumber;if(n>=0&&n<=12)update({barRadius:n});}}/></label>
          <KpiCheck checked={series.barLabels??false} onChange={barLabels=>update({barLabels})}>{t('Bar labels')}</KpiCheck>
        </>}
        {series.kind==='bar'&&<label>{t('Bar width')}<input type="number" min=".1" max="1" step=".05" value={series.barWidth} onChange={e=>{const value=e.target.valueAsNumber;if(value>=.1&&value<=1)update({barWidth:value});}}/></label>}
        </KpiSection>
      </fieldset>}
      </React.Fragment>)}
    </>}
    {tab==='Axes'&&(graph.kind==='cartesian'||graph.kind==='histogram')&&<>
      <KpiSection title={t('Axe X')}>
        {graph.kind==='cartesian'&&(xOptions.length>0||scatterX)
          ?choice(t('X-axis source'),graph.xSeries??'',[
            {value:'',label:t('Timestamp')},
            ...xOptions.map(item=>{
              const kpi=definitions.find(k=>k.id===item.kpi);
              return {value:item.id,label:t('Numeric KPI')+' · '+(item.alias||(english?kpi?.en:undefined)||kpi?.name||item.kpi)};
            }),
          ],value=>{
            if(value){
              set({xSeries:value,series:graph.series.map(item=>item.id===value?item:{...item,kind:'points'})});
            }else{
              const {xSeries:_previous,...next}=graph;
              onGraph(next);
            }
          })
          :<div className="kpi-form-row"><span>{t('X-axis source')}</span><span>{t(graph.kind==='histogram'?'Distribution intervals':graph.series[0]?.kpi==='kpi.causes.top'?'Cause categories':'Timestamp')}</span></div>}
        {scatterX&&<>
          <p className="text-xs text-muted-foreground">{t('Common time buckets')}</p>
          {(['xMin','xMax','xDecimals'] as const).map((field,index)=><label key={field}>{t(['Minimum','Maximum','Decimals'][index]!)}
            <input type="number" placeholder={t('Auto')} step={field==='xDecimals'?1:'any'} value={graph[field]??''} onChange={event=>{
              const next={...graph};
              const value=event.target.valueAsNumber;
              if(event.target.value==='')delete next[field];
              else if(Number.isFinite(value)&&(field!=='xDecimals'||Number.isInteger(value)&&value>=0&&value<=9))next[field]=value;
              onGraph(next);
            }}/>
          </label>)}
        </>}
        {graph.kind==='cartesian'&&graph.series[0]?.kpi==='kpi.causes.top'&&choice(t('Category order'),graph.xCategorySort??'observed',[
          {value:'observed',label:t('Observed order')},{value:'alphabetical',label:t('Alphabetical')},
        ],value=>set({xCategorySort:value as NonNullable<Graph['xCategorySort']>}))}
        <label>{t('Axis title')}<input maxLength={60} value={graph.xTitle??''} onChange={event=>set({xTitle:event.target.value})}/></label>
        {graph.kind==='histogram'&&<>
          {(['bins','width','min','max'] as const).map((field,index)=><label key={field}>{t(['Number of bins','Bin width','Minimum','Maximum'][index]!)}
            <input type="number" placeholder={t('Auto')} step={field==='bins'?1:'any'} value={graph.histogram?.[field]??''} onChange={event=>{
              const histogram={...graph.histogram};
              if(event.target.value==='')delete histogram[field];
              else if(Number.isFinite(event.target.valueAsNumber)){
                histogram[field]=event.target.valueAsNumber;
                if(field==='bins')delete histogram.width;
                if(field==='width')delete histogram.bins;
              }
              set({histogram});
            }}/>
          </label>)}
          <KpiCheck checked={graph.histogram?.percent??false} onChange={percent=>set({histogram:{...graph.histogram,percent}})}>{t('Frequency percentage')}</KpiCheck>
        </>}
        {graph.kind==='cartesian'&&<>
        {!scatterX&&graph.series[0]?.kpi!=='kpi.causes.top'&&choice(t('Date format'),graph.xFormat??'date-time',[{value:'date-time',label:t('Automatique')},{value:'time',label:t('Heure')}],xFormat=>set({xFormat:xFormat as 'date-time'|'time'}))}
        <label>{t('Tick count')}<input type="number" min={2} max={10} value={graph.xTicks??3} onChange={event=>{const n=event.target.valueAsNumber;if(Number.isInteger(n)&&n>=2&&n<=10)set({xTicks:n});}}/></label>
        <KpiCheck checked={graph.xLabels!==false} onChange={xLabels=>set({xLabels})}>{t('Labels')}</KpiCheck>
        </>}
      </KpiSection>
      {(['left','right'] as const).filter(side=>graph.kind==='cartesian'||side==='left').map(side=>{const a=graph.axes[side];const unit=unitFor(graph.series.find(s=>s.axis===side)?.kpi??'',definitions);const patch=(p:Partial<typeof a>)=>set({axes:{...graph.axes,[side]:{...a,...p}}});return <KpiSection key={side} title={t(side==='left'?'Y Left':'Y Right')+(unit?' · '+unit:'')}>
        <KpiCheck checked={a.enabled??(side==='left'||!!unit)} onChange={enabled=>patch({enabled})}>{t('Afficher l’axe')}</KpiCheck>
        <label>{t('Axis title')}<input value={a.title} maxLength={60} onChange={e=>patch({title:e.target.value})}/></label>
        <KpiCheck checked={a.min!=null||a.max!=null||manualAxes.includes(side)} onChange={on=>{setManualAxes(items=>on?[...items,side]:items.filter(item=>item!==side));if(!on)patch({min:null,max:null});}}>{t('Plage manuelle')}</KpiCheck>
        {(a.min!=null||a.max!=null||manualAxes.includes(side))&&(['min','max'] as const).map(bound=><label key={bound}>{t(bound==='min'?'Minimum':'Maximum')}<input type="number" value={a[bound]??''} placeholder={t('Auto')} onChange={e=>patch({[bound]:e.target.value===''?null:e.target.valueAsNumber})}/></label>)}
        {a.min!=null&&a.max!=null&&a.min>=a.max&&<p role="alert" className="text-danger text-xs">{t('Le minimum doit être inférieur au maximum.')}</p>}
        <label>{t('Decimals')}<input type="number" min={0} max={6} value={a.decimals} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isInteger(n)&&n>=0&&n<=6)patch({decimals:n});}}/></label>
        <KpiCheck disabled={a.min!=null&&a.min<=0&&!a.logarithmic} checked={a.logarithmic} onChange={logarithmic=>patch({logarithmic})}>{t('Logarithmic')}</KpiCheck>
      </KpiSection>;})}
    </>}
    {tab==='Display'&&<>
      <label>{t('Nom')}<input value={title} maxLength={80} onChange={e=>onTitle(e.target.value)}/></label>
      {dashboard&&<label>{english?'Charts per row':'Graphiques par ligne'}<select value={graph.rowColumns??''} onChange={event=>{
        const value=Number(event.target.value);
        if(value===1||value===2||value===3)set({rowColumns:value});
        else {const {rowColumns:_,...remaining}=graph;onGraph(remaining);}
      }}><option value="">{english?'Dashboard default':'Disposition du dashboard'}</option>
        {[1,2,3].map(value=><option key={value} value={value}>{value}</option>)}
      </select></label>}
      {grouping.length>0?choice(t('Visualization'),graph.dimensionDisplay??'line',
        Object.entries(dimensionModes).map(([value,label])=>({value,label:label[english?0:1]})),
        value=>set({dimensionDisplay:value as DimensionDisplay,kind:value==='table'?'table':'cartesian'})):
      <div role="group" aria-label={t('Visualization')} className="kpi-chart-types">{Object.entries(kinds).map(([key,title])=>{
        const kind=key as Graph['kind'],Icon=kindIcons[kind];
        return <Button key={kind} type="button" variant="outline" disabled={!graphKinds(graph,definitions).includes(kind)}
          aria-pressed={graph.kind===kind} onClick={()=>set({kind})}><Icon/>{t(title)}</Button>;
      })}</div>}
      <KpiSection title={t('Options avancées')}>
      {choice(t('Background'),graph.background??'panel',[{value:'panel',label:t('Panneau')},{value:'workspace',label:t('Espace de travail')}],background=>set({background:background as 'panel'|'workspace'}))}
      </KpiSection>
      {graph.kind==='cartesian'&&<>
      <KpiSection title={t('Seuils')}><Button variant="ghost" disabled={graph.thresholds.length>=8} onClick={()=>set({thresholds:[...graph.thresholds,{value:0,label:'',color:'kpi-accent',axis:'left',dash:'dashed'}]})}><Plus size={14}/>{t('Threshold')}</Button>
      {graph.thresholds.map((threshold,index)=>{const change=(patch:Partial<typeof threshold>)=>set({thresholds:graph.thresholds.map((item,i)=>i===index?{...item,...patch}:item)});return <fieldset key={index}><legend>{t('Threshold')} {index+1}</legend>
        <label>{t('Threshold value')}<input type="number" value={threshold.value} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))change({value:e.target.valueAsNumber});}}/></label>
        <label>{t('Label')}<input value={threshold.label} maxLength={60} onChange={e=>change({label:e.target.value})}/></label>
        <SeriesColor label={t('Color')} value={threshold.color} onChange={color=>change({color})}/>
        <label>{t('Axis')}<select value={threshold.axis} onChange={e=>change({axis:e.target.value as AxisSide})}><option value="left">Y Left</option><option value="right">Y Right</option></select></label>
        <label>{t('Line style')}<select value={threshold.dash} onChange={e=>change({dash:e.target.value as GraphSeries['dash']})}>{['solid','dashed','dotted'].map(v=><option key={v}>{v}</option>)}</select></label>
        <Button variant="ghost" onClick={()=>set({thresholds:graph.thresholds.filter((_,i)=>i!==index)})}>{t('Retirer')}</Button>
      </fieldset>;})}</KpiSection>
      </>}
      {([['showTitle','Title'],['legend','Legend'],['grid','Grille horizontale'],['xGrid','Grille verticale'],['tooltip','Tooltip'],['showThresholds','Seuils'],['seriesLabels','Libellés des séries'],['showCurrent','Dernière valeur']] as const).map(([key,label])=><KpiCheck key={key} checked={graph[key]??(key==='showThresholds'||key==='xGrid')} onChange={checked=>set({[key]:checked})}>{t(label)}</KpiCheck>)}
      {<KpiCheck checked={graph.crosshair??graph.tooltip} onChange={crosshair=>set({crosshair})}>{english?'Crosshair':'Réticule'}</KpiCheck>}
    </>}
    </div></>;
}
