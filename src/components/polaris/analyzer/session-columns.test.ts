import { describe, expect, it } from 'vitest';
import { SESSION_COLUMN_GROUPS, SESSION_EXTRA_KEYS, SESSION_COLUMN_PREFERENCE_KEY, sessionColumnValue, columnIsVisible, readColumnVisibility, saveColumnVisibility } from './session-columns';

describe('Sessions column visibility', () => {
  it('keeps existing columns visible and new columns hidden by default', () => {
    expect(columnIsVisible('cell', ['num', 'cell'], {})).toBe(true);
    for (const key of SESSION_EXTRA_KEYS) expect(columnIsVisible(key, ['num', 'cell'], {})).toBe(false);
  });
  it('groups the requested 25 fields without duplicating cell', () => {
    expect(SESSION_COLUMN_GROUPS.map(group => group.keys.length)).toEqual([10, 6, 9]);
    expect(SESSION_EXTRA_KEYS).toHaveLength(24);
    expect(SESSION_COLUMN_GROUPS[2]?.keys).toEqual(['site_name', 'city', 'plaque', 'dor', 'vendor', 'site_type', 'arcep_category', 'height', 'azimuth']);
  });
  it('shows all selected columns and restores defaults with empty choices', () => {
    const all = Object.fromEntries(['num', ...SESSION_EXTRA_KEYS].map(key => [key, true]));
    for (const key of SESSION_EXTRA_KEYS) expect(columnIsVisible(key, ['num'], all)).toBe(true);
    expect(columnIsVisible('amf_id', ['num'], {})).toBe(false);
    expect(columnIsVisible('num', ['num'], { num: false })).toBe(false);
  });
  it('never invents values for missing API keys and preserves explicit zero', () => {
    for (const key of SESSION_COLUMN_GROUPS.flatMap(group => [...group.keys])) expect(sessionColumnValue({}, key)).toBe('—');
    expect(sessionColumnValue({ handover_count: 0 }, 'handover_count')).toBe(0);
    expect(sessionColumnValue({ core_type: '5GC', site_name: 'Site A' }, 'core_type')).toBe('5GC');
    expect(sessionColumnValue({ height: null }, 'height')).toBe('—');
  });
  it('persists and reads choices in browser storage', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
    saveColumnVisibility(storage, { amf_id: true, cell: false });
    expect(readColumnVisibility(storage)).toEqual({ amf_id: true, cell: false });
    expect(data.has(SESSION_COLUMN_PREFERENCE_KEY)).toBe(true);
  });
  it('tolerates unavailable storage and malformed preferences', () => {
    expect(readColumnVisibility({ getItem: () => { throw Error('blocked'); } })).toEqual({});
    expect(() => saveColumnVisibility({ setItem: () => { throw Error('blocked'); } }, {})).not.toThrow();
    expect(readColumnVisibility({ getItem: () => '{' })).toEqual({});
    expect(readColumnVisibility({ getItem: () => '{"amf_id":true,"city":"fake"}' })).toEqual({ amf_id: true });
  });
});
