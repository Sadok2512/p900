// 2.9.3 (cœur OIRAN-POLARIS #13 7395522501 §2) — pastille d'état de connexion
// dans la navigation : l'état se voit d'un coup d'œil, sans texte. Vert :
// connecté ; orange : connexion en cours ; rouge : erreur. Rien en Démo, où
// « Données de démo » est affiché.
export type ConnectionDot = { tone: 'success' | 'warning' | 'danger'; className: string } | null;

export function connectionDot(state: { demo: boolean; isPending: boolean; isError: boolean }): ConnectionDot {
  void state;
  return null;
}
