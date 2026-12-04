// 2.9.6 (cœur OIRAN-POLARIS #13 7405167580 §1 ; audit CLAUDE1 7405150351,
// 7405254930) — la liste principale des colonnes du tableau des sessions.
// `served` : l'Analyzer sert la donnée par ligne (colonne active) ; `pending` :
// à ajouter dans l'Analyzer (grisée, « à venir ») ; `not_captured` : donnée non
// capturée ou non décodée (grisée, « non capturé »). Aucune valeur n'est
// calculée dans le navigateur sans source.
export type ColumnStatus = 'served' | 'pending' | 'not_captured';
export type CatalogColumn = { label: string; status: ColumnStatus; gridKey?: string };
export type CatalogGroup = { group: string; columns: CatalogColumn[] };

const served = (label: string, gridKey: string): CatalogColumn => ({ label, status: 'served', gridKey });
const pending = (label: string): CatalogColumn => ({ label, status: 'pending' });
const notCaptured = (label: string): CatalogColumn => ({ label, status: 'not_captured' });

export const COLUMN_CATALOG: CatalogGroup[] = [
  { group: 'Identité', columns: [served('IMEI(SV) / PEI', 'imei'), served('MSISDN / GPSI', 'msisdn'), served('5G-GUTI / S-TMSI', 'tmsi'), served('Identifiant UE', 'ue')] },
  { group: 'Radio / cellule', columns: [served('Cellule (NCI / ECI)', 'cell'), served('gNB / eNB', 'ran'), pending('TAC'), pending('PLMN'), notCaptured('PCI'), notCaptured('ARFCN / EARFCN')] },
  { group: 'Cœur', columns: [served('AMF / MME', 'core'), pending('SMF'), pending('UPF'), pending('AMF-UE-NGAP-ID'), pending('RAN-UE-NGAP-ID')] },
  { group: 'Session', columns: [pending('Procédure principale'), served('PDU Session ID', 'pdu'), served('Jeu de données', 'dataset'), pending('DNN / APN'), pending('S-NSSAI'), pending('5QI / QCI'), pending('Type PDU'), pending('UE-AMBR DL/UL'), pending('Session-AMBR DL/UL')] },
  { group: 'Signalisation', columns: [served('Nb de messages', 'msgs'), served('Interfaces vues', 'ifc'), pending('Premier message'), pending('Dernier message'), pending('Cause 5GMM / 5GSM'), pending('Cause NGAP'), pending('Statut HTTP SBI')] },
  { group: 'Performance', columns: [pending("Durée d'enregistrement"), pending("Durée d'établissement PDU"), pending('Volume DL/UL'), pending('Débit DL/UL')] },
  { group: 'Voix', columns: [pending('Appel IMS'), pending('Code SIP final')] },
];
/** 2.9.6 (cœur #13 7405300148 ; sources CLAUDE1 7405354254) — la vue xDR de
 * Sadok : les 20 colonnes par défaut, dans l'ordre. Une colonne non servie est
 * visible, « à venir », sans valeur. */
export type XdrColumn = { key: string; label: string; status: ColumnStatus };
const xdr = (key: string, label: string, status: ColumnStatus = 'served'): XdrColumn => ({ key, label, status });
export const XDR_COLUMNS: XdrColumn[] = [
  xdr('start', 'Début UTC'),
  xdr('xdr_type', 'Type de session', 'pending'),
  xdr('xdr_traffic', 'Type de trafic', 'pending'),
  xdr('xdr_app', 'Application / domaine', 'pending'),
  xdr('res', 'Résultat'),
  xdr('cause', "Cause d'échec"),
  xdr('xdr_step', 'Étape en échec', 'pending'),
  xdr('sub', 'IMSI / SUPI'),
  xdr('msisdn', 'MSISDN'),
  xdr('imei', 'IMEI'),
  xdr('xdr_terminal', 'Terminal', 'pending'),
  xdr('rat', 'RAT'),
  xdr('ifaces', 'Interfaces impliquées'),
  xdr('cell', 'Cellule / TAC'),
  xdr('xdr_dnn', 'DNN / APN', 'pending'),
  xdr('xdr_5qi', '5QI / QCI', 'pending'),
  xdr('dur', 'Durée'),
  xdr('xdr_volume', 'Volume DL / UL', 'pending'),
  xdr('xdr_rate', 'Débit moyen DL / UL', 'pending'),
  xdr('xdr_setup', "Temps d'établissement", 'pending'),
  xdr('xdr_voice', 'Voix (appelé, code SIP, durée)', 'pending'),
];
/** 2.9.8 (cœur #13 7406138035 ; Analyzer 2.38.1) — les interfaces d'une ligne
 * et leur nombre d'events (`interface_events`) ; repli sur `interfaces` (noms
 * seuls, nombre `null`) avec un Analyzer antérieur. */
export type InterfaceEvents = { name: string; events: number | null };
export function interfaceEventsOf(row: Record<string, unknown>): InterfaceEvents[] {
  const served = row['interface_events'];
  if (Array.isArray(served)) {
    return served
      .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && typeof (item as Record<string, unknown>)['name'] === 'string')
      .map(item => ({ name: String(item['name']), events: typeof item['events'] === 'number' ? item['events'] : null }));
  }
  const names = row['interfaces'];
  if (!Array.isArray(names)) return [];
  return [...new Set(names.filter((name): name is string => typeof name === 'string' && name.length > 0))].map(name => ({ name, events: null }));
}
export const XDR_ORDER: string[] = XDR_COLUMNS.map(column => column.key);
const BASE_KEYS = ['start', 'res', 'cause', 'rat', 'sub', 'dur'];
/** Colonnes par défaut hors Base (verrouillée) : la vue xDR. */
export const CATALOG_DEFAULT_KEYS: string[] = XDR_ORDER.filter(key => !BASE_KEYS.includes(key));
/** Colonnes xDR d'abord, dans l'ordre de la vue, puis les autres dans leur ordre. */
export function orderXdrFirst(keys: string[]): string[] {
  const unique = [...new Set(keys)];
  const xdrKeys = XDR_ORDER.filter(key => unique.includes(key));
  return [...xdrKeys, ...unique.filter(key => !XDR_ORDER.includes(key))];
}
export function catalogStatusLabel(status: ColumnStatus): string | null {
  return status === 'pending' ? 'à venir' : status === 'not_captured' ? 'non capturé' : null;
}
