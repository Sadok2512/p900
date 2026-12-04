// 2.9.5 (cœur OIRAN-POLARIS #13 7404400001) — la tuile TMSI / GUTI dit que sa
// correspondance est partielle (sessions décodées NAS seulement).
import { describe, expect, it } from 'vitest';
import { identityKindNote, TMSI_PARTIAL_MATCH } from './polaris-api/adapters';

describe('2.9.5 — recherche TMSI / GUTI, correspondance partielle', () => {
  it('labels the TMSI search only', () => {
    expect(identityKindNote('TMSI')).toBe(TMSI_PARTIAL_MATCH);
    expect(TMSI_PARTIAL_MATCH).toBe('Correspondance partielle : sessions décodées NAS seulement');
    for (const kind of ['IMSI', 'IMEI', 'MSISDN', 'S-TMSI', 'M-TMSI']) expect(identityKindNote(kind)).toBeNull();
  });
});
