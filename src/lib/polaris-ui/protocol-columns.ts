import { interfaceProtocolLabel } from './interfaceProtocol';
// 2.9.10 (cœur OIRAN-POLARIS #13 7406299982, 7406553575 ; Analyzer 2.38.2) —
// colonnes de protocole : n'importe quel champ de n'importe quel message.

export type ProtocolColumnMode = 'last' | 'first' | 'distinct' | 'count';
/** La valeur par session : dernière par défaut (ordre §2). */
export const PROTOCOL_COLUMN_MODES: { value: ProtocolColumnMode; label: string }[] = [
  { value: 'last', label: 'dernière' },
  { value: 'first', label: 'première' },
  { value: 'distinct', label: 'toutes les valeurs distinctes' },
  { value: 'count', label: "nombre d'occurrences" },
];

export type CatalogField = { interface: string; protocol: string; message: string; param_path: string; occurrences: number | null };

type Rec = Record<string, unknown>;
const recs = (value: unknown): Rec[] => (Array.isArray(value) ? value.filter((item): item is Rec => !!item && typeof item === 'object') : []);

/** Les champs observés du catalogue (`protocol_tree` de l'Analyzer), à plat.
 * Aucune liste écrite à la main : seulement ce que l'Analyzer a observé, et
 * déjà filtré par sa garde anti-clé et identité (2.38.2). */
export function catalogFields(catalog: unknown): CatalogField[] {
  const tree = catalog && typeof catalog === 'object' ? (catalog as Rec)['protocol_tree'] : undefined;
  return recs(tree).flatMap(iface => recs(iface['protocols']).flatMap(protocol => recs(protocol['messages']).flatMap(message => {
    const detail = message['detail'] && typeof message['detail'] === 'object' ? (message['detail'] as Rec) : {};
    return recs(detail['params'])
      .filter(param => typeof param['param_path'] === 'string' && param['param_path'] !== '')
      .map(param => ({
        interface: String(iface['interface'] ?? ''),
        protocol: String(protocol['protocol'] ?? ''),
        message: String(message['message'] ?? ''),
        param_path: String(param['param_path']),
        occurrences: typeof param['occurrences'] === 'number' ? param['occurrences'] : null,
      }));
  })));
}

/** `RRC-Establishment-Cause` et `RRCEstablishmentCause` → `RRC Establishment Cause`. */
export function humanizeSegment(segment: string): string {
  return segment
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

const normalized = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Le libellé d'un chemin : un sous-champ qui répète son IE
 * (`RRC-Establishment-Cause/rrc_establishment_cause`) n'est pas redit. */
export function fieldLabel(paramPath: string): string {
  const segments = paramPath.split('/').filter(Boolean);
  return segments
    .filter((segment, index) => index === 0 || normalized(segment) !== normalized(segments[index - 1]!))
    .map(humanizeSegment)
    .join(' / ');
}

/** 2.9.11 (CLAUDE1 #13 7406772778 §1) — l'échec du catalogue n'est jamais
 * un catalogue vide : le code, et pour une publication en cours, le délai. */
export function catalogErrorText(error: unknown): string {
  const failure = error && typeof error === 'object' ? (error as Rec) : {};
  if (failure['code'] === 'HEAVY_WORK_IN_PROGRESS' || failure['code'] === 'SESSION_FILTER_CACHE_WARMING' || failure['code'] === 'COLD_START_PUBLICATION_IN_PROGRESS') {
    const delay = typeof failure['retryAfterSeconds'] === 'number' ? failure['retryAfterSeconds'] : 60;
    return `Publication en cours : nouvel essai dans ${delay} s.`;
  }
  return `Catalogue indisponible : ${typeof failure['code'] === 'string' && failure['code'] ? failure['code'] : 'erreur'}.`;
}

/** L'en-tête : `S1AP · InitialUEMessage · RRC Establishment Cause`. */
export function protocolColumnHeader(column: { interface?: string; protocol?: string; message?: string | null; param_path: string }): string {
  return [interfaceProtocolLabel(column.interface, column.protocol), column.message, fieldLabel(column.param_path)].filter(Boolean).join(' · ');
}

/** Le texte d'une cellule : le libellé servi par l'Analyzer s'il existe
 * (`3 (mo-Signalling)`), sinon la valeur ; la valeur brute pour l'info-bulle.
 * Aucun libellé n'est calculé dans le navigateur. */
export function protocolFieldDisplay(field: unknown): { text: string; raw: string | null } {
  if (!field || typeof field !== 'object') return { text: '—', raw: null };
  const { value, label } = field as Rec;
  if (Array.isArray(value)) {
    const labels = Array.isArray(label) ? label : [];
    const raw = value.map(item => String(item)).join(', ');
    const text = value.map((item, index) => (typeof labels[index] === 'string' ? String(labels[index]) : String(item))).join(', ');
    return { text: text || '—', raw: raw || null };
  }
  if (value === null || value === undefined) return { text: '—', raw: null };
  return { text: typeof label === 'string' ? label : String(value), raw: String(value) };
}
