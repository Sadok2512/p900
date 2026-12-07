export const QUERY_PERIODS = {
  '15 min': [15, 'Dernières 15 minutes', 'Last 15 minutes'],
  '1 h': [60, 'Dernière heure', 'Last 1 hour'],
  '24 h': [1440, 'Dernières 24 heures', 'Last 24 hours'],
  '7 j': [10080, '7 derniers jours', 'Last 7 days'],
  '30 j': [43200, '30 derniers jours', 'Last 30 days'],
  '6 mois': [259200, '6 derniers mois', 'Last 6 months'],
} as const;
export type QueryPeriod = keyof typeof QUERY_PERIODS;
export const queryPeriodOption = (period?: string) =>
  period && Object.hasOwn(QUERY_PERIODS, period) ? QUERY_PERIODS[period as QueryPeriod] : undefined;

export function queryPeriodStart(period: string | undefined, anchor: number): number | undefined {
  const option = queryPeriodOption(period);
  if (!option) return undefined;
  if (period !== '6 mois') return anchor - option[0] * 60_000;
  const start = new Date(anchor);
  const day = start.getUTCDate();
  start.setUTCDate(1);
  start.setUTCMonth(start.getUTCMonth() - 6);
  const lastDay = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  start.setUTCDate(Math.min(day, lastDay));
  return start.getTime();
}
