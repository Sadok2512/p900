// Arbre de décodage affiché dans l'onglet « Décodage ».
// 2.9.0 (cœur OIRAN-POLARIS #13 7389177513 ; audit CLAUDE1 7389254075, W1) —
// sorti de PolarisApp.jsx pour être testé.
/* eslint-disable @typescript-eslint/no-explicit-any */

// 2.3.0 — decoded_ie_tree provenant de l'API oiran est un array
// de {name, value} (ex. PFCP : [{name:"Node ID", value:"..."}, ...]).
// On normalise ce format en objet {name: value} avant le walking
// pour que le rendu affiche « Node ID: ... » et non « 0 {6} … 11 {6} »
// (indices + nombres de sous-clés) qui était le rendu brut avant 2.3.0.
export function normalizeIeTree(input: unknown, nestedFields = false): unknown {
  if (Array.isArray(input)) {
    const out: Record<string, unknown> = {};
    const counts: Record<string, number> = {};
    for (const item of input) {
      if (item && typeof item === 'object' && typeof item.name === 'string') {
        const base = item.name;
        counts[base] = (counts[base] ?? 0) + 1;
        const key = counts[base] === 1 ? base : `${base} (${counts[base]})`;
        // 2.9.0 — Analyzer 2.29.0 : un IE avec `fields` devient un nœud
        // dépliable ; un champ étiqueté montre son étiquette, la brute reste.
        if (Array.isArray(item.fields)) {
          out[key] = fieldsNode(item.fields, nestedFields);
          continue;
        }
        const v = Object.prototype.hasOwnProperty.call(item, 'value') ? item.value : item;
        out[key] = screenLeaf(v,item.cleartext) ?? ((v && typeof v === 'object') ? normalizeIeTree(v, nestedFields) : v);
      } else {
        out[`entry ${Object.keys(out).length}`] = (item && typeof item === 'object') ? normalizeIeTree(item, nestedFields) : item;
      }
    }
    return out;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input)) {
      out[k] = (v && typeof v === 'object') ? normalizeIeTree(v, nestedFields) : v;
    }
    return out;
  }
  return input;
}

/** Feuille affichée : son étiquette, avec la valeur brute en info-bulle. */
export type DisplayLeaf = { __display: string; __raw: string; __screenIdentity?: true };
function screenLeaf(value: unknown, clear: unknown): DisplayLeaf | undefined {
  if(typeof value==='string'&&/^psn-[0-9a-f]{16,64}$/i.test(value)&&typeof clear==='string'&&/^\+?[0-9a-f]{5,32}$/i.test(clear)) {
    return {__display:clear,__raw:value,__screenIdentity:true};
  }
  return undefined;
}


export function isDisplayLeaf(value: unknown): value is DisplayLeaf {
  return !!value && typeof value === 'object' && typeof (value as DisplayLeaf).__display === 'string';
}

function fieldsNode(fields: unknown[], nestedFields: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const counts: Record<string, number> = {};
  for (const field of fields) {
    if (!field || typeof field !== 'object') continue;
    const { name, value, label, cleartext, fields: children } = field as { name?: unknown; value?: unknown; label?: unknown; cleartext?: unknown; fields?: unknown };
    const base = String(name ?? `champ ${Object.keys(out).length}`);
    counts[base] = (counts[base] ?? 0) + 1;
    const key = counts[base] === 1 ? base : `${base} (${counts[base]})`;
    if (nestedFields && Array.isArray(children)) {
      out[key] = fieldsNode(children, nestedFields);
      continue;
    }
    const raw = value == null ? '' : String(value);
    out[key] = screenLeaf(value,cleartext) ?? (typeof label === 'string' && label !== raw ? { __display: label, __raw: raw } : raw);
  }
  return out;
}

/** 2.9.1 (W5 ; cœur #13 7390292424, CLAUDE1 7390217398) — la cellule d'un
 * message : SEULEMENT le `nr_cell_id` des `fields` de son ULI (Analyzer 2.29.0).
 * Sans ULI structurée : rien, jamais une valeur inventée ni lue ailleurs. */
export function cellFromTree(tree: unknown): string | undefined {
  if (!Array.isArray(tree)) return undefined;
  for (const item of tree) {
    if (!item || typeof item !== 'object') continue;
    const { name, fields } = item as { name?: unknown; fields?: unknown };
    if (name !== 'UserLocationInformation' || !Array.isArray(fields)) continue;
    const cell = fields.find(field => field && typeof field === 'object' && (field as { name?: unknown }).name === 'nr_cell_id');
    const value = cell ? String((cell as { value?: unknown }).value ?? '').trim() : '';
    if (value) return value;
  }
  return undefined;
}
