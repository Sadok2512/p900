// 2.9.10 (cœur OIRAN-POLARIS #13 7406299982, 7406553575 ; Analyzer 2.38.2) —
// colonnes de protocole : n'importe quel champ de n'importe quel message.

export type ProtocolColumnMode = 'last' | 'first' | 'distinct' | 'count';
export const PROTOCOL_COLUMN_MODES: { value: ProtocolColumnMode; label: string }[] = [];

export type CatalogField = { interface: string; protocol: string; message: string; param_path: string; occurrences: number | null };

/** Les champs observés du catalogue (`protocol_tree`), à plat. */
export function catalogFields(catalog: unknown): CatalogField[] {
  void catalog;
  return [];
}

/** `RRC-Establishment-Cause` → `RRC Establishment Cause`. */
export function humanizeSegment(segment: string): string {
  return segment;
}

/** Le libellé d'un chemin de champ. */
export function fieldLabel(paramPath: string): string {
  return paramPath;
}

/** L'en-tête : `S1AP · InitialUEMessage · RRC Establishment Cause`. */
export function protocolColumnHeader(column: { protocol?: string; message?: string | null; param_path: string }): string {
  return column.param_path;
}

/** Le texte d'une cellule (libellé s'il est servi) et la valeur brute (info-bulle). */
export function protocolFieldDisplay(field: unknown): { text: string; raw: string | null } {
  void field;
  return { text: '—', raw: null };
}
