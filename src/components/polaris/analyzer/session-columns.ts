import { attributeColumnKey, attributeSourceKey, normalizeAttributeColumn, type AttributeColumn } from './session-attributes';
export const SESSION_COLUMN_PREFERENCE_KEY = 'polaris-session-column-visibility';
export const SESSION_COLUMN_GROUPS = [
  { label: 'Cœur', keys: ['core_type', 'amf_id', 'mme_id', 'core_node_name', 'snssai', 'qos', 'apn', 'ebi', 'pdu_session_type', 'registration_type'] },
  { label: 'Radio', keys: ['cell_first', 'cell', 'gnb_id', 'enb_id', 'handover_count', 'tac'] },
  { label: 'Site (référentiel)', keys: ['site_name', 'city', 'plaque', 'dor', 'vendor', 'site_type', 'arcep_category', 'height', 'azimuth'] },
] as const;
export const SESSION_EXTRA_KEYS: readonly string[] = SESSION_COLUMN_GROUPS.flatMap(group => [...group.keys]).filter(key => key !== 'cell');
export type ColumnVisibility = Record<string, boolean>;
export function sessionColumnValue(row: Record<string, unknown>, key: string): string | number {
  const value = row[key];
  if (value == null || value === '') return '—';
  if (typeof value === 'number') return Number.isFinite(value) ? value : '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return String(value);
  if (typeof value === 'object') return JSON.stringify(value);
  return '—';
}
export function columnIsVisible(key: string, defaults: readonly string[], choices: ColumnVisibility): boolean {
  return choices[key] ?? defaults.includes(key);
}
export function readColumnVisibility(storage: Pick<Storage, 'getItem'>): ColumnVisibility {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(SESSION_COLUMN_PREFERENCE_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, value]) => typeof value === 'boolean'));
  } catch { return {}; }
}
/** Attribute columns live in the same stored preference, under a key no column uses. */
export const ATTRIBUTE_COLUMNS_FIELD = '@attributes';
export const COLUMN_ORDER_FIELD = '@order';
export const PINNED_COLUMNS_FIELD = '@pinned';
const stored = (storage: Pick<Storage, 'getItem'>): Record<string, unknown> => {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(SESSION_COLUMN_PREFERENCE_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch { return {}; }
};
const attributeList = (value: unknown): AttributeColumn[] => Array.isArray(value) ? value.flatMap(item => { const column = normalizeAttributeColumn(item); return column ? [column] : []; }) : [];
const keyList = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
export function readAttributeColumns(storage: Pick<Storage, 'getItem'>): AttributeColumn[] {
  return attributeList(stored(storage)[ATTRIBUTE_COLUMNS_FIELD]);
}
export function saveColumnVisibility(storage: Pick<Storage, 'setItem'>, choices: ColumnVisibility, attributes: AttributeColumn[] = [], order: string[] = [], pinned: string[] | null = null): void {
  try { storage.setItem(SESSION_COLUMN_PREFERENCE_KEY, JSON.stringify({ ...choices, ...(attributes.length ? { [ATTRIBUTE_COLUMNS_FIELD]: attributes } : {}), ...(order.length ? { [COLUMN_ORDER_FIELD]: order } : {}), ...(pinned ? { [PINNED_COLUMNS_FIELD]: pinned } : {}) })); } catch { /* Storage can be unavailable. */ }
}
/** Configuration des colonnes d'une requête : visibilité, ordre, colonnes figées et colonnes d'attribut.
 *  Elle voyage avec le brouillon de la requête ; le navigateur garde la dernière utilisée.
 *  `pinned` à null : aucun choix, les colonnes figées par défaut s'appliquent. */
export type SessionColumnConfig = { visibility: ColumnVisibility; order: string[]; attributes: AttributeColumn[]; pinned: string[] | null };
export const EMPTY_COLUMN_CONFIG: SessionColumnConfig = { visibility: {}, order: [], attributes: [], pinned: null };
export const DEFAULT_PINNED_COLUMNS: readonly string[] = ['start', 'sub'];
export const pinnedColumns = (config: Pick<SessionColumnConfig, 'pinned'>): readonly string[] => config.pinned ?? DEFAULT_PINNED_COLUMNS;
/** Fige ou libère une colonne ; le premier choix part des colonnes figées par défaut. */
export function togglePinned(config: Pick<SessionColumnConfig, 'pinned'>, key: string): string[] {
  const current = pinnedColumns(config);
  return current.includes(key) ? current.filter(item => item !== key) : [...current, key];
}
export function parseColumnConfig(value: unknown): SessionColumnConfig {
  const node = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const visibility = node['visibility'] && typeof node['visibility'] === 'object' && !Array.isArray(node['visibility']) ? node['visibility'] as Record<string, unknown> : {};
  return { visibility: Object.fromEntries(Object.entries(visibility).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean')), order: keyList(node['order']), attributes: attributeList(node['attributes']), pinned: Array.isArray(node['pinned']) ? keyList(node['pinned']) : null };
}
export function readColumnConfig(storage: Pick<Storage, 'getItem'>): SessionColumnConfig {
  return { visibility: readColumnVisibility(storage), order: keyList(stored(storage)[COLUMN_ORDER_FIELD]), attributes: readAttributeColumns(storage), pinned: Array.isArray(stored(storage)[PINNED_COLUMNS_FIELD]) ? keyList(stored(storage)[PINNED_COLUMNS_FIELD]) : null };
}
export const saveColumnConfig = (storage: Pick<Storage, 'setItem'>, config: SessionColumnConfig): void => saveColumnVisibility(storage, config.visibility, config.attributes, config.order, config.pinned);
/** « Tout masquer » garde les colonnes obligatoires ; « Par défaut » vide les choix sans toucher aux définitions. */
export const hideAllColumns = (keys: readonly string[], mandatory: readonly string[]): ColumnVisibility => Object.fromEntries(keys.filter(key => !mandatory.includes(key)).map(key => [key, false]));
export const showAllColumns = (keys: readonly string[]): ColumnVisibility => Object.fromEntries(keys.map(key => [key, true]));

/** Anciennes préférences du panneau « Gérer les colonnes » : ordre, colonnes figées et colonnes masquées. */
export const LEGACY_COLUMN_LAYOUT_KEY = 'polaris-session-column-layout';
export const LEGACY_HIDDEN_COLUMNS_KEY = 'polaris-grid-hidden-cols';
const legacyKey = (key: string): string => key.startsWith('protocol:') ? `attr:${key.slice('protocol:'.length)}` : key;
/** Reprend une seule fois les choix de l'ancien panneau dans la préférence actuelle, puis efface les anciennes clés.
 *  Un choix déjà fait dans le nouveau menu l'emporte ; rien n'est effacé si l'écriture échoue. */
export function migrateLegacyColumnStorage(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): boolean {
  let layoutRaw: string | null, hiddenRaw: string | null;
  try { layoutRaw = storage.getItem(LEGACY_COLUMN_LAYOUT_KEY); hiddenRaw = storage.getItem(LEGACY_HIDDEN_COLUMNS_KEY); } catch { return false; }
  if (layoutRaw == null && hiddenRaw == null) return false;
  const parse = (raw: string | null): unknown => { try { return raw == null ? null : JSON.parse(raw); } catch { return null; } };
  const layoutValue = parse(layoutRaw);
  const layout = layoutValue && typeof layoutValue === 'object' && !Array.isArray(layoutValue) ? layoutValue as Record<string, unknown> : {};
  const current = readColumnConfig(storage);
  const hidden = [...keyList(layout['hidden']), ...keyList(parse(hiddenRaw))].map(legacyKey);
  const next: SessionColumnConfig = {
    ...current,
    visibility: { ...Object.fromEntries(hidden.map(key => [key, false])), ...current.visibility },
    order: current.order.length ? current.order : keyList(layout['order']).map(legacyKey),
    pinned: current.pinned ?? (Array.isArray(layout['pinned']) ? keyList(layout['pinned']).map(legacyKey) : null),
  };
  try {
    storage.setItem(SESSION_COLUMN_PREFERENCE_KEY, JSON.stringify({ ...next.visibility, ...(next.attributes.length ? { [ATTRIBUTE_COLUMNS_FIELD]: next.attributes } : {}), ...(next.order.length ? { [COLUMN_ORDER_FIELD]: next.order } : {}), ...(next.pinned ? { [PINNED_COLUMNS_FIELD]: next.pinned } : {}) }));
    storage.removeItem(LEGACY_COLUMN_LAYOUT_KEY);
    storage.removeItem(LEGACY_HIDDEN_COLUMNS_KEY);
  } catch { return false; }
  return true;
}
/** Les anciennes « colonnes de protocole » d'une requête deviennent des colonnes d'attribut : même source,
 *  même occurrence, même place. Une colonne d'attribut identique déjà présente n'est pas doublée. */
export function adoptProtocolColumns(config: SessionColumnConfig, protocolColumns: readonly unknown[]): SessionColumnConfig {
  const attributes = [...config.attributes];
  const renamed = new Map<string, string>();
  for (const item of protocolColumns) {
    const node = item && typeof item === 'object' && !Array.isArray(item) ? item as Record<string, unknown> : {};
    const column = normalizeAttributeColumn({ ...node, name: node['label'], occurrence: node['mode'] ?? 'last' });
    if (!column) continue;
    const same = attributes.find(other => attributeSourceKey(other) === attributeSourceKey(column) && other.occurrence === column.occurrence);
    if (!same) attributes.push(column);
    if (typeof node['id'] === 'string') renamed.set(`protocol:${node['id']}`, attributeColumnKey(same ?? column));
  }
  const key = (value: string): string => renamed.get(value) ?? value;
  return { ...config, attributes, order: [...new Set(config.order.map(key))], pinned: config.pinned ? [...new Set(config.pinned.map(key))] : null,
    visibility: Object.fromEntries(Object.entries(config.visibility).map(([name, shown]) => [key(name), shown])) };
}
