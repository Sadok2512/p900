// Libellé d'un message dans le Ladder.
// 2.9.1 (cœur OIRAN-POLARIS #13 7390174712, W3) — noms de messages complets.

export const LADDER_CHAR_PX = 6.1;

/** Place disponible (px) pour le libellé d'une flèche x1 → x2 dans un Ladder de largeur W. */
export function ladderLabelSpace(_width: number, x1: number, x2: number): number {
  return Math.abs(x2 - x1) - 14;
}

/** Le libellé à rendre : une ou deux lignes ; `truncated` s'il a fallu couper. */
export function ladderLabel(full: string, spacePx: number): { lines: string[]; truncated: boolean } {
  const maxc = Math.max(8, Math.floor(spacePx / LADDER_CHAR_PX));
  if (full.length <= maxc) return { lines: [full], truncated: false };
  return { lines: [full.slice(0, maxc - 1) + '…'], truncated: true };
}
