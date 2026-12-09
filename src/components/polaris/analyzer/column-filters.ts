// Filtres de colonnes du tableau Sessions : modèle typé et règles pures, réutilisables par d'autres tableaux.
// Les filtres s'ajoutent au résultat de la requête sans la modifier : ET entre colonnes, OU entre valeurs d'une colonne.
export type FilterType = 'text' | 'category' | 'number' | 'date' | 'boolean';
export type Scalar = string | number | boolean;
/** Valeur d'une cellule pour le filtrage : null ou liste vide = valeur absente ; une liste = plusieurs valeurs (l'une d'elles suffit). */
export type RawValue = Scalar | null | Scalar[];
export type TextOp = 'eq' | 'ne' | 'contains' | 'not_contains' | 'starts' | 'ends' | 'empty' | 'not_empty';
export type NumberOp = 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'between' | 'empty' | 'not_empty';
export type DateOp = 'eq' | 'ne' | 'before' | 'after' | 'between' | 'empty' | 'not_empty';
export type ColumnFilter =
  | { type: 'text'; op: TextOp; value: string }
  | { type: 'category' | 'boolean'; op: 'in' | 'not_in'; values: (Scalar | null)[] }
  | { type: 'number'; op: NumberOp; value: number; value2?: number; unit?: string }
  | { type: 'date'; op: DateOp; value: number; value2?: number };
export type ColumnFilters = Record<string, ColumnFilter>;

export const TEXT_OPS: readonly TextOp[] = ['eq', 'ne', 'contains', 'not_contains', 'starts', 'ends', 'empty', 'not_empty'];
export const NUMBER_OPS: readonly NumberOp[] = ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'between', 'empty', 'not_empty'];
export const DATE_OPS: readonly DateOp[] = ['before', 'after', 'between', 'eq', 'empty', 'not_empty'];
const OP_LABELS: Record<string, readonly [string, string]> = {
  eq: ['Égal à', 'Equals'], ne: ['Différent de', 'Does not equal'], contains: ['Contient', 'Contains'], not_contains: ['Ne contient pas', 'Does not contain'],
  starts: ['Commence par', 'Starts with'], ends: ['Finit par', 'Ends with'], empty: ['Est vide', 'Is empty'], not_empty: ["N'est pas vide", 'Is not empty'],
  gt: ['Supérieur à', 'Greater than'], gte: ['Supérieur ou égal à', 'Greater than or equal'], lt: ['Inférieur à', 'Less than'], lte: ['Inférieur ou égal à', 'Less than or equal'],
  between: ['Entre', 'Between'], before: ['Avant', 'Before'], after: ['Après', 'After'],
};
export const opLabel = (op: string, english = false) => OP_LABELS[op]?.[english ? 1 : 0] ?? op;
export const opNeedsValue = (op: string) => op !== 'empty' && op !== 'not_empty';

/** Unités de durée : la valeur filtrée est toujours en millisecondes. */
export const DURATION_UNITS = [['ms', 1], ['s', 1_000], ['min', 60_000]] as const;
export const unitFactor = (unit: string | undefined) => DURATION_UNITS.find(item => item[0] === unit)?.[1] ?? 1;

/** Le tiret affiché n'est pas une valeur : il devient « absent ». Zéro et false restent des valeurs. */
export function normalizeRaw(value: unknown): RawValue {
  if (Array.isArray(value)) { const list = value.map(normalizeRaw).filter((item): item is Scalar => item !== null && !Array.isArray(item)); return list.length ? list : null; }
  if (value == null || value === '' || value === '—') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  return JSON.stringify(value);
}
export const isMissing = (raw: RawValue) => raw === null || (Array.isArray(raw) && raw.length === 0);
const items = (raw: RawValue): Scalar[] => raw === null ? [] : Array.isArray(raw) ? raw : [raw];
const numberOf = (value: Scalar): number => typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN;
const fold = (value: Scalar) => String(value).toLowerCase();
const NEGATIVE = new Set(['ne', 'not_contains', 'not_in']);

function matchesOne(filter: ColumnFilter, value: Scalar): boolean {
  if (filter.type === 'text') {
    const text = String(value), needle = filter.value;
    switch (filter.op) {
      case 'eq': case 'ne': return text === needle;
      case 'contains': case 'not_contains': return fold(text).includes(fold(needle));
      case 'starts': return fold(text).startsWith(fold(needle));
      case 'ends': return fold(text).endsWith(fold(needle));
      default: return false;
    }
  }
  if ('values' in filter) return filter.values.some(item => item !== null && (item === value || String(item) === String(value)));
  const number = numberOf(value);
  if (!Number.isFinite(number)) return false;
  switch (filter.op) {
    case 'eq': case 'ne': return number === filter.value;
    case 'gt': case 'after': return number > filter.value;
    case 'gte': return number >= filter.value;
    case 'lt': case 'before': return number < filter.value;
    case 'lte': return number <= filter.value;
    case 'between': return number >= filter.value && number <= (filter.value2 ?? filter.value);
    default: return false;
  }
}
/** Une valeur multiple satisfait un filtre positif si l'une d'elles convient, un filtre d'exclusion si aucune ne convient. */
export function matchesFilter(filter: ColumnFilter, raw: RawValue): boolean {
  const missing = isMissing(raw);
  if (filter.op === 'empty') return missing;
  if (filter.op === 'not_empty') return !missing;
  const any = items(raw).some(value => matchesOne(filter, value));
  if ('values' in filter) {
    const wantsMissing = filter.values.includes(null);
    return filter.op === 'in' ? any || (missing && wantsMissing) : !any && !(missing && wantsMissing);
  }
  // Une valeur absente n'est ni égale ni différente : elle se filtre avec « vide » / « non vide ».
  if (missing) return false;
  return NEGATIVE.has(filter.op) ? !any : any;
}

/** Un filtre incomplet ou incohérent n'est pas appliqué. */
export function validFilter(filter: ColumnFilter): boolean {
  if ('values' in filter) return filter.values.length > 0;
  if (!opNeedsValue(filter.op)) return true;
  if (filter.type === 'text') return filter.value !== '';
  if (!Number.isFinite(filter.value)) return false;
  return filter.op !== 'between' || (Number.isFinite(filter.value2) && (filter.value2 ?? Number.NaN) >= filter.value);
}

/** Lignes qui satisfont tous les filtres. `rawOf` rend undefined tant que la valeur d'une ligne n'est pas connue :
 *  la ligne est alors écartée et comptée dans `pending`, jamais supposée conforme. */
export function filterRows<T>(rows: T[], filters: ColumnFilters, rawOf: (row: T, column: string) => RawValue | undefined): { rows: T[]; pending: number } {
  const active = Object.entries(filters).filter(([, filter]) => validFilter(filter));
  if (!active.length) return { rows, pending: 0 };
  let pending = 0;
  const kept = rows.filter(row => {
    let unknown = false;
    for (const [column, filter] of active) {
      const raw = rawOf(row, column);
      if (raw === undefined) { unknown = true; continue; }
      if (!matchesFilter(filter, raw)) return false;
    }
    if (unknown) pending += 1;
    return !unknown;
  });
  return { rows: kept, pending };
}

export type DistinctValues = { values: { value: Scalar; count: number }[]; missing: number };
/** Valeurs distinctes réellement présentes dans les lignes données, les plus fréquentes d'abord. */
export function distinctValues<T>(rows: T[], rawOf: (row: T) => RawValue | undefined): DistinctValues {
  const counts = new Map<Scalar, number>();
  let missing = 0;
  for (const row of rows) {
    const raw = rawOf(row);
    if (raw === undefined) continue;
    if (isMissing(raw)) { missing += 1; continue; }
    for (const value of new Set(items(raw))) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return { missing, values: [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || String(a.value).localeCompare(String(b.value), undefined, { numeric: true })) };
}

/** Type d'une colonne sans type déclaré, d'après ses valeurs réelles : nombres, booléens, peu de valeurs distinctes, sinon texte. */
export function inferFilterType(samples: (RawValue | undefined)[], categoryLimit = 30): FilterType {
  const values = samples.flatMap(sample => sample === undefined ? [] : items(sample));
  if (!values.length) return 'text';
  if (values.every(value => typeof value === 'number')) return 'number';
  if (values.every(value => typeof value === 'boolean')) return 'boolean';
  return new Set(values).size <= categoryLimit ? 'category' : 'text';
}

/** Filtre posé depuis une cellule : égalité sur la valeur complète, ou exclusion ; une valeur absente donne « vide » / « non vide ». */
export function cellFilter(type: FilterType, raw: RawValue, exclude = false, unit?: string): ColumnFilter {
  const missing = isMissing(raw);
  if (type === 'category' || type === 'boolean') return { type, op: exclude ? 'not_in' : 'in', values: missing ? [null] : items(raw) };
  if (missing) return type === 'text' ? { type, op: exclude ? 'not_empty' : 'empty', value: '' } : { type, op: exclude ? 'not_empty' : 'empty', value: 0 };
  const first = items(raw)[0] as Scalar;
  if (type === 'text') return { type, op: exclude ? 'ne' : 'eq', value: String(first) };
  const value = numberOf(first);
  return type === 'number' ? { type, op: exclude ? 'ne' : 'eq', value, ...(unit ? { unit } : {}) } : { type, op: exclude ? 'ne' : 'eq', value };
}

const SYMBOLS: Record<string, string> = { eq: '=', ne: '≠', gt: '>', gte: '≥', lt: '<', lte: '≤', before: '<', after: '>', in: '=', not_in: '≠' };
/** Résumé court d'un filtre : « RAT = 5G SA », « Durée > 500 ms », « Cause vide ». `format` rend le libellé d'une valeur. */
export function filterSummary(label: string, filter: ColumnFilter, format: (value: Scalar) => string, english = false): string {
  if (!opNeedsValue(filter.op)) return `${label} ${(english ? opLabel(filter.op, true).replace(/^Is /, '') : opLabel(filter.op).replace(/^Est |^N'est /, '').replace(/^pas vide$/, 'non vide'))}`;
  if ('values' in filter) {
    const empty = english ? '(empty)' : '(vide)';
    const names = filter.values.map(value => value === null ? empty : format(value));
    return `${label} ${SYMBOLS[filter.op]} ${names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.join(english ? ' or ' : ' ou ')}`;
  }
  if (filter.type === 'text') return SYMBOLS[filter.op] ? `${label} ${SYMBOLS[filter.op]} ${filter.value}` : `${label} ${opLabel(filter.op, english).toLowerCase()} ${filter.value}`;
  const shown = (value: number) => filter.type === 'number' && filter.unit ? `${value / unitFactor(filter.unit)} ${filter.unit}` : format(value);
  if (filter.op === 'between') return `${label} ${shown(filter.value)} – ${shown(filter.value2 ?? filter.value)}`;
  return `${label} ${SYMBOLS[filter.op] ?? filter.op} ${shown(filter.value)}`;
}

/** Retire les filtres des colonnes qui n'existent plus (colonne personnalisée supprimée). */
export function pruneFilters(filters: ColumnFilters, columns: readonly string[]): ColumnFilters {
  const kept = Object.entries(filters).filter(([column]) => columns.includes(column));
  return kept.length === Object.keys(filters).length ? filters : Object.fromEntries(kept);
}
export const withFilter = (filters: ColumnFilters, column: string, filter: ColumnFilter | null): ColumnFilters => {
  const { [column]: _removed, ...rest } = filters;
  return filter && validFilter(filter) ? { ...rest, [column]: filter } : rest;
};

/** Saisie de date en UTC, à la milliseconde : « 2026-12-09T14:37:29.582 ». */
export function utcInputValue(ms: number): string { return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 23) : ''; }
export function parseUtcInput(value: string): number { return value ? Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`) : Number.NaN; }
