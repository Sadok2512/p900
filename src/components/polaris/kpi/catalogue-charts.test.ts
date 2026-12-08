import { describe, expect, it } from 'vitest';
import { fits, nextLayout } from './dashboard-api';
import { cancelEditor, catalogueWidget, clampGraphHeight, displayKpiWidget, stepGraphHeight, withVisualChanges } from './catalogue-workspace';
import { graphSeries } from './visual-graph';
import { alignWidgets, clampSize, fixedHeight, reorderWidgets, WIDGET_ROW_PX, withDefaultSize } from './GridColumns';
import { newContent } from './dashboard-content';

describe('Catalogue graph height',()=>{
  it('starts at 400 px and moves by 50 px between 250 and 800 px',()=>{
    expect(clampGraphHeight(undefined)).toBe(400);
    expect(stepGraphHeight(400,1)).toBe(450);
    expect(stepGraphHeight(400,-1)).toBe(350);
    expect(stepGraphHeight(250,-1)).toBe(250);
    expect(stepGraphHeight(800,1)).toBe(800);
    expect(clampGraphHeight(120)).toBe(250);
    expect(clampGraphHeight(5000)).toBe(800);
  });
});

describe('Catalogue workspace layout',()=>{
  it('places 20 separate widgets without changing the existing graphs',()=>{
    const first=catalogueWidget({x:0,y:0,w:12,h:6},'kpi.sessions.total');
    const widgets=[first];
    for(let i=1;i<20;i++)widgets.push(catalogueWidget(nextLayout(widgets,6,6,Number.MAX_SAFE_INTEGER)));
    expect(widgets[0]).toBe(first);
    expect(new Set(widgets.map(widget=>widget.graph?.id)).size).toBe(20);
    expect(widgets.every((widget,i)=>fits(widget.layout,widgets.filter((_,index)=>index!==i)))).toBe(true);
  });

  it('snaps reordered graphs to the grid and preserves their size and settings',()=>{
    const first=catalogueWidget({x:0,y:0,w:6,h:5},'kpi.sessions.total');
    const second=catalogueWidget({x:6,y:0,w:6,h:5});
    const reordered=reorderWidgets([first,second],0,1);
    expect(alignWidgets(reordered,2).map(widget=>widget.layout)).toEqual([
      {x:0,y:0,w:6,h:5},{x:6,y:0,w:6,h:5},
    ]);
    expect(alignWidgets(reordered,1)[1]?.graph).toBe(first.graph);
  });

  it('keeps a resized widget size, packs without overlap and lets default-width graphs follow the column count',()=>{
    const graph=(w:number,h=6)=>catalogueWidget({x:0,y:0,w,h});
    const header={...graph(12,2),content:newContent('header')};
    const resized=alignWidgets([header,graph(6),graph(8,4),graph(6)],2);
    expect(resized.map(widget=>widget.layout)).toEqual([
      {x:0,y:0,w:12,h:2},{x:0,y:2,w:6,h:6},{x:0,y:8,w:8,h:4},{x:0,y:12,w:6,h:6},
    ]);
    expect(resized.every((widget,i)=>fits(widget.layout,resized.filter((_,index)=>index!==i)))).toBe(true);
    // Switching 2 → 3 per row: graphs still at the default width follow, the resized one keeps its width.
    expect(alignWidgets(resized,3,2).map(widget=>widget.layout.w)).toEqual([12,4,8,4]);
  });

  it('bounds resizing to readable sizes and marks only resized widgets with a fixed height',()=>{
    const graph=catalogueWidget({x:0,y:0,w:6,h:6});
    expect(clampSize(graph,{w:1,h:1})).toEqual({w:3,h:3});
    expect(clampSize(graph,{w:40,h:40})).toEqual({w:12,h:20});
    const separator={...graph,content:newContent('separator')};
    expect(clampSize(separator,{w:1,h:9})).toEqual({w:2,h:1});
    expect(fixedHeight(graph,2)).toBeUndefined();
    expect(fixedHeight({...graph,layout:{...graph.layout,h:8}},2)).toBe(8*WIDGET_ROW_PX+2);
    expect(withDefaultSize({...graph,content:newContent('value')},2).layout).toMatchObject({w:3,h:2});
  });
});

describe('Display KPI workflow',()=>{
  it('creates a separate graph titled after the KPI with it as first series',()=>{
    const widget=displayKpiWidget('kpi.sessions.failed','Sessions en échec');
    expect(widget.title).toBe('Sessions en échec');
    expect(widget.graph?.series.map(series=>series.kpi)).toEqual(['kpi.sessions.failed']);
    expect(displayKpiWidget('kpi.sessions.failed','x').graph?.id).not.toBe(widget.graph?.id);
  });

  it('removes an unconfigured graph on Cancel and leaves the other graphs untouched',()=>{
    const existing=catalogueWidget({x:0,y:0,w:12,h:6},'kpi.sessions.total');
    const created=displayKpiWidget('kpi.sessions.failed','Sessions en échec');
    const remaining=cancelEditor([existing,created],{graph:created.graph!,title:created.title,pending:true});
    expect(remaining).toEqual([existing]);
    expect(remaining[0]).toBe(existing);
  });

  it('restores a configured graph to its applied state on Cancel',()=>{
    const applied=displayKpiWidget('kpi.sessions.failed','Sessions en échec');
    const shown={...applied,title:'Autre',graph:{...applied.graph!,legend:false}};
    expect(cancelEditor([shown],{graph:shown.graph,title:'Autre',base:{graph:applied.graph!,title:applied.title}})).toEqual([applied]);
  });

  it('shows display changes at once and keeps data changes for Apply',()=>{
    const applied=displayKpiWidget('kpi.sessions.total','Sessions observées').graph!;
    const first=applied.series[0]!;
    const draft={...applied,legend:false,grid:false,aggregation:'1h' as const,time:{mode:'relative' as const,minutes:1440,zone:'UTC' as const},
      series:[{...first,color:'#2563EB',kind:'bar' as const,kpi:'kpi.sessions.failed'},graphSeries('kpi.sessions.failed',1)]};
    const shown=withVisualChanges(applied,draft);
    expect(shown).toMatchObject({legend:false,grid:false,aggregation:applied.aggregation,time:applied.time});
    expect(shown.series).toEqual([{...first,color:'#2563EB',kind:'bar'}]);
  });
});
