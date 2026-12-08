import { newGraphId } from './visual-graph';
import type { TemporalAggregation } from './temporal-aggregation';
import type { TimeRange } from './time-range';

export type Alignment = 'left'|'center'|'right';
export type VerticalAlignment = 'top'|'center'|'bottom';
type Box = {valign?:VerticalAlignment;backgroundColor?:string;borderColor?:string;borderWidth?:number;radius?:number};
export type DashboardContent =
  | Box & {type:'header';id:string;iconName?:string;iconSize?:number;subtitleWeight?:number;gap?:number;text:string;subtitle:string;subtitleSize?:number;subtitleColor?:string;icon:boolean;iconColor?:string;before?:number;after?:number;size:number;weight:400|500|600|700;align:Alignment;color:string;background:boolean;border:boolean;padding:number}
  | Box & {type:'text';id:string;text:string;title:string;span?:4|6|12;weight?:number;lineHeight?:number;size:number;align:Alignment;color:string;background:boolean;border:boolean;padding:number}
  | {type:'separator';id:string;color:string;thickness:number;line:'solid'|'dashed'|'dotted';width:number;align:Alignment;before:number;after:number;opacity:number}
  | Box & {type:'value';id:string;weight?:number;range:TimeRange;precision:number;align:Alignment;color:string;size:number;icon:boolean;unit:boolean;background:boolean;border:boolean;
     aggregation?:TemporalAggregation;reduction:'latest'|'sum'|'mean'|'minimum'|'maximum'|'count';sparkline?:boolean;showValue?:boolean;trend:'none'|'absolute'|'percentage'|'points';desired:'increase'|'decrease';
     warning?:number;critical?:number};

export type WidgetType = 'graph'|DashboardContent['type'];
export type ValueContent = Extract<DashboardContent,{type:'value'}>;

export function newContent(type:DashboardContent['type']):DashboardContent {
  const id=newGraphId();
  const style={id,color:'',align:'left' as const,background:false,border:false,padding:12};
  switch(type) {
    case 'header': return {...style,type,text:'',subtitle:'',icon:false,size:19,weight:600};
    case 'text': return {...style,type,title:'',text:'',size:13};
    case 'separator': return {id,type,color:'',thickness:1,line:'solid',width:100,align:'center',before:6,after:6,opacity:1};
    case 'value': return {id,type,range:{mode:'relative',minutes:60,zone:'UTC'},precision:2,align:'left',color:'',size:23,icon:false,unit:true,
      background:true,border:true,reduction:'latest',trend:'none',desired:'increase'};
  }
}
