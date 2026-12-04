// 2.9.11 (CLAUDE1 OIRAN-POLARIS #13 7406772778 §1) — l'explorateur ne confond
// plus un catalogue en erreur avec un catalogue vide.
import { describe, expect, it } from 'vitest';
import { catalogErrorText } from './polaris-ui/protocol-columns';

describe('2.9.11 — erreur du catalogue', () => {
  it('names a publication in progress with its delay, and any other failure with its code', () => {
    expect(catalogErrorText({ code: 'HEAVY_WORK_IN_PROGRESS', retryAfterSeconds: 30 })).toBe('Publication en cours : nouvel essai dans 30 s.');
    expect(catalogErrorText({ code: 'HEAVY_WORK_IN_PROGRESS' })).toBe('Publication en cours : nouvel essai dans 60 s.');
    expect(catalogErrorText({ code: 'TIMEOUT' })).toBe('Catalogue indisponible : TIMEOUT.');
    expect(catalogErrorText(null)).toBe('Catalogue indisponible : erreur.');
  });
});
