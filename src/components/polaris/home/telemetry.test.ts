import { describe, expect, it } from 'vitest';
import { addCaptureSample, captureRuns, visibleHomeAlerts } from './telemetry';

describe('Home telemetry presentation', () => {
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
