// 2.9.6 (cœur OIRAN-POLARIS #13 7405167580 ; audit CLAUDE1 7405150351,
// 7405228341, 7405254930) — catalogue des colonnes, Résultat / Cause lus des
// clés que l'Analyzer servira, complétude de décodage lue dans son objet.
import { describe, expect, it } from 'vitest';
import { CATALOG_DEFAULT_KEYS, COLUMN_CATALOG, XDR_COLUMNS, XDR_ORDER, catalogStatusLabel } from './polaris-ui/column-catalog';
import { toLegacySession } from './polaris-api/adapters';
import { defaultQueryColumns } from '@/components/polaris/query/SessionQueryEditor';

const find = (label: string) => COLUMN_CATALOG.flatMap(group => group.columns).find(column => column.label === label);

describe('2.9.6 — liste principale des colonnes', () => {
  it('has the groups fixed by the cœur, served columns active, the others greyed with their reason', () => {
    expect(COLUMN_CATALOG.map(group => group.group)).toEqual(['Identité', 'Radio / cellule', 'Cœur', 'Session', 'Signalisation', 'Performance', 'Voix']);
    for (const [label, key] of [['IMEI(SV) / PEI', 'imei'], ['MSISDN / GPSI', 'msisdn'], ['5G-GUTI / S-TMSI', 'tmsi'], ['Identifiant UE', 'ue'], ['Cellule (NCI / ECI)', 'cell'], ['gNB / eNB', 'ran'], ['AMF / MME', 'core'], ['PDU Session ID', 'pdu'], ['Jeu de données', 'dataset'], ['Nb de messages', 'msgs'], ['Interfaces vues', 'ifc']] as const) {
      expect(find(label)).toEqual({ label, status: 'served', gridKey: key });
    }
    for (const label of ['TAC', 'PLMN', 'SMF', 'UPF', 'Procédure principale', 'DNN / APN', 'S-NSSAI', 'Cause NGAP', 'Appel IMS']) expect(find(label)?.status).toBe('pending');
    for (const label of ['PCI', 'ARFCN / EARFCN']) expect(find(label)?.status).toBe('not_captured');
    // 2.9.7 (CLAUDE1 7405437380) — Volume et Débit sont dérivables (D?, `original_length` GTP-U) : « à venir », comme dans la vue xDR.
    for (const label of ['Volume DL/UL', 'Débit DL/UL']) expect(find(label)?.status).toBe('pending');
    expect(COLUMN_CATALOG.flatMap(group => group.columns).every(column => (column.status === 'served') === Boolean(column.gridKey))).toBe(true);
    expect(catalogStatusLabel('pending')).toBe('à venir');
    expect(catalogStatusLabel('not_captured')).toBe('non capturé');
    expect(catalogStatusLabel('served')).toBeNull();
  });
  // 2.9.6 (cœur #13 7405300148, sources CLAUDE1 7405354254) — la vue xDR de Sadok.
  it('opens a query on the 20 xDR columns, in order, the unserved ones marked « à venir »', () => {
    expect(XDR_COLUMNS.map(column => column.label)).toEqual([
      'Début UTC', 'Type de session', 'Type de trafic', 'Application / domaine', 'Résultat', "Cause d'échec", 'Étape en échec',
      'IMSI / SUPI', 'MSISDN', 'IMEI', 'Terminal', 'RAT', 'Interfaces impliquées', 'Cellule / TAC', 'DNN / APN', '5QI / QCI', 'Durée',
      'Volume DL / UL', 'Débit moyen DL / UL', "Temps d'établissement", 'Voix (appelé, code SIP, durée)',
    ]);
    expect(XDR_ORDER).toEqual(XDR_COLUMNS.map(column => column.key));
    const served = XDR_COLUMNS.filter(column => column.status === 'served').map(column => column.label);
    expect(served).toEqual(['Début UTC', 'Résultat', "Cause d'échec", 'IMSI / SUPI', 'MSISDN', 'IMEI', 'RAT', 'Interfaces impliquées', 'Cellule / TAC', 'Durée']);
    expect(XDR_COLUMNS.filter(column => column.status !== 'served').every(column => column.status === 'pending')).toBe(true);
    const base = ['start', 'res', 'cause', 'rat', 'sub', 'dur'];
    expect(CATALOG_DEFAULT_KEYS).toEqual(XDR_ORDER.filter(key => !base.includes(key)));
    expect(defaultQueryColumns([])).toEqual(CATALOG_DEFAULT_KEYS);
    expect(defaultQueryColumns(['N1'])).toEqual([...CATALOG_DEFAULT_KEYS, 'proc', 'n1cause', 'tmsi']);
  });
});

describe('2.9.6 — Résultat, Cause et complétude lus des champs servis', () => {
  it('reads result and failure_causes, never inventing a success', () => {
    const failed = toLegacySession({ session_id: 's1', result: 'FAILURE', failure_causes: [{ domain: 'NGAP', value: 'radioNetwork/unspecified' }] } as never);
    expect(failed.res).toBe('FAILED');
    expect(failed.cause).toBe('NGAP radioNetwork/unspecified');
    const clean = toLegacySession({ session_id: 's2', result: 'NO_FAILURE_OBSERVED' } as never);
    expect(clean.res).toBe('—');
    expect(clean.cause).toBe('—');
    expect(toLegacySession({ session_id: 's3' } as never).res).toBe('—');
  });
  it('reads decode_completeness as a share of decoded events', () => {
    expect(toLegacySession({ session_id: 's', decode_completeness: { decoded: 3, partial: 1, unresolved_fields: 0 } } as never).comp).toBe(75);
    expect(toLegacySession({ session_id: 's', decode_completeness: { decoded: 0, partial: 0 } } as never).comp).toBe('—');
  });
});
