import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, Table2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { PolarisApiError } from '@/lib/polaris-api/client';
import { NETWORK_KPIS, type NetworkSeries } from './network-kpis';
import { aggregatedSeries, aggregationLabel, DEFAULT_AGGREGATION, type TemporalAggregation } from './temporal-aggregation';
import TimeRangeSelector, { TimeNavigation } from './TimeRangeSelector';
import { DEFAULT_TIME_RANGE, canAutoRefresh, formatTimestamp, rangeValidation, retentionFrom, timeBounds, timeRequest, zoomRange, zoneLabel, type TimeRange } from './time-range';

type Props = {id:string;t:(text:string)=>string;english:boolean;range?:TimeRange;now?:number;refresh?:number;onRangeChange?:(range:TimeRange)=>void;showSelector?:boolean;step?:number;aggregation?:TemporalAggregation;onAggregationChange?:(value:TemporalAggregation)=>void};
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);

export default function NetworkKpiView({id,t,english,range:controlled,now,refresh=0,onRangeChange,showSelector=true,step,aggregation:controlledAggregation,onAggregationChange}:Props) {
  const [localAggregation,setLocalAggregation]=useState<TemporalAggregation>(DEFAULT_AGGREGATION);
  const aggregation=controlledAggregation??localAggregation;
  const changeAggregation=(value:TemporalAggregation)=>onAggregationChange?onAggregationChange(value):setLocalAggregation(value);
  const [local,setLocal]=useState<TimeRange>(DEFAULT_TIME_RANGE);
  const [clock,setClock]=useState(()=>Date.now());
  const [table,setTable]=useState(false);
  const [auto,setAuto]=useState(false);
  const [selection,setSelection]=useState<{start:number;end:number}>();
  const [zoomBase,setZoomBase]=useState<TimeRange>();
  const lastZoom=useRef<string|undefined>(undefined);
  const range=controlled??local;
  const currentTime=now??clock;
  const params=timeRequest(range,currentTime,step);
  const bounds=timeBounds(range,currentTime);
  const change=(value:TimeRange)=>{if(onRangeChange)onRangeChange(value);else setLocal(value);};
  const query=useQuery({
    queryKey:['polaris','kpi-series',id,params,aggregation,refresh],
    queryFn:({signal})=>aggregatedSeries(id,range,currentTime,aggregation,signal),
    retry:false,staleTime:60_000,refetchOnWindowFocus:false,
  });
  const retention=retentionFrom(query.data?.data?.retention??query.data?.meta['retention']);
  const validation=rangeValidation(range,currentTime,retention);
  useEffect(()=>{
    if(!auto||!canAutoRefresh(range)||now!=null)return;
    const timer=setInterval(()=>{if(!document.hidden)setClock(Date.now());},60_000);
    return ()=>clearInterval(timer);
  },[auto,range,now]);
  useEffect(()=>{if(JSON.stringify(range)!==lastZoom.current)setZoomBase(undefined);},[range]);
  const apply=(value:TimeRange)=>{setZoomBase(undefined);change(value);};
  const historical=(value:TimeRange)=>{if(!zoomBase)setZoomBase(range);lastZoom.current=JSON.stringify(value);change(value);};
  const resetZoom=()=>{change(zoomBase??DEFAULT_TIME_RANGE);setZoomBase(undefined);};
  const locale=english?'en-GB':'fr-FR';
  const ratio=NETWORK_KPIS.find(kpi=>kpi.id===id)?.unit==='%';
  const points=Array.isArray(query.data?.data?.points)?query.data.data.points:[];
  const causes=Array.isArray(query.data?.data?.causes)?query.data.data.causes:[];
  const format=(value:unknown)=>finite(value)?new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(value*(ratio?100:1))+(ratio?' %':''):'—';
  const time=(stamp:string)=>{const ms=Number(stamp)/1e6;return stamp&&Number.isFinite(ms)?formatTimestamp(ms,range.zone,english):'—';};
  const peak=ratio?1:Math.max(2,2*Math.ceil(Math.max(0,...points.map(point=>finite(point.value)?point.value:0))/2));
  const x=(stamp:string)=>51+(Number(stamp)/1e6-bounds.from)/(bounds.to-bounds.from)*605;
  const y=(value:number)=>169-value/peak*146;
  const runs:string[][]=[];
  let previous:string[]|undefined;
  points.forEach(point=>{if(!finite(point.value)||!Number.isFinite(x(point.t_ns))){previous=undefined;return;}if(!previous){previous=[];runs.push(previous);}previous.push(`${x(point.t_ns)},${y(point.value)}`);});
  const apiError=query.error instanceof PolarisApiError?query.error:undefined;
  const error=apiError?.status===403||apiError?.status===401?t('Accès KPI refusé')
    :apiError?.code==='SESSION_FILTER_CACHE_WARMING'?t('Index KPI en préparation')
    :apiError?.code?.includes('RETENTION')?t('Période hors de l’historique disponible')
    :apiError?.code==='KPI_TOO_MANY_BUCKETS'?t('Période trop étendue pour la granularité choisie')
    :apiError?.code==='KPI_STEP_INVALID'?t('Granularité non prise en charge par le serveur')
    :apiError?.status===404?t('Service de séries KPI indisponible'):t('Échec de la requête KPI');
  const pointerX=(event:React.PointerEvent<SVGSVGElement>)=>{const rect=event.currentTarget.getBoundingClientRect();return Math.max(51,Math.min(656,(event.clientX-rect.left)/rect.width*684));};
  return <section className="min-w-0 px-4 py-3" aria-label={t('Série KPI')}>
    <div className="mb-2 flex flex-wrap items-center gap-2">
      {showSelector&&<><TimeRangeSelector value={range} aggregation={aggregation} onChange={(value,interval)=>{apply(value);changeAggregation(interval);}} english={english} now={currentTime} {...(retention?{retention}:{})}/>
        <Button variant="ghost" type="button" className="kpi-control" onClick={()=>{if(canAutoRefresh(range)&&now==null)setClock(Date.now());void query.refetch();}}><RefreshCw/>{t('Actualiser')}</Button>
        {now==null&&<label className="flex items-center gap-1.5 text-xs text-muted-foreground"><input type="checkbox" checked={auto&&canAutoRefresh(range)} disabled={!canAutoRefresh(range)} onChange={event=>setAuto(event.target.checked)}/>{t('Auto · 60 s')}</label>}</>}
      <TimeNavigation range={range} now={currentTime} onChange={historical} onReset={resetZoom} english={english}/>
      {points.length>0&&<Button variant="ghost" type="button" aria-pressed={table} className="kpi-control" onClick={()=>setTable(value=>!value)}><Table2/>{t('Tableau')}</Button>}
    </div>
    <p className="kpi-time-bounds mb-3"><time dateTime={new Date(bounds.from).toISOString()}>{formatTimestamp(bounds.from,range.zone,english)}</time> → <time dateTime={new Date(bounds.to).toISOString()}>{formatTimestamp(bounds.to,range.zone,english)}</time> · {aggregationLabel(aggregation)}</p>
    {validation==='retention'?<p role="alert" className="text-sm text-warning">{t('Période hors de l’historique disponible')}</p>
      :query.isPending?<p role="status" className="text-sm text-muted-foreground">{t('Chargement du KPI…')}</p>
      :query.isError?<p role="alert" className="text-sm text-danger">{error}</p>
      :!runs.length&&!causes.length?<p role="status" className="text-sm text-muted-foreground">{t('Aucune donnée pour cette période')}</p>
      :causes.length>0||table?<div className="max-h-96 overflow-auto scroll-thin"><table className="w-full text-[13px]"><thead className="sticky top-0 bg-surface-2"><tr><th scope="col" className="p-2 text-left">{causes.length?t('Cause'):t('Date et heure')}</th><th scope="col" className="p-2 text-right">{causes.length?t('Sessions'):t('Valeur')}</th></tr></thead><tbody>
        {causes.length?causes.map(cause=><tr key={JSON.stringify([cause.domain,cause.value])} className="border-b border-border-subtle"><td className="p-2">{cause.domain} · {cause.value}</td><td className="p-2 text-right tabular-nums">{format(cause.sessions)}</td></tr>):points.map(point=><tr key={point.t_ns} className="border-b border-border-subtle"><td className="p-2">{time(point.t_ns)}</td><td className="p-2 text-right tabular-nums">{format(point.value)}</td></tr>)}
      </tbody></table></div>:<>
        <p className="text-[23px] font-semibold tabular-nums kpi-technical">{format(points.at(-1)?.value)} <span className="text-xs font-normal text-muted-foreground">{t('Dernière tranche')}</span></p>
        <svg viewBox="0 0 684 202" role="img" aria-label={t('Série chronologique du KPI')} className="kpi-time-chart mt-2 max-h-80 w-full text-muted-foreground"
          onPointerDown={event=>{if(event.button!==0)return;event.currentTarget.setPointerCapture(event.pointerId);const start=pointerX(event);setSelection({start,end:start});}}
          onPointerMove={event=>{if(selection)setSelection({...selection,end:pointerX(event)});}}
          onPointerCancel={()=>setSelection(undefined)}
          onPointerUp={event=>{if(selection){const end=pointerX(event);if(Math.abs(end-selection.start)>3){const chosen=zoomRange(bounds.from+(selection.start-51)/605*(bounds.to-bounds.from),bounds.from+(end-51)/605*(bounds.to-bounds.from),range.zone);if(chosen)historical(chosen);}setSelection(undefined);}}}>
          {[0,.5,1].map(level=><g key={level}><line x1="51" x2="656" y1={y(peak*level)} y2={y(peak*level)} stroke="var(--border)"/><text x="45" y={y(peak*level)+4} textAnchor="end" fill="currentColor" fontSize="10">{format(peak*level)}</text></g>)}
          {selection&&<rect className="kpi-time-chart-selection" x={Math.min(selection.start,selection.end)} y="23" width={Math.abs(selection.end-selection.start)} height="146"/>}
          {runs.map(run=>run.length>1&&<polyline key={run[0]} points={run.join(' ')} fill="none" stroke="var(--kpi-accent)" strokeWidth="2" vectorEffect="non-scaling-stroke"/>)}
          {points.map(point=>finite(point.value)&&Number.isFinite(x(point.t_ns))&&<circle key={point.t_ns} cx={x(point.t_ns)} cy={y(point.value)} r="2" fill="var(--kpi-accent)"><title>{time(point.t_ns)} · {format(point.value)}</title></circle>)}
          <text x="51" y="188" fill="currentColor" fontSize="10">{time(points[0]?.t_ns??'')}</text><text x="656" y="188" textAnchor="end" fill="currentColor" fontSize="10">{time(points.at(-1)?.t_ns??'')}</text>
        </svg>
      </>}
  </section>;
}
