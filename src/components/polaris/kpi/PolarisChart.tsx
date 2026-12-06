import type { TimeRange } from './time-range';

export function chartStep(span:number,integer:boolean) {
  const scale=10**Math.floor(Math.log10(Math.max(span/4,Number.MIN_VALUE)));
  const normalized=span/4/scale;
  const step=([1,2,2.5,5,10].find(value=>value>=normalized)??10)*scale;
  return integer?Math.max(1,Math.ceil(step)):step;
}

export const countUnit=(unit?:string)=>/^(count|sessions?|messages?|events?|événements?|paquets?|packets?)$/i.test(unit??'');

export function linearChartTicks(min:number,max:number,step:number) {
  const start=Math.ceil(min/step-1e-8),end=Math.floor(max/step+1e-8);
  return Array.from({length:Math.max(0,Math.min(12,end-start+1))},(_,index)=>(start+index)*step);
}

export function chartTimeFormat(span:number,zone:TimeRange['zone'],english:boolean,timeOnly=false) {
  const day=86_400_000;
  const fields: Intl.DateTimeFormatOptions=timeOnly||span<=day?{hour:'2-digit',minute:'2-digit',...(span<120_000?{second:'2-digit'}:{})}:span>90*day?{month:'short',year:'2-digit'}:{day:'2-digit',month:'2-digit'};
  return new Intl.DateTimeFormat(english?'en-GB':'fr-FR',{...fields,...(zone==='UTC'?{timeZone:'UTC'}:{})});
}

export function PolarisYAxis({side,left,right,title,ticks,y,format,grid}:{
  side:'left'|'right';left:number;right:number;title?:string|undefined;ticks:number[];
  y:(value:number)=>number;format:(value:number)=>string;grid:boolean;
}) {
  const primary=side==='left';
  return <g className="polaris-chart-axis" fill="var(--kpi-secondary)" fontSize="11">
    {title&&<text x={primary?left:right} y="11" textAnchor={primary?'start':'end'}>{title}</text>}
    {ticks.map(value=><g key={value}>
      {grid&&<line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke="var(--kpi-guide)"/>}
      <text x={primary?left-6:right+6} y={y(value)+4} textAnchor={primary?'end':'start'}>{format(value)}</text>
    </g>)}
  </g>;
}
