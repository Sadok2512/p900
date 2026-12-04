// 2.9.3 (cœur OIRAN-POLARIS #13 7392830832 §2 (b) à (f) ; audit CLAUDE1
// 7392868443) — ce que l'Analyzer ne sait pas faire est désactivé, aucune
// identité en clair, compteur « Sessions » réel.
import { describe, expect, it } from 'vitest';
import { identityKindSupport, querySupport } from './polaris-api/adapters';
import { saveSavedMeta, savedListWithMeta, SAVED_META_KEY } from './saved-queries';

const imsi = ['001', '01', '000', '000', '0201'].join('');

describe('2.9.3 (b) — identités que l’Analyzer sait chercher', () => {
  // 2.9.4 — IMEI, MSISDN et TMSI réactivés (Analyzer 2.32.0) ; S-TMSI et M-TMSI restent désactivés.
  it('keeps IMSI / SUPI, disables S-TMSI and M-TMSI with a clear label', () => {
    expect(identityKindSupport('IMSI')).toBeNull();
    for (const [kind, label] of [['S-TMSI', 'S-TMSI'], ['M-TMSI', 'M-TMSI']] as const) {
      expect(identityKindSupport(kind)).toBe(`Non disponible : l’Analyzer ne sait pas encore chercher par ${label}`);
    }
  });
  it('blocks a query on an unsupported identity, and a masked IMSI until it is typed again', () => {
    expect(querySupport({ conds: [['S-TMSI', '35693803564380', '=']] }, false)).toBe('Non disponible : l’Analyzer ne sait pas encore chercher par S-TMSI');
    expect(querySupport({ conds: [['IMSI', 'masqué', '=']] }, false)).toMatch(/^Identité masquée/);
    expect(querySupport({ conds: [['IMSI', imsi, '=']] }, false)).toBeNull();
    expect(querySupport({ conds: [['IMEI', '35693803564380', '=']] }, true)).toBeNull();
  });
});

describe('2.9.3 (c) (d) — méta des requêtes enregistrées', () => {
  it('never writes an identity into polaris-saved-meta, not even in a query name', () => {
    const written: Record<string, string> = {};
    saveSavedMeta({ [`IMSI ${imsi}`]: { fav: true }, [`imsi-${imsi}`]: { r: 3 } }, { setItem: (k, v) => { written[k] = v; } });
    expect(written[SAVED_META_KEY]).toBeDefined();
    expect(written[SAVED_META_KEY]).not.toMatch(/\d{14,16}/);
  });
  it('shows the sessions count and time of the last real run, drops deleted queries', () => {
    const list = savedListWithMeta(
      [{ n: 'a', fav: false, r: '—' }, { n: 'b', fav: true }, { n: 'c' }],
      { a: { fav: true, r: 12, last: '21:40' }, b: { deleted: true } },
    );
    expect(list.map(x => x.n)).toEqual(['a', 'c']);
    expect(list[0]).toMatchObject({ n: 'a', fav: true, r: 12, last: '21:40' });
    expect(list[1]).toMatchObject({ n: 'c' });
  });
});
