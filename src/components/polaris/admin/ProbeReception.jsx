import React, { useEffect, useState } from 'react';
import { useProbeE2eSessions } from '@/lib/polaris-api';
import { ageLabel, e2eCount, ingestView } from './probeIngest';

/* 2.16.0 — R1 : réception d'une sonde distante (bloc `ingest` de GET /probes). */

const TONE = { success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', muted: 'bg-border' };

function useNow(ms = 5000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export function ProbeReceptionCell({ raw }) {
  const view = ingestView(raw);
  const now = useNow();
  if (!view.served) return <span className="text-faint" title="Pas de bloc ingest : sonde locale ou réception non configurée">—</span>;
  const age = ageLabel(view.lastSegmentMs, now);
  return <div className="min-w-[150px]">
    <span className="inline-flex items-center gap-1.5"><span className={`inline-block h-2 w-2 rounded-full ${TONE[view.tone]}`}/>{view.label}</span>
    <div className="mt-0.5 text-[11px] text-subtle">
      {view.segments ?? 0} segment{(view.segments ?? 0) > 1 ? 's' : ''}{age ? ` · dernier ${age}` : ''}{view.importLabel ? ` · ${view.importLabel}` : ''}
    </div>
    {view.refusal && <div className="mt-0.5 text-[11px] text-danger" title={view.refusal.atMs ? new Date(view.refusal.atMs).toISOString() : undefined}>
      refus {view.refusal.status ?? ''} {view.refusal.code}{view.refusal.atMs ? ` · ${ageLabel(view.refusal.atMs, now)}` : ''}
    </div>}
  </div>;
}

export function ProbeE2eCell({ probeId, raw }) {
  const view = ingestView(raw);
  const query = useProbeE2eSessions(view.served ? probeId : null);
  if (!view.served) return <span className="text-faint">—</span>;
  if (query.isPending) return <span className="text-subtle">…</span>;
  if (query.isError) return <span className="text-subtle" title={query.error?.message}>{query.error?.status === 503 ? 'publication en cours' : 'indisponible'}</span>;
  const count = e2eCount(query.data?.meta);
  if (!count) return <span className="text-faint">—</span>;
  return <span className="font-mono text-[11.5px] tabular-nums" title={`GET /api/v1/e2e-sessions?probe_id=${probeId}${count.stale ? ` · données précédentes, calculées ${count.computedAt ?? '?'}` : ''}`}>
    {count.matching}{count.total != null ? ` / ${count.total}` : ''}
    {count.stale && <span className="ml-1.5 rounded border border-warning-line bg-warning-soft px-1 py-px font-sans text-[10.5px] text-warning">données précédentes</span>}
  </span>;
}
