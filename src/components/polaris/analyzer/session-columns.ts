import { isAttributeColumn, type AttributeColumn } from './session-attributes';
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
export function readAttributeColumns(storage: Pick<Storage, 'getItem'>): AttributeColumn[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(SESSION_COLUMN_PREFERENCE_KEY) ?? '{}');
    const stored = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>)[ATTRIBUTE_COLUMNS_FIELD] : undefined;
    return Array.isArray(stored) ? stored.filter(isAttributeColumn).map(({ interface: iface, protocol, message, param_path }) => ({ interface: iface, protocol, message, param_path })) : [];
  } catch { return []; }
}
export function saveColumnVisibility(storage: Pick<Storage, 'setItem'>, choices: ColumnVisibility, attributes: AttributeColumn[] = []): void {
  try { storage.setItem(SESSION_COLUMN_PREFERENCE_KEY, JSON.stringify(attributes.length ? { ...choices, [ATTRIBUTE_COLUMNS_FIELD]: attributes } : choices)); } catch { /* Storage can be unavailable. */ }
}
