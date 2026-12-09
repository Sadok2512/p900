// « Afficher comme KPI » / « Enregistrer comme KPI » depuis le tableau Sessions.
// Le moteur KPI ne connaît qu'une interface, un message et un attribut de ce message : seule une colonne
// d'attribut peut donc devenir un KPI. Rien n'est calculé ici ; le KPI Builder existant reçoit la définition.
import type { UserKpiDraft } from '../kpi/user-kpi-api';
import type { AttributeColumn } from './session-attributes';

export type KpiRequest = { draft: UserKpiDraft; /** Ouvre la vue graphique dédiée (graphique vide, réglages à droite) au lieu du KPI Builder. */ test: boolean; /** KPI déjà enregistré sur le lab. */ record?: import('../kpi/user-kpi-api').UserKpi };
const NAME_LIMIT = 80;

/** Colonne entière : répartition par valeur de l'attribut. Valeur d'une cellule : le KPI porte la condition « attribut = valeur ».
 *  Le comptage part des messages ; le KPI Builder permet de choisir les sessions distinctes. */
export function kpiDraftFromAttribute(column: AttributeColumn, value?: string): UserKpiDraft {
  return {
    name: (value === undefined ? column.name : `${column.name} — ${value}`).slice(0, NAME_LIMIT), description: '', visibility: 'private',
    interface: column.interface, message: column.message, attribute: column.param_path,
    values: value === undefined ? null : [value], group_by: value === undefined ? 'value' : 'none', count: 'messages', divided_by: null,
  };
}
