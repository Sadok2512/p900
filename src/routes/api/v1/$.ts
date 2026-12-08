import { createFileRoute } from '@tanstack/react-router'
import { browserCookie, sameOriginWrite, upstreamAuthority, viaHostname } from '@/lib/polaris-api/upstream'

// Relays same-origin /api/v1/* calls to the POLARIS lab server so the hosted preview can read lab data.
const PASS_REQ = ['accept', 'content-type', 'cookie', 'x-requested-with']
const PASS_RES = ['content-type', 'content-disposition', 'cache-control', 'retry-after', 'x-polaris-session-expired']

async function relay({ request, params }: { request: Request; params: { _splat?: string } }) {
  if (!sameOriginWrite(request.method, request.headers, request.url)) return Response.json({ error: { code: 'CROSS_ORIGIN_FORBIDDEN', message: 'Origine refusée' } }, { status: 403, headers: { 'cache-control': 'no-store' } })
  const upstream = viaHostname((process.env['POLARIS_UPSTREAM_TLS_URL'] ?? process.env['POLARIS_UPSTREAM_URL'] ?? 'http://151.242.147.49:8091').replace(/\/$/, ''))
  const path = (params._splat ?? '').split('/').filter((s) => s && s !== '..').map(encodeURIComponent).join('/')
  const url = `${upstream}/api/v1/${path}${new URL(request.url).search}`
  const headers = new Headers()
  for (const h of PASS_REQ) { const v = request.headers.get(h); if (v) headers.set(h, v) }
  const authority = upstreamAuthority(process.env['POLARIS_UPSTREAM_HOST'])
  if (authority) headers.set('host', authority)
  try {
    const res = await fetch(url, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method) ? null : await request.arrayBuffer(),
      redirect: 'manual',
      // A live stream stays open by design; only ordinary requests are bounded.
      signal: headers.get('accept')?.includes('text/event-stream') ? null : AbortSignal.timeout(10000),
    })
    const out = new Headers()
    for (const h of PASS_RES) { const v = res.headers.get(h); if (v) out.set(h, v) }
    for (const cookie of res.headers.getSetCookie()) out.append('set-cookie', browserCookie(cookie))
    return new Response(res.body, { status: res.status, headers: out })
  } catch {
    // Lab unreachable is an expected state, not an app crash: answer 200 with a marker header so the
    // preview doesn't report it as a failure; the client turns it back into a 502 "non connecté".
    return Response.json({ error: { code: 'BACKEND_UNREACHABLE', message: 'POLARIS non connecté' } }, { status: 200, headers: { 'x-polaris-unreachable': '1', 'cache-control': 'no-store' } })
  }
}

export const Route = createFileRoute('/api/v1/$')({
  server: { handlers: { GET: relay, POST: relay, PUT: relay, PATCH: relay, DELETE: relay } },
})
