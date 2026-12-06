import { useState } from 'react';
import { ChartLegend, missingMeasurements } from '../kpi/PolarisChart';
import PolarisCartesian from '../kpi/PolarisCartesian';
import { LIVE_KPIS } from './live-kpi-catalogue';
import type { LiveThroughputPoint } from './live-throughput';

export type LiveSeries = {
  id: typeof LIVE_KPIS[number]['id'];
  type: 'line'|'bar'|'area'|'points';
  axis: 'left'|'right';
  color?: string;
  style?: 'solid'|'dashed'|'dotted';
  size?: number;
};

export type LiveGraph = {
  id: string;
  series: LiveSeries[];
  minutes: number;
  view: 'chart'|'value'|'table';
  height?: number;
  left?: [number|null,number|null];
  right?: [number|null,number|null];
  legend?: boolean;
  grid?: boolean;
  xGrid?:boolean;
  tooltip?:boolean;
  crosshair?:boolean;
};

const clock = (value:number) => new Date(value).toLocaleTimeString('fr-FR',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const missing = (value: number | null | undefined) => value==null?'—':value.toLocaleString('fr-FR',{maximumFractionDigits:2});

export function LiveKpiChart({graph,data,tracking,t,english=false}:{english?:boolean;
  graph:LiveGraph;data:LiveThroughputPoint[];tracking:boolean;t:(text:string)=>string;
}) {
  const [hidden,setHidden]=useState<string[]>([]);
  const end=data.at(-1)?.ts??Date.now();
  const samples=data.filter(p=>p.ts>=end-graph.minutes*60_000)
    .map(p=>({...p,total:p.dl!=null&&p.ul!=null?p.dl+p.ul:null}));
  const defs=graph.series.map(series=>({series,kpi:LIVE_KPIS.find(k=>k.id===series.id)!}));
  const points=samples.flatMap((point,index)=>{
    const previous=samples[index-1];
    return previous&&point.ts-previous.ts>1_000?[{ts:previous.ts+1_000,dl:null,ul:null,total:null},point]:[point];
  });
  const last=samples.at(-1);
  if(graph.view==='value')return <div className="live-kpi-values">{defs.map(({series,kpi})=><span key={series.id}><small>{kpi.name}</small><strong>{missing(last?.[series.id])}</strong><small>Mb/s</small></span>)}</div>;
  if(graph.view==='table')return <div className="live-kpi-data-table"><table><thead><tr><th>UTC</th>{defs.map(({kpi})=><th key={kpi.id}>{kpi.name} · Mb/s</th>)}</tr></thead><tbody>
    {samples.map((sample,index)=><tr key={index}><td>{clock(sample.ts)}</td>{defs.map(({series})=><td key={series.id}>{missing(sample[series.id])}</td>)}</tr>)}
  </tbody></table></div>;
  const visible=defs.filter(({series})=>!hidden.includes(series.id));
  const to=end;
  const from=to-graph.minutes*60_000;
  const status=!defs.length?{text:english?'No KPI assigned':'Aucun KPI associé'}
    :!visible.length?{text:t('Aucune série visible')}
    :!tracking&&!samples.length?{text:t('Aucune mesure — aucun UE suivi.')}
    :!samples.some(sample=>visible.some(({series})=>sample[series.id]!=null))?{text:missingMeasurements(english)}:undefined;
  return <div className="live-kpi-chart flex flex-col">
    <PolarisCartesian status={status} english={english} axisUnits={{left:defs.some(({series})=>series.axis==='left')?'Mb/s':'',right:defs.some(({series})=>series.axis==='right')?'Mb/s':''}} label={t('Débit GTP-U')} bounds={{from,to}} grid={graph.grid!==false} xGrid={(graph.xGrid??graph.grid)!==false} tooltip={graph.tooltip!==false} crosshair={graph.crosshair!==false}
      axes={{left:{min:graph.left?.[0]??null,max:graph.left?.[1]??null},right:{min:graph.right?.[0]??null,max:graph.right?.[1]??null}}}
      data={visible.map(({series,kpi})=>({
        id:series.id,name:kpi.name,axis:series.axis,kind:series.type,unit:'Mb/s',color:series.color??kpi.color,width:series.size??1.8,
        dash:series.style??'solid',pointSize:(series.size??2)*2,points:points.map(point=>({time:point.ts,value:point[series.id]})),
      }))}/>
    {graph.legend!==false&&<ChartLegend items={defs.map(({series,kpi})=>({id:series.id,name:kpi.name,color:series.color??kpi.color,visible:!hidden.includes(series.id)}))}
      onToggle={id=>setHidden(items=>items.includes(id)?items.filter(item=>item!==id):[...items,id])}/>}
  </div>;
}
