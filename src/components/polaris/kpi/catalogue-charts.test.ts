import { describe, expect, it } from 'vitest';
import { fits, nextLayout } from './dashboard-api';
import { catalogueWidget } from './catalogue-workspace';
import { alignWidgets, clampSize, fixedHeight, reorderWidgets, WIDGET_ROW_PX, withDefaultSize } from './GridColumns';
import { newContent } from './dashboard-content';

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
