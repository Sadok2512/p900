import React, { useState } from 'react';
import { RefreshCw, Table2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { PolarisApiError, request } from '@/lib/polaris-api/client';
import { KPI_RANGES, NETWORK_KPIS, kpiWindow, type NetworkSeries } from './network-kpis';

type Props = { id:string; t:(text:string)=>string; english:boolean; widget?: {minutes:number;step:number;now:number;refresh:number} };
const finite = (value:unknown): value is number => typeof value==='number' && Number.isFinite(value);

export default function NetworkKpiView({id,t,english,widget}:Props) {
  const [range,setRange] = useState(0);
  const [clock,setClock] = useState(()=>Date.now());
  const [table,setTable] = useState(false);
  const interval = KPI_RANGES[range] ?? KPI_RANGES[0];
  const params = widget ? kpiWindow(widget.minutes,widget.step,widget.now) : kpiWindow(interval.minutes,interval.step,clock);
  const query = useQuery({
    queryKey:['polaris','kpi-series',id,params,widget?.refresh ?? 0],
    queryFn:({signal})=>request<NetworkSeries>('/kpi/series',{params:{kpi:id,...params},signal}),
    retry:false,
    staleTime:60_000,
  });
  const locale = english?'en-GB':'fr-FR';
  const unit = NETWORK_KPIS.find(kpi=>kpi.id===id)?.unit;
  const ratio = unit==='%';
  const data = query.data?.data;
  const points = data?.points ?? [];
  const causes = data?.causes ?? [];
  const format = (value:unknown) => finite(value)?new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(value*(ratio?100:1))+(ratio?' %':''):'—';
  const time = (stamp:string) => {
    const ms = Number(stamp)/1e6;
    return Number.isFinite(ms)?new Date(ms).toLocaleString(locale,{timeZone:'UTC',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'—';
  };
  const peak = ratio?1:Math.max(2,2*Math.ceil(Math.max(0,...points.map(point=>finite(point.value)?point.value:0))/2));
  const coords = (value:number,index:number) => [51+index*605/Math.max(1,points.length-1),169-value/peak*146] as const;
  const runs: string[][] = [];
  let previous: string[] | undefined;
  points.forEach((point,index)=>{
    if(!finite(point.value)) {previous=undefined;return;}
    if(!previous) {previous=[];runs.push(previous);}
    previous.push(coords(point.value,index).join(','));
  });
  const apiError = query.error instanceof PolarisApiError ? query.error : undefined;
  const error = apiError?.status===403 || apiError?.status===401 ? t('Accès KPI refusé')
    : apiError?.code==='SESSION_FILTER_CACHE_WARMING' ? t('Index KPI en préparation')
    : apiError?.status===404 ? t('Service de séries KPI indisponible')
    : t('Échec de la requête KPI');
  return <section className="min-w-0 px-4 py-3" aria-label={t('Série KPI')}>
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {!widget && <>
      <select aria-label={t('Période')} value={range} onChange={event=>{setRange(Number(event.target.value));setClock(Date.now());}} className="h-8 rounded-md border border-border bg-card px-2 text-[12px]">
        {KPI_RANGES.map((choice,index)=><option key={choice.minutes} value={index}>{english && choice.minutes === 10080 ? '7 d' : choice.label}</option>)}
      </select>
      <Button variant="ghost" type="button" className="kpi-control" onClick={()=>{const now = Date.now(); if (kpiWindow(interval.minutes, interval.step, now).to === params.to) void query.refetch(); else setClock(now);}}><RefreshCw/>{t('Actualiser')}</Button></>}
      {points.length>0&&<Button variant="ghost" type="button" aria-pressed={table} className="kpi-control" onClick={()=>setTable(value=>!value)}><Table2/>{t('Tableau')}</Button>}
      <span className="text-[11.5px] text-muted-foreground">{t('Historique')} · UTC</span>
    </div>
    {query.isPending?<p role="status" className="text-sm text-muted-foreground">{t('Chargement du KPI…')}</p>
    :query.isError?<p role="alert" className="text-sm text-danger">{error}</p>
    :!runs.length&&!causes.length?<p role="status" className="text-sm text-muted-foreground">{t('Aucune donnée pour cette période')}</p>
    :causes.length>0||table?<div className="max-h-96 overflow-auto scroll-thin"><table className="w-full text-[13px]"><thead className="sticky top-0 bg-surface-2"><tr><th scope="col" className="p-2 text-left">{causes.length?t('Cause'):t('Tranche UTC')}</th><th scope="col" className="p-2 text-right">{causes.length?t('Sessions'):t('Valeur')}</th></tr></thead><tbody>
      {causes.length?causes.map(cause=><tr key={JSON.stringify([cause.domain,cause.value])} className="border-b border-border-subtle"><td className="p-2">{cause.domain} · {cause.value}</td><td className="p-2 text-right tabular-nums">{format(cause.sessions)}</td></tr>):points.map(point=><tr key={point.t_ns} className="border-b border-border-subtle"><td className="p-2">{time(point.t_ns)}</td><td className="p-2 text-right tabular-nums">{format(point.value)}</td></tr>)}
    </tbody></table></div>
    :<>
      <p className="text-[23px] font-semibold tabular-nums kpi-technical">{format(points.at(-1)?.value)} <span className="text-xs font-normal text-muted-foreground">{t('Dernière tranche')}</span></p>
      <svg viewBox="0 0 684 202" role="img" aria-label={t('Série chronologique du KPI')} className="mt-2 max-h-80 w-full text-muted-foreground">
        {[0,0.5,1].map(level=><g key={level}><line x1="51" x2="656" y1={coords(peak*level,0)[1]} y2={coords(peak*level,0)[1]} stroke="var(--border)"/><text x="45" y={coords(peak*level,0)[1]+4} textAnchor="end" fill="currentColor" fontSize="10">{format(peak*level)}</text></g>)}
        {runs.map(run=>run.length>1&&<polyline key={run[0]} points={run.join(' ')} fill="none" stroke="var(--kpi-accent)" strokeWidth="2" vectorEffect="non-scaling-stroke"/>)}
        {points.map((point,index)=>finite(point.value)&&<circle key={point.t_ns} cx={coords(point.value,index)[0]} cy={coords(point.value,index)[1]} r="2" fill="var(--kpi-accent)"><title>{time(point.t_ns)} · {format(point.value)}</title></circle>)}
        <text x="51" y="188" fill="currentColor" fontSize="10">{time(points[0]?.t_ns??'')}</text><text x="656" y="188" textAnchor="end" fill="currentColor" fontSize="10">{time(points.at(-1)?.t_ns??'')}</text>
      </svg>
    </>}
  </section>;
}
