import { createContext, useContext, useState, type ReactNode } from 'react';
import { queryOptions, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { request, requestFrom, PolarisApiError, relativeBase, isHtmlOnlyRejection, type RequestOptions } from './client';
import { demoResponse } from './demo';
import { ALL_KPIS, mockSeries, seedRand, SAVED } from './demo/catalogue';
import { TR_CATS, TR_APPS, TR_CELLS, TR_V, TR_FLOWS } from './demo/traffic';
import { SYS_DASH, ANOMS } from './demo/kpi';
import { DIR, S5G, SLTE, NODES, IFC_C } from './demo/live';
import { records, toLegacyCallflow, filterBody, querySupport, type Draft } from './adapters';
import type { Health, Version, Metrics, Safety, Session, Event, Probe, RecordData, QueryParams, Envelope, Correlation, SessionIdentities, CellReferenceList, CellReferenceReport, CellReferenceSnapshot } from './types';
import { fetchCatalogParam, fetchQueryCatalog, fetchSessionColumns, identityShaped, searchQueryCatalog, type SessionColumnsRequest } from './query-contract';
import { decodedPath } from '@/lib/polaris-ui/decoded';
const Mode = createContext({ demo: false, setDemo: (_value: boolean) => {} });
// Demo mode is removed from the app: data always comes from the lab server.
const REAL_ONLY = { demo: false, setDemo: (_value: boolean) => {} };
export function PolarisDataProvider({ children }: { children: ReactNode }) { return <Mode.Provider value={REAL_ONLY}>{children}</Mode.Provider>; }
export const usePolarisMode = () => useContext(Mode);
export const resourceOptions = <T,>(path: string, params: QueryParams = {}, demo = false, requestOptions: RequestOptions = {}) => queryOptions({ queryKey: ['polaris', demo ? 'demo' : 'api', path, params], queryFn: ({ signal }) => { const fixture = demo ? demoResponse<T>(path, params) : undefined; return fixture ? Promise.resolve(fixture) : request<T>(path, { ...requestOptions, params, signal }); }, staleTime: path === '/auth/me' ? 30_000 : 15_000, retry: false, refetchOnWindowFocus: false });
export function useResource<T>(path: string, params: QueryParams = {}, enabled = true, allowDemo = true, requestOptions: RequestOptions = {}) {
  const { demo } = usePolarisMode();
  return useQuery({ ...resourceOptions<T>(path, params, allowDemo && demo, requestOptions), enabled });
}
/**
 * 2.6.4 (audit perf) — 7 requêtes de fond toutes les 5 s, y compris onglet
 * masqué, occupaient les 4 slots du client (MAX_CONCURRENT_REQUESTS) et
 * faisaient attendre l'ouverture d'une session. Fond : 15 s, arrêt quand
 * l'onglet est masqué. Live (SSE) et détail de session ne sont pas concernés.
 */
export const BACKGROUND_POLL_MS = 15_000;
export const useHealth = () => useQuery({ ...resourceOptions<Health>('/health', {}, false, { timeoutMs: 8_000 }), refetchInterval: BACKGROUND_POLL_MS, refetchIntervalInBackground: false });
export const useVersion = () => useQuery({ ...resourceOptions<Version>('/version', {}, false), refetchInterval: 60_000, refetchIntervalInBackground: false });
export const useQueryCatalog = (enabled = false, params: QueryParams = {}, refetchInterval: number | false = false) => {
  const catalog = useQuery({
  queryKey: ['polaris', 'api', '/sessions/catalog', params],
  queryFn: ({ signal }) => fetchQueryCatalog(params, signal, 30_000),
  refetchInterval,
  enabled,
  retry: 1,
  refetchOnWindowFocus: false,
  staleTime: 60_000,
  });
  // Show the first failure while the single retry is pending, without clearing cached data.
  return { ...catalog, error: catalog.error ?? catalog.failureReason };
};
export const useQueryCatalogSearch = (q: string, interfaces: string[] = [], enabled = false) => useQuery({
  queryKey: ['polaris', 'api', '/sessions/catalog/search', q, interfaces],
  queryFn: ({ signal }) => searchQueryCatalog(q, interfaces, signal),
  enabled: enabled && q.trim().length > 0 && !identityShaped(q),
  retry: false,
  refetchOnWindowFocus: false,
  staleTime: 15_000,
});
export const useQueryCatalogParam = (selection: { interface?: string; protocol?: string; message?: string; param_path?: string }, enabled = false) => useQuery({
  queryKey: ['polaris', 'api', '/sessions/catalog/param', selection],
  queryFn: ({ signal }) => fetchCatalogParam(selection as { interface: string; protocol: string; message: string; param_path: string }, signal),
  enabled: enabled && !!selection.interface && !!selection.protocol && !!selection.message && !!selection.param_path,
  retry: false,
  refetchOnWindowFocus: false,
  staleTime: 15_000,
});
export const useSessionColumns = (enabled = false) => useMutation({
  mutationFn: (body: SessionColumnsRequest) => {
    if (!enabled) throw new PolarisApiError('UNAVAILABLE', 'Colonnes de protocole disponibles avec oiran-api 2.19.0', 0);
    return fetchSessionColumns(body);
  },
});
export const useMetrics = () => useResource<Metrics>('/metrics');
/** 2.9.3 (cœur OIRAN-POLARIS #13 7394347496 §3) — l'utilisateur vu par le proxy
 * d'authentification, en lecture seule ; jamais de fixture de démo. */
export const useAuthMe = (enabled = true, watchSession = false) => useQuery({
  ...resourceOptions<Record<string,unknown>>('/auth/me'), enabled,
  refetchOnWindowFocus: watchSession ? query=>query.state.data?.data?.['multi_user']===true : false,
  refetchInterval: watchSession ? query=>query.state.data?.data?.['multi_user']===true ? 30000 : false : false,
});
export const useLiveMetrics = () => useQuery({ ...resourceOptions<Metrics>('/metrics', {}, false), refetchInterval: BACKGROUND_POLL_MS, refetchIntervalInBackground: false });
export const useStorageSafety = () => useQuery({ ...resourceOptions<Safety>('/storage/safety', {}, false), refetchInterval: 30_000, refetchIntervalInBackground: false });
export const useSessions = (params: QueryParams = {}, enabled = true) => useResource<Session[]>('/sessions', params, enabled, true, { keepIdentities: true });
const idPath = (id: string | number | null | undefined) => encodeURIComponent(String(id ?? ''));
const detailRequest = { priority: 'detail' as const, timeoutMs: 30_000 };
// 2.8.14 (lot 28) — le jeu de la ligne accompagne chaque route de détail :
// un identifiant présent dans deux jeux rend 409 SESSION_AMBIGUOUS sans lui.
const datasetParams = (dataset?: string | null): QueryParams => dataset ? { dataset_id: dataset } : {};
export const useSession = (id?: string | number | null, dataset?: string | null) => useResource<Session>(`/sessions/${idPath(id)}`, datasetParams(dataset), id != null, true, {...detailRequest,keepIdentities:true});
export const useEvents = (id?: string | number | null, dataset?: string | null) => useResource<Event[]>(`/sessions/${idPath(id)}/events`, datasetParams(dataset), id != null, true, {...detailRequest,screenTree:true});
export const useProcedures = (id?: string | number | null, dataset?: string | null) => useResource<RecordData[]>(`/sessions/${idPath(id)}/procedures`, datasetParams(dataset), id != null, true, detailRequest);
type CallflowPage = Envelope<RecordData | Event[]>;
type CallflowPageFetcher = (params: QueryParams) => Promise<CallflowPage>;

/**
 * 2.8.3 — `/callflow` est paginé par curseur. Les événements sont ajoutés
 * strictement dans l'ordre des pages renvoyées par l'API : aucun tri client.
 * Un curseur répété est une réponse invalide explicite, jamais un callflow
 * partiel présenté comme complet.
 */
async function collectCallflowPages(fetchPage: CallflowPageFetcher): Promise<CallflowPage> {
  const events: Event[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  let firstPage = true;
  let firstBody: RecordData = {};
  let lastBody: RecordData = {};
  let lastMeta: RecordData = {};

  for (;;) {
    const page = await fetchPage({ limit: 100, ...(cursor ? { cursor } : {}) });
    const body = page.data && typeof page.data === 'object' && !Array.isArray(page.data) ? page.data as RecordData : {};
    const pageEvents = Array.isArray(page.data) ? page.data : records<Event>(body['events'] ?? body['messages']);
    if (firstPage) {
      firstBody = body;
      firstPage = false;
    }
    events.push(...pageEvents);
    lastBody = body;
    lastMeta = page.meta ?? {};

    const pagination = body['pagination'] && typeof body['pagination'] === 'object' ? body['pagination'] as RecordData : {};
    const rawNext = pagination['next_cursor'] ?? page.meta?.['next_cursor'];
    const next = typeof rawNext === 'string' && rawNext ? rawNext : undefined;
    if (!next) break;
    if (seen.has(next)) throw new PolarisApiError('INVALID_CURSOR', 'Le callflow répète un curseur de pagination', 0);
    seen.add(next);
    cursor = next;
  }

  const lastPagination = lastBody['pagination'] && typeof lastBody['pagination'] === 'object' ? lastBody['pagination'] as RecordData : {};
  const total = Number(lastPagination['total_events'] ?? events.length);
  return {
    data: {
      ...firstBody,
      events,
      pagination: {
        ...lastPagination,
        next_cursor: null,
        returned_events: events.length,
        loaded_events: events.length,
        total_events: Number.isFinite(total) ? total : events.length,
      },
    },
    meta: { ...lastMeta, next_cursor: null },
  };
}

export async function fetchAllCallflowPages(id: string | number, fetchPage: CallflowPageFetcher = (params) => request<RecordData | Event[]>(`/sessions/${idPath(id)}/callflow`, { ...detailRequest, params })): Promise<CallflowPage> {
  return collectCallflowPages(fetchPage);
}

export const useCallflow = (id?: string | number | null, dataset?: string | null) => useQuery({
  queryKey: ['polaris', 'api', `/sessions/${idPath(id)}/callflow`, { limit: 100, ...datasetParams(dataset) }],
  queryFn: ({ signal }) => fetchAllCallflowPages(id!, (params) => request<RecordData | Event[]>(`/sessions/${idPath(id)}/callflow`, { ...detailRequest, screenTree:true, params: { ...params, ...datasetParams(dataset) }, signal })),
  enabled: id != null,
  retry: false,
  refetchOnWindowFocus: false,
  staleTime: 15_000,
});
export const useLiveTraceCallflow = (traceId?: string | null) => useQuery({
  queryKey: ['polaris', 'api', `/live/traces/${idPath(traceId)}/callflow`, { limit: 100 }],
  queryFn: ({ signal }) => collectCallflowPages((params) => request<RecordData | Event[]>(`/live/traces/${idPath(traceId)}/callflow`, { ...detailRequest, params, signal })),
  enabled: !!traceId,
  retry: false,
  refetchOnWindowFocus: false,
  staleTime: 15_000,
});
export const useCorrelations = (id?: string | number | null, dataset?: string | null) => useResource<Correlation[] | { edges: Correlation[] }>(`/sessions/${idPath(id)}/correlations`, datasetParams(dataset), id != null, true, detailRequest);
// 2.8.17 (ordre cœur #10 7280724785 §2c) — le détail d'un événement et sa
// provenance suivent le jeu de la ligne, comme les routes de session (2.8.14).
export const useEvent = (id?: string | number | null, clearIdentities=false, dataset?: string | null) => useQuery({ queryKey:['polaris','api','event',id,clearIdentities?'clear':'redacted',dataset ?? null], queryFn:({signal})=>request<Event>(`/events/${idPath(id)}`,{signal,clearIdentityResponse:clearIdentities,params:datasetParams(dataset)}), enabled:id!=null, retry:false, refetchOnWindowFocus:false });
export const useProvenance = (id?: string | number | null, dataset?: string | null) => useResource<RecordData>(`/events/${idPath(id)}/provenance`, datasetParams(dataset), id != null);
export const usePackets = (params: QueryParams = {}, enabled = true) => useResource<RecordData[]>('/packets', params, enabled);
export const usePacket = (id?: string | number | null) => useResource<RecordData>(`/packets/${idPath(id)}`, {}, id != null);
export const useUes = (params: QueryParams = {}) => useResource<RecordData[]>('/ues', params);
export const useUe = (id?: string | number | null) => useResource<RecordData>(`/ues/${idPath(id)}`, {}, id != null);
export const useUeSessions = (id?: string | number | null) => useResource<Session[]>(`/ues/${idPath(id)}/sessions`, {}, id != null);
export const useDatasets = () => useResource<RecordData[]>('/datasets');
export const useDatasetSessions = (id?: string | number | null) => useResource<Session[]>(`/datasets/${idPath(id)}/sessions`, {}, id != null);
export const useLteSessions = (id?: string | number | null) => useResource<Session[]>(`/lte/evidence/${idPath(id)}/sessions`, {}, id != null);
export const useAvailableCauses = (enabled = true) => useResource<unknown[]>('/sessions/available_causes', {}, enabled);
// 2.12.0 — procédures observées (nom, nombre de sessions) ; 404 avant l'Analyzer 2.64.0.
export const useAvailableProcedures = (enabled = true) => useResource<unknown[]>('/sessions/available_procedures', {}, enabled, false);
export const useProbes = () => { const { demo } = usePolarisMode(); return useQuery({ ...resourceOptions<Probe[]>('/probes', {}, demo), refetchInterval: BACKGROUND_POLL_MS, refetchIntervalInBackground: false }); };
export function useCreateProbe() {
  const client = useQueryClient();
  return useMutation({ mutationFn: (body: RecordData) => request<Probe>('/probes', { method: 'POST', body }), onSuccess: () => { client.invalidateQueries({ queryKey: ['polaris', 'api', '/probes'] }); } });
}
export function useManageProbe() {
  const client=useQueryClient();
  return useMutation({ mutationFn: ({ action, id, body }: { action: 'edit' | 'delete' | 'software'; id: string; body: RecordData }) => {
    const encoded=idPath(id);
    const path=action==='software'?`/probes/${encoded}/software-update`:`/probes/${encoded}`;
    const method=action==='edit'?'PUT':action==='delete'?'DELETE':'POST';
    return request<Probe>(path,{method,body});
  }, onSuccess:()=>{ client.invalidateQueries({queryKey:['polaris']}); } });
}
// 2.16.0 — R1 : enrôlement d'une sonde distante (Analyzer 2.67.57+). La réponse
// porte un lien à usage unique ; elle n'est jamais mise en cache.
export function useEnrollProbe() {
  const client=useQueryClient();
  return useMutation({ mutationFn: (id: string) => request<RecordData>(`/probes/${idPath(id)}/enroll`, { method: 'POST' }), onSuccess:()=>{ client.invalidateQueries({queryKey:['polaris','api','/probes']}); } });
}
// 2.16.0 — sessions de bout en bout d'une sonde (Analyzer 2.67.60+) : seul le meta (matching/total) est lu.
export const useProbeE2eSessions = (id?: string | null) => useResource<RecordData[]>('/e2e-sessions', { probe_id: id ?? '' }, !!id, false);
export const useProbe = (id?: string | number | null) => useResource<Probe>(`/probes/${idPath(id)}`, {}, id != null);
export const useProbeInterfaces = (id?: string | number | null) => useResource<RecordData[]>(`/probes/${idPath(id)}/interfaces`, {}, id != null);
export const useInterfaces = () => { const { demo } = usePolarisMode(); return useQuery({ ...resourceOptions<RecordData[]>('/interfaces', {}, demo), refetchInterval: 30_000, refetchIntervalInBackground: false }); };
export const useInterfaceRuntime = () => { const { demo } = usePolarisMode(); return useQuery({ ...resourceOptions<RecordData[]>('/interfaces/runtime', {}, demo), refetchInterval: BACKGROUND_POLL_MS, refetchIntervalInBackground: false }); };
export const useCaptures = () => useResource<RecordData[]>('/captures');
export const useCaptureMetrics = (id?: string | number | null) => useResource<Metrics>(`/captures/${idPath(id)}/metrics`, {}, id != null);
export const useModules = () => useResource<RecordData[]>('/modules');
export const useCorrelationRules = () => useResource<RecordData[]>('/correlation/rules');
export function useProbeResources(id?: string | number | null) { return { probe: useProbe(id), interfaces: useInterfaces(), probeInterfaces: useProbeInterfaces(id), captures: useCaptures(), modules: useModules() }; }
export function useSessionBundle(id?: string | number | null, dataset?: string | null) {
  const { demo } = usePolarisMode();
  const session = useSession(id, dataset), events = useEvents(demo ? null : id, dataset), procedures = useProcedures(demo ? null : id, dataset), callflow = useCallflow(demo ? null : id, dataset), correlations = useCorrelations(demo ? null : id, dataset);
  const detail = demo ? null : toLegacyCallflow(callflow.data?.data ?? events.data?.data, procedures.data?.data, correlations.data?.data);
  return { session, events, procedures, callflow, correlations, detail };
}
/**
 * 2.5.1 — la liste ne chargeait que la 1re page de /sessions/filter (limit
 * par défaut 25) : c330d205 était en page 2/2 et introuvable dans l'UI
 * (ANR1 #10). On suit `meta.next_cursor` (limit 100) jusqu'au bout,
 * borné à MAX_FILTER_PAGES pages.
 */
export const MAX_FILTER_PAGES = 50;
export async function fetchAllFilteredSessions(body: Record<string, unknown>, fetchPage = (b: Record<string, unknown>) => request<Session[]>('/sessions/filter', { method: 'POST', body: b, keepIdentities: true })): Promise<Envelope<Session[]>> {
  const rows: Session[] = [];
  let cursor: string | null | undefined;
  let last: Envelope<Session[]> | undefined;
  for (let page = 0; page < MAX_FILTER_PAGES; page += 1) {
    last = await fetchPage({ ...body, limit: 100, ...(cursor ? { cursor } : {}) });
    rows.push(...(Array.isArray(last.data) ? last.data : []));
    const next = (last.meta as Record<string, unknown> | undefined)?.['next_cursor'];
    cursor = typeof next === 'string' && next ? next : null;
    if (!cursor) break;
  }
  return { data: rows, meta: { ...(last?.meta ?? {}), next_cursor: null, total_loaded: rows.length } } as Envelope<Session[]>;
}

export function useSessionFilter() {
  const { demo } = usePolarisMode(); const client = useQueryClient();
  const [publicationRetrySeconds, setPublicationRetrySeconds] = useState<number | null>(null);
  const mutation = useMutation({ mutationFn: async (draft: Draft) => { const unsupported = draft.storedFilter ? null : querySupport(draft, demo); if (unsupported) throw new PolarisApiError('UNAVAILABLE', unsupported, 0); return demo ? demoResponse<Session[]>('/sessions/filter') as Envelope<Session[]> : fetchAllFilteredSessions(draft.storedFilter ?? filterBody(draft), (body) => request<Session[]>('/sessions/filter', { method: 'POST', body, keepIdentities: true, retryHeavyWork: true, onHeavyWorkRetry: setPublicationRetrySeconds })); }, onSuccess: () => { client.invalidateQueries({ queryKey: ['polaris', 'api', '/sessions'] }); } });
  return { ...mutation, publicationRetrySeconds };
}
/** 2.14.0 — filtres de colonnes d'attribut : la même route que la requête, avec les critères ajoutés ;
 *  renvoie les sessions correspondantes. Une réponse périmée est annulée par la clé de requête. */
export const useColumnFilterSessions = (draft: Draft | null) => { const body = draft ? filterBody(draft) : null; return useQuery({
  queryKey: ['polaris', 'api', '/sessions/filter', 'column-filter', body],
  queryFn: ({ signal }) => fetchAllFilteredSessions(body ?? {}, page => request<Session[]>('/sessions/filter', { method: 'POST', body: page, signal, keepIdentities: true, retryHeavyWork: true })),
  enabled: body !== null, retry: false, refetchOnWindowFocus: false, staleTime: 60_000,
}); };
export function estimateSessionDraft(draft: Draft, signal: AbortSignal) {
  return request<Session[]>('/sessions/filter', { method: 'POST', body: { ...filterBody(draft), limit: 0 }, signal, retryHeavyWork: true });
}
export function useCaptureAction() {
  const client = useQueryClient();
  return useMutation({ mutationFn: async ({ action, id, target }: { action: 'start' | 'validate' | 'stop'; id?: string | number; target?: string }) => request<RecordData>(action === 'stop' ? `/captures/${idPath(id)}/stop` : `/captures/${action}`, { method: 'POST', body: { target } }), onSuccess: () => { client.invalidateQueries({ queryKey: ['polaris'] }); } });
}
// Catalogue definitions are not measured values. Only the demo adapter can generate series.
export function useKpiCatalogue() { const { demo } = usePolarisMode(); return { catalogue: ALL_KPIS, mockSeries: demo ? mockSeries : () => [], seedRand }; }
export function useDemoLibrary() { const { demo } = usePolarisMode(); return { saved: demo ? SAVED : [], tabs: demo ? [{id:'t1',k:'Requête',n:'Échecs · run 482',conds:[['Résultat','Échec']]},{id:'t2',k:'Session',n:'UE-9b14 · PDU Session',conds:[['UE','UE-9b14']]},{id:'t3',k:'Comparaison',n:'UE-9b14 ↔ UE-7f3a',ue:['UE-9b14','UE-7f3a'],conds:[]},{id:'t4',k:'Trace',n:'UE-7f3a',ue:['UE-7f3a'],conds:[]}] : [] }; }
export function useLiveDemo() { const { demo } = usePolarisMode(); return { demo, directory: demo ? DIR : {}, scripts: demo ? { '5G': S5G, LTE: SLTE } : {}, nodes: NODES, colors: IFC_C }; }
export { records };

export function useTrafficDemo() { const { demo } = usePolarisMode(); return { TR_CATS: demo ? TR_CATS : [], TR_APPS: demo ? TR_APPS : [], TR_CELLS: demo ? TR_CELLS : [], TR_FLOWS: demo ? TR_FLOWS : [], TR_V, seedRand }; }
export function useKpiDemo() { const { demo } = usePolarisMode(); return { dashboards: demo ? SYS_DASH : [], anomalies: demo ? ANOMS : [] }; }

// Subscriber journey (OIRAN 2.13.0) and identity vault (operator, 2.12.0). Absent routes surface as errors, never as invented data.
const pseudoPath = (p?: string | null) => encodeURIComponent(String(p ?? ''));
export const useSubscriberJourney = (p?: string | null) => useResource<RecordData>(`/subscribers/${pseudoPath(p)}/journey`, {}, !!p, true);
export const useSubscriberTmsi = (p?: string | null, clearIdentities=false) => useQuery({ queryKey:['polaris','api','subscriber-tmsi',p,clearIdentities?'clear':'redacted'], queryFn:({signal})=>request<RecordData[]>(`/subscribers/${pseudoPath(p)}/tmsi`,{signal,clearIdentityResponse:clearIdentities}), enabled:!!p, retry:false, refetchOnWindowFocus:false });
export const useSessionIdentities = (id?: string | null, enabled = true, dataset?: string | null) => useQuery({ queryKey:['polaris','clear-identities','session',id,dataset ?? null], queryFn:({signal})=>request<SessionIdentities>(`/sessions/${idPath(id)}/identities`,{signal,clearIdentityResponse:true,...detailRequest,params:datasetParams(dataset)}), enabled:!!id&&enabled, retry:false, refetchOnWindowFocus:false });
export const useIdentityLookup = (q: string, enabled=true) => useQuery({ queryKey:['polaris','clear-identities','lookup',q], queryFn:({signal})=>request<RecordData>('/identities/lookup',{method:'POST',body:{value:q.trim(),page:1,page_size:50},signal,clearIdentityResponse:true}), enabled:enabled&&q.trim().length>=4, retry:false, refetchOnWindowFocus:false });
// 2.8.19 (cœur #13 7360123658) — plus de hook de dissection : la route Analyzer est coupée (410).
// 2.8.21 (cœur #13 7381796968) — l'onglet « Décodé » lit la route `decoded` (liste blanche, Analyzer 2.28.0-p0).
export const usePacketDecoded = (captureId?: unknown, packetNumber?: unknown, enabled = true) => {
  const path = decodedPath(captureId, packetNumber);
  return useQuery({ queryKey:['polaris','packet-decoded',path], queryFn:({signal})=>request<RecordData>(path ?? '',{signal,...detailRequest}), enabled:enabled&&!!path, retry:false, refetchOnWindowFocus:false });
};
// Administration (no demo): users, roles and audit come only from the lab server, which enforces permissions.
export const useAdminUsers = () => useResource<RecordData[]>('/users', {}, true, false);
export const useAdminRoles = () => useResource<RecordData[]>('/roles', {}, true, false);
export const useAuditLog = () => useResource<RecordData[]>('/audit', {}, true, false);
// A national reference (up to 50 MiB) is uploaded twice, dry run then import. Four minutes each:
// the lab proxy stops receiving a request at five minutes, so the screen must give up first.
const CELL_REFERENCE_UPLOAD_TIMEOUT_MS = 240_000;
export const useCellReference = () => useResource<CellReferenceList>('/cell-reference', {}, true, false);
// 2.10.101 — onUploadProgress(sent, total): octets du CSV réellement envoyés (XHR).
export function useCellReferenceValidation(onUploadProgress?:(sent:number,total:number)=>void) {
  return useMutation({mutationFn:(csv:Blob)=>request<CellReferenceReport>('/cell-reference',{method:'POST',params:{dry_run:true},rawBody:csv,contentType:'text/csv',timeoutMs:CELL_REFERENCE_UPLOAD_TIMEOUT_MS,...(onUploadProgress?{onUploadProgress}:{})})});
}
// 2.10.100 (cœur OIRAN-POLARIS #14 7535847751) — skipInvalid: explicit partial import
// (POST /cell-reference?skip_invalid=true, Analyzer 2.59.23); without it the import stays all-or-nothing.
export function useCellReferenceImport(onUploadProgress?:(sent:number,total:number)=>void) {
  const client=useQueryClient();
  return useMutation({mutationFn:(input:Blob|{csv:Blob;skipInvalid?:boolean})=>{
    const {csv,skipInvalid}=input instanceof Blob?{csv:input,skipInvalid:false}:input;
    return request<CellReferenceSnapshot>('/cell-reference',{method:'POST',params:skipInvalid?{skip_invalid:true}:{},rawBody:csv,contentType:'text/csv',timeoutMs:CELL_REFERENCE_UPLOAD_TIMEOUT_MS,...(onUploadProgress?{onUploadProgress}:{})});
  },onSuccess:()=>client.invalidateQueries({queryKey:['polaris']})});
}
export function useCellReferenceActivation() {
  const client=useQueryClient();
  return useMutation({mutationFn:(snapshotId:string)=>request<RecordData>(`/cell-reference/${idPath(snapshotId)}/activate`,{method:'POST'}),onSuccess:()=>client.invalidateQueries({queryKey:['polaris']})});
}
// 2.10.17 — le laboratoire sert /polaris-api/v1, l'aperçu ne relaie que /api/v1 et
// répond 406 « Only HTML requests are supported here » sur l'autre chemin. Ce n'est
// pas une panne : on bascule une seule fois vers le relais configuré, et les
// actualisations suivantes l'utilisent. L'authentification et les en-têtes JSON
// restent ceux du client POLARIS.
const CONTROL_API_BASE = '/polaris-api/v1';
let controlBase = CONTROL_API_BASE;
export const controlApiBase = () => controlBase;
export const resetControlApiBase = () => { controlBase = CONTROL_API_BASE; };
const polarisOptions = <T,>(path: string, options: RequestOptions = {}) => queryOptions({
  queryKey: ['polaris-control', path],
  queryFn: async ({ signal }) => {
    try {
      return await requestFrom<T>(controlBase, path, { ...options, signal });
    } catch (error) {
      const relay = relativeBase();
      if (!isHtmlOnlyRejection(error) || controlBase === relay) throw error;
      controlBase = relay;
      return requestFrom<T>(relay, path, { ...options, signal });
    }
  },
  staleTime: 5_000, retry: false, refetchOnWindowFocus: false,
});
export const usePolarisControlHealth = () => useQuery({ ...polarisOptions<Health>('/health', { timeoutMs: 8_000 }), refetchInterval: BACKGROUND_POLL_MS, refetchIntervalInBackground: false });
// Unreachable simulator: back off to 60 s so the topology stops flickering every 5 s.
const simulatorPoll = (q: { state: { status: string } }) => (q.state.status === 'error' ? 60_000 : 15_000);
export const usePolarisLab = () => useQuery({ ...polarisOptions<RecordData>('/lab'), refetchInterval: simulatorPoll });
export const usePolarisNodes = () => useQuery({ ...polarisOptions<RecordData>('/nodes'), refetchInterval: simulatorPoll });
export const usePolarisUes = () => useQuery({ ...polarisOptions<RecordData>('/ues'), refetchInterval: simulatorPoll });
export function useInterfaceMutation() {
  const client = useQueryClient();
  return useMutation({ mutationFn: ({ action, name, body }: { action: 'add' | 'update' | 'delete' | 'rollback'; name?: string; body?: RecordData }) => {
    const suffix = name ? `/${encodeURIComponent(name)}` : '';
    const path = action === 'rollback' ? `/interfaces${suffix}/rollback` : `/interfaces${suffix}`;
    const method = action === 'add' ? 'POST' : action === 'update' ? 'PUT' : action === 'delete' ? 'DELETE' : 'POST';
    return request<RecordData>(path, { method, body });
  }, onSuccess: () => { client.invalidateQueries({ queryKey: ['polaris'] }); } });
}
