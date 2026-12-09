import { describe, expect, it } from 'vitest';
import { filterBody, querySupport } from '@/lib/polaris-api';
import { serverQueryDraft } from '@/lib/saved-query-api';
import { availableCauses, availableProcedures, causeCondition, procedureCondition, proceduresUnsupported, FAILURE_CONDITION } from './outcome-criteria';

describe('Procédure · Résultat · Cause criteria', () => {
  it('reads procedure names and session counts without inventing a count', () => {
    expect(availableProcedures([{ name: 'Registration', sessions: 12 }, { name: 'Handover' }, { sessions: 3 }]))
      .toEqual([{ name: 'Registration', sessions: 12 }, { name: 'Handover', sessions: null }]);
  });
  it('reads causes as domain and value', () => {
    expect(availableCauses([{ domain: 'NGAP', value: 'radioNetwork/unspecified', sessions: 2 }, '#27']))
      .toEqual([{ domain: 'NGAP', value: 'radioNetwork/unspecified', sessions: 2 }, { domain: '', value: '#27', sessions: null }]);
  });
  it('sends procedures:[{name,outcome}], failures_only and causes:[{domain,value}]', () => {
    const conds = [procedureCondition('Registration', 'failure'), procedureCondition('Handover', 'all'), FAILURE_CONDITION, causeCondition({ domain: 'NGAP', value: 'radioNetwork/unspecified' })];
    expect(querySupport({ conds, join: 'OU' }, false)).toBeNull();
    expect(filterBody({ conds, join: 'OU' })).toEqual({
      procedures: [{ name: 'Registration', outcome: 'failure' }, { name: 'Handover', outcome: 'all' }],
      failures_only: true,
      causes: [{ domain: 'NGAP', value: 'radioNetwork/unspecified' }],
      combinator: 'or',
    });
  });
  it('combines with protocol criteria using the query operator', () => {
    expect(filterBody({ conds: [['Message', 'Registration Request', '=', 'N1'], procedureCondition('Registration', 'success')], join: 'ET' })).toEqual({
      criteria: [{ message: 'Registration Request', interface: 'N1', op: 'eq' }],
      procedures: [{ name: 'Registration', outcome: 'success' }],
      combinator: 'and',
    });
  });
  it('round-trips a saved query', () => {
    const body = { procedures: [{ name: 'Registration', outcome: 'failure' }], causes: [{ domain: 'NGAP', value: 'x' }], failures_only: true, combinator: 'and' };
    const draft = serverQueryDraft(body);
    expect(draft.conds).toEqual([['Cause', 'x', '=', 'NGAP'], ['Procédure', 'Registration', '=', 'failure'], ['Résultat', 'Échec']]);
    expect(filterBody(draft)).toEqual(body);
  });
  it('treats only a 404 as « available with a newer Analyzer »', () => {
    expect(proceduresUnsupported({ status: 404 })).toBe(true);
    expect(proceduresUnsupported({ status: 503 })).toBe(false);
    expect(proceduresUnsupported(null)).toBe(false);
  });
});
