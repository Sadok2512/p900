import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowDownRight, ArrowUpRight, ChartNoAxesCombined, Gauge, Heading, RadioTower, Server, ShieldCheck, Signal } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Fragment } from 'react';
import { request } from '@/lib/polaris-api/client';
import type { CatalogueKpi } from './catalogue-charts';
import type { DashboardContent, ValueContent } from './dashboard-content';
import type { Widget } from './dashboard-api';
import type { NetworkSeries } from './network-kpis';
import { timeBounds } from './time-range';
import { aggregatedSeries } from './temporal-aggregation';
import PolarisCartesian from './PolarisCartesian';

type Props = {widget:Widget;definitions:readonly CatalogueKpi[];now:number;enabled:boolean;english:boolean;title?:string|undefined};
export const HEADER_ICONS = {heading:Heading,chart:ChartNoAxesCombined,activity:Activity,signal:Signal,antenna:RadioTower,server:Server,shield:ShieldCheck,gauge:Gauge} as const;
const vertical = {top:'flex-start',center:'center',bottom:'flex-end'} as const;
const label = (english:boolean,fr:string,en:string)=>english?en:fr;

export function safeDashboardLink(value:string) {
  try {
    const url=new URL(value);
    return (url.protocol==='https:'||url.protocol==='http:')&&!url.username&&!url.password?url.href:undefined;
  }catch{return undefined;}
}

function inline(text:string) {
  return text.split(/(\[[^\]\n]+\]\([^\s)]+\)|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*)/g).map((part,index)=>{
    const link=/^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if(link){
      const href=safeDashboardLink(link[2]!);
      return href?<a key={index} href={href} target="_blank" rel="noopener noreferrer">{link[1]}</a>:<Fragment key={index}>{link[1]}</Fragment>;
    }
    if(part.startsWith('**')&&part.endsWith('**'))return <strong key={index}>{part.slice(2,-2)}</strong>;
    if(part.startsWith('__')&&part.endsWith('__'))return <u key={index}>{part.slice(2,-2)}</u>;
    if(part.startsWith('*')&&part.endsWith('*'))return <em key={index}>{part.slice(1,-1)}</em>;
    return <Fragment key={index}>{part}</Fragment>;
  });
}

export function DashboardText({text}:{text:string}) {
  type Block={kind:'paragraph'|'ul'|'ol';lines:string[]};
  const blocks:Block[]=[];
  for(const line of text.split('\n')){
    if(!line.trim()){blocks.push({kind:'paragraph',lines:[]});continue;}
    const bullet=/^\s*[-*]\s+(.+)$/.exec(line);
    const number=/^\s*\d+[.)]\s+(.+)$/.exec(line);
    const kind=bullet?'ul':number?'ol':'paragraph';
    const value=bullet?.[1]??number?.[1]??line;
    const previous=blocks.at(-1);
    if(previous?.kind===kind)previous.lines.push(value);
    else blocks.push({kind,lines:[value]});
  }
  return <div className="dashboard-rich-text">{blocks.map((block,i)=>{
    if(!block.lines.length)return null;
    if(block.kind==='paragraph')return <p key={i}>{block.lines.map((line,index)=><Fragment key={index}>{index>0&&<br/>}{inline(line)}</Fragment>)}</p>;
    const List=block.kind;
    return <List key={i}>{block.lines.map((line,index)=><li key={index}>{inline(line)}</li>)}</List>;
  })}</div>;
}

const styleOf=(content:Exclude<DashboardContent,{type:'separator'}>):CSSProperties=>({
  textAlign:content.align,fontSize:content.size,color:content.color||undefined,
  justifyContent:vertical[content.valign??'top'],
  ...('padding' in content?{padding:content.padding}:{}),
  ...(content.type==='header'?{marginBlockStart:content.before,marginBlockEnd:content.after}:{}),
  ...(content.type!=='header'&&content.weight?{fontWeight:content.weight}:{}),
  ...(content.type==='text'&&content.lineHeight?{lineHeight:content.lineHeight}:{}),
  ...(content.background&&content.backgroundColor?{backgroundColor:content.backgroundColor}:{}),
  ...(content.border?{...(content.borderColor?{borderColor:content.borderColor}:{}),...(content.borderWidth?{borderWidth:content.borderWidth}:{})}:{}),
  ...(content.radius!=null?{borderRadius:content.radius}:{}),
});

function result(points:NetworkSeries['points'],reduction:ValueContent['reduction'],ratio:boolean) {
  const values=(points??[]).flatMap(point=>typeof point.value==='number'&&Number.isFinite(point.value)?[point.value]:[]);
  if(!values.length)return undefined;
  if(reduction==='sum'||reduction==='count')return values.reduce((total,value)=>total+value,0);
  if(reduction==='mean')return values.reduce((total,value)=>total+value,0)/values.length;
  if(reduction==='minimum')return values.reduce((min,value)=>Math.min(min,value),Infinity);
  if(reduction==='maximum')return values.reduce((max,value)=>Math.max(max,value),-Infinity);
  return values.at(-1)!*(ratio?100:1);
}

function SingleValue({content,widget,definitions,now,enabled,english,title}:Props&{content:ValueContent}) {
  const reduction=widget.kpi==='kpi.sessions.total'?content.reduction:'latest';
  const bucketed=['mean','minimum','maximum'].includes(reduction);
  const aggregation=content.aggregation??'15m';
  const range=timeBounds(content.range,now);
  const duration=range.to-range.from;
  const previous={from:range.from-duration,to:range.from};
  const definition=definitions.find(item=>item.id===widget.kpi);
  const temporal=widget.kpi!==''&&widget.kpi!=='kpi.causes.top'&&!widget.kpi.startsWith('kpi.probe.');
  const fetchSeries=(bounds:typeof range,signal:AbortSignal)=>{
    const from=Math.floor(bounds.from/60_000)*60_000;
    const to=Math.floor(bounds.to/60_000)*60_000;
    if(to<=from)return Promise.reject(new Error('Invalid measurement window'));
    if(bucketed)return aggregatedSeries(widget.kpi,{mode:'absolute',from:new Date(from).toISOString(),to:new Date(to).toISOString(),zone:'UTC'},now,aggregation,signal);
    return request<NetworkSeries>('/kpi/series',{signal,params:{
      kpi:widget.kpi,from:String(BigInt(from)*1_000_000n),to:String(BigInt(to)*1_000_000n),step:Math.max(60,Math.ceil((to-from)/1000)),
    }});
  };
  const measure=useQuery({queryKey:['polaris','single-value',widget.kpi,range.from,range.to,bucketed?aggregation:null],queryFn:({signal})=>fetchSeries(range,signal),enabled:enabled&&temporal,staleTime:60_000,retry:false});
  const compare=useQuery({queryKey:['polaris','single-value',widget.kpi,previous.from,previous.to,bucketed?aggregation:null],queryFn:({signal})=>fetchSeries(previous,signal),enabled:enabled&&temporal&&content.trend!=='none',staleTime:60_000,retry:false});
  const ratio=measure.data?.data.ratio??definition?.unit==='%';
  const current=result(measure.data?.data.points,reduction,ratio);
  const prior=result(compare.data?.data.points,reduction,ratio);
  const diff=current==null||prior==null?undefined:current-prior;
  const variation=content.trend==='percentage'?(diff==null||!prior?undefined:100*diff/prior):content.trend==='points'&&!ratio?undefined:diff;
  const number=new Intl.NumberFormat(english?'en-GB':'fr-FR',{maximumFractionDigits:content.precision});
  const exceeded=(value:number|undefined)=>current!=null&&value!=null&&(content.desired==='increase'?current<=value:current>=value);
  const threshold=exceeded(content.critical)?'critical':exceeded(content.warning)?'warning':undefined;
  const favorable=variation!=null&&(content.desired==='increase'?variation>0:variation<0);
  return <div className="dashboard-content-card dashboard-value" style={styleOf(content)} data-background={content.background} data-border={content.border}>
    {title&&<h3 className="dashboard-value-title" title={title}>{title}</h3>}
    {content.icon&&<ChartNoAxesCombined size={18} aria-hidden="true"/>}
    {content.showValue!==false&&<strong data-threshold={threshold} style={content.weight?{fontWeight:content.weight}:undefined}>{current==null?'—':number.format(current)}
      {current!=null&&content.unit&&(ratio?' %':definition?.unit?' '+definition.unit:'')}</strong>}
    {current==null&&<small>{measure.isError?label(english,'Mesure indisponible','Measurement unavailable'):measure.isFetching?label(english,'Chargement…','Loading…'):label(english,'Aucune mesure','No measurements')}</small>}
    {content.sparkline&&bucketed&&(measure.data?.data.points?.length??0)>1&&<div className="dashboard-value-trendplot"><PolarisCartesian
      label={label(english,'Série des valeurs','Value series')} english={english} bounds={range} xLabels={false} xGrid={false}
      data={[{id:content.id,name:definition?.name??widget.kpi,unit:definition?.unit??'',axis:'left',kind:'line',color:content.color||'var(--polaris-teal)',
        points:(measure.data?.data.points??[]).map(point=>({time:Number(point.t_ns)/1e6,value:point.value}))}]}/></div>}
    {content.trend!=='none'&&variation!=null&&<small data-change={variation===0?'neutral':favorable?'favorable':'adverse'}>
      {variation>0?<ArrowUpRight size={14}/>:variation<0?<ArrowDownRight size={14}/>:null}
      {variation>0?'+':''}{number.format(variation)}{content.trend==='percentage'?' %':content.trend==='points'?' pp':''}
    </small>}
  </div>;
}

function HeaderIcon({name,size,color}:{name:string|undefined;size:number;color:string|undefined}) {
  const Icon=HEADER_ICONS[name as keyof typeof HEADER_ICONS]??Heading;
  return <Icon size={size} style={{color:color||undefined}} aria-hidden="true"/>;
}

export default function DashboardContentView(props:Props) {
  const content=props.widget.content;
  if(!content)return null;
  if(content.type==='value')return <SingleValue {...props} content={content}/>;
  if(content.type==='separator')return <div className="dashboard-separator" style={{
    paddingTop:content.before,paddingBottom:content.after,justifyContent:content.align==='left'?'start':content.align==='right'?'end':'center',
  }}><hr style={{width:content.width+'%',borderTopWidth:content.thickness,borderTopStyle:content.line,borderTopColor:content.color||'var(--border)',opacity:content.opacity}}/></div>;
  return <section className="dashboard-content-card" data-background={content.background} data-border={content.border} style={styleOf(content)}>
    {content.type==='header'?<>
      <h3 style={{fontWeight:content.weight}}>{content.icon&&<HeaderIcon name={content.iconName} size={content.iconSize??18} color={content.iconColor}/>}{content.text}</h3>
      {content.subtitle&&<p style={{fontSize:content.subtitleSize,color:content.subtitleColor||undefined,fontWeight:content.subtitleWeight,marginTop:content.gap}}>{content.subtitle}</p>}
    </>:<>
      {content.title&&<h3>{content.title}</h3>}
      <DashboardText text={content.text}/>
    </>}
  </section>;
}
