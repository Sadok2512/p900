// Disposition de l'Analyzer : tailles des panneaux, gardées par l'utilisateur.
// 2.9.1 (cœur OIRAN-POLARIS #13 7390174712, W3) — le Ladder d'abord.

export const LAYOUT_KEY = 'polaris-layout-v2';

export type Layout = {
  gridPct: number; gridHidden: boolean;
  insPct: number; insHidden: boolean;
  anaPct: number; anaHidden: boolean;
  jouPct: number; jouHidden: boolean;
  geoPct: number; geoHidden: boolean;
};

export const LAYOUT_DEFAULTS: Layout = {
  gridPct: 25, gridHidden: false,
  insPct: 22, insHidden: false,
  anaPct: 21, anaHidden: false,
  jouPct: 24, jouHidden: true,
  geoPct: 26, geoHidden: true,
};

/** La disposition relue depuis le stockage, complétée par les valeurs par défaut. */
export function loadLayout(raw: string | null): Layout {
  let saved: Partial<Layout> = {};
  try { saved = raw ? JSON.parse(raw) ?? {} : {}; } catch { saved = {}; }
  return { ...LAYOUT_DEFAULTS, ...saved };
}

/** Part de l'espace de travail occupée par le Ladder (0..1). */
export function ladderShare(layout: Layout): number {
  const height = 1 - (layout.gridHidden ? 0 : layout.gridPct / 100);
  const side = (layout.insHidden ? 0 : layout.insPct) + (layout.anaHidden ? 0 : layout.anaPct)
    + (layout.jouHidden ? 0 : layout.jouPct) + (layout.geoHidden ? 0 : layout.geoPct);
  return height * (1 - side / 100);
}
