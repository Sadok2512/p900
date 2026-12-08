import { describe, expect, it } from 'vitest';
import { fits, nextLayout } from './dashboard-api';
import { catalogueWidget } from './catalogue-workspace';
import { alignWidgets, reorderWidgets } from './GridColumns';

describe('Catalogue workspace layout',()=>{
  it('places 20 separate widgets without changing the existing graphs',()=>{
    const first=catalogueWidget({x:0,y:0,w:12,h:6},'kpi.sessions.total');
    const widgets=[first];
    for(let i=1;i<20;i++)widgets.push(catalogueWidget(nextLayout(widgets,6,6,Number.MAX_SAFE_INTEGER)));
    expect(widgets[0]).toBe(first);
    expect(new Set(widgets.map(widget=>widget.graph?.id)).size).toBe(20);
    expect(widgets.every((widget,i)=>fits(widget.layout,widgets.filter((_,index)=>index!==i)))).toBe(true);
  });

  it('snaps reordered graphs to equal cells and preserves their settings',()=>{
    const first=catalogueWidget({x:0,y:0,w:6,h:5},'kpi.sessions.total');
    const second=catalogueWidget({x:6,y:0,w:6,h:5});
    const reordered=reorderWidgets([first,second],0,1);
    expect(alignWidgets(reordered,2).map(widget=>widget.layout)).toEqual([
      {x:0,y:0,w:6,h:6},{x:6,y:0,w:6,h:6},
    ]);
    expect(alignWidgets(reordered,1)[1]?.graph).toBe(first.graph);
  });
});
