import { describe, expect, it } from 'vitest';
import { kpiDraftFromAttribute } from './column-kpi';
import type { AttributeColumn } from './session-attributes';

const column: AttributeColumn = { id: 'c1', name: 'RRC Establishment Cause', interface: 'N2', protocol: 'NGAP', message: 'InitialUEMessage', param_path: 'RRCEstablishmentCause', occurrence: 'distinct', format: 'decoded' };

describe('KPI from a Sessions column', () => {
  it('turns a whole attribute column into a KPI grouped by value', () => {
    expect(kpiDraftFromAttribute(column)).toEqual({ name: 'RRC Establishment Cause', description: '', visibility: 'private', interface: 'N2', message: 'InitialUEMessage',
      attribute: 'RRCEstablishmentCause', values: null, group_by: 'value', count: 'messages', divided_by: null });
  });
  it('turns one cell value into a KPI carrying the condition on that value', () => {
    expect(kpiDraftFromAttribute(column, 'mo-Signalling')).toMatchObject({ name: 'RRC Establishment Cause — mo-Signalling', attribute: 'RRCEstablishmentCause', values: ['mo-Signalling'], group_by: 'none', visibility: 'private' });
  });
});
