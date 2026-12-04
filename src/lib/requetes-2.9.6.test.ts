// 2.9.6 (cœur OIRAN-POLARIS #13 7405167580 ; audit CLAUDE1 7405150351,
// 7405228341, 7405254930) — catalogue des colonnes, Résultat / Cause lus des
// clés que l'Analyzer servira, complétude de décodage lue dans son objet.
import { describe, expect, it } from 'vitest';
import { CATALOG_DEFAULT_KEYS, COLUMN_CATALOG, catalogStatusLabel } from './polaris-ui/column-catalog';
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
    for (const label of ['PCI', 'ARFCN / EARFCN', 'Volume DL/UL', 'Débit DL/UL']) expect(find(label)?.status).toBe('not_captured');
    expect(COLUMN_CATALOG.flatMap(group => group.columns).every(column => (column.status === 'served') === Boolean(column.gridKey))).toBe(true);
    expect(catalogStatusLabel('pending')).toBe('à venir');
    expect(catalogStatusLabel('not_captured')).toBe('non capturé');
    expect(catalogStatusLabel('served')).toBeNull();
  });
  it('opens a query with Cellule, Nb de messages and Interfaces vues, plus the columns of its interfaces', () => {
    expect(CATALOG_DEFAULT_KEYS).toEqual(['cell', 'msgs', 'ifc']);
    expect(defaultQueryColumns([])).toEqual(['cell', 'msgs', 'ifc']);
    expect(defaultQueryColumns(['N1'])).toEqual(['cell', 'msgs', 'ifc', 'proc', 'n1cause', 'tmsi']);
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
