import {PolarisYAxis,chartStep,chartTimeFormat,countUnit,linearChartTicks} from './PolarisChart';
import {useEffect,useId,useRef,useState} from 'react';
import {useQueries} from '@tanstack/react-query';
import {Maximize2,Minimize2,Settings2,Table2,Trash2,X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {DropdownMenuItem} from '@/components/ui/dropdown-menu';
import {PolarisApiError} from '@/lib/polaris-api/client';
import {healthKpi,useResource} from '@/lib/polaris-api';
import type {Metrics,Safety} from '@/lib/polaris-api/types';
import ActionMenu from './ActionMenu';
import TimeRangeSelector,{AggregationControl,TimeNavigation} from './TimeRangeSelector';
import {catalogueRange,measuredValue,setSeriesAxis,type CatalogueGraph,type CatalogueKpi} from './catalogue-charts';
import {formatTimestamp,rangeValidation,retentionFrom,timeBounds,timeRequest,zoomRange,zoneLabel,type TimeRange} from './time-range';
import {aggregatedSeries,aggregationLabel,effectiveAggregation,type TemporalAggregation} from './temporal-aggregation';
import type {NetworkSeries} from './network-kpis';
import {canQueryCatalogueKpi} from './reference-catalogue';

type Props={graph:CatalogueGraph;global:TimeRange;aggregation?:TemporalAggregation;now:number;refresh:number;definitions:readonly CatalogueKpi[];active:boolean;english:boolean;onSelect:()=>void;onKpi:(id:string)=>void;onChange:(graph:CatalogueGraph)=>void;onClose:()=>void;onTime:(range:TimeRange)=>void;onReset:()=>void;onDrop:(id:string)=>void};
const colors=['var(--kpi-accent)','var(--chart-3)','var(--chart-4)','var(--chart-5)'];
export default function CatalogueChartPanel(p:Props) {
  const {graph,global,now,refresh,definitions,english}=p;
  const L=(fr:string,en:string)=>english?en:fr;
  const [hidden,setHidden]=useState<string[]>([]);
  const [table,setTable]=useState(false),[settings,setSettings]=useState(false),[fullscreen,setFullscreen]=useState(false);
  const panel=useRef<HTMLElement>(null);
  const range=catalogueRange(graph,global),params=timeRequest(range,now),bounds=timeBounds(range,now);
  const aggregation=effectiveAggregation(p.aggregation??'15m',graph.aggregation);
  const queries=useQueries({queries:graph.series.map(series=>({queryKey:['polaris','kpi-series',series.id,params,aggregation,refresh],queryFn:({signal}:{signal:AbortSignal})=>aggregatedSeries(series.id,range,now,aggregation,signal),enabled:canQueryCatalogueKpi(definitions.find(d=>d.id===series.id)),retry:false,staleTime:60000,refetchOnWindowFocus:false}))});
  const entries=graph.series.map((series,index)=>({series,definition:definitions.find(d=>d.id===series.id),query:queries[index]}));
  const name=(id:string)=>{const [key,label]=id.split('\0');const k=definitions.find(d=>d.id===key);return [(english?k?.en:undefined)??k?.name??key,label].filter(Boolean).join(' · ');};
  const title=graph.series.length===1?name(graph.series[0]?.id??''):L('Graphique','Graph')+' '+graph.id;
  useEffect(()=>{const changed=()=>setFullscreen(document.fullscreenElement===panel.current);document.addEventListener('fullscreenchange',changed);return()=>document.removeEventListener('fullscreenchange',changed);},[]);
  const toggleFullscreen=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await panel.current?.requestFullscreen();}catch{setFullscreen(false);}};
  const retention=entries.map(e=>retentionFrom(e.query?.data?.data.retention??e.query?.data?.meta['retention'])).filter(r=>r!=null).reduce<{from?:number;to?:number}>((out,r)=>({...out,...(r.from==null?{}:{from:Math.max(out.from??r.from,r.from)}),...(r.to==null?{}:{to:Math.min(out.to??r.to,r.to)})}),{});
  const retained=retention.from!=null||retention.to!=null;
  const errors=entries.filter(e=>e.query?.isError);
  const seriesData=entries.flatMap((e,index)=>{
    const response=e.query?.data?.data;
    const base={id:e.series.id,axis:e.series.axis,style:e.series.style,unit:e.definition?.unit??'',color:colors[index%colors.length]!};
    return response?.series?response.series.map((group,groupIndex)=>({...base,id:base.id+'\0'+group.value,color:colors[(index+groupIndex)%colors.length]!,points:group.points})):[{...base,points:response?.points??[]}];
  });
  const visible=seriesData.filter(series=>!hidden.includes(series.id));
  const anyPoints=seriesData.some(s=>s.points.length),anyValue=seriesData.some(s=>s.points.some(point=>measuredValue(point.value,s.unit)!=null));
  const causes=entries[0]?.query?.data?.data.causes;
  const stamps=[...new Set(seriesData.flatMap(s=>s.points.map(point=>point.t_ns)))].sort((a,b)=>Number(a)-Number(b));
  const numeric=(value:unknown,unit:string)=>{const n=measuredValue(value,unit);return n==null?'—':new Intl.NumberFormat(english?'en-GB':'fr-FR',{maximumFractionDigits:2}).format(n);};
  return <article ref={panel} className="catalogue-chart-panel" data-active={p.active} aria-label={L('Graphique','Graph')+' '+graph.id} tabIndex={0} onClick={p.onSelect} onFocus={p.onSelect} onDragOver={event=>{event.preventDefault();event.dataTransfer.dropEffect='copy';}} onDrop={event=>{event.preventDefault();p.onDrop(event.dataTransfer.getData('application/polaris-kpi'));}}>
    <header className="catalogue-chart-header"><h3 title={title}>{title}</h3>
      <Button variant="ghost" size="icon" title={L('Tableau','Table')} aria-label={L('Tableau','Table')} aria-pressed={table} onClick={()=>setTable(!table)}><Table2/></Button>
      <Button variant="ghost" size="icon" title={L('Plein écran','Full screen')} aria-label={L('Plein écran','Full screen')} onClick={()=>void toggleFullscreen()}>{fullscreen?<Minimize2/>:<Maximize2/>}</Button>
      <ActionMenu label={L('Actions du graphique','Graph actions')+' '+graph.id}><DropdownMenuItem onSelect={()=>setSettings(true)}><Settings2/>{L('Configurer les séries, axes et temps','Configure series, axes and time')}</DropdownMenuItem></ActionMenu>
      <Button variant="ghost" size="icon" title={L('Fermer le graphique','Close graph')} aria-label={L('Fermer le graphique','Close graph')+' '+graph.id} onClick={event=>{event.stopPropagation();p.onClose();}}><X/></Button>
    </header>
    {settings?<div className="catalogue-plot-body" aria-label={L('Réglages du graphique','Graph settings')}>
      <div className="flex items-center justify-between text-xs"><strong>{L('Séries · Axes · Temps','Series · Axes · Time')}</strong><Button variant="ghost" size="icon" aria-label={L('Fermer les réglages','Close settings')} onClick={()=>setSettings(false)}><X/></Button></div>
      {graph.series.map(series=><div className="catalogue-settings-row" key={series.id}><span>{name(series.id)} · {definitions.find(d=>d.id===series.id)?.unit}</span>
        <select aria-label={L('Style','Style')+' '+name(series.id)} value={series.style} onChange={event=>p.onChange({...graph,series:graph.series.map(s=>s.id===series.id?{...s,style:event.target.value==='bar'?'bar':event.target.value==='points'?'points':'line'}:s)})}><option value="line">{L('Ligne','Line')}</option><option value="bar">{L('Barres','Bars')}</option><option value="points">{L('Points','Points')}</option></select>
        <select aria-label={L('Axe','Axis')+' '+name(series.id)} value={series.axis} onChange={event=>p.onChange(setSeriesAxis(graph,series.id,event.target.value==='right'?'right':'left',definitions))}>{(['left','right'] as const).map(axis=><option key={axis} value={axis} disabled={graph.series.some(s=>s.id!==series.id&&s.axis===axis&&definitions.find(d=>d.id===s.id)?.unit!==definitions.find(d=>d.id===series.id)?.unit)}>{axis==='left'?L('Axe gauche','Left axis'):L('Axe droit','Right axis')}</option>)}</select>
        <Button variant="ghost" size="icon" aria-label={L('Retirer','Remove')+' '+name(series.id)} onClick={()=>p.onChange({...graph,series:graph.series.filter(s=>s.id!==series.id)})}><Trash2/></Button></div>)}
      <label className="catalogue-settings-row"><input type="checkbox" checked={graph.time.mode==='global'} onChange={event=>p.onChange({...graph,time:event.target.checked?{mode:'global'}:range})}/>{L('Utiliser la période globale','Use global time range')}</label>
      {graph.time.mode!=='global'&&<TimeRangeSelector value={range} now={now} english={english} aggregation={aggregation} onChange={(time,interval)=>p.onChange({...graph,time,aggregation:interval})} {...(retained?{retention}:{})}/>}
      <label className="catalogue-settings-row"><input type="checkbox" checked={!graph.aggregation||graph.aggregation==='global'} onChange={event=>p.onChange({...graph,aggregation:event.target.checked?'global':aggregation})}/>{L('Utiliser l’agrégation globale','Use global aggregation')}</label>
      {graph.aggregation&&graph.aggregation!=='global'&&<AggregationControl value={aggregation} english={english} onChange={interval=>p.onChange({...graph,aggregation:interval})}/>}
      <TimeNavigation range={range} now={now} english={english} onChange={p.onTime} onReset={p.onReset}/>
    </div>:<div className="catalogue-plot-body">
      {graph.time.mode!=='global'&&<p className="catalogue-plot-bounds" title={formatTimestamp(bounds.from,range.zone,english)+' → '+formatTimestamp(bounds.to,range.zone,english)}>{L('Période personnalisée','Custom range')} · {aggregationLabel(aggregation)}</p>}
      {errors.map(e=>{const error=e.query?.error;const service=error instanceof PolarisApiError&&(error.status===0||error.status===404||error.status>=500);return <p key={e.series.id} role="alert" className="text-xs text-danger">{name(e.series.id)} · {service?L('Service indisponible','Service unavailable'):L('Erreur de requête','Query error')}{error instanceof PolarisApiError?' · '+error.code:''}</p>;})}
      {entries.some(e=>e.definition&&!canQueryCatalogueKpi(e.definition)&&!e.definition.id.startsWith('kpi.probe.'))&&<p className="text-xs text-muted-foreground">{entries.filter(e=>e.definition&&!canQueryCatalogueKpi(e.definition)&&!e.definition.id.startsWith('kpi.probe.')).map(e=>name(e.series.id)).join(' · ')} · {entries.some(e=>e.definition?.source==='reference')?L('Non raccordé au serveur','Not connected to the server'):L('Série indisponible','Series unavailable')}</p>}
      {!graph.series.length?<p className="catalogue-chart-status">{L('Aucune série','No series')}</p>
        :entries.every(e=>e.definition?.source==='reference')?<p role="status" className="catalogue-chart-status"><span className="block text-center text-2xl">—</span>{L('Mesures indisponibles','Measurements unavailable')}</p>
        :graph.series[0]?.id.startsWith('kpi.probe.')?<ProbeValue id={graph.series[0].id} unit={definitions.find(d=>d.id===graph.series[0]?.id)?.unit??''} english={english}/>
        :rangeValidation(range,now,retained?retention:undefined)==='retention'?<p role="alert" className="catalogue-chart-status text-warning">{L('Période hors de l’historique disponible','Range outside available history')}</p>
        :causes?.length?<div className="flex-1 overflow-auto"><table className="catalogue-table"><thead><tr><th>{L('Cause','Cause')}</th><th>{L('Sessions','Sessions')}</th></tr></thead><tbody>{causes.map(c=><tr key={c.domain+':'+c.value}><td>{c.domain} · {c.value}</td><td>{numeric(c.sessions,'sessions')}</td></tr>)}</tbody></table></div>
        :table&&anyPoints?<div className="flex-1 overflow-auto"><table className="catalogue-table"><thead><tr><th>{L('Date et heure','Date and time')}</th>{seriesData.map(s=><th key={s.id}>{name(s.id)} · {s.unit}</th>)}</tr></thead><tbody>{stamps.map(stamp=><tr key={stamp}><td>{formatTimestamp(Number(stamp)/1e6,range.zone,english)}</td>{seriesData.map(s=><td key={s.id}>{numeric(s.points.find(point=>point.t_ns===stamp)?.value,s.unit)}</td>)}</tr>)}</tbody></table></div>
        :anyValue&&visible.length?<CataloguePlot data={visible} bounds={bounds} zone={range.zone} english={english} onZoom={p.onTime} name={name}/>:anyValue?<p className="catalogue-chart-status">{L('Aucune série visible','No visible series')}</p>
        :<p role="status" className="catalogue-chart-status">{entries.some(e=>canQueryCatalogueKpi(e.definition)&&e.query?.isPending)?L('Chargement du KPI…','Loading KPI…'):errors.length?L('Mesures indisponibles','Measurements unavailable'):anyPoints?L('Mesures manquantes','Missing measurements'):L('Aucune observation pour cette période','No observations for this period')}</p>}
      <div className="catalogue-legend">{seriesData.map((series,index)=><Button key={series.id} variant="ghost" aria-pressed={!hidden.includes(series.id)} title={name(series.id)} onClick={()=>{
        p.onKpi(series.id.split('\0')[0]!);
        setHidden(ids=>ids.includes(series.id)?ids.filter(id=>id!==series.id):[...ids,series.id]);
      }}><svg viewBox="0 0 20 8" aria-hidden="true"><line x1="0" x2="20" y1="4" y2="4" stroke={series.color??colors[index%colors.length]} strokeWidth="2"/></svg>{name(series.id)}</Button>)}</div>
    </div>}
  </article>;
}

function ProbeValue({id,unit,english}:{id:string;unit:string;english:boolean}) {
  const metrics=useResource<Metrics>('/metrics',{},id!=='kpi.probe.disk',false);
  const storage=useResource<Safety>('/storage/safety',{},id==='kpi.probe.disk',false);
  const query=id==='kpi.probe.disk'?storage:metrics;
  const value=healthKpi(id,metrics.data?.data,storage.data?.data);
  return <p role="status" className="catalogue-chart-status">{value!=null?<strong className="text-2xl kpi-technical">{Number(value).toFixed(unit==='%'?1:0)} {unit==='count'?'':unit}</strong>:query.isPending?(english?'Loading…':'Chargement…'):query.isError?(english?'Monitoring service unavailable':'Service de supervision indisponible'):'—'}</p>;
}

type PlotSeries={id:string;axis:'left'|'right';style:'line'|'bar'|'points';unit:string;color?:string;points:NonNullable<NetworkSeries['points']>};
function CataloguePlot({data,bounds,zone,english,onZoom,name}:{name:(id:string)=>string;data:PlotSeries[];bounds:{from:number;to:number};zone:TimeRange['zone'];english:boolean;onZoom:(range:TimeRange)=>void}) {
  const [hover,setHover]=useState<number>();
  const clipId=useId().replaceAll(':','');
  const ref=useRef<HTMLDivElement>(null);const [size,setSize]=useState({width:600,height:240});const [selection,setSelection]=useState<{start:number;end:number}>();
  useEffect(()=>{if(!ref.current)return;const observer=new ResizeObserver(([entry])=>{if(entry)setSize({width:Math.max(180,entry.contentRect.width),height:Math.max(90,entry.contentRect.height)});});observer.observe(ref.current);return()=>observer.disconnect();},[]);
  const left=44,right=data.some(s=>s.axis==='right')?44:12,top=18,bottom=24,w=size.width-left-right,h=Math.max(30,size.height-top-bottom);
  const scale=(side:'left'|'right')=>{
    const series=data.filter(item=>item.axis===side);
    const values=series.flatMap(item=>item.points.flatMap(point=>{const value=measuredValue(point.value,item.unit);return value==null?[]:[value];}));
    const min=Math.min(0,...values),max=Math.max(1,...values);
    const unit=series[0]?.unit;
    const step=chartStep(max-min,countUnit(unit));
    const lower=Math.floor(min/step)*step,upper=Math.ceil(max/step)*step;
    return {unit,ticks:linearChartTicks(lower,upper,step),y:(value:number)=>top+h-(value-lower)/(upper-lower)*h};
  };
  const scales={left:scale('left'),right:scale('right')};
  const x=(ms:number)=>left+(ms-bounds.from)/Math.max(1,bounds.to-bounds.from)*w;
  const y=(value:number,axis:'left'|'right')=>scales[axis].y(value);
  const tickLabel=chartTimeFormat(bounds.to-bounds.from,zone,english);
  const position=(event:React.PointerEvent<SVGSVGElement>)=>Math.max(left,Math.min(left+w,event.clientX-event.currentTarget.getBoundingClientRect().left));
  const hoveredTime=hover==null?undefined:bounds.from+(hover-left)/Math.max(1,w)*(bounds.to-bounds.from);
  const nearest=hoveredTime==null?undefined:data.flatMap(series=>series.points.map(point=>Number(point.t_ns)/1e6)).reduce<number|undefined>((best,stamp)=>best==null||Math.abs(stamp-hoveredTime)<Math.abs(best-hoveredTime)?stamp:best,undefined);
  return <div className="catalogue-plot" ref={ref}><svg viewBox={`0 0 ${size.width} ${size.height}`} role="img" aria-label={english?'KPI time series':'Série chronologique du KPI'} onPointerDown={event=>{if(event.button!==0)return;event.currentTarget.setPointerCapture(event.pointerId);const start=position(event);setSelection({start,end:start});}} onPointerMove={event=>{const cursor=position(event);setHover(cursor);if(selection)setSelection({...selection,end:cursor});}} onPointerLeave={()=>setHover(undefined)} onPointerCancel={()=>setSelection(undefined)} onPointerUp={event=>{if(selection&&Math.abs(position(event)-selection.start)>4){const range=zoomRange(bounds.from+(selection.start-left)/w*(bounds.to-bounds.from),bounds.from+(position(event)-left)/w*(bounds.to-bounds.from),zone);if(range)onZoom(range);}setSelection(undefined);}}>
    <defs><clipPath id={clipId}><rect x={left} y={top} width={w} height={h}/></clipPath></defs>
    {(['left','right'] as const).map(side=>data.some(item=>item.axis===side)&&
      <PolarisYAxis key={side} side={side} left={left} right={left+w} title={scales[side].unit} ticks={scales[side].ticks} y={scales[side].y}
        grid={side==='left'||!data.some(item=>item.axis==='left')} format={value=>value.toLocaleString(english?'en-GB':'fr-FR',{maximumFractionDigits:2})}/>)}
    {Array.from({length:Math.max(2,Math.min(7,Math.floor(w/105)))}).map((_,index,all)=>index/(all.length-1)).map(t=>
      <text key={t} x={left+w*t} y={size.height-6} textAnchor={t===0?'start':t===1?'end':'middle'} fill="var(--kpi-secondary)" fontSize="11">{tickLabel.format(bounds.from+(bounds.to-bounds.from)*t)}</text>)}
    <g clipPath={`url(#${clipId})`}>{data.map((series,index)=>{const color=series.color??colors[index%colors.length];const runs:string[][]=[];let run:string[]|undefined;series.points.forEach(point=>{const value=measuredValue(point.value,series.unit);if(value==null){run=undefined;return;}if(!run){run=[];runs.push(run);}run.push(`${x(Number(point.t_ns)/1e6)},${y(value,series.axis)}`);});return <g key={series.id}>{series.style==='line'?runs.map((r,i)=>{const [cx,cy]=r[0]!.split(',');return r.length===1?<circle key={i} cx={cx} cy={cy} r="2.5" fill={color}/>:<polyline key={i} points={r.join(' ')} fill="none" stroke={color} strokeWidth="1.65"/>;}):series.points.map(point=>{const value=measuredValue(point.value,series.unit);if(value==null)return null;const px=x(Number(point.t_ns)/1e6),py=y(value,series.axis);return series.style==='points'?<circle key={point.t_ns} cx={px} cy={py} r="2.5" fill={color}><title>{value} {series.unit}</title></circle>:<rect key={point.t_ns} x={px-2} y={Math.min(y(0,series.axis),py)} width={Math.max(2,Math.min(12,w/series.points.length*.6))} height={Math.abs(y(0,series.axis)-py)} rx="1" fill={color}><title>{value} {series.unit}</title></rect>;})}</g>;})}</g>
    {nearest!=null&&!selection&&<line x1={x(nearest)} x2={x(nearest)} y1={top} y2={top+h} stroke="var(--kpi-secondary)" strokeDasharray="2 3"/>}
    {selection&&<rect x={Math.min(selection.start,selection.end)} y={top} width={Math.abs(selection.end-selection.start)} height={h} fill="var(--kpi-selected)" stroke="var(--kpi-accent)" opacity=".7"/>}
  </svg>{nearest!=null&&!selection&&<div className="visual-plot-tooltip"><strong>{formatTimestamp(nearest,zone,english)}</strong>{data.map(series=>{const value=measuredValue(series.points.find(point=>Number(point.t_ns)/1e6===nearest)?.value,series.unit);return <div key={series.id}>{name(series.id)} · {value==null?'—':value.toLocaleString(english?'en-GB':'fr-FR',{maximumFractionDigits:2})+' '+series.unit}</div>;})}</div>}</div>;
}