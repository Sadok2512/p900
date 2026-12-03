import http from 'node:http';
import net from 'node:net';
import type { AddressInfo } from 'node:net';
import { PassThrough } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { basicAuthEnabled, basicAuthorized, createServer, csrfForToken, forwardedHeaders, openAccessEnabled, pipeEventStream, proxyAccess, securityHeaders, targetFor } from '../../ops/p900-proxy.mjs';

describe('p900 proxy request target validation', () => {
  it('adds browser hardening headers without overriding upstream headers', () => {
    expect(securityHeaders({ 'cache-control': 'public' })).toMatchObject({
      'cache-control': 'public',
      'content-security-policy': "base-uri 'self'; frame-ancestors 'none'; object-src 'none'",
      'permissions-policy': 'camera=(), microphone=(), geolocation=()',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
    });
  });
  it('rejects an invalid authority-form target instead of crashing the process', () => {
    expect(targetFor('//')).toBeNull();
  });

  it('keeps the OIRAN and POLARIS same-origin routes distinct', () => {
    expect(targetFor('/api/v1/probes')).toMatchObject({ port: 49152, scope: 'oiran' });
    expect(targetFor('/polaris-api/v1/nodes')).toMatchObject({ port: 49153, scope: 'polaris', path: '/api/v1/nodes' });
  });

  it('never asks a JSON-transforming upstream for compressed bytes', () => {
    const target=targetFor('/api/v1/probes');
    expect(target).not.toBeNull();
    const headers=forwardedHeaders({'accept-encoding':'gzip, br',authorization:'browser-secret',accept:'application/json'},target!);
    expect(headers).not.toHaveProperty('accept-encoding');
    expect(headers).not.toHaveProperty('authorization');
    expect(headers['accept']).toBe('application/json');
  });

  it('replaces browser credentials and derives the OIRAN CSRF proof server-side', () => {
    const target=targetFor('/api/v1/probes');
    const headers=forwardedHeaders({authorization:'browser-secret','x-csrf-token':'browser-proof'},target!,'POST',{operatorAuthenticated:true,tokenOverride:'server-token'});
    expect(headers['authorization']).toBe('Bearer server-token');
    expect(headers['x-csrf-token']).toBe(csrfForToken('server-token'));
    expect(headers['x-csrf-token']).not.toBe('browser-proof');
  });

  it('accepts only the configured Basic account without exposing the password', () => {
    const good=`Basic ${Buffer.from('sadok:test-password').toString('base64')}`;
    const bad=`Basic ${Buffer.from('sadok:wrong').toString('base64')}`;
    expect(basicAuthorized({authorization:good},'sadok','test-password')).toBe(true);
    expect(basicAuthorized({authorization:bad},'sadok','test-password')).toBe(false);
    expect(basicAuthorized({},'sadok','test-password')).toBe(false);
  });

  it('enables open access by default and accepts an explicit closed configuration', () => {
    expect(openAccessEnabled()).toBe(true);
    expect(openAccessEnabled('1')).toBe(true);
    expect(openAccessEnabled('0')).toBe(false);
    expect(openAccessEnabled('false')).toBe(false);
  });

  it('keeps the legacy Basic parser configurable for a closed deployment', () => {
    expect(basicAuthEnabled()).toBe(true);
    expect(basicAuthEnabled('0')).toBe(false);
    expect(basicAuthEnabled('false')).toBe(false);
    expect(basicAuthEnabled('1')).toBe(true);
  });

  it('elevates every HTTP read to operator without browser credentials', () => {
    const access=proxyAccess('/api/v1/sessions','GET',{});
    expect(access).toEqual({authenticated:true,status:200});
    const headers=forwardedHeaders({},targetFor('/api/v1/sessions')!,'GET',{operatorAuthenticated:access.authenticated,tokenOverride:'server-token'});
    expect(headers['authorization']).toBe('Bearer server-token');
  });

  // 2.8.19 (cœur #13 7360442727) — la dissection n'est plus ouverte : 410,
  // dans tous les modes d'accès (le test dissect-closed plus bas).
  it('opens identities, live streams, audit, and writes without Basic', () => {
    expect(proxyAccess('/api/v1/identities','GET',{}).status).toBe(200);
    expect(proxyAccess('/api/v1/identities/lookup','POST',{}).status).toBe(200);
    expect(proxyAccess('/api/v1/sessions/s-1/identities','GET',{}).status).toBe(200);
    expect(proxyAccess('/api/v1/packets/c-1/4/dissect','GET',{}).status).toBe(410);
    expect(proxyAccess('/api/v1/live/traces/t-1/stream','GET',{}).status).toBe(200);
    expect(proxyAccess('/api/v1/audit','GET',{}).status).toBe(200);
    expect(proxyAccess('/api/v1/captures/start','POST',{}).status).toBe(200);
  });

  it('cleanly ends an SSE response when the upstream aborts during a restart', () => {
    const upstream = new PassThrough();
    const downstream = new PassThrough();
    pipeEventStream(upstream, downstream);
    upstream.write(': heartbeat\n\n');
    upstream.emit('aborted');
    expect(downstream.writableEnded).toBe(true);
    expect(downstream.destroyed).toBe(false);
  });

  it('injects operator credentials and CSRF for open-access writes', () => {
    const access=proxyAccess('/api/v1/captures/start','POST',{});
    expect(access).toEqual({authenticated:true,status:200});
    const headers=forwardedHeaders({},targetFor('/api/v1/captures/start')!,'POST',{operatorAuthenticated:access.authenticated,tokenOverride:'server-token'});
    expect(headers['authorization']).toBe('Bearer server-token');
    expect(headers['x-csrf-token']).toBe(csrfForToken('server-token'));
  });

  it('does not depend on a configured Basic password in open access mode', () => {
    expect(proxyAccess('/api/v1/sessions','GET',{},'sadok',null)).toEqual({authenticated:true,status:200});
  });

  it('dissect-closed: every spelling of the dissect route is 410 in every access mode, other packet routes are not', () => {
    const spellings=['/api/v1/packets/c-1/4/dissect','/api/v1/packets/c-1/4/dissect/','/api/v1/packets/c-1/4/dissect?dataset_id=d1',
      '/api/v1/packets/sha256:ab/4/DISSECT','/api/v1/packets/c-1/4/dis%73ect','/api/v1/packets/c-1/./4/../4/dissect'];
    for (const url of spellings) for (const method of ['GET','HEAD','POST']) {
      expect(proxyAccess(url,method,{}).status,`${method} ${url} open`).toBe(410);
      expect(proxyAccess(url,method,{},'sadok',null,false,false).status,`${method} ${url} closed`).toBe(410);
    }
    expect(proxyAccess('/api/v1/packets/c-1','GET',{}).status).toBe(200);
    expect(proxyAccess('/api/v1/packets','GET',{}).status).toBe(200);
    expect(proxyAccess('/api/v1/events/e-1','GET',{}).status).toBe(200);
  });

  it('dissect-closed: the server answers 410 DISSECT_DISABLED_SECURITY itself with zero upstream call', async () => {
    // Doublure : aucun relais ne peut partir, même au rouge (pas de connexion
    // à l'Analyzer du banc). Le client est un socket brut, pas http.
    const upstream = vi.spyOn(http, 'request').mockImplementation((() => new PassThrough()) as never);
    const server = createServer();
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const ask = (path: string) => new Promise<string>(resolve => {
      const socket = net.connect(port, '127.0.0.1', () => socket.write(`GET ${path} HTTP/1.1\r\nHost: p900\r\nConnection: close\r\n\r\n`));
      let raw = ''; socket.setEncoding('utf8');
      socket.on('data', chunk => { raw += chunk; });
      socket.on('end', () => resolve(raw)); socket.on('error', () => resolve(raw));
      socket.setTimeout(1500, () => { socket.destroy(); resolve(raw); });
    });
    try {
      for (const path of ['/api/v1/packets/c-1/4/dissect', '/api/v1/packets/c-1/4/dissect?dataset_id=d1']) {
        const raw = await ask(path);
        expect(raw.split('\r\n')[0], path).toBe('HTTP/1.1 410 Gone');
        expect(raw, path).toContain('"code":"DISSECT_DISABLED_SECURITY"');
      }
      expect(upstream).not.toHaveBeenCalled();
    } finally {
      await new Promise(resolve => server.close(resolve));
      upstream.mockRestore();
    }
  });

  // 2.8.21 (relecture CLAUDE1 OIRAN-POLARIS #13 7382311456) — la route
  // `decoded` est réservée à l'opérateur, comme les routes d'identité : hors
  // accès ouvert, le proxy la refuse lui-même (403) sans authentification.
  it('decoded-operator: the decoded route is operator-only when open access is off, and open in open access', () => {
    const spellings=['/api/v1/packets/c-1/4/decoded','/api/v1/packets/c-1/4/decoded/','/api/v1/packets/c-1/4/decoded?dataset_id=d1',
      '/api/v1/packets/sha256:ab/4/DECODED','/api/v1/packets/c-1/4/deco%64ed','/api/v1/packets/c-1/./4/../4/decoded'];
    for (const url of spellings) {
      expect(proxyAccess(url,'GET',{},'sadok',null,false,false),`closed ${url}`).toEqual({authenticated:false,status:403});
      expect(proxyAccess(url,'GET',{}),`open ${url}`).toEqual({authenticated:true,status:200});
    }
    expect(proxyAccess('/api/v1/packets/c-1/4','GET',{},'sadok',null,false,false).status).toBe(200);
  });

  it('never emits a Basic challenge when open access is explicitly disabled', () => {
    expect(proxyAccess('/api/v1/identities','GET',{},'sadok',null,false,false)).toEqual({authenticated:false,status:403});
  });
});
