import { describe, expect, it } from 'vitest';
import { attributeCondition, attributeCriterionValues, attributeFilterDraft, attributeSuggestions, attributeCell, attributeCellText, attributeCellTitle, attributeColumnKey, attributeFieldText, attributeFieldsBySession, attributeValuesBySession, duplicateAttributeColumn, formatsFor, isAttributeContainer, moveKey, normalizeAttributeColumn, occurrenceSupported, placeAfter, withAttributeColumn, withoutAttributeColumn, publicationRetryDelayMs, retryPublication, type AttributeColumn, type AttributeState } from './session-attributes';
import { hideAllColumns, parseColumnConfig, readAttributeColumns, readColumnConfig, readColumnVisibility, saveColumnConfig, saveColumnVisibility, showAllColumns } from './session-columns';

const source = { interface: 'N2', protocol: 'NGAP', message: 'InitialUEMessage', param_path: 'cause.radio' };
const column: AttributeColumn = { ...source, id: 'c1', name: 'Cause radio', occurrence: 'distinct', format: 'decoded' };
const ready = (data: unknown): AttributeState => ({ status: 'ready', values: attributeValuesBySession(data) });
const memory = () => {
  const store = new Map<string, string>();
  return { store, storage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } } };
};

describe('Sessions attribute columns', () => {
  it('identifies a column by its own id, never by its display name', () => {
    expect(attributeColumnKey(column)).toBe('attr:c1');
    const renamed = { ...column, name: 'Autre nom' };
    expect(attributeColumnKey(renamed)).toBe('attr:c1');
  });
  it('reads a column stored before names and occurrences existed without changing its key or title', () => {
    expect(normalizeAttributeColumn(source)).toEqual({ ...source, id: 'N2|NGAP|InitialUEMessage|cause.radio', name: 'InitialUEMessage · cause.radio', occurrence: 'distinct', format: 'decoded' });
    expect(normalizeAttributeColumn({ interface: 'N2' })).toBeNull();
    expect(normalizeAttributeColumn({ ...column, occurrence: 'median', format: 'hex' })).toMatchObject({ occurrence: 'distinct', format: 'decoded' });
  });
  it('joins distinct values with « , », adds « +N » from distinct_total only when truncated, and « — » without value', () => {
    const state = ready({ s1: { values: ['a', 'b'], distinct_total: 5, occurrences: 23, truncated: true }, s2: { values: ['c'], distinct_total: 9, occurrences: 4, truncated: false }, s3: { values: [], distinct_total: 0, occurrences: 0, truncated: false } });
    expect(attributeCellText(state, 's1')).toBe('a, b +3');
    expect(attributeCellText(state, 's2')).toBe('c');
    expect(attributeCellText(state, 's3')).toBe('—');
    expect(attributeCellText(state, 'absent')).toBe('—');
    expect(attributeCellTitle(state, 's1')).toBe('a, b +3 · 23 occurrences');
    expect(attributeCell(column, state, 's1')).toEqual({ text: 'a, b +3', title: 'a, b +3 · 23 occurrences', reason: 'value' });
    expect(attributeCell(column, state, 'absent').reason).toBe('no-value');
  });
  it('counts occurrences from the served field, keeps a real zero and never turns a missing session into zero', () => {
    const count: AttributeColumn = { ...column, occurrence: 'count' };
    const state = ready({ s1: { values: ['a'], distinct_total: 1, occurrences: 23, truncated: false }, s2: { values: [], distinct_total: 0, occurrences: 0, truncated: false } });
    expect(attributeCell(count, state, 's1').text).toBe('23');
    expect(attributeCell(count, state, 's2')).toMatchObject({ text: '0', reason: 'value' });
    expect(attributeCell(count, state, 'absent')).toMatchObject({ text: '—', reason: 'no-value' });
  });
  it('shows first and last occurrences in the chosen format without inventing a label', () => {
    const fields = attributeFieldsBySession([{ session_id: 's1', fields: [{ value: 3, label: 'mo-Signalling' }] }, { session_id: 's2', fields: [{ value: 0 }] }, { session_id: 's3', fields: [{ value: null }] }]);
    const state: AttributeState = { status: 'ready', values: {}, fields };
    const first: AttributeColumn = { ...column, occurrence: 'first' };
    expect(attributeCell({ ...first, format: 'decoded' }, state, 's1').text).toBe('mo-Signalling');
    expect(attributeCell({ ...first, format: 'raw' }, state, 's1').text).toBe('3');
    expect(attributeCell({ ...first, format: 'both' }, state, 's1').text).toBe('3 — mo-Signalling');
    expect(attributeCell({ ...first, format: 'both' }, state, 's2')).toMatchObject({ text: '0', reason: 'value' });
    expect(attributeCell(first, state, 's3').reason).toBe('no-value');
    expect(attributeFieldText(undefined, 'decoded')).toBe('');
  });
  it('tells pending, refused, unsupported and failed extractions apart', () => {
    expect(attributeCell(column, undefined, 's1').reason).toBe('pending');
    expect(attributeCell(column, { status: 'not-displayable', values: {} }, 's1')).toMatchObject({ text: 'attribut non affichable', reason: 'unsupported' });
    expect(attributeCell(column, { status: 'unsupported', values: {} }, 's1')).toMatchObject({ text: '—', reason: 'unsupported' });
    expect(attributeCell(column, { status: 'error', values: {} }, 's1').reason).toBe('error');
  });
  it('disables first and last occurrence without the columns endpoint and offers formats only where the lab serves a label', () => {
    expect(['first', 'last', 'distinct', 'count'].map(mode => occurrenceSupported(mode as AttributeColumn['occurrence'], false))).toEqual([false, false, true, true]);
    expect(occurrenceSupported('first', true)).toBe(true);
    expect(formatsFor('last')).toEqual(['decoded', 'raw', 'both']);
    expect(formatsFor('distinct')).toEqual([]);
    expect(formatsFor('count')).toEqual([]);
  });
  it('refuses a structural container as a value', () => {
    const paths = ['Cause', 'Cause/radioNetwork', 'UserLocation'];
    expect(isAttributeContainer('Cause', paths)).toBe(true);
    expect(isAttributeContainer('Cause/radioNetwork', paths)).toBe(false);
    expect(isAttributeContainer('UserLocation', paths)).toBe(false);
  });
  it('edits in place, duplicates an independent copy after the original, and deletes only the definition', () => {
    const second: AttributeColumn = { ...column, id: 'c2', name: 'Autre' };
    const columns = withAttributeColumn(withAttributeColumn([], column), second);
    expect(withAttributeColumn(columns, { ...column, name: 'Renommée' }).map(item => item.name)).toEqual(['Renommée', 'Autre']);
    const copied = duplicateAttributeColumn(columns, 'attr:c1', 'c3');
    expect(copied.map(item => [item.id, item.name])).toEqual([['c1', 'Cause radio'], ['c3', 'Cause radio (copie)'], ['c2', 'Autre']]);
    expect(copied[1]).toMatchObject(source);
    expect(withoutAttributeColumn(copied, 'attr:c1').map(item => item.id)).toEqual(['c3', 'c2']);
  });
  it('places a column after another or at the end, and reorders by drag', () => {
    expect(placeAfter(['a', 'b', 'c'], 'x', 'a')).toEqual(['a', 'x', 'b', 'c']);
    expect(placeAfter(['a', 'b', 'c'], 'x', null)).toEqual(['a', 'b', 'c', 'x']);
    expect(placeAfter(['a', 'x', 'b'], 'x', 'gone')).toEqual(['a', 'b', 'x']);
    expect(moveKey(['a', 'b', 'c', 'd'], 'a', 'c')).toEqual(['b', 'c', 'a', 'd']);
    expect(moveKey(['a', 'b', 'c', 'd'], 'd', 'b')).toEqual(['a', 'd', 'b', 'c']);
    expect(moveKey(['a', 'b'], 'a', 'missing')).toEqual(['a', 'b']);
  });
  it('stores visibility, order and definitions together, per query or in the browser', () => {
    const { store, storage } = memory();
    const config = { visibility: { core_type: true, 'attr:c1': false }, order: ['start', 'attr:c1', 'sub'], attributes: [column], pinned: null };
    saveColumnConfig(storage, config);
    expect(store.size).toBe(1);
    expect(readColumnConfig(storage)).toEqual(config);
    expect(readColumnVisibility(storage)).toEqual(config.visibility);
    expect(parseColumnConfig(JSON.parse(JSON.stringify(config)))).toEqual(config);
    expect(parseColumnConfig({ visibility: { a: 'yes' }, order: [1, 'b'], attributes: [{ interface: 'N2' }, 3] })).toEqual({ visibility: {}, order: ['b'], attributes: [], pinned: null });
    expect(parseColumnConfig(undefined)).toEqual({ visibility: {}, order: [], attributes: [], pinned: null });
  });
  it('still reads a preference saved by the previous version', () => {
    const { store, storage } = memory();
    saveColumnVisibility(storage, { core_type: true }, []);
    store.set([...store.keys()][0] ?? '', JSON.stringify({ core_type: true, '@attributes': [source] }));
    expect(readAttributeColumns(storage)).toEqual([normalizeAttributeColumn(source)]);
    expect(readColumnConfig(storage).order).toEqual([]);
  });
  it('keeps mandatory columns when hiding all and leaves definitions alone', () => {
    expect(hideAllColumns(['start', 'sub', 'cell', 'attr:c1'], ['start', 'sub'])).toEqual({ cell: false, 'attr:c1': false });
    expect(showAllColumns(['a', 'b'])).toEqual({ a: true, b: true });
  });
  it('turns an attribute column filter into the « Paramètre » criterion of the protocol tab, with raw values', () => {
    expect(attributeCondition(column, 'mo-Data')).toEqual(['Paramètre', 'InitialUEMessage', '=', 'N2', 'Paramètre', 'cause.radio', 'NGAP', 'mo-Data']);
    const state = ready({ s1: { values: ['mo-Data'], distinct_total: 1 }, s2: { values: [{ value: 3, label: 'mo-Signalling' }, 'mo-Data'], distinct_total: 2 }, s3: { values: [] } });
    expect(attributeCriterionValues(column, state, 's2')).toEqual([{ value: '3', label: 'mo-Signalling' }, { value: 'mo-Data', label: 'mo-Data' }]);
    expect(attributeCriterionValues(column, state, 's3')).toEqual([]);
    expect(attributeCriterionValues({ ...column, occurrence: 'count' }, state, 's1')).toEqual([]);
    // Valeurs proposées : celles de la page affichée seulement, au plus `limit`.
    expect(attributeSuggestions(column, state, ['s1', 's2', 's3'])).toEqual([{ value: 'mo-Data', label: 'mo-Data', count: 2 }, { value: '3', label: 'mo-Signalling', count: 1 }]);
    expect(attributeSuggestions(column, state, ['s1', 's2'], 1)).toHaveLength(1);
    expect(attributeSuggestions(column, undefined, ['s1'])).toEqual([]);
  });
  it('adds the criterion with AND to the query criteria and never rewrites the original draft', () => {
    const added = [attributeCondition(column, 'mo-Data')];
    const draft = { conds: [['Message', 'Registration Request', '=', 'N1']], join: 'ET', rat: '5G SA' };
    expect(attributeFilterDraft(draft, added)).toEqual({ ...draft, conds: [...draft.conds, ...added], join: 'ET' });
    expect(draft.conds).toHaveLength(1);
    // Non exprimable dans un seul corps : seuls périmètre et période sont repris, l'appelant garde l'intersection.
    expect(attributeFilterDraft({ ...draft, join: 'OU' }, added)).toEqual({ ...draft, conds: added, join: 'ET' });
    expect(attributeFilterDraft(draft, added, true).conds).toEqual(added);
    expect(attributeFilterDraft({ ...draft, conds: [attributeCondition(column, 'mt-Access')] }, added).conds).toEqual(added);
  });
});

describe('lab en publication pendant la lecture d\'une colonne', () => {
  const busy = { code: 'HEAVY_WORK_IN_PROGRESS', retryAfterSeconds: 5 };
  it('réessaie trois fois, pas plus, et jamais pour une autre erreur', () => {
    expect([0, 1, 2, 3].map(count => retryPublication(count, busy))).toEqual([true, true, true, false]);
    expect(retryPublication(0, { code: 'HTTP_ERROR' })).toBe(false);
  });
  it('espace les essais sans jamais devancer le délai du lab', () => {
    expect([0, 1, 2].map(attempt => publicationRetryDelayMs(attempt, busy))).toEqual([5_000, 10_000, 20_000]);
    expect(publicationRetryDelayMs(0, { code: 'HEAVY_WORK_IN_PROGRESS', retryAfterSeconds: 30 })).toBe(30_000);
    expect(publicationRetryDelayMs(9, busy)).toBe(60_000);
  });
  it('affiche « Publication en cours » au lieu d\'une valeur', () => {
    expect(attributeCellText({ status: 'error', busy: true, values: {} }, 's1')).toBe('Publication en cours');
    expect(attributeCellText({ status: 'error', values: {} }, 's1')).toBe('Non disponible');
  });
});
