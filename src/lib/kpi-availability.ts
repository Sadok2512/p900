export function dashboardsUnavailable(demo: boolean): string | null {
  return demo ? null : 'Non disponible : l’Analyzer n’a pas encore d’API de tableaux de bord';
}
