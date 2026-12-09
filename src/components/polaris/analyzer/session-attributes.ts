/** Colonnes d'attribut du tableau Sessions : règles pures, sans liste en dur.
 *  Les choix viennent du `protocol_tree` de GET /sessions/catalog. Les valeurs distinctes et le
 *  nombre d'occurrences viennent de POST /sessions/attribute-values ; la première et la dernière
 *  occurrence de POST /sessions/columns. Rien n'est déduit ni inventé ici. */
export const ATTRIBUTE_OCCURRENCES = ['first', 'last', 'distinct', 'count'] as const;
export const ATTRIBUTE_FORMATS = ['decoded', 'raw', 'both'] as const;
export type AttributeOccurrence = typeof ATTRIBUTE_OCCURRENCES[number];
export type AttributeFormat = typeof ATTRIBUTE_FORMATS[number];
export type AttributeSource = { interface: string; protocol: string; message: string; param_path: string };
export type AttributeColumn = AttributeSource & { id: string; name: string; occurrence: AttributeOccurrence; format: AttributeFormat };
export type AttributeEntry = { values: unknown[]; truncated: boolean; remaining: number | null; occurrences: number | null };
export type AttributeValues = Record<string, AttributeEntry>;
export type AttributeField = { value: unknown; label: unknown };
export type AttributeState = { status: 'loading' | 'ready' | 'not-displayable' | 'unsupported' | 'error'; values: AttributeValues; fields?: Record<string, AttributeField>; retry?: () => void };
export type AttributeCell = { text: string; title: string; reason: 'value' | 'pending' | 'no-value' | 'unsupported' | 'error' };
export const ATTRIBUTE_SESSION_LIMIT = 200;
export const ATTRIBUTE_NOT_DISPLAYABLE = 'ATTRIBUTE_NOT_DISPLAYABLE';

type Rec = Record<string, unknown>;
const rec = (value: unknown): Rec | null => value && typeof value === 'object' && !Array.isArray(value) ? value as Rec : null;
const list = (value: unknown): Rec[] => Array.isArray(value) ? value.flatMap(item => { const node = rec(item); return node ? [node] : []; }) : [];
const text = (value: unknown): string => typeof value === 'string' ? value : '';

/** La source d'extraction, sans le nom affiché : deux colonnes du même attribut partagent leurs valeurs. */
export const attributeSourceKey = (column: AttributeSource): string => `${column.interface}|${column.protocol}|${column.message}|${column.param_path}`;
export const attributeColumnKey = (column: Pick<AttributeColumn, 'id'>): string => `attr:${column.id}`;
export const attributeColumnTitle = (column: AttributeColumn): string => column.name;
export const attributeSourceLabel = (column: AttributeSource): string => `${column.interface} · ${column.protocol} · ${column.message}`;
const oneOf = <T extends string>(allowed: readonly T[], value: unknown, fallback: T): T => allowed.find(item => item === value) ?? fallback;
/** Lit une colonne enregistrée. Une ancienne colonne (sans identifiant ni nom) garde sa clé,
 *  son titre « Message · Attribut » et le mode « valeurs distinctes » qu'elle avait. */
export function normalizeAttributeColumn(value: unknown): AttributeColumn | null {
  const node = rec(value);
  if (!node || !(['interface', 'protocol', 'message', 'param_path'] as const).every(key => typeof node[key] === 'string' && node[key] !== '')) return null;
  const source = { interface: text(node['interface']), protocol: text(node['protocol']), message: text(node['message']), param_path: text(node['param_path']) };
  return { ...source, id: text(node['id']) || attributeSourceKey(source), name: text(node['name']).trim() || `${source.message} · ${source.param_path}`,
    occurrence: oneOf(ATTRIBUTE_OCCURRENCES, node['occurrence'], 'distinct'), format: oneOf(ATTRIBUTE_FORMATS, node['format'], 'decoded') };
}
export const isAttributeColumn = (value: unknown): boolean => normalizeAttributeColumn(value) !== null;
/** Ajoute une colonne, ou remplace celle de même identifiant sans changer sa place. */
export function withAttributeColumn(columns: AttributeColumn[], column: AttributeColumn): AttributeColumn[] {
  return columns.some(item => item.id === column.id) ? columns.map(item => item.id === column.id ? column : item) : [...columns, column];
}
export const withoutAttributeColumn = (columns: AttributeColumn[], key: string): AttributeColumn[] => columns.filter(item => attributeColumnKey(item) !== key);
/** Copie indépendante, placée juste après l'original. */
export function duplicateAttributeColumn(columns: AttributeColumn[], key: string, id: string, suffix = 'copie'): AttributeColumn[] {
  const index = columns.findIndex(item => attributeColumnKey(item) === key);
  const original = columns[index];
  return original ? [...columns.slice(0, index + 1), { ...original, id, name: `${original.name} (${suffix})` }, ...columns.slice(index + 1)] : columns;
}
/** Première et dernière occurrence demandent POST /sessions/columns ; sans lui, elles restent désactivées. */
export const occurrenceSupported = (occurrence: AttributeOccurrence, queryApi: boolean): boolean => occurrence === 'distinct' || occurrence === 'count' || queryApi;
/** Le format se choisit seulement quand le lab sert la valeur et son libellé séparément. */
export const formatsFor = (occurrence: AttributeOccurrence): readonly AttributeFormat[] => occurrence === 'first' || occurrence === 'last' ? ATTRIBUTE_FORMATS : [];
/** Un conteneur (un chemin qui en préfixe un autre) n'est pas une valeur extractible. */
export const isAttributeContainer = (path: string, paths: readonly string[]): boolean => paths.some(other => other !== path && other.startsWith(`${path}/`));
/** Place `key` après `after` ; à la fin quand `after` est absent. */
export function placeAfter(order: readonly string[], key: string, after: string | null): string[] {
  const rest = order.filter(item => item !== key);
  const index = after === null ? -1 : rest.indexOf(after);
  return index < 0 ? [...rest, key] : [...rest.slice(0, index + 1), key, ...rest.slice(index + 1)];
}
/** Glisser-déposer : `moved` prend la place de `target`, qui se décale du côté d'où vient `moved`. */
export function moveKey(order: readonly string[], moved: string, target: string): string[] {
  const from = order.indexOf(moved), to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return [...order];
  const rest = order.filter(item => item !== moved);
  return [...rest.slice(0, to), moved, ...rest.slice(to)];
}

const count = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
/** Contrat : `{ "<session_id>": { values, distinct_total, occurrences, truncated } }`.
 *  N vient de `distinct_total` seulement ; `occurrences` compte aussi les doublons. */
export function attributeValuesBySession(data: unknown): AttributeValues {
  const out: AttributeValues = {};
  for (const [id, value] of Object.entries(rec(data) ?? {})) {
    const node = rec(value);
    if (!node) continue;
    const values = Array.isArray(node['values']) ? node['values'] : [];
    const distinct = count(node['distinct_total']);
    out[id] = { values, truncated: node['truncated'] === true, remaining: distinct !== null && distinct > values.length ? distinct - values.length : null, occurrences: count(node['occurrences']) };
  }
  return out;
}
const display = (value: unknown): string => {
  if (value == null || value === '') return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  const node = rec(value);
  const labelled = node ? node['label'] ?? node['value'] : undefined;
  return typeof labelled === 'string' || typeof labelled === 'number' ? String(labelled) : JSON.stringify(value);
};
/** Texte d'une cellule : valeurs séparées par « , », « +N » si tronqué, « — » sans valeur. */
export function attributeCellText(state: AttributeState | undefined, sessionId: string): string {
  if (!state || state.status === 'loading') return 'chargement…';
  if (state.status === 'not-displayable') return 'attribut non affichable';
  if (state.status === 'error') return 'Non disponible';
  const item = state.values[sessionId];
  const shown = item ? item.values.map(display).filter(Boolean) : [];
  if (!item || !shown.length) return '—';
  return `${shown.join(', ')}${item.truncated ? ` +${item.remaining ?? '…'}` : ''}`;
}
/** Infobulle : le texte de la cellule, plus le nombre d'occurrences quand le serveur le donne. */
export function attributeCellTitle(state: AttributeState | undefined, sessionId: string): string {
  const shown = attributeCellText(state, sessionId);
  const occurrences = state?.status === 'ready' ? state.values[sessionId]?.occurrences : null;
  return occurrences == null ? shown : `${shown} · ${occurrences} occurrence${occurrences > 1 ? 's' : ''}`;
}

/** Réponse de POST /sessions/columns : la valeur et le libellé servis pour le champ demandé. */
export function attributeFieldsBySession(data: unknown): Record<string, AttributeField> {
  const out: Record<string, AttributeField> = {};
  for (const row of list(data)) {
    const id = row['session_id'];
    const field = list(row['fields'])[0];
    if ((typeof id === 'string' || typeof id === 'number') && field) out[String(id)] = { value: field['value'], label: field['label'] };
  }
  return out;
}
const scalar = (value: unknown): string => Array.isArray(value) ? value.map(scalar).filter(Boolean).join(', ') : value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
/** Valeur brute, libellé servi par le lab, ou les deux ; aucun libellé n'est calculé ici. */
export function attributeFieldText(field: AttributeField | undefined, format: AttributeFormat): string {
  const raw = scalar(field?.value);
  if (!raw) return '';
  const label = scalar(field?.label);
  if (format === 'raw' || !label || label === raw) return raw;
  return format === 'both' ? `${raw} — ${label}` : label;
}
const REASONS = {
  pending: ['Calcul en cours', 'Calculation pending'],
  unsupported: ['Extraction non prise en charge par le lab pour cet attribut ou ce mode', 'Extraction not supported by the lab for this attribute or mode'],
  error: ['Extraction en erreur : réessayez depuis l’en-tête de la colonne', 'Extraction failed: retry from the column header'],
  'no-value': ['Aucune valeur extraite pour cette session', 'No value extracted for this session'],
} as const;
/** Une cellule : son texte, son infobulle et la raison d'une absence. Un zéro reste un zéro. */
export function attributeCell(column: AttributeColumn, state: AttributeState | undefined, sessionId: string, english = false): AttributeCell {
  const missing = (reason: Exclude<AttributeCell['reason'], 'value'>, shown = '—'): AttributeCell => ({ text: shown, title: REASONS[reason][english ? 1 : 0], reason });
  if (!state || state.status === 'loading') return missing('pending', english ? 'loading…' : 'chargement…');
  if (state.status === 'not-displayable') return missing('unsupported', english ? 'attribute not displayable' : 'attribut non affichable');
  if (state.status === 'unsupported') return missing('unsupported');
  if (state.status === 'error') return missing('error', english ? 'Unavailable' : 'Non disponible');
  if (column.occurrence === 'distinct') {
    const shown = attributeCellText(state, sessionId);
    return shown === '—' ? missing('no-value') : { text: shown, title: attributeCellTitle(state, sessionId), reason: 'value' };
  }
  if (column.occurrence === 'count') {
    const occurrences = state.values[sessionId]?.occurrences;
    return occurrences == null ? missing('no-value') : { text: String(occurrences), title: `${occurrences} occurrence${occurrences > 1 ? 's' : ''}`, reason: 'value' };
  }
  const field = state.fields?.[sessionId];
  const shown = attributeFieldText(field, column.format);
  if (!shown) return missing('no-value');
  const raw = scalar(field?.value);
  return { text: shown, title: raw === shown ? shown : `${shown} · ${english ? 'raw value' : 'valeur brute'} : ${raw}`, reason: 'value' };
}
