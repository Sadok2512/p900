import { useEffect, useState } from 'react';
import { fits, type Layout, type Widget } from './dashboard-api';
import { createGraph, graphSeries, type Graph } from './visual-graph';
import { DEFAULT_TIME_RANGE } from './time-range';
import { DEFAULT_AGGREGATION } from './temporal-aggregation';

export type CatalogueEditor={graph:Graph;title:string};
type Workspace={
  widgets:Widget[];kpi?:string;selected?:string|undefined;editor?:CatalogueEditor|undefined;sheet:boolean;panelWidth:number;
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
        return {...ws,panelWidth:Number.isFinite(ws.panelWidth)?Math.min(520,Math.max(320,ws.panelWidth)):390};
      }
    }
  } catch { /* The catalogue can reopen without browser storage. */ }
  const first=catalogueWidget({x:0,y:0,w:12,h:7},'kpi.sessions.total');
  return {widgets:[first],selected:first.graph?.id,sheet:false,panelWidth:390};
}

export function useCatalogueWorkspace(scope:string) {
  const key='polaris-catalogue-workspace-v1:'+scope;
  const [workspace,setWorkspace]=useState(()=>restore(key));
  useEffect(()=>{try{sessionStorage.setItem(key,JSON.stringify(workspace));}catch{/* In-memory state remains available. */}},[key,workspace]);
  const patch=(fields:Partial<Workspace>)=>setWorkspace(current=>({...current,...fields}));
  return {workspace,patch};
}

/** Resolve overlap downward in stable grid order, without changing widget sizes. */
export function placeCatalogueWidget(widgets:Widget[],index:number,layout:Layout):Widget[] {
  const target=widgets[index];
  if(!target||layout.w<3||layout.h<3||!fits(layout,[],Number.MAX_SAFE_INTEGER))return widgets;
  if(Object.keys(layout).every(key=>layout[key as keyof Layout]===target.layout[key as keyof Layout]))return widgets;
  const moved={...target,layout};
  const placed=[moved];
  const result=[...widgets];
  result[index]=moved;
  const others=widgets.map((widget,i)=>({widget,i})).filter(({i})=>i!==index)
    .sort((a,b)=>a.widget.layout.y-b.widget.layout.y||a.widget.layout.x-b.widget.layout.x||a.i-b.i);
  for(const {widget,i} of others){
    const original=widget.layout;
    let y=original.y;
    for(;;){
      const blockers=placed.filter(({layout:b})=>original.x<b.x+b.w&&b.x<original.x+original.w&&y<b.y+b.h&&b.y<y+original.h);
      if(!blockers.length)break;
      y=Math.max(...blockers.map(({layout:b})=>b.y+b.h));
    }
    const next=y===original.y?widget:{...widget,layout:{...original,y}};
    if(!fits(next.layout,[],Number.MAX_SAFE_INTEGER))return widgets;
    result[i]=next;
    placed.push(next);
  }
  return result;
}
