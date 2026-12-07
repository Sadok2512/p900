import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { chartStep, chartTimeFormat, chartTimeTicks, countUnit, linearChartTicks, PolarisXAxis, PolarisYAxis, ChartTooltip, ChartStatusOverlay, missingMeasurements, type ChartStatus } from './PolarisChart';
import { formatTimestamp, type TimeRange } from './time-range';
import type { GraphSeries, SeriesKind } from './visual-graph';
import './polaris-chart.css';

export type ChartPoint={key?:string;time:number;value:number|null;raw?:number|null};
export type ChartAxis={title?:string;min?:number|null;max?:number|null;decimals?:number;logarithmic?:boolean;enabled?:boolean};
export type ChartSeries={
  id:string;name:string;unit:string;axis:'left'|'right';kind:SeriesKind;
  points:ChartPoint[];color:string;width?:number;opacity?:number;dash?:string;pointSize?:number;pointShape?:string;barWidth?:number;intervalMs?:number;bucket?:string;
} & Pick<GraphSeries,'areaOpacity'|'areaColor'|'areaBorder'|'barRadius'|'maxBarWidth'|'barLabels'>;
type Domain={from:number;to:number};
type Props={
  data:ChartSeries[];bounds:Domain;label:string;status?:ChartStatus|undefined;axisUnits?:Partial<Record<'left'|'right',string>>|undefined;zone?:TimeRange['zone'];english?:boolean;
  axes?:Partial<Record<'left'|'right',ChartAxis>>;grid?:boolean;xGrid?:boolean;xLabels?:boolean;tooltip?:boolean;crosshair?:boolean;
  xTitle?:string|undefined;xTicks?:number;timeOnly?:boolean;timeLabel?:(value:number)=>string;tooltipLabel?:(value:number)=>string;
  stackBars?:boolean; stackArea?:boolean; totals?:ReadonlyMap<number,number>|undefined; xValues?:number[];barSpan?:number;onZoom?:(from:number,to:number)=>void;showNames?:boolean;showCurrent?:boolean;
  thresholds?:{value:number;axis:'left'|'right';color:string;dash:string;label:string}[];
};
const sides=['left','right'] as const;
const dashPattern=(value?:string)=>value==='dashed'?'6 4':value==='dotted'?'2 3':undefined;
const stackKey=(series:ChartSeries)=>[series.axis,series.unit,series.bucket??series.intervalMs].join('|');
const isValue=(p:ChartPoint):p is {time:number;value:number}=>p.value!=null&&Number.isFinite(p.value)&&Number.isFinite(p.time);

export default function PolarisCartesian({data,bounds,label,status,axisUnits,zone='UTC',english=false,axes,grid=true,xGrid=true,xLabels=true,tooltip=true,crosshair=true,xTitle,xTicks,timeOnly,timeLabel,tooltipLabel,xValues,barSpan,stackBars=false,stackArea=false,totals,onZoom,showNames,showCurrent,thresholds=[]}:Props) {
  const box=useRef<HTMLDivElement>(null);
  const [dimensions,setDimensions]=useState({width:560,height:210});
  const [pointer,setPointer]=useState<{x:number;y:number}>();
  const [start,setStart]=useState<number>();
  useEffect(()=>{
    const target=box.current;
    if(!target||typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(([entry])=>{
      if(!entry||!entry.contentRect.width||!entry.contentRect.height)return;
      setDimensions({width:Math.max(148,Math.round(entry.contentRect.width)),height:Math.max(90,Math.round(entry.contentRect.height))});
    });
    observer.observe(target);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{setStart(undefined);},[bounds.from,bounds.to]);

  const {width,height}=dimensions;
  const left=width<250?34:49,right=width-(data.some(series=>series.axis==='right')||!!axisUnits?.right||axes?.right?.enabled===true?left:14);
  const top=18,bottom=height-(xTitle?38:25),span=Math.max(Number.EPSILON,bounds.to-bounds.from),plotWidth=Math.max(1,right-left);
  const x=useCallback((value:number)=>left+(value-bounds.from)/span*plotWidth,[left,bounds.from,span,plotWidth]);
  const time=(position:number)=>bounds.from+(position-left)/plotWidth*span;
  const timestamps=useMemo(()=>[...new Set(data.flatMap(series=>series.points.map(point=>point.time).filter(Number.isFinite)))].sort((a,b)=>a-b),[data]);
  const bars=useMemo(()=>data.filter(series=>series.kind==='bar'),[data]);
  const barGroups=useMemo(()=>[...new Set(bars.map(series=>stackBars&&!axes?.[series.axis]?.logarithmic
    ?stackKey(series):series.id))],[bars,stackBars,axes]);
  const stacked=useMemo(()=>{
    const groups=new Map<string,Map<number,[number,number]>>();
    const segments=new Map<string,Map<number,[number,number]>>();
    if(!stackBars&&!stackArea)return segments;
    for(const series of stackArea?data.filter(item=>item.kind==='area'):bars){
      if(axes?.[series.axis]?.logarithmic)continue;
      const group=stackKey(series);
      const totals=groups.get(group)??new Map<number,[number,number]>();
      groups.set(group,totals);
      const positions=new Map<number,[number,number]>();
      for(const point of series.points){
        if(!isValue(point))continue;
        const pair=totals.get(point.time)??[0,0];
        const sign=point.value>=0?0:1;
        const start=pair[sign];
        const end=start+point.value;
        pair[sign]=end;
        totals.set(point.time,pair);
        positions.set(point.time,[start,end]);
      }
      segments.set(series.id,positions);
    }
    return segments;
  },[axes,bars,data,stackBars,stackArea]);
  const axesFor=useMemo(()=>data.map(series=>{
    const byTime=new Map<number,ChartPoint[]>();
    for(const point of series.points){
      const group=byTime.get(point.time);
      if(group)group.push(point);
      else byTime.set(point.time,[point]);
    }
    return {series,byTime};
  }),[data]);
  const scales=useMemo(()=>{
  const scale=(side:'left'|'right')=>{
    const settings=axes?.[side],series=data.filter(item=>item.axis===side);
    const unit=series[0]?.unit||axisUnits?.[side]||'';
    const log=settings?.logarithmic===true;
    let low=log?Infinity:0,high=log?0:0;
    let measured=false;
    for(const item of series)for(const point of item.points)if(isValue(point)&&(!log||point.value>0)){
      measured=true;
      const end=stacked.get(item.id)?.get(point.time)?.[1]??point.value;
      low=Math.min(low,end);high=Math.max(high,end);
    }
    if(!Number.isFinite(low))low=1;
    if(high===low||high===0)high=log?low*10:Math.max(1,high);
    const lower=settings?.min??low,upper=Math.max(settings?.max??high,lower+1e-10);
    const density=Math.max(2,Math.min(7,Math.floor((bottom-top)/30)));
    const step=chartStep(upper-lower,countUnit(unit),density);
    const min=settings?.min??(log?low:Math.floor(lower/step)*step);
    const max=Math.max(settings?.max??(log?high:Math.ceil(upper/step)*step),min+1e-10);
    const logarithmic=log&&min>0;
    const unscaled=!measured&&(settings?.min==null||settings.max==null);
    const ticks=unscaled?(settings?.min!=null?[settings.min]:settings?.max!=null?[settings.max]:[]):logarithmic?[0,1,2,3].map(i=>Math.exp(Math.log(min)+(Math.log(max)-Math.log(min))*i/3)):linearChartTicks(min,max,step);
    const y=(value:number)=>unscaled?(settings?.min!=null?bottom:top):bottom-(logarithmic?Math.log(value/min)/Math.log(max/min):(value-min)/(max-min))*(bottom-top);
    const magnitude=Math.max(Math.abs(min),Math.abs(max));
    const rate=/^(?:Mb\/s|Mbps)$/.test(unit);
    const factor=unscaled?1:rate?(magnitude>=1000?1000:magnitude<1?.001:1):unit==='ms'&&magnitude>=1000?1000:1;
    const axisUnit=unscaled?unit:rate?(factor===1000?'Gbps':factor===.001?'kbps':'Mbps'):unit==='ms'&&factor===1000?'s':unit;
    const locale=english?'en-GB':'fr-FR';
    const tickFormat=new Intl.NumberFormat(locale,{maximumFractionDigits:countUnit(unit)?0:Math.min(9,Math.max(settings?.decimals??2,Math.ceil(-Math.log10(step/factor))+1))});
    return {y,logarithmic,ticks,unscaled,measured,baseline:y(Math.max(min,Math.min(max,0))),series,settings,title:[settings?.title,axisUnit].filter(Boolean).join(' · '),
      format:(value:number)=>tickFormat.format(value/factor)+(unit==='%'?' %':'')};
  };
  return {left:scale('left'),right:scale('right')};
  },[axes,axisUnits,data,bottom,top,english,stacked]);
  const tickCount=Math.max(2,Math.min(xTicks??Math.floor(plotWidth/104)+1,Math.floor(plotWidth/65)+1,8));
  const numericTickStride = Math.max(1, Math.ceil((xValues?.length ?? 0) / Math.max(2, Math.floor(plotWidth / 98))));
  const ticks=xValues?.filter((_,index)=>index===xValues.length-1||index%numericTickStride===0)??chartTimeTicks(bounds.from,bounds.to,tickCount);
  const timeFormat=chartTimeFormat(span,zone,english,timeOnly);
  const formatX=timeLabel??((value:number)=>timeFormat.format(value));
  const local=(event:PointerEvent<SVGSVGElement>)=>{
    const rect=event.currentTarget.getBoundingClientRect();
    return {x:Math.min(right,Math.max(left,(event.clientX-rect.left)*width/rect.width)),y:Math.min(bottom,Math.max(top,(event.clientY-rect.top)*height/rect.height))};
  };
  const nearest=pointer&&timestamps.length?nearestStamp(timestamps,time(pointer.x)):undefined;
  const hovered=nearest==null?[]:axesFor.flatMap(({series,byTime})=>{
    const matches=byTime.get(nearest);
    return matches?.map((point,index)=>({series,id:series.id+':'+index,value:point.value,raw:point.raw}))??[{series,id:series.id,value:null,raw:undefined}];
  });
  const formatValue=useMemo(()=>new Intl.NumberFormat(english?'en-GB':'fr-FR',{maximumSignificantDigits:15}),[english]);
  const barSlot=barSpan?barSpan/span*plotWidth:Math.min(54,plotWidth/Math.max(2,timestamps.length)*.8)/Math.max(1,barGroups.length);
  const ready=scales.left.measured||scales.right.measured;
  const partial=ready&&data.some(series=>!series.points.length||series.points.some(point=>!isValue(point)));
  const overlay=status??(!ready?{text:missingMeasurements(english)}
    :partial?{text:english?'Partial measurements':'Mesures partielles',partial:true}:undefined);
  const showRight=axes?.right?.enabled!==false&&(!!scales.right.series.length||!!axisUnits?.right||axes?.right?.enabled===true);
  const showLeft=axes?.left?.enabled!==false||!showRight;
  const gridSide=showRight&&(!showLeft||scales.left.unscaled&&!scales.right.unscaled)?'right':'left';
  const seriesShapes=useMemo(()=>data.map(series=>{
        const s=scales[series.axis];
        const runs:(ChartPoint & {value:number})[][]=[];
        let run:(ChartPoint & {value:number})[]|undefined;
        for(const point of series.points){
          if(!isValue(point)||s.logarithmic&&point.value<=0){run=undefined;continue;}
          const previous=run?.at(-1);
          if(!run||previous&&series.intervalMs&&point.time-previous.time>series.intervalMs*1.5){
            run=[];runs.push(run);
          }
          run.push(point);
        }
        const last=runs.at(-1)?.at(-1);
        const barWidth=Math.min(series.maxBarWidth??Infinity,barSlot*(series.barWidth??(barSpan?1:.78)));
        const pointSize=series.pointSize??4;
        return <g key={series.id} stroke={series.color} fill={series.color} opacity={series.opacity??1}>
          {runs.map((part,index)=>{
            const position=(point:ChartPoint & {value:number})=>s.y(stacked.get(series.id)?.get(point.time)?.[1]??point.value);
            const baseline=stackArea?[...part].reverse().map(point=>`${x(point.time)},${s.y(stacked.get(series.id)?.get(point.time)?.[0]??0)}`).join(' ')
              :`${x(part.at(-1)!.time)},${s.baseline} ${x(part[0]!.time)},${s.baseline}`;
            const coordinates=part.flatMap((point,i)=>{
              const current=`${x(point.time)},${position(point)}`;
              const previous=part[i-1];
              return series.kind==='step'&&previous?[`${x(point.time)},${s.y(previous.value)}`,current]:[current];
            }).join(' ');
            const area=series.kind==='area'||series.kind==='area-points';
            const markers=series.kind==='line-points'||series.kind==='area-points';
            if(series.kind==='bar'||series.kind==='points')return null;
            return <g key={index}>
              {area&&part.length>1&&<polygon fill={series.areaColor??series.color} opacity={series.areaOpacity??(stackArea?.45:.12)} stroke="none" points={`${coordinates} ${baseline}`}/>}
              {part.length>1?(!area||series.areaBorder!==false)&&<polyline fill="none" strokeWidth={series.width??2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dashPattern(series.dash)} points={coordinates}/>:!markers&&<circle cx={x(part[0]!.time)} cy={position(part[0]!)} r="2.75" stroke="none"/>}
            </g>;
          })}
          {runs.flatMap(part=>part.map(point=>{
            const px=x(point.time);
            const segment=stacked.get(series.id)?.get(point.time);
            const py=s.y(segment?.[1]??point.value);
            if(series.kind==='bar'){
              const group=segment?stackKey(series):series.id;
              const start=px+(barGroups.indexOf(group)-(barGroups.length-1)/2)*barSlot-barWidth/2;
              const end=start+barWidth;
              const base=segment?s.y(segment[0]):s.baseline;
              if(py===base)return <line key={point.key??point.time} x1={start} x2={end} y1={py-.5} y2={py-.5}/>;
              const radius=barSpan?0:Math.min(series.barRadius??2.5,barWidth/2,Math.abs(py-base));
              const direction=py<base?1:-1;
              const corner=py+radius*direction;
              return <g key={point.key??point.time}><path d={`M${start} ${base} V${corner} Q${start} ${py} ${start+radius} ${py} H${end-radius} Q${end} ${py} ${end} ${corner} V${base} Z`} fillOpacity={barSpan ? 0.78 : 1} stroke={barSpan?"var(--card)":"none"} strokeWidth={barSpan ? 1 : undefined}/>{series.barLabels&&<text x={(start+end)/2} y={py-4} textAnchor="middle" stroke="none" fontSize="11">{formatValue.format(point.value)}</text>}</g>;
            }
            if(series.kind!=='points'&&series.kind!=='line-points'&&series.kind!=='area-points')return null;
            return series.pointShape==='square'?<rect key={point.key??point.time} x={px-pointSize/2} y={py-pointSize/2} width={pointSize} height={pointSize} stroke="none"/>:<circle key={point.key??point.time} cx={px} cy={py} r={pointSize/2} stroke="none"/>;
          }))}
          {last&&(showNames||showCurrent)&&<text x={Math.min(right-5,x(last.time))} y={Math.max(top+11,s.y(last.value)-6)} textAnchor="end" stroke="none" fontSize="11">{[showNames?series.name:'',showCurrent?formatValue.format(last.value):''].filter(Boolean).join(' · ')}</text>}
        </g>;
      }),[data,scales,barSlot,barSpan,barGroups,stacked,x,right,top,showNames,showCurrent,formatValue,stackArea]);
  return <div ref={box} className="polaris-cartesian">
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" role="img" aria-label={label}
      onPointerMove={event=>setPointer(local(event))} onPointerLeave={()=>setPointer(undefined)}
      onPointerCancel={()=>setStart(undefined)}
      onPointerDown={event=>{if(!onZoom||event.button!==0)return;event.currentTarget.setPointerCapture?.(event.pointerId);setStart(local(event).x);}}
      onPointerUp={event=>{const end=local(event).x;if(onZoom&&start!=null&&Math.abs(start-end)>5)onZoom(time(Math.min(start,end)),time(Math.max(start,end)));setStart(undefined);}}>
      {sides.map(side=>{const s=scales[side];return (side==='left'?showLeft:showRight)?
        <PolarisYAxis key={side} side={side} left={left} right={right} top={top} bottom={bottom} ticks={s.ticks} y={s.y}
          title={s.title} format={s.format} unscaled={s.unscaled} grid={grid&&side===gridSide}/>:null;})}
      <PolarisXAxis ticks={ticks} x={x} top={top} bottom={bottom} left={left} right={right} format={formatX} grid={xGrid} labels={xLabels}/>
      <svg aria-hidden="true" x={left} y={top} width={plotWidth} height={bottom-top} overflow="hidden"><g transform={`translate(${-left},${-top})`}>
      {thresholds.map((line,index)=>{const s=scales[line.axis];return !s.unscaled&&s.series.length&&(!s.logarithmic||line.value>0)?
        <g key={index}><line x1={left} x2={right} y1={s.y(line.value)} y2={s.y(line.value)} stroke={line.color} strokeDasharray={dashPattern(line.dash)}/><text x={right-4} y={s.y(line.value)-3} textAnchor="end" fill={line.color} fontSize="11">{line.label}</text></g>:null;})}
      {seriesShapes}
      {start!=null&&pointer&&<rect x={Math.min(start,pointer.x)} y={top} width={Math.abs(start-pointer.x)} height={bottom-top} fill="var(--kpi-selected)" opacity=".7"/>}
      {ready&&nearest!=null&&pointer&&start==null&&crosshair&&<g className="polaris-chart-crosshair">
        <line x1={x(nearest)} x2={x(nearest)} y1={top} y2={bottom}/>
        <line x1={left} x2={right} y1={pointer.y} y2={pointer.y}/>
        {hovered.map(({series,id,value})=>value!=null&&(!scales[series.axis].logarithmic||value>0)&&<circle key={id} cx={x(nearest)} cy={scales[series.axis].y(stacked.get(series.id)?.get(nearest)?.[1]??value)} r="3" fill={series.color}/>)}
      </g>}
      </g></svg>
      {xTitle&&<text fill="var(--polaris-chart-label,var(--muted-foreground))" fontSize="11" x={(left+right)/2} y={height-5} textAnchor="middle">{xTitle}</text>}
    </svg>
    {overlay&&<ChartStatusOverlay status={overlay} style={{inset:`${top/height*100}% ${(width-right)/width*100}% ${(height-bottom)/height*100}% ${left/width*100}%`}}/>}
    {ready&&nearest!=null&&start==null&&tooltip&&<ChartTooltip title={tooltipLabel?.(nearest)??formatTimestamp(nearest,zone,english)} atEnd={x(nearest)>width/2}
      total={totals?.has(nearest)?formatValue.format(totals.get(nearest)!):undefined}
      rows={hovered.map(({series,id,value,raw})=>({id,name:series.name,color:series.color,value:value==null?'—':
        raw!=null?formatValue.format(raw)+' · '+new Intl.NumberFormat(english?'en-GB':'fr-FR',{maximumFractionDigits:2}).format(value)+' %':
        formatValue.format(value)+(series.unit?' '+series.unit:'')}))}/>}
  </div>;
}

export function nearestStamp(stamps:number[],value:number) {
  let left=0,right=stamps.length-1;
  while(left<right){
    const mid=Math.floor((left+right)/2);
    if(stamps[mid]!<value)left=mid+1;else right=mid;
  }
  const upper=stamps[left],lower=stamps[left-1];
  return upper===undefined?lower:lower!==undefined&&value-lower<=upper-value?lower:upper;
}
