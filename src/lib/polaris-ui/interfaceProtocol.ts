// 2.8.19 (cœur OIRAN-POLARIS #13 7359994937) — libellé « Interface·Protocole »
// d'un plan, une seule table pour toute l'interface (badges, puces, Ladder,
// trace live, filtres).

/** Protocole porté par chaque plan connu. */
export const INTERFACE_PROTOCOL: Record<string, string> = {
  // 5G
  N1: 'NAS-5GS', N2: 'NGAP', N3: 'GTP-U', N4: 'PFCP', N6: 'IP', SBI: 'HTTP/2',
  // 4G
  'S1-MME': 'S1AP', 'S1-U': 'GTP-U', S6a: 'Diameter', S11: 'GTPv2-C', 'S5-C': 'GTPv2-C', 'S5-U': 'GTP-U',
  Sxa: 'PFCP', Sxb: 'PFCP', Sxab: 'PFCP', 'Sxa/Sxb': 'PFCP', SGi: 'IP', Gx: 'Diameter',
  // IMS
  IMS: 'SIP',
};

const BY_LOWER = new Map(Object.entries(INTERFACE_PROTOCOL).map(([name, protocol]) => [name.toLowerCase(), protocol]));

/** `N2` → `N2·NGAP`. Un plan inconnu rend son nom seul ; un libellé qui
 * porte déjà « · » est rendu tel quel. */
export function interfaceProtocolLabel(name: unknown): string {
  const raw = String(name ?? '').trim();
  if (!raw || raw.includes('·')) return raw;
  const protocol = BY_LOWER.get(raw.toLowerCase());
  return protocol ? `${raw}·${protocol}` : raw;
}

/** Texte cherchable d'un plan par les filtres : `N2`, `NGAP` ou `N2·NGAP`. */
export function interfaceSearchText(name: unknown): string {
  const raw = String(name ?? '').trim();
  const label = interfaceProtocolLabel(raw);
  const protocol = label.includes('·') ? label.slice(label.indexOf('·') + 1) : '';
  return [raw, protocol, label].filter(Boolean).join(' ');
}
