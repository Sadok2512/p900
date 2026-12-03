import { redact } from './polaris-api/client';

export const SAVED_QUERIES_KEY = 'polaris-saved-queries';

export type SavedQuery = Record<string, unknown> & {
  n: string;
  c: unknown[][];
};

function isSavedQuery(value: unknown): value is SavedQuery {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const query = value as Record<string, unknown>;
  return typeof query['n'] === 'string'
    && query['n'].trim().length > 0
    && Array.isArray(query['c'])
    && query['c'].every(condition => Array.isArray(condition) && condition.length >= 2);
}

export function normalizeSavedQueries(value: unknown): SavedQuery[] {
  if (!Array.isArray(value)) return [];
  return redact(value.filter(isSavedQuery));
}

export function loadSavedQueries(storage: Pick<Storage, 'getItem'> = localStorage): SavedQuery[] {
  try {
    return normalizeSavedQueries(JSON.parse(storage.getItem(SAVED_QUERIES_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

/** 2.9.3 (CLAUDE1 OIRAN-POLARIS #13 7392876127) — l'écriture des requêtes
 * enregistrées : jamais une identité en clair dans le `localStorage`. */
export function saveSavedQueries(saved: unknown, storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(SAVED_QUERIES_KEY, JSON.stringify(redact(saved)));
}

/** 2.9.3 (cœur #13 7392830832 §2 (c)) — favoris, suppressions et dernière
 * exécution, par nom de requête. Un nom peut porter une valeur saisie. */
export const SAVED_META_KEY = 'polaris-saved-meta';
export type SavedMeta = Record<string, { fav?: boolean; deleted?: boolean; r?: number | string; last?: string }>;

export function saveSavedMeta(meta: SavedMeta, storage: Pick<Storage, 'setItem'> = localStorage): void {
  // Clés comprises : un nom de requête peut porter une valeur saisie.
  storage.setItem(SAVED_META_KEY, JSON.stringify(Object.fromEntries(Object.entries(meta).map(([name, value]) => [redact(name), redact(value)]))));
}

/** La liste affichée : supprimées retirées, favori, et compteur « Sessions »
 * de la dernière exécution réelle. */
export function savedListWithMeta<T extends { n: string; fav?: boolean }>(list: T[], meta: SavedMeta): T[] {
  return list.filter(x => !meta[x.n]?.deleted).map(x => {
    const m = meta[x.n];
    return { ...x, fav: m?.fav ?? x.fav, ...(m?.r !== undefined ? { r: m.r } : {}), ...(m?.last !== undefined ? { last: m.last } : {}) };
  });
}
