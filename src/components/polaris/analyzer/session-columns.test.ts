import { describe, expect, it } from 'vitest';
import { SESSION_COLUMN_GROUPS, SESSION_EXTRA_KEYS, SESSION_COLUMN_PREFERENCE_KEY, sessionColumnValue, columnIsVisible, readColumnVisibility, saveColumnVisibility, EMPTY_COLUMN_CONFIG, LEGACY_COLUMN_LAYOUT_KEY, LEGACY_HIDDEN_COLUMNS_KEY, adoptProtocolColumns, migrateLegacyColumnStorage, parseColumnConfig, pinnedColumns, readColumnConfig, saveColumnConfig, togglePinned } from './session-columns';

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

describe('colonnes figées, reprise de l\'ancien panneau et colonnes de protocole', () => {
  const memory = (initial: Record<string, string>) => {
    const data = new Map(Object.entries(initial));
    return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, removeItem: (key: string) => { data.delete(key); } };
  };
  it('fige Début et Abonné tant que rien n\'est choisi, puis suit le choix', () => {
    expect(pinnedColumns(EMPTY_COLUMN_CONFIG)).toEqual(['start', 'sub']);
    expect(togglePinned(EMPTY_COLUMN_CONFIG, 'rat')).toEqual(['start', 'sub', 'rat']);
    expect(togglePinned({ pinned: ['start', 'rat'] }, 'start')).toEqual(['rat']);
    expect(pinnedColumns({ pinned: [] })).toEqual([]);
  });
  it('garde les colonnes figées dans la préférence du navigateur et dans le brouillon', () => {
    const storage = memory({});
    saveColumnConfig(storage, { ...EMPTY_COLUMN_CONFIG, pinned: ['rat'] });
    expect(readColumnConfig(storage).pinned).toEqual(['rat']);
    expect(parseColumnConfig({ pinned: ['rat', 3] }).pinned).toEqual(['rat']);
    expect(parseColumnConfig({}).pinned).toBeNull();
  });
  it('reprend ordre, colonnes figées et colonnes masquées de l\'ancien panneau, puis efface ses clés', () => {
    const storage = memory({
      [LEGACY_COLUMN_LAYOUT_KEY]: JSON.stringify({ order: ['rat', 'start', 'protocol:a|b|c|d|last'], pinned: ['start', 'rat'], hidden: ['dur'] }),
      [LEGACY_HIDDEN_COLUMNS_KEY]: JSON.stringify(['msgs']),
    });
    expect(migrateLegacyColumnStorage(storage)).toBe(true);
    expect(readColumnConfig(storage)).toEqual({ visibility: { dur: false, msgs: false }, order: ['rat', 'start', 'attr:a|b|c|d|last'], pinned: ['start', 'rat'], attributes: [] });
    expect(storage.data.has(LEGACY_COLUMN_LAYOUT_KEY)).toBe(false);
    expect(storage.data.has(LEGACY_HIDDEN_COLUMNS_KEY)).toBe(false);
    expect(migrateLegacyColumnStorage(storage)).toBe(false);
  });
  it('ne remplace pas un choix déjà fait dans le nouveau menu', () => {
    const storage = memory({
      [SESSION_COLUMN_PREFERENCE_KEY]: JSON.stringify({ dur: true, '@order': ['sub'], '@pinned': ['sub'] }),
      [LEGACY_COLUMN_LAYOUT_KEY]: JSON.stringify({ order: ['rat'], pinned: ['rat'], hidden: ['dur', 'msgs'] }),
    });
    migrateLegacyColumnStorage(storage);
    expect(readColumnConfig(storage)).toEqual({ visibility: { dur: true, msgs: false }, order: ['sub'], pinned: ['sub'], attributes: [] });
  });
  it('garde les anciennes clés quand le navigateur refuse l\'écriture', () => {
    const storage = memory({ [LEGACY_HIDDEN_COLUMNS_KEY]: JSON.stringify(['msgs']) });
    const blocked = { ...storage, setItem: () => { throw new Error('quota'); } };
    expect(migrateLegacyColumnStorage(blocked)).toBe(false);
    expect(storage.data.has(LEGACY_HIDDEN_COLUMNS_KEY)).toBe(true);
  });
  it('convertit une colonne de protocole en colonne d\'attribut, sans doublon', () => {
    const source = { interface: 'N2', protocol: 'NGAP', message: 'InitialUEMessage', param_path: 'cause' };
    const legacy = { ...source, id: 'N2|NGAP|InitialUEMessage|cause|first', label: 'N2: NGAP · cause', mode: 'first' };
    const adopted = adoptProtocolColumns({ ...EMPTY_COLUMN_CONFIG, order: ['start', `protocol:${legacy.id}`], pinned: [`protocol:${legacy.id}`], visibility: { [`protocol:${legacy.id}`]: false } }, [legacy]);
    expect(adopted.attributes).toEqual([{ ...source, id: legacy.id, name: 'N2: NGAP · cause', occurrence: 'first', format: 'decoded' }]);
    expect(adopted.order).toEqual(['start', `attr:${legacy.id}`]);
    expect(adopted.pinned).toEqual([`attr:${legacy.id}`]);
    expect(adopted.visibility).toEqual({ [`attr:${legacy.id}`]: false });
    const existing = { ...source, id: 'x1', name: 'Cause', occurrence: 'first' as const, format: 'raw' as const };
    expect(adoptProtocolColumns({ ...EMPTY_COLUMN_CONFIG, attributes: [existing] }, [legacy]).attributes).toEqual([existing]);
    expect(adoptProtocolColumns({ ...EMPTY_COLUMN_CONFIG, attributes: [existing] }, [{ ...legacy, mode: 'last' }]).attributes).toHaveLength(2);
    expect(adoptProtocolColumns(EMPTY_COLUMN_CONFIG, [{ label: 'incomplète' }]).attributes).toEqual([]);
  });
});
