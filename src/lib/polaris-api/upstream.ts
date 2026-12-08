// Keep configured HTTPS origins intact: changing their host invalidates the TLS certificate.
// The legacy HTTP lab uses a DNS alias because the hosting edge rejects bare IPv4 HTTP hosts.
export function viaHostname(base: string): string {
  return base.replace(/^(http:\/\/)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?=[:/]|$)/, '$1$2-$3-$4-$5.sslip.io')
}
