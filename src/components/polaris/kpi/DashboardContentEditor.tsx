import { useRef, useState, type ReactNode } from 'react';
import { AlignCenter, AlignLeft, AlignRight, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, Bold, Clock3, Italic, LayoutPanelTop, Link, List, ListOrdered, Palette, SlidersHorizontal, TriangleAlert, TrendingUp, Underline, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GraphContextPanel } from './DashboardGraphEditor';
import { HEADER_ICONS } from './DashboardContentView';
import { KpiCheck, SearchChoice } from './KpiControls';
import TimeRangeSelector from './TimeRangeSelector';
import { WIDGET_TYPES } from './WidgetInsertion';
import { clampSize, defaultSize, type ColumnCount } from './GridColumns';
import type { DashboardContent } from './dashboard-content';
import type { CatalogueKpi } from './catalogue-charts';
import type { Widget } from './dashboard-api';
import { type TemporalAggregation } from './temporal-aggregation';
import { rangeValidation } from './time-range';

const tabs={
  header:[['General','Général',SlidersHorizontal],['Style','Style',Palette],['Layout','Disposition',LayoutPanelTop]],
  text:[['Content','Contenu',SlidersHorizontal],['Style','Style',Palette],['Layout','Disposition',LayoutPanelTop]],
  separator:[['Style','Style',Palette],['Layout','Disposition',LayoutPanelTop]],
  value:[['Data','Données',Clock3],['Display','Affichage',Palette],['Thresholds','Seuils',TriangleAlert],['Trend','Tendance',TrendingUp]],
} as const;
const widths=[[12,'Pleine largeur','Full width'],[9,'¾','¾'],[8,'⅔','⅔'],[6,'½','½'],[4,'⅓','⅓'],[3,'¼','¼'],[2,'⅙','⅙']] as const;
const weights=[[400,'Normal','Regular'],[500,'Moyen','Medium'],[600,'Demi-gras','Semibold'],[700,'Gras','Bold']] as const;
type Editable=Widget & {content:DashboardContent};

/**
 * Contextual settings of a Header, Text, Separator or Single Value KPI widget.
 * Every change goes straight to the dashboard draft through onChange; Apply only confirms it
 * and Cancel restores the widget as it was when this editing operation started.
 */
export default function DashboardContentEditor({widget,columns,definitions,width,resize,onClose,onBack,onChange,now,english,t}:{
  widget:Editable;columns:ColumnCount;definitions:readonly CatalogueKpi[];width:number;resize:(width:number)=>void;onClose:()=>void;onBack?:()=>void;
  onChange:(widget:Widget)=>void;now:number;english:boolean;t:(text:string)=>string;
}) {
  const {content,kpi,title,layout}=widget;
  const [tab,setTab]=useState(0);
  const [validTime,setValidTime]=useState(true);
  const [error,setError]=useState('');
  const origin=useRef(widget);
  const textarea=useRef<HTMLTextAreaElement>(null);
  const l=(fr:string,en:string)=>english?en:fr;
  const set=(change:object)=>{setError('');onChange({...widget,content:{...content,...change} as DashboardContent});};
  const base=defaultSize(widget,columns);
  const size=(change:{w?:number;h?:number})=>onChange({...widget,layout:{...layout,...clampSize(widget,{w:layout.w,h:layout.h,...change})}});

  const numeric=(key:string,label:string,value:number|undefined,min:number,max:number,step:number|string=1)=><label>{label}<input type="number" min={min} max={max} step={step} value={value??''}
    onChange={event=>{const n=event.target.valueAsNumber;if(Number.isFinite(n))set({[key]:Math.min(max,Math.max(min,n))});else if(event.target.value==='')set({[key]:undefined});}}/></label>;
  const colour=(key:string,label:string,value:string|undefined,empty:''|undefined=undefined)=><label>{label}<span className="dashboard-colour"><input type="color" aria-label={label} value={value||'#0E7490'} onChange={event=>set({[key]:event.target.value})}/>
    <Button type="button" variant="ghost" size="sm" disabled={!value} onClick={()=>set({[key]:empty})}>{l('Par défaut','Default')}</Button></span></label>;
  const weight=(key:string,label:string,value:number|undefined,fallback:number)=><label>{label}<select value={value??fallback} onChange={event=>set({[key]:Number(event.target.value)})}>
    {weights.map(([number,fr,en])=><option key={number} value={number}>{l(fr,en)}</option>)}</select></label>;
  const segment=<T extends string>(label:string,value:T,options:readonly (readonly [T,string,string,LucideIcon])[],change:(value:T)=>void)=><div className="dashboard-field">
    <span>{label}</span>
    <div className="dashboard-align" role="group" aria-label={label}>{options.map(([option,fr,en,Icon])=><button type="button" key={option} aria-pressed={value===option}
      aria-label={l(fr,en)} title={l(fr,en)} onClick={()=>change(option)}><Icon size={15} aria-hidden="true"/></button>)}</div>
  </div>;
  const horizontal=segment(l('Alignement horizontal','Horizontal alignment'),content.align,[['left','Gauche','Left',AlignLeft],['center','Centre','Center',AlignCenter],['right','Droite','Right',AlignRight]],align=>set({align}));
  const vertical=content.type==='separator'?null:segment(l('Alignement vertical','Vertical alignment'),content.valign??'top',
    [['top','Haut','Top',AlignVerticalJustifyStart],['center','Centre','Center',AlignVerticalJustifyCenter],['bottom','Bas','Bottom',AlignVerticalJustifyEnd]],valign=>set({valign}));
  const group=(label:string,children:ReactNode)=><section className="dashboard-settings-group"><h4>{label}</h4>{children}</section>;
  const box=content.type!=='separator'&&group(l('Apparence','Appearance'),<>
    <KpiCheck checked={content.background} onChange={background=>set({background})}>{l('Fond','Background')}</KpiCheck>
    {content.background?colour('backgroundColor',l('Couleur du fond','Background color'),content.backgroundColor):<p className="dashboard-hint">{l('Fond transparent','Transparent background')}</p>}
    <KpiCheck checked={content.border} onChange={border=>set({border})}>{l('Bordure','Border')}</KpiCheck>
    {content.border&&<>{colour('borderColor',l('Couleur de bordure','Border color'),content.borderColor)}
      {numeric('borderWidth',l('Épaisseur de bordure','Border thickness'),content.borderWidth,1,6)}</>}
    {numeric('radius',l('Rayon des angles','Border radius'),content.radius,0,24)}
  </>);
  const dimensions=<>
    <label>{l('Largeur','Width')}<select value={layout.w} onChange={event=>size({w:Number(event.target.value)})}>
      {!widths.some(([value])=>value===layout.w)&&<option value={layout.w}>{layout.w}/12</option>}
      {widths.map(([value,fr,en])=><option key={value} value={value}>{l(fr,en)}</option>)}
    </select></label>
    {content.type!=='separator'&&<>
      <KpiCheck checked={layout.h===base.h} onChange={auto=>size({h:auto?base.h:base.h+1})}>{l('Hauteur automatique','Automatic height')}</KpiCheck>
      {layout.h!==base.h&&<label>{l('Hauteur (lignes)','Height (rows)')}<input type="number" min={1} max={20} value={layout.h}
        onChange={event=>{const n=event.target.valueAsNumber;if(Number.isFinite(n))size({h:n});}}/></label>}
    </>}
  </>;
  const insert=(prefix:string,suffix:string)=>{
    const field=textarea.current;
    if(!field||content.type!=='text')return;
    const start=field.selectionStart,end=field.selectionEnd;
    set({text:(content.text.slice(0,start)+prefix+content.text.slice(start,end)+suffix+content.text.slice(end)).slice(0,4000)});
    requestAnimationFrame(()=>{field.focus();field.setSelectionRange(start+prefix.length,end+prefix.length);});
  };
  const kind=WIDGET_TYPES.find(([type])=>type===content.type)!;
  const TypeIcon=kind[3];
  return <GraphContextPanel width={width} resize={resize} t={t} title={l(kind[1],kind[2])} icon={<TypeIcon size={15} aria-hidden="true"/>} label={l('Réglages du widget','Widget settings')} onClose={onClose} onBack={onBack}
    footer={<>{error&&<p role="alert" className="mr-auto text-xs text-danger">{error}</p>}
      <Button variant="outline" size="sm" onClick={()=>{onChange(origin.current);setError('');setValidTime(true);}}>{l('Annuler','Cancel')}</Button>
      <Button size="sm" className="dashboard-primary" onClick={()=>{
        if(content.type==='value'&&(!validTime||rangeValidation(content.range,now))){setError(l('Période invalide.','Invalid time range.'));return;}
        origin.current=widget;setError('');
      }}>{l('Appliquer','Apply')}</Button>
    </>}>
    <div className="visual-settings-tabs">{tabs[content.type].map(([en,fr,Icon],index)=><button type="button" key={en} aria-pressed={tab===index} onClick={()=>setTab(index)}><Icon size={14}/>{l(fr,en)}</button>)}</div>
    <div className="visual-settings-scroll dashboard-content-settings">
      {content.type==='header'&&<>
        {tab===0&&<><label>{l('Titre','Title')}<input value={content.text} maxLength={120} onChange={event=>set({text:event.target.value})}/></label>
          <label>{l('Sous-titre','Subtitle')}<input value={content.subtitle} maxLength={240} onChange={event=>set({subtitle:event.target.value})}/></label>
          <KpiCheck checked={content.icon} onChange={icon=>set({icon})}>{l('Afficher une icône','Show an icon')}</KpiCheck>
          {content.icon&&<div className="dashboard-field"><span>{l('Icône','Icon')}</span><div className="dashboard-align dashboard-icons" role="group" aria-label={l('Icône','Icon')}>
            {Object.entries(HEADER_ICONS).map(([name,Icon])=><button type="button" key={name} aria-label={name} title={name} aria-pressed={(content.iconName??'heading')===name} onClick={()=>set({iconName:name})}><Icon size={15} aria-hidden="true"/></button>)}
          </div></div>}</>}
        {tab===1&&<>
          {group(l('Titre','Title'),<>{numeric('size',l('Taille','Font size'),content.size,12,40)}{weight('weight',l('Graisse','Font weight'),content.weight,600)}{colour('color',l('Couleur','Text color'),content.color,'')}</>)}
          {group(l('Sous-titre','Subtitle'),<>{numeric('subtitleSize',l('Taille','Font size'),content.subtitleSize,10,24)}{weight('subtitleWeight',l('Graisse','Font weight'),content.subtitleWeight,400)}{colour('subtitleColor',l('Couleur','Text color'),content.subtitleColor)}</>)}
          {content.icon&&group(l('Icône','Icon'),<>{colour('iconColor',l('Couleur','Color'),content.iconColor)}{numeric('iconSize',l('Taille','Size'),content.iconSize,12,40)}</>)}
          {box}</>}
        {tab===2&&<>{dimensions}{horizontal}{vertical}{numeric('padding',l('Marge interne','Padding'),content.padding,0,48)}
          {numeric('gap',l('Écart titre / sous-titre','Title / subtitle spacing'),content.gap,0,32)}
          {numeric('before',l('Espacement avant','Space before'),content.before,0,40)}
          {numeric('after',l('Espacement après','Space after'),content.after,0,40)}</>}
      </>}
      {content.type==='text'&&<>
        {tab===0&&<><label>{l('Titre','Title')}<input value={content.title} maxLength={120} onChange={event=>set({title:event.target.value})}/></label>
          <div className="dashboard-formatting">{([[Bold,l('Gras','Bold'),'**','**'],[Italic,l('Italique','Italic'),'*','*'],[Underline,l('Souligné','Underline'),'__','__'],
            [List,l('Liste','List'),'\n- ',''],[ListOrdered,l('Liste numérotée','Numbered list'),'\n1. ',''],[Link,l('Lien','Link'),'[','](https://)']] as const).map(([FormatIcon,label,prefix,suffix])=>
              <Button key={label} variant="ghost" size="icon" aria-label={label} title={label} onClick={()=>insert(prefix,suffix)}><FormatIcon size={14}/></Button>)}</div>
          <textarea ref={textarea} aria-label={l('Texte','Text')} maxLength={4000} rows={9} value={content.text} onChange={event=>set({text:event.target.value})}/></>}
        {tab===1&&<>{group(l('Texte','Text'),<>{numeric('size',l('Taille','Font size'),content.size,11,28)}{weight('weight',l('Graisse','Font weight'),content.weight,400)}
          {colour('color',l('Couleur','Text color'),content.color,'')}{numeric('lineHeight',l('Interligne','Line spacing'),content.lineHeight,1,2.4,.05)}</>)}{box}</>}
        {tab===2&&<>{dimensions}{horizontal}{vertical}{numeric('padding',l('Marge interne','Padding'),content.padding,0,48)}</>}
      </>}
      {content.type==='separator'&&<>
        {tab===0&&<>{colour('color',l('Couleur de ligne','Line color'),content.color,'')}{numeric('thickness',l('Épaisseur','Thickness'),content.thickness,1,6)}
          <label>{l('Style de ligne','Line style')}<select value={content.line} onChange={event=>set({line:event.target.value})}>
            <option value="solid">{l('Continu','Solid')}</option><option value="dashed">{l('Tirets','Dashed')}</option><option value="dotted">{l('Pointillés','Dotted')}</option></select></label>
          {numeric('opacity',l('Opacité','Opacity'),content.opacity,.1,1,.05)}</>}
        {tab===1&&<>{dimensions}{numeric('width',l('Longueur de ligne (%)','Line length (%)'),content.width,10,100)}{horizontal}
          {numeric('before',l('Espacement au-dessus','Spacing above'),content.before,0,40)}{numeric('after',l('Espacement en dessous','Spacing below'),content.after,0,40)}</>}
      </>}
      {content.type==='value'&&<>
        <div hidden={tab!==0}>
          <SearchChoice label="KPI" value={kpi} onChange={id=>onChange({...widget,kpi:id,content:id!=='kpi.sessions.total'?{...content,reduction:'latest'}:content})} english={english}
            options={definitions.filter(item=>item.id!=='kpi.causes.top'&&!item.id.startsWith('kpi.probe.')).map(item=>({value:item.id,label:english?item.en??item.name:item.name}))}/>
          <TimeRangeSelector inline value={content.range} now={now} english={english} onDraftValidity={setValidTime} {...(['mean','minimum','maximum'].includes(content.reduction)?{aggregation:content.aggregation??'15m'}:{})}
            onChange={(range,aggregation)=>set({range,...(aggregation?{aggregation:aggregation as TemporalAggregation}:{})})}/>
          <label>{l('Réduction','Reduction')}<select value={content.reduction} onChange={event=>set({reduction:event.target.value})}>
            <option value="latest">{l('Valeur sur la période','Value for period')}</option>
            {kpi==='kpi.sessions.total'&&<>
              <option value="sum">{l('Somme','Sum')}</option><option value="count">{l('Comptage','Count')}</option>
              <option value="mean">{l('Moyenne par tranche','Mean per bucket')}</option><option value="minimum">{l('Minimum par tranche','Minimum per bucket')}</option><option value="maximum">{l('Maximum par tranche','Maximum per bucket')}</option>
            </>}
          </select></label>
        </div>
        {tab===1&&<><label>{l('Titre','Title')}<input maxLength={80} value={title} onChange={event=>onChange({...widget,title:event.target.value})}/></label>
          {group(l('Valeur','Value'),<>{numeric('size',l('Taille','Font size'),content.size,14,56)}{weight('weight',l('Graisse','Font weight'),content.weight,700)}{colour('color',l('Couleur','Color'),content.color,'')}
            {numeric('precision',l('Décimales','Decimals'),content.precision,0,6)}
            <KpiCheck checked={content.unit} onChange={unit=>set({unit})}>{l('Unité','Unit')}</KpiCheck>
            <KpiCheck checked={content.icon} onChange={icon=>set({icon})}>{l('Icône','Icon')}</KpiCheck>
            <KpiCheck checked={content.showValue!==false} onChange={showValue=>set({showValue})}>{l('Afficher la valeur','Show value')}</KpiCheck>
            {['mean','minimum','maximum'].includes(content.reduction)&&<KpiCheck checked={content.sparkline??false} onChange={sparkline=>set({sparkline})}>{l('Mini-courbe','Sparkline')}</KpiCheck>}</>)}
          {group(l('Disposition','Layout'),<>{dimensions}{horizontal}{vertical}</>)}
          {box}</>}
        {tab===2&&<>{numeric('warning',l('Vigilance','Warning'),content.warning,-1e12,1e12,'any')}{numeric('critical',l('Critique','Critical'),content.critical,-1e12,1e12,'any')}</>}
        {tab===3&&<><label>{l('Comparaison avec la période précédente','Previous period comparison')}<select value={content.trend} onChange={event=>set({trend:event.target.value})}>
          <option value="none">{l('Aucune','None')}</option><option value="absolute">{l('Variation absolue','Absolute change')}</option>
          <option value="percentage">{l('Variation relative','Relative change')}</option>
          {definitions.find(item=>item.id===kpi)?.unit==='%'&&<option value="points">{l('Points de pourcentage','Percentage points')}</option>}
        </select></label><label>{l('Évolution souhaitée','Desired direction')}<select value={content.desired} onChange={event=>set({desired:event.target.value})}><option value="increase">{l('Hausse','Increase')}</option><option value="decrease">{l('Baisse','Decrease')}</option></select></label></>}
      </>}
    </div>
  </GraphContextPanel>;
}
