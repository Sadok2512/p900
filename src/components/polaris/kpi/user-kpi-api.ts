import { useQuery } from '@tanstack/react-query';
import { useAuthMe } from '@/lib/polaris-api';
import { request } from '@/lib/polaris-api/client';
import type { CatalogueKpi } from './catalogue-charts';
import { NETWORK_KPIS } from './network-kpis';
import { REFERENCE_KPIS } from './reference-catalogue';

export type UserKpiDraft = {
  name: string;
  description: string;
  visibility: 'private' | 'shared';
  interface: string;
  message: string;
  attribute: string | null;
  values: string[] | null;
  group_by: 'none' | 'value';
  count: 'messages' | 'sessions';
  divided_by: string | null;
};
export type UserKpi = UserKpiDraft & { id: string; revision: number; owner_role: string };
export type Dimensions = { interfaces: { name: string; messages: { name: string; observed?: boolean; attributes: { name: string; count: number; observed?: boolean }[] }[] }[] };
type CatalogRow = {id:string;code:string;name:string;description:string;status:string;internal_kpi?:string;reference?:string;formula?:{numerator?:string;denominator?:string}};
type Catalog = {sections:{key:string;name:string;kpis:CatalogRow[]}[]};

export const userKey = (role: unknown) => ['polaris', 'user-kpis', role] as const;
const path = (id?: string) => id ? '/kpi/user/' + encodeURIComponent(id) : '/kpi/user';
export function saveUserKpi(draft: UserKpiDraft, existing?: UserKpi) {
  return request<UserKpi>(path(existing?.id), { method: existing ? 'PUT' : 'POST',
    body: existing ? { ...draft, revision: existing.revision } : draft }).then(result => result.data);
}
export function deleteUserKpi(kpi: UserKpi) {
  return request(path(kpi.id), {method:'DELETE',body:{revision:kpi.revision}});
}
export const userDefinition = (kpi: UserKpi, role: unknown): CatalogueKpi => ({
  id: 'user:' + kpi.id, name: kpi.name, unit: kpi.divided_by ? '%' : 'count',
  group: kpi.owner_role === role ? 'mine' : 'shared', definition:kpi.description, code:'user:'+kpi.id,
});
export function useAnalyzerKpis() {
  const auth = useAuthMe();
  const value=auth.data?.data?.['role'];
  const role=typeof value==='string'?value:undefined;
  const enabled = auth.data?.data?.['authenticated'] === true && (role === 'operator' || role === 'administrator');
  const users = useQuery({queryKey:userKey(role),queryFn:({signal})=>request<UserKpi[]>(path(),{signal}),enabled,retry:false});
  const catalog = useQuery({queryKey:['polaris','analyzer-kpi-catalog',role],queryFn:({signal})=>request<Catalog>('/kpi/catalog',{signal}),retry:false,staleTime:60_000});
  const definitions: CatalogueKpi[] = Array.isArray(catalog.data?.data?.sections) && catalog.data ? catalog.data.data.sections.flatMap(section=>section.kpis.flatMap(row=>{
    if(role!=='administrator' && row.code.startsWith('PLT_'))return [];
    const reference=REFERENCE_KPIS.find(item=>item.code===row.code);
    const legacy=NETWORK_KPIS.find(item=>item.id===row.internal_kpi);
    return [{
      id:row.code, code:row.code, catalogueId:row.id, name:row.name, ...(reference?.en?{en:reference.en}:{}),
      group:reference?.group??legacy?.group??section.name,
      unit:legacy?.unit??reference?.unit??'', definition:row.description, ...(row.reference?{refs:row.reference}:{}),
      ...(row.formula?.numerator?{num:row.formula.numerator}:{}), ...(row.formula?.denominator?{den:row.formula.denominator}:{}),status:row.status,
    }];
  })) : [];
  const user=auth.data?.data?.['user'] as {user_id?:string}|undefined;
  const accountId=typeof user?.user_id==='string'?user.user_id:undefined;
  return {role,accountId,enabled,authPending:auth.isPending,users,catalog,definitions,personal:(Array.isArray(users.data?.data)?users.data.data:[]).map(kpi=>userDefinition(kpi,role))};
}
