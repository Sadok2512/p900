/** Colonnes d'attribut du tableau Sessions : règles pures, sans liste en dur.
 *  Les choix viennent du `protocol_tree` de GET /sessions/catalog, les valeurs de
 *  POST /sessions/attribute-values ; rien n'est déduit ni inventé ici. */
export type AttributeColumn = { interface: string; protocol: string; message: string; param_path: string };
export type AttributeSelection = Partial<AttributeColumn>;
export type AttributeEntry = { values: unknown[]; truncated: boolean; remaining: number | null };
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

const count = (node: Rec, keys: string[]): number | null => {
  for (const key of keys) { const value = node[key]; if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value; }
  return null;
};
function entry(value: unknown, truncatedByDefault: boolean): AttributeEntry | null {
  if (Array.isArray(value)) return { values: value, truncated: truncatedByDefault, remaining: null };
  const node = rec(value);
  if (!node) return null;
  const values = Array.isArray(node['values']) ? node['values'] : [];
  const truncated = typeof node['truncated'] === 'boolean' ? node['truncated'] : truncatedByDefault;
  const total = count(node, ['total', 'count', 'value_count', 'distinct_count']);
  const remaining = count(node, ['remaining', 'more', 'omitted']) ?? (total !== null && total > values.length ? total - values.length : null);
  return { values, truncated, remaining };
}
/** Indexe la réponse par session. Accepte une liste d'objets portant `session_id`
 *  ou un objet indexé par identifiant, éventuellement sous `sessions`/`values`/`results`. */
export function attributeValuesBySession(data: unknown): AttributeValues {
  const root = rec(data);
  const truncated = root?.['truncated'] === true;
  const source = Array.isArray(data) ? data : root ? root['sessions'] ?? root['results'] ?? root['items'] ?? root['values'] ?? root : null;
  const out: AttributeValues = {};
  if (Array.isArray(source)) {
    for (const item of list(source)) {
      const id = item['session_id'] ?? item['id'];
      const parsed = entry(item, truncated);
      if ((typeof id === 'string' || typeof id === 'number') && parsed) out[String(id)] = parsed;
    }
  } else {
    for (const [id, value] of Object.entries(rec(source) ?? {})) {
      if (source === root && id === 'truncated') continue;
      const parsed = entry(value, truncated);
      if (parsed) out[id] = parsed;
    }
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
