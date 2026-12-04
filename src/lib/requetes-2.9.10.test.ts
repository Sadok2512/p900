// 2.9.10 (cœur OIRAN-POLARIS #13 7406299982, 7406553575 ; Analyzer 2.38.2).
import { describe, expect, it } from 'vitest';
import { PROTOCOL_COLUMN_MODES, catalogFields, fieldLabel, humanizeSegment, protocolColumnHeader, protocolFieldDisplay } from './polaris-ui/protocol-columns';

describe('2.9.10 — colonnes de protocole', () => {
  it('offers the four aggregations, last first', () => {
    expect(PROTOCOL_COLUMN_MODES.map(mode => mode.value)).toEqual(['last', 'first', 'distinct', 'count']);
    expect(PROTOCOL_COLUMN_MODES.map(mode => mode.label)).toEqual(['dernière', 'première', 'toutes les valeurs distinctes', "nombre d'occurrences"]);
  });
  it('names the column like Sadok’s example, for S1AP and NGAP spellings', () => {
    expect(humanizeSegment('RRC-Establishment-Cause')).toBe('RRC Establishment Cause');
    expect(humanizeSegment('RRCEstablishmentCause')).toBe('RRC Establishment Cause');
    expect(fieldLabel('RRC-Establishment-Cause/rrc_establishment_cause')).toBe('RRC Establishment Cause');
    expect(fieldLabel('UserLocationInformation/tac')).toBe('User Location Information / tac');
    expect(protocolColumnHeader({ protocol: 'S1AP', message: 'InitialUEMessage', param_path: 'RRC-Establishment-Cause/rrc_establishment_cause' })).toBe('S1AP · InitialUEMessage · RRC Establishment Cause');
    expect(protocolColumnHeader({ protocol: 'NGAP', message: null, param_path: 'Cause' })).toBe('NGAP · Cause');
  });
  it('shows the served label, keeps the raw value for the tooltip, never invents a label', () => {
    expect(protocolFieldDisplay({ value: '3', label: '3 (mo-Signalling)' })).toEqual({ text: '3 (mo-Signalling)', raw: '3' });
    expect(protocolFieldDisplay({ value: '6', label: null })).toEqual({ text: '6', raw: '6' });
    expect(protocolFieldDisplay({ value: ['3', '4'], label: ['3 (mo-Signalling)', null] })).toEqual({ text: '3 (mo-Signalling), 4', raw: '3, 4' });
    expect(protocolFieldDisplay({ value: 2, label: null })).toEqual({ text: '2', raw: '2' });
    expect(protocolFieldDisplay({ value: null, label: null })).toEqual({ text: '—', raw: null });
    expect(protocolFieldDisplay(undefined)).toEqual({ text: '—', raw: null });
  });
  it('flattens the observed catalog into interface, protocol, message and field', () => {
    const catalog = { protocol_tree: [{ interface: 'S1-MME', protocols: [{ protocol: 'S1AP', messages: [{ message: 'InitialUEMessage', detail: { occurrences: 4, params: [{ param_path: 'RRC-Establishment-Cause', occurrences: 4 }, { param_path: 'RRC-Establishment-Cause/rrc_establishment_cause', occurrences: 4 }] } }] }] }] };
    expect(catalogFields(catalog)).toEqual([
      { interface: 'S1-MME', protocol: 'S1AP', message: 'InitialUEMessage', param_path: 'RRC-Establishment-Cause', occurrences: 4 },
      { interface: 'S1-MME', protocol: 'S1AP', message: 'InitialUEMessage', param_path: 'RRC-Establishment-Cause/rrc_establishment_cause', occurrences: 4 },
    ]);
    expect(catalogFields({})).toEqual([]);
  });
});
