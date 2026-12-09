import { describe, expect, it } from 'vitest';
import { attributeCellText, attributeCellTitle, attributeColumnKey, attributeColumnTitle, attributeOptions, attributeValuesBySession, withAttributeColumn, withoutAttributeColumn, type AttributeState } from './session-attributes';
import { readAttributeColumns, readColumnVisibility, saveColumnVisibility } from './session-columns';

const column = { interface: 'N2', protocol: 'NGAP', message: 'InitialUEMessage', param_path: 'cause.radio' };
const catalog = { protocol_tree: [
  { interface: 'N2', protocols: [{ protocol: 'NGAP', messages: [{ message: 'InitialUEMessage', detail: { occurrences: 3, params: [{ param_path: 'cause.radio' }, { param_path: 'tai.tac' }] } }] }] },
  { interface: 'S1-MME', protocols: [{ protocol: 'S1AP', messages: [{ message: 'Attach', detail: { occurrences: 1, params: [{ param_path: 'plmn' }] } }] }] },
] };
const ready = (data: unknown): AttributeState => ({ status: 'ready', values: attributeValuesBySession(data) });

describe('Sessions attribute columns', () => {
  it('fills the four cascading lists from protocol_tree only', () => {
    expect(attributeOptions(catalog, {})).toEqual({ interfaces: ['N2', 'S1-MME'], protocols: [], messages: [], attributes: [] });
    expect(attributeOptions(catalog, { interface: 'N2', protocol: 'NGAP', message: 'InitialUEMessage' }).attributes).toEqual(['cause.radio', 'tai.tac']);
    expect(attributeOptions(catalog, { interface: 'S1-MME' }).protocols).toEqual(['S1AP']);
    expect(attributeOptions(undefined, {}).interfaces).toEqual([]);
  });
  it('titles a column « Message · Attribut »', () => {
    expect(attributeColumnTitle(column)).toBe('InitialUEMessage · cause.radio');
  });
  it('joins values with a comma, adds +N from distinct_total only when truncated, and — without a value', () => {
    const state = ready({ s1: { values: ['a', 'b', 'c', 'd', 'e'], distinct_total: 8, occurrences: 23, truncated: true }, s2: { values: [0], distinct_total: 4, occurrences: 9, truncated: false }, s3: { values: [], distinct_total: 0, occurrences: 0, truncated: false } });
    expect(attributeCellText(state, 's1')).toBe('a, b, c, d, e +3');
    expect(attributeCellText(state, 's2')).toBe('0');
    expect(attributeCellText(state, 's3')).toBe('—');
    expect(attributeCellText(state, 'absent')).toBe('—');
  });
  it('shows occurrences in the tooltip only and never uses them for N', () => {
    const state = ready({ s1: { values: ['a'], occurrences: 23, truncated: true } });
    expect(attributeCellText(state, 's1')).toBe('a +…');
    expect(attributeCellTitle(state, 's1')).toBe('a +… · 23 occurrences');
    expect(attributeCellTitle(state, 'absent')).toBe('—');
  });
  it('shows « attribut non affichable » for ATTRIBUTE_NOT_DISPLAYABLE', () => {
    expect(attributeCellText({ status: 'not-displayable', values: {} }, 's1')).toBe('attribut non affichable');
  });
  it('adds without duplicates, removes, and is stored with the other columns', () => {
    const columns = withAttributeColumn(withAttributeColumn([], column), column);
    expect(columns).toHaveLength(1);
    const store = new Map<string, string>();
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
    saveColumnVisibility(storage, { core_type: true }, columns);
    expect(store.size).toBe(1);
    expect(readColumnVisibility(storage)).toEqual({ core_type: true });
    expect(readAttributeColumns(storage)).toEqual([column]);
    expect(withoutAttributeColumn(columns, attributeColumnKey(column))).toEqual([]);
    store.set([...store.keys()][0] ?? '', '{"@attributes":[{"interface":"N2"},3]}');
    expect(readAttributeColumns(storage)).toEqual([]);
  });
});
