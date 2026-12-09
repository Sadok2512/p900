/** Colonnes d'attribut du tableau Sessions : règles pures, sans liste en dur.
 *  Les choix viennent du `protocol_tree` de GET /sessions/catalog, les valeurs de
 *  POST /sessions/attribute-values ; rien n'est déduit ni inventé ici. */
export type AttributeColumn = { interface: string; protocol: string; message: string; param_path: string };
export type AttributeSelection = Partial<AttributeColumn>;
export type AttributeEntry = { values: unknown[]; truncated: boolean; remaining: number | null; occurrences: number | null };
export type AttributeValues = Record<string, AttributeEntry>;
export type AttributeState = { status: 'loading' | 'ready' | 'not-displayable' | 'error'; values: AttributeValues };
export const ATTRIBUTE_SESSION_LIMIT = 200;
export const ATTRIBUTE_NOT_DISPLAYABLE = 'ATTRIBUTE_NOT_DISPLAYABLE';

type Rec = Record<string, unknown>;
const rec = (value: unknown): Rec | null => value && typeof value === 'object' && !Array.isArray(value) ? value as Rec : null;
const list = (value: unknown): Rec[] => Array.isArray(value) ? value.flatMap(item => { const node = rec(item); return node ? [node] : []; }) : [];
const text = (value: unknown): string => typeof value === 'string' ? value : '';
const unique = (values: string[]): string[] => [...new Set(values.filter(Boolean))];

export const attributeColumnKey = (column: AttributeColumn): string => `attr:${column.interface}|${column.protocol}|${column.message}|${column.param_path}`;
export const attributeColumnTitle = (column: AttributeColumn): string => `${column.message} · ${column.param_path}`;
export function isAttributeColumn(value: unknown): value is AttributeColumn {
  const node = rec(value);
  return !!node && (['interface', 'protocol', 'message', 'param_path'] as const).every(key => typeof node[key] === 'string' && node[key] !== '');
}
/** Ajoute une colonne sans doublon ; l'ordre d'ajout est conservé. */
export function withAttributeColumn(columns: AttributeColumn[], column: AttributeColumn): AttributeColumn[] {
  const key = attributeColumnKey(column);
  return columns.some(item => attributeColumnKey(item) === key) ? columns : [...columns, column];
}
export const withoutAttributeColumn = (columns: AttributeColumn[], key: string): AttributeColumn[] => columns.filter(item => attributeColumnKey(item) !== key);

/** Les quatre listes en cascade, lues telles quelles dans `protocol_tree`. */
export function attributeOptions(catalog: unknown, selection: AttributeSelection) {
  const tree = list(rec(catalog)?.['protocol_tree']);
  const protocols = tree.filter(node => text(node['interface']) === selection.interface).flatMap(node => list(node['protocols']));
  const messages = protocols.filter(node => text(node['protocol']) === selection.protocol).flatMap(node => list(node['messages']));
  const params = messages.filter(node => text(node['message']) === selection.message).flatMap(node => list(rec(node['detail'])?.['params']));
  return {
    interfaces: unique(tree.map(node => text(node['interface']))),
    protocols: selection.interface ? unique(protocols.map(node => text(node['protocol']))) : [],
    messages: selection.protocol ? unique(messages.map(node => text(node['message']))) : [],
    attributes: selection.message ? unique(params.map(node => text(node['param_path']))) : [],
  };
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
