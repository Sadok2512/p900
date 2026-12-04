/** Transport protocol for a known interface. Event-level protocol takes precedence. */
export const INTERFACE_PROTOCOL: Record<string, string> = {
  N1: 'NAS-5GS', N2: 'NGAP', N3: 'GTP-U', N4: 'PFCP', N6: 'IP', N9: 'GTP-U', SBI: 'HTTP/2',
  'S1-MME': 'S1AP', 'S1-U': 'GTP-U', X2: 'X2AP', Xn: 'XnAP',
  S6a: 'Diameter', S5: 'GTPv2-C', S11: 'GTPv2-C', 'S5-C': 'GTPv2-C', 'S5-U': 'GTP-U',
  Sxa: 'PFCP', Sxb: 'PFCP', Sxab: 'PFCP', 'Sxa/Sxb': 'PFCP', SGi: 'IP', Gx: 'Diameter', IMS: 'SIP',
};

const BY_LOWER = new Map(Object.entries(INTERFACE_PROTOCOL).map(([name, protocol]) => [name.toLowerCase(), protocol]));
const PROTOCOL_CASE = new Map(Object.values(INTERFACE_PROTOCOL).map(protocol=>[protocol.toLowerCase(),protocol]));
const PROTOCOL_ALIASES = new Map([['sbi-http2','HTTP/2'],['sbi-http/2','HTTP/2'],['http2','HTTP/2'],['http/2.0','HTTP/2'],['gtpu','GTP-U'],['gtpv2c','GTPv2-C']]);
const present = (value: unknown) => {
  const text = String(value ?? '').trim();
  return text === '—' ? '' : text;
};

export function interfaceName(value: unknown): string {
  return present(value).split(/\s*·\s*|:\s+/, 1)[0] ?? '';
}

export function interfaceProtocolLabel(name: unknown, protocol?: unknown): string {
  const raw = present(name);
  const iface = interfaceName(raw);
  const observed = present(protocol) || raw.slice(iface.length).replace(/^\s*[:·]\s*/, '').trim();
  const canonical = observed.toLowerCase();
  const transport = BY_LOWER.get(iface.toLowerCase());
  if ((transport==='NGAP'||transport==='S1AP') && /^nas(?:\b|[-_])/.test(canonical)) {
    return `${iface}: ${transport} · ${observed}`;
  }
  const resolved = observed && canonical!==iface.toLowerCase()
    ? PROTOCOL_ALIASES.get(canonical) ?? PROTOCOL_CASE.get(canonical) ?? observed
    : transport;
  if (!iface) return resolved ?? '';
  return resolved ? `${iface}: ${resolved}` : iface;
}

export function interfaceSearchText(name: unknown, protocol?: unknown): string {
  const label = interfaceProtocolLabel(name, protocol);
  const [iface, proto] = label.split(': ', 2);
  return proto ? `${label} ${iface}·${proto} ${iface} ${proto}` : label;
}
