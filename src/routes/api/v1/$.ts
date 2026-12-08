import { createFileRoute } from '@tanstack/react-router'
import { browserCookie, labAuthority, sameOriginWrite, viaHostname, unreachableReason } from '@/lib/polaris-api/upstream'

// Relays same-origin /api/v1/* calls to the POLARIS lab server so the hosted preview can read lab data.
const PASS_REQ = ['accept', 'content-type', 'cookie', 'x-requested-with']
const PASS_RES = ['content-type', 'content-disposition', 'cache-control', 'retry-after', 'x-polaris-session-expired']

// fetch() derives Host from its URL. node:https keeps TLS on the certificate name while
// selecting the lab's multi-user vhost through Host, and still supports streamed responses.
async function fetchWithAuthority(url: string, request: Request, headers: Headers, authority: string, body: ArrayBuffer | null): Promise<Response> {
  const [{ request: nodeRequest }, { Readable }] = await Promise.all([import('node:https'), import('node:stream')])
  return new Promise<Response>((resolve, reject) => {
    const target = new URL(url)
    const outgoing = nodeRequest({
      hostname: target.hostname,
      port: target.port || 443,
      servername: target.hostname,
      path: `${target.pathname}${target.search}`,
      method: request.method,
      headers: { ...Object.fromEntries(headers), host: authority },
    }, (incoming) => {
      const responseHeaders = new Headers()
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (['connection', 'keep-alive', 'transfer-encoding', 'content-length'].includes(name)) continue
        if (Array.isArray(value)) for (const item of value) responseHeaders.append(name, item)
        else if (value !== undefined) responseHeaders.set(name, value)
      }
      resolve(new Response(Readable.toWeb(incoming) as ReadableStream, { status: incoming.statusCode ?? 502, headers: responseHeaders }))
    })
    outgoing.on('error', reject)
    if (!headers.get('accept')?.includes('text/event-stream')) outgoing.setTimeout(10000, () => outgoing.destroy(new Error('UPSTREAM_TIMEOUT')))
    request.signal.addEventListener('abort', () => outgoing.destroy(), { once: true })
    outgoing.end(body ? new Uint8Array(body) : undefined)
  })
}

async function relay({ request, params }: { request: Request; params: { _splat?: string } }) {
  if (!sameOriginWrite(request.method, request.headers, request.url)) return Response.json({ error: { code: 'CROSS_ORIGIN_FORBIDDEN', message: 'Origine refusée' } }, { status: 403, headers: { 'cache-control': 'no-store' } })
  const tlsOrigin = process.env['POLARIS_UPSTREAM_TLS_URL']
  // TODO(cœur): retirer la valeur par défaut quand POLARIS_UPSTREAM_URL est défini dans Lovable ; le relais répondra alors 502 s'il n'est pas configuré.
  const labOrigin = process.env['POLARIS_UPSTREAM_URL'] ?? 'http://151.242.147.49:8091'
  const upstream = viaHostname((tlsOrigin ?? labOrigin).replace(/\/$/, ''))
  const path = (params._splat ?? '').split('/').filter((s) => s && s !== '..').map(encodeURIComponent).join('/')
  const url = `${upstream}/api/v1/${path}${new URL(request.url).search}`
  const headers = new Headers()
  for (const h of PASS_REQ) { const v = request.headers.get(h); if (v) headers.set(h, v) }
  const authority = labAuthority(tlsOrigin, labOrigin, process.env['POLARIS_UPSTREAM_HOST'])
  let stage: 'body' | 'upstream' = 'body'
  try {
    const body = ['GET', 'HEAD'].includes(request.method) ? null : await request.arrayBuffer()
    stage = 'upstream'
    const res = authority ? await fetchWithAuthority(url, request, headers, authority, body) : await fetch(url, {
      method: request.method,
      headers,
      body,
      redirect: 'manual',
      // A live stream stays open by design; only ordinary requests are bounded.
      signal: headers.get('accept')?.includes('text/event-stream') ? null : AbortSignal.timeout(10000),
    })
    const out = new Headers({ 'x-polaris-relay': authority ? 'authority-v1' : 'fetch-v1' })
    for (const h of PASS_RES) { const v = res.headers.get(h); if (v) out.set(h, v) }
    for (const cookie of res.headers.getSetCookie()) out.append('set-cookie', browserCookie(cookie))
    return new Response(res.body, { status: res.status, headers: out })
  } catch (error) {
    // Lab unreachable is an expected state, not an app crash: answer 200 with a marker header so the
    // preview doesn't report it as a failure; the client turns it back into a 502 "non connecté".
    // 2.10.97 — the cause is classified and logged (category and error code only, never a URL or host).
    const { reason, code } = unreachableReason(error, stage)
    console.error(`[polaris-relay] unreachable reason=${reason} code=${code} relay=${authority ? 'authority-v1' : 'fetch-v1'}`)
    return Response.json({ error: { code: 'BACKEND_UNREACHABLE', message: 'POLARIS non connecté' } }, { status: 200, headers: { 'x-polaris-unreachable': '1', 'x-polaris-unreachable-reason': reason, 'x-polaris-relay': authority ? 'authority-v1' : 'fetch-v1', 'cache-control': 'no-store' } })
  }
}

export const Route = createFileRoute('/api/v1/$')({
  server: { handlers: { GET: relay, POST: relay, PUT: relay, PATCH: relay, DELETE: relay } },
})
