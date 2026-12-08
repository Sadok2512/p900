import { describe, expect, it } from 'vitest';
import { preserveAccountOnAuthError } from './auth-session';

describe('maintien de la session', () => {
  it('conserve le compte pendant une coupure temporaire du lab', () => {
    expect(preserveAccountOnAuthError(true, 502)).toBe(true);
    expect(preserveAccountOnAuthError(true, 0)).toBe(true);
  });

  it('demande une reconnexion après une expiration confirmée', () => {
    expect(preserveAccountOnAuthError(true, 401)).toBe(false);
  });

  it('ne fabrique pas une session sans compte validé', () => {
    expect(preserveAccountOnAuthError(false, 502)).toBe(false);
    expect(preserveAccountOnAuthError(false, undefined)).toBe(false);
  });
});
