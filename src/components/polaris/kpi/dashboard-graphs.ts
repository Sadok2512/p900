import type { CatalogueKpi } from './catalogue-charts';
import type { Dashboard, Widget } from './dashboard-api';
import { dashboardGraphAggregation, dashboardGraphTime, widgetAggregation, widgetTime } from './dashboard-time';
import { NETWORK_KPIS } from './network-kpis';
import { DEFAULT_AGGREGATION } from './temporal-aggregation';
import { DEFAULT_TIME_RANGE, rangeValidation, type TimeRange } from './time-range';
import { accepts, createGraph, graphKinds, graphSeries, type Graph } from './visual-graph';

export const DEFAULT_DASHBOARD_GRAPH_RANGE={mode:'relative',minutes:60,zone:'UTC'} satisfies TimeRange;

export function resolveDashboardGraph(widget:Widget,dashboard:Dashboard):Graph|undefined {
  const prior=widget.graph;
  if(!prior&&(widget.kpi_available===false||!NETWORK_KPIS.some(series=>series.id===widget.kpi)))return undefined;
  const legacy=()=>{
    const series=graphSeries(widget.kpi,0);
    if(widget.visualization==='bar')series.kind='bar';
    const graph=createGraph([series]);
    if(widget.visualization==='pie'||widget.visualization==='card')graph.kind=widget.visualization;
    return graph;
  };
  return {
    ...(prior??legacy()),
    time:dashboardGraphTime({...widget,time_range:prior?.time??widgetTime(widget)},dashboard.time_range??DEFAULT_TIME_RANGE),
    aggregation:dashboardGraphAggregation({...widget,aggregation:prior?.aggregation??widgetAggregation(widget)},dashboard.aggregation??DEFAULT_AGGREGATION),
  };
}

export function prepareDashboardEdit(dashboard:Dashboard):Dashboard {
  const {time_range:_time,aggregation:_aggregation,...data}=dashboard;
  return {...data,widgets:dashboard.widgets.map(widget=>{
    const graph=resolveDashboardGraph(widget,dashboard);
    if(!graph)return widget;
    const {time_range:_time,aggregation:_aggregation,...rest}=widget;
    return {...rest,graph};
  })};
}

export function validateGraphDraft(graph:Graph,now:number,definitions:readonly CatalogueKpi[]=[]):string|undefined {
  if(graph.time.mode==='global'||graph.aggregation==='global'||rangeValidation(graph.time,now))return 'La période du graphique est invalide.';
  if(!graphKinds(graph,definitions).includes(graph.kind)||graph.series.some(series=>!accepts(graph,series.kpi,series.axis,series.id,definitions)))return 'Les séries ou les axes sont incompatibles.';
  for(const axis of Object.values(graph.axes)){
    if(axis.min!=null&&!Number.isFinite(axis.min)||axis.max!=null&&!Number.isFinite(axis.max)||
      axis.min!=null&&axis.max!=null&&axis.min>=axis.max||
      axis.logarithmic&&(axis.min!=null&&axis.min<=0||axis.max!=null&&axis.max<=0)){
      return 'Les limites de l’axe sont invalides.';
    }
  }
  return undefined;
}
