// « Afficher le KPI » / « Enregistrer comme KPI » depuis le Request Builder.
// Le lab enregistre une définition KPI faite d'une interface, d'un message, d'un attribut et de ses valeurs.
// Une requête ne devient un KPI que si elle tient entièrement dans cette définition : rien n'est écarté en silence.
import type { UserKpiDraft } from './user-kpi-api';

export type KpiTechnology = 'LTE' | 'NR';
export type QueryKpi = { draft?: UserKpiDraft; technology: KpiTechnology | null; blockers: { fr: string; en: string }[] };
type QueryDraft = { name?: unknown; conds?: readonly (readonly string[])[]; rat?: unknown; nodes?: unknown };

const NAME_LIMIT = 80;
const IDENTITIES = ['IMSI', 'TMSI', 'S-TMSI', 'M-TMSI', 'IMEI', 'MSISDN'];
const KIND_EN: Record<string, string> = { Procédure: 'Procedure', Résultat: 'Result', Cause: 'Cause', Interface: 'Interface', RAT: 'RAT' };

/** Technologie lue sur l'interface du KPI ; inconnue plutôt que supposée. */
export function interfaceTechnology(name: string): KpiTechnology | null {
  const value = name.trim().toUpperCase();
  if (/^(N\d|SBI|NG)/.test(value)) return 'NR';
  if (/^(S\d|SGS|X2|GX|GY|RX)/.test(value)) return 'LTE';
  return null;
}

const ratTechnology = (rat: string): KpiTechnology | null => /NSA/i.test(rat) ? null : /5G|NR/i.test(rat) ? 'NR' : /LTE|4G/i.test(rat) ? 'LTE' : null;

/** Valeurs d'un critère Paramètre : « a | b » pour « dans », une seule valeur sinon. */
const valuesOf = (c: readonly string[]): string[] => c[7] === undefined || c[7] === '' ? [] : c[2] === 'dans' ? String(c[7]).split('|').map(v => v.trim()).filter(Boolean) : [String(c[7])];

export function kpiFromQuery(query: QueryDraft): QueryKpi {
  const conds = (query.conds ?? []).filter(c => c[1]);
  const protocol = conds.filter(c => c[0] === 'Message' || c[0] === 'Paramètre');
  const blockers: QueryKpi['blockers'] = [];
  for (const c of conds) {
    if (c[0] === 'Message' || c[0] === 'Paramètre') continue;
    // Une identité d'abonné n'est jamais recopiée ici.
    const kind = c[0] ?? '';
    blockers.push(IDENTITIES.includes(kind) ? { fr: `Critère ${kind}`, en: `${kind} criterion` } : { fr: `Critère ${kind} : ${c[1]}`, en: `${KIND_EN[kind] ?? kind} criterion: ${c[1]}` });
  }
  if (Array.isArray(query.nodes) && query.nodes.length) blockers.push({ fr: `Périmètre nœuds : ${query.nodes.join(', ')}`, en: `Node scope: ${query.nodes.join(', ')}` });
  const first = protocol[0];
  if (!first) {
    blockers.unshift({ fr: 'Aucun critère Message ou Paramètre : un KPI part d’un message.', en: 'No Message or Parameter criterion: a KPI starts from a message.' });
    if (typeof query.rat === 'string' && query.rat) blockers.push({ fr: `Périmètre RAT : ${query.rat}`, en: `RAT scope: ${query.rat}` });
    return { technology: null, blockers };
  }
  const technology = interfaceTechnology(first[3] ?? '');
  // Un périmètre RAT qui ne fait que redire la technologie de l'interface ne retire aucune session : seul un périmètre plus étroit bloque.
  if (typeof query.rat === 'string' && query.rat && ratTechnology(query.rat) !== technology) blockers.push({ fr: `Périmètre RAT : ${query.rat}`, en: `RAT scope: ${query.rat}` });
  if (!first[3]) blockers.push({ fr: 'Le critère n’a pas d’interface.', en: 'The criterion has no interface.' });
  const sameSource = protocol.every(c => c[1] === first[1] && (c[3] ?? '') === (first[3] ?? '') && (c[0] === 'Paramètre' ? c[5] ?? '' : '') === (first[0] === 'Paramètre' ? first[5] ?? '' : ''));
  if (!sameSource) blockers.push({ fr: `${protocol.length} critères de messages ou d’attributs différents : un KPI n’en garde qu’un.`, en: `${protocol.length} criteria on different messages or attributes: a KPI keeps only one.` });
  if (protocol.some(c => c[2] !== '=' && c[2] !== 'dans')) blockers.push({ fr: 'Opérateur autre que « = » ou « dans ».', en: 'Operator other than "=" or "in".' });
  if (protocol.some(c => c[8] === 'pending')) blockers.push({ fr: 'Une valeur d’attribut reste à choisir.', en: 'An attribute value is still to be chosen.' });
  if (blockers.length) return { technology, blockers };
  const attribute = first[0] === 'Paramètre' && first[5] ? first[5] : null;
  const values = attribute ? [...new Set(protocol.flatMap(valuesOf))] : [];
  const fallback = [first[1], attribute, values.length === 1 ? values[0] : null].filter(Boolean).join(' · ');
  const name = (typeof query.name === 'string' && query.name.trim() ? query.name.trim() : fallback).slice(0, NAME_LIMIT);
  return { technology, blockers, draft: {
    name, description: '', visibility: 'private', interface: first[3] ?? '', message: first[1] ?? '', attribute,
    values: values.length ? values : null, group_by: 'none', count: 'messages', divided_by: null,
  } };
}
