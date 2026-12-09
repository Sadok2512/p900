import PolarisCartesian from './PolarisCartesian';
import { ChartLegend, chartRequestError, missingMeasurements } from './PolarisChart';
import { KPI_SERIES_PALETTE } from './visual-graph';
import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Settings2, Table2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { PolarisApiError, publicationBusyCode } from '@/lib/polaris-api/client';
import { NETWORK_KPIS } from './network-kpis';
import { aggregatedSeries, aggregationLabel, DEFAULT_AGGREGATION, type TemporalAggregation } from './temporal-aggregation';
import TimeRangeSelector, { TimeNavigation } from './TimeRangeSelector';
import { DEFAULT_TIME_RANGE, canAutoRefresh, formatTimestamp, rangeValidation, retentionFrom, timeBounds, timeRequest, zoomRange, type TimeRange } from './time-range';

export type KpiVisualization='line'|'bar'|'pie'|'card';
const sliceColors=KPI_SERIES_PALETTE;
type Props = {compact?:boolean;available?:boolean;visualization?:KpiVisualization;id:string;t:(text:string)=>string;english:boolean;range?:TimeRange;now?:number;refresh?:number;onRangeChange?:(range:TimeRange)=>void;showSelector?:boolean;step?:number;aggregation?:TemporalAggregation;onAggregationChange?:(value:TemporalAggregation)=>void};
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);

export default function NetworkKpiView({compact=false,available=true,visualization,id,t,english,range:controlled,now,refresh=0,onRangeChange,showSelector=true,step,aggregation:controlledAggregation,onAggregationChange}:Props) {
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
  const [auto,setAuto]=useState(false);
  const [hidden,setHidden]=useState(false);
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
    enabled:available,retry:false,staleTime:60_000,refetchOnWindowFocus:false,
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
  const measured=points.filter(point=>finite(point.value)).map(point=>point.value as number);
  const definition=NETWORK_KPIS.find(kpi=>kpi.id===id);
  const seriesName=(english?definition?.en:definition?.name)??id;
  const causeTotal=causes.reduce((sum,cause)=>sum+(finite(cause.sessions)&&cause.sessions>0?cause.sessions:0),0);
  const share=(sessions:number)=>causeTotal>0&&finite(sessions)&&sessions>0?sessions/causeTotal*100:0;
  const whole=new Intl.NumberFormat(locale,{maximumFractionDigits:0});
  // Un affichage demandé mais impossible pour ce KPI retombe sur l’affichage par défaut, et le sélecteur le montre.
  const shown:KpiVisualization=view==='pie'&&causeTotal<=0||view==='card'&&!measured.length?'line':view;
  const pie=shown==='pie', card=shown==='card';
  const apiError=query.error instanceof PolarisApiError?query.error:undefined;
  const error=apiError?.status===403||apiError?.status===401?t('Accès KPI refusé')
    :apiError?.code==='SESSION_FILTER_CACHE_WARMING'?t('Index KPI en préparation')
    :apiError?.code?.includes('RETENTION')?t('Période hors de l’historique disponible')
    :publicationBusyCode(apiError?.code)?t('Publication en cours sur le lab')
    :apiError?.code==='KPI_TOO_MANY_BUCKETS'?t('Période trop étendue pour la granularité choisie')
    :apiError?.code==='KPI_STEP_INVALID'?t('Granularité non prise en charge par le serveur')
    :apiError?.status===404?t('Service de séries KPI indisponible'):t('Échec de la requête KPI');
  const status=!available?{text:t('KPI indisponible')}
    :validation==='retention'?{error:true,text:t('Période hors de l’historique disponible')}
    :query.isError?{...chartRequestError(query.error,english),...(error!==t('Échec de la requête KPI')?{text:error}:{})}
    :query.isPending?{text:t('Chargement du KPI…')}
    :hidden?{text:english?'No visible series':'Aucune série visible'}
    :!measured.length?{text:missingMeasurements(english)}:undefined;
  // Mode compact (widgets de tableau de bord) : la place va à la mesure ; période, actualisation, navigation, visualisation et tableau s’ouvrent par « Réglages ».
  const sum=measured.reduce((total,value)=>total+value,0);
  return <section className={compact?'min-w-0 px-3 py-2':'min-w-0 px-4 py-3'} aria-label={t('Série KPI')}>
    <div className={compact&&!settings?'hidden':'mb-2 flex flex-wrap items-center gap-2'}>
      {showSelector&&<><TimeRangeSelector value={range} aggregation={aggregation} onChange={(value,interval)=>{apply(value);changeAggregation(interval);}} english={english} now={currentTime} {...(retention?{retention}:{})}/>
        <Button variant="ghost" type="button" className="kpi-control" onClick={()=>{if(canAutoRefresh(range)&&now==null)setClock(Date.now());void query.refetch();}}><RefreshCw/>{t('Actualiser')}</Button>
        {now==null&&<label className="flex items-center gap-1.5 text-xs text-muted-foreground"><input type="checkbox" checked={auto&&canAutoRefresh(range)} disabled={!canAutoRefresh(range)} onChange={event=>setAuto(event.target.checked)}/>{t('Auto · 60 s')}</label>}</>}
      <TimeNavigation range={range} now={currentTime} onChange={historical} onReset={resetZoom} english={english}/>
      {(points.length>0||causes.length>0)&&<select aria-label={t('Visualisation')} title={t('Affichage local, non enregistré avec le dashboard')} className="kpi-control" value={shown} onChange={event=>{setView(event.target.value as KpiVisualization);setTable(false);}}>
        <option value="line">{t('Courbe')}</option>
        <option value="bar">{t('Barres')}</option>
        <option value="pie" disabled={causeTotal<=0}>{t('Secteurs par cause')}</option>
        <option value="card" disabled={!measured.length}>{t('Carte')}</option>
      </select>}
      {points.length>0&&<Button variant="ghost" type="button" aria-pressed={table} className="kpi-control" onClick={()=>setTable(value=>!value)}><Table2/>{t('Tableau')}</Button>}
    </div>
    <p className={compact?'kpi-time-bounds mb-2 flex items-center gap-2':'kpi-time-bounds mb-3'}>{compact&&<Button variant="ghost" type="button" size="icon" className="h-6 w-6 shrink-0" aria-label={t('Réglages du widget')} title={t('Réglages du widget')} aria-expanded={settings} aria-pressed={settings} onClick={()=>setSettings(open=>!open)}><Settings2/></Button>}<span><time dateTime={new Date(bounds.from).toISOString()}>{formatTimestamp(bounds.from,range.zone,english)}</time> → <time dateTime={new Date(bounds.to).toISOString()}>{formatTimestamp(bounds.to,range.zone,english)}</time> · {aggregationLabel(aggregation)}</span></p>
    {pie?<div className="flex flex-col items-center gap-2">
        <svg viewBox="0 0 42 42" role="img" aria-label={t('Répartition des sessions par cause')} className="h-44 w-44 shrink-0 -rotate-90">
          {(()=>{let offset=0;return causes.map((cause,index)=>{const part=share(cause.sessions);const slice=<circle key={JSON.stringify([cause.domain,cause.value])} cx="21" cy="21" r="10" pathLength="100" fill="none" stroke={sliceColors[index%sliceColors.length]} strokeWidth="20" strokeDasharray={`${part} ${100-part}`} strokeDashoffset={-offset}><title>{cause.domain} · {cause.value} : {whole.format(cause.sessions)} ({part.toFixed(1)} %)</title></circle>;offset+=part;return slice;});})()}
        </svg>
        <ul className="w-full max-w-lg space-y-1 text-xs">{causes.map((cause,index)=><li key={JSON.stringify([cause.domain,cause.value])} className="flex items-center gap-2"><span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{background:sliceColors[index%sliceColors.length]}}/><span className="truncate">{cause.domain} · {cause.value}</span><span className="ml-auto tabular-nums text-muted-foreground">{whole.format(cause.sessions)}</span><span className="w-14 text-right tabular-nums font-medium">{share(cause.sessions).toFixed(1)} %</span></li>)}</ul>
      </div>
      :card&&!table?<div>
        {/* Compteur : total exact de la période. Taux : moyenne des tranches mesurées, nommée comme telle (ce n’est pas le taux global). */}
        <p className="text-[34px] font-semibold leading-tight tabular-nums kpi-technical">{format(ratio?sum/measured.length:sum)}</p>
        <p className="text-xs text-muted-foreground">{ratio?t('Moyenne des tranches mesurées'):t('Total sur la période')}</p>
        <dl className="mt-2 grid grid-cols-3 gap-3 text-[13px]">{([[t('Dernière tranche'),measured.at(-1) as number],[t('Minimum'),Math.min(...measured)],[t('Maximum'),Math.max(...measured)]] as [string,number][]).map(([label,value])=><div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="tabular-nums font-medium">{format(value)}</dd></div>)}</dl>
      </div>
      :causes.length>0||table&&points.length>0?<div className="max-h-96 overflow-auto scroll-thin"><table className="w-full text-[13px]"><thead className="sticky top-0 bg-surface-2"><tr><th scope="col" className="p-2 text-left">{causes.length?t('Cause'):t('Date et heure')}</th><th scope="col" className="p-2 text-right">{causes.length?t('Sessions'):t('Valeur')}</th></tr></thead><tbody>
        {causes.length?causes.map(cause=><tr key={JSON.stringify([cause.domain,cause.value])} className="border-b border-border-subtle"><td className="p-2">{cause.domain} · {cause.value}</td><td className="p-2 text-right tabular-nums">{format(cause.sessions)}</td></tr>):points.map(point=><tr key={point.t_ns} className="border-b border-border-subtle"><td className="p-2">{time(point.t_ns)}</td><td className="p-2 text-right tabular-nums">{format(point.value)}</td></tr>)}
      </tbody></table></div>:<>
        <p className="text-[23px] font-semibold tabular-nums kpi-technical">{format(points.at(-1)?.value)} <span className="text-xs font-normal text-muted-foreground">{t('Dernière tranche')}</span></p>
        <div className="h-52">
          <PolarisCartesian status={status} axisUnits={{left:definition?.unit??''}} bounds={bounds} english={english} zone={range.zone} label={t('Série chronologique du KPI')}
            data={hidden?[]:[{id,name:seriesName,kind:shown==='bar'?'bar':'line',axis:'left',unit:definition?.unit??'',color:'var(--polaris-turquoise)',
              points:points.map(point=>({time:Number(point.t_ns)/1e6,value:finite(point.value)?point.value*(ratio?100:1):null}))}]}
            onZoom={(from,to)=>{const next=zoomRange(from,to,range.zone);if(next)historical(next);}}/>
        </div>
        <ChartLegend items={[{id,name:seriesName,color:'var(--polaris-turquoise)',visible:!hidden}]} onToggle={()=>setHidden(value=>!value)}/>
      </>}
  </section>;
}
