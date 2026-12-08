// Keep configured HTTPS origins intact: changing their host invalidates the TLS certificate.
// The legacy HTTP lab uses a DNS alias because the hosting edge rejects bare IPv4 HTTP hosts.
export function viaHostname(base: string): string {
  return base.replace(/^(http:\/\/)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?=[:/]|$)/, '$1$2-$3-$4-$5.sslip.io')
}

// TLS can use a public certificate name while the lab vhost keeps its own authority.
export function upstreamAuthority(configured: string | undefined): string | null {
  const value = configured?.trim()
  if (!value) return null
  try {
    const url = new URL(`https://${value}`)
    return url.host === value && url.pathname === '/' && !url.username && !url.password ? value : null
  } catch { return null }
}

export function labAuthority(tlsOrigin: string | undefined, labOrigin: string, configured?: string): string | null {
  if (configured) return upstreamAuthority(configured)
  if (!tlsOrigin) return null
  try { return upstreamAuthority(new URL(labOrigin).host) } catch { return null }
}

// The hosted preview runs inside an embedded frame, where browsers drop SameSite=Strict/Lax cookies:
// the lab session cookie is re-issued for this origin as SameSite=None; Secure; Partitioned.
export function browserCookie(setCookie: string): string {
  const kept = setCookie.split(';').map((part) => part.trim()).filter((part) => part && !/^(domain|samesite|secure|partitioned)(=|$)/i.test(part))
  return [...kept, 'Secure', 'SameSite=None', 'Partitioned'].join('; ')
}

// Replaces the cross-site protection SameSite=Strict gave: writes are accepted only from this app's own pages.
export function sameOriginWrite(method: string, headers: Headers, requestUrl: string): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) return true
  const site = headers.get('sec-fetch-site')
  if (site) return site === 'same-origin' || site === 'none'
  const origin = headers.get('origin')
  // Closed by default: a write that names neither its fetch site nor its origin is refused.
  if (!origin) return false
  let host: string
  try { host = new URL(origin).host } catch { return false }
  return [headers.get('x-forwarded-host'), headers.get('host'), new URL(requestUrl).host].includes(host)
}

/**
 * 2.10.97 — category of a relay failure, for `x-polaris-unreachable-reason` and the
 * server log. Only a fixed category and the error code leave this function: never a
 * URL, host, address, cookie or header.
 */
export type UnreachableReason = 'tls' | 'timeout' | 'refused' | 'dns' | 'aborted' | 'body' | 'other'
export function unreachableReason(error: unknown, stage: 'body' | 'upstream' = 'upstream'): { reason: UnreachableReason; code: string } {
  if (stage === 'body') return { reason: 'body', code: errorCode(error) }
  const code = errorCode(error)
  const name = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? `${error.message} ${String((error as { cause?: { message?: unknown } }).cause?.message ?? '')}` : ''
  if (name === 'TimeoutError' || code === 'UPSTREAM_TIMEOUT' || code === 'ETIMEDOUT' || code === 'UND_ERR_CONNECT_TIMEOUT' || code === 'UND_ERR_HEADERS_TIMEOUT') return { reason: 'timeout', code }
  if (name === 'AbortError' || code === 'ABORT_ERR') return { reason: 'aborted', code }
  if (code === 'ECONNREFUSED' || code === 'ECONNRESET' || code === 'EHOSTUNREACH' || code === 'ENETUNREACH' || code === 'UND_ERR_SOCKET') return { reason: 'refused', code }
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return { reason: 'dns', code }
  if (/^(ERR_TLS|ERR_SSL|CERT_|UNABLE_TO_|DEPTH_ZERO|SELF_SIGNED|ERR_CERT)/.test(code) || /certificate|tls|ssl/i.test(message)) return { reason: 'tls', code }
  return { reason: 'other', code }
}

function errorCode(error: unknown): string {
  const read = (value: unknown): string => {
    const code = (value as { code?: unknown } | null)?.code
    return typeof code === 'string' && /^[A-Z0-9_]{1,64}$/.test(code) ? code : ''
  }
  return read(error) || read((error as { cause?: unknown } | null)?.cause) || 'none'
}
