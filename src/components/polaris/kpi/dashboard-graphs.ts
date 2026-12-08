import type { CatalogueKpi } from './catalogue-charts';
import type { Dashboard, Widget } from './dashboard-api';
import { dashboardGraphAggregation, dashboardGraphTime, widgetAggregation, widgetTime } from './dashboard-time';
import { NETWORK_KPIS } from './network-kpis';
import { DEFAULT_AGGREGATION } from './temporal-aggregation';
import { DEFAULT_TIME_RANGE, rangeValidation, type TimeRange } from './time-range';
import { accepts, createGraph, graphKinds, graphSeries, numericXOptions, type Graph } from './visual-graph';

export const DEFAULT_DASHBOARD_GRAPH_RANGE={mode:'relative',minutes:60,zone:'UTC'} satisfies TimeRange;

export function resolveDashboardGraph(widget:Widget,dashboard:Dashboard):Graph|undefined {
  if(widget.content)return undefined;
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
  if(graph.dimensions?.length&&graph.time.mode==='absolute'&&
    [graph.time.from,graph.time.to].some(value=>Date.parse(value)%60_000!==0)){
    return 'Les bornes d’un graphique groupé doivent tomber sur une minute entière.';
  }
  if(graph.kind==='cartesian'&&graph.xSeries&&(!numericXOptions(graph).some(series=>series.id===graph.xSeries)||
    graph.series.some(series=>series.id!==graph.xSeries&&series.kind!=='points')))return 'Le nuage de points exige des tranches communes et des séries Y en mode points.';
  if(graph.xMin!=null&&graph.xMax!=null&&graph.xMin>=graph.xMax)return 'Les limites de l’axe sont invalides.';
  const bins=graph.histogram;
  if(graph.kind==='histogram'&&bins&&(
    bins.bins!=null&&(!Number.isInteger(bins.bins)||bins.bins<1||bins.bins>100)||
    bins.width!=null&&(!Number.isFinite(bins.width)||bins.width<=0)||
    bins.min!=null&&bins.max!=null&&bins.min>=bins.max
  ))return 'Les classes de l’histogramme sont invalides.';
  for(const axis of Object.values(graph.axes)){
    if(axis.min!=null&&!Number.isFinite(axis.min)||axis.max!=null&&!Number.isFinite(axis.max)||
      axis.min!=null&&axis.max!=null&&axis.min>=axis.max||
      axis.logarithmic&&(axis.min!=null&&axis.min<=0||axis.max!=null&&axis.max<=0)){
      return 'Les limites de l’axe sont invalides.';
    }
  }
  return undefined;
}
