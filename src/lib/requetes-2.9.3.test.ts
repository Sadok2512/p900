// 2.9.3 (cœur OIRAN-POLARIS #13 7392830832 §2 ; audit CLAUDE1 7392868443,
// 7392876127) — page « Requêtes » branchée sur ce que l'API accepte.
import { describe, expect, it } from 'vitest';
import { saveSavedQueries, SAVED_QUERIES_KEY } from './saved-queries';
import { filterBody, querySupport } from './polaris-api/adapters';
import { identityShaped } from './polaris-api/query-contract';

const imsi = ['001', '01', '000', '000', '0201'].join('');

describe('2.9.3 — requêtes enregistrées sans identité en clair', () => {
  it('writes saved queries redacted: no 14 to 16 digit run in the raw storage', () => {
    const written: Record<string, string> = {};
    saveSavedQueries([{ n: 'abonné', c: [['IMSI', imsi, '='], ['Paramètre', `imsi-${imsi}`, '=']] }], { setItem: (k, v) => { written[k] = v; } });
    expect(written[SAVED_QUERIES_KEY]).toBeDefined();
    expect(written[SAVED_QUERIES_KEY]).not.toMatch(/\d{14,16}/);
    expect(JSON.parse(written[SAVED_QUERIES_KEY]!)[0].n).toBe('abonné');
  });
});

describe('2.9.3 — critères tels que l’API les lit', () => {
  it('sends « dans » as op in with a values array, never a joined string', () => {
    const body = filterBody({ conds: [['Paramètre', 'NGAP.InitialUEMessage', 'dans', 'N2', 'Paramètre', 'protocolIEs/cause', 'NGAP', 'a | b |  c ']], join: 'ET' });
    expect(body['criteria']).toEqual([{ message: 'NGAP.InitialUEMessage', interface: 'N2', protocol: 'NGAP', param_path: 'protocolIEs/cause', op: 'in', values: ['a', 'b', 'c'] }]);
  });
  it('keeps a single value for the other operators', () => {
    const body = filterBody({ conds: [['Paramètre', 'NGAP.InitialUEMessage', '=', 'N2', 'Paramètre', 'protocolIEs/cause', 'NGAP', '16']] });
    expect(body['criteria']).toEqual([{ message: 'NGAP.InitialUEMessage', interface: 'N2', protocol: 'NGAP', param_path: 'protocolIEs/cause', op: 'eq', value: '16' }]);
  });
  it('disables ≠ and « dans » on a Message: the API compares its name only', () => {
    expect(querySupport({ conds: [['Message', 'Registration Request', '≠', 'N1']] }, false)).toMatch(/Non disponible/);
    expect(querySupport({ conds: [['Message', 'Registration Request', 'dans', 'N1']] }, false)).toMatch(/Non disponible/);
    expect(querySupport({ conds: [['Message', 'Registration Request', '=', 'N1']] }, false)).toBeNull();
  });
});

describe('2.9.3 — la recherche du catalogue ne reçoit jamais une identité', () => {
  it('flags 14 digits or more as identity-shaped', () => {
    expect(identityShaped(imsi)).toBe(true);
    expect(identityShaped(`imsi-${imsi}`)).toBe(true);
    expect(identityShaped('cause')).toBe(false);
    expect(identityShaped('1234567890123')).toBe(false);
    // Relecture CLAUDE1 7392961872 : une borne haute (\d{14,16}) laisserait passer 17 chiffres et plus.
    expect(identityShaped('12345678901234567')).toBe(true);
  });
});
