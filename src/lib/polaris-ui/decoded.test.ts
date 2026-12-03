import { describe, expect, it } from 'vitest';
import { DECODED_GUARD, DECODED_MASKED, DECODED_SBI_UNRESOLVED, decodedPath, decodedViewState } from './decoded';

// 2.8.21 (cœur OIRAN-POLARIS #13 7381796968 §2) — l'onglet Hex devient
// « Décodé » et lit la route `decoded` de l'Analyzer 2.28.0-p0. Un message
// d'authentification est refusé par conception : l'onglet le dit, sans erreur.
describe('2.8.21 — onglet « Décodé »', () => {
  it('builds the decoded route of one packet, or nothing without its keys', () => {
    expect(decodedPath('c1', 45)).toBe('/packets/c1/45/decoded');
    expect(decodedPath('cap/x', '7')).toBe('/packets/cap%2Fx/7/decoded');
    expect(decodedPath(null, 45)).toBeNull();
    expect(decodedPath('c1', undefined)).toBeNull();
  });

  it('shows the allowlisted fields of a decoded packet', () => {
    const data = { protocols: ['ngap'], fields: [{ protocol: 'ngap', field: 'ngap.procedureCode', value: '15' }] };
    expect(decodedViewState(data, null)).toEqual({ kind: 'fields', protocols: ['ngap'], fields: data.fields });
  });

  it('says « Payload masqué » for an authentication message, and for a tripped guard', () => {
    expect(decodedViewState(null, { status: 403, code: 'DECODE_REFUSED_AUTH_VECTOR' })).toEqual({
      kind: 'masked',
      message: DECODED_MASKED,
    });
    expect(decodedViewState(null, { status: 500, code: 'DECODE_GUARD_TRIPPED' })).toEqual({
      kind: 'guard',
      message: DECODED_GUARD,
    });
    const other = decodedViewState(null, { status: 410, code: 'DISSECT_DISABLED_SECURITY' });
    expect(other.kind).toBe('unavailable');
    expect(other.kind !== 'fields' && other.message).toContain('HTTP 410');
  });

  // 2.8.22 (cœur OIRAN-POLARIS #13 7388885916 §3 ; Analyzer 2.28.2) — un SBI
  // dont les en-têtes n'ont pas été résolus n'est pas un vecteur
  // d'authentification : il a son propre message, jamais « Payload masqué ».
  it('shows « Décodage SBI indisponible » for DECODE_UNAVAILABLE_SBI_UNRESOLVED, never the authentication mask', () => {
    for (const reason of ['SBI_NOT_DISSECTED', 'SBI_PATH_UNRESOLVED']) {
      const view = decodedViewState(null, { status: 403, code: 'DECODE_UNAVAILABLE_SBI_UNRESOLVED', reason } as { status: number; code: string });
      expect(view).toEqual({ kind: 'unavailable', message: DECODED_SBI_UNRESOLVED });
      expect(view.kind !== 'fields' && view.message).not.toBe(DECODED_MASKED);
    }
    expect(decodedViewState(null, { status: 403, code: 'DECODE_REFUSED_AUTH_VECTOR' })).toEqual({ kind: 'masked', message: DECODED_MASKED });
  });
});
