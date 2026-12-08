import type { CatalogueKpi } from './catalogue-charts';
import { NETWORK_KPIS } from './network-kpis';
import type { GraphAggregation, TemporalAggregation } from './temporal-aggregation';
import type { GraphTimeRange } from './time-range';

export const SERIES_COLORS = ['kpi-accent','chart-1','chart-2','chart-3','chart-4','chart-5'] as const;
const SERIES_COLOR_TOKENS: Record<typeof SERIES_COLORS[number], string> = {
  'kpi-accent': 'polaris-turquoise',
  'chart-1': 'polaris-amber',
  'chart-2': 'polaris-violet',
  'chart-3': 'polaris-blue',
  'chart-4': 'polaris-green',
  'chart-5': 'polaris-slate',
};
export const graphColor = (color:string) => {
  const token=SERIES_COLORS.find(item=>item===color);
  return token ? `var(--${SERIES_COLOR_TOKENS[token]})` : color;
};
export const KPI_SERIES_PALETTE = SERIES_COLORS.map(graphColor);
export type SeriesKind = 'line'|'bar'|'points'|'area'|'line-points'|'area-points'|'step';
export type GraphKind = 'cartesian'|'pie'|'donut'|'card'|'gauge'|'table'|'histogram';
export type AxisSide = 'left'|'right';
export type Axis = { title:string; min:number|null; max:number|null; decimals:number; logarithmic:boolean; enabled?:boolean };
export type GraphSeries = {
  id:string; kpi:string; alias:string; color:string; kind:SeriesKind; axis:AxisSide; visible:boolean;
  aggregation?:TemporalAggregation; dash:'solid'|'dashed'|'dotted'; width:number; opacity:number; pointSize:number; pointShape:'circle'|'square'; barWidth:number;
  areaOpacity?:number; areaColor?:string; areaBorder?:boolean; barRadius?:number; maxBarWidth?:number; barLabels?:boolean;
};
export const KPI_DIMENSIONS=['cause','cell_id','registration_type','attach_type','update_type','rrc_establishment_cause','pdu_session_type'] as const;
export type KpiDimension=typeof KPI_DIMENSIONS[number];
export type DimensionDisplay='line'|'line-points'|'area'|'stacked-area'|'grouped-bars'|'stacked-bars'|'percent-bars'|'table';
export type Graph = {
  rowColumns?:1|2|3;
  dimensions?:KpiDimension[]; dimensionDisplay?:DimensionDisplay;
  id:string; legacyStep?:number; refreshSeconds?:number; series:GraphSeries[]; kind:GraphKind; axes:Record<AxisSide,Axis>;
  time:GraphTimeRange; aggregation:GraphAggregation; showTitle:boolean; legend:boolean; grid:boolean; tooltip:boolean;
  xSeries?:string; xMin?:number; xMax?:number; xDecimals?:number; xCategorySort?:'observed'|'alphabetical'; xTitle?:string; xLabels?:boolean; xTicks?:number; xFormat?:'date-time'|'time'; background?:'panel'|'workspace';
  stackBars?:boolean; xGrid?:boolean; crosshair?:boolean; showThresholds?:boolean; seriesLabels?:boolean; showCurrent?:boolean;
  histogram?:{bins?:number; width?:number; min?:number; max?:number; percent?:boolean};
  thresholds:{value:number;label:string;color:string;axis:AxisSide;dash:GraphSeries['dash']}[];
};
// getRandomValues is available on the lab's plain HTTP origin.
export function newGraphId():string {
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]! & 0x0f) | 0x40;
  bytes[8]=(bytes[8]! & 0x3f) | 0x80;
  const hex=Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}

export const KPI_DRAG = 'application/x-polaris-kpi';
export const unitFor = (id:string,definitions:readonly CatalogueKpi[]=[])=>(definitions.find(kpi=>kpi.id===id)??NETWORK_KPIS.find(kpi=>kpi.id===id))?.unit;
export const graphSeries = (kpi:string,index:number,axis:AxisSide='left'):GraphSeries => ({
  id:newGraphId(),kpi,alias:'',color:SERIES_COLORS[index%SERIES_COLORS.length]??SERIES_COLORS[0],kind:'line',axis,visible:true,dash:'solid',width:2,opacity:1,pointSize:3,pointShape:'circle',barWidth:0.65,
});
const axis = ():Axis=>({title:'',min:null,max:null,decimals:2,logarithmic:false});
export function createGraph(series:GraphSeries[] = []):Graph {
  return {id:newGraphId(),series,kind:series[0]?.kpi==='kpi.causes.top'?'pie':'cartesian',axes:{left:axis(),right:axis()},time:{mode:'global'},aggregation:'global',showTitle:true,legend:true,grid:true,tooltip:true,thresholds:[]};
}
export function accepts(graph:Graph,kpi:string,side:AxisSide,except?:string,definitions:readonly CatalogueKpi[]=[]) {
  const unit=unitFor(kpi,definitions);
  if(!unit)return false;
  const others=graph.series.filter(s=>s.id!==except);
  if(graph.dimensions?.length&&others.length)return false;
  const discrete=(id:string)=>id==='kpi.causes.top'||id.startsWith('kpi.probe.');
  if(discrete(kpi)||others.some(s=>discrete(s.kpi)))return others.length===0;
  return others.every(s=>s.axis!==side||unitFor(s.kpi,definitions)===unit);
}
export function graphKinds(graph:Graph,definitions:readonly CatalogueKpi[]=[]):GraphKind[] {
  if(graph.dimensions?.length)return ['cartesian','table'];
  if(graph.series.length===0)return ['cartesian','table'];
  if(graph.series[0]?.kpi==='kpi.causes.top')return ['pie','donut','table','cartesian'];
  if(graph.series.length===1)return unitFor(graph.series[0]!.kpi,definitions)==='%'?['cartesian','card','gauge','histogram','table']:['cartesian','card','histogram','table'];
  return ['cartesian','table'];
}
export function numericXOptions(graph:Graph):GraphSeries[] {
  if(graph.kind!=='cartesian'||graph.series.length<2)return [];
  const interval=graph.series[0]?.aggregation??graph.aggregation;
  if(!graph.series.every(series=>NETWORK_KPIS.some(kpi=>kpi.id===series.kpi&&kpi.id!=='kpi.causes.top')
    &&(series.aggregation??graph.aggregation)===interval&&(!graph.legacyStep||!!series.aggregation===!!graph.series[0]?.aggregation)))return [];
  return graph.series.filter(series=>graph.series.some(other=>other.kpi!==series.kpi));
}

export function cloneGraph(graph:Graph):Graph {
  const copy=structuredClone(graph);
  copy.id=newGraphId();
  for(const series of copy.series){
    const id=newGraphId();
    if(copy.xSeries===series.id)copy.xSeries=id;
    series.id=id;
  }
  return copy;
}
export type DashboardVisual = { columns?:1|2|3; technology?:'ALL'|'LTE'|'NR'; time?:import('./time-range').TimeRange; aggregation?:TemporalAggregation };
