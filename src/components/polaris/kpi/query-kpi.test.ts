import { describe, expect, it } from 'vitest';
import { interfaceTechnology, kpiFromQuery } from './query-kpi';

const param = (value: string, op = '=') => ['Paramètre', 'InitialUEMessage', op, 'N2', '', 'RRCEstablishmentCause', 'NGAP', value];

describe('requête → définition KPI', () => {
  it('garde le message, l’attribut et ses valeurs d’un critère unique', () => {
    const result = kpiFromQuery({ name: 'Accès mo-Data', conds: [param('mo-Data | mo-Signalling', 'dans')] });
    expect(result.blockers).toEqual([]);
    expect(result.technology).toBe('NR');
    expect(result.draft).toEqual({ name: 'Accès mo-Data', description: '', visibility: 'private', interface: 'N2', message: 'InitialUEMessage',
      attribute: 'RRCEstablishmentCause', values: ['mo-Data', 'mo-Signalling'], group_by: 'none', count: 'messages', divided_by: null });
  });
  it('réunit deux valeurs du même attribut et accepte un message seul', () => {
    expect(kpiFromQuery({ conds: [param('a'), param('b')] }).draft?.values).toEqual(['a', 'b']);
    const message = kpiFromQuery({ conds: [['Message', 'Attach request', '=', 'S1-MME', '', '', 'NAS-EPS']] });
    expect(message.draft).toMatchObject({ interface: 'S1-MME', message: 'Attach request', attribute: null, values: null, name: 'Attach request' });
    expect(message.technology).toBe('LTE');
  });
  it('refuse plutôt que d’écarter un critère que le lab ne conserve pas', () => {
    const result = kpiFromQuery({ rat: 'LTE', conds: [param('a'), ['IMSI', '208950000000001'], ['Cause', 'radio lost', '=', 'ngap']] });
    expect(result.draft).toBeUndefined();
    expect(result.blockers.map(item => item.fr)).toEqual(['Critère IMSI', 'Critère Cause : radio lost', 'Périmètre RAT : LTE']);
    expect(JSON.stringify(result.blockers)).not.toContain('208950000000001');
  });
  it('refuse plusieurs messages, un opérateur non conservé et une requête sans message', () => {
    expect(kpiFromQuery({ conds: [param('a'), ['Message', 'Other', '=', 'N2']] }).draft).toBeUndefined();
    expect(kpiFromQuery({ conds: [param('a', '≠')] }).draft).toBeUndefined();
    expect(kpiFromQuery({ conds: [] }).blockers).toHaveLength(1);
  });
  it('accepte un périmètre RAT qui redit la technologie de l’interface, pas un périmètre plus étroit', () => {
    expect(kpiFromQuery({ rat: '5G SA', conds: [param('a')] }).draft).toBeDefined();
    expect(kpiFromQuery({ rat: '5G NSA', conds: [param('a')] }).draft).toBeUndefined();
  });
  it('ne suppose pas la technologie d’une interface inconnue', () => {
    expect(interfaceTechnology('Diameter-custom')).toBeNull();
  });
});
