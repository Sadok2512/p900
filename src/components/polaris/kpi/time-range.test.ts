import { describe,expect,it } from 'vitest';
import { DEFAULT_TIME_RANGE, QUICK_RANGES, canAutoRefresh, effectiveRange, minuteAlignedBounds, rangeStep, rangeValidation, shiftRange, timeBounds, timeRequest, wallTimestamp, zoomRange, type TimeRange } from './time-range';

const now=Date.parse('2026-12-04T23:55:30Z');
const absolute:TimeRange={mode:'absolute',from:'2026-12-04T10:00:03.000Z',to:'2026-12-04T11:00:07.000Z',zone:'UTC'};
describe('KPI time range rules',()=>{
  it('aligns relative grouped-series bounds to whole minutes without changing the window length',()=>{
    const relative=timeBounds({mode:'relative',minutes:15,zone:'UTC'},now);
    expect(relative.to%60_000).not.toBe(0);
    const aligned=minuteAlignedBounds(relative);
    expect(aligned.from%60_000).toBe(0);expect(aligned.to%60_000).toBe(0);
    expect(aligned.to-aligned.from).toBe(15*60_000);
    expect(aligned.to).toBe(Date.parse('2026-12-04T23:55:00Z'));
    const exact={from:Date.parse('2026-12-04T10:00:00Z'),to:Date.parse('2026-12-04T11:00:00Z')};
    expect(minuteAlignedBounds(exact)).toEqual(exact);
  });
  it('offers all eleven requested relative durations',()=>{expect(QUICK_RANGES).toEqual([1,5,15,30,60,180,360,720,1440,10080,43200]);});
  it('defaults to UTC',()=>{expect(DEFAULT_TIME_RANGE.zone).toBe('UTC');});
  it('sends exact start/end seconds in UTC nanoseconds',()=>{expect(timeRequest(absolute,now)).toMatchObject({from:'1796378403000000000',to:'1796382007000000000'});});
  it('rejects reversed or equal start/end',()=>{expect(rangeValidation({...absolute,to:absolute.from},now)).toBe('order');expect(rangeValidation({...absolute,from:absolute.to,to:absolute.from},now)).toBe('order');});
  it('validates only explicit retention bounds without changing the requested range',()=>{
    const selected={...absolute};expect(rangeValidation(absolute,now,{from:Date.parse('2026-12-04T10:30:00Z')})).toBe('retention');expect(absolute).toEqual(selected);expect(rangeValidation(absolute,now)).toBeNull();
  });
  it('preserves custom graph ranges when global time changes',()=>{const global:TimeRange={mode:'relative',minutes:30,zone:'UTC'};expect(effectiveRange(global,absolute)).toEqual(absolute);expect(effectiveRange(global,{mode:'global'})).toEqual(global);});
  it('only auto-refreshes relative periods',()=>{expect(canAutoRefresh(DEFAULT_TIME_RANGE)).toBe(true);expect(canAutoRefresh(absolute)).toBe(false);});
  it('keeps historical absolute periods fixed after refresh',()=>{expect(timeBounds(absolute,now+60_000)).toEqual(timeBounds(absolute,now));});
  it('zoom updates both endpoints and freezes the historical interval',()=>{expect(zoomRange(Date.parse(absolute.to),Date.parse(absolute.from),'UTC')).toEqual(absolute);expect(zoomRange(now,now,'UTC')).toBeNull();});
  it('moves previous/next by the exact selected duration',()=>{const previous=shiftRange(absolute,now,-1);expect(timeBounds(previous,now).to).toBe(Date.parse(absolute.from));expect(shiftRange(previous,now,1)).toEqual(absolute);});
  it('preserves manual date and HH:mm:ss entry and rejects invalid dates',()=>{expect(wallTimestamp('2026-12-04','10:00:03','UTC')).toBe(absolute.from);expect(wallTimestamp('2026-02-30','10:00:00','UTC')).toBeNull();expect(wallTimestamp('2026-12-04','24:00:00','UTC')).toBeNull();});
  it('uses compatible buckets for 30 days without truncating the interval',()=>{const range:TimeRange={mode:'relative',minutes:43200,zone:'UTC'};const bounds=timeBounds(range,now);expect(bounds.to-bounds.from).toBe(30*86400_000);expect(rangeStep(bounds)).toBe(7200);expect(timeRequest(range,now).step).toBe(7200);});
});
it.each([
  [24,60,300],
  [7*24,900,1800],
  [30*24,900,7200],
  [1,30,60],
  [1,900,900],
])('keeps the original %s h window while adjusting a %s s step to %s s',(hours,requested,expected)=>{
  const from=Date.parse('2026-11-06T00:00:00Z');
  const to=from+hours*3_600_000;
  const range={mode:'absolute',zone:'UTC',from:new Date(from).toISOString(),to:new Date(to).toISOString()} as const;
  expect(timeRequest(range,0,requested)).toEqual({from:String(BigInt(from)*1_000_000n),to:String(BigInt(to)*1_000_000n),step:expected});
});
