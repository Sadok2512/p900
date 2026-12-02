import { describe, expect, it } from 'vitest';
import { LIVE_TRACE_DURATION_S, ladderNodes, liveTechnology, showsUncertainLink } from './live-ladder';

// 2.8.19 (cœur OIRAN-POLARIS #13 7359127817 A) — trace live réelle de Sadok,
// 02/12 21:17Z : 52 messages 5G affichés en colonnes LTE, sans flèche, avec
// « N2 ·? » sur chaque ligne. Fixture sans identité : interfaces et noms de
// fonctions réseau seulement.
const FIVE_G_TRACE = [
  { ifc: 'N2', from: 'gNB', to: 'AMF' },
  { ifc: 'SBI', from: 'AMF', to: 'AUSF' },
  { ifc: 'SBI', from: 'AUSF', to: 'UDM' },
  { ifc: 'N2', from: 'AMF', to: 'gNB' },
  { ifc: 'SBI', from: 'AMF', to: 'NRF' },
  { ifc: 'N4', from: 'SMF', to: '10.45.0.9' },
];

describe('trace live : Ladder', () => {
  it('a 5G trace is never drawn as LTE, whatever the last ue_info said', () => {
    // L'API (Analyzer ≤ 2.27.0) annonce LTE pour un ue_info émis sur SBI.
    expect(liveTechnology('LTE', FIVE_G_TRACE)).toBe('5G');
    expect(liveTechnology('LTE', [{ ifc: 'S1-MME' }, { ifc: 'S11' }])).toBe('LTE');
    expect(liveTechnology('5G', [])).toBe('5G');
    expect(liveTechnology(undefined, [])).toBe('5G');
  });

  it('every message endpoint has a column: none is placed at index -1', () => {
    const nodes = ladderNodes(['UE', 'gNB', 'AMF', 'AUSF', 'UDM', 'SMF', 'UPF'], FIVE_G_TRACE);
    for (const m of FIVE_G_TRACE) {
      expect(nodes.indexOf(m.from)).toBeGreaterThanOrEqual(0);
      expect(nodes.indexOf(m.to)).toBeGreaterThanOrEqual(0);
    }
    // Les colonnes connues gardent leur ordre ; les inconnues s'ajoutent à droite.
    expect(nodes.slice(0, 7)).toEqual(['UE', 'gNB', 'AMF', 'AUSF', 'UDM', 'SMF', 'UPF']);
    expect(nodes.slice(7)).toEqual(['NRF', '10.45.0.9']);
  });

  it('a live message is not marked « ·? »; an open demo link still is', () => {
    expect(showsUncertainLink('LIVE')).toBe(false);
    expect(showsUncertainLink('EXACT')).toBe(false);
    expect(showsUncertainLink('OUVERT')).toBe(true);
  });

  it('a trace is opened for 60 minutes, the API ceiling (3600 s)', () => {
    expect(LIVE_TRACE_DURATION_S).toBe(3600);
  });
});
