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
  { group: 'Performance', columns: [pending("Durée d'enregistrement"), pending("Durée d'établissement PDU"), notCaptured('Volume DL/UL'), notCaptured('Débit DL/UL')] },
  { group: 'Voix', columns: [pending('Appel IMS'), pending('Code SIP final')] },
];
/** Colonnes servies affichées par défaut à l'ouverture d'une requête. Procédure
 * principale et DNN s'y ajouteront quand l'Analyzer les servira. */
export const CATALOG_DEFAULT_KEYS: string[] = ['cell', 'msgs', 'ifc'];
export function catalogStatusLabel(status: ColumnStatus): string | null {
  return status === 'pending' ? 'à venir' : status === 'not_captured' ? 'non capturé' : null;
}
