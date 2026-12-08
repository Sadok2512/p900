import { Columns2, Columns3, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Widget } from './dashboard-api';

export type ColumnCount = 1 | 2 | 3;
const choices = [[1, Square], [2, Columns2], [3, Columns3]] as const;

export function GridColumns({value,onChange,english}:{value:ColumnCount;onChange:(value:ColumnCount)=>void;english:boolean}) {
  return <div className="kpi-segment" role="group" aria-label={english?'Graphs per row':'Graphiques par ligne'}>
    {choices.map(([columns,Icon])=>{
      const label=english?columns+' per row':columns+' par ligne';
      return <Button key={columns} type="button" variant="ghost" size="icon" title={label} aria-label={label}
        aria-pressed={value===columns} onClick={()=>onChange(columns)}><Icon aria-hidden="true" size={15}/></Button>;
    })}
  </div>;
}

export function reorderWidgets(widgets:Widget[],from:number,to:number) {
  if(from===to||from<0||to<0||from>=widgets.length||to>=widgets.length)return widgets;
  const next=widgets.slice();
  const [moved]=next.splice(from,1);
  next.splice(to,0,moved!);
  return next;
}

export const WIDGET_ROW_PX = 46;
export type WidgetSize = {w:number;h:number};

/** Size a widget takes when the user has not resized it; a height equal to this default means "automatic". */
export function defaultSize(widget:Pick<Widget,'content'|'graph'>,columns:ColumnCount):WidgetSize {
  switch(widget.content?.type){
    case 'header':return {w:12,h:2};
    case 'separator':return {w:12,h:1};
    case 'text':return {w:12,h:3};
    case 'value':return {w:3,h:2};
    default:return {w:12/(widget.graph?.rowColumns??columns),h:6};
  }
}

export function minimumSize(widget:Pick<Widget,'content'>):WidgetSize {
  return widget.content?{w:2,h:1}:{w:3,h:3};
}

export function clampSize(widget:Pick<Widget,'content'>,size:WidgetSize):WidgetSize {
  const min=minimumSize(widget);
  const bound=(value:number,low:number,high:number)=>Math.min(high,Math.max(low,Math.round(value)));
  return {w:bound(size.w,min.w,12),h:widget.content?.type==='separator'?1:bound(size.h,min.h,20)};
}

/** Fixed pixel height of a resized widget; undefined keeps the automatic height of its type. */
export function fixedHeight(widget:Widget,columns:ColumnCount) {
  if(widget.content?.type==='separator'||widget.layout.h===defaultSize(widget,columns).h)return undefined;
  return widget.layout.h*WIDGET_ROW_PX+2;
}

/**
 * Packs widgets left to right on the 12-column grid, in order, without overlap or gaps.
 * Each widget keeps the width and height stored in its layout; graphs still at the default
 * width of `previous` follow the new column count.
 */
export function alignWidgets(widgets:Widget[],columns:ColumnCount,previous?:ColumnCount) {
  let x=0,y=0,height=0;
  const whole=(value:unknown,max:number):value is number=>typeof value==='number'&&Number.isInteger(value)&&value>=1&&value<=max;
  return widgets.map(widget=>{
    const base=defaultSize(widget,columns);
    const follows=!widget.content&&previous!==undefined&&widget.layout.w===defaultSize(widget,previous).w;
    const w=follows||!whole(widget.layout.w,12)?base.w:widget.layout.w;
    const h=widget.content?.type==='separator'||!whole(widget.layout.h,100)?base.h:widget.layout.h;
    if(x+w>12){y+=height;x=0;height=0;}
    const layout={x,y,w,h};
    x+=w;
    height=Math.max(height,h);
    return {...widget,layout};
  });
}

/** Gives a new or re-typed widget the default size of its type before packing. */
export function withDefaultSize(widget:Widget,columns:ColumnCount):Widget {
  return {...widget,layout:{...widget.layout,...defaultSize(widget,columns)}};
}
