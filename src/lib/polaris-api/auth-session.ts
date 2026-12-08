// A temporary verification failure must not discard an account the lab already validated.
// A confirmed 401 remains an expiration and requires signing in again.
export function preserveAccountOnAuthError(hasAccount: boolean, errorStatus: number | undefined): boolean {
  return hasAccount && errorStatus !== undefined && errorStatus !== 401;
}
