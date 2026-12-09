import { normalizeAttributeColumn, type AttributeColumn } from './session-attributes';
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
export function saveColumnVisibility(storage: Pick<Storage, 'setItem'>, choices: ColumnVisibility, attributes: AttributeColumn[] = [], order: string[] = []): void {
  try { storage.setItem(SESSION_COLUMN_PREFERENCE_KEY, JSON.stringify({ ...choices, ...(attributes.length ? { [ATTRIBUTE_COLUMNS_FIELD]: attributes } : {}), ...(order.length ? { [COLUMN_ORDER_FIELD]: order } : {}) })); } catch { /* Storage can be unavailable. */ }
}
/** Configuration des colonnes d'une requête : visibilité, ordre et colonnes d'attribut.
 *  Elle voyage avec le brouillon de la requête ; le navigateur garde la dernière utilisée. */
export type SessionColumnConfig = { visibility: ColumnVisibility; order: string[]; attributes: AttributeColumn[] };
export const EMPTY_COLUMN_CONFIG: SessionColumnConfig = { visibility: {}, order: [], attributes: [] };
export function parseColumnConfig(value: unknown): SessionColumnConfig {
  const node = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const visibility = node['visibility'] && typeof node['visibility'] === 'object' && !Array.isArray(node['visibility']) ? node['visibility'] as Record<string, unknown> : {};
  return { visibility: Object.fromEntries(Object.entries(visibility).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean')), order: keyList(node['order']), attributes: attributeList(node['attributes']) };
}
export function readColumnConfig(storage: Pick<Storage, 'getItem'>): SessionColumnConfig {
  return { visibility: readColumnVisibility(storage), order: keyList(stored(storage)[COLUMN_ORDER_FIELD]), attributes: readAttributeColumns(storage) };
}
export const saveColumnConfig = (storage: Pick<Storage, 'setItem'>, config: SessionColumnConfig): void => saveColumnVisibility(storage, config.visibility, config.attributes, config.order);
/** « Tout masquer » garde les colonnes obligatoires ; « Par défaut » vide les choix sans toucher aux définitions. */
export const hideAllColumns = (keys: readonly string[], mandatory: readonly string[]): ColumnVisibility => Object.fromEntries(keys.filter(key => !mandatory.includes(key)).map(key => [key, false]));
export const showAllColumns = (keys: readonly string[]): ColumnVisibility => Object.fromEntries(keys.map(key => [key, true]));
