/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'vitest';
import { normalizeIeTree } from './ie-tree';
import { toLegacyCallflow } from '@/lib/polaris-api/adapters';

// 2.9.0 (cœur OIRAN-POLARIS #13 7389177513 ; audit CLAUDE1 7389254075) —
// l'arbre servi par l'Analyzer 2.29.0 : `fields` par IE, étiquette et brute,
// identifiants de session regroupés.
const tree = [
  { id: 121, name: 'UserLocationInformation', value: 'plmn=00101,nr_cell_id=0x000000010,location_timestamp=4005292121',
    fields: [
      { name: 'plmn', value: '00101' },
      { name: 'nr_cell_id', value: '0x000000010' },
      { name: 'location_timestamp', value: '4005292121', label: '2026-12-03T13:08:41Z' },
    ] },
  { id: 90, name: 'RRCEstablishmentCause', value: 'rrc_establishment_cause=3',
    fields: [{ name: 'rrc_establishment_cause', value: '3', label: '3 (mo-Signalling)' }] },
  { id: 38, name: 'NAS-PDU', value: 'nas_protected=false' },
  { name: 'session_identifiers', source: 'session_identifiers',
    fields: [{ name: 'ran_ue_ngap_id', value: '1' }, { name: 'plmn', value: '00101' }] },
];

describe('2.9.0 — arbre de décodage lisible', () => {
  it('W1 — an IE with fields becomes an expandable node; a labelled field shows its label with the raw value kept', () => {
    const out = normalizeIeTree(tree) as Record<string, any>;
    expect(out['UserLocationInformation']).toEqual({
      plmn: '00101',
      nr_cell_id: '0x000000010',
      location_timestamp: { __display: '2026-12-03T13:08:41Z', __raw: '4005292121' },
    });
    expect(out['RRCEstablishmentCause']).toEqual({
      rrc_establishment_cause: { __display: '3 (mo-Signalling)', __raw: '3' },
    });
    // Sans `fields` : la valeur reste une feuille.
    expect(out['NAS-PDU']).toBe('nas_protected=false');
    // Les identifiants de session : un seul nœud, jamais à plat.
    expect(out['session_identifiers']).toEqual({ ran_ue_ngap_id: '1', plmn: '00101' });
    expect(out['ran_ue_ngap_id']).toBeUndefined();
  });

  it('W2 — semantic_status is no longer offered as a key lens on every message', () => {
    const flow = toLegacyCallflow({ events: [{ event_id: 'e1', interface: 'N2', message_name: 'InitialUEMessage', semantic_status: 'NORMAL', packet_references: [] }] }, [], []);
    expect(flow.msgs[0]?.[4]).toBeNull();
    expect(flow.msgs[0]?.[5]).toBeNull();
  });
});
