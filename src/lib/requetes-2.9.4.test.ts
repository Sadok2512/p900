// 2.9.4 (cœur OIRAN-POLARIS #13 7396229645 S7 côté web ; Analyzer 2.32.0,
// audit CLAUDE1 7396196243) — recherches IMEI(SV) / PEI, MSISDN / GPSI et
// TMSI / GUTI réactivées : l'identité part dans `identity: {kind, value}`
// sous une forme normalisée, et n'est jamais enregistrée en clair.
import { describe, expect, it } from 'vitest';
import { filterBody, identityKindSupport, identitySearchValue, querySupport } from './polaris-api/adapters';
import { saveSavedQueries, saveSavedMeta, SAVED_META_KEY, SAVED_QUERIES_KEY } from './saved-queries';

const imei = ['4901542', '03237518'].join('');
const msisdn = ['33', '612345678'].join('');
const tmsi = ['01c0', 'ffee12'].join('');

describe('2.9.4 — identités IMEI, MSISDN, TMSI', () => {
  it('enables IMEI, MSISDN and TMSI, keeps S-TMSI and M-TMSI disabled', () => {
    for (const kind of ['IMSI', 'IMEI', 'MSISDN', 'TMSI']) expect(identityKindSupport(kind)).toBeNull();
    expect(identityKindSupport('S-TMSI')).toBe('Non disponible : l’Analyzer ne sait pas encore chercher par S-TMSI');
    expect(identityKindSupport('M-TMSI')).toBe('Non disponible : l’Analyzer ne sait pas encore chercher par M-TMSI');
  });
  it('normalizes the value as the Analyzer reads it', () => {
    expect(identitySearchValue('IMEI', `imei-${imei}`)).toBe(imei);
    expect(identitySearchValue('IMEI', imei.slice(0, 14))).toBe(imei.slice(0, 14));
    expect(identitySearchValue('IMEI', '123')).toBeNull();
    expect(identitySearchValue('MSISDN', `tel:+${msisdn.slice(0, 2)} ${msisdn.slice(2)}`)).toBe(msisdn);
    expect(identitySearchValue('MSISDN', '12ab')).toBeNull();
    expect(identitySearchValue('TMSI', `0x${tmsi.toUpperCase()}`)).toBe(tmsi);
    expect(identitySearchValue('TMSI', 'c0ffee')).toBeNull();
  });
  it('sends identity {kind, value}, never in search, and only one identity besides IMSI', () => {
    expect(filterBody({ conds: [['IMEI', imei, '=']] })).toMatchObject({ identity: { kind: 'imei_or_pei', value: imei } });
    expect(filterBody({ conds: [['MSISDN', `+${msisdn}`, '=']] })).toMatchObject({ identity: { kind: 'msisdn_or_gpsi', value: msisdn } });
    const tmsiBody = filterBody({ conds: [['TMSI', tmsi, '=']] });
    expect(tmsiBody).toMatchObject({ identity: { kind: 'guti_or_tmsi', value: tmsi } });
    expect(tmsiBody['search']).toBeUndefined();
    expect(querySupport({ conds: [['IMEI', imei, '=']] }, false)).toBeNull();
    expect(querySupport({ conds: [['IMEI', '123', '=']] }, false)).toBe('Forme invalide : IMEI(SV) / PEI attend 14 à 16 chiffres');
    expect(querySupport({ conds: [['MSISDN', 'masqué', '=']] }, false)).toMatch(/^Identité masquée/);
    expect(querySupport({ conds: [['IMEI', imei, '='], ['TMSI', tmsi, '=']] }, false)).toBe('Non disponible : une seule identité IMEI, MSISDN ou TMSI par requête');
  });
  it('never stores an IMEI, MSISDN or TMSI in clear, in a condition or in a query name', () => {
    const written: Record<string, string> = {};
    const storage = { setItem: (k: string, v: string) => { written[k] = v; } };
    saveSavedQueries([{ n: `MSISDN ${msisdn} TMSI ${tmsi}`, c: [['IMEI', imei, '='], ['MSISDN', msisdn, '='], ['TMSI', tmsi, '=']] }], storage);
    saveSavedMeta({ [`MSISDN ${msisdn} TMSI ${tmsi}`]: { fav: true } }, storage);
    for (const key of [SAVED_QUERIES_KEY, SAVED_META_KEY]) {
      for (const secret of [imei, msisdn, tmsi]) expect(written[key]).not.toContain(secret);
    }
  });
});
