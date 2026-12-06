import { chartTimeFormat } from '../kpi/PolarisChart';
import { Area, Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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
};

const clock = (value:number) => new Date(value).toLocaleTimeString('fr-FR',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const missing = (value: number | null | undefined) => value==null?'—':value.toLocaleString('fr-FR',{maximumFractionDigits:2});

export function LiveKpiChart({graph,data,tracking,t}:{
  graph:LiveGraph;data:LiveThroughputPoint[];tracking:boolean;t:(text:string)=>string;
}) {
  const end=data.at(-1)?.ts??0;
  const samples=data.filter(p=>p.ts>=end-graph.minutes*60_000)
    .map(p=>({...p,total:p.dl!=null&&p.ul!=null?p.dl+p.ul:null}));
  const defs=graph.series.map(series=>({series,kpi:LIVE_KPIS.find(k=>k.id===series.id)!}));
  const valid=samples.some(sample=>defs.some(({series})=>sample[series.id]!=null));
  if(!valid)return <p className="live-no-data">{t(tracking?'En attente de mesures GTP-U…':'Aucune mesure — aucun UE suivi.')}</p>;
  const points=samples.flatMap((point,index)=>{
    const previous=samples[index-1];
    return previous&&point.ts-previous.ts>1_000?[{ts:previous.ts+1_000,dl:null,ul:null,total:null},point]:[point];
  });
  const last=samples.at(-1);
  const tickLabel=chartTimeFormat(end-(samples[0]?.ts??end),'UTC',false);
  if(graph.view==='value')return <div className="live-kpi-values">{defs.map(({series,kpi})=><span key={series.id}><small>{kpi.name}</small><strong>{missing(last?.[series.id])}</strong><small>Mb/s</small></span>)}</div>;
  if(graph.view==='table')return <div className="live-kpi-data-table"><table><thead><tr><th>UTC</th>{defs.map(({kpi})=><th key={kpi.id}>{kpi.name} · Mb/s</th>)}</tr></thead><tbody>
    {samples.map((sample,index)=><tr key={index}><td>{clock(sample.ts)}</td>{defs.map(({series})=><td key={series.id}>{missing(sample[series.id])}</td>)}</tr>)}
  </tbody></table></div>;
  return <div className="live-kpi-chart"><ResponsiveContainer width="100%" height="100%">
    <ComposedChart data={points} margin={{top:10,left:0,right:0,bottom:0}}>
      {graph.grid!==false&&<CartesianGrid stroke="var(--border)" vertical={false}/>}
      <XAxis type="number" scale="time" dataKey="ts" domain={['dataMin','dataMax']} tickFormatter={value=>tickLabel.format(value)} stroke="var(--muted-foreground)" fontSize={11} minTickGap={44}/>
      {(['left','right'] as const).filter(side=>defs.some(({series})=>series.axis===side)).map(side=><YAxis key={side} yAxisId={side} orientation={side} domain={[graph[side]?.[0]??0,graph[side]?.[1]??'auto']} unit=" Mb/s" width={68} tickCount={5} stroke="var(--muted-foreground)" fontSize={11}/>)}
      <Tooltip labelFormatter={value=>clock(Number(value))} contentStyle={{background:'var(--card)',borderColor:'var(--border)',color:'var(--foreground)',fontSize:12}}/>
      {graph.legend!==false&&<Legend verticalAlign="bottom" iconType="plainline" wrapperStyle={{fontSize:11}}/>}
      {defs.map(({series,kpi})=>{
        const color=series.color??kpi.color;
        const strokeDasharray=series.style==='dashed'?'6 4':series.style==='dotted'?'2 3':undefined;
        const props={dataKey:series.id,name:kpi.name,yAxisId:series.axis,stroke:color,isAnimationActive:false};
        if(series.type==='bar')return <Bar key={series.id} {...props} fill={color}/>;
        if(series.type==='area')return <Area key={series.id} {...props} type="linear" fill={color} fillOpacity={.05} connectNulls={false} strokeWidth={series.size??1.6} strokeDasharray={strokeDasharray}/>;
        return <Line key={series.id} {...props} type="linear" connectNulls={false} strokeWidth={series.type==='points'?0:series.size??1.6} strokeDasharray={strokeDasharray} dot={series.type==='points'?{r:series.size??2}:samples.filter(sample=>sample[series.id]!=null).length===1?{r:2.5}:false}/>;
      })}
    </ComposedChart>
  </ResponsiveContainer></div>;
}
