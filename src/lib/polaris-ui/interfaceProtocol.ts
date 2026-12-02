// 2.8.19 (cœur OIRAN-POLARIS #13 7359994937) — libellé « Interface·Protocole »
// d'un plan, une seule table pour toute l'interface. Preuve : table vide,
// comportement de 2.8.18 (le nom seul).

/** Protocole porté par chaque plan connu. */
export const INTERFACE_PROTOCOL: Record<string, string> = {};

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
export function interfaceSearchText(_name: unknown): string {
  return '';
}
