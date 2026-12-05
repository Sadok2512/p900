import type { Dashboard, Summary, Widget } from './dashboard-api';

// Tableaux de bord système : livrés avec l’application, en lecture seule, duplicables.
// Ils ne sont pas stockés par l’Analyzer : le contrat /dashboards n’a ni propriétaire « système » ni type de graphique.
// Ils ne référencent que des KPI réellement servis (NETWORK_KPIS) et n’affichent que des données du lab.
export const SYSTEM_OWNER = 'system';
const DAY_S = 86_400, STEP_S = 300;
const widget = (kpi: string, title: string, visualization: NonNullable<Widget['visualization']>, x: number, y: number, w: number, h: number): Widget =>
  ({ kpi, title, visualization, window_s: DAY_S, step_s: STEP_S, layout: { x, y, w, h } });

export const SYSTEM_DASHBOARDS: Dashboard[] = [{
  id: 'system:network-overview',
  name: 'Synthèse réseau',
  description: 'Sessions, taux de réussite et causes d’échec sur 24 heures.',
  visibility: 'shared',
  owner_role: SYSTEM_OWNER,
  revision: 0,
  archived: false,
  created_at_ns: '',
  updated_at_ns: '',
  widgets: [
    widget('kpi.sessions.total', 'Sessions observées', 'card', 0, 0, 3, 5),
    widget('kpi.sessions.failed', 'Sessions en échec', 'card', 3, 0, 3, 5),
    widget('kpi.sessions.failure_ratio', 'Taux d’échec des sessions', 'card', 6, 0, 3, 5),
    widget('kpi.registration.success_ratio', 'Taux de réussite Registration', 'card', 9, 0, 3, 5),
    widget('kpi.causes.top', 'Causes d’échec — répartition', 'pie', 0, 5, 6, 6),
    widget('kpi.sessions.failed', 'Sessions en échec par tranche', 'bar', 6, 5, 6, 6),
    widget('kpi.sessions.total', 'Sessions observées par tranche', 'bar', 0, 11, 6, 6),
    widget('kpi.pdu.success_ratio', 'Taux de réussite PDU', 'line', 6, 11, 6, 6),
  ],
}];

export const isSystemDashboard = (id?: string): boolean => !!id && id.startsWith('system:');
export const systemDashboard = (id: string): Dashboard | undefined => SYSTEM_DASHBOARDS.find(dashboard => dashboard.id === id);
export const systemSummaries = (): Summary[] => SYSTEM_DASHBOARDS.map(({ widgets, created_at_ns: _created, ...rest }) => ({ ...rest, widget_count: widgets.length }));
