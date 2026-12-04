import { describe, expect, it } from 'vitest';
import { ladderLabel, ladderLabelSpace } from './ladder-label';
import { LAYOUT_DEFAULTS, LAYOUT_KEY, ladderShare, loadLayout } from './layout';
import { cellFromTree } from './ie-tree';

// 2.9.1 (cœur OIRAN-POLARIS #13 7390174712) — revue UI de Sadok : Ladder P0,
// disposition, Informations UE.
describe('2.9.1 — W3 Ladder : noms de messages complets', () => {
  // Ladder par défaut : largeur 900, 6 nœuds ; x(k) = 214 + 50 + k * (900 - 214 - 100) / 5.
  const x = (k: number) => 264 + k * ((900 - 214 - 100) / 5);

  it('never renders PDUSessionResourceSetupRequest with « … » at the default width', () => {
    for (let k = 0; k < 5; k += 1) {
      const label = ladderLabel('PDUSessionResourceSetupRequest', ladderLabelSpace(900, x(k), x(k + 1)));
      expect(label.truncated, `flèche ${k}`).toBe(false);
      expect(label.lines.join('')).toBe('PDUSessionResourceSetupRequest');
      expect(label.lines.some(line => line.includes('…'))).toBe(false);
    }
    // Près du bord droit : deux lignes, coupées sur une majuscule, sans « … ».
    expect(ladderLabel('PDUSessionResourceSetupRequest', 148).lines).toEqual(['PDUSessionResource', 'SetupRequest']);
  });

  it('truncates only beyond two lines, the full name staying in the tooltip', () => {
    const long = 'UplinkNASTransport · PDU session establishment request with a very long suffix';
    const label = ladderLabel(long, 100);
    expect(label.lines).toHaveLength(2);
    expect(label.truncated).toBe(true);
    expect(label.lines[1]?.endsWith('…')).toBe(true);
  });
});

describe('2.9.1 — W3 disposition : le Ladder d’abord, tailles relues du stockage', () => {
  it('gives the Ladder 55–60% of the left workspace height by default', () => {
    const leftHeight = 1 - LAYOUT_DEFAULTS.gridPct / 100;
    expect(leftHeight).toBeGreaterThanOrEqual(0.55);
    expect(leftHeight).toBeLessThanOrEqual(0.60);
    expect(ladderShare(LAYOUT_DEFAULTS)).toBe(leftHeight);
    expect(LAYOUT_KEY).toBe('polaris-layout-v3');
  });

  it('reads the saved sizes back, and falls back to the defaults on a bad value', () => {
    const saved = loadLayout(JSON.stringify({ gridPct: 31, insPct: 18, anaHidden: false }));
    expect(saved.gridPct).toBe(31);
    expect(saved.insPct).toBe(18);
    expect(saved.anaHidden).toBe(false);
    expect(loadLayout('{not json').gridPct).toBe(LAYOUT_DEFAULTS.gridPct);
    expect(loadLayout(JSON.stringify({ gridPct: 'x' })).gridPct).toBe(LAYOUT_DEFAULTS.gridPct);
  });
});

describe('2.9.1 — W5 Informations UE : la cellule depuis l’ULI', () => {
  // Cœur 7390292424 : SEULEMENT le `nr_cell_id` des `fields` de l'ULI ; sans ULI structurée, rien.
  it('reads nr_cell_id only from the ULI fields, and invents nothing otherwise', () => {
    expect(cellFromTree([{ name: 'UserLocationInformation', value: 'plmn=00101,nr_cell_id=0x000000010',
      fields: [{ name: 'plmn', value: '00101' }, { name: 'nr_cell_id', value: '0x000000010' }] }])).toBe('0x000000010');
    // La chaîne seule (Analyzer < 2.29.0) n'est pas lue.
    expect(cellFromTree([{ name: 'UserLocationInformation', value: 'plmn=00101,nr_cell_id=0x0000000a0,tac=0x000001' }])).toBeUndefined();
    // Un autre IE, ou un autre nom de champ, ne compte pas.
    expect(cellFromTree([{ name: 'Other', fields: [{ name: 'nr_cell_id', value: '0x1' }] }])).toBeUndefined();
    expect(cellFromTree([{ name: 'UserLocationInformation', fields: [{ name: 'eutran_cell_id', value: '0x1' }] }])).toBeUndefined();
    expect(cellFromTree([{ name: 'NAS-PDU', value: 'nas_protected=false' }])).toBeUndefined();
  });
});
