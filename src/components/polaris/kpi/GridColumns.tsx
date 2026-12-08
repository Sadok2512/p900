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

export function alignWidgets(widgets:Widget[],columns:ColumnCount) {
  let x=0,y=0,height=0;
  let previousType:string|undefined;
  return widgets.map(widget=>{
    const width=widget.content?.type==='header'||widget.content?.type==='separator'?12:widget.content?.type==='text'?(widget.content.span??12):widget.content?.type==='value'?3:12/(widget.graph?.rowColumns??columns);
    const h=widget.content?.type==='separator'?1:widget.content?.type==='text'?3:widget.content?2:6;
    const type=(widget.content?.type??'graph')+':'+width;
    if(x+width>12||x>0&&type!==previousType){y+=height;x=0;height=0;}
    previousType=type;
    const layout={x,y,w:width,h};
    x+=width;
    height=Math.max(height,h);
    return {...widget,layout};
  });
}
