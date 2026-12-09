import type { SeriesKind } from './visual-graph';
import type { CSSProperties } from 'react';
import { PolarisApiError, publicationBusyCode } from '@/lib/polaris-api/client';
import type { TimeRange } from './time-range';

export function chartStep(span:number,integer:boolean,density=4) {
  const scale=10**Math.floor(Math.log10(Math.max(span/density,1e-300)));
  const normalized=span/density/scale;
  const step=([1,2,2.5,5,10].find(value=>value>=normalized)??10)*scale;
  return integer?Math.max(1,Math.ceil(step)):step;
}

export const countUnit=(unit?:string)=>/^(count|sessions?|messages?|events?|événements?|paquets?|packets?|tranches?|buckets?)$/i.test(unit??'');

export function linearChartTicks(min:number,max:number,step:number) {
  const start=Math.ceil(min/step-1e-8),end=Math.floor(max/step+1e-8);
  return Array.from({length:Math.max(0,Math.min(12,end-start+1))},(_,index)=>(start+index)*step);
}

export function chartTimeTicks(from:number,to:number,count:number) {
  const minimum=(to-from)/Math.max(1,count-1);
  const steps=[1,2,5,10,15,30,60,120,300,600,900,1800,3600,7200,10800,21600,43200,86400,172800,604800,1209600,2419200];
  const step=(steps.find(value=>value*1000>=minimum)??Math.ceil(minimum/86_400_000)*86400)*1000;
  if(step<=0)return [from,to];
  const aligned=Math.ceil(from/step)*step;
  const ticks=Array.from({length:Math.max(0,Math.floor((to-aligned)/step)+1)},(_,index)=>aligned+index*step);
  return ticks.length>1?ticks:[from,to];
}

export function chartTimeFormat(span:number,zone:TimeRange['zone'],english:boolean,timeOnly=false) {
  const day=86_400_000;
  const fields: Intl.DateTimeFormatOptions=timeOnly||span<=day?{hour:'2-digit',minute:'2-digit',...(span<120_000?{second:'2-digit'}:{})}:span>90*day?{month:'short',year:'2-digit'}:{day:'2-digit',month:'2-digit'};
  return new Intl.DateTimeFormat(english?'en-GB':'fr-FR',{...fields,...(zone==='UTC'?{timeZone:'UTC'}:{})});
}

export function PolarisYAxis({side,left,right,title,ticks,y,format,grid,top=16,bottom,unscaled=false}:{
  side:'left'|'right';left:number;right:number;top?:number;bottom?:number;title?:string|undefined;ticks:number[];
  y:(value:number)=>number;format:(value:number)=>string;grid:boolean;unscaled?:boolean;
}) {
  const primary=side==='left';
  return <g className="polaris-chart-axis" fill="var(--polaris-chart-label,var(--kpi-secondary,var(--muted-foreground)))" fontSize="11">
    {bottom!=null&&<line className="polaris-chart-baseline" x1={primary?left:right} x2={primary?left:right} y1={top} y2={bottom}/>}
    {title&&<text x={primary?left:right} y="11" textAnchor={primary?'start':'end'}>{title}</text>}
    {grid&&unscaled&&bottom!=null&&[1,2,3,4].map(position=>{
      const y=top+(bottom-top)*position/5;
      return <line key={position} x1={left} x2={right} y1={y} y2={y} className="polaris-chart-grid"/>;
    })}
    {ticks.map(value=><g key={value}>
      {grid&&!unscaled&&<line x1={left} x2={right} y1={y(value)} y2={y(value)} className="polaris-chart-grid"/>}
      <line className="polaris-chart-baseline" x1={primary?left-4:right} x2={primary?left:right+4} y1={y(value)} y2={y(value)}/>
      <text x={primary?left-8:right+8} y={y(value)+4} textAnchor={primary?'end':'start'}>{format(value)}</text>
    </g>)}
  </g>;
}

export function PolarisXAxis({ticks,x,top,bottom,left,right,format,grid,labels}:{
  ticks:number[];x:(value:number)=>number;top:number;bottom:number;left:number;right:number;
  format:(value:number)=>string;grid:boolean;labels:boolean;
}) {
  return <g className="polaris-chart-axis" fill="var(--polaris-chart-label,var(--kpi-secondary,var(--muted-foreground)))" fontSize="11">
    <line className="polaris-chart-baseline" x1={left} x2={right} y1={bottom} y2={bottom}/>
    {ticks.map((value,index)=><g key={value}>
      {grid&&<line className="polaris-chart-grid" x1={x(value)} x2={x(value)} y1={top} y2={bottom}/>}
      <line className="polaris-chart-baseline" x1={x(value)} x2={x(value)} y1={bottom} y2={bottom+4}/>
      {labels&&<text x={x(value)} y={bottom+17} textAnchor={index===0?'start':index===ticks.length-1?'end':'middle'}>{format(value)}</text>}
    </g>)}
  </g>;
}

export function ChartTooltip({title,rows,total,atEnd=false}:{
  title:string;total?:string|undefined;rows:{id:string;name:string;color:string;value:string}[];atEnd?:boolean;
}) {
  return <div className="polaris-chart-tooltip" data-end={atEnd}>
    <strong>{title}</strong>
    {rows.map(row=><div key={row.id}><i style={{background:row.color}} aria-hidden="true"/><span>{row.name}</span><b>{row.value}</b></div>)}
    {total!=null&&<div><span aria-hidden="true"/><strong>Total</strong><b>{total}</b></div>}
  </div>;
}

export function ChartLegend({items,onToggle}:{items:{id:string;name:string;color:string;visible:boolean;kind?:SeriesKind}[];onToggle:(id:string)=>void}) {
  return <div className="polaris-chart-legend">
    {items.map(item=><button type="button" key={item.id} aria-pressed={item.visible} title={item.name} onClick={()=>onToggle(item.id)}>
      <i aria-hidden="true" data-series-kind={item.kind} style={{background:item.color}}/>{item.name}
    </button>)}
  </div>;
}

export type ChartStatus = { text:string; error?:boolean; partial?:boolean; detail?:string };

export const missingMeasurements=(english:boolean)=>english
  ? 'No measurements available for the selected period.'
  : 'Aucune mesure disponible sur la période sélectionnée.';

export function chartRequestError(error:unknown,english:boolean):ChartStatus {
  const code=error instanceof PolarisApiError?error.code:undefined;
  // Lab en publication : ce n'est pas un échec du KPI, la mesure n'est simplement pas encore lisible.
  if(publicationBusyCode(code)) return {text:english?'Lab publication in progress: try again shortly':'Publication en cours sur le lab : réessayez dans un instant',detail:code as string};
  const calculation=!!code&&/CALCUL|COMPUT/.test(code);
  const text=english?(calculation?'Calculation error':'KPI request failed'):(calculation?'Erreur de calcul':'Échec de la requête KPI');
  return {text,error:true,...(code?{detail:code}:{})};
}

export function ChartStatusOverlay({status,style}:{status:ChartStatus;style?:CSSProperties}) {
  return <div className="polaris-chart-status" data-partial={status.partial||undefined} style={style}>
    <p role={status.error?'alert':'status'} className={status.error?'text-danger':undefined}>
      {status.text}{status.detail&&<small>{status.detail}</small>}
    </p>
  </div>;
}
