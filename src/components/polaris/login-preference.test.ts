import { beforeEach, expect, it } from 'vitest';
import { readLoginPreference, saveLoginPreference } from './login-preference';

beforeEach(() => localStorage.clear());

it('starts with no remembered username or opt-in', () => {
  expect(readLoginPreference(localStorage)).toEqual({ remember: false, login: '' });
});

it('restores the checked choice and username without storing passwords or tokens', () => {
  saveLoginPreference(localStorage, true, ' operator ');
  expect(readLoginPreference(localStorage)).toEqual({ remember: true, login: 'operator' });
  expect(JSON.parse(localStorage.getItem('polaris-login-preference') ?? '{}')).toEqual({ remember: true, login: 'operator' });
});

it('removes the remembered username when unchecked', () => {
  saveLoginPreference(localStorage, true, 'operator');
  saveLoginPreference(localStorage, false, 'operator');
  expect(localStorage.getItem('polaris-login-preference')).toBeNull();
  expect(readLoginPreference(localStorage)).toEqual({ remember: false, login: '' });
});

it('handles corrupt or unavailable browser storage without blocking sign-in', () => {
  localStorage.setItem('polaris-login-preference', '{');
  expect(readLoginPreference(localStorage)).toEqual({ remember: false, login: '' });
  const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
  expect(readLoginPreference(blocked)).toEqual({ remember: false, login: '' });
  expect(() => saveLoginPreference(blocked, true, 'operator')).not.toThrow();
  expect(() => saveLoginPreference(blocked, false, 'operator')).not.toThrow();
});