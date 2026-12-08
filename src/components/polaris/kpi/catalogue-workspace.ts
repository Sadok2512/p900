import { useEffect, useState } from 'react';
import { type ColumnCount } from './GridColumns';
import { type Layout, type Widget } from './dashboard-api';
import { createGraph, graphKinds, graphSeries, type Graph } from './visual-graph';
import type { CatalogueKpi } from './catalogue-charts';
import { DEFAULT_TIME_RANGE } from './time-range';
import { DEFAULT_AGGREGATION } from './temporal-aggregation';

/** `pending` marks a Display KPI graph awaiting its first OK; `base` is what Cancel restores. */
export type CatalogueEditor={graph:Graph;title:string;base?:{graph:Graph;title:string};pending?:boolean};
type Workspace={
  widgets:Widget[];kpi?:string;selected?:string|undefined;editor?:CatalogueEditor|undefined;sheet:boolean;panelWidth:number;columns:ColumnCount;graphHeight:number;
};

/** Height shared by every graph of the catalogue workspace, in pixels. */
export const GRAPH_HEIGHT={initial:400,min:250,max:800,step:50} as const;

export function clampGraphHeight(value:unknown):number {
  if(typeof value!=='number'||!Number.isFinite(value))return GRAPH_HEIGHT.initial;
  return Math.min(GRAPH_HEIGHT.max,Math.max(GRAPH_HEIGHT.min,Math.round(value)));
}

/** One press of minus (-1) or plus (1): 50 px, never past the limits. */
export function stepGraphHeight(current:number,direction:-1|1):number {
  return clampGraphHeight(clampGraphHeight(current)+direction*GRAPH_HEIGHT.step);
}

export function catalogueWidget(layout:Layout,kpi?:string):Widget {
  return {kpi:kpi??'',title:'',window_s:3600,step_s:900,layout,
    graph:{...createGraph(kpi?[graphSeries(kpi,0)]:[]),time:DEFAULT_TIME_RANGE,aggregation:DEFAULT_AGGREGATION}};
}

/** Display KPI: a separate graph titled after the KPI, with it as first series. */
export function displayKpiWidget(kpi:string,title:string):Widget {
  return {...catalogueWidget({x:0,y:0,w:12,h:6},kpi),title};
}

/**
 * Display changes of a draft show at once; what changes the measurements requested
 * (series list, KPI, period, aggregation, grouping, X source) waits for Apply.
 */
export function withVisualChanges(applied:Graph,draft:Graph,definitions:readonly CatalogueKpi[]=[]):Graph {
  const series=applied.series.map(current=>{
    const edited=draft.series.find(item=>item.id===current.id);
    if(!edited)return current;
    const {aggregation:_aggregation,...visual}=edited;
    return {...visual,kpi:current.kpi,...(current.aggregation?{aggregation:current.aggregation}:{})};
  });
  const {legacyStep:_step,dimensions:_dimensions,dimensionDisplay,xSeries:_x,...visual}=draft;
  const next:Graph={...visual,series,time:applied.time,aggregation:applied.aggregation,kind:applied.kind,
    ...(applied.legacyStep!==undefined?{legacyStep:applied.legacyStep}:{}),
    ...(applied.dimensions?{dimensions:applied.dimensions}:{}),
    ...(applied.dimensions?.length&&dimensionDisplay?{dimensionDisplay}:{}),
    ...(applied.xSeries!==undefined?{xSeries:applied.xSeries}:{})};
  if(graphKinds(next,definitions).includes(draft.kind))next.kind=draft.kind;
  return next;
}

/** Closing the settings without validating: an unconfigured graph disappears, a configured one returns to its applied state. */
export function cancelEditor(widgets:readonly Widget[],editor:CatalogueEditor|undefined):Widget[] {
  if(!editor)return [...widgets];
  if(editor.pending)return widgets.filter(widget=>widget.graph?.id!==editor.graph.id);
  const base=editor.base;
  return widgets.map(widget=>base&&widget.graph?.id===editor.graph.id?{...widget,graph:base.graph,title:base.title}:widget);
}

function restore(key:string):Workspace {
  try {
    const saved:unknown=JSON.parse(sessionStorage.getItem(key)??'null');
    if(saved&&typeof saved==='object'&&'widgets' in saved&&Array.isArray(saved.widgets)){
      const ws=saved as Workspace;
      if(ws.widgets.every(widget=>widget.graph?.id&&widget.graph.time&&widget.graph.axes&&Array.isArray(widget.graph.series)&&widget.layout&&
        Number.isInteger(widget.layout.x)&&Number.isInteger(widget.layout.y)&&Number.isInteger(widget.layout.w)&&Number.isInteger(widget.layout.h))){
        const widgets=ws.columns?ws.widgets:ws.widgets.slice().sort((a,b)=>a.layout.y-b.layout.y||a.layout.x-b.layout.x);
        return {...ws,widgets,graphHeight:clampGraphHeight(ws.graphHeight),columns:ws.columns===2||ws.columns===3?ws.columns:1,panelWidth:Number.isFinite(ws.panelWidth)?Math.min(520,Math.max(320,ws.panelWidth)):390};
      }
    }
  } catch { /* The catalogue can reopen without browser storage. */ }
  const first=catalogueWidget({x:0,y:0,w:12,h:7},'kpi.sessions.total');
  return {widgets:[first],selected:first.graph?.id,sheet:false,panelWidth:390,columns:1,graphHeight:GRAPH_HEIGHT.initial};
}

export function useCatalogueWorkspace(scope:string) {
  const key='polaris-catalogue-workspace-v1:'+scope;
  const [workspace,setWorkspace]=useState(()=>restore(key));
  useEffect(()=>{try{sessionStorage.setItem(key,JSON.stringify(workspace));}catch{/* In-memory state remains available. */}},[key,workspace]);
  const patch=(fields:Partial<Workspace>)=>setWorkspace(current=>({...current,...fields}));
  return {workspace,patch};
}
