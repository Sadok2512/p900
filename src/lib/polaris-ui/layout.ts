// Disposition de l'Analyzer : tailles des panneaux, gardées par l'utilisateur.
// 2.9.1 (cœur OIRAN-POLARIS #13 7390174712, W3) — le Ladder d'abord.

// v3 : nouvelles valeurs par défaut (Ladder d'abord) ; v2 n'est plus lue.
export const LAYOUT_KEY = 'polaris-layout-v3';

export type Layout = {
  gridPct: number; gridHidden: boolean;
  insPct: number; insHidden: boolean;
  anaPct: number; anaHidden: boolean;
  jouPct: number; jouHidden: boolean;
  geoPct: number; geoHidden: boolean;
};

// Le Ladder occupe 59 % de la hauteur à gauche. Les panneaux latéraux se redimensionnent indépendamment.
export const LAYOUT_DEFAULTS: Layout = {
  gridPct: 41, gridHidden: false,
  insPct: 22, insHidden: false,
  anaPct: 21, anaHidden: true,
  jouPct: 24, jouHidden: true,
  geoPct: 26, geoHidden: true,
};

/** La disposition relue depuis le stockage, complétée par les valeurs par défaut. */
export function loadLayout(raw: string | null): Layout {
  let saved: Record<string, unknown> = {};
  try { const parsed = raw ? JSON.parse(raw) : {}; saved = parsed && typeof parsed === 'object' ? parsed : {}; } catch { saved = {}; }
  const out: Layout = { ...LAYOUT_DEFAULTS };
  for (const key of Object.keys(LAYOUT_DEFAULTS) as (keyof Layout)[]) {
    const value = saved[key];
    if (typeof LAYOUT_DEFAULTS[key] === 'number') {
      if (typeof value === 'number' && Number.isFinite(value) && value >= 5 && value <= 90) (out[key] as number) = value;
    } else if (typeof value === 'boolean') {
      (out[key] as boolean) = value;
    }
  }
  return out;
}

/** Part de la hauteur du panneau de gauche occupée par le Ladder (0..1). */
export function ladderShare(layout: Layout): number {
  return 1 - (layout.gridHidden ? 0 : layout.gridPct / 100);
}
