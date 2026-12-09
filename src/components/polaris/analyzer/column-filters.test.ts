import { describe, expect, it } from 'vitest';
import { cellFilter, distinctValues, filterRows, filterSummary, inferFilterType, matchesFilter, normalizeRaw, parseUtcInput, pruneFilters, utcInputValue, validFilter, withFilter, type ColumnFilters, type RawValue } from './column-filters';

type Row = { id: string; rat: string | null; res: string | null; dur: number | null; imsi: string | null; ifaces: string[]; attr?: string[] };
const rows: Row[] = [
  { id: 'a', rat: '5G SA', res: 'FAILED', dur: 456, imsi: null, ifaces: ['N1', 'N2'] },
  { id: 'b', rat: '5G SA', res: 'SUCCESS', dur: 30_700, imsi: '001010000000000', ifaces: ['N2'] },
  { id: 'c', rat: 'LTE', res: 'FAILED', dur: 67_000, imsi: '001010000000011', ifaces: ['S1-MME'] },
  { id: 'd', rat: '5G NSA', res: null, dur: 0, imsi: '001010000000000', ifaces: [] },
];
const rawOf = (row: Row, column: string): RawValue | undefined => column === 'attr' ? (row.attr === undefined ? undefined : normalizeRaw(row.attr)) : normalizeRaw((row as unknown as Record<string, unknown>)[column]);
const ids = (filters: ColumnFilters) => filterRows(rows, filters, rawOf).rows.map(row => row.id);

describe('column filters', () => {
  it('combines different columns with AND and several values of one column with OR', () => {
    expect(ids({ rat: { type: 'category', op: 'in', values: ['LTE', '5G SA'] } })).toEqual(['a', 'b', 'c']);
    expect(ids({ rat: { type: 'category', op: 'in', values: ['LTE', '5G SA'] }, res: { type: 'category', op: 'in', values: ['FAILED'] } })).toEqual(['a', 'c']);
    expect(ids({ rat: { type: 'category', op: 'in', values: ['5G SA'] }, res: { type: 'category', op: 'in', values: ['FAILED'] }, dur: { type: 'number', op: 'gt', value: 500 } })).toEqual([]);
  });
  it('compares numbers by value and converts duration units to milliseconds', () => {
    expect(ids({ dur: { type: 'number', op: 'gt', value: 0.5 * 1_000, unit: 's' } })).toEqual(['b', 'c']);
    expect(ids({ dur: { type: 'number', op: 'between', value: 0, value2: 456 } })).toEqual(['a', 'd']);
    expect(ids({ dur: { type: 'number', op: 'eq', value: 0 } })).toEqual(['d']);
  });
  it('keeps identifiers as strings with their leading zeros', () => {
    expect(ids({ imsi: { type: 'text', op: 'eq', value: '001010000000000' } })).toEqual(['b', 'd']);
    expect(ids({ imsi: { type: 'text', op: 'eq', value: '1010000000000' } })).toEqual([]);
    expect(ids({ imsi: { type: 'text', op: 'ends', value: '11' } })).toEqual(['c']);
    expect(ids({ imsi: { type: 'text', op: 'not_contains', value: '0011' } })).toEqual(['b', 'd']);
  });
  it('distinguishes a missing value from zero and never reads the dash as a value', () => {
    expect(normalizeRaw('—')).toBeNull();
    expect(normalizeRaw(0)).toBe(0);
    expect(normalizeRaw(false)).toBe(false);
    expect(ids({ imsi: { type: 'text', op: 'empty', value: '' } })).toEqual(['a']);
    expect(ids({ res: { type: 'category', op: 'in', values: [null] } })).toEqual(['d']);
    expect(ids({ res: { type: 'category', op: 'not_in', values: ['FAILED'] } })).toEqual(['b', 'd']);
    expect(ids({ dur: { type: 'number', op: 'not_empty', value: 0 } })).toEqual(['a', 'b', 'c', 'd']);
  });
  it('matches a multi-valued cell when any value matches, and excludes it when one does', () => {
    expect(ids({ ifaces: { type: 'category', op: 'in', values: ['N2'] } })).toEqual(['a', 'b']);
    expect(ids({ ifaces: { type: 'category', op: 'not_in', values: ['N1'] } })).toEqual(['b', 'c', 'd']);
  });
  it('builds the filter of a cell from its complete value and replaces the filter of that column only', () => {
    expect(cellFilter('category', '5G SA')).toEqual({ type: 'category', op: 'in', values: ['5G SA'] });
    expect(cellFilter('text', '001010000000000', true)).toEqual({ type: 'text', op: 'ne', value: '001010000000000' });
    expect(cellFilter('number', 456, false, 'ms')).toEqual({ type: 'number', op: 'eq', value: 456, unit: 'ms' });
    expect(cellFilter('text', null)).toEqual({ type: 'text', op: 'empty', value: '' });
    expect(cellFilter('category', null, true)).toEqual({ type: 'category', op: 'not_in', values: [null] });
    const filters = withFilter({ res: { type: 'category', op: 'in', values: ['FAILED'] }, rat: { type: 'category', op: 'in', values: ['LTE'] } }, 'rat', cellFilter('category', '5G SA'));
    expect(filters).toEqual({ res: { type: 'category', op: 'in', values: ['FAILED'] }, rat: { type: 'category', op: 'in', values: ['5G SA'] } });
    expect(withFilter(filters, 'rat', null)).toEqual({ res: { type: 'category', op: 'in', values: ['FAILED'] } });
  });
  it('ignores an incomplete filter and drops the filter of a deleted column', () => {
    expect(validFilter({ type: 'text', op: 'contains', value: '' })).toBe(false);
    expect(validFilter({ type: 'number', op: 'between', value: 5, value2: 1 })).toBe(false);
    expect(validFilter({ type: 'category', op: 'in', values: [] })).toBe(false);
    expect(ids({ imsi: { type: 'text', op: 'contains', value: '' } })).toEqual(['a', 'b', 'c', 'd']);
    expect(pruneFilters({ 'attr:x': { type: 'text', op: 'eq', value: '1' }, rat: { type: 'category', op: 'in', values: ['LTE'] } }, ['rat'])).toEqual({ rat: { type: 'category', op: 'in', values: ['LTE'] } });
  });
  it('sets aside rows whose value is not known yet instead of assuming they match', () => {
    const partial = rows.map((row, index) => index < 2 ? { ...row, attr: ['mo-Signalling'] } : row);
    const result = filterRows(partial, { attr: { type: 'category', op: 'in', values: ['mo-Signalling'] } }, rawOf);
    expect(result.rows.map(row => row.id)).toEqual(['a', 'b']);
    expect(result.pending).toBe(2);
  });
  it('lists the values actually present and infers a type from them', () => {
    expect(distinctValues(rows, row => rawOf(row, 'rat'))).toEqual({ missing: 0, values: [{ value: '5G SA', count: 2 }, { value: '5G NSA', count: 1 }, { value: 'LTE', count: 1 }] });
    expect(distinctValues(rows, row => rawOf(row, 'res')).missing).toBe(1);
    expect(inferFilterType(rows.map(row => rawOf(row, 'dur')))).toBe('number');
    expect(inferFilterType(rows.map(row => rawOf(row, 'rat')))).toBe('category');
    expect(inferFilterType(rows.map(row => rawOf(row, 'imsi')), 1)).toBe('text');
    expect(inferFilterType([true, false, null])).toBe('boolean');
  });
  it('summarises a filter and reads UTC dates to the millisecond', () => {
    const plain = (value: unknown) => String(value);
    expect(filterSummary('RAT', { type: 'category', op: 'in', values: ['5G SA'] }, plain)).toBe('RAT = 5G SA');
    expect(filterSummary('Durée', { type: 'number', op: 'gt', value: 500, unit: 'ms' }, plain)).toBe('Durée > 500 ms');
    expect(filterSummary('Durée', { type: 'number', op: 'gt', value: 30_000, unit: 's' }, plain)).toBe('Durée > 30 s');
    expect(filterSummary('Cause', { type: 'text', op: 'empty', value: '' }, plain)).toBe('Cause vide');
    expect(filterSummary('Cause', { type: 'text', op: 'not_empty', value: '' }, plain)).toBe('Cause non vide');
    expect(filterSummary('RAT', { type: 'category', op: 'not_in', values: ['LTE', null] }, plain)).toBe('RAT ≠ LTE ou (vide)');
    const ms = Date.UTC(2026, 11, 9, 14, 37, 29, 582);
    expect(utcInputValue(ms)).toBe('2026-12-09T14:37:29.582');
    expect(parseUtcInput('2026-12-09T14:37:29.582')).toBe(ms);
    expect(matchesFilter({ type: 'date', op: 'after', value: ms }, ms + 1)).toBe(true);
    expect(matchesFilter({ type: 'date', op: 'eq', value: ms }, ms)).toBe(true);
  });
});
