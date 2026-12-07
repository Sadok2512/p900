type Telemetry = Record<string, unknown> | null | undefined;
export type CaptureSample = { time: number; bps: number | null };
export type AlertSeverity = 'critical' | 'warning' | 'information';
export type HomeAlert = { id: string; severity: AlertSeverity; count?: number; time?: number };

export const CAPTURE_WINDOW = 60 * 60 * 1000;
const MAX_CAPTURE_GAP = 20_000;

export function nonNegative(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function record(value: unknown): Telemetry {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

/** Only explicit capture measurements; a job budget is not a capture-stock ceiling. */
export function captureStock(metrics: Telemetry, health: Telemetry) {
  const continuous = record(health?.['continuous_import']);
  const percent = nonNegative(metrics?.['capture_owned_bytes_percent'] ?? continuous?.['owned_bytes_percent']);
  const usedBytes = nonNegative(metrics?.['capture_owned_bytes'] ?? continuous?.['owned_bytes']);
  const rawLimit = nonNegative(metrics?.['capture_owned_bytes_limit'] ?? continuous?.['owned_bytes_limit']);
  const limitBytes = rawLimit !== null && rawLimit > 0 ? rawLimit : null;
  const exceeded = limitBytes !== null && (usedBytes !== null ? usedBytes > limitBytes : percent !== null && percent > 100);
  return { percent: exceeded || (percent !== null && percent > 100) ? null : percent, usedBytes, limitBytes, exceeded };
}

export function captureTraffic(metrics: Telemetry, health: Telemetry) {
  const rawTime = health?.['last_ue_event_at'];
  const lastUeEventAt = typeof rawTime === 'string' && Number.isFinite(Date.parse(rawTime)) ? Date.parse(rawTime) : null;
  const bps = metrics?.['mode'] === 'LIVE_CAPTURE' && metrics?.['active_captures'] === 1
    ? nonNegative(metrics?.['bitrate_bps']) : null;
  const active = ['CAPTURING', 'RUNNING', 'ACTIVE'].includes(String(metrics?.['capture_state'] ?? '').toUpperCase());
  return { bps, lastUeEventAt, noUeTraffic: active && bps === 0 && lastUeEventAt === null };
}

export function captureActivity(samples: CaptureSample[], currentBps: number | null, earlierTraffic = false) {
  const observedTraffic = earlierTraffic || samples.some(sample => sample.bps !== null && sample.bps > 0);
  return { bps: currentBps, inactiveSinceOpen: currentBps === 0 && !observedTraffic, observedTraffic };
}

/** Seven UTC calendar days; only explicit daily totals, never cumulative counters or live rates. */
export function dailyCaptureActivity(metrics: Telemetry, now = Date.now()) {
  // The backend buckets are relative to its own UTC snapshot, not the browser clock.
  const observed = nonNegative(metrics?.['observed_at_epoch_s']);
  const snapshot = observed === null ? null : new Date(observed * 1000);
  const today = snapshot && Number.isFinite(snapshot.getTime()) ? snapshot : new Date(now);
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const served = metrics?.['capture_activity_daily'];
  const totals = new Map<string, number | null>();
  if (Array.isArray(served)) for (const raw of served) {
    const item = record(raw);
    const day = item?.['date'];
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    // Duplicate days have ambiguous totals: do not sum or select one silently.
    totals.set(day, totals.has(day) ? null : nonNegative(item?.['ue_events']));
  }
  return Array.from({length:7}, (_, index) => {
    const time = end - (6-index)*86_400_000;
    const date = new Date(time).toISOString().slice(0,10);
    return {date, time, value:totals.get(date) ?? null};
  });
}

export function visibleHomeAlerts(metrics: Telemetry, health: Telemetry, safety: Telemetry, healthError = false): HomeAlert[] {
  const alerts: HomeAlert[] = [];
  if(healthError) alerts.push({id:'health-unavailable',severity:'warning'});
  const capture = String(metrics?.['capture_state'] ?? '').toUpperCase();
  const continuous = record(health?.['continuous_import']);
  const importBlocked = continuous?.['blocked'] === true || continuous?.['state'] === 'BLOCKED';
  const decision = record(safety?.['decision']);
  const usage = nonNegative(record(safety?.['filesystem'])?.['usage_percent']);
  const policy = record(safety?.['policy']);
  const hard = nonNegative(policy?.['hard_limit_percent']);
  const warning = nonNegative(policy?.['warning_percent']);
  const information = nonNegative(policy?.['information_percent']);
  const diskCritical = decision?.['active_capture_must_finalize'] === true || (usage !== null && hard !== null && usage >= hard);
  const diskImportStop = importBlocked && [continuous?.['stop_reason'],continuous?.['error']].includes('CONTINUOUS_IMPORT_DISK_POLICY_STOP');
  if (importBlocked || capture === 'BLOCKED' || capture === 'FAILED') {
    alerts.push({ id: importBlocked ? 'import-blocked' : 'capture-stopped', severity: 'critical' });
  }
  if (diskCritical && !diskImportStop) {
    alerts.push({ id: 'disk', severity: 'critical' });
  } else if (!diskImportStop && usage !== null && warning !== null && usage >= warning) {
    alerts.push({ id: 'disk', severity: 'warning' });
  } else if (!diskImportStop && usage !== null && information !== null && usage >= information) {
    alerts.push({ id: 'disk', severity: 'information' });
  }
  if (captureStock(metrics,health).exceeded) alerts.push({ id: 'capture-quota', severity: 'warning' });
  const quarantine = nonNegative(record(health?.['quarantined_segments'])?.['count']);
  if (quarantine !== null && quarantine > 0) alerts.push({ id: 'quarantine', severity: 'warning', count: quarantine });

  const priority = { critical: 0, warning: 1, information: 2 };
  return alerts.sort((a,b)=>priority[a.severity]-priority[b.severity] || (b.time??0)-(a.time??0));
}

export function addCaptureSample(samples: CaptureSample[], metrics: Telemetry): CaptureSample[] {
  const epochSeconds = nonNegative(metrics?.['observed_at_epoch_s']);
  if (epochSeconds === null) return samples;
  const time = epochSeconds * 1000;
  const latest = samples.at(-1);
  if (latest && latest.time >= time) return samples;
  // /metrics reports a single selected job. It is the whole active scope only with one job.
  const bps = metrics?.['mode'] === 'LIVE_CAPTURE' && metrics?.['active_captures'] === 1
    ? nonNegative(metrics?.['bitrate_bps'])
    : null;
  return [...samples.filter(sample=>sample.time >= time-CAPTURE_WINDOW),{time,bps}];
}

export function captureRuns(samples: CaptureSample[]): { time: number; bps: number }[][] {
  const runs: { time: number; bps: number }[][] = [];
  let previous: number | null = null;
  for (const sample of samples) {
    if (sample.bps === null) {
      previous = null;
      continue;
    }
    if (previous === null || sample.time-previous > MAX_CAPTURE_GAP) runs.push([]);
    runs.at(-1)?.push({ time: sample.time, bps: sample.bps });
    previous = sample.time;
  }
  return runs;
}
