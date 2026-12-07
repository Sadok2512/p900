export interface ProxyTarget {
  host: string;
  port: number;
  scope: 'oiran' | 'polaris' | 'ui';
  path: string;
}

export function targetFor(rawUrl?: string): ProxyTarget | null;
export function csrfForToken(token: string): string;
export function basicAuthEnabled(value?: string): boolean;
export function openAccessEnabled(value?: string): boolean;
export function basicAuthorized(headers: Record<string,string>, user?: string, password?: string | null): boolean;
export function operatorOnlyPath(rawUrl?: string): boolean;
export function proxyAccess(rawUrl?: string, method?: string, headers?: Record<string, string>, user?: string, password?: string | null, enabled?: boolean, openAccess?: boolean): {authenticated: boolean; status: number};
export function forwardedHeaders(headers: Record<string, string>, target: ProxyTarget, method?: string, options?: {operatorAuthenticated?: boolean; tokenOverride?: string}): Record<string, string>;
export function pipeEventStream(upstreamResponse: NodeJS.ReadableStream, response: NodeJS.WritableStream & { writableEnded?: boolean; destroyed?: boolean }): void;

export function createServer(options?: {multiUser?: boolean; allowInsecureAuth?: boolean; httpsOrigin?: string; sessionPolicy?: {idleSeconds?:number;absoluteSeconds?:number;rememberSeconds?:number;now?:()=>number}; trustedProxyAddress?: string; resolveTarget?: (url?:string)=>ProxyTarget|null}): import("node:http").Server;
export function securityHeaders(headers?: Record<string, string>): Record<string, string>;
