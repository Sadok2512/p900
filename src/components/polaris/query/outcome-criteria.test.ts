import { describe, expect, it } from 'vitest';
import { filterBody, querySupport } from '@/lib/polaris-api';
import { serverQueryDraft } from '@/lib/saved-query-api';
import { availableCauses, availableProcedures, causeCondition, procedureCondition, proceduresUnsupported, invalidProcedureOutcome, invalidProcedureOutcomeMessage, FAILURE_CONDITION } from './outcome-criteria';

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
      procedures: [{ name: 'Registration', outcome: 'failure' }, { name: 'Handover' }],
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
  it('reads an absent outcome back as « toutes » and sends it again without outcome', () => {
    const body = { procedures: [{ name: 'PDU Session Establishment' }], combinator: 'and' };
    const draft = serverQueryDraft(body);
    expect(draft.conds).toEqual([['Procédure', 'PDU Session Establishment', '=', 'all']]);
    expect(filterBody(draft)).toEqual(body);
  });
  it('recognises INVALID_PROCEDURE_OUTCOME and keeps the server message', () => {
    const error = { status: 400, code: 'INVALID_PROCEDURE_OUTCOME', message: "outcome must be 'success' or 'failure'" };
    expect(invalidProcedureOutcome(error)).toBe(true);
    expect(invalidProcedureOutcome({ status: 400, code: 'INVALID_FILTER' })).toBe(false);
    expect(invalidProcedureOutcomeMessage(error)).toBe("L'Analyzer a refusé l'issue d'une procédure (INVALID_PROCEDURE_OUTCOME) : outcome must be 'success' or 'failure'. Les autres critères sont conservés.");
  });
  it('treats only a 404 as « available with a newer Analyzer »', () => {
    expect(proceduresUnsupported({ status: 404 })).toBe(true);
    expect(proceduresUnsupported({ status: 503 })).toBe(false);
    expect(proceduresUnsupported(null)).toBe(false);
  });
});
