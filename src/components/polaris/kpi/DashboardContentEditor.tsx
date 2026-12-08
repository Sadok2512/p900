import { useRef, useState } from 'react';
import { AlignLeft, Bold, Clock3, Heading, Italic, Link, List, ListOrdered, Palette, TriangleAlert, TrendingUp, Underline } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GraphContextPanel } from './DashboardGraphEditor';
import { KpiCheck, SearchChoice } from './KpiControls';
import TimeRangeSelector from './TimeRangeSelector';
import type { DashboardContent } from './dashboard-content';
import type { CatalogueKpi } from './catalogue-charts';
import type { Widget } from './dashboard-api';
import { type TemporalAggregation } from './temporal-aggregation';
import { rangeValidation } from './time-range';

const tabs={
  header:[['General','Général',Heading],['Style','Style',Palette],['Layout','Disposition',AlignLeft]],
  text:[['Content','Contenu',Heading],['Style','Style',Palette],['Layout','Disposition',AlignLeft]],
  separator:[['Style','Style',Palette],['Spacing','Espacement',AlignLeft]],
  value:[['Data','Données',Clock3],['Display','Affichage',Palette],['Thresholds','Seuils',TriangleAlert],['Trend','Tendance',TrendingUp]],
} as const;

export default function DashboardContentEditor({widget,definitions,width,resize,onClose,onApply,now,english,t}:{
  widget:Widget & {content:DashboardContent};definitions:readonly CatalogueKpi[];width:number;resize:(width:number)=>void;onClose:()=>void;
  onApply:(widget:Widget)=>void;now:number;english:boolean;t:(text:string)=>string;
}) {
  const [content,setContent]=useState(widget.content);
  const [kpi,setKpi]=useState(widget.kpi);
  const [title,setTitle]=useState(widget.title);
  const [tab,setTab]=useState(0);
  const [validTime,setValidTime]=useState(true);
  const [error,setError]=useState('');
  const applied=useRef({content,kpi,title});
  const textarea=useRef<HTMLTextAreaElement>(null);
  const l=(fr:string,en:string)=>english?en:fr;
  const set=(change:object)=>setContent(current=>({...current,...change}));
  const numeric=(key:keyof DashboardContent|string,label:string,value:number|undefined,min:number,max:number,step:number|string=1)=><label>{label}<input type="number" min={min} max={max} step={step} value={value??''}
    onChange={event=>{const n=event.target.valueAsNumber;if(Number.isFinite(n))set({[key]:Math.min(max,Math.max(min,n))});else if(event.target.value==='')set({[key]:undefined});}}/></label>;
  const alignment=<label>{l('Alignement','Alignment')}<select value={content.align} onChange={event=>set({align:event.target.value})}>
    <option value="left">{l('Gauche','Left')}</option><option value="center">{l('Centre','Center')}</option><option value="right">{l('Droite','Right')}</option>
  </select></label>;
  const optionalColor=(key:string,label:string,value:string|undefined)=><label>{label}<input type="color" value={value||'#0E7490'} onChange={event=>set({[key]:event.target.value})}/><Button type="button" variant="ghost" size="sm" onClick={()=>set({[key]:undefined})}>{l('Par défaut','Default')}</Button></label>;
  const color=<label>{l('Couleur','Color')}<input type="color" value={content.color||'#0E7490'} onChange={event=>set({color:event.target.value})}/><Button type="button" variant="ghost" size="sm" onClick={()=>set({color:''})}>{l('Par défaut','Default')}</Button></label>;
  const background='background' in content&&<>
    <KpiCheck checked={content.background} onChange={background=>set({background})}>{l('Fond','Background')}</KpiCheck>
    <KpiCheck checked={content.border} onChange={border=>set({border})}>{l('Bordure','Border')}</KpiCheck>
  </>;
  const wrapperTitle=content.type==='header'?l('En-tête','Header'):content.type==='text'?l('Texte','Text'):content.type==='separator'?l('Séparateur','Separator'):l('Valeur KPI','Single Value KPI');
  const insert=(prefix:string,suffix:string)=>{
    const field=textarea.current;
    if(!field||content.type!=='text')return;
    const start=field.selectionStart,end=field.selectionEnd;
    set({text:(content.text.slice(0,start)+prefix+content.text.slice(start,end)+suffix+content.text.slice(end)).slice(0,4000)});
    requestAnimationFrame(()=>{field.focus();field.setSelectionRange(start+prefix.length,end+prefix.length);});
  };
  return <GraphContextPanel width={width} resize={resize} t={t} title={wrapperTitle} label={l('Réglages du widget','Widget settings')} onClose={onClose}
    footer={<>{error&&<p role="alert" className="text-xs text-danger">{error}</p>}
      <Button variant="ghost" size="sm" onClick={()=>{setContent(applied.current.content);setKpi(applied.current.kpi);setTitle(applied.current.title);setError('');setValidTime(true);}}>{l('Réinitialiser','Reset')}</Button>
      <Button variant="outline" size="sm" onClick={onClose}>{l('Annuler','Cancel')}</Button>
      <Button size="sm" className="dashboard-primary" onClick={()=>{
        if(content.type==='value'&&(!validTime||rangeValidation(content.range,now))){setError(l('Période invalide.','Invalid time range.'));return;}
        applied.current={content,kpi,title};
        onApply({...widget,content,kpi,title});
      }}>{l('Appliquer','Apply')}</Button>
    </>}>
    <div className="visual-settings-tabs">{tabs[content.type].map(([en,fr,Icon],index)=><button type="button" key={en} aria-pressed={tab===index} onClick={()=>setTab(index)}><Icon size={14}/>{l(fr,en)}</button>)}</div>
    <div className="visual-settings-scroll">
      {content.type==='header'&&<>
        {tab===0&&<><label>{l('Titre','Title')}<input value={content.text} maxLength={120} onChange={event=>set({text:event.target.value})}/></label>
          <label>{l('Sous-titre','Subtitle')}<input value={content.subtitle} maxLength={240} onChange={event=>set({subtitle:event.target.value})}/></label>
          <KpiCheck checked={content.icon} onChange={icon=>set({icon})}>{l('Icône','Icon')}</KpiCheck></>}
        {tab===1&&<>{color}{numeric('size',l('Taille','Size'),content.size,12,28)}<label>{l('Graisse','Weight')}<select value={content.weight} onChange={event=>set({weight:Number(event.target.value)})}>{[400,500,600].map(weight=><option key={weight}>{weight}</option>)}</select></label>{numeric('subtitleSize',l('Taille du sous-titre','Subtitle size'),content.subtitleSize,10,20)}
          {optionalColor('subtitleColor',l('Couleur du sous-titre','Subtitle color'),content.subtitleColor)}
          {content.icon&&optionalColor('iconColor',l('Couleur de l’icône','Icon color'),content.iconColor)}{background}</>}
        {tab===2&&<>{alignment}{numeric('padding',l('Marge interne','Padding'),content.padding,0,32)}
          {numeric('before',l('Espacement avant','Space before'),content.before,0,40)}
          {numeric('after',l('Espacement après','Space after'),content.after,0,40)}</>}
      </>}
      {content.type==='text'&&<>
        {tab===0&&<><label>{l('Titre','Title')}<input value={content.title} maxLength={120} onChange={event=>set({title:event.target.value})}/></label>
          <div className="dashboard-formatting">{[[Bold,l('Gras','Bold'),'**','**'],[Italic,l('Italique','Italic'),'*','*'],[Underline,l('Souligné','Underline'),'__','__'],
            [List,l('Liste','List'),'\n- ',''],[ListOrdered,l('Liste numérotée','Numbered list'),'\n1. ',''],[Link,l('Lien','Link'),'[','](https://)']].map(([Icon,label,prefix,suffix])=>{
              const FormatIcon=Icon as typeof Bold;
              return <Button key={String(label)} variant="ghost" size="icon" aria-label={String(label)} title={String(label)} onClick={()=>insert(String(prefix),String(suffix))}><FormatIcon size={14}/></Button>;
            })}</div>
          <label>{l('Texte','Text')}<textarea ref={textarea} maxLength={4000} rows={8} value={content.text} onChange={event=>set({text:event.target.value})}/></label></>}
        {tab===1&&<>{color}{numeric('size',l('Taille','Size'),content.size,11,20)}{background}{content.background&&optionalColor('backgroundColor',l('Couleur du fond','Background color'),content.backgroundColor)}</>}
        {tab===2&&<>{alignment}{numeric('padding',l('Marge interne','Padding'),content.padding,0,32)}
          <label>{l('Largeur','Width')}<select value={content.span??12} onChange={event=>set({span:Number(event.target.value)})}>
            <option value="12">{l('Pleine largeur','Full width')}</option><option value="6">½</option><option value="4">⅓</option>
          </select></label></>}
      </>}
      {content.type==='separator'&&<>
        {tab===0&&<>{color}{numeric('thickness',l('Épaisseur','Thickness'),content.thickness,1,6)}{numeric('opacity',l('Opacité','Opacity'),content.opacity,.1,1,.05)}
          <label>{l('Style de ligne','Line style')}<select value={content.line} onChange={event=>set({line:event.target.value})}>{['solid','dashed','dotted'].map(line=><option key={line}>{line}</option>)}</select></label></>}
        {tab===1&&<>{alignment}{numeric('width',l('Largeur (%)','Width (%)'),content.width,10,100)}
          {numeric('before',l('Espacement avant','Space before'),content.before,0,40)}{numeric('after',l('Espacement après','Space after'),content.after,0,40)}</>}
      </>}
      {content.type==='value'&&<>
        <div hidden={tab!==0}>
          <SearchChoice label="KPI" value={kpi} onChange={id=>{setKpi(id);if(id!=='kpi.sessions.total')set({reduction:'latest'});}} english={english}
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
        {tab===1&&<><label>{l('Titre','Title')}<input maxLength={80} value={title} onChange={event=>setTitle(event.target.value)}/></label>
          {alignment}{color}{numeric('size',l('Taille','Size'),content.size,14,32)}{numeric('precision',l('Décimales','Decimals'),content.precision,0,6)}{background}
          <KpiCheck checked={content.icon} onChange={icon=>set({icon})}>{l('Icône','Icon')}</KpiCheck>
          <KpiCheck checked={content.showValue!==false} onChange={showValue=>set({showValue})}>{l('Afficher la valeur','Show value')}</KpiCheck>
          {['mean','minimum','maximum'].includes(content.reduction)&&<KpiCheck checked={content.sparkline??false} onChange={sparkline=>set({sparkline})}>{l('Mini-courbe','Sparkline')}</KpiCheck>}
          <KpiCheck checked={content.unit} onChange={unit=>set({unit})}>{l('Unité','Unit')}</KpiCheck></>}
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
