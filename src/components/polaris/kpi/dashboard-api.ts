import type { DashboardContent } from './dashboard-content';
import type { ColumnCount } from './GridColumns';
import type { DashboardVisual, Graph } from './visual-graph';
import { PolarisApiError, request, type RequestOptions } from '@/lib/polaris-api/client';
import { legacyWidgetTime, requiresAdvancedTime } from './dashboard-time';
import { fixedAggregationStep, type GraphAggregation, type TemporalAggregation } from './temporal-aggregation';
import type { GraphTimeRange, TimeRange } from './time-range';
import { dashboardTechnology, type DashboardTechnology } from './dashboard-technology';

export type Layout = {x:number;y:number;w:number;h:number};
// `visualization` est lu si le serveur le sert un jour ; dashboardWrite ne l’envoie pas (le lab refuse un champ inconnu).
export type Widget = {content?:DashboardContent;graph?:Graph;visualization?:'line'|'bar'|'pie'|'card';kpi:string;title:string;window_s:number;step_s:number;layout:Layout;kpi_available?:boolean;time_range?:GraphTimeRange;aggregation?:GraphAggregation};
export type Metadata = {name:string;description:string;visibility:'private'|'shared';columns?:ColumnCount;technology?:DashboardTechnology};
export type Summary = Metadata & {id:string;owner_role:string;owner_user_id?:string;revision:number;archived:boolean;updated_at_ns:string;widget_count:number};
export type Dashboard = Omit<Summary,'widget_count'> & {created_at_ns:string;widgets:Widget[];visual?:DashboardVisual;time_range?:TimeRange;aggregation?:TemporalAggregation};
const endpoint = (id?:string) => id ? '/dashboards/'+encodeURIComponent(id) : '/dashboards';
export const dashboardList = (signal:AbortSignal) => request<Summary[]>(endpoint(),{signal}).then(result=>result.data);
export const dashboardGet = (id:string,signal?:AbortSignal) => request<Dashboard & {visual?:DashboardVisual}>(endpoint(id),signal ? {signal} : {}).then(result=>decodeDashboard(result.data));
export function dashboardDelete(id:string,revision:number) {
  return request<{id:string;deleted:true}>(endpoint(id),{method:'DELETE',body:{revision}}).then(result=>result.data);
}
export function dashboardWrite(input:Metadata & {widgets?:Widget[];time_range?:TimeRange;aggregation?:TemporalAggregation}, target?:Dashboard, archived = false) {
  // ALL is the default and is never written, so dashboards that do not use the classification are saved exactly as before.
  const technology=dashboardTechnology(input.technology);
  const extended=technology!=='ALL'||!!target?.visual||!!input.columns||!!input.widgets?.some(widget=>widget.graph)||!!target?.widgets.some(widget=>widget.graph);
  if(!archived&&!extended&&(input.aggregation||input.widgets?.some(widget=>widget.aggregation&&(widget.aggregation==='global'||fixedAggregationStep(widget.aggregation)==null))))throw new PolarisApiError('DASHBOARD_AGGREGATION_UNSUPPORTED','Le serveur ne permet pas encore d’enregistrer l’agrégation globale ou calendaire.',400);
  // Lab 2.42 rejects time_range with DASHBOARD_FIELD_UNKNOWN. Never discard it silently.
  if(!archived&&!extended&&requiresAdvancedTime(input))throw new PolarisApiError('DASHBOARD_TIME_RANGE_UNSUPPORTED','Le serveur ne permet pas encore d’enregistrer les périodes globales ou personnalisées avancées.',400);
  const {name,description,visibility,columns,widgets=[]}=input;
  const visual:DashboardVisual={...(columns?{columns}:{}),...(input.time_range?{time:input.time_range}:{}),...(input.aggregation?{aggregation:input.aggregation}:{}),...(technology!=='ALL'?{technology}:{})};
  const body={name,description,visibility,...(extended?{visual}:{}),widgets:widgets.map(widget=>({kpi:widget.graph?(widget.graph.series[0]?.kpi??''):widget.kpi,title:widget.title,...legacyWidgetTime(widget),layout:widget.layout,...(widget.graph?{graph:widget.graph}:widget.content?{content:widget.content}:{})})), ...(target?{revision:target.revision,archived}:{})};
  const options:RequestOptions={method:target?'PUT':'POST',body};
  return request<Dashboard & {visual?:DashboardVisual}>(endpoint(target?.id),options).then(result=>decodeDashboard(result.data));
}
function decodeDashboard(value: Dashboard & {visual?:DashboardVisual}): Dashboard {
  const {visual,...data}=value;
  return {...data,...(visual?{visual}:{}),...(visual?.columns?{columns:visual.columns}:{}),...(visual?.time?{time_range:visual.time}:{}),...(visual?.aggregation?{aggregation:visual.aggregation}:{}),
    ...(dashboardTechnology(visual?.technology)!=='ALL'?{technology:dashboardTechnology(visual?.technology)}:{})};
}
export function fits(layout:Layout,widgets:Widget[],maxY=1000) {
  const {x,y,w,h}=layout;
  return x>=0 && y>=0 && y<=maxY && w>=1 && h>=1 && h<=100 && x+w<=12 &&
    widgets.every(({layout:b})=>x+w<=b.x||b.x+b.w<=x||y+h<=b.y||b.y+b.h<=y);
}
export function nextLayout(widgets:Widget[], w=6, h=5,maxY=1000):Layout {
  if(!fits({x:0,y:0,w,h},[],maxY))throw new Error('Dimensions de graphique invalides');
  for(let y=0;y<=maxY;y++) for(let x=0;x<=12-w;x++){
    const layout={x,y,w,h};
    if(fits(layout,widgets,maxY)) return layout;
  }
  throw new Error('Grille pleine');
}
