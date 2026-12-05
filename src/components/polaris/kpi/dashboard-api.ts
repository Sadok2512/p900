import { PolarisApiError, request, type RequestOptions } from '@/lib/polaris-api/client';
import { legacyWidgetTime, requiresAdvancedTime } from './dashboard-time';
import { fixedAggregationStep, type GraphAggregation, type TemporalAggregation } from './temporal-aggregation';
import type { GraphTimeRange, TimeRange } from './time-range';

export type Layout = {x:number;y:number;w:number;h:number};
// `visualization` est lu si le serveur le sert un jour ; dashboardWrite ne l’envoie pas (le lab refuse un champ inconnu).
export type Widget = {visualization?:'line'|'bar'|'pie'|'card';kpi:string;title:string;window_s:number;step_s:number;layout:Layout;kpi_available?:boolean;time_range?:GraphTimeRange;aggregation?:GraphAggregation};
export type Metadata = {name:string;description:string;visibility:'private'|'shared'};
export type Summary = Metadata & {id:string;owner_role:string;revision:number;archived:boolean;updated_at_ns:string;widget_count:number};
export type Dashboard = Omit<Summary,'widget_count'> & {created_at_ns:string;widgets:Widget[];time_range?:TimeRange;aggregation?:TemporalAggregation};
const endpoint = (id?:string) => id ? '/dashboards/'+encodeURIComponent(id) : '/dashboards';
export const dashboardList = (signal:AbortSignal) => request<Summary[]>(endpoint(),{signal}).then(result=>result.data);
export const dashboardGet = (id:string,signal?:AbortSignal) => request<Dashboard>(endpoint(id),signal ? {signal} : {}).then(result=>result.data);
export function dashboardWrite(input:Metadata & {widgets?:Widget[];time_range?:TimeRange;aggregation?:TemporalAggregation}, target?:Dashboard, archived = false) {
  if(!archived&&(input.aggregation||input.widgets?.some(widget=>widget.aggregation&&(widget.aggregation==='global'||fixedAggregationStep(widget.aggregation)==null))))throw new PolarisApiError('DASHBOARD_AGGREGATION_UNSUPPORTED','Le serveur ne permet pas encore d’enregistrer l’agrégation globale ou calendaire.',400);
  // Lab 2.42 rejects time_range with DASHBOARD_FIELD_UNKNOWN. Never discard it silently.
  if(!archived&&requiresAdvancedTime(input))throw new PolarisApiError('DASHBOARD_TIME_RANGE_UNSUPPORTED','Le serveur ne permet pas encore d’enregistrer les périodes globales ou personnalisées avancées.',400);
  const {name,description,visibility,widgets=[]}=input;
  const body={name,description,visibility,widgets:widgets.map(widget=>({kpi:widget.kpi,title:widget.title,...legacyWidgetTime(widget),layout:widget.layout})),...(target?{revision:target.revision,archived}:{})};
  const options:RequestOptions={method:target?'PUT':'POST',body};
  return request<Dashboard>(endpoint(target?.id),options).then(result=>result.data);
}
export function fits(layout:Layout,widgets:Widget[]) {
  const {x,y,w,h}=layout;
  return x>=0 && y>=0 && y<=1000 && w>=1 && h>=1 && h<=100 && x+w<=12 &&
    widgets.every(({layout:b})=>x+w<=b.x||b.x+b.w<=x||y+h<=b.y||b.y+b.h<=y);
}
export function nextLayout(widgets:Widget[]):Layout {
  for(let y=0;y<=1000;y++) for(const x of [0,6]){
    const layout={x,y,w:6,h:4};
    if(fits(layout,widgets)) return layout;
  }
  throw new Error('Grille pleine');
}
