// 2.9.6 (cœur OIRAN-POLARIS #13 7405167580 §1 ; audit CLAUDE1 7405150351,
// 7405254930) — la liste principale des colonnes du tableau des sessions.
// `served` : l'Analyzer sert la donnée par ligne (colonne active) ; `pending` :
// à ajouter dans l'Analyzer (grisée, « à venir ») ; `not_captured` : donnée non
// capturée ou non décodée (grisée, « non capturé »). Aucune valeur n'est
// calculée dans le navigateur sans source.
export type ColumnStatus = 'served' | 'pending' | 'not_captured';
export type CatalogColumn = { label: string; status: ColumnStatus; gridKey?: string };
export type CatalogGroup = { group: string; columns: CatalogColumn[] };

export const COLUMN_CATALOG: CatalogGroup[] = [];
/** Colonnes servies affichées par défaut à l'ouverture d'une requête. */
export const CATALOG_DEFAULT_KEYS: string[] = [];
export function catalogStatusLabel(status: ColumnStatus): string | null {
  void status;
  return null;
}
