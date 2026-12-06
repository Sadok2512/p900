import { redact } from './polaris-api/client';
import { CATALOG_DEFAULT_KEYS } from './polaris-ui/column-catalog';

export const SAVED_QUERIES_KEY = 'polaris-saved-queries';

export type SavedQuery = Record<string, unknown> & {
  n: string;
  c: unknown[][];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isCondition = (value: unknown): value is unknown[] =>
  Array.isArray(value) && value.length >= 2 && isText(value[0]) &&
  value.every(part => part == null || ['string', 'number', 'boolean'].includes(typeof part));
const isColumn = (value: unknown) =>
  isRecord(value) && ['id', 'label', 'interface', 'protocol', 'param_path', 'mode'].every(key => isText(value[key])) &&
  (value['message'] == null || isText(value['message']));

function isSavedQuery(value: unknown): value is SavedQuery {
  return isRecord(value) && isText(value['n']) && !!value['n'].trim()
    && Array.isArray(value['c']) && value['c'].every(isCondition);
}

function normalizeStoredQuery(value: SavedQuery): SavedQuery | undefined {
  // Reject malformed filters instead of silently running a wider query.
  if (!['desc', 'owner', 'g', 'p'].every(key => value[key] == null || isText(value[key]))) return;
  const draft = value['draft'];
  if (draft == null) return value;
  if (!isRecord(draft)) return;
  if (!['tpl', 'scope', 'group', 'rat', 'periodMode', 'period', 'from', 'to'].every(key => draft[key] == null || isText(draft[key]))) return;
  if (draft['join'] != null && draft['join'] !== 'ET' && draft['join'] !== 'OU') return;
  if (draft['periodMode'] != null && draft['periodMode'] !== 'period' && draft['periodMode'] !== 'run') return;
  if (draft['conds'] != null && (!Array.isArray(draft['conds']) || !draft['conds'].every(isCondition))) return;
  for (const key of ['nodes', 'interfaces', 'variableColumns', 'procs', 'results']) {
    const field = draft[key];
    if (field != null && (!Array.isArray(field) || !field.every(isText))) return;
  }
  if (draft['customColumns'] != null &&
      (!Array.isArray(draft['customColumns']) || !draft['customColumns'].every(isColumn))) return;
  return {
    ...value,
    draft: {
      ...draft,
      name: value.n,
      tpl: draft['tpl'] ?? value['g'] ?? 'Parcourir',
      scope: draft['scope'] ?? value['p'] ?? '',
      // The top-level criteria are what the library opens and runs.
      conds: value.c,
      join: draft['join'] ?? 'ET',
      group: draft['group'] ?? 'Aucun',
      rat: draft['rat'] ?? value.c.find(condition => condition[0] === 'RAT')?.[1] ?? '5G SA',
      periodMode: draft['periodMode'] ?? 'period',
      period: draft['period'] ?? '1 h',
      nodes: draft['nodes'] ?? [],
      interfaces: draft['interfaces'] ?? [],
      variableColumns: draft['variableColumns'] ?? [...CATALOG_DEFAULT_KEYS],
      customColumns: draft['customColumns'] ?? [],
      procs: draft['procs'] ?? [],
      results: draft['results'] ?? [],
      timeAnchorMs: typeof draft['timeAnchorMs'] === 'number' && Number.isFinite(draft['timeAnchorMs']) ? draft['timeAnchorMs'] : undefined,
    },
  };
}

/** 2.9.4 — types d'identité d'une condition : leur valeur n'est jamais
 * enregistrée, quelle qu'en soit la forme (un MSISDN court, un TMSI
 * hexadécimal échappent au masque des 14 à 16 chiffres). */
const IDENTITY_CONDITIONS = ['IMSI', 'TMSI', 'S-TMSI', 'M-TMSI', 'IMEI', 'MSISDN'];

/** 2.9.4 — un nom de requête peut porter une identité saisie : numéro de
 * 10 chiffres ou plus, ou suite hexadécimale de 10 caractères ou plus
 * contenant un chiffre. */
export function redactQueryName(name: string): string {
  return redact(name)
    .replace(/\+?\d{10,}/g, 'masqué')
    .replace(/\b(?:0x)?[0-9a-f]{10,}\b/gi, token => (/\d/.test(token) ? 'masqué' : token));
}

function maskIdentityCondition(condition: unknown[]): unknown[] {
  return IDENTITY_CONDITIONS.includes(String(condition[0])) && condition[1]
    ? [condition[0], 'masqué', ...condition.slice(2)] : condition;
}

function maskIdentityConditions(query: SavedQuery): SavedQuery {
  const draft = query['draft'];
  return {
    ...query,
    n: redactQueryName(query.n),
    c: query.c.map(maskIdentityCondition),
    ...(isRecord(draft) ? {draft: {
      ...draft,
      ...(isText(draft['name']) ? {name: redactQueryName(draft['name'])} : {}),
      ...(Array.isArray(draft['conds']) ? {conds: draft['conds'].filter(isCondition).map(maskIdentityCondition)} : {}),
    }} : {}),
  };
}

export function normalizeSavedQueries(value: unknown): SavedQuery[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    try {
      if (!isSavedQuery(item)) return [];
      const query = normalizeStoredQuery(item);
      return query ? [redact(maskIdentityConditions(query))] : [];
    } catch {
      return [];
    }
  });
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
  // 2.9.4 — toute valeur d'identité masquée, et les noms aussi.
  const masked = Array.isArray(saved) ? saved.map(query => (isSavedQuery(query) ? maskIdentityConditions(query) : query)) : saved;
  storage.setItem(SAVED_QUERIES_KEY, JSON.stringify(redact(masked)));
}

/** 2.9.3 (cœur #13 7392830832 §2 (c)) — favoris, suppressions et dernière
 * exécution, par nom de requête. Un nom peut porter une valeur saisie. */
export const SAVED_META_KEY = 'polaris-saved-meta';
export type SavedMeta = Record<string, { fav?: boolean; deleted?: boolean; r?: number | string; last?: string }>;

export function saveSavedMeta(meta: SavedMeta, storage: Pick<Storage, 'setItem'> = localStorage): void {
  // Clés comprises : un nom de requête peut porter une valeur saisie.
  storage.setItem(SAVED_META_KEY, JSON.stringify(Object.fromEntries(Object.entries(meta).map(([name, value]) => [redactQueryName(name), redact(value)]))));
}

/** La liste affichée : supprimées retirées, favori, et compteur « Sessions »
 * de la dernière exécution réelle. */
export function savedListWithMeta<T extends { n: string; fav?: boolean }>(list: T[], meta: SavedMeta): T[] {
  return list.filter(x => !meta[x.n]?.deleted).map(x => {
    const m = meta[x.n];
    return { ...x, fav: m?.fav ?? x.fav, ...(m?.r !== undefined ? { r: m.r } : {}), ...(m?.last !== undefined ? { last: m.last } : {}) };
  });
}
