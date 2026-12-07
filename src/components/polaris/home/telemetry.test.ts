import { describe, expect, it } from 'vitest';
import { addCaptureSample, captureRuns, visibleHomeAlerts, captureStock, captureTraffic, captureActivity, dailyCaptureActivity } from './telemetry';

describe('Home telemetry presentation', () => {
  it('shows seven consecutive UTC calendar days ending today', () => {
    expect(dailyCaptureActivity(null,Date.parse('2026-12-04T23:12:00Z')).map(day=>day.date))
      .toEqual(['2026-11-28','2026-11-29','2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04']);
  });
  it('uses only served daily totals and distinguishes missing days from measured zero', () => {
    const days = dailyCaptureActivity({ue_events:8960,bitrate_bps:10,capture_activity_daily:[
      {date:'2026-12-01',ue_events:0},{date:'2026-12-03',ue_events:42},
      {date:'2026-12-04',ue_events:-1},{date:'2026-11-27',ue_events:999},
    ]},Date.parse('2026-12-04T23:12:00Z'));
    expect(days.map(day=>day.value)).toEqual([null,null,null,0,null,42,null]);
    expect(dailyCaptureActivity({ue_events:8960},Date.parse('2026-12-04T23:12:00Z')).every(day=>day.value===null)).toBe(true);
  });
  it('does not invent an aggregate for duplicate daily totals', () => {
    expect(dailyCaptureActivity({capture_activity_daily:[{date:'2026-12-04',ue_events:8},{date:'2026-12-04',ue_events:9}]},Date.parse('2026-12-04T23:12:00Z')).at(-1)?.value).toBeNull();
  });
  it('above 100 percent shows only the real bytes and ceiling, never an excessive percentage', () => {
    expect(captureStock({capture_owned_bytes_percent:120,capture_owned_bytes:74.4*1024**3,capture_owned_bytes_limit:62*1024**3},null))
      .toEqual({percent:null,usedBytes:74.4*1024**3,limitBytes:62*1024**3,exceeded:true});
    expect(captureStock({capture_owned_bytes_percent:100},null).percent).toBe(100);
    expect(captureStock({capture_owned_bytes_percent:2809.2},null)).toEqual({percent:null,usedBytes:null,limitBytes:null,exceeded:true});
  });
  it('zero bitrate without a served UE event is not evidence of UE traffic', () => {
    const metrics={mode:'LIVE_CAPTURE',active_captures:1,capture_state:'CAPTURING',bitrate_bps:0};
    expect(captureTraffic(metrics,{})).toEqual({bps:0,lastUeEventAt:null,noUeTraffic:true});
    expect(captureTraffic({...metrics,bitrate_bps:5},{}).noUeTraffic).toBe(false);
    expect(captureTraffic({...metrics,active_captures:2},{}).bps).toBeNull();
  });
  it('last UE time comes only from the served health field', () => {
    const metrics={mode:'LIVE_CAPTURE',active_captures:1,capture_state:'CAPTURING',bitrate_bps:0};
    expect(captureTraffic(metrics,{last_ue_event_at:'2026-12-04T22:50:00Z'}).lastUeEventAt).toBe(Date.parse('2026-12-04T22:50:00Z'));
    expect(captureTraffic(metrics,{last_ue_event_at:null}).lastUeEventAt).toBeNull();
  });
  it('reports no activity since opening only for observed zero, not missing or previously positive measurements', () => {
    expect(captureActivity([{time:1,bps:0}],0).inactiveSinceOpen).toBe(true);
    expect(captureActivity([],null).inactiveSinceOpen).toBe(false);
    expect(captureActivity([{time:1,bps:12},{time:2,bps:0}],0).inactiveSinceOpen).toBe(false);
    expect(captureActivity([{time:3,bps:0}],0,true).inactiveSinceOpen).toBe(false);
  });
  it('keeps observed zero, ignores duplicate samples and never treats one job as a multi-job aggregate', () => {
    const zero = addCaptureSample([], { observed_at_epoch_s: 25, mode: 'LIVE_CAPTURE', active_captures: 1, bitrate_bps: 0 });
    expect(zero).toEqual([{time:25000,bps:0}]);
    expect(addCaptureSample(zero, {observed_at_epoch_s:25})).toBe(zero);
    const multi = addCaptureSample(zero, { observed_at_epoch_s: 40, mode: 'LIVE_CAPTURE', active_captures: 2, bitrate_bps: 500 });
    expect(multi.at(-1)).toEqual({time:40000,bps:null});
    expect(captureRuns([...multi,{time:55000,bps:5},{time:90000,bps:8}])).toHaveLength(3);
  });

  it('keeps the over-quota signal, omits restricted fields and deduplicates a disk-blocked import', () => {
    const alerts = visibleHomeAlerts(
      {capture_state:'BLOCKED',capture_owned_bytes_percent:2799.3},
      {continuous_import:{state:'BLOCKED',error:'CONTINUOUS_IMPORT_DISK_POLICY_STOP'},quarantined_segments:{count:6,items:[{source_path:'/private/capture'}]}},
      {filesystem:{usage_percent:99},policy:{hard_limit_percent:98}},
    );
    expect(alerts).toEqual([
      {id:'import-blocked',severity:'critical'},
      {id:'capture-quota',severity:'warning'},
      {id:'quarantine',severity:'warning',count:6},
    ]);
  });
});

it('keeps all four served UTC totals when the browser clock disagrees with the metrics snapshot',()=>{
  const metrics={observed_at_epoch_s:Date.parse('2026-12-07T17:44:39Z')/1000,capture_activity_daily:[
    {date:'2026-12-02',ue_events:4},{date:'2026-12-03',ue_events:70},
    {date:'2026-12-05',ue_events:4},{date:'2026-12-06',ue_events:17},
  ]};
  const days=dailyCaptureActivity(metrics,Date.parse('2026-12-15T00:00:00Z'));
  expect(days.map(day=>[day.date,day.value])).toEqual([
    ['2026-12-01',null],['2026-12-02',4],['2026-12-03',70],['2026-12-04',null],
    ['2026-12-05',4],['2026-12-06',17],['2026-12-07',null],
  ]);
});
