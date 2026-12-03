// Libellé d'un message dans le Ladder.
// 2.9.1 (cœur OIRAN-POLARIS #13 7390174712, W3) — noms de messages complets :
// le libellé dispose de la place jusqu'au bord droit du Ladder (et non plus de
// la seule largeur de la flèche) ; au-delà, deux lignes coupées sur un mot ou
// une majuscule ; « … » seulement au-delà de deux lignes, nom complet en
// info-bulle.

export const LADDER_CHAR_PX = 6.1;

/** Place disponible (px) pour le libellé d'une flèche x1 → x2 dans un Ladder de largeur W. */
export function ladderLabelSpace(width: number, x1: number, x2: number): number {
  return Math.max(Math.abs(x2 - x1) - 14, width - Math.min(x1, x2) - 7 - 20);
}

/** Points de coupure : après une espace, entre minuscule et majuscule, en fin d'acronyme. */
function breakPoints(text: string): number[] {
  const out: number[] = [];
  for (let i = 1; i < text.length; i += 1) {
    const before = text[i - 1] ?? '', here = text[i] ?? '', after = text[i + 1] ?? '';
    if (before === ' ') out.push(i);
    else if (/[a-z0-9]/.test(before) && /[A-Z]/.test(here)) out.push(i);
    else if (/[A-Z]/.test(before) && /[A-Z]/.test(here) && /[a-z]/.test(after)) out.push(i);
  }
  return out;
}

/** Le libellé à rendre : une ou deux lignes ; `truncated` s'il a fallu couper. */
export function ladderLabel(full: string, spacePx: number): { lines: string[]; truncated: boolean } {
  const maxc = Math.max(8, Math.floor(spacePx / LADDER_CHAR_PX));
  if (full.length <= maxc) return { lines: [full], truncated: false };
  const breaks = breakPoints(full).filter(at => at <= maxc);
  const fitting = breaks.filter(at => full.length - at <= maxc);
  if (fitting.length) {
    const at = fitting.reduce((best, candidate) =>
      Math.max(candidate, full.length - candidate) < Math.max(best, full.length - best) ? candidate : best);
    return { lines: [full.slice(0, at).trimEnd(), full.slice(at).trimStart()], truncated: false };
  }
  const at = breaks.length ? Math.max(...breaks) : maxc;
  const rest = full.slice(at).trimStart();
  return { lines: [full.slice(0, at).trimEnd(), rest.slice(0, maxc - 1) + '…'], truncated: true };
}
