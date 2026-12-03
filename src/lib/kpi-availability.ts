// 2.9.3 (cœur OIRAN-POLARIS #13 7394347496 §4) — les tableaux de bord n'ont pas
// d'API réelle : en mode réel, l'onglet est désactivé avec sa raison. Aucune
// donnée simulée hors du mode Démo.
export function dashboardsUnavailable(demo: boolean): string | null {
  return demo ? null : 'Non disponible : l’Analyzer n’a pas encore d’API de tableaux de bord';
}
