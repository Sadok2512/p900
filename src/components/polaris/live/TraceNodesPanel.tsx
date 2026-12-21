import React, { useEffect, useState } from 'react';
import { request } from '@/lib/polaris-api/client';
import { callflowRows, traceSessions, type TraceSession } from './traceNodes';

/* 2.18.0 — « 3 nodes » : la trace par abonné sur Contrôle, Session et Additionnelles
   (GET /live/traces/:id/e2e, Analyzer 2.67.70-c). Lecture seule, pseudonymes seulement. */
export default function TraceNodesPanel({ t, traceId, demo }: { t: (s: string) => string; traceId: string | null; demo: boolean }) {
  const [sessions, setSessions] = useState<TraceSession[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'ok' | 'error' | 'unsupported'>('idle');
  const [open, setOpen] = useState<string | null>(null);
  const [rows, setRows] = useState<ReturnType<typeof callflowRows>>([]);

  useEffect(() => {
    if (demo || !traceId) { setSessions([]); setState('idle'); return; }
    let cancelled = false;
    const load = async () => {
      try {
        setState(s => (s === 'ok' ? s : 'loading'));
        const out = await request(`/live/traces/${encodeURIComponent(traceId)}/e2e`, { clearIdentityResponse: true });
        if (!cancelled) { setSessions(traceSessions((out as { data?: unknown })?.data)); setState('ok'); }
      } catch (e) {
        if (!cancelled) setState((e as { status?: number })?.status === 404 ? 'unsupported' : 'error');
      }
    };
    load();
    const id = setInterval(load, 10_000);
    return () => { cancelled = true; clearInterval(id); };
  }, [traceId, demo]);

  const showFlow = async (key: string, path: string | null) => {
    if (open === key) { setOpen(null); return; }
    setOpen(key); setRows([]);
    if (!path) return;
    try { const out = await request(path, { clearIdentityResponse: true }); setRows(callflowRows((out as { data?: unknown })?.data)); } catch { setRows([]); }
  };

  if (!traceId) return <p className="live-no-data">{t('Lancez une trace pour voir ses sessions sur les 3 nodes.')}</p>;
  if (state === 'unsupported') return <p className="live-no-data">{t('Analyzer 2.67.70-c requis pour la trace sur les 3 nodes.')}</p>;
  if (state === 'error') return <p className="live-no-data">{t('Trace sur les 3 nodes indisponible pour le moment.')}</p>;
  if (state !== 'ok') return <p className="live-no-data">{t('Chargement…')}</p>;
  if (!sessions.length) return <p className="live-no-data">{t('Aucune session de bout en bout pour cette trace.')}</p>;

  return (
    <div className="flex flex-col gap-3 text-[12px]">
      {sessions.map(s => (
        <div key={s.id} className="rounded-md border border-border p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11.5px]">{s.id}</span>
            {s.resolvedByControl
              ? <span className="text-[11px] text-success">{t('Résolue par la node Contrôle')}</span>
              : <span className="text-[11px] text-warning">{t('Non résolue')} · {s.unresolvedReason ?? '—'}</span>}
          </div>
          <div className="mt-2 flex flex-col gap-1.5">
            {s.blocks.map(b => {
              const key = `${s.id}|${b.probeId}`;
              return (
                <div key={key}>
                  <button type="button" onClick={() => showFlow(key, b.callflowPath)} disabled={!b.callflowPath}
                    className="w-full flex items-center gap-2 rounded px-2 py-1 text-left hover:bg-hover disabled:opacity-60"
                    style={{ borderLeft: `4px solid ${b.role.color}` }}>
                    <span className="font-medium" style={{ color: b.role.color }}>{b.role.label}</span>
                    <span className="font-mono text-[11.5px] text-foreground">{b.probeId}</span>
                    <span className="ml-auto tabular-nums text-muted-foreground">{b.members} {t('messages')}</span>
                  </button>
                  {open === key && (
                    <ol className="ml-4 mt-1 flex flex-col gap-0.5 font-mono text-[11px]">
                      {rows.length === 0 ? <li className="text-muted-foreground">{t('Aucun message lisible.')}</li>
                        : rows.map(r => <li key={r.key} className="flex gap-2"><span className="text-muted-foreground w-[110px] shrink-0">{r.order}</span><span className="w-[52px] shrink-0">{r.iface}</span><span>{r.name}</span></li>)}
                    </ol>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <p className="text-[11px] text-muted-foreground">{t('Ordre : rôle (Contrôle, Session, Additionnelle), puis sonde ; dans une sonde, (capture, seq). Aucun lien par l’heure, aucune identité affichée.')}</p>
    </div>
  );
}
