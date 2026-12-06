import { describe, expect, it } from 'vitest';
import { fits, nextLayout } from './dashboard-api';
import { catalogueWidget, placeCatalogueWidget } from './catalogue-workspace';

describe('Catalogue workspace layout',()=>{
  it('places 20 separate widgets without changing the existing graphs',()=>{
    const first=catalogueWidget({x:0,y:0,w:12,h:6},'kpi.sessions.total');
    const widgets=[first];
    for(let i=1;i<20;i++)widgets.push(catalogueWidget(nextLayout(widgets,6,6,Number.MAX_SAFE_INTEGER)));
    expect(widgets[0]).toBe(first);
    expect(new Set(widgets.map(widget=>widget.graph?.id)).size).toBe(20);
    expect(widgets.every((widget,i)=>fits(widget.layout,widgets.filter((_,index)=>index!==i)))).toBe(true);
  });

  it('moves colliding widgets downward while preserving their graph settings and rejects invalid dimensions',()=>{
    const first=catalogueWidget({x:0,y:0,w:6,h:5},'kpi.sessions.total');
    const second=catalogueWidget({x:6,y:0,w:6,h:5});
    const widgets=[first,second];
    const moved=placeCatalogueWidget(widgets,0,{x:0,y:0,w:8,h:7});
    expect(moved.map(widget=>widget.layout)).toEqual([{x:0,y:0,w:8,h:7},{x:6,y:7,w:6,h:5}]);
    expect(moved[1]?.graph).toBe(second.graph);
    expect(placeCatalogueWidget(widgets,0,{x:0,y:0,w:2,h:2})).toBe(widgets);
  });
});
