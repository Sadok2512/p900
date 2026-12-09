import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Envelope, Event, QueryParams, RecordData } from './types';
import { request, requestFrom, relativeBase, redact } from './client';
afterEach(() => vi.unstubAllGlobals());
describe('POLARIS client', () => {
  const subscriber=()=>['001','01','012','345','6789'].join('');
  it('unwraps data and meta using relative API paths and proxy credentials', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { pending_segments: 7 }, meta: { total: 1 } })));
    vi.stubGlobal('fetch', fetcher);
    expect(await request('/metrics')).toEqual({ data: { pending_segments: 7 }, meta: { total: 1 } });
    expect(fetcher.mock.calls[0]?.[0]).toBe('/api/v1/metrics');
    expect(fetcher.mock.calls[0]?.[1].credentials).toBe('same-origin');
    expect(fetcher.mock.calls[0]?.[1].headers).not.toHaveProperty('Authorization');
  });
  it('maps HTTP 403 to a neutral inline-ready server error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'FORBIDDEN' } }), { status: 403 })));
    await expect(request('/probes')).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403, message: 'Action refusée par le serveur (HTTP 403)' });
  });
  it('ne relance pas la vérification du compte après sa propre expiration', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'AUTHENTICATION_REQUIRED' } }), { status: 401, headers: { 'x-polaris-session-expired': '1' } })));
    const notified = vi.fn();
    window.addEventListener('polaris-session-expired', notified);
    try {
      await expect(request('/auth/me')).rejects.toMatchObject({ status: 401 });
      expect(notified).not.toHaveBeenCalled();
      await expect(request('/sessions')).rejects.toMatchObject({ status: 401 });
      expect(notified).toHaveBeenCalledTimes(1);
    } finally { window.removeEventListener('polaris-session-expired', notified); }
  });
  it('uses a distinct same-origin base for the Simulator topology', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { items: [] }, meta: {} })));
    vi.stubGlobal('fetch', fetcher);
    await requestFrom('/polaris-api/v1', '/nodes');
    expect(fetcher.mock.calls[0]?.[0]).toBe('/polaris-api/v1/nodes');
    expect(fetcher.mock.calls[0]?.[1].headers).not.toHaveProperty('Authorization');
  });
  it('reports the failed network request instead of an HTTP 0 label', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(request('/health')).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0, message: 'Erreur réseau pour GET /health' });
  });
  it('reports the real preview HTTP status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'Only HTML requests are supported here' }), { status: 406 })));
    await expect(request('/health')).rejects.toMatchObject({ status: 406, message: 'GET /health · HTTP 406' });
  });
  it('retries a publication 503 using Retry-After instead of surfacing an error', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'HEAVY_WORK_IN_PROGRESS', message: 'busy' } }), { status: 503, headers: { 'Retry-After': '0' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ session_id: 'session-after-publication' }], meta: {} })));
    const retryStates: Array<number | null> = [];
    vi.stubGlobal('fetch', fetcher);
    const response = await request<Array<{ session_id: string }>>('/sessions/filter', { method: 'POST', body: { limit: 100 }, retryHeavyWork: true, onHeavyWorkRetry: seconds => retryStates.push(seconds) });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(retryStates).toEqual([0, null]);
    expect(response.data).toEqual([{ session_id: 'session-after-publication' }]);
  });
  it('exposes the publication retry delay when automatic retry is not requested', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'HEAVY_WORK_IN_PROGRESS' } }), { status: 503, headers: { 'Retry-After': '60' } })));
    await expect(request('/sessions/filter', { method: 'POST', body: {} })).rejects.toMatchObject({ code: 'HEAVY_WORK_IN_PROGRESS', status: 503, retryAfterSeconds: 60, message: 'Publication en cours, nouvel essai dans 60 s' });
  });
  it('does not accept preview HTML as an API response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html/>')));
    await expect(request('/health')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
  it('rejects absolute and protocol-relative API bases', () => {
    expect(() => relativeBase(['https:', '', 'example.test', 'api', 'v1'].join('/'))).toThrow();
    expect(() => relativeBase('//example.test/api/v1')).toThrow();
    expect(relativeBase('/api/v1')).toBe('/api/v1');
  });
  it('masks every forbidden identity field, including name/value decoding pairs', () => {
    expect(redact({ imsi: subscriber(), supi: 'private', guti: 'private', tmsi: 'private', imei: 'private', pei:'private', gpsi:'private', K: 'private', OPc: 'private', pseudonym: 'ue-7f3a', decoded: [{ name: 'GUTI', value: 'private' }] })).toEqual({ imsi:'masqué', supi:'masqué', guti:'masqué', tmsi:'masqué', imei:'masqué', pei:'masqué', gpsi:'masqué', K:'masqué', OPc:'masqué', pseudonym:'ue-7f3a', decoded:[{name:'GUTI',value:'masqué'}] });
  });
  it('admits clear identities whenever the caller requests the clear identity route', async () => {
    const clear=subscriber();
    const fetcher=vi.fn().mockImplementation(async()=>new Response(JSON.stringify({data:{imsi:clear},meta:{}})));
    vi.stubGlobal('fetch',fetcher);
    expect((await request<{imsi:string}>('/sessions/test/identities',{clearIdentityResponse:true})).data.imsi).toBe(clear);
    expect((await request<{imsi:string}>('/sessions/test/identities')).data.imsi).toBe('masqué');
  });
  it('keeps opaque temporary-identity pseudonyms while masking clear TMSI fields', () => {
    expect(redact({ tmsi: 'private', tmsi_pseudonym: 'psn-temporary-a' })).toEqual({ tmsi: 'masqué', tmsi_pseudonym: 'psn-temporary-a' });
  });
  it('does not require role metadata on an explicitly clear response', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { imsi: 'test-value' }, meta: {} })));
    vi.stubGlobal('fetch', fetcher);
    expect((await request('/sessions/s/identities', { clearIdentityResponse: true })).data).toEqual({ imsi: 'test-value' });
  });
  it('limits concurrency to four and lets an opened-session detail jump the queue', async () => {
    const resolvers: Array<(value: Response) => void> = [];
    const fetcher = vi.fn((..._args: unknown[]) => new Promise<Response>(resolve => resolvers.push(resolve)));
    vi.stubGlobal('fetch', fetcher);
    const normal = Array.from({ length: 6 }, (_, index) => request(`/background-${index}`, { priority: 'background' }));
    await Promise.resolve();
    expect(fetcher).toHaveBeenCalledTimes(4);
    const detail = request('/sessions/opened', { priority: 'detail' });
    resolvers.shift()?.(new Response(JSON.stringify({ data: {}, meta: {} })));
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(5));
    expect((fetcher.mock.calls[4] as [string] | undefined)?.[0]).toBe('/api/v1/sessions/opened');
    while (resolvers.length) resolvers.shift()?.(new Response(JSON.stringify({ data: {}, meta: {} })));
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(7));
    while (resolvers.length) resolvers.shift()?.(new Response(JSON.stringify({ data: {}, meta: {} })));
    await Promise.all([...normal, detail]);
  });
  it('limits expensive opened-session detail requests to two at once', async () => {
    const resolvers: Array<(value: Response) => void> = [];
    const fetcher = vi.fn((..._args: unknown[]) => new Promise<Response>(resolve => resolvers.push(resolve)));
    vi.stubGlobal('fetch', fetcher);
    const details = Array.from({ length: 5 }, (_, index) => request(`/sessions/opened/detail-${index}`, { priority: 'detail' }));
    await Promise.resolve();
    expect(fetcher).toHaveBeenCalledTimes(2);
    resolvers.shift()?.(new Response(JSON.stringify({ data: {}, meta: {} })));
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
    while (resolvers.length) resolvers.shift()?.(new Response(JSON.stringify({ data: {}, meta: {} })));
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(5));
    while (resolvers.length) resolvers.shift()?.(new Response(JSON.stringify({ data: {}, meta: {} })));
    await Promise.all(details);
  });
  it('keeps navigation cancellation as AbortError', async () => {
    const controller = new AbortController(); controller.abort();
    await expect(request('/sessions/left', { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
  });
});

import { it as itU, expect as expectU, vi as viU } from 'vitest';
itU('reports the relay unreachable marker with its real cause (502)', async () => {
  viU.stubGlobal('fetch', viU.fn(async () => new Response(JSON.stringify({ error: { code: 'BACKEND_UNREACHABLE' } }), { status: 200, headers: { 'x-polaris-unreachable': '1' } })));
  const { request } = await import('./client');
  await expectU(request('/health')).rejects.toMatchObject({ status: 502, message: 'Relais indisponible pour GET /health (HTTP 502)' });
  viU.unstubAllGlobals();
});

describe('redactKeepingIdentities — 2.4.4 (IMSI en clair dans la liste, règle Sadok)', () => {
  it('keeps the identities sub-object and still redacts every other identity field', async () => {
    const { redactKeepingIdentities } = await import('./client');
    const rows = redactKeepingIdentities([{ session_id: 's1', imsi: '001010000000201', note: 'ue 001010000000201', identities: { imsi: '001010000000201', imsi_cleartext: '001010000000201' } }]);
    expect(rows[0]!.identities).toEqual({ imsi: '001010000000201', imsi_cleartext: '001010000000201' });
    expect(rows[0]!.imsi).toBe('masqué');
    expect(rows[0]!.note).toBe('ue masqué');
  });
});

describe('fetchAllFilteredSessions — 2.5.1 (pagination, ANR1 #10 c330d205 en page 2/2)', () => {
  it('follows next_cursor until the last page and keeps every row', async () => {
    const { fetchAllFilteredSessions } = await import('./hooks');
    const pages: Record<string, { data: { session_id: string }[]; meta: Record<string, unknown> }> = {
      first: { data: [{ session_id: 'a' }, { session_id: 'b' }], meta: { next_cursor: 'c1' } },
      c1: { data: [{ session_id: '5g-session-c330d205adafa233' }], meta: { next_cursor: null } },
    };
    const bodies: Record<string, unknown>[] = [];
    const result = await fetchAllFilteredSessions({ interface: 'N4' }, async (body) => {
      bodies.push(body);
      return pages[(body['cursor'] as string) ?? 'first'] as never;
    });
    expect(result.data.map((r) => r.session_id)).toEqual(['a', 'b', '5g-session-c330d205adafa233']);
    expect(bodies).toEqual([{ interface: 'N4', limit: 100 }, { interface: 'N4', limit: 100, cursor: 'c1' }]);
  });
});

describe('fetchAllCallflowPages — 2.8.3 (pagination canonique du callflow)', () => {
  it('suit 3 lots 100/100/58 sans réordonner et conserve les 58 événements vTAP du dernier lot', async () => {
    const { fetchAllCallflowPages } = await import('./hooks');
    const makeEvents = (start: number, count: number, probeType?: string) => Array.from({ length: count }, (_, offset) => ({
      event_id: `evt-${start + offset}`,
      capture_id: `cap-${Math.floor((start + offset) / 100)}`,
      seq: start + offset,
      interface: 'SBI',
      message_name: 'SBI HTTP/2',
      ...(probeType ? { probe_type: probeType } : {}),
    }));
    const pages: Record<string, Envelope<RecordData>> = {
      first: { data: { nodes: ['UE', 'AMF'], summary: 'callflow canonical', events: makeEvents(0, 100), pagination: { next_cursor: 'c1', returned_events: 100, total_events: 258 } }, meta: {} },
      c1: { data: { events: makeEvents(100, 100), pagination: { next_cursor: 'c2', returned_events: 100, total_events: 258 } }, meta: {} },
      c2: { data: { events: makeEvents(200, 58, 'vtap'), pagination: { next_cursor: null, returned_events: 58, total_events: 258 } }, meta: {} },
    };
    const params: QueryParams[] = [];
    const result = await fetchAllCallflowPages('trial7', async (query) => {
      params.push(query);
      return pages[String(query['cursor'] ?? 'first')]!;
    });
    const body = result.data as RecordData;
    const events = body['events'] as Event[];
    expect(params).toEqual([{ limit: 100 }, { limit: 100, cursor: 'c1' }, { limit: 100, cursor: 'c2' }]);
    expect(events.map((event) => event.seq)).toEqual(Array.from({ length: 258 }, (_, index) => index));
    expect(events.filter((event) => event['probe_type'] === 'vtap')).toHaveLength(58);
    expect(body).toEqual(expect.objectContaining({ nodes: ['UE', 'AMF'], summary: 'callflow canonical' }));
    expect(body['pagination']).toEqual(expect.objectContaining({ next_cursor: null, loaded_events: 258, total_events: 258 }));
  });
});

describe('call flow de trace Live — 2.8.11', () => {
  it('suit la pagination canonique sans passer par une session publiée', async () => {
    const { fetchAllCallflowPages } = await import('./hooks');
    const requested: QueryParams[] = [];
    const result = await fetchAllCallflowPages('unused', async (query) => {
      requested.push(query);
      const cursor = query['cursor'];
      return {
        data: cursor
          ? { provisional:true, source:'live-trace', complete:false, dropped_events:3, events:[{event_id:'b',interface:'N3-IMS',message_name:'SIP INVITE'}], pagination:{next_cursor:null,total_events:2} }
          : { provisional:true, source:'live-trace', complete:false, dropped_events:3, events:[{event_id:'a',interface:'IMS',message_name:'SIP INVITE'}], pagination:{next_cursor:'a',total_events:2} },
        meta: {},
      } as never;
    });
    expect(requested).toEqual([{limit:100},{limit:100,cursor:'a'}]);
    expect((result.data as RecordData)['events']).toEqual([
      expect.objectContaining({event_id:'a',interface:'IMS'}),
      expect.objectContaining({event_id:'b',interface:'N3-IMS'}),
    ]);
    expect(result.data).toEqual(expect.objectContaining({provisional:true,complete:false,dropped_events:3}));
  });
});

describe('2.6.4 rafraîchissement de fond', () => {
  it('aucune requête de fond plus fréquente que 15 s, ni onglet masqué', async () => {
    const { BACKGROUND_POLL_MS } = await import('./hooks');
    expect(BACKGROUND_POLL_MS).toBeGreaterThanOrEqual(15_000);
    const fs = await import('node:fs');
    const source = fs.readFileSync(`${process.cwd()}/src/lib/polaris-api/hooks.tsx`, 'utf8');
    expect(source).not.toMatch(/refetchInterval: [1-9]_000\b/);
    expect(source).not.toMatch(/refetchIntervalInBackground: true/);
  });
  it('stops retrying a busy lab after five attempts when only retryUnavailable is set', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'HEAVY_WORK_IN_PROGRESS', message: 'busy' } }), { status: 503, headers: { 'Content-Type': 'application/json', 'Retry-After': '0' } }));
    vi.stubGlobal('fetch', fetcher);
    await expect(request('/sessions/attribute-values', { method: 'POST', body: {}, retryUnavailable: true })).rejects.toMatchObject({ code: 'HEAVY_WORK_IN_PROGRESS', status: 503 });
    expect(fetcher).toHaveBeenCalledTimes(6);
  });
  it('waits for the session cache prewarm like a publication instead of failing the query', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'SESSION_FILTER_CACHE_WARMING', message: 'no READY generation yet' } }), { status: 503, headers: { 'Content-Type': 'application/json', 'Retry-After': '0' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [], meta: {} }), { headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetcher);
    await expect(request('/sessions/filter', { method: 'POST', body: { limit: 100 }, retryHeavyWork: true })).resolves.toMatchObject({ data: [] });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('traite la première publication après démarrage comme une publication en cours', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'COLD_START_PUBLICATION_IN_PROGRESS', message: 'first publication after start in progress; retry shortly' } }), { status: 503, headers: { 'Content-Type': 'application/json', 'Retry-After': '0' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [], meta: {} }), { headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetcher);
    await expect(request('/sessions/filter', { method: 'POST', body: { limit: 100 }, retryHeavyWork: true })).resolves.toMatchObject({ data: [] });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
