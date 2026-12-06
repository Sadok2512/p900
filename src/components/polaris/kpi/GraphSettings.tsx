import type { CatalogueKpi } from './catalogue-charts';
import React, { useState } from 'react';
import { GripVertical, Plus, Search, ChartNoAxesCombined, Copy, Trash2, Layers, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TreeBranch } from './WorkspaceTree';
import TimeRangeSelector from './TimeRangeSelector';
import { AGGREGATIONS, type TemporalAggregation } from './temporal-aggregation';
import { NETWORK_KPIS, NETWORK_KPI_FAVORITES_KEY } from './network-kpis';
import { accepts, graphColor, graphKinds, graphSeries, KPI_DRAG, newGraphId, SERIES_COLORS, unitFor, type AxisSide, type Graph, type GraphSeries } from './visual-graph';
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
  const rows=(items:typeof displayed)=>items.map(k=><div key={k.id} className="visual-resource kpi-row" draggable={!!onKpi} onDragStart={event=>{if(!onKpi)return;event.dataTransfer.setData(KPI_DRAG,k.id);event.dataTransfer.effectAllowed='copy';}}>
    {onKpi&&<GripVertical size={13} aria-hidden="true"/>}<ChartNoAxesCombined size={14} aria-hidden="true"/>
    <button type="button" onClick={()=>onKpi?.(k.id)} title={english?k.en??k.name:k.name}>{english?k.en??k.name:k.name}</button><span>{k.unit}</span>
    {onKpi&&<Button type="button" variant="ghost" size="icon" aria-label={t('Ajouter')+' '+(english?k.en??k.name:k.name)} onClick={()=>onKpi?.(k.id)}><Plus size={14}/></Button>}
  </div>);
  return <><label className="kpi-search"><Search size={16}/><input aria-label={t('Rechercher un KPI')} value={query} onChange={event=>setQuery(event.target.value)} placeholder={t('Rechercher un KPI…')}/></label>
    <label className="kpi-search visual-resource-filter"><select aria-label={t('Technologie ou famille KPI')} value={family} onChange={event=>setFamily(event.target.value)}><option value="">{t('Toutes technologies')}</option><option value="5G SA">5G SA</option><option value="Réseau">{t('Réseau')}</option></select></label>
    <div className="kpi-tree-scroll">
      <TreeBranch label={t('KPI système')} count={displayed.filter(k=>k.group!=='mine'&&k.group!=='shared').length} initialOpen forceOpen={!!query} icon={Layers}>
        {[...new Set(displayed.map(k=>k.group))].filter(group=>group!=='mine'&&group!=='shared').map(group=>{const items=displayed.filter(k=>k.group===group);return <TreeBranch key={group} label={t(group)} count={items.length} initialOpen forceOpen={!!query}>{rows(items)}</TreeBranch>;})}
      </TreeBranch>
      {(['mine','shared'] as const).map(group=>{const items=displayed.filter(k=>k.group===group);return <TreeBranch key={group} label={t(group==='mine'?'Mes KPI':'KPI partagés')} count={items.length} initialOpen forceOpen={!!query}>{rows(items)}</TreeBranch>;})}
      <TreeBranch label={t('Favoris')} count={favoriteKpis.length} icon={Star}>{rows(favoriteKpis)}</TreeBranch>
    </div></>;
}

function SeriesColor({value,onChange,label}:{value:string;onChange:(value:string)=>void;label:string}) {
  const custom=value==='custom'||value.startsWith('#');
  return <label>{label}<span className="visual-color-field"><span className="visual-color-swatch" style={{background:graphColor(value)}} aria-hidden="true"/><select value={custom?'custom':value} onChange={event=>{const choice=event.target.value;if(choice==='custom'){const picker=document.createElement('input');picker.type='color';onChange(picker.value);}else onChange(choice);}}>
    {SERIES_COLORS.map((token,index)=><option key={token} value={token}>{index===0?'POLARIS':`Palette ${index}`}</option>)}
    <option value="custom">Custom</option>
  </select>{custom&&<input type="color" value={value==="custom"?undefined:value} onChange={event=>onChange(event.target.value)}/>}</span></label>;
}

const kinds={cartesian:'Cartesian',pie:'Pie',donut:'Donut',card:'Single Value',gauge:'Gauge',table:'Table',histogram:'Histogram'} as const;
const seriesModes={line:'Line',bar:'Bar',points:'Points',area:'Area','line-points':'Line + Points'} as const;
const seriesDrag='application/x-polaris-series';
const settingsFrench:Record<string,string>={
  Color:'Couleur',Visualization:'Visualisation',Axis:'Axe', 'Y Left':'Y gauche', 'Y Right':'Y droit',
  Opacity:'Opacité','Line style':'Style du trait','Line width':'Épaisseur du trait','Point size':'Taille des points',
  'Point shape':'Forme des points','Bar width':'Largeur des barres','Date format':'Format de date',
  'Tick count':'Graduations',Labels:'Libellés','Axis title':'Titre de l’axe',Decimals:'Décimales',
  Logarithmic:'Logarithmique',Threshold:'Seuil','Threshold value':'Valeur du seuil',Label:'Libellé',
  Background:'Arrière-plan',Title:'Titre',Legend:'Légende',Grid:'Grille',Tooltip:'Infobulle',
  Cartesian:'Cartésien',Pie:'Secteurs',Donut:'Anneau','Single Value':'Valeur unique',Gauge:'Jauge',Histogram:'Histogramme',Table:'Tableau',
  Line:'Courbe',Bar:'Barres',Area:'Aire','Line + Points':'Courbe et points',
};
export default function GraphSettings({definitions=NETWORK_KPIS,graph,title,range,aggregation,now,english,t:translate,onGraph,onTitle,onTimeValidity}:{definitions?:readonly CatalogueKpi[] | undefined;graph:Graph;title:string;range:TimeRange;aggregation:TemporalAggregation;now:number;english:boolean;t:T;onGraph:(g:Graph)=>void;onTitle:(s:string)=>void;onTimeValidity:(valid:boolean)=>void}) {
  const t=(value:string)=>english?translate(value):settingsFrench[value]??translate(value);
  const [tab,setTab]=useState('Series');
  const [active,setActive]=useState<string>();
  const series=graph.series.find(s=>s.id===active)??graph.series[0];
  const set=(change:Partial<Graph>)=>{const next={...graph,...change};if(change.time||change.aggregation)delete next.legacyStep;onGraph(next);};
  const update=(change:Partial<GraphSeries>)=>{if(series)set({series:graph.series.map(s=>s.id===series.id?{...s,...change}:s)});};
  const moveSeries=(from:string,to:string)=>{
    const fromIndex=graph.series.findIndex(item=>item.id===from),toIndex=graph.series.findIndex(item=>item.id===to);
    if(fromIndex<0||toIndex<0||fromIndex===toIndex)return;
    const items=[...graph.series], item=items.splice(fromIndex,1)[0];if(item){items.splice(toIndex,0,item);set({series:items});}
  };
  return <><div className="visual-settings-tabs" aria-label={t('Graph Settings')}>{(['Series','Axes','Time','Style'] as const).map(name=><button type="button" key={name} onClick={()=>setTab(name)} aria-pressed={tab===name}>{t(name==='Series'?'Séries':name==='Time'?'Temps':name)}</button>)}</div>
    <div className="visual-settings-scroll">
    {tab==='Series'&&<>
      <label className="visual-add-series">{t('Ajouter une série')}<select value="" disabled={graph.series.length>=12} onChange={event=>{
        const kpi=event.target.value;
        const axis=accepts(graph,kpi,'left',undefined,definitions)?'left':accepts(graph,kpi,'right',undefined,definitions)?'right':undefined;
        if(!axis)return;
        const item=graphSeries(kpi,graph.series.length,axis);
        const next={...graph,series:[...graph.series,item]};
        set({series:next.series,kind:graphKinds(next).includes(next.kind)?next.kind:graphKinds(next)[0]!});
        setActive(item.id);
      }}><option value="" disabled>{t('Sélectionner un KPI')}</option>{definitions.map(kpi=><option key={kpi.id} value={kpi.id} disabled={!accepts(graph,kpi.id,'left',undefined,definitions)&&!accepts(graph,kpi.id,'right',undefined,definitions)}>{english?kpi.en:kpi.name} · {kpi.unit}</option>)}</select></label>
      {graph.series.map(s=><div className="visual-series-row" key={s.id} draggable onDragStart={event=>event.dataTransfer.setData(seriesDrag,s.id)} onDragOver={event=>{if(event.dataTransfer.types.includes(seriesDrag))event.preventDefault();}} onDrop={event=>{event.preventDefault();moveSeries(event.dataTransfer.getData(seriesDrag),s.id);}}>
        <GripVertical size={13}/><button type="button" aria-pressed={series?.id===s.id} onClick={()=>setActive(s.id)}>{s.alias||(english?definitions.find(k=>k.id===s.kpi)?.en:definitions.find(k=>k.id===s.kpi)?.name)||s.kpi}</button><span>{unitFor(s.kpi,definitions)}</span><span>{t(seriesModes[s.kind])}</span><span className="visual-color-swatch" style={{background:graphColor(s.color)}} aria-hidden="true"/><span>{s.axis==='left'?t('Y gauche'):t('Y droit')}</span>
      </div>)}
      {series&&<fieldset>
        <label>{t('Alias')}<input value={series.alias} maxLength={60} onChange={e=>update({alias:e.target.value})}/></label>
        <SeriesColor label={t('Color')} value={series.color} onChange={color=>update({color})}/>
        <label>{t('Visualization')}<select value={series.kind} disabled={series.kpi==='kpi.causes.top'} onChange={e=>update({kind:e.target.value as GraphSeries['kind']})}>{Object.entries(seriesModes).map(([v,n])=><option key={v} value={v}>{t(n)}</option>)}</select></label>
        <label>{t('Axis')}<select value={series.axis} onChange={e=>update({axis:e.target.value as AxisSide})}>{(['left','right'] as const).map(side=><option key={side} value={side} disabled={!accepts(graph,series.kpi,side,series.id,definitions)}>{t(side==='left'?'Y Left':'Y Right')}</option>)}</select></label>
        {series.kpi!=='kpi.causes.top'&&<label>{t('Agrégation temporelle')}<select value={series.aggregation??''} onChange={event=>{
          if(event.target.value)update({aggregation:event.target.value as TemporalAggregation});
          else {const {aggregation:_previous,...keep}=series;set({series:graph.series.map(item=>item.id===series.id?keep:item)});}
        }}><option value="">{t('Graphique')}</option>{AGGREGATIONS.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>}
        <label>{t('Opacity')}<input type="number" min={0.05} max={1} step={0.05} value={series.opacity} onChange={e=>{const value=e.target.valueAsNumber;if(value>=.05&&value<=1)update({opacity:value});}}/></label>
        {series.kind!=='bar'&&series.kind!=='points'&&<><label>{t('Line style')}<select value={series.dash} onChange={e=>update({dash:e.target.value as GraphSeries['dash']})}>{['solid','dashed','dotted'].map(value=><option key={value}>{value}</option>)}</select></label><label>{t('Line width')}<input type="number" min={1} max={6} step=".25" value={series.width} onChange={e=>{const value=e.target.valueAsNumber;if(value>=1&&value<=6)update({width:value});}}/></label></>}
        {(series.kind==='points'||series.kind==='line-points')&&<><label>{t('Point size')}<input type="number" min={1} max={12} value={series.pointSize} onChange={e=>{const value=e.target.valueAsNumber;if(value>=1&&value<=12)update({pointSize:value});}}/></label><label>{t('Point shape')}<select value={series.pointShape} onChange={e=>update({pointShape:e.target.value as GraphSeries['pointShape']})}><option>circle</option><option>square</option></select></label></>}
        {series.kind==='bar'&&<label>{t('Bar width')}<input type="number" min=".1" max="1" step=".05" value={series.barWidth} onChange={e=>{const value=e.target.valueAsNumber;if(value>=.1&&value<=1)update({barWidth:value});}}/></label>}
        <label className="visual-check"><input type="checkbox" checked={series.visible} onChange={e=>update({visible:e.target.checked})}/>{t('Visible')}</label>
        <div className="flex flex-wrap gap-1"><Button variant="ghost" disabled={graph.series.length>=12||series.kpi==='kpi.causes.top'} onClick={()=>{const copy={...series,id:newGraphId()};set({series:[...graph.series,copy],kind:'cartesian'});setActive(copy.id);}}><Copy size={14}/>{t('Dupliquer')}</Button>
          <Button variant="ghost" onClick={()=>{const next={...graph,series:graph.series.filter(s=>s.id!==series.id)};set({series:next.series,kind:graphKinds(next).includes(next.kind)?next.kind:graphKinds(next)[0]!});setActive(undefined);}}><Trash2 size={14}/>{t('Retirer')}</Button></div>
      </fieldset>}
    </>}
    {tab==='Axes'&&<>
      <fieldset><legend>{t('Axe X')}</legend>
        <label>{t('Date format')}<select value={graph.xFormat??'date-time'} onChange={event=>set({xFormat:event.target.value as 'date-time'|'time'})}><option value="date-time">{t('Date et heure')}</option><option value="time">{t('Heure')}</option></select></label>
        <label>{t('Tick count')}<input type="number" min={2} max={10} value={graph.xTicks??3} onChange={event=>{const n=event.target.valueAsNumber;if(Number.isInteger(n)&&n>=2&&n<=10)set({xTicks:n});}}/></label>
        <label className="visual-check"><input type="checkbox" checked={graph.xLabels!==false} onChange={e=>set({xLabels:e.target.checked})}/>{t('Labels')}</label>
        <label className="visual-check"><input type="checkbox" checked={graph.xGrid===true} onChange={event=>set({xGrid:event.target.checked})}/>{t('Grille verticale')}</label>
      </fieldset>
      {(['left','right'] as const).map(side=>{const a=graph.axes[side];const unit=unitFor(graph.series.find(s=>s.axis===side)?.kpi??'',definitions);const patch=(p:Partial<typeof a>)=>set({axes:{...graph.axes,[side]:{...a,...p}}});return <fieldset key={side}><legend>{t(side==='left'?'Y Left':'Y Right')} {unit? '· '+unit : ''}</legend>
        <label className="visual-check"><input type="checkbox" checked={a.enabled!==false} onChange={e=>patch({enabled:e.target.checked})}/>{t('Afficher l’axe')}</label>
        <label>{t('Axis title')}<input value={a.title} maxLength={60} onChange={e=>patch({title:e.target.value})}/></label>
        {(['min','max'] as const).map(bound=><label key={bound}>{t(bound==='min'?'Minimum':'Maximum')}<input type="number" value={a[bound]??''} placeholder={t('Auto')} onChange={e=>patch({[bound]:e.target.value===''?null:e.target.valueAsNumber})}/></label>)}
        {a.min!=null&&a.max!=null&&a.min>=a.max&&<p role="alert" className="text-danger text-xs">{t('Le minimum doit être inférieur au maximum.')}</p>}
        <label>{t('Decimals')}<input type="number" min={0} max={6} value={a.decimals} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isInteger(n)&&n>=0&&n<=6)patch({decimals:n});}}/></label>
        <label className="visual-check"><input type="checkbox" disabled={a.min!=null&&a.min<=0&&!a.logarithmic} checked={a.logarithmic} onChange={e=>patch({logarithmic:e.target.checked})}/>{t('Logarithmic')}</label>
      </fieldset>;})}
      <Button variant="ghost" disabled={graph.thresholds.length>=8} onClick={()=>set({thresholds:[...graph.thresholds,{value:0,label:'',color:'kpi-accent',axis:'left',dash:'dashed'}]})}><Plus size={14}/>{t('Threshold')}</Button>
      {graph.thresholds.map((threshold,index)=>{const change=(patch:Partial<typeof threshold>)=>set({thresholds:graph.thresholds.map((item,i)=>i===index?{...item,...patch}:item)});return <fieldset key={index}><legend>{t('Threshold')} {index+1}</legend>
        <label>{t('Threshold value')}<input type="number" value={threshold.value} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))change({value:e.target.valueAsNumber});}}/></label>
        <label>{t('Label')}<input value={threshold.label} maxLength={60} onChange={e=>change({label:e.target.value})}/></label>
        <SeriesColor label={t('Color')} value={threshold.color} onChange={color=>change({color})}/>
        <label>{t('Axis')}<select value={threshold.axis} onChange={e=>change({axis:e.target.value as AxisSide})}><option value="left">Y Left</option><option value="right">Y Right</option></select></label>
        <label>{t('Line style')}<select value={threshold.dash} onChange={e=>change({dash:e.target.value as GraphSeries['dash']})}>{['solid','dashed','dotted'].map(v=><option key={v}>{v}</option>)}</select></label>
        <Button variant="ghost" onClick={()=>set({thresholds:graph.thresholds.filter((_,i)=>i!==index)})}>{t('Retirer')}</Button>
      </fieldset>;})}
    </>}
    {tab==='Time'&&<TimeRangeSelector inline value={range} aggregation={aggregation} onDraftValidity={onTimeValidity}
      onChange={(time,interval)=>set({time,aggregation:interval})} now={now} english={english}/>}
    {tab==='Style'&&<>
      <label>{t('Nom')}<input value={title} maxLength={80} onChange={e=>onTitle(e.target.value)}/></label>
      <label>{t('Visualization')}<select value={graph.kind} onChange={e=>set({kind:e.target.value as Graph['kind']})}>{graphKinds(graph,definitions).map(kind=><option key={kind} value={kind}>{t(kinds[kind])}</option>)}</select></label>
      <label>{t('Background')}<select value={graph.background??'panel'} onChange={e=>set({background:e.target.value as 'panel'|'workspace'})}><option value="panel">{t('Panneau')}</option><option value="workspace">{t('Espace de travail')}</option></select></label>
      <label>{t('Précision des valeurs')}<input type="number" min={0} max={6} value={graph.axes.left.decimals} onChange={event=>{
        const decimals=event.target.valueAsNumber;
        if(Number.isInteger(decimals)&&decimals>=0&&decimals<=6)set({axes:{left:{...graph.axes.left,decimals},right:{...graph.axes.right,decimals}}});
      }}/></label>
      {([['showTitle','Title'],['legend','Legend'],['grid','Grid'],['tooltip','Tooltip'],['showThresholds','Seuils'],['seriesLabels','Libellés des séries'],['showCurrent','Dernière valeur']] as const).map(([key,label])=><label key={key} className="visual-check"><input type="checkbox" checked={graph[key]??key==='showThresholds'} onChange={e=>set({[key]:e.target.checked})}/>{t(label)}</label>)}
    </>}
    </div></>;
}
