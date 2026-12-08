import { describe, it, expect } from 'vitest'
import { browserCookie, labAuthority, sameOriginWrite, unreachableReason, upstreamAuthority, viaHostname } from './upstream'

describe('relay upstream host', () => {
  it('maps a bare lab IP to a hostname the edge accepts', () => {
    expect(viaHostname('http://192.0.2.10:8091')).toBe('http://192-0-2-10.sslip.io:8091')
  })
  it('leaves named hosts unchanged', () => {
    expect(viaHostname('https://lab.example.org')).toBe('https://lab.example.org')
  })
  it('preserves an HTTPS IP origin for certificate validation', () => {
    expect(viaHostname('https://192.0.2.10')).toBe('https://192.0.2.10')
    expect(viaHostname('https://192.0.2.10:8443')).toBe('https://192.0.2.10:8443')
  })
  it('allows a separate lab vhost without accepting a URL or header injection', () => {
    expect(upstreamAuthority('192.0.2.10')).toBe('192.0.2.10')
    expect(upstreamAuthority('lab.example.org:8443')).toBe('lab.example.org:8443')
    expect(upstreamAuthority(undefined)).toBeNull()
    expect(upstreamAuthority('https://lab.example.org')).toBeNull()
    expect(upstreamAuthority('lab.example.org/path')).toBeNull()
    expect(upstreamAuthority('lab.example.org\r\nX-Test: bad')).toBeNull()
  })
  it('inherits the lab authority from its configured origin when TLS uses another name', () => {
    expect(labAuthority('https://tls.example.org', 'https://192.0.2.10/')).toBe('192.0.2.10')
    expect(labAuthority(undefined, 'https://192.0.2.10/')).toBeNull()
    expect(labAuthority('https://tls.example.org', 'invalid')).toBeNull()
    expect(labAuthority('https://tls.example.org', 'https://192.0.2.10/', 'lab.example.org')).toBe('lab.example.org')
  })
})

it('re-issues the lab session cookie so an embedded page keeps it', () => {
  expect(browserCookie('sid=abc; Path=/; HttpOnly; Secure; SameSite=Strict; Domain=lab.example; Max-Age=3600'))
    .toBe('sid=abc; Path=/; HttpOnly; Max-Age=3600; Secure; SameSite=None; Partitioned')
})

it('accepts writes only from the app itself', () => {
  const url = 'https://app.example/api/v1/auth/login'
  expect(sameOriginWrite('GET', new Headers({ 'sec-fetch-site': 'cross-site' }), url)).toBe(true)
  expect(sameOriginWrite('POST', new Headers({ 'sec-fetch-site': 'same-origin' }), url)).toBe(true)
  expect(sameOriginWrite('POST', new Headers({ 'sec-fetch-site': 'cross-site' }), url)).toBe(false)
  expect(sameOriginWrite('POST', new Headers({ 'sec-fetch-site': 'same-site' }), url)).toBe(false)
  expect(sameOriginWrite('DELETE', new Headers({ origin: 'https://other.invalid' }), url)).toBe(false)
  expect(sameOriginWrite('POST', new Headers({ origin: 'https://app.example' }), url)).toBe(true)
})

it('refuses a write that carries neither Sec-Fetch-Site nor Origin', () => {
  const url = 'https://app.example/api/v1/auth/login'
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) expect(sameOriginWrite(method, new Headers(), url)).toBe(false)
  expect(sameOriginWrite('post', new Headers({ host: 'app.example' }), url)).toBe(false)
  for (const method of ['GET', 'HEAD', 'OPTIONS']) expect(sameOriginWrite(method, new Headers(), url)).toBe(true)
})

describe('relay unreachable reason (2.10.97)', () => {
  const withCode = (code: string, message = 'fetch failed') => Object.assign(new TypeError(message), { cause: { code } })
  it('classifies a TLS failure', () => {
    expect(unreachableReason(withCode('UNABLE_TO_VERIFY_LEAF_SIGNATURE'))).toEqual({ reason: 'tls', code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' })
    expect(unreachableReason(withCode('DEPTH_ZERO_SELF_SIGNED_CERT')).reason).toBe('tls')
  })
  it('classifies a timeout', () => {
    expect(unreachableReason(Object.assign(new Error('timed out'), { name: 'TimeoutError' })).reason).toBe('timeout')
    expect(unreachableReason(Object.assign(new Error('UPSTREAM_TIMEOUT'), { code: 'UPSTREAM_TIMEOUT' })).reason).toBe('timeout')
  })
  it('classifies a refused connection', () => {
    expect(unreachableReason(withCode('ECONNREFUSED'))).toEqual({ reason: 'refused', code: 'ECONNREFUSED' })
  })
  it('classifies a DNS failure', () => {
    expect(unreachableReason(withCode('ENOTFOUND')).reason).toBe('dns')
  })
  it('classifies an aborted request', () => {
    expect(unreachableReason(Object.assign(new Error('aborted'), { name: 'AbortError' })).reason).toBe('aborted')
  })
  it('classifies a request body that cannot be read', () => {
    expect(unreachableReason(new Error('read failed'), 'body').reason).toBe('body')
  })
  it('falls back to other, and never returns anything but a category and a code', () => {
    const result = unreachableReason(new Error('https://example.org/secret?token=x'))
    expect(result).toEqual({ reason: 'other', code: 'none' })
    expect(unreachableReason(withCode('not a code with spaces')).code).toBe('none')
  })
})
