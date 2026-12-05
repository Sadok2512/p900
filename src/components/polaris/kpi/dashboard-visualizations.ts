import type { Dashboard, Widget } from './dashboard-api';

// Type de graphique par widget. Le contrat /dashboards ne le porte pas encore (le lab refuse un champ inconnu) :
// il est donc gardé dans ce navigateur, par tableau de bord, et rapproché du widget par sa position et son KPI.
// Rien n’est envoyé au serveur. Le jour où l’Analyzer servira `visualization`, la valeur servie l’emporte.
export type Visualization = NonNullable<Widget['visualization']>;
type Entry = { kpi: string; visualization: Visualization } | null;
const KEY = 'polaris.dashboard.visualizations.v1';
const KINDS: readonly Visualization[] = ['line', 'bar', 'pie', 'card'];

const read = (): Record<string, Entry[]> => {
  try {
    const parsed: unknown = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, Entry[]> : {};
  } catch { return {}; }
};
const write = (all: Record<string, Entry[]>) => { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(all)); } catch { /* stockage indisponible : le type reste celui de la vue */ } };

/** Enregistre les types de graphique des widgets d’un tableau de bord ; efface l’entrée s’ils sont tous en courbe. */
export function storeVisualizations(id: string, widgets: Widget[]): void {
  const all = read();
  const entries: Entry[] = widgets.map(widget => widget.visualization && widget.visualization !== 'line' ? { kpi: widget.kpi, visualization: widget.visualization } : null);
  if (entries.some(Boolean)) all[id] = entries; else delete all[id];
  write(all);
}
export function forgetVisualizations(id: string): void { const all = read(); if (id in all) { delete all[id]; write(all); } }

/** Complète un tableau servi avec les types gardés localement ; une position dont le KPI a changé est ignorée. */
export function withStoredVisualizations(dashboard: Dashboard): Dashboard {
  const entries = read()[dashboard.id];
  if (!Array.isArray(entries)) return dashboard;
  return { ...dashboard, widgets: dashboard.widgets.map((widget, index) => {
    const entry = entries[index];
    return !widget.visualization && entry && entry.kpi === widget.kpi && KINDS.includes(entry.visualization) ? { ...widget, visualization: entry.visualization } : widget;
  }) };
}

/** Après une écriture : garde les types des widgets source pour le tableau enregistré et les remet sur la réponse du serveur. */
export function keepVisualizations(saved: Dashboard, source: Widget[]): Dashboard {
  const widgets = saved.widgets.map((widget, index) => {
    const from = source[index];
    return from?.visualization && from.kpi === widget.kpi ? { ...widget, visualization: from.visualization } : widget;
  });
  storeVisualizations(saved.id, widgets);
  return { ...saved, widgets };
}
