import type { GraphAggregation } from './temporal-aggregation';
import { effectiveRange, type GraphTimeRange, type TimeRange } from './time-range';

export type CatalogueKpi={id:string;name:string;en?:string;unit:string;group:string;source?:'reference';status?:string;definition?:string;code?:string;catalogueId?:string;refs?:string;num?:string;den?:string};
export type CatalogueSeries={id:string;axis:'left'|'right';style:'line'|'bar'|'points'};
export type CatalogueGraph={id:number;series:CatalogueSeries[];time:GraphTimeRange;aggregation?:GraphAggregation;refreshSeconds?:number;grid?:boolean;xGrid?:boolean;tooltip?:boolean;crosshair?:boolean};
export const initialGraph=():CatalogueGraph=>({id:1,series:[{id:'kpi.sessions.total',axis:'left',style:'line'}],time:{mode:'global'}});
export function addCatalogueGraph(graphs:CatalogueGraph[],id:number):CatalogueGraph[] {
  return graphs.length>=2?graphs:[...graphs,{id,series:[],time:{mode:'global'}}];
}
export function addCatalogueSeries(graph:CatalogueGraph,kpi:CatalogueKpi,definitions:readonly CatalogueKpi[]):{graph:CatalogueGraph;error?:'incompatible'} {
  if(graph.series.some(s=>s.id===kpi.id))return {graph};
  const discrete=(id:string)=>id.startsWith('kpi.probe.')||id==='kpi.causes.top';
  if(graph.series.length&&(discrete(kpi.id)||graph.series.some(s=>discrete(s.id))))return {graph,error:'incompatible'};
  const left=graph.series.find(s=>s.axis==='left');
  const right=graph.series.find(s=>s.axis==='right');
  const unit=(series:CatalogueSeries|undefined)=>definitions.find(d=>d.id===series?.id)?.unit;
  const axis=!left||unit(left)===kpi.unit?'left':!right||unit(right)===kpi.unit?'right':null;
  if(!axis)return {graph,error:'incompatible'};
  return {graph:{...graph,series:[...graph.series,{id:kpi.id,axis,style:'line'}]}};
}
export function setSeriesAxis(graph:CatalogueGraph,id:string,axis:'left'|'right',definitions:readonly CatalogueKpi[]):CatalogueGraph {
  const kpi=definitions.find(d=>d.id===id);
  if(!kpi||graph.series.some(s=>s.id!==id&&s.axis===axis&&definitions.find(d=>d.id===s.id)?.unit!==kpi.unit))return graph;
  return {...graph,series:graph.series.map(s=>s.id===id?{...s,axis}:s)};
}
export const catalogueRange=(graph:CatalogueGraph,global:TimeRange)=>effectiveRange(global,graph.time);
export function measuredValue(value:unknown,unit:string):number|null {
  return typeof value==='number'&&Number.isFinite(value)?value*(unit==='%'?100:1):null;
}