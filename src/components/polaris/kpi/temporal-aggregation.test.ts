import { afterEach, describe, expect, it, vi } from 'vitest';
import { AGGREGATIONS, DEFAULT_AGGREGATION, aggregatedSeries, aggregationBuckets, effectiveAggregation } from './temporal-aggregation';
import { dashboardGraphAggregation, legacyWidgetTime, widgetAggregation } from './dashboard-time';
import { dashboardWrite, type Widget } from './dashboard-api';
import type { TimeRange } from './time-range';

const bounds=(from:string,to:string)=>({from:Date.parse(from),to:Date.parse(to)});
const range:TimeRange={mode:'absolute',from:'2026-12-01T00:00:00Z',to:'2026-12-02T00:00:00Z',zone:'UTC'};
const widget:Widget={kpi:'kpi.sessions.total',title:'',window_s:86400,step_s:60,layout:{x:0,y:0,w:6,h:4}};
afterEach(()=>vi.unstubAllGlobals());
describe('independent temporal aggregation',()=>{
  it('offers the five specified intervals with a fifteen-minute default',()=>{expect(AGGREGATIONS.map(a=>a.value)).toEqual(['15m','1h','1d','1w','1M']);expect(DEFAULT_AGGREGATION).toBe('15m');});
  it('produces 96 buckets for an aligned 24-hour interval at fifteen minutes',()=>{const buckets=aggregationBuckets(bounds(range.from,range.to),'15m');expect(buckets).toHaveLength(96);expect(buckets[0]).toEqual(bounds('2026-12-01T00:00:00Z','2026-12-01T00:15:00Z'));});
  it('produces 24 one-hour buckets without changing the period',()=>{const buckets=aggregationBuckets(bounds(range.from,range.to),'1h');expect(buckets).toHaveLength(24);expect(buckets.at(-1)?.to).toBe(Date.parse(range.to));});
  it('aligns daily buckets at UTC midnight and preserves partial edges',()=>{expect(aggregationBuckets(bounds('2026-12-01T12:00:00Z','2026-12-03T12:00:00Z'),'1d')).toEqual([bounds('2026-12-01T12:00:00Z','2026-12-02T00:00:00Z'),bounds('2026-12-02T00:00:00Z','2026-12-03T00:00:00Z'),bounds('2026-12-03T00:00:00Z','2026-12-03T12:00:00Z')]);});
  it('uses Monday as the week boundary',()=>{expect(aggregationBuckets(bounds('2026-12-06T00:00:00Z','2026-12-14T00:00:00Z'),'1w')).toEqual([bounds('2026-12-06T00:00:00Z','2026-12-07T00:00:00Z'),bounds('2026-12-07T00:00:00Z','2026-12-14T00:00:00Z')]);});
  it('uses actual calendar months, including leap February, never thirty-day approximations',()=>{const buckets=aggregationBuckets(bounds('2028-01-01T00:00:00Z','2028-04-01T00:00:00Z'),'1M');expect(buckets.map(b=>(b.to-b.from)/86400000)).toEqual([31,29,31]);});
  it('preserves individual overrides when global aggregation changes',()=>{expect(effectiveAggregation('1M','1h')).toBe('1h');expect(effectiveAggregation('1w','global')).toBe('1w');expect(dashboardGraphAggregation({...widget,aggregation:'1h'},'1M')).toBe('1h');});
  it('keeps aggregation independent from relative and absolute periods',()=>{const original={...widget,time_range:range,aggregation:'1w' as const};expect(dashboardGraphAggregation(original,'15m')).toBe('1w');expect(dashboardGraphAggregation({...original,time_range:{mode:'relative',minutes:1440,zone:'UTC'}},'15m')).toBe('1w');});
  it('copies the aggregation override with a duplicated graph',()=>{const original={...widget,aggregation:'1M' as const};const copy={...original,layout:{x:6,y:0,w:6,h:4}};expect(copy.aggregation).toBe('1M');expect(dashboardGraphAggregation(copy,'15m')).toBe('1M');});
  it('round-trips compatible individual aggregation through step_s',()=>{expect(legacyWidgetTime({...widget,aggregation:'15m'}).step_s).toBe(900);const saved=legacyWidgetTime({...widget,aggregation:'1h'});expect(saved.step_s).toBe(3600);expect(widgetAggregation({...widget,...saved})).toBe('1h');});
  it('never silently discards global or calendar aggregation on save',()=>{const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);for(const aggregation of ['1d','1w','1M','global'] as const)expect(()=>dashboardWrite({name:'Test',description:'',visibility:'private',widgets:[{...widget,aggregation}]})).toThrow('agrégation globale ou calendaire');expect(()=>dashboardWrite({name:'Test',description:'',visibility:'private',aggregation:'15m'})).toThrow('agrégation globale ou calendaire');expect(fetcher).not.toHaveBeenCalled();});
  it('does not silently coarsen the selected aggregation for an overly long range',()=>{expect(()=>aggregationBuckets(bounds('2026-01-01T00:00:00Z','2026-02-01T00:00:00Z'),'15m')).toThrow('Période trop étendue');});
});

describe('validated server calculation requests',()=>{
  it('sends the actual fifteen-minute interval to KPI queries',async()=>{
    const fetcher=vi.fn(async(_url:string)=>new Response(JSON.stringify({data:{points:[]},meta:{}}),{status:200}));vi.stubGlobal('fetch',fetcher);
    await aggregatedSeries('kpi.sessions.total',range,0,'15m',new AbortController().signal);
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('step=900');
  });
  it('sends actual calendar bounds to the success-rate formula and preserves numerator/denominator',async()=>{
    const calls:string[]=[];
    vi.stubGlobal('fetch',vi.fn(async(url:string)=>{calls.push(url);const from=new URL(url,'http://localhost').searchParams.get('from');return new Response(JSON.stringify({data:{points:[{t_ns:from,value:0.1,numerator:1,denominator:10}]},meta:{}}),{status:200});}));
    const month:TimeRange={mode:'absolute',from:'2028-02-01T00:00:00Z',to:'2028-03-01T00:00:00Z',zone:'UTC'};
    const result=await aggregatedSeries('kpi.registration.success_ratio',month,0,'1M',new AbortController().signal);
    expect(calls).toHaveLength(1);expect(calls[0]).toContain('kpi=kpi.registration.success_ratio');expect(calls[0]).toContain('step=2505600');expect(result.data.points?.[0]).toMatchObject({value:0.1,numerator:1,denominator:10});
  });
  it('preserves missing observations and null measures without generating zero buckets',async()=>{
    vi.stubGlobal('fetch',vi.fn(async(url:string)=>{const from=new URL(url,'http://localhost').searchParams.get('from');return new Response(JSON.stringify({data:{points:from===String(BigInt(Date.parse(range.from))*1000000n)?[]:[{t_ns:from,value:null}]},meta:{}}),{status:200});}));
    const result=await aggregatedSeries('kpi.sessions.total',{...range,to:'2026-12-03T00:00:00Z'},0,'1d',new AbortController().signal);
    expect(result.data.points).toEqual([{t_ns:String(BigInt(Date.parse('2026-12-02T00:00:00Z'))*1000000n),value:null}]);
  });
  it('leaves observed counter, volume, throughput and latency values untouched',async()=>{
    for(const kpi of ['kpi.sessions.total','volume','throughput','latency']){
      vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({data:{points:[{t_ns:'1',value:42.5}]},meta:{}}),{status:200})));
      const result=await aggregatedSeries(kpi,range,0,'1d',new AbortController().signal);expect(result.data.points?.[0]?.value).toBe(42.5);
    }
  });
});
it.each(['1d','1w','1M'] as const)('uses an integer step of at least sixty seconds for partial %s buckets',async aggregation=>{
  const fetcher=vi.fn(async(_url:string)=>new Response(JSON.stringify({data:{points:[]},meta:{}}),{status:200}));
  vi.stubGlobal('fetch',fetcher);
  const clipped:TimeRange={mode:'absolute',from:'2027-01-31T23:59:30.250Z',to:'2027-02-01T00:02:00.250Z',zone:'UTC'};
  await aggregatedSeries('kpi.sessions.total',clipped,0,aggregation,new AbortController().signal);
  const requests=fetcher.mock.calls.map(([url])=>new URL(url,'http://localhost').searchParams);
  expect(requests.map(params=>[params.get('from'),params.get('to'),params.get('step')])).toEqual(
    [
      [String(BigInt(Date.parse(clipped.from))*1_000_000n),String(BigInt(Date.UTC(2027,1,1))*1_000_000n),'60'],
      [String(BigInt(Date.UTC(2027,1,1))*1_000_000n),String(BigInt(Date.parse(clipped.to))*1_000_000n),'121'],
    ],
  );
});
