// Pure session-analysis rules. Every conclusion comes from observed messages; nothing is invented.
import { interfaceSearchText } from '@/lib/polaris-ui/interfaceProtocol';
type Rec = Record<string, unknown>;
export type Verdict = 'SUCCESS' | 'FAILED' | 'PARTIAL' | 'UNKNOWN';
export type Msg = [string, string, string, string | null, string | null, string | null];
export type Flow = { msgs: Msg[]; evidence?: Rec[]; procs: [string, number, number, unknown?][] };

export function verdict(value: unknown): Verdict {
  const v = String(value ?? '').toLowerCase();
  if (!v || v === '—') return 'UNKNOWN';
  if (/échec|echec|fail|reject|error|abort|refus/.test(v)) return 'FAILED';
  if (/partial|partiel|incomplet|incomplete|open|ouvert|pending|timeout/.test(v)) return 'PARTIAL';
  if (/succès|succes|success|complete|accept|ok/.test(v)) return 'SUCCESS';
  return 'UNKNOWN';
}
export const isCauseMsg = (m?: Msg) => !!(m && m[4] && /^cause|code|result/i.test(m[4]));
const FAIL_MSG = /reject|failure|fail|abort|error/i;
const DONE_MSG = /complete|accept|response|ack|success|setup response/i;

export function timeOf(e?: Rec): number | null {
  if (!e) return null;
  const raw = e['observed_epoch_ms'] ?? e['timestamp_ms'] ?? e['timestamp'] ?? e['observed_timestamp'] ?? e['packet_timestamp'] ?? e['observed_at'] ?? e['time'];
  return toMs(raw);
}
// Accepts ISO strings, epoch seconds, milliseconds, microseconds or nanoseconds (number or numeric string).
export function toMs(raw: unknown): number | null {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d+(\.\d+)?Z?$/i.test(raw.trim()) ? Number(raw.trim().replace(/z$/i, '')) : null;
  // 2.6.2 (ANR2, ladder LTE qui plantait) : une valeur hors de la plage
  // représentable par Date (ex. horodatage en ns, 1.7e18) donnait
  // new Date(x).toISOString() → RangeError « Invalid time value ».
  if (n != null) { const ms = !Number.isFinite(n) ? NaN : n < 1e11 ? n * 1000 : n > 1e17 ? n / 1e6 : n > 1e14 ? n / 1e3 : n; return Number.isFinite(ms) && Math.abs(ms) <= 8.64e15 ? ms : null; }
  if (typeof raw === 'string') { const t = Date.parse(raw); return Number.isNaN(t) ? null : t; }
  return null;
}
export function isFailedMessage(m: Msg, e?: Rec): boolean {
  if (isCauseMsg(m)) return true;
  if (FAIL_MSG.test(m[1] ?? '')) return true;
  if (e && Array.isArray(e['errors']) && e['errors'].length > 0) return true;
  return verdict(e?.['semantic_status']) === 'FAILED';
}
export type Step = { name: string; start: number; end: number; t0: number | null; t1: number | null; durationMs: number | null; multiCapture?: boolean; result: Verdict; cause: string | null; failIndex: number | null };
export const isBackground = (name: unknown) => /background|lifecycle|arri[eè]re-plan/i.test(String(name ?? ''));
// Distinct capture_ids among the given evidence rows; timestamps are only comparable inside one capture.
export function captureCount(ev: (Rec | undefined)[]): number { return new Set(ev.map(e => e?.['capture_id']).filter(c => c != null && c !== '')).size; }
// Session/procedure duration: end − start only when every compared event shares one capture_id.
// 2.8.15 (lot 28) — sondes distinctes ; un événement sans `probe_id` appartient à la sonde unique du lab.
export function probeCount(ev: (Rec | undefined)[]): number { return new Set(ev.map(e => e?.['probe_id'] ?? '').filter(p => p !== '')).size; }
// Durée : une sonde = une horloge ; entre sondes, jamais.
export function spanMs(ev: (Rec | undefined)[]): { ms: number | null; multi: boolean } {
  if (probeCount(ev) > 1) return { ms: null, multi: true };
  const t = ev.map(timeOf).filter((x): x is number => x != null);
  return { ms: t.length > 1 ? Math.max(...t) - Math.min(...t) : t.length === 1 ? 0 : null, multi: false };
}
export function backgroundSteps(flow: Flow): Step[] { return allSteps(flow).filter(x => isBackground(x.name)); }
export function steps(flow: Flow): Step[] { return allSteps(flow).filter(x => !isBackground(x.name)); }
function allSteps(flow: Flow): Step[] {
  return flow.procs.map(([name, a0, b0]) => {
    let a = a0, b = b0;
    if (!(a >= 0 && b >= a)) { const idx = (flow.evidence ?? []).map((e, k) => e?.['procedure_group'] === name ? k : -1).filter(k => k >= 0); if (idx.length) { a = idx[0]!; b = idx[idx.length - 1]!; } }
    const valid = a >= 0 && b >= a && b < flow.msgs.length;
    if (!valid) return { name, start: a, end: b, t0: null, t1: null, durationMs: null, result: 'PARTIAL' as Verdict, cause: null, failIndex: null };
    let failIndex: number | null = null;
    for (let k = a; k <= b; k++) if (isFailedMessage(flow.msgs[k]!, flow.evidence?.[k])) { failIndex = k; break; }
    const t0 = timeOf(flow.evidence?.[a]), t1 = timeOf(flow.evidence?.[b]);
    const inRange = (flow.evidence ?? []).slice(a, b + 1);
    const own = inRange.filter(e => e?.['procedure_group'] === name);
    const sp = spanMs(own.length ? own : inRange); // only this procedure's events, never interleaved ones
    const last = flow.msgs[b]!;
    const result: Verdict = failIndex != null ? 'FAILED' : DONE_MSG.test(last[1] ?? '') ? 'SUCCESS' : 'PARTIAL';
    const fm = failIndex != null ? flow.msgs[failIndex]! : null;
    return { name, start: a, end: b, t0, t1, durationMs: sp.ms, multiCapture: sp.multi, result, cause: fm ? (fm[5] ?? fm[1]) : null, failIndex };
  });
}
export function overall(sessionState: unknown, s: Step[]): Verdict {
  // Procedures decide: FAILED > PARTIAL > SUCCESS. The declared state is used only when no procedure was observed.
  if (!s.length) return verdict(sessionState);
  if (s.some(x => x.result === 'FAILED')) return 'FAILED';
  if (s.some(x => x.result !== 'SUCCESS')) return 'PARTIAL';
  return 'SUCCESS';
}
export type Failure = { index: number; procedure: string; message: string; interface: string; entity: string; cause: string; raw: string; time: number | null };
export function failures(flow: Flow): Failure[] {
  const out: Failure[] = [];
  flow.msgs.forEach((m, k) => {
    const e = flow.evidence?.[k];
    if (!isFailedMessage(m, e)) return;
    const proc = flow.procs.find(([, a, b]) => k >= a && k <= b)?.[0] ?? '—';
    const errs = e && Array.isArray(e['errors']) ? e['errors'].map(x => typeof x === 'string' ? x : JSON.stringify(x)).join('; ') : '';
    out.push({ index: k, procedure: proc, message: m[1], interface: m[0], entity: (m[2] ?? '').split(' → ')[0] || '—', cause: m[5] ?? (errs || m[1]), raw: m[4] ? `${m[4]} ${m[5] ?? ''}`.trim() : (errs || String(e?.['semantic_status'] ?? '—')), time: timeOf(e) });
  });
  return out;
}
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? v : null;
export function sessionKpis(session: Rec, flow: Flow) {
  const ev = (flow.evidence ?? []).filter((e, k) => !isBackground(flow.procs.find(([, a, b]) => a >= 0 && k >= a && k <= b)?.[0] ?? e?.['procedure_group']));
  const multiCapture = probeCount(ev) > 1;
  const start = toMs(session['start_timestamp']), end = toMs(session['end_timestamp']);
  const duration = multiCapture ? null : ev.length > 1 ? spanMs(ev).ms : start != null && end != null ? end - start : null;
  const first = steps(flow).find(x => x.result === 'SUCCESS' && x.durationMs != null);
  return {
    durationMs: duration, multiCapture, setupMs: first?.durationMs ?? null,
    dlAvg: num(session['dl_throughput_avg_bps']), dlMax: num(session['dl_throughput_max_bps']), dlInst: num(session['dl_throughput_bps']),
    ulAvg: num(session['ul_throughput_avg_bps']), ulMax: num(session['ul_throughput_max_bps']), ulInst: num(session['ul_throughput_bps']),
    dlVolume: num(session['dl_bytes']), ulVolume: num(session['ul_bytes']), rttMs: num(session['rtt_ms']),
    retransmissions: num(session['retransmissions']), lossPct: num(session['packet_loss_percent']),
  };
}
export const fmtSpan = (ms: number | null, multi?: boolean) => multi ? 'multi-sonde' : fmtDuration(ms);
export function fmtDuration(ms: number | null): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return 'N/A';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(2)} s`;
  return `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s`;
}
export function fmtBytes(b: number | null): string { if (b == null) return 'N/A'; const u = ['o', 'Ko', 'Mo', 'Go']; let i = 0, v = b; while (v >= 1024 && i < 3) { v /= 1024; i++; } return `${v.toFixed(i ? 1 : 0)} ${u[i]}`; }
export function fmtRate(b: number | null): string { if (b == null) return 'N/A'; return b >= 1e6 ? `${(b / 1e6).toFixed(1)} Mbit/s` : `${(b / 1e3).toFixed(0)} kbit/s`; }
export function fmtUtc(ms: number | null): string { if (ms == null) return '—'; const d = new Date(ms); return Number.isNaN(d.getTime()) ? '—' : d.toISOString().slice(11, 23); }

// Compact page list for pagination: always first/last, neighbours of current, '…' for gaps.
export function pageItems(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = [1, total, current - 1, current, current + 1].filter(p => p >= 1 && p <= total);
  const pages = [...new Set(set)].sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  pages.forEach((p, i) => { if (i && p - pages[i - 1]! > 1) out.push('…'); out.push(p); });
  return out;
}
export const pageSlice = <T,>(rows: T[], page: number, size: number) => rows.slice((page - 1) * size, page * size);

// Ladder message filters (frontend only; never alters session data).
export const OTHER_EVENTS = 'Autres événements';
export type MsgFilter = { procs: string[]; text: string; type: string; dir: string; results: Verdict[] };
export const emptyFilter = (): MsgFilter => ({ procs: [], text: '', type: '', dir: '', results: [] });
export const filterActive = (f: MsgFilter) => !!(f.procs.length || f.text.trim() || f.type || f.dir || f.results.length);
export const procedureDisplayName = (value: unknown) => String(value ?? '').replace(/^\s*(?:\+\s*)+/, '');

export function procOf(flow: Flow, k: number): string {
  const g = flow.evidence?.[k]?.['procedure_group'];
  const p = flow.procs.find(([, a, b]) => a >= 0 && k >= a && k <= b)?.[0] ?? (typeof g === 'string' ? g : undefined);
  return !p || p === '—' || /background|lifecycle/i.test(p) ? OTHER_EVENTS : p;
}
export function dirOf(e?: Rec): string {
  const d = String(e?.['direction'] ?? '').toUpperCase();
  if (/UL|UPLINK|UE_TO|RAN_TO_CORE/.test(d)) return 'UL';
  if (/DL|DOWNLINK|TO_UE|CORE_TO_RAN/.test(d)) return 'DL';
  return '';
}
export function msgResult(flow: Flow, k: number): Verdict {
  const m = flow.msgs[k]!, e = flow.evidence?.[k];
  return isFailedMessage(m, e) ? 'FAILED' : verdict(e?.['semantic_status'] ?? (DONE_MSG.test(m[1] ?? '') ? 'success' : ''));
}
export function filterOptions(flow: Flow) {
  const ks = flow.msgs.map((_, k) => k);
  const uniq = (xs: string[]) => [...new Set(xs.filter(x => x && x !== '—'))];
  return {
    procs: uniq(ks.map(k => procOf(flow, k))).sort((a, b) => a === OTHER_EVENTS ? 1 : b === OTHER_EVENTS ? -1 : 0),
    types: uniq(ks.map(k => String(flow.evidence?.[k]?.['protocol'] ?? ''))),
    dirs: uniq(ks.map(k => dirOf(flow.evidence?.[k]))),
    results: uniq(ks.map(k => msgResult(flow, k))) as Verdict[],
  };
}
/** 2.9.2 (cœur OIRAN-POLARIS #13 7391000174, « NAS rattaché ») — la ligne
 * d'un NAS imbriqué sous son NGAP (Analyzer 2.30.0, `nested_in`) est masquée
 * quand l'option est active (par défaut). */
export function withoutNestedNas(flow: Flow, indexes: number[], on: boolean): number[] {
  if (!on) return indexes;
  return indexes.filter(k => {
    const nestedIn = flow.evidence?.[k]?.['nested_in'];
    return nestedIn === undefined || nestedIn === null || nestedIn === '';
  });
}

/** 2.9.2 (relecture CLAUDE1 OIRAN-POLARIS #13 7391245993) — once the nested
 * NAS row is hidden, its parent NGAP / S1AP row carries the NAS name
 * (« UplinkNASTransport · PDU Session Release Request »), so the Ladder loses
 * nothing. Option off: the original names. */
export function withNestedNasLabels(flow: Flow, on: boolean): Flow {
  if (!on || !flow.evidence?.length) return flow;
  const index = new Map<string, number>();
  flow.evidence.forEach((e, k) => {
    const id = e?.['event_id'];
    if (typeof id === 'string' && id) index.set(id, k);
  });
  const extra = new Map<number, string[]>();
  flow.evidence.forEach((e, k) => {
    const parent = e?.['nested_in'];
    if (typeof parent !== 'string' || !parent) return;
    const p = index.get(parent);
    const child = flow.msgs[k]?.[1];
    if (p === undefined || p === k || !child) return;
    // Sans le préfixe de procédure : « uplinkNASTransport · X » → « X ».
    const name = child.split(' · ').pop()!.trim();
    extra.set(p, [...(extra.get(p) ?? []), name]);
  });
  if (extra.size === 0) return flow;
  const msgs = flow.msgs.map((m, k) => {
    const names = extra.get(k);
    return names ? ([m[0], `${m[1]} · ${names.join(' + ')}`, ...m.slice(2)] as typeof m) : m;
  });
  return { ...flow, msgs };
}

export function visibleMessages(flow: Flow, hiddenIfc: string[], f: MsgFilter): number[] {
  const q = f.text.trim().toLowerCase();
  return flow.msgs.map((_, k) => k).filter(k => {
    const m = flow.msgs[k]!, e = flow.evidence?.[k];
    if (hiddenIfc.includes(m[0])) return false;
    if (f.procs.includes(procOf(flow, k))) return false;
    if (q && !`${interfaceSearchText(m[0], e?.['protocol'])} ${m[1]} ${m[3] ?? ''}`.toLowerCase().includes(q)) return false;
    if (f.type && String(e?.['protocol'] ?? '') !== f.type) return false;
    if (f.dir && dirOf(e) !== f.dir) return false;
    if (f.results.includes(msgResult(flow, k))) return false;
    return true;
  });
}

// Session row result/duration from its callflow (procedures decide; durations single-capture only).
export function sessionSummary(session: Rec, flow: Flow) {
  const st = steps(flow); const k = sessionKpis(session, flow);
  return { res: overall(session['state'], st), durationMs: k.durationMs, multiCapture: k.multiCapture };
}

// 2.3.2 (ANR1 #10 6884587508) — étiquette de la colonne « Numéro ».
// Preuve (payload réelle ANR1 pour 5g-session-c330d205adafa233) :
// `anchor_capture_id` et `first_packet_number` sont absents de
// la réponse /api/v1/sessions pour les sessions continues.
// L'adaptateur `toLegacySession` passe ces valeurs dans
// `available()` qui remplace `null`/`''` par le tiret long `'—'`
// (U+2014). Le test d'origine en 2.2.7
// (`r.cap != null && r.seq != null`) acceptait donc la string
// `'—'` comme valeur présente → rendu `c— · —`.
// Fix : toute valeur `'—'` ou vide doit être traitée comme
// absente, puis repli sur `session_id`, puis `#<id>`. Pure
// helper testable.
export function sessionNumberLabel(row: { id?: unknown; cap?: unknown; seq?: unknown; session_id?: unknown }): string {
  if (row.id == null || row.id === '') return 'identifiant absent';
  const usable = (v: unknown) => v != null && v !== '' && v !== '—';
  if (usable(row.cap) && usable(row.seq)) return `c${row.cap} · ${row.seq}`;
  if (typeof row.session_id === 'string' && row.session_id) return row.session_id;
  return `#${row.id}`;
}
