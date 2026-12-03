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

// Tableau des sessions réduit (≈ 6 lignes), panneau d'analyse replié (il se
// rouvre) : le Ladder prend ≈ 59 % de l'espace de travail.
export const LAYOUT_DEFAULTS: Layout = {
  gridPct: 24, gridHidden: false,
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

/** Part de l'espace de travail occupée par le Ladder (0..1). */
export function ladderShare(layout: Layout): number {
  const height = 1 - (layout.gridHidden ? 0 : layout.gridPct / 100);
  const side = (layout.insHidden ? 0 : layout.insPct) + (layout.anaHidden ? 0 : layout.anaPct)
    + (layout.jouHidden ? 0 : layout.jouPct) + (layout.geoHidden ? 0 : layout.geoPct);
  return height * (1 - side / 100);
}
