// 2.8.19 (cœur OIRAN-POLARIS #13 7359127817 A) — règles du Ladder de la
// trace live, isolées pour être testées. Preuve : comportement de 2.8.18,
// inchangé.

type LiveRow = { ifc?: string | null; from?: string | null; to?: string | null };

/** Durée demandée à l'ouverture d'une trace, en secondes. */
export const LIVE_TRACE_DURATION_S = 30 * 60;

/** Vrai si la ligne porte le marqueur « ·? » de rattachement incertain. */
export function showsUncertainLink(corr?: string | null): boolean {
  return corr !== 'EXACT';
}

/** Colonnes du Ladder pour les messages affichés. */
export function ladderNodes(base: string[] | undefined, _msgs: LiveRow[]): string[] {
  return base ?? [];
}

/** Technologie de la trace (colonnes, puces, UE Info). */
export function liveTechnology(apiTechnology: string | null | undefined, _msgs: LiveRow[]): 'LTE' | '5G' {
  return apiTechnology === 'LTE' ? 'LTE' : '5G';
}
