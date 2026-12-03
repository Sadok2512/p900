// 2.8.19 (cœur OIRAN-POLARIS #13 7359127817 A) — règles du Ladder de la
// trace live, isolées pour être testées.

type LiveRow = { ifc?: string | null; from?: string | null; to?: string | null };

/** Durée demandée à l'ouverture d'une trace, en secondes : le plafond de
 * l'API (`duration_s` ≤ 3600). 2.8.18 demandait 30 min (cœur #13 C). */
export const LIVE_TRACE_DURATION_S = 60 * 60;

/** Vrai si la ligne porte le marqueur « ·? » de rattachement incertain.
 * Un message live (`corr: 'LIVE'`) n'est pas incertain : 2.8.18 marquait
 * « ·? » toutes les lignes réelles, faute d'`EXACT` côté API. */
export function showsUncertainLink(corr?: string | null): boolean {
  return corr !== 'EXACT' && corr !== 'LIVE' && corr !== 'HISTORIQUE';
}

/** Rattachement d'une ligne reçue par le flux, selon le kind SSE.
 * 2.8.20 (Analyzer 2.28.0 LT-H lot 3) — `history` : message de l'abonné
 * relu dans l'anneau à l'armement, avant la trace. */
export function liveMessageCorrelation(kind: string): string {
  return kind === 'history' ? 'HISTORIQUE' : 'LIVE';
}

/** Marqueur affiché après l'interface d'une ligne du Ladder : « · HIST »
 * pour une ligne d'historique, rien sinon. */
export function historicalMarker(corr?: string | null): string {
  return corr === 'HISTORIQUE' ? ' · HIST' : '';
}

/** Colonnes du Ladder : celles de la technologie, puis, à droite et dans
 * l'ordre d'apparition, toute extrémité de message qui n'y figure pas
 * (NRF, PCF, adresse sans nom…). En 2.8.18, une extrémité inconnue valait
 * `indexOf = -1` : flèche hors du cadre et nom tronqué à gauche. */
export function ladderNodes(base: string[] | undefined, msgs: LiveRow[]): string[] {
  const nodes = [...(base ?? [])];
  for (const m of msgs) {
    for (const endpoint of [m?.from, m?.to]) {
      if (endpoint != null && endpoint !== '' && !nodes.includes(endpoint)) nodes.push(endpoint);
    }
  }
  return nodes;
}

const LTE_INTERFACES = new Set(['S1-MME', 'S1-U', 'S6a', 'S11', 'S5', 'S5-C', 'S5-U', 'S8', 'Sxa', 'Sxb', 'Sxab', 'SGi', 'Gx']);
const FIVE_G_INTERFACES = new Set(['N1', 'N2', 'N3', 'N4', 'N6', 'N9', 'SBI']);

/** Technologie de la trace (colonnes, puces, UE Info) : celle de la
 * majorité des interfaces des messages reçus ; à égalité (aucun message),
 * celle de l'API. L'Analyzer ≤ 2.27.0 annonce LTE pour un `ue_info` émis
 * sur SBI (`interface.starts_with('S')`). */
export function liveTechnology(apiTechnology: string | null | undefined, msgs: LiveRow[]): 'LTE' | '5G' {
  let lte = 0;
  let fiveG = 0;
  for (const m of msgs) {
    const ifc = m?.ifc ?? '';
    if (LTE_INTERFACES.has(ifc)) lte += 1;
    else if (FIVE_G_INTERFACES.has(ifc)) fiveG += 1;
  }
  if (fiveG > lte) return '5G';
  if (lte > fiveG) return 'LTE';
  return apiTechnology === 'LTE' ? 'LTE' : '5G';
}
