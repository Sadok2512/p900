// Arbre de décodage affiché dans l'onglet « Décodage ».
// 2.9.0 (cœur OIRAN-POLARIS #13 7389177513 ; audit CLAUDE1 7389254075, W1) —
// sorti de PolarisApp.jsx pour être testé.
/* eslint-disable @typescript-eslint/no-explicit-any */

// 2.3.0 — decoded_ie_tree provenant de l'API oiran est un array
// de {name, value} (ex. PFCP : [{name:"Node ID", value:"..."}, ...]).
// On normalise ce format en objet {name: value} avant le walking
// pour que le rendu affiche « Node ID: ... » et non « 0 {6} … 11 {6} »
// (indices + nombres de sous-clés) qui était le rendu brut avant 2.3.0.
export function normalizeIeTree(input: unknown): unknown {
  if (Array.isArray(input)) {
    const out: Record<string, unknown> = {};
    const counts: Record<string, number> = {};
    for (const item of input) {
      if (item && typeof item === 'object' && typeof item.name === 'string') {
        const base = item.name;
        counts[base] = (counts[base] ?? 0) + 1;
        const key = counts[base] === 1 ? base : `${base} (${counts[base]})`;
        const v = Object.prototype.hasOwnProperty.call(item, 'value') ? item.value : item;
        out[key] = (v && typeof v === 'object') ? normalizeIeTree(v) : v;
      } else {
        out[`entry ${Object.keys(out).length}`] = (item && typeof item === 'object') ? normalizeIeTree(item) : item;
      }
    }
    return out;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input)) {
      out[k] = (v && typeof v === 'object') ? normalizeIeTree(v) : v;
    }
    return out;
  }
  return input;
}
