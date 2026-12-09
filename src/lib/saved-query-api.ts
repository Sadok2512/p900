import { useQuery } from '@tanstack/react-query';
import { filterBody, type Draft } from './polaris-api/adapters';
import { request } from './polaris-api/client';

export function analyzerAtLeast(version: unknown, minor: number, patch: number) {
  const match = typeof version === 'string' && /^2\.(\d+)\.(\d+)(?:[-+.]|$)/.exec(version);
  return Boolean(match && (Number(match[1]) > minor || Number(match[1]) === minor && Number(match[2]) >= patch));
}

type Filter = ReturnType<typeof filterBody>;
export type ServerSavedQuery = {
  id: string;
  name: string;
  description?: string;
  owner_role: string;
  owner_user_id?: string;
  revision: number;
  visibility: 'private' | 'shared';
  updated_at_ns?: string;
  query: Filter;
};

export const useServerSavedQueries = (enabled: boolean, owner: string) => useQuery({
  queryKey: ['polaris', 'saved-queries', owner],
  queryFn: ({signal}) => request<ServerSavedQuery[]>('/saved-queries', {signal}),
  enabled,
  retry: false,
});

type SavedFields = Pick<ServerSavedQuery, 'name' | 'description' | 'visibility' | 'query'>;
export function writeServerSavedQuery(fields: SavedFields, existing?: ServerSavedQuery) {
  return request<ServerSavedQuery>(existing ? '/saved-queries/'+encodeURIComponent(existing.id) : '/saved-queries', {
    method: existing ? 'PUT' : 'POST',
    body: existing ? {...fields,revision:existing.revision} : fields,
  });
}

export function deleteServerSavedQuery(existing: ServerSavedQuery) {
  return request('/saved-queries/'+encodeURIComponent(existing.id), {method:'DELETE',body:{revision:existing.revision}});
}

const operators: Record<string,string> = {eq:'=',ne:'≠',gt:'>',lt:'<',contains:'contient',in:'dans'};
const editableKeys = new Set(['criteria','combinator','causes','procedures','failures_only','technologies','network_elements','time_window','run_id','search']);
const asObjects = (value: unknown) => Array.isArray(value) ? value.filter(item=>item&&typeof item==='object') as Record<string,unknown>[] : [];
const asStrings = (value: unknown) => Array.isArray(value) ? value.filter(v=>typeof v==='string') as string[] : [];
const fromNs = (value: unknown) => {
  if(typeof value!=='string' || !/^\d+$/.test(value))return '';
  const date = new Date(Number(BigInt(value)/1000000n));
  return Number.isFinite(date.getTime()) ? date.toISOString() : '';
};

export function serverQueryDraft(query: Filter): Draft {
  const conditions = asObjects(query['criteria']).map(item=>{
    const value = Array.isArray(item['values']) ? item['values'].join('|') : item['value'];
    return [item['param_path']?'Paramètre':'Message',item['message'],operators[String(item['op'])]??'=',item['interface'],'',item['param_path'],item['protocol'],value].map(v=>String(v??''));
  });
  for (const cause of asObjects(query['causes'])) conditions.push(cause['domain']?['Cause',String(cause['value']??''),'=',String(cause['domain'])]:['Cause',String(cause['value']??'')]);
  for (const procedure of asObjects(query['procedures'])) conditions.push(['Procédure',String(procedure['name']??''),'=',String(procedure['outcome']??'all')]);
  if(query['failures_only'])conditions.push(['Résultat','Échec']);
  const period = query['time_window'] as {from?:unknown;to?:unknown} | undefined;
  return {conds:conditions,join:query['combinator']==='or'?'OU':'ET',rat:asStrings(query['technologies'])[0]??'',nodes:asStrings(query['network_elements']),
    ...(typeof query['search']==='string'?{search:query['search']}:{}),
    ...(typeof query['run_id']==='string'?{periodMode:'run',scope:query['run_id']}:{periodMode:'period',period:period?'personnalisée':'',from:fromNs(period?.from),to:fromNs(period?.to)})};
}

function withUneditableFields(draft: Draft, original?: Filter): Filter {
  const query = filterBody(draft);
  // Preserve server fields the editor cannot represent.
  const extras=Object.fromEntries(Object.entries(original??{}).filter(([key])=>!editableKeys.has(key)));
  const technologies=asStrings(original?.['technologies']);
  if(technologies.length>1&&draft.rat===technologies[0]) query['technologies']=technologies;
  if(original) {
    const originalDraft=serverQueryDraft(original);
    const originalProjection=filterBody(originalDraft);
    for(const key of ['criteria','causes','procedures','time_window']) {
      if(key in original&&equalSavedFilter(query[key],originalProjection[key]))query[key]=original[key];
    }
  }
  return {...extras,...query};
}

export function savedQueryFilter(draft: Draft, original?: Filter): Filter {
  const query = withUneditableFields(draft,original);
  if('identity' in query || query['search']==='masqué' || draft.conds.some(condition=>['IMSI','TMSI','S-TMSI','M-TMSI','IMEI','MSISDN'].includes(condition[0]??''))) {
    throw new Error('Une requête enregistrée ne peut pas contenir une identité d’abonné.');
  }
  return query;
}

export const editedSavedQueryFilter = withUneditableFields;

export function equalSavedFilter(left: unknown, right: unknown): boolean {
  if(Object.is(left,right))return true;
  if(!left||!right||typeof left!=='object'||typeof right!=='object'||Array.isArray(left)!==Array.isArray(right))return false;
  const a=Object.entries(left), b=right as Record<string,unknown>;
  return a.length===Object.keys(b).length&&a.every(([key,value])=>Object.hasOwn(b,key)&&equalSavedFilter(value,b[key]));
}
