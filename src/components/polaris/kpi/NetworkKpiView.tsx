import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, Settings2, Table2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { PolarisApiError } from '@/lib/polaris-api/client';
import { NETWORK_KPIS, type NetworkSeries } from './network-kpis';
import { aggregatedSeries, aggregationLabel, DEFAULT_AGGREGATION, type TemporalAggregation } from './temporal-aggregation';
import TimeRangeSelector, { TimeNavigation } from './TimeRangeSelector';
import { DEFAULT_TIME_RANGE, canAutoRefresh, formatTimestamp, rangeValidation, retentionFrom, timeBounds, timeRequest, zoomRange, zoneLabel, type TimeRange } from './time-range';

export type KpiVisualization='line'|'bar'|'pie'|'card';
const sliceColors=['var(--kpi-accent)','var(--chart-1)','var(--chart-2)','var(--chart-3)','var(--chart-4)','var(--chart-5)'];
type Props = {compact?:boolean;visualization?:KpiVisualization;id:string;t:(text:string)=>string;english:boolean;range?:TimeRange;now?:number;refresh?:number;onRangeChange?:(range:TimeRange)=>void;showSelector?:boolean;step?:number;aggregation?:TemporalAggregation;onAggregationChange?:(value:TemporalAggregation)=>void};
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);

export default function NetworkKpiView({compact=false,visualization,id,t,english,range:controlled,now,refresh=0,onRangeChange,showSelector=true,step,aggregation:controlledAggregation,onAggregationChange}:Props) {
  const [localAggregation,setLocalAggregation]=useState<TemporalAggregation>(DEFAULT_AGGREGATION);
  const aggregation=controlledAggregation??localAggregation;
  const changeAggregation=(value:TemporalAggregation)=>onAggregationChange?onAggregationChange(value):setLocalAggregation(value);
  const [local,setLocal]=useState<TimeRange>(DEFAULT_TIME_RANGE);
  const [clock,setClock]=useState(()=>Date.now());
  const [table,setTable]=useState(false);
  // Mode compact : les réglages du widget sont repliés derrière le bouton « Réglages », jamais supprimés.
  const [settings,setSettings]=useState(false);
  // Choix d’affichage local à la vue : le contrat /dashboards ne porte pas encore de type de graphique, rien n’est donc enregistré ni envoyé.
  const [view,setView]=useState<KpiVisualization>(visualization??'line');
  // Le type choisi dans la configuration du widget s’applique aussitôt à la vue déjà affichée.
  useEffect(()=>{setView(visualization??'line');},[visualization]);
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
  const measured=points.filter(point=>finite(point.value)).map(point=>point.value as number);
  const barWidth=Math.max(1,Math.min(28,605/Math.max(1,points.length)*.7));
  const causeTotal=causes.reduce((sum,cause)=>sum+(finite(cause.sessions)&&cause.sessions>0?cause.sessions:0),0);
  const share=(sessions:number)=>causeTotal>0&&finite(sessions)&&sessions>0?sessions/causeTotal*100:0;
  const whole=new Intl.NumberFormat(locale,{maximumFractionDigits:0});
  // Un affichage demandé mais impossible pour ce KPI retombe sur l’affichage par défaut, et le sélecteur le montre.
  const shown:KpiVisualization=view==='pie'&&causeTotal<=0||view==='bar'&&!runs.length||view==='card'&&!measured.length?'line':view;
  const pie=shown==='pie', card=shown==='card';
  const apiError=query.error instanceof PolarisApiError?query.error:undefined;
  const error=apiError?.status===403||apiError?.status===401?t('Accès KPI refusé')
    :apiError?.code==='SESSION_FILTER_CACHE_WARMING'?t('Index KPI en préparation')
    :apiError?.code?.includes('RETENTION')?t('Période hors de l’historique disponible')
    :apiError?.code==='KPI_TOO_MANY_BUCKETS'?t('Période trop étendue pour la granularité choisie')
    :apiError?.code==='KPI_STEP_INVALID'?t('Granularité non prise en charge par le serveur')
    :apiError?.status===404?t('Service de séries KPI indisponible'):t('Échec de la requête KPI');
  const pointerX=(event:React.PointerEvent<SVGSVGElement>)=>{const rect=event.currentTarget.getBoundingClientRect();return Math.max(51,Math.min(656,(event.clientX-rect.left)/rect.width*684));};
  // Mode compact (widgets de tableau de bord) : la place va à la mesure ; période, actualisation, navigation, visualisation et tableau s’ouvrent par « Réglages ».
  const sum=measured.reduce((total,value)=>total+value,0);
  return <section className={compact?'min-w-0 px-3 py-2':'min-w-0 px-4 py-3'} aria-label={t('Série KPI')}>
    <div className={compact&&!settings?'hidden':'mb-2 flex flex-wrap items-center gap-2'}>
      {showSelector&&<><TimeRangeSelector value={range} aggregation={aggregation} onChange={(value,interval)=>{apply(value);changeAggregation(interval);}} english={english} now={currentTime} {...(retention?{retention}:{})}/>
        <Button variant="ghost" type="button" className="kpi-control" onClick={()=>{if(canAutoRefresh(range)&&now==null)setClock(Date.now());void query.refetch();}}><RefreshCw/>{t('Actualiser')}</Button>
        {now==null&&<label className="flex items-center gap-1.5 text-xs text-muted-foreground"><input type="checkbox" checked={auto&&canAutoRefresh(range)} disabled={!canAutoRefresh(range)} onChange={event=>setAuto(event.target.checked)}/>{t('Auto · 60 s')}</label>}</>}
      <TimeNavigation range={range} now={currentTime} onChange={historical} onReset={resetZoom} english={english}/>
      {(points.length>0||causes.length>0)&&<select aria-label={t('Visualisation')} title={t('Affichage local, non enregistré avec le dashboard')} className="kpi-control" value={shown} onChange={event=>{setView(event.target.value as KpiVisualization);setTable(false);}}>
        <option value="line">{runs.length?t('Courbe'):t('Tableau')}</option>
        <option value="bar" disabled={!runs.length}>{t('Barres')}</option>
        <option value="pie" disabled={causeTotal<=0}>{t('Secteurs par cause')}</option>
        <option value="card" disabled={!measured.length}>{t('Carte')}</option>
      </select>}
      {points.length>0&&<Button variant="ghost" type="button" aria-pressed={table} className="kpi-control" onClick={()=>setTable(value=>!value)}><Table2/>{t('Tableau')}</Button>}
    </div>
    <p className={compact?'kpi-time-bounds mb-2 flex items-center gap-2':'kpi-time-bounds mb-3'}>{compact&&<Button variant="ghost" type="button" size="icon" className="h-6 w-6 shrink-0" aria-label={t('Réglages du widget')} title={t('Réglages du widget')} aria-expanded={settings} aria-pressed={settings} onClick={()=>setSettings(open=>!open)}><Settings2/></Button>}<span><time dateTime={new Date(bounds.from).toISOString()}>{formatTimestamp(bounds.from,range.zone,english)}</time> → <time dateTime={new Date(bounds.to).toISOString()}>{formatTimestamp(bounds.to,range.zone,english)}</time> · {aggregationLabel(aggregation)}</span></p>
    {validation==='retention'?<p role="alert" className="text-sm text-warning">{t('Période hors de l’historique disponible')}</p>
      :query.isPending?<p role="status" className="text-sm text-muted-foreground">{t('Chargement du KPI…')}</p>
      :query.isError?<p role="alert" className="text-sm text-danger">{error}</p>
      :!runs.length&&!causes.length?<p role="status" className="text-sm text-muted-foreground">{t('Aucune donnée pour cette période')}</p>
      :pie?<div className="flex flex-wrap items-center gap-4">
        <svg viewBox="0 0 42 42" role="img" aria-label={t('Répartition des sessions par cause')} className="h-44 w-44 shrink-0 -rotate-90">
          {(()=>{let offset=0;return causes.map((cause,index)=>{const part=share(cause.sessions);const slice=<circle key={JSON.stringify([cause.domain,cause.value])} cx="21" cy="21" r="10" pathLength="100" fill="none" stroke={sliceColors[index%sliceColors.length]} strokeWidth="20" strokeDasharray={`${part} ${100-part}`} strokeDashoffset={-offset}><title>{cause.domain} · {cause.value} : {whole.format(cause.sessions)} ({part.toFixed(1)} %)</title></circle>;offset+=part;return slice;});})()}
        </svg>
        <ul className="min-w-0 flex-1 space-y-1 text-[13px]">{causes.map((cause,index)=><li key={JSON.stringify([cause.domain,cause.value])} className="flex items-center gap-2"><span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{background:sliceColors[index%sliceColors.length]}}/><span className="truncate">{cause.domain} · {cause.value}</span><span className="ml-auto tabular-nums text-muted-foreground">{whole.format(cause.sessions)}</span><span className="w-14 text-right tabular-nums font-medium">{share(cause.sessions).toFixed(1)} %</span></li>)}</ul>
      </div>
      :card&&!table?<div>
        {/* Compteur : total exact de la période. Taux : moyenne des tranches mesurées, nommée comme telle (ce n’est pas le taux global). */}
        <p className="text-[34px] font-semibold leading-tight tabular-nums kpi-technical">{format(ratio?sum/measured.length:sum)}</p>
        <p className="text-xs text-muted-foreground">{ratio?t('Moyenne des tranches mesurées'):t('Total sur la période')}</p>
        <dl className="mt-2 grid grid-cols-3 gap-3 text-[13px]">{([[t('Dernière tranche'),measured.at(-1) as number],[t('Minimum'),Math.min(...measured)],[t('Maximum'),Math.max(...measured)]] as [string,number][]).map(([label,value])=><div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="tabular-nums font-medium">{format(value)}</dd></div>)}</dl>
      </div>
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
          {shown==='bar'
            ?points.map(point=>finite(point.value)&&Number.isFinite(x(point.t_ns))&&<rect key={point.t_ns} x={Math.max(51,Math.min(656-barWidth,x(point.t_ns)-barWidth/2))} y={y(point.value)} width={barWidth} height={Math.max(0,169-y(point.value))} fill="var(--kpi-accent)"><title>{time(point.t_ns)} · {format(point.value)}</title></rect>)
            :<>{runs.map(run=>run.length>1&&<polyline key={run[0]} points={run.join(' ')} fill="none" stroke="var(--kpi-accent)" strokeWidth="2" vectorEffect="non-scaling-stroke"/>)}
          {points.map(point=>finite(point.value)&&Number.isFinite(x(point.t_ns))&&<circle key={point.t_ns} cx={x(point.t_ns)} cy={y(point.value)} r="2" fill="var(--kpi-accent)"><title>{time(point.t_ns)} · {format(point.value)}</title></circle>)}</>}
          <text x="51" y="188" fill="currentColor" fontSize="10">{time(points[0]?.t_ns??'')}</text><text x="656" y="188" textAnchor="end" fill="currentColor" fontSize="10">{time(points.at(-1)?.t_ns??'')}</text>
        </svg>
      </>}
  </section>;
}
