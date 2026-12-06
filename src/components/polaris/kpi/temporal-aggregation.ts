import { PolarisApiError, request } from '@/lib/polaris-api/client';
import type { NetworkSeries } from './network-kpis';
import { timeBounds, timeRequest, type TimeBounds, type TimeRange } from './time-range';

export const AGGREGATIONS = [
  {value:'15m',label:'15 min'}, {value:'1h',label:'1 h'},
  {value:'1d',label:'1D'}, {value:'1w',label:'1S'}, {value:'1M',label:'1M'},
] as const;
export type TemporalAggregation = typeof AGGREGATIONS[number]['value'];
export type GraphAggregation = TemporalAggregation | 'global';
export const DEFAULT_AGGREGATION:TemporalAggregation = '15m';
export const aggregationLabel = (value:TemporalAggregation)=>AGGREGATIONS.find(option=>option.value===value)?.label??'15 min';
export const effectiveAggregation = (global:TemporalAggregation, individual?:GraphAggregation):TemporalAggregation=>individual&&individual!=='global'?individual:global;
export const fixedAggregationStep = (value:TemporalAggregation)=>value==='15m'?900:value==='1h'?3600:undefined;
export const storedAggregation = (step:number):TemporalAggregation|undefined=>step===900?'15m':step===3600?'1h':undefined;

/** Calendar boundaries are UTC instants; weeks start Monday and months use actual dates. */
export function aggregationBuckets(bounds:TimeBounds, aggregation:TemporalAggregation):TimeBounds[] {
  const fixed=fixedAggregationStep(aggregation);
  const date=new Date(bounds.from);
  let cursor:number;
  if(fixed)cursor=Math.floor(bounds.from/(fixed*1000))*fixed*1000;
  else {
    date.setUTCHours(0,0,0,0);
    if(aggregation==='1w')date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
    if(aggregation==='1M')date.setUTCDate(1);
    cursor=date.getTime();
  }
  const buckets:TimeBounds[]=[];
  while(cursor<bounds.to) {
    const next=new Date(cursor);
    if(fixed)next.setTime(cursor+fixed*1000);
    else if(aggregation==='1M')next.setUTCMonth(next.getUTCMonth()+1);
    else next.setUTCDate(next.getUTCDate()+(aggregation==='1w'?7:1));
    buckets.push({from:Math.max(cursor,bounds.from),to:Math.min(next.getTime(),bounds.to)});
    if(buckets.length>500)throw new PolarisApiError('KPI_TOO_MANY_BUCKETS','Période trop étendue pour la granularité choisie',400);
    cursor=next.getTime();
  }
  return buckets;
}

/** Ask the existing validated server formula for each calendar bucket, never average ratios. */
export async function aggregatedSeries(kpi:string,range:TimeRange,now:number,aggregation:TemporalAggregation,signal:AbortSignal) {
  const bounds=timeBounds(range,now);
  const step=fixedAggregationStep(aggregation);
  if(!step&&(kpi.startsWith('user:')||/^[A-Z][A-Z0-9_]+$/.test(kpi)))return request<NetworkSeries>('/kpi/series',{params:{kpi,from:String(BigInt(Math.trunc(bounds.from))*1_000_000n),to:String(BigInt(Math.trunc(bounds.to))*1_000_000n),granularity:aggregation},signal});
  if(step||kpi==='kpi.causes.top')return request<NetworkSeries>('/kpi/series',{params:{kpi,...timeRequest(range,now,step??86400)},signal});
  const buckets=aggregationBuckets(bounds,aggregation);
  const results:Array<Awaited<ReturnType<typeof request<NetworkSeries>>>>=[];
  let index=0;
  await Promise.all(Array.from({length:Math.min(4,buckets.length)},async()=>{
    while(index<buckets.length) {
      if(signal.aborted)throw new DOMException('Aborted','AbortError');
      const current=index++,bucket=buckets[current];
      if(!bucket)continue;
      const interval:TimeRange={mode:'absolute',from:new Date(bucket.from).toISOString(),to:new Date(bucket.to).toISOString(),zone:'UTC'};
      // The server requires whole seconds and a minimum step of 60 seconds.
      const bucketStep=Math.max(60,Math.ceil((bucket.to-bucket.from)/1000));
      results[current]=await request<NetworkSeries>('/kpi/series',{params:{kpi,...timeRequest(interval,now,bucketStep)},signal});
    }
  }));
  const first=results[0];
  if(!first)throw new PolarisApiError('KPI_RANGE_INVALID','Période invalide',400);
  return {...first,data:{...first.data,points:results.flatMap((result,i)=>{
    const bucket=buckets[i],points=result.data.points??[];
    if(!bucket||!points.length)return [];
    if(points.length!==1)throw new PolarisApiError('KPI_AGGREGATION_UNSUPPORTED','Agrégation non prise en charge par le serveur',400);
    const point=points[0];
    return point?[{...point,t_ns:String(BigInt(Math.round(bucket.from))*1_000_000n)}]:[];
  })}};
}