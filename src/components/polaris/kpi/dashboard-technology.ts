export const DASHBOARD_TECHNOLOGIES=['ALL','LTE','NR'] as const;
export type DashboardTechnology=typeof DASHBOARD_TECHNOLOGIES[number];

/**
 * Classification chosen for a dashboard. It never filters or recalculates its KPIs.
 * A dashboard saved before the property existed, or with an unknown value, counts as ALL.
 */
export function dashboardTechnology(value:unknown):DashboardTechnology {
  return DASHBOARD_TECHNOLOGIES.find(item=>item===value)??'ALL';
}
