// Critères « Procédure · Résultat · Cause » du Query Builder : lecture des listes servies par
// l'Analyzer et forme des conditions du brouillon. Rien n'est inventé : un nombre absent reste null.
export type AvailableProcedure = { name: string; sessions: number | null };
export type AvailableCause = { domain: string; value: string; sessions: number | null };

/** [valeur envoyée, libellé français, libellé anglais] */
export const PROCEDURE_OUTCOMES = [
  ['all', 'Toutes', 'All'],
  ['success', 'Réussie', 'Successful'],
  ['failure', 'En échec', 'Failed'],
] as const;
export const PROCEDURES_MIN_ANALYZER = '2.64.0';
export const OUTCOME_KEYS = ['Procédure', 'Résultat', 'Cause'];

const list = (data: unknown, key: string): unknown[] => Array.isArray(data) ? data
  : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>)[key]) ? (data as Record<string, unknown>)[key] as unknown[] : [];
const count = (item: Record<string, unknown>): number | null => {
  for (const key of ['sessions', 'session_count', 'count']) {
    const value = item[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
};
const text = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value) : '';

export function availableProcedures(data: unknown): AvailableProcedure[] {
  return list(data, 'procedures').flatMap(item => {
    if (typeof item === 'string') return item ? [{ name: item, sessions: null }] : [];
    if (!item || typeof item !== 'object') return [];
    const record = item as Record<string, unknown>;
    const name = text(record['name']);
    return name ? [{ name, sessions: count(record) }] : [];
  });
}

export function availableCauses(data: unknown): AvailableCause[] {
  return list(data, 'causes').flatMap(item => {
    if (typeof item === 'string') return item ? [{ domain: '', value: item, sessions: null }] : [];
    if (!item || typeof item !== 'object') return [];
    const record = item as Record<string, unknown>;
    const value = text(record['value'] ?? record['cause'] ?? record['code']);
    return value ? [{ domain: text(record['domain']), value, sessions: count(record) }] : [];
  });
}

export const isOutcomeCondition = (c: string[]) => c[0] === 'Procédure' || c[0] === 'Cause' || (c[0] === 'Résultat' && /échec|failed|failure/i.test(c[1] ?? ''));
export const procedureCondition = (name: string, outcome: string) => ['Procédure', name, '=', outcome];
export const causeCondition = (cause: Pick<AvailableCause, 'domain' | 'value'>) => cause.domain ? ['Cause', cause.value, '=', cause.domain] : ['Cause', cause.value, '='];
export const FAILURE_CONDITION = ['Résultat', 'Échec', '='];
export const outcomeLabel = (outcome: string | undefined, english = false) => {
  const found = PROCEDURE_OUTCOMES.find(item => item[0] === outcome) ?? PROCEDURE_OUTCOMES[0];
  return found[english ? 2 : 1];
};
/** Refus 400 INVALID_PROCEDURE_OUTCOME : le message du serveur est repris tel quel, les autres critères restent en place. */
export const invalidProcedureOutcome = (error: unknown) => !!error && typeof error === 'object' && (error as { code?: unknown }).code === 'INVALID_PROCEDURE_OUTCOME';
export const invalidProcedureOutcomeMessage = (error: unknown, english = false) => {
  const detail = error && typeof error === 'object' && typeof (error as { message?: unknown }).message === 'string' ? (error as { message: string }).message : '';
  const head = english ? 'The Analyzer rejected a procedure outcome (INVALID_PROCEDURE_OUTCOME)' : "L'Analyzer a refusé l'issue d'une procédure (INVALID_PROCEDURE_OUTCOME)";
  const tail = english ? 'The other criteria are unchanged.' : 'Les autres critères sont conservés.';
  return `${head}${detail && detail !== 'INVALID_PROCEDURE_OUTCOME' ? ` : ${detail}` : ''}. ${tail}`;
};
/** Une route absente (404) : le critère Procédure demande un Analyzer plus récent. */
export const proceduresUnsupported = (error: unknown) => !!error && typeof error === 'object' && (error as { status?: unknown }).status === 404;
