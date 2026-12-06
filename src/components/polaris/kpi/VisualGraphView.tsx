import type { CatalogueKpi } from './catalogue-charts';
import { graphColor } from './visual-graph';
import React, { useEffect, useRef, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { request } from '@/lib/polaris-api/client';
import type { NetworkSeries } from './network-kpis';
import { aggregatedSeries, type TemporalAggregation } from './temporal-aggregation';
import { formatTimestamp, timeBounds, timeRequest, zoomRange, type TimeRange } from './time-range';
import { NETWORK_KPIS } from './network-kpis';
import { unitFor, type AxisSide, type Graph, type GraphSeries } from './visual-graph';

const number=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);
const dash=(value:string)=>value==='dashed'?'6 4':value==='dotted'?'2 3':undefined;

function graduation(span:number,integer:boolean) {
  const scale=10**Math.floor(Math.log10(Math.max(span/4,Number.MIN_VALUE)));
  const normalized=span/4/scale;
  const step=([1,2,2.5,5,10].find(value=>value>=normalized)??10)*scale;
  return integer?Math.max(1,step):step;
}
export default function VisualGraphView({definitions=NETWORK_KPIS,graph,range,aggregation,now,refresh,english,t}:{definitions?:readonly CatalogueKpi[] | undefined;graph:Graph;range:TimeRange;aggregation:TemporalAggregation;now:number;refresh:number;english:boolean;t:(s:string)=>string}) {
  const [zoom,setZoom]=useState<TimeRange>();
  const [hidden,setHidden]=useState<string[]>([]);
  const [hover,setHover]=useState<number>();
  const [start,setStart]=useState<number>();
  const plot=useRef<SVGSVGElement>(null);
  const [size,setSize]=useState({width:560,height:210});
  const container=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const target=container.current;if(!target||typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(([entry])=>{if(entry)setSize({width:Math.max(300,Math.round(entry.contentRect.width)),height:Math.max(135,Math.round(entry.contentRect.height))});});
    observer.observe(target);return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{setZoom(undefined);setHover(undefined);},[range.mode,range.zone,range.mode==='relative'?range.minutes:range.from,range.mode==='absolute'?range.to:null,aggregation]);
  const active=zoom??range;
  const seriesName=(series:GraphSeries,english:boolean)=>{
    const [key,group]=series.kpi.split('\0');
    const kpi=definitions.find(item=>item.id===key);
    return [series.alias||(english?kpi?.en:undefined)||kpi?.name||key,group].filter(Boolean).join(' · ');
  };
  const bounds=timeBounds(active,now);
  const seriesKey=(series:GraphSeries)=>series.kpi+'|'+(series.aggregation??aggregation)+'|'+(series.aggregation?'':graph.legacyStep??'');
  const keys=[...new Map(graph.series.map(series=>[seriesKey(series),series])).values()];
  const queries=useQueries({queries:keys.map(series=>{
    const interval=series.aggregation??aggregation;
    const step=series.aggregation?undefined:graph.legacyStep;
    return {
      queryKey:['polaris','visual-kpi',series.kpi,bounds.from,bounds.to,interval,step,refresh],
      queryFn:({signal}:{signal:AbortSignal})=>step?request<NetworkSeries>('/kpi/series',{params:{kpi:series.kpi,...timeRequest(active,now,step)},signal}):aggregatedSeries(series.kpi,active,now,interval,signal),
      enabled:!series.kpi.startsWith('user:')||definitions.some(item=>item.id===series.kpi),
      staleTime:60_000,retry:false,refetchOnWindowFocus:false,
    };
  })});
  const visible=graph.series.filter(s=>s.visible&&!hidden.includes(s.id)).flatMap(series=>{
    const query=queries[keys.findIndex(key=>seriesKey(key)===seriesKey(series))];
    const available=!series.kpi.startsWith('user:')||definitions.some(item=>item.id===series.kpi);
    const payload=available?query?.data?.data:undefined;
    const unit=payload?.ratio?'%':unitFor(series.kpi,definitions);
    const points=(items:NonNullable<NetworkSeries['points']>)=>items.map(p=>({time:Number(p.t_ns)/1e6,value:number(p.value)?p.value*(unit==='%'?100:1):null}));
    if(payload?.series?.length)return payload.series.map((group,index)=>({series:{...series,id:series.id+'\0'+group.value,kpi:series.kpi+'\0'+group.value,color:index?('chart-'+((index-1)%5+1)):series.color},query,unit,points:points(group.points),causes:[]}));
    return [{series,query,unit,points:points(payload?.points??[]),causes:payload?.causes??[]}];
  });
  const pointTimes=[...new Set(visible.flatMap(s=>s.points.map(p=>p.time)))].sort((a,b)=>a-b);
  const width=size.width,height=size.height,left=46,right=width-(visible.some(s=>s.series.axis==='right')?46:14),top=16,bottom=height-28;
  const scale=(side:AxisSide)=>{
    const a=graph.axes[side], items=visible.filter(s=>s.series.axis===side);
    const values=items.flatMap(s=>s.points.flatMap(p=>p.value!=null&&(!a.logarithmic||p.value>0)?[p.value]:[]));
    const unit=items[0]?.unit;
    const autoMin=a.logarithmic?(values.length?Math.min(...values):1):Math.min(0,...values);
    const autoMax=Math.max(a.logarithmic?10:1,...values);
    const base=a.min??autoMin, ceiling=Math.max(a.max??autoMax,base+0.000001);
    const step=graduation(ceiling-base,unit==='sessions');
    const min=a.min??(a.logarithmic?autoMin:Math.floor(autoMin/step)*step);
    const max=Math.max(a.max??(a.logarithmic?autoMax:Math.ceil(autoMax/step)*step),min+0.000001);
    const log=a.logarithmic&&min>0;
    const ticks=log?[0,1,2,3].map(i=>Math.exp(Math.log(min)+(Math.log(max)-Math.log(min))*i/3)):
      Array.from({length:Math.min(12,Math.floor(max/step+1e-8)-Math.ceil(min/step-1e-8)+1)},(_,i)=>(Math.ceil(min/step-1e-8)+i)*step);
    const y=(value:number)=>bottom-(log?(Math.log(value)-Math.log(min))/(Math.log(max)-Math.log(min)):(value-min)/(max-min))*(bottom-top);
    return {y,min,max,log,items,unit,ticks};
  };
  const scales={left:scale('left'),right:scale('right')};
  const x=(time:number)=>left+(time-bounds.from)/Math.max(1,bounds.to-bounds.from)*(right-left);
  const valueText=(value:number|null|undefined,side:AxisSide)=>value==null?'—':new Intl.NumberFormat(english?'en-GB':'fr-FR',{maximumFractionDigits:graph.axes[side].decimals}).format(value);
  const findTime=(event:React.PointerEvent<SVGSVGElement>)=>{
    const box=event.currentTarget.getBoundingClientRect();
    const cx=(event.clientX-box.x)*width/box.width;
    return bounds.from+Math.max(0,Math.min(1,(cx-left)/(right-left)))*(bounds.to-bounds.from);
  };
  const nearest=hover==null?undefined:pointTimes.reduce<number|undefined>((best,time)=>best==null||Math.abs(time-hover)<Math.abs(best-hover)?time:best,undefined);
  const first=visible[0], newest=first?.points.at(-1)?.value;
  const pie=first?.causes??[], total=pie.reduce((sum,cause)=>sum+cause.sessions,0);
  const samples=first?.points.flatMap(p=>p.value==null?[]:[p.value])??[];
  const binMin=samples.length?Math.min(...samples):0;
  const binWidth=Math.max(.000001,((samples.length?Math.max(...samples):0)-binMin)/8);
  const bins=Array.from({length:8},()=>0);
  for(const sample of samples){const i=Math.min(7,Math.floor((sample-binMin)/binWidth));bins[i]=(bins[i]??0)+1;}
  const binPeak=Math.max(1,...bins);
  const short=graph.xFormat==='time'||bounds.to-bounds.from<=86_400_000;
  const axisDate=new Intl.DateTimeFormat(english?'en-GB':'fr-FR',{
    ...(short?{hour:'2-digit',minute:'2-digit'}:{day:'2-digit',month:'2-digit',...(bounds.to-bounds.from>31*86_400_000?{year:'2-digit'}:{})}),
    ...(active.zone==='UTC'?{timeZone:'UTC'}:{}),
  });
  const formatX=(time:number)=>axisDate.format(time);
  const tickCount=Math.max(2,Math.min(graph.xTicks??Math.floor(width/105),Math.floor(width/62)));
  let angle=-Math.PI/2;
  const ready=visible.some(s=>s.points.some(p=>p.value!=null)||s.causes.length>0);
  return <div className="visual-graph-view" data-background={graph.background??'panel'}>
    {visible.filter(s=>s.query?.isError).map(s=><p className="text-xs text-danger" role="alert" key={s.series.id}>{seriesName(s.series,english)} · {t('Échec de la requête KPI')}</p>)}
    {!ready&&<p className="text-xs text-muted-foreground" role="status">{t(!visible.length?'Aucune série visible':visible.some(s=>s.query?.isPending)?'Chargement du KPI…':'Aucune observation pour cette période')}</p>}
    <div ref={container} className="visual-plot">
    {ready&&graph.kind==='table'&&<div className="h-full overflow-auto"><table className="w-full text-xs"><thead><tr><th>{t(pie.length?'Cause':'Date')}</th>{visible.map(s=><th key={s.series.id}>{seriesName(s.series,english)}</th>)}</tr></thead><tbody>
      {pie.length?pie.map((p,i)=><tr key={i}><td>{p.domain} · {p.value}</td><td>{p.sessions}</td></tr>):pointTimes.map(time=><tr key={time}><td>{formatTimestamp(time,active.zone,english)}</td>{visible.map(s=><td key={s.series.id}>{valueText(s.points.find(p=>p.time===time)?.value,s.series.axis)}</td>)}</tr>)}
    </tbody></table></div>}
    {ready&&(graph.kind==='card'||graph.kind==='gauge')&&<div className="m-auto text-center" role="img" aria-label={t('Dernière valeur')}>
      {graph.kind==='gauge'&&newest!=null&&<meter min={0} max={100} value={newest} aria-label={seriesName(first!.series,english)}/>}
      <p className="text-3xl font-semibold tabular-nums">{valueText(newest,first?.series.axis??'left')} {first?.unit}</p>
    </div>}
    {ready&&(graph.kind==='pie'||graph.kind==='donut')&&total>0&&<svg className="h-full w-full" viewBox="0 0 180 140" role="img" aria-label={t('Répartition des causes')}>
      {pie.map((item,i)=>{const a=angle;angle+=item.sessions/total*2*Math.PI;const color=i===0?'var(--kpi-accent)':`var(--chart-${i%5+1})`;
        return <path key={i} d={`M90 70 L${90+54*Math.cos(a)} ${70+54*Math.sin(a)} A54 54 0 ${angle-a>Math.PI?1:0} 1 ${90+54*Math.cos(Math.min(angle,a+2*Math.PI-0.00001))} ${70+54*Math.sin(Math.min(angle,a+2*Math.PI-0.00001))} Z`} fill={color}><title>{item.domain} · {item.value} · {item.sessions}</title></path>;})}
      {graph.kind==='donut'&&<circle cx="90" cy="70" r="31" fill="var(--card)"/>}
    </svg>}
    {ready&&graph.kind==='histogram'&&samples.length>0&&<svg viewBox="0 0 360 140" className="h-full w-full" role="img" aria-label={t('Histogramme des tranches observées')}>
      {bins.map((count,i)=><rect key={i} x={25+i*40} y={114-count/binPeak*94} width="37" height={count/binPeak*94} fill={first&&graphColor(first.series.color)}><title>{valueText(binMin+i*binWidth,first?.series.axis??'left')} · {count} {t('tranches')}</title></rect>)}
      <text x="25" y="130" fill="var(--muted-foreground)" fontSize="11">{valueText(binMin,first?.series.axis??'left')} {first?.unit}</text>
      <text x="342" y="130" textAnchor="end" fill="var(--muted-foreground)" fontSize="11">{valueText(Math.max(...samples),first?.series.axis??'left')} {first?.unit}</text>
    </svg>}
    {ready&&graph.kind==='cartesian'&&<svg ref={plot} viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" role="img" aria-label={t('Graphique multi-KPI')}
      onPointerMove={event=>setHover(findTime(event))} onPointerLeave={()=>{setHover(undefined);setStart(undefined);}}
      onPointerDown={event=>setStart(findTime(event))} onPointerUp={event=>{const end=findTime(event);if(start!=null&&Math.abs(end-start)>(bounds.to-bounds.from)*.025){setZoom(zoomRange(start,end,active.zone)??undefined);setHover(undefined);}setStart(undefined);}}>
      {(['left','right'] as const).map(side=>{const s=scales[side];if(!s.items.length||graph.axes[side].enabled===false)return null;return <g key={side} fill="var(--muted-foreground)" fontSize="11">
        <text x={side==='left'?left:right} y="10" textAnchor={side==='left'?'start':'end'}>{graph.axes[side].title||s.unit}</text>
        {s.ticks.map(value=>{const y=s.y(value);return <g key={value}>{(side==='left'||!scales.left.items.length)&&graph.grid&&<line x1={left} x2={right} y1={y} y2={y} stroke="var(--border)"/>}<text x={side==='left'?left-5:right+5} y={y+4} textAnchor={side==='left'?'end':'start'}>{valueText(value,side)}</text></g>;})}
      </g>;})}
      {graph.xGrid&&Array.from({length:tickCount},(_,i)=><line key={i} x1={left+(right-left)*i/(tickCount-1)} x2={left+(right-left)*i/(tickCount-1)} y1={top} y2={bottom} stroke="var(--border)" strokeDasharray="2 3"/>)}
      {graph.xLabels!==false&&Array.from({length:tickCount},(_,i)=>i/(tickCount-1)).map(f=><text key={f} x={left+(right-left)*f} y={bottom+17} fill="var(--muted-foreground)" fontSize="11" textAnchor={f===0?'start':f===1?'end':'middle'}>{formatX(bounds.from+(bounds.to-bounds.from)*f)}</text>)}
      <svg x={left} y={top} width={right-left} height={bottom-top} overflow="hidden"><g transform={`translate(${-left},${-top})`}>
      {graph.showThresholds!==false&&graph.thresholds.map((threshold,i)=>{const s=scales[threshold.axis];return s.items.length&&(!s.log||threshold.value>0)?<g key={i}><line x1={left} x2={right} y1={s.y(threshold.value)} y2={s.y(threshold.value)} stroke={graphColor(threshold.color)} strokeDasharray={dash(threshold.dash)}/><text x={right-4} y={s.y(threshold.value)-3} textAnchor="end" fill={graphColor(threshold.color)} fontSize="11">{threshold.label}</text></g>:null;})}
      {visible.map(({series,points},index)=>{
        const s=scales[series.axis];
        const runs:{time:number;value:number}[][]=[];
        let current:{time:number;value:number}[]|undefined;
        for(const p of points){if(p.value==null||s.log&&p.value<=0){current=undefined;continue;}if(!current){current=[];runs.push(current);}current.push({time:p.time,value:p.value});}
        const barCount=visible.filter(v=>v.series.kind==='bar').length;
        const barIndex=visible.slice(0,index).filter(v=>v.series.kind==='bar').length;
        const bar=Math.max(1,(right-left)/Math.max(1,pointTimes.length)*series.barWidth/Math.max(1,barCount));
        return <g key={series.id} stroke={graphColor(series.color)} fill={graphColor(series.color)} opacity={series.opacity}>
          {['line','area','line-points'].includes(series.kind)&&runs.map((run,i)=><React.Fragment key={i}>{series.kind==='area'&&<polygon opacity=".05" points={`${x(run[0]!.time)},${bottom} ${run.map(p=>`${x(p.time)},${s.y(p.value)}`).join(' ')} ${x(run.at(-1)!.time)},${bottom}`}/>}<polyline fill="none" strokeWidth={series.width} strokeDasharray={dash(series.dash)} points={run.map(p=>`${x(p.time)},${s.y(p.value)}`).join(' ')}/>{run.length===1&&series.kind==='line'&&<circle cx={x(run[0]!.time)} cy={s.y(run[0]!.value)} r="2"/>}</React.Fragment>)}
          {(graph.seriesLabels||graph.showCurrent)&&runs.at(-1)?.at(-1)&&(()=>{
            const point=runs.at(-1)!.at(-1)!;
            return <text x={Math.min(right-5,x(point.time))} y={Math.max(top+11,s.y(point.value)-6)} textAnchor="end" stroke="none" fontSize="11">
              {graph.seriesLabels?seriesName(series,english):''}{graph.seriesLabels&&graph.showCurrent?' · ':''}{graph.showCurrent?valueText(point.value,series.axis):''}
            </text>;
          })()}
          {runs.flatMap(run=>run.map(p=>series.kind==='bar'?<rect key={p.time} x={x(p.time)+(barIndex-(barCount-1)/2)*bar-bar/2} y={Math.min(bottom,s.y(p.value))} width={bar} height={Math.abs(bottom-s.y(p.value))} stroke="none"/>:series.kind==='points'||series.kind==='line-points'?series.pointShape==='square'?<rect key={p.time} x={x(p.time)-series.pointSize/2} y={s.y(p.value)-series.pointSize/2} width={series.pointSize} height={series.pointSize}/>:<circle key={p.time} cx={x(p.time)} cy={s.y(p.value)} r={series.pointSize/2}/>:null))}
        </g>;
      })}
      {start!=null&&hover!=null&&<rect x={Math.min(x(start),x(hover))} y={top} width={Math.abs(x(start)-x(hover))} height={bottom-top} fill="var(--brand-soft)"/>}
      {nearest!=null&&graph.tooltip&&<line x1={x(nearest)} x2={x(nearest)} y1={top} y2={bottom} stroke="var(--muted-foreground)" strokeDasharray="3 3"/>}
      </g></svg></svg>}
    {nearest!=null&&graph.tooltip&&graph.kind==='cartesian'&&<div className="visual-plot-tooltip"><b>{formatTimestamp(nearest,active.zone,english)}</b>{visible.map(s=><div key={s.series.id}>{seriesName(s.series,english)} · {valueText(s.points.find(p=>p.time===nearest)?.value,s.series.axis)} {s.unit}</div>)}</div>}
    </div>
    {(graph.legend||zoom)&&<div className="visual-legend">{graph.legend&&graph.series.filter(s=>s.visible).map(s=><button type="button" key={s.id} aria-pressed={!hidden.includes(s.id)} onClick={()=>setHidden(items=>items.includes(s.id)?items.filter(id=>id!==s.id):[...items,s.id])}><span style={{background:graphColor(s.color)}}/>{seriesName(s,english)}</button>)}{zoom&&<button type="button" onClick={()=>setZoom(undefined)}>{t('Réinitialiser le zoom')}</button>}</div>}
  </div>;
}
