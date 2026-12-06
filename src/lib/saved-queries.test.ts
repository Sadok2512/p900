import { describe, expect, it } from 'vitest';
import { loadSavedQueries, normalizeSavedQueries, SAVED_QUERIES_KEY } from './saved-queries';

describe('saved queries storage', () => {
  it.each([null, {}, 'invalid', 42])('fails closed when the root is not an array: %j', value => {
    expect(normalizeSavedQueries(value)).toEqual([]);
  });

  it('drops malformed entries and redacts sensitive values', () => {
    const sensitive = ['001', '01', '012', '345', '6789'].join('');
    expect(normalizeSavedQueries([
      { n: 'valide', c: [['subscriber', sensitive, '=']] },
      { n: 'conditions invalides', c: {} },
      null,
    ])).toEqual([{ n: 'valide', c: [['subscriber', 'masqué', '=']] }]);
  });

  it('fails closed when stored JSON is invalid', () => {
    const storage = { getItem: (key: string) => key === SAVED_QUERIES_KEY ? '{' : null };
    expect(loadSavedQueries(storage)).toEqual([]);
  });
});

// Shapes based on the write paths in 21f5544, 9b7e375 and 6a6008b,
// with the omissions observed in legacy browser storage.
const criterion = ['Message', 'InitialUEMessage', '=', 'N2', 'Message', '', 'NGAP', ''];
const historical = [
  ['2.8.19', {n:'LTE historique',g:'Parcourir',p:'',c:[['RAT','LTE','=']],draft:{tpl:'Parcourir',scope:'',join:'ET'},last:"à l'instant",r:'—',fav:false}],
  ['2.9.3', {n:'NGAP enregistré',g:'Parcourir',p:'',c:[criterion],draft:{tpl:'Parcourir',rat:'5G SA',period:'24 h',nodes:['AMF']},owner:'me',fav:true}],
  ['2.10.30', {n:'Filtre NSA',g:'Parcourir',p:'',desc:'Contrôle',c:[criterion],draft:{rat:'5G NSA',join:'OU',periodMode:'period',period:'15 min',interfaces:['N2'],customColumns:[]},owner:'me'}],
] as const;

it.each(historical)('restores an incomplete %s stored query without changing its criteria', (version, fixture) => {
  const damagedDraft = { ...fixture, n: 'Brouillon illisible', draft: { ...fixture.draft, rat: {unexpected:true} } };
  const brokenCondition = { ...fixture, n: 'Critère illisible', c: [['Message', {unexpected:true}]] };
  const storage = { getItem: () => JSON.stringify([damagedDraft, fixture, brokenCondition]) };
  expect(loadSavedQueries(storage)).toEqual([
    expect.objectContaining({n:fixture.n,c:fixture.c,draft:expect.objectContaining({
      name:fixture.n,conds:fixture.c,procs:[],results:[],periodMode:'period',
      rat:version==='2.8.19'?'LTE':(fixture.draft as Record<string,unknown>)['rat'],
      join:version==='2.10.30'?'OU':'ET',
      period:version==='2.8.19'?'1 h':(fixture.draft as Record<string,unknown>)['period'],
    })}),
  ]);
});

it('masks short identities in both condition sets', () => {
  const value = ['12', '34'].join('');
  const [query] = normalizeSavedQueries([{n:'Abonné',c:[['TMSI',value]],draft:{conds:[['TMSI',value]]}}]);
  expect(query?.c).toEqual([['TMSI','masqué']]);
  expect(query?.['draft']).toMatchObject({conds:[['TMSI','masqué']]});
});
