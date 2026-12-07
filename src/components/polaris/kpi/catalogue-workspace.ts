import { useEffect, useState } from 'react';
import { type ColumnCount } from './GridColumns';
import { type Layout, type Widget } from './dashboard-api';
import { createGraph, graphSeries, type Graph } from './visual-graph';
import { DEFAULT_TIME_RANGE } from './time-range';
import { DEFAULT_AGGREGATION } from './temporal-aggregation';

export type CatalogueEditor={graph:Graph;title:string};
type Workspace={
  widgets:Widget[];kpi?:string;selected?:string|undefined;editor?:CatalogueEditor|undefined;sheet:boolean;panelWidth:number;columns:ColumnCount;
};

export function catalogueWidget(layout:Layout,kpi?:string):Widget {
  return {kpi:kpi??'',title:'',window_s:3600,step_s:900,layout,
    graph:{...createGraph(kpi?[graphSeries(kpi,0)]:[]),time:DEFAULT_TIME_RANGE,aggregation:DEFAULT_AGGREGATION}};
}

function restore(key:string):Workspace {
  try {
    const saved:unknown=JSON.parse(sessionStorage.getItem(key)??'null');
    if(saved&&typeof saved==='object'&&'widgets' in saved&&Array.isArray(saved.widgets)){
      const ws=saved as Workspace;
      if(ws.widgets.every(widget=>widget.graph?.id&&widget.graph.time&&widget.graph.axes&&Array.isArray(widget.graph.series)&&widget.layout&&
        Number.isInteger(widget.layout.x)&&Number.isInteger(widget.layout.y)&&Number.isInteger(widget.layout.w)&&Number.isInteger(widget.layout.h))){
        const widgets=ws.columns?ws.widgets:ws.widgets.slice().sort((a,b)=>a.layout.y-b.layout.y||a.layout.x-b.layout.x);
        return {...ws,widgets,columns:ws.columns===2||ws.columns===3?ws.columns:1,panelWidth:Number.isFinite(ws.panelWidth)?Math.min(520,Math.max(320,ws.panelWidth)):390};
      }
    }
  } catch { /* The catalogue can reopen without browser storage. */ }
  const first=catalogueWidget({x:0,y:0,w:12,h:7},'kpi.sessions.total');
  return {widgets:[first],selected:first.graph?.id,sheet:false,panelWidth:390,columns:1};
}

export function useCatalogueWorkspace(scope:string) {
  const key='polaris-catalogue-workspace-v1:'+scope;
  const [workspace,setWorkspace]=useState(()=>restore(key));
  useEffect(()=>{try{sessionStorage.setItem(key,JSON.stringify(workspace));}catch{/* In-memory state remains available. */}},[key,workspace]);
  const patch=(fields:Partial<Workspace>)=>setWorkspace(current=>({...current,...fields}));
  return {workspace,patch};
}
