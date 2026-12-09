import type { ApiFailure, Envelope, QueryParams } from './types';

export class PolarisApiError extends Error implements ApiFailure {
  public retryAfterSeconds?: number;
  /** 2.10.17 — texte d'erreur brut renvoyé par le serveur, conservé pour reconnaître
   *  une rejection précise sans changer le message affiché à l'utilisateur. */
  public serverError?: string;
  constructor(public code: string, message: string, public status: number, retryAfterSeconds?: number, serverError?: string) {
    super(message);
    this.name = 'PolarisApiError';
    if (retryAfterSeconds !== undefined) this.retryAfterSeconds = retryAfterSeconds;
    if (serverError !== undefined) this.serverError = serverError;
  }
}
/**
 * 2.10.17 — dans l'aperçu, seul /api/v1 est relayé : /polaris-api/v1 est servi comme
 * une page et répond 406 avec cette phrase. Ce n'est pas une panne du laboratoire,
 * qui sert lui les deux chemins.
 */
export const HTML_ONLY_ERROR = 'Only HTML requests are supported here';
export function isHtmlOnlyRejection(error: unknown): boolean {
  return error instanceof PolarisApiError
    && error.status === 406
    && error.serverError === HTML_ONLY_ERROR;
}
export function relativeBase(base = import.meta.env['VITE_POLARIS_API_BASE'] ?? '/api/v1'): string {
  if (!/^\/(?!\/)/.test(base) || /[\\?#]/.test(base) || base.split('/').includes('..')) throw new PolarisApiError('INVALID_BASE', 'Chemin POLARIS invalide', 0);
  return base.replace(/\/$/, '');
}
export function apiPath(path: string, params: QueryParams = {}, base = relativeBase()): string {
  if (!path.startsWith('/') || path.startsWith('//') || /[\\#]/.test(path) || path.split('/').includes('..')) throw new PolarisApiError('INVALID_PATH', 'Chemin POLARIS invalide', 0);
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== '') query.set(key, String(value)); });
  return relativeBase(base) + path + (query.size ? '?' + query.toString() : '');
}
// Remove identity-bearing fields before anything can reach a component or Query cache.
const privateField = /imsi|supi|suci|guti|tmsi|imei|imeisv|pei|msisdn|gpsi|password|token|secret|^(k|opc)$/i;
const privateKey = (key: string) => key==='cleartext' || privateField.test(key) && !/pseudonym/i.test(key);
export function redact<T>(value: T): T {
  if (typeof value === 'string') return value.replace(/\b\d{14,16}\b/g, 'masqué') as T;
  if (Array.isArray(value)) return value.map(redact) as T;
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    const sensitiveDescriptor = ['field', 'name', 'key'].some(k => typeof object[k] === 'string' && privateKey(object[k] as string));
    return Object.fromEntries(Object.entries(object).map(([k, v]) => [k, privateKey(k) || sensitiveDescriptor && ['value', 'raw', 'decoded'].includes(k) ? 'masqué' : redact(v)])) as T;
  }
  return value;
}
/**
 * 2.4.4 — règle Sadok (2026-11-14) : IMSI/SUPI en clair dans l'UI
 * authentifiée. La liste des sessions garde la redaction générale, mais
 * le sous-objet `identities` (servi par oiran-api pour l'opérateur, comme
 * /sessions/:id/identities) passe tel quel.
 */
export function redactKeepingIdentities<T>(value: T): T {
  if (Array.isArray(value)) return value.map(redactKeepingIdentities) as T;
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    if (!('identities' in object)) return redact(value);
    const { identities, ...rest } = object;
    return { ...(redact(rest) as Record<string, unknown>), identities } as T;
  }
  return redact(value);
}
/** Preserve only explicit 2.59 screen annotations after the normal redaction. */
export function redactScreenTree<T>(value: T): T {
  const restore = (source: unknown, clean: unknown): unknown => {
    if(Array.isArray(source)&&Array.isArray(clean))return source.map((item,index)=>restore(item,clean[index]));
    if(!source||typeof source!=='object'||!clean||typeof clean!=='object')return clean;
    const node=source as Record<string,unknown>;
    const result=Object.fromEntries(Object.entries(clean).filter(([key])=>key!=='cleartext')
      .map(([key,item])=>[key,restore(node[key],item)]));
    if(typeof node['value']==='string'&&/^psn-[0-9a-f]{16,64}$/i.test(node['value'])
      &&typeof node['cleartext']==='string'&&/^\+?[0-9a-f]{5,32}$/i.test(node['cleartext'])) {
      result['value']=node['value'];
      result['cleartext']=node['cleartext'];
    }
    return result;
  };
  return restore(value,redact(value)) as T;
}

export type RequestPriority = 'detail' | 'normal' | 'background';
export type RequestOptions = { params?: QueryParams; method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; rawBody?: BodyInit; contentType?: string; signal?: AbortSignal; clearIdentityResponse?: boolean; keepIdentities?: boolean; screenTree?: boolean; timeoutMs?: number; priority?: RequestPriority; retryHeavyWork?: boolean; /** Retry any HTTP 503 after its Retry-After delay (bounded). */ retryUnavailable?: boolean; onHeavyWorkRetry?: (seconds: number | null) => void; onUploadProgress?: (sent: number, total: number) => void };
const MAX_CONCURRENT_REQUESTS = 4;
// Opening one Analyzer session used to start five expensive endpoints at once.
// Keep capacity for health/navigation and protect the single-CPU analyzer.
const MAX_CONCURRENT_DETAIL_REQUESTS = 2;
let activeRequests = 0;
let activeDetailRequests = 0;
let queuedSequence = 0;
const queuedRequests: Array<{ priority: number; sequence: number; detail: boolean; signal?: AbortSignal | undefined; run: () => void; reject: (reason: unknown) => void }> = [];
const priorityValue = (priority: RequestPriority = 'normal') => priority === 'detail' ? 0 : priority === 'normal' ? 1 : 2;
const abortError = () => new DOMException('Navigation annulée', 'AbortError');
function drainRequests() {
  while (activeRequests < MAX_CONCURRENT_REQUESTS && queuedRequests.length) {
    queuedRequests.sort((a, b) => a.priority - b.priority || a.sequence - b.sequence);
    const index = queuedRequests.findIndex(item => !item.detail || activeDetailRequests < MAX_CONCURRENT_DETAIL_REQUESTS);
    if (index < 0) break;
    const [item] = queuedRequests.splice(index, 1);
    if (!item) break;
    if (item.signal?.aborted) { item.reject(abortError()); continue; }
    activeRequests += 1;
    if (item.detail) activeDetailRequests += 1;
    item.run();
  }
}
function scheduled<T>(task: () => Promise<T>, priority: RequestPriority, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const item: (typeof queuedRequests)[number] = {
      priority: priorityValue(priority), sequence: queuedSequence++, detail: priority === 'detail', reject,
      run: () => { signal?.removeEventListener('abort', onAbort); void task().then(resolve, reject).finally(() => { activeRequests -= 1; if (item.detail) activeDetailRequests -= 1; drainRequests(); }); },
    };
    if (signal) item.signal = signal;
    if (signal?.aborted) { reject(abortError()); return; }
    const onAbort = () => {
      const index = queuedRequests.indexOf(item);
      if (index >= 0) { queuedRequests.splice(index, 1); reject(abortError()); }
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    queuedRequests.push(item);
    drainRequests();
  });
}
/** Le lab publie, préchauffe son cache de sessions ou fait sa première publication après démarrage : même état « publication en cours », à rejouer après Retry-After. */
const PUBLICATION_BUSY = ['HEAVY_WORK_IN_PROGRESS', 'SESSION_FILTER_CACHE_WARMING', 'COLD_START_PUBLICATION_IN_PROGRESS'];
export const publicationBusyCode = (code: unknown): boolean => typeof code === 'string' && PUBLICATION_BUSY.includes(code);
function retryAfterSeconds(response: Response): number {
  const raw = response.headers?.get?.('retry-after')?.trim();
  if (!raw) return 60;
  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric >= 0) return Math.min(3_600, Math.ceil(numeric));
  const epoch = Date.parse(raw);
  if (Number.isFinite(epoch)) return Math.min(3_600, Math.max(0, Math.ceil((epoch - Date.now()) / 1_000)));
  return 60;
}
function waitForRetry(seconds: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(abortError());
  if (seconds <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(done, seconds * 1_000);
    function done() { signal?.removeEventListener('abort', aborted); resolve(); }
    function aborted() { clearTimeout(timer); signal?.removeEventListener('abort', aborted); reject(abortError()); }
    signal?.addEventListener('abort', aborted, { once: true });
  });
}
// 2.10.101 (demande Sadok, ANR2 OIRAN-POLARIS #14 7543702237) — `fetch` ne mesure pas
// l'envoi du corps : XHR expose `upload.onprogress` (octets réellement envoyés). La
// réponse est rendue comme un `Response` : le reste du client ne change pas.
function xhrFetch(url: string, method: string, headers: Record<string, string>, body: BodyInit | undefined, signal: AbortSignal, onProgress: (sent: number, total: number) => void): Promise<Response> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(abortError()); return; }
    const xhr = new XMLHttpRequest();
    const onAbort = () => xhr.abort();
    const done = () => signal.removeEventListener('abort', onAbort);
    xhr.open(method, url, true);
    Object.entries(headers).forEach(([name, value]) => xhr.setRequestHeader(name, value));
    xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(event.loaded, event.total); };
    xhr.onload = () => {
      done();
      if (xhr.status < 200 || xhr.status > 599) { reject(new TypeError('Network request failed')); return; }
      const responseHeaders = new Headers();
      xhr.getAllResponseHeaders().trim().split(/[\r\n]+/).forEach(line => {
        const colon = line.indexOf(':');
        if (colon > 0) responseHeaders.append(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
      });
      const empty = xhr.status === 204 || xhr.status === 205 || xhr.status === 304;
      resolve(new Response(empty ? null : xhr.responseText, { status: xhr.status, headers: responseHeaders }));
    };
    xhr.onerror = () => { done(); reject(new TypeError('Network request failed')); };
    xhr.onabort = () => { done(); reject(abortError()); };
    signal.addEventListener('abort', onAbort, { once: true });
    xhr.send((body ?? null) as XMLHttpRequestBodyInit | null);
  });
}
export async function requestFrom<T>(base: string, path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  const url = apiPath(path, options.params, base);
  const timeoutMs = options.timeoutMs ?? 60_000;
  const method = options.method ?? 'GET';
  const hasJsonBody = options.body !== undefined, hasRawBody = options.rawBody !== undefined;
  let response: Response;
  let payload: unknown;
  let announcedRetry = false;
  let unavailableRetries = 0;
  try {
    for (;;) {
      ({ response, payload } = await scheduled(async () => {
        const timeout = new AbortController();
        const timer = setTimeout(() => timeout.abort(), timeoutMs);
        const signal = options.signal ? AbortSignal.any([timeout.signal, options.signal]) : timeout.signal;
        try {
          const headers: Record<string, string> = { Accept: 'application/json', ...(!hasJsonBody && !hasRawBody ? {} : { 'Content-Type': options.contentType ?? (hasJsonBody ? 'application/json' : 'application/octet-stream') }) };
          const result = options.onUploadProgress && hasRawBody && typeof XMLHttpRequest !== 'undefined'
            ? await xhrFetch(url, method, headers, options.rawBody, signal, options.onUploadProgress)
            : await fetch(url, { method, credentials: 'same-origin', signal, headers, ...(!hasJsonBody && !hasRawBody ? {} : { body: hasRawBody ? options.rawBody : JSON.stringify(options.body) }) });
          let body: unknown;
          try { body = await result.json(); } catch { body = null; }
          return { response: result, payload: body };
        } catch (error) {
          if (options.signal?.aborted) throw abortError();
          if (timeout.signal.aborted) throw new PolarisApiError('TIMEOUT', `Délai dépassé (${Math.round(timeoutMs / 1000)} s) pour ${method} ${path}`, 0);
          throw new PolarisApiError('NETWORK_ERROR', `Erreur réseau pour ${method} ${path}`, 0);
        } finally { clearTimeout(timer); }
      }, options.priority ?? 'normal', options.signal));
      const errorBody = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
      const detail = errorBody['error'] && typeof errorBody['error'] === 'object' ? errorBody['error'] as Record<string, unknown> : errorBody;
      const heavyWork = response.status === 503 && publicationBusyCode(detail['code']);
      const unavailable = response.status === 503 && options.retryUnavailable === true && unavailableRetries < 5;
      if (!(heavyWork && options.retryHeavyWork) && !unavailable) break;
      // Une publication en cours n'est attendue sans limite que si l'appelant l'a demandé (retryHeavyWork).
      if (!(heavyWork && options.retryHeavyWork)) unavailableRetries += 1;
      const seconds = retryAfterSeconds(response);
      announcedRetry = true;
      options.onHeavyWorkRetry?.(seconds);
      await waitForRetry(seconds, options.signal);
    }
  } finally {
    if (announcedRetry) options.onHeavyWorkRetry?.(null);
  }
  if (response.headers?.get?.('x-polaris-unreachable') === '1') { const reason = response.headers?.get?.('x-polaris-unreachable-reason'); throw new PolarisApiError('BACKEND_UNREACHABLE', `Relais indisponible pour ${method} ${path} (HTTP 502${reason ? `, cause : ${reason}` : ''})`, 502); }
  if(path!=='/auth/me'&&response.status===401&&response.headers?.get?.('x-polaris-session-expired')==='1'&&typeof window!=='undefined')
    window.dispatchEvent(new Event('polaris-session-expired'));
  if (!response.ok) {
    const error = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
    const detail = error['error'] && typeof error['error'] === 'object' ? error['error'] as Record<string, unknown> : error;
    const serverMessage = typeof detail['message'] === 'string' ? ` · ${redact(detail['message'])}` : '';
    const code = typeof detail['code'] === 'string' ? detail['code'] : 'HTTP_ERROR';
    const retrySeconds = response.status === 503 && publicationBusyCode(code) ? retryAfterSeconds(response) : undefined;
    const message = retrySeconds === undefined ? (response.status === 403 ? 'Action refusée par le serveur (HTTP 403)' : `${method} ${path} · HTTP ${response.status}${serverMessage}`) : `Publication en cours, nouvel essai dans ${retrySeconds} s`;
    throw new PolarisApiError(code, message, response.status, retrySeconds, typeof error['error'] === 'string' ? error['error'] : undefined);
  }
  if (!payload || typeof payload !== 'object' || !('data' in payload)) throw new PolarisApiError('INVALID_RESPONSE', `Réponse invalide pour ${method} ${path} (HTTP ${response.status})`, response.status);
  const envelope = payload as { data: T; meta?: unknown };
  return { data: options.clearIdentityResponse ? envelope.data : options.keepIdentities ? redactKeepingIdentities(envelope.data) : options.screenTree ? redactScreenTree(envelope.data) : redact(envelope.data), meta: envelope.meta && typeof envelope.meta === 'object' ? redact(envelope.meta) as Envelope<T>['meta'] : {} };
}
export async function request<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  return requestFrom<T>(relativeBase(), path, options);
}

/**
 * 2.13.0 — lecture d'un corps texte (Markdown de la documentation) : même file d'attente, mêmes
 * erreurs et même signal d'expiration que `request`, sans exiger l'enveloppe JSON `{data}`.
 */
export async function requestText(path: string, options: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<{ text: string; contentType: string }> {
  const url = apiPath(path), timeoutMs = options.timeoutMs ?? 60_000;
  const { response, text } = await scheduled(async () => {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), timeoutMs);
    const signal = options.signal ? AbortSignal.any([timeout.signal, options.signal]) : timeout.signal;
    try {
      const result = await fetch(url, { method: 'GET', credentials: 'same-origin', signal, headers: { Accept: 'application/json, text/markdown;q=0.9, text/plain;q=0.8' } });
      return { response: result, text: await result.text() };
    } catch (error) {
      if (options.signal?.aborted) throw abortError();
      if (timeout.signal.aborted) throw new PolarisApiError('TIMEOUT', `Délai dépassé (${Math.round(timeoutMs / 1000)} s) pour GET ${path}`, 0);
      throw new PolarisApiError('NETWORK_ERROR', `Erreur réseau pour GET ${path}`, 0);
    } finally { clearTimeout(timer); }
  }, 'normal', options.signal);
  if (response.headers?.get?.('x-polaris-unreachable') === '1') throw new PolarisApiError('BACKEND_UNREACHABLE', `Relais indisponible pour GET ${path} (HTTP 502)`, 502);
  if (response.status === 401 && response.headers?.get?.('x-polaris-session-expired') === '1' && typeof window !== 'undefined') window.dispatchEvent(new Event('polaris-session-expired'));
  if (!response.ok) {
    let detail: Record<string, unknown> = {};
    try { const parsed = JSON.parse(text) as unknown; if (parsed && typeof parsed === 'object') { const object = parsed as Record<string, unknown>; detail = object['error'] && typeof object['error'] === 'object' ? object['error'] as Record<string, unknown> : object; } } catch { /* corps non JSON */ }
    throw new PolarisApiError(typeof detail['code'] === 'string' ? detail['code'] : 'HTTP_ERROR', `GET ${path} · HTTP ${response.status}${typeof detail['message'] === 'string' ? ` · ${redact(detail['message'])}` : ''}`, response.status);
  }
  const contentType = response.headers?.get?.('content-type') ?? '';
  if (/text\/html/i.test(contentType)) throw new PolarisApiError('INVALID_RESPONSE', `Réponse invalide pour GET ${path} (HTTP ${response.status})`, response.status);
  return { text, contentType };
}
