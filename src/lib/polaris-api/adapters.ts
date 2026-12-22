import { queryPeriodStart } from '../query-period';
import { orderLadderNodes } from '@/lib/polaris-ui/ladder-nodes';
export { ladderNodeRank, orderLadderNodes } from '@/lib/polaris-ui/ladder-nodes';
import type { RecordData, Session, Event, Correlation, Probe, Metrics, Safety } from './types';
import { toMs } from '@/components/polaris/analyzer/analysis';
export const available = (value: unknown): string | number => value == null || value === '' ? '—' : typeof value === 'string' || typeof value === 'number' ? value : '—';
export const records = <T extends RecordData>(value: unknown, key?: string): T[] => Array.isArray(value) ? value.filter(v => v && typeof v === 'object') : key && value && typeof value === 'object' ? records((value as RecordData)[key]) : [];
const str = (v: unknown) => String(available(v));
/** 2.9.6 (audit CLAUDE1 7405150351 (b)) — la cause d'échec servie par
 * l'Analyzer (`failure_causes`, domaine et valeur) ; « — » sinon. */
function failureCausesText(value: unknown): string {
  const causes = records(value).map(cause => [cause['domain'], cause['value']].filter(part => typeof part === 'string' && part).join(' ')).filter(Boolean);
  return causes.length ? causes.join(', ') : '—';
}
/** 2.9.6 — part des events décodés dans `decode_completeness` (`decoded`, `partial`).
 * 2.9.9 (ANR2 OIRAN-POLARIS #13 7406272885) — un pourcentage déjà servi comme
 * nombre (forme historique) est rendu tel quel, comme avant 2.9.6. */
function decodedShare(value: unknown): number | '—' {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (!value || typeof value !== 'object') return '—';
  const { decoded, partial } = value as Record<string, unknown>;
  if (typeof decoded !== 'number' || typeof partial !== 'number' || decoded + partial <= 0) return '—';
  return Math.round(decoded * 100 / (decoded + partial));
}
export function toLegacySession(s: Session, firstEvent?: Event) {
  const failures = failureCausesText(s['failure_causes']);
  const releaseKind = s['release_cause_kind'];
  const release = str(s['release_cause']);
  const useRelease = records(s['failure_causes']).length === 0 && release !== '—' && (releaseKind === 'normal' || releaseKind === 'failure');
  return { ...s, id: s.session_id, key: s.dataset_id ? `${s.dataset_id}|${s.session_id ?? ''}` : s.session_id, session_id: s.session_id, missingSessionId: !s.session_id, cap: available(s.anchor_capture_id ?? firstEvent?.capture_id), seq: available(s.first_packet_number ?? firstEvent?.packet_references?.[0]?.packet_number), ue: /^unknown$/i.test(String(s.ue_pseudonym ?? '')) ? '—' : str(s.ue_pseudonym), rat: str(s.technology), proc: str(s.procedure), res: s['result'] === 'FAILURE' ? 'FAILED' : '—', cause: useRelease ? release : failures, causeKind: useRelease ? releaseKind : null, cell: str(s['cell']), ex: available(s.correlation_status), comp: decodedShare(s.decode_completeness), dur: '—', interfaces: Array.isArray(s.interfaces) ? s.interfaces : [], d: { nodes: [], procs: [], msgs: [], links: [], evidence: [], summary: 'Non disponible' } };
}
/** 2.8.14 (lot 28) — export du call flow, scopé au jeu de la ligne quand il est connu. */
export function callflowExportPath(id: string, dataset?: string | null): string {
  return `/exports/callflow/${encodeURIComponent(id)}` + (dataset ? `?dataset_id=${encodeURIComponent(dataset)}` : '');
}
export function toLegacyCallflow(value: unknown, procedures: unknown, correlations: unknown) {
  const body = value && typeof value === 'object' && !Array.isArray(value) ? value as RecordData : {};
  const ordered = displayOrdered(records<Event>(Array.isArray(value) ? value : body['events'] ?? body['messages']));
  const events = ordered.events;
  const pagination = body['pagination'] && typeof body['pagination'] === 'object' ? body['pagination'] as RecordData : {};
  const loadedEvents = Number(pagination['loaded_events'] ?? pagination['returned_events'] ?? events.length);
  const totalEvents = Number(pagination['total_events'] ?? events.length);
  const nodes=orderLadderNodes(events.flatMap(e=>[ladderParticipant(e.source_participant),ladderParticipant(e.destination_participant)]));
  const edgeBody = correlations && typeof correlations === 'object' && !Array.isArray(correlations) ? correlations as RecordData : {};
  const edges = Array.isArray(correlations) ? records<Correlation>(correlations) : records<Correlation>(edgeBody['edges'] ?? edgeBody['correlations']);
  const links = edges.map(c => {
    const confidence = correlationConfidence(c);
    const identifiers = Array.isArray(c.matching_identifiers) ? c.matching_identifiers.map(str).join(', ') : '—';
    const rule = str(c.rule_id);
    const matched = Array.isArray(c.matched_rules) ? c.matched_rules.map(str) : [];
    return [(() => { const n = events.findIndex(e => e.event_id === c.source_event_id); return n < 0 ? null : n; })(), (() => { const n = events.findIndex(e => e.event_id === c.target_event_id); return n < 0 ? null : n; })(), str(c.source_interface), str(c.target_interface), `${rule} · ${identifiers} · matched_rules: ${matched.length ? matched.join(', ') : '—'}`, confidence, matched, c];
  }).filter(link => link[5] === 'EXACT' || link[5] === 'OUVERT');
  const evidence = events.map(e => ({ ...e, packet_number: e.packet_number ?? e.packet_references?.[0]?.packet_number }));
  const suppliedProcedures = records(procedures, 'procedures').map(p => {
    const start = events.findIndex(e => e.event_id === p['start_event_id']);
    return [str(p['name'] ?? p['procedure']), start, events.findIndex(e => e.event_id === p['end_event_id']), start < 0 ? undefined : events[start]?.event_id];
  });
  const procs = suppliedProcedures.length ? suppliedProcedures : procedureGroups(events);
  return { displayOrder: ordered.order, nodes, msgs: events.map(e => [str(e.interface), str(e.message_name), `${ladderParticipant(e.source_participant)} → ${ladderParticipant(e.destination_participant)}`, null, null, null]) /* 2.9.0 (W2) — semantic_status n'est plus une clé de lentille */, evidence, procs, links, summary: str(body['summary']), loadedEvents: Number.isFinite(loadedEvents) ? loadedEvents : events.length, totalEvents: Number.isFinite(totalEvents) ? totalEvents : events.length };
}

function correlationConfidence(c: Correlation): 'EXACT' | 'OUVERT' | null {
  const confidence = String(c.confidence ?? '').toUpperCase();
  const evidence = String(c.evidence_type ?? '').toUpperCase();
  if (confidence === 'EXACT') return 'EXACT';
  if (confidence === 'OPEN' || confidence === 'OUVERT') return 'OUVERT';
  if (evidence.startsWith('EXACT')) return 'EXACT';
  if (evidence.startsWith('OPEN')) return 'OUVERT';
  return null;
}

function procedureGroups(events: Event[]) {
  const groups: Array<[string, number, number, string | number | undefined]> = [];
  events.forEach((event, index) => {
    const name = str(event.procedure_group);
    const last = groups.at(-1);
    if (last && last[0] === name) last[2] = index;
    else groups.push([name, index, index, event.event_id]);
  });
  return groups.filter(([name]) => name !== '—');
}

export function versionComponents(version: import('./types').Version | null | undefined, uiVersion: string) {
  const base: Array<[string, string | number]> = [
    ['POLARIS', str(version?.platform_core)],
    ['API', str(version?.backend_api)],
    ['Web frontend', str(version?.web_frontend)],
    ['UI package.json', str(uiVersion)],
    ['Session engine', str(version?.session_engine)],
    ['Correlation engine', str(version?.correlation_engine)],
    ['Event schema', str(version?.event_schema)],
    ['Callflow schema', str(version?.callflow_schema)],
  ];
  const decoders = version?.decoders;
  if (Array.isArray(decoders)) decoders.forEach((decoder, index) => {
    if (decoder && typeof decoder === 'object') {
      const item = decoder as RecordData;
      base.push([str(item['name'] ?? `Decoder ${index + 1}`), str(item['version'])]);
    } else base.push([`Decoder ${index + 1}`, str(decoder)]);
  });
  else if (decoders && typeof decoders === 'object') Object.entries(decoders as RecordData).forEach(([name, value]) => base.push([name, str(value)]));
  else base.push(['Decoders', str(decoders)]);
  return base;
}

export function decoderVersions(decoders: unknown): string {
  if (Array.isArray(decoders)) return decoders.length ? decoders.map((decoder, index) => {
    if (decoder && typeof decoder === 'object') {
      const item = decoder as RecordData;
      return `${str(item['name'] ?? `Decoder ${index + 1}`)} ${str(item['version'])}`;
    }
    return str(decoder);
  }).join(' · ') : '—';
  if (decoders && typeof decoders === 'object') {
    const entries = Object.entries(decoders as RecordData);
    return entries.length ? entries.map(([name, value]) => `${name} ${str(value)}`).join(' · ') : '—';
  }
  return str(decoders);
}
export function toLegacyProbe(p: Probe, index = 0, metrics?: Metrics | null, safety?: Safety | null, servedVersion?: string) {
  const health = String(p.health ?? p.status ?? p['probe_state'] ?? '').toLowerCase();
  const online = p.online === true || ['ok', 'healthy', 'online', 'operational'].includes(health);
  const degraded = online && ['degraded', 'warning', 'warn'].includes(health);
  // 2.16.2 — host metrics (/metrics, /safety) describe the Analyzer host: they are never shown for a distributed probe.
  const local = p['distributed'] !== true;
  const filesystem = local ? safety?.filesystem as RecordData | undefined : undefined;
  const metricDisk = local ? metrics?.disk as RecordData | undefined : undefined;
  const metricCpu = local ? metrics?.cpu as RecordData | undefined : undefined;
  const seen = p.last_seen ?? (p.last_heartbeat_epoch_s == null ? null : new Date(p.last_heartbeat_epoch_s * 1000).toISOString());
  return {
    n: str(p.name ?? p.probe_id ?? p.id ?? `probe-${index}`), id: p.probe_id ?? p.id,
    role: str(p.role ?? p.probe_type), st: degraded ? 'warn' : online ? 'ok' : 'error',
    ver: str(p.version ?? servedVersion), exp: servedVersion ?? '',
    cpu: p.cpu_usage_percent ?? p.cpu_percent ?? (typeof metricCpu?.['usage_percent'] === 'number' ? metricCpu['usage_percent'] : null),
    memoryBytes: p.memory_usage_bytes ?? null, memoryAnonBytes: p.memory_anon_bytes ?? null, memoryFileBytes: p.memory_file_bytes ?? null,
    disk: p.disk_usage_percent ?? p.disk_percent ?? (typeof filesystem?.['usage_percent'] === 'number' ? filesystem['usage_percent'] : typeof metricDisk?.['usage_percent'] === 'number' ? metricDisk['usage_percent'] : null),
    diskFreeBytes: typeof filesystem?.['available_bytes'] === 'number' ? filesystem['available_bytes'] : typeof metricDisk?.['available_bytes'] === 'number' ? metricDisk['available_bytes'] : null,
    distributed: p['distributed'] === true, seen: str(seen), info: str(p['host'] ?? p['site'] ?? p['description']), interfaces: p.connected_interfaces ?? [],
  };
}
export function healthKpi(id: string, m?: Metrics | null, s?: Safety | null): number | null {
  if (id === 'kpi.probe.dumpcap') return m?.dumpcap_active == null || m.dumpcap_expected == null || m.dumpcap_expected <= 0 ? null : m.dumpcap_active / m.dumpcap_expected * 100;
  if (id === 'kpi.probe.segments') return typeof m?.['segments_dropped'] === 'number' ? m['segments_dropped'] : null;
  if (id === 'kpi.probe.lag') return m?.import_lag_seconds ?? null;
  if (id === 'kpi.probe.disk') {
    const filesystem=s?.filesystem as RecordData | undefined;
    if (typeof filesystem?.['usage_percent']==='number') return Math.max(0,100-filesystem['usage_percent']);
    return s?.free_percent ?? (s?.free_bytes == null || s.total_bytes == null || s.total_bytes <= 0 ? null : s.free_bytes / s.total_bytes * 100);
  }
  return null;
}
export type Draft = {
  tpl?: string;
  group?: string;
  scope?: string;
  join?: string;
  conds: string[][];
  rat?: string;
  nodes?: string[];
  periodMode?: string;
  period?: string;
  from?: string;
  to?: string;
  interfaces?: string[];
  variableColumns?: string[];
  customColumns?: RecordData[];
  search?: string;
  timeAnchorMs?: number;
  legacyColumns?: boolean;
  storedFilter?: Record<string, unknown>;
};
/** 2.9.3 (CLAUDE1 OIRAN-POLARIS #13 7392868443 §1) — types d'identité que
 * l'Analyzer sait chercher. */
export const IDENTITY_KIND_LABELS: Record<string, string> = { IMSI: 'IMSI / SUPI', TMSI: 'TMSI / GUTI', 'S-TMSI': 'S-TMSI', 'M-TMSI': 'M-TMSI', IMEI: 'IMEI(SV) / PEI', MSISDN: 'MSISDN / GPSI' };
/** 2.9.4 (Analyzer 2.32.0, S7) — `identity.kind` de `/sessions/filter`. */
export const IDENTITY_API_KINDS: Record<string, string> = { IMEI: 'imei_or_pei', MSISDN: 'msisdn_or_gpsi', TMSI: 'guti_or_tmsi' };
const IDENTITY_FORM_HINTS: Record<string, string> = { IMEI: 'attend 14 à 16 chiffres', MSISDN: 'attend 5 à 15 chiffres', TMSI: 'attend au moins 10 chiffres hexadécimaux (5 octets)' };
/** 2.9.5 (cœur OIRAN-POLARIS #13 7404400001 ; CLAUDE1 7404041033) — la
 * recherche TMSI / GUTI ne retrouve que les identités lues par le décodeur NAS :
 * celles du coffre sont rangées sous une forme tshark brute. */
export const TMSI_PARTIAL_MATCH = 'Correspondance partielle : sessions décodées NAS seulement';
export function identityKindNote(kind: string): string | null {
  return kind === 'TMSI' ? TMSI_PARTIAL_MATCH : null;
}
export function identityKindSupport(kind: string): string | null {
  // 2.9.4 — l'Analyzer 2.32.0 cherche l'IMEI, le MSISDN et le TMSI sous les formes
  // canoniques des décodeurs ; S-TMSI (LTE) et M-TMSI restent sans recherche.
  if (kind === 'IMSI' || IDENTITY_API_KINDS[kind]) return null;
  const label = IDENTITY_KIND_LABELS[kind];
  return label ? `Non disponible : l’Analyzer ne sait pas encore chercher par ${label}` : null;
}
/** 2.9.4 — la valeur d'une identité IMEI, MSISDN ou TMSI sous la forme que
 * lit l'Analyzer 2.32.0 ; `null` si elle n'en a pas la forme. */
export function identitySearchValue(kind: string, raw: string): string | null {
  let text = raw.trim().toLowerCase();
  if (kind === 'IMEI') {
    for (const prefix of ['imeisv-', 'imei-', 'pei-']) if (text.startsWith(prefix)) { text = text.slice(prefix.length); break; }
    const digits = text.replace(/[ .-]/g, '');
    return /^\d{14,16}$/.test(digits) ? digits : null;
  }
  if (kind === 'MSISDN') {
    for (const prefix of ['tel:', '+', 'msisdn-']) if (text.startsWith(prefix)) text = text.slice(prefix.length);
    const digits = text.replace(/[ .-]/g, '');
    return /^\d{5,15}$/.test(digits) ? digits : null;
  }
  if (kind === 'TMSI') {
    const hex = text.replace(/^0x/, '').replace(/[ :-]/g, '');
    return hex.length >= 10 && hex.length % 2 === 0 && /^[0-9a-f]+$/.test(hex) ? hex : null;
  }
  return null;
}
export function querySupport(d: Draft, demo: boolean): string | null {
  if (d.conds.some(c => c[0]==='Paramètre' && c[8]==='pending')) return 'Sélectionnez une valeur pour chaque attribut.';
  if (demo) return null;
  if (d.conds.some(c => !['Message','Paramètre'].includes(c[0] ?? '') && c[2] === '≠')) return 'Non disponible : opérateur ≠ hors critère protocolaire';
  // 2.9.3 (CLAUDE1 #13 7392868443 §2) — sur un Message, l'API ne compare que son nom : l'opérateur est ignoré.
  if (d.conds.some(c => c[0] === 'Message' && (c[2] === '≠' || c[2] === 'dans'))) return 'Non disponible : sur un Message, seul « = » est appliqué par l’Analyzer';
  const unsupported = d.conds.map(c => c[1] ? identityKindSupport(c[0] ?? '') : null).find(Boolean);
  if (unsupported) return unsupported;
  // 2.9.4 — IMEI, MSISDN, TMSI : une seule par requête (`identity`), saisie de nouveau
  // après enregistrement, et de la forme que lit l'Analyzer.
  const apiIdentities = d.conds.filter(c => IDENTITY_API_KINDS[c[0] ?? ''] && c[1]);
  if (apiIdentities.length > 1) return 'Non disponible : une seule identité IMEI, MSISDN ou TMSI par requête';
  for (const c of apiIdentities) {
    const label = IDENTITY_KIND_LABELS[c[0] ?? ''] ?? c[0];
    if (/masqué|•/.test(c[1] ?? '')) return `Identité masquée : saisissez de nouveau l’${label}, elle n’est jamais enregistrée en clair`;
    if (identitySearchValue(c[0] ?? '', c[1] ?? '') === null) return `Forme invalide : ${label} ${IDENTITY_FORM_HINTS[c[0] ?? '']}`;
  }
  // Une requête enregistrée garde l'IMSI masqué : il se saisit de nouveau, jamais stocké en clair.
  if (d.conds.some(c => c[0] === 'IMSI' && c[1] && !/^\d{14,16}$/.test(c[1]))) return 'Identité masquée : saisissez de nouveau l’IMSI, il n’est jamais enregistré en clair';
  if (d.group && d.group !== 'Aucun') return 'Non disponible : backend à venir (Regrouper par)';
  if (d.tpl && d.tpl !== 'Parcourir') return 'Non disponible : backend à venir (Gabarit)';
  if (d.conds.some(c => !['Message', 'Paramètre', 'Cause', 'Procédure', 'Interface', 'IMSI', 'IMEI', 'MSISDN', 'TMSI', 'Résultat', 'RAT'].includes(c[0] ?? ''))) return 'Non disponible : backend à venir (condition)';
  return null;
}
export function filterBody(d: Draft) {
  const body: Record<string, unknown> = {};
  const op = (value?: string) => ({'=':'eq','≠':'ne','>':'gt','<':'lt','contient':'contains','dans':'in'}[value ?? '='] ?? 'eq');
  const criteria = d.conds.filter(c => (c[0] === 'Message' || c[0] === 'Paramètre') && c[1]).map(c => ({
    message: c[1],
    ...(c[3] ? { interface: c[3] } : {}),
    ...(c[6] ? { protocol: c[6] } : {}),
    ...(c[0] === 'Paramètre' && c[5] ? { param_path: c[5] } : {}),
    op: op(c[2]),
    // 2.9.3 (CLAUDE1 #13 7392868443 §2) — « dans » : l'API lit `values: [...]`.
    ...(c[0] === 'Paramètre' && c[5] && c[7] !== undefined && c[7] !== ''
      ? op(c[2]) === 'in'
        ? { values: String(c[7]).split('|').map(v => v.trim()).filter(Boolean) }
        : { value: c[7] }
      : {}),
  }));
  // Deux valeurs du même attribut choisies séparément ne peuvent pas être vraies ensemble :
  // elles deviennent un seul critère « in » au lieu de deux critères joints par ET.
  const mergeKey = (c: Record<string, unknown>) => c['param_path'] && (c['op'] === 'eq' || c['op'] === 'in') && (c['value'] !== undefined || c['values'] !== undefined)
    ? [c['message'], c['interface'] ?? '', c['protocol'] ?? '', c['param_path']].join('\u0000') : null;
  const merged: Record<string, unknown>[] = [];
  const byKey = new Map<string, Record<string, unknown>>();
  for (const criterion of criteria as Record<string, unknown>[]) {
    const key = mergeKey(criterion);
    const values = criterion['values'] !== undefined ? criterion['values'] as string[] : [String(criterion['value'])];
    const first = key === null ? undefined : byKey.get(key);
    if (key === null) { merged.push(criterion); continue; }
    if (!first) { byKey.set(key, criterion); merged.push(criterion); continue; }
    const previous = first['values'] !== undefined ? first['values'] as string[] : [String(first['value'])];
    delete first['value'];
    first['op'] = 'in';
    first['values'] = [...new Set([...previous, ...values])];
  }
  criteria.splice(0, criteria.length, ...merged as typeof criteria);
  // Une condition « Interface » est un critère à message vide et sans chemin : n'importe quel message de l'interface.
  // `message` est obligatoire dans le contrat de l'Analyzer ; vide, il vaut tout message.
  for (const c of d.conds) if (c[0] === 'Interface' && c[1]) (criteria as Record<string, unknown>[]).push({ interface: c[1], message: '', op: 'eq' });
  // 2.12.0 — une cause choisie dans la liste servie garde son domaine (c[3]).
  const causes = d.conds.filter(c => c[0] === 'Cause' && c[1]).map(c => ({ ...(c[3] ? { domain: c[3] } : {}), value: c[1] }));
  // 2.12.1 — procédures : le nom tel que servi, et l'issue seulement pour success / failure ; « toutes » n'envoie que le nom.
  const procedures = d.conds.filter(c => c[0] === 'Procédure' && c[1]).map(c => ({ name: c[1], ...(c[3] === 'success' || c[3] === 'failure' ? { outcome: c[3] } : {}) }));
  const failuresOnly = d.conds.some(c => c[0] === 'Résultat' && /échec|failed|failure/i.test(c[1] ?? ''));
  const identity = d.conds.find(c => c[0] === 'IMSI' && c[1]);
  if (criteria.length) body['criteria'] = criteria;
  if (procedures.length) body['procedures'] = procedures;
  // L'opérateur accompagne les critères protocolaires et les procédures ; pour cause et résultat seuls,
  // il n'est envoyé que pour « OU », l'Analyzer joignant par ET sans lui (corps inchangé pour l'existant).
  if (criteria.length || procedures.length || (d.join === 'OU' && (causes.length || failuresOnly))) body['combinator'] = d.join === 'OU' ? 'or' : 'and';
  if (causes.length) body['causes'] = causes;
  if (identity) body['search'] = identity[1];
  // 2.9.4 (Analyzer 2.32.0) — IMEI, MSISDN, TMSI : `identity`, jamais `search`.
  const apiIdentity = d.conds.find(c => IDENTITY_API_KINDS[c[0] ?? ''] && c[1]);
  const apiValue = apiIdentity ? identitySearchValue(apiIdentity[0] ?? '', apiIdentity[1] ?? '') : null;
  if (apiIdentity && apiValue) body['identity'] = { kind: IDENTITY_API_KINDS[apiIdentity[0] ?? ''], value: apiValue };
  else if (d.search?.trim()) body['search'] = d.search.trim();
  // Une condition « RAT » vaut le périmètre technologie quand celui-ci n'est pas déjà fixé.
  const ratCondition = d.conds.find(c => c[0] === 'RAT' && c[1])?.[1];
  if (!d.legacyColumns && d.rat) body['technologies'] = [d.rat];
  else if (ratCondition) body['technologies'] = [ratCondition];
  if (!d.legacyColumns && d.nodes?.length) body['network_elements'] = d.nodes;
  if (!d.legacyColumns && d.periodMode === 'run' && d.scope) body['run_id'] = d.scope;
  if (!d.legacyColumns && d.periodMode !== 'run' && d.period) {
    const anchorMs = d.timeAnchorMs ?? Date.now();
    const fromMs = d.period === 'personnalisée' && d.from ? Date.parse(d.from) : (queryPeriodStart(d.period,anchorMs) ?? NaN);
    const toMs = d.period === 'personnalisée' && d.to ? Date.parse(d.to) : anchorMs;
    if (Number.isFinite(fromMs) || Number.isFinite(toMs)) body['time_window'] = {
      ...(Number.isFinite(fromMs) ? { from: (BigInt(Math.trunc(fromMs)) * 1_000_000n).toString() } : {}),
      ...(Number.isFinite(toMs) ? { to: (BigInt(Math.trunc(toMs)) * 1_000_000n).toString() } : {}),
    };
  }
  if (failuresOnly) body['failures_only'] = true;
  return body;
}

export function filterSessionRows<T extends RecordData>(draft: Draft, rows: T[], now = Date.now()): T[] {
  const d = draft ?? { conds: [] };
  const from = d.period === 'personnalisée' && d.from ? Date.parse(d.from) : (queryPeriodStart(d.period,now) ?? null);
  const to = d.period === 'personnalisée' && d.to ? Date.parse(d.to) : null;
  return rows.filter(row => {
    const technology = String(row['technology'] ?? row['rat'] ?? '');
    if (d.rat && technology && technology !== d.rat) return false;
    const nodes = [row['serving_ran_node'], row['core_node'], row['serving_node']].filter(Boolean).map(String);
    if (d.nodes?.length && !d.nodes.every(node => nodes.includes(node))) return false;
    const interfaces = Array.isArray(row['interfaces']) ? row['interfaces'].map(String) : [];
    if (d.interfaces?.length && !d.interfaces.every(name => interfaces.includes(name))) return false;
    const conditionInterfaces = d.conds.filter(c => c[0] === 'Interface' && !!c[1]).map(c => String(c[1]));
    if (conditionInterfaces.length && !conditionInterfaces.every(name => interfaces.includes(name))) return false;
    const conditionRat = d.conds.find(c => c[0] === 'RAT' && c[1])?.[1];
    if (conditionRat && technology && technology !== conditionRat) return false;
    if (d.periodMode === 'run' && d.scope && row['dataset_id'] != null && String(row['dataset_id']) !== String(d.scope)) return false;
    const rawTimestamp = row['start_timestamp'];
    const numericTimestamp = typeof rawTimestamp === 'number' ? rawTimestamp : typeof rawTimestamp === 'string' && /^\d+(?:\.\d+)?Z?$/.test(rawTimestamp) ? Number(rawTimestamp.replace(/Z$/, '')) : NaN;
    const observed = Number.isFinite(numericTimestamp)
      ? numericTimestamp > 1e18 ? numericTimestamp / 1e6 : numericTimestamp > 1e15 ? numericTimestamp / 1e3 : numericTimestamp > 1e12 ? numericTimestamp : numericTimestamp * 1e3
      : Date.parse(String(rawTimestamp ?? ''));
    if (Number.isFinite(observed) && from != null && Number.isFinite(from) && observed < from) return false;
    if (Number.isFinite(observed) && to != null && Number.isFinite(to) && observed > to) return false;
    return true;
  });
}

/**
 * 2.6.1 — ordre canonique des colonnes du ladder, de l'abonné vers le
 * cœur (TS 23.501 / 23.401) : UE → radio (gNB/eNB) → contrôle (AMF/MME) →
 * session (SMF, SGW-C, PGW-C) → plan usager (UPF, SGW-U, PGW-U) → données
 * abonné et politique (AUSF, UDM, UDR, PCF, NRF, NSSF, BSF, HSS, PCRF) →
 * IMS (P/I/S-CSCF) → DN. Avant : ordre de première apparition (le ladder
 * d'une session commençant par du PFCP affichait SMF, UPF, gNB, AMF).
 * Un nœud inconnu garde son ordre d'apparition, après les nœuds connus.
 */
/** 2.8.15 (lot 28, défaut 2, arbitrage cœur #10 7263693618 §2) — ordre
 * d'AFFICHAGE du Ladder ; l'ordre canonique `(capture_id, seq)` des données,
 * celui de l'API, ne change pas.
 * - plusieurs sondes : regroupement par sonde, sans tri par heure entre elles ;
 * - une sonde : tri par heure entre captures, l'ordre de l'API départage ;
 *   un événement sans heure reste collé à son voisin de la même capture
 *   (après le précédent, ou avant le suivant) ;
 * - une capture sans aucune heure : ordre canonique conservé. */
const EVENT_TIME_FIELDS = ['observed_epoch_ms', 'timestamp_ms', 'timestamp', 'observed_timestamp', 'packet_timestamp', 'observed_at', 'time'];
function eventTimeMs(e: RecordData): number | null {
  for (const field of EVENT_TIME_FIELDS) {
    const raw = e[field];
    if (raw !== undefined && raw !== null && raw !== '') return toMs(raw);
  }
  return null;
}
export function displayOrdered<T extends RecordData>(events: T[]): { events: T[]; order: 'time' | 'canonical' | 'probe' } {
  const probes = [...new Set(events.map(e => String(e['probe_id'] ?? '')).filter(p => p !== ''))];
  if (probes.length > 1) {
    // 2.8.18 — regroupement par sonde (jamais de tri par heure ENTRE sondes),
    // puis, dans chaque groupe, l'ordre d'une sonde seule : une sonde n'a
    // qu'une horloge. Les événements sans `probe_id` forment le dernier groupe.
    const rank = (e: T) => { const p = String(e['probe_id'] ?? ''); const i = probes.indexOf(p); return i < 0 ? probes.length : i; };
    const groups: T[][] = Array.from({ length: probes.length + 1 }, () => []);
    for (const e of events) groups[rank(e)]!.push(e);
    return { events: groups.flatMap(group => singleProbeOrdered(group).events), order: 'probe' };
  }
  return singleProbeOrdered(events);
}

function singleProbeOrdered<T extends RecordData>(events: T[]): { events: T[]; order: 'time' | 'canonical' } {
  const times = events.map(eventTimeMs);
  const captureOf = (e: T) => String(e['capture_id'] ?? '');
  const keys: [number, number, number, number][] = [];
  for (let i = 0; i < events.length; i += 1) {
    const t = times[i];
    if (t != null) { keys.push([t, i, 1, i]); continue; }
    let prev = -1, next = -1;
    for (let j = i - 1; j >= 0; j -= 1) if (captureOf(events[j]!) === captureOf(events[i]!) && times[j] != null) { prev = j; break; }
    if (prev < 0) for (let j = i + 1; j < events.length; j += 1) if (captureOf(events[j]!) === captureOf(events[i]!) && times[j] != null) { next = j; break; }
    if (prev < 0 && next < 0) return { events, order: 'canonical' };
    keys.push(prev >= 0 ? [times[prev]!, prev, 2, i] : [times[next]!, next, 0, i]);
  }
  const index = events.map((_, i) => i).sort((a, b) => {
    const x = keys[a]!, y = keys[b]!;
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || x[3] - y[3];
  });
  return { events: index.map(i => events[i]!), order: 'time' };
}

/** 2.8.12 (lot 28) — colonne des participants non résolus par l'API. */
export const UNKNOWN_LADDER_NODE = 'Inconnu';
export function ladderParticipant(value: unknown): string {
  const name = str(value);
  return name === '—' ? UNKNOWN_LADDER_NODE : name;
}
