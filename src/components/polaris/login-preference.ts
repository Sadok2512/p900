const KEY = 'polaris-login-preference';
type StorageAccess = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type LoginPreference = { remember: boolean; login: string };
const empty = (): LoginPreference => ({ remember: false, login: '' });

export function readLoginPreference(storage: StorageAccess): LoginPreference {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return empty();
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return empty();
    const entry = value as Record<string, unknown>;
    return entry['remember'] === true && typeof entry['login'] === 'string' && entry['login'].length <= 64
      ? { remember: true, login: entry['login'] } : empty();
  } catch { return empty(); }
}

// Only the username and opt-in are stored; credentials and session tokens stay with the lab.
export function saveLoginPreference(storage: StorageAccess, remember: boolean, login: string): void {
  try {
    if (remember) storage.setItem(KEY, JSON.stringify({ remember: true, login: login.trim().slice(0, 64) }));
    else storage.removeItem(KEY);
  } catch { /* Storage can be disabled without preventing sign-in. */ }
}