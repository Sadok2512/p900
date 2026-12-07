import { canQueryCatalogueKpi } from './reference-catalogue';
import { ChartLegend, ChartStatusOverlay, chartRequestError, chartStep, linearChartTicks, missingMeasurements, type ChartStatus } from './PolarisChart';
import PolarisCartesian, { type ChartPoint } from './PolarisCartesian';
import type { CatalogueKpi } from './catalogue-charts';
import { graphColor, KPI_SERIES_PALETTE, SERIES_COLORS } from './visual-graph';
import { useEffect, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { request } from '@/lib/polaris-api/client';
import type { NetworkSeries } from './network-kpis';
import { aggregatedSeries, fixedAggregationStep, type TemporalAggregation } from './temporal-aggregation';
import { adjustedKpiStepLabel, boundedKpiStep, formatTimestamp, minuteAlignedBounds, timeBounds, timeRequest, zoomRange, type TimeRange } from './time-range';
import { NETWORK_KPIS } from './network-kpis';
import { numericXOptions, unitFor, type AxisSide, type Graph, type GraphSeries } from './visual-graph';

function groupColor(id:string) {
  let hash=0;
  for(const char of id)hash=(Math.imul(hash,31)+char.codePointAt(0)!)>>>0;
  return SERIES_COLORS[hash%SERIES_COLORS.length]!;
}

const number=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);

export default function VisualGraphView({definitions=NETWORK_KPIS,previewData,previewStatus,emptyLabel,queryEnabled=true,graph,range,aggregation,now,refresh,english,t}:{definitions?:readonly CatalogueKpi[] | undefined;previewData?:NetworkSeries|undefined;previewStatus?:ChartStatus|undefined;emptyLabel?:string;queryEnabled?:boolean;graph:Graph;range:TimeRange;aggregation:TemporalAggregation;now:number;refresh:number;english:boolean;t:(s:string)=>string}) {
  const [zoom,setZoom]=useState<TimeRange>();
  const [hidden,setHidden]=useState<string[]>([]);
  useEffect(()=>{setZoom(undefined);},[range.mode,range.zone,range.mode==='relative'?range.minutes:range.from,range.mode==='absolute'?range.to:null,aggregation]);
  const active=zoom??range;
  const seriesName=(series:GraphSeries,english:boolean)=>{
    const [key,group]=series.kpi.split('\0');
    const kpi=definitions.find(item=>item.id===key);
    return group&&graph.dimensions?.length?group:[series.alias||(english?kpi?.en:undefined)||kpi?.name||key,group].filter(Boolean).join(' · ');
  };
  const bounds=timeBounds(active,now);
  const seriesKey=(series:GraphSeries)=>series.kpi+'|'+(series.aggregation??aggregation)+'|'+(series.aggregation?'':graph.legacyStep??'');
  const configuredStep=(series:GraphSeries)=>series.aggregation?fixedAggregationStep(series.aggregation):graph.legacyStep??fixedAggregationStep(aggregation);
  const keys=[...new Map(graph.series.map(series=>[seriesKey(series),series])).values()];
  const canMeasure=(id:string)=>{
    const definition=definitions.find(item=>item.id===id);
    return definition?canQueryCatalogueKpi(definition):!id.startsWith('user:')&&!id.startsWith('kpi.probe.');
  };
  const grouping=graph.dimensions?.join(',');
  const dimensionMode=grouping?graph.dimensionDisplay??'line':undefined;
  const stack=dimensionMode==='stacked-area'||dimensionMode==='stacked-bars'||dimensionMode==='percent-bars';
  const percent=dimensionMode==='percent-bars';
  const groupKind:GraphSeries['kind']=dimensionMode==='stacked-area'?'area':
    dimensionMode==='grouped-bars'||dimensionMode==='stacked-bars'||percent?'bar':
    dimensionMode==='line-points'||dimensionMode==='area'?dimensionMode:'line';
  const queries=useQueries({queries:keys.map(series=>{
    const interval=series.aggregation??aggregation;
    const step=series.aggregation?undefined:graph.legacyStep;
    return {
      queryKey:['polaris','visual-kpi',series.kpi,bounds.from,bounds.to,interval,step,refresh,grouping],
      queryFn:({signal}:{signal:AbortSignal})=>grouping?request<NetworkSeries>('/kpi/series',{params:{
        kpi:series.kpi,from:String(BigInt(minuteAlignedBounds(bounds).from)*1_000_000n),
        to:String(BigInt(minuteAlignedBounds(bounds).to)*1_000_000n),granularity:interval,dimensions:grouping,
      },signal}):step?request<NetworkSeries>('/kpi/series',{params:{kpi:series.kpi,...timeRequest(active,now,step)},signal}):aggregatedSeries(series.kpi,active,now,interval,signal),
      enabled:queryEnabled&&!previewData&&!previewStatus&&canMeasure(series.kpi),
      staleTime:60_000,retry:false,refetchOnWindowFocus:false,
    };
  })});
  const numericSource=numericXOptions(graph).find(series=>series.id===graph.xSeries);
  const groupedData=grouping?queries[0]?.data?.data:undefined;
  const rawTotals=new Map(groupedData?.points?.flatMap(point=>
    number(point.value)?[[point.t_ns,point.value] as const]:[])??[]);
  const sums=new Map<string,number>();
  let validGroups=true;
  const groupIds=new Set<string>();
  for(const group of groupedData?.series??[]){
    const id=group.id??group.value;
    if(groupIds.has(id))validGroups=false;
    groupIds.add(id);
    const stamps=new Set<string>();
    for(const point of group.points){
      if(stamps.has(point.t_ns)||!number(point.value)||!Number.isSafeInteger(point.value)||point.value<0||!rawTotals.has(point.t_ns)){
        validGroups=false;
        continue;
      }
      stamps.add(point.t_ns);
      sums.set(point.t_ns,(sums.get(point.t_ns)??0)+point.value);
    }
    if(stamps.size!==rawTotals.size)validGroups=false;
  }
  const stackVerified=groupedData?.additive===true&&groupedData.partial!==true&&validGroups&&
    groupedData.dimensions?.join(',')===grouping&&rawTotals.size===(groupedData.points?.length??0)&&
    [...rawTotals].every(([key,total])=>Number.isSafeInteger(total)&&total>=0&&(sums.get(key)??0)===total);
  const stackInvalid=!!groupedData&&stack&&!stackVerified;
  const totalByTime=new Map([...rawTotals].map(([key,value])=>[Number(key)/1e6,value]));
  const measured=graph.series.filter(s=>s.id===numericSource?.id||s.visible&&!hidden.includes(s.id)).flatMap(series=>{
    const query=queries[keys.findIndex(key=>seriesKey(key)===seriesKey(series))];
    const available=canMeasure(series.kpi);
    const payload=previewData??(available?query?.data?.data:undefined);
    const unit=grouping?'messages':payload?.ratio?'%':unitFor(series.kpi,definitions);
    const points=(items:NonNullable<NetworkSeries['points']>)=>items.map(p=>({key:p.t_ns,time:Number(p.t_ns)/1e6,value:number(p.value)?p.value*(unit==='%'?100:1):null}));
    if(payload?.series&&grouping||payload?.series?.length){
      return [...(payload.series??[])].sort((a,b)=>(a.id??a.value).localeCompare(b.id??b.value)).map(group=>{
        const id=group.id??group.value;
        const values=points(group.points);
        return {series:{...series,id:series.id+'\0'+id,kpi:series.kpi+'\0'+group.value,color:groupColor(id),
          ...(grouping?{kind:groupKind}:{})},query,unit,points:values,causes:[]};
      });
    }
    return [{series,query,unit,points:points(payload?.points??[]),causes:payload?.causes??[]}];
  });
  const xData=measured.find(item=>item.series.id===numericSource?.id);
  const visible=measured.filter(item=>item.series.id!==numericSource?.id&&!hidden.includes(item.series.id));
  const pointTimes=[...new Set(visible.flatMap(s=>s.points.map(p=>p.time)))].sort((a,b)=>a-b);
  const valueText=(value:number|null|undefined,side:AxisSide)=>value==null?'—':new Intl.NumberFormat(english?'en-GB':'fr-FR',{maximumFractionDigits:graph.axes[side].decimals}).format(value);
  const plotSeries=visible.map(({series,unit,points})=>{
    const requested=configuredStep(series);
    const step=requested===undefined?undefined:boundedKpiStep(bounds,requested);
    const plotted=percent?points.map(point=>{
      const total=rawTotals.get(point.key);
      return {...point,raw:point.value,value:point.value==null||!total?null:point.value/total*100};
    }):points;
    return {...series,unit:percent?'%':unit??'',points:plotted,name:seriesName(series,english),color:graphColor(series.color),bucket:String(series.aggregation??aggregation)+'|'+String(step??''),...(step?{intervalMs:step*1000}:{})};
  });
  const adjustedSteps=[...new Set(visible.flatMap(({series})=>{
    const requested=configuredStep(series);
    if(requested===undefined||previewData)return [];
    const step=boundedKpiStep(bounds,requested);
    return step===requested?[]:[step];
  }))];
  const first=visible[0], newest=first?.points.at(-1)?.value;
  const pie=first?.causes??[], total=pie.reduce((sum,cause)=>sum+cause.sessions,0);
  const categorical=graph.series[0]?.kpi==='kpi.causes.top';
  const orderedCauses=graph.xCategorySort==='alphabetical'?[...pie].sort((a,b)=>
    a.domain.localeCompare(b.domain)||a.value.localeCompare(b.value)):pie;
  const categories=orderedCauses.map((cause,index)=>({label:cause.domain+' · '+cause.value,index}));
  const categoryLabel=(index:number)=>categories[index]?.label??'';
  const xByBucket=new Map(xData?.points.flatMap(({key,value})=>value==null?[]:[[key,value] as const]));
  const numericData=numericSource?plotSeries.map(series=>({...series,kind:'points' as const,points:series.points.flatMap(point=>{
    const time=xByBucket.get(point.key);
    return time==null||point.value==null?[]:[{key:point.key,time,value:point.value}];
  })})):undefined;
  const cartesianData=numericData??(categorical&&plotSeries[0]?[{...plotSeries[0],points:orderedCauses.map((cause,index):ChartPoint=>({time:index,value:cause.sessions})),intervalMs:1}]:plotSeries);
  const extentX=numericData?.reduce((extent,series)=>{
    for(const point of series.points){
      extent.min=Math.min(extent.min,point.time);
      extent.max=Math.max(extent.max,point.time);
    }
    return extent;
  },{min:Infinity,max:-Infinity});
  const numericSpan=extentX&&Number.isFinite(extentX.min)?extentX.max-extentX.min:undefined;
  const autoStep=numericSpan?chartStep(numericSpan,false):1;
  const from=graph.xMin??(extentX&&numericSpan!=null?extentX.min-(numericSpan?autoStep*.25:1):graph.xMax==null?0:graph.xMax-1);
  const to=graph.xMax??(extentX&&numericSpan!=null?extentX.max+(numericSpan?autoStep*.25:1):from+1);
  const numericBounds={from:graph.xMin==null&&from>=to?to-1:from,to:graph.xMax==null&&to<=from?from+1:to};
  const xStep=chartStep(numericBounds.to-numericBounds.from,false,graph.xTicks??4);
  const numericScale=numericSpan!=null||graph.xMin!=null&&graph.xMax!=null;
  const numericTicks=numericScale?linearChartTicks(numericBounds.from,numericBounds.to,xStep)
    :[numericBounds.from,(numericBounds.from+numericBounds.to)/2,numericBounds.to];
  const numericLabel=(value:number,exact=false)=>value.toLocaleString(english?'en-GB':'fr-FR',
    exact||graph.xDecimals==null?{maximumSignificantDigits:15}:{maximumFractionDigits:graph.xDecimals})+(xData?.unit==='%'?' %':'');
  const samples=first?.points.flatMap(p=>p.value==null?[]:[p.value])??[];
  const sampleMin=samples.reduce((min,value)=>Math.min(min,value),Infinity);
  const sampleMax=samples.reduce((max,value)=>Math.max(max,value),-Infinity);
  const config=graph.histogram;
  const integerBins=samples.every(Number.isSafeInteger)&&(config?.width==null||Number.isSafeInteger(config.width))
    &&(config?.min==null||Number.isSafeInteger(config.min))&&(config?.max==null||Number.isSafeInteger(config.max));
  const binMin=config?.min??(samples.length?sampleMin:0);
  const binMax=config?.max??(samples.length?sampleMax:binMin);
  const extent=Math.max(integerBins?1:0, binMax-binMin+(integerBins?1:0))||1;
  const requestedWidth=config?.width??(extent/(config?.bins??8));
  const binWidth=Math.max(integerBins?1:Number.EPSILON,integerBins?Math.ceil(Math.max(requestedWidth,extent/100)):Math.max(requestedWidth,extent/100))||1;
  const binCount=Math.min(100,Math.max(1,Math.ceil(extent/binWidth)));
  const bins=Array.from({length:binCount},()=>0);
  let observations=0;
  for(const sample of samples){
    if(sample<binMin||sample>binMax)continue;
    const i=Math.min(binCount-1,Math.floor((sample-binMin)/binWidth));
    bins[i]=(bins[i]??0)+1;
    observations++;
  }
  const formatBin=(value:number)=>value.toLocaleString(english?'en-GB':'fr-FR',{maximumSignificantDigits:6});
  const intervalLabel=(center:number)=>{
    const start=center-binWidth/2;
    const end=Math.min(binMax,center+binWidth/2-(integerBins?1:0));
    return start===end?formatBin(start):formatBin(start)+' – '+formatBin(end);
  };
  let angle=-Math.PI/2;
  const ready=graph.kind==='pie'||graph.kind==='donut'?total>0:graph.kind==='histogram'?observations>0:numericSource?numericSpan!=null:visible.some(s=>s.points.some(p=>p.value!=null)||s.causes.length>0);
  const failed=measured.find(series=>series.query?.isError);
  const groupQuery=grouping?queries[0]:undefined;
  const apiStatus=groupQuery?.isError?chartRequestError(groupQuery.error,english):failed?chartRequestError(failed.query?.error,english):undefined;
  const groupMissing=!visible.length&&grouping&&groupedData?.series?.length===0;
  const status=previewStatus??(stackInvalid?{
    text:english?'Stack unavailable: bucket totals could not be verified':'Empilement indisponible : les totaux par tranche ne sont pas vérifiables',error:true,
  }:apiStatus?{...apiStatus,partial:ready}
    :!graph.series.length?{text:emptyLabel??(english?'No KPI assigned':'Aucun KPI associé')}
    :grouping&&groupQuery?.isFetching&&!groupedData?{text:english?'Loading KPI…':'Chargement du KPI…'}
    :groupedData?.partial===true&&ready?{text:english?'Partial measurements':'Mesures partielles',partial:true}
    :groupMissing?{text:missingMeasurements(english)}
    :!visible.length?{text:english?'No visible series':'Aucune série visible'}
    :!ready?{text:measured.some(s=>s.query?.isFetching)?(english?'Loading KPI…':'Chargement du KPI…')
      :visible.every(s=>!canMeasure(s.series.kpi.split('\0')[0]!))?(english?'KPI unavailable':'KPI indisponible')
      :missingMeasurements(english)}:undefined);
  const axisUnits={
    left:percent?'%':unitFor(graph.series.find(series=>series.id!==numericSource?.id&&series.axis==='left')?.kpi??'',definitions)??'',
    right:unitFor(graph.series.find(series=>series.id!==numericSource?.id&&series.axis==='right')?.kpi??'',definitions)??'',
  };
  return <div className="visual-graph-view" data-background={graph.background??'panel'}>
    {adjustedSteps.map(step=><p key={step} className="text-xs text-muted-foreground">{adjustedKpiStepLabel(step,english)}</p>)}
    <div className="visual-plot">
    {status&&graph.kind!=='cartesian'&&graph.kind!=='histogram'&&<ChartStatusOverlay status={status}/>}
    {(ready||pointTimes.length>0)&&graph.kind==='table'&&<div className="h-full overflow-auto"><table className="w-full text-xs"><thead><tr><th>{t(pie.length?'Cause':'Date')}</th>{visible.map(s=><th key={s.series.id}>{seriesName(s.series,english)}</th>)}{grouping&&<th>Total</th>}</tr></thead><tbody>
      {pie.length?pie.map((p,i)=><tr key={i}><td>{p.domain} · {p.value}</td><td>{p.sessions}</td></tr>):pointTimes.map(time=><tr key={time}><td>{formatTimestamp(time,active.zone,english)}</td>{visible.map(s=><td key={s.series.id}>{valueText(s.points.find(p=>p.time===time)?.value,s.series.axis)}</td>)}{grouping&&<td>{valueText(totalByTime.get(time),'left')}</td>}</tr>)}
    </tbody></table></div>}
    {ready&&(graph.kind==='card'||graph.kind==='gauge')&&<div className="m-auto text-center" role="img" aria-label={t('Dernière valeur')}>
      {graph.kind==='gauge'&&newest!=null&&<meter min={0} max={100} value={newest} aria-label={seriesName(first!.series,english)}/>}
      <p className="text-3xl font-semibold tabular-nums">{valueText(newest,first?.series.axis??'left')} {first?.unit}</p>
    </div>}
    {ready&&(graph.kind==='pie'||graph.kind==='donut')&&total>0&&<svg className="h-full w-full" viewBox="0 0 180 140" role="img" aria-label={t('Répartition des causes')}>
      {pie.map((item,i)=>{const a=angle;angle+=item.sessions/total*2*Math.PI;const color=KPI_SERIES_PALETTE[i%KPI_SERIES_PALETTE.length];
        return <path key={i} d={`M90 70 L${90+54*Math.cos(a)} ${70+54*Math.sin(a)} A54 54 0 ${angle-a>Math.PI?1:0} 1 ${90+54*Math.cos(Math.min(angle,a+2*Math.PI-0.00001))} ${70+54*Math.sin(Math.min(angle,a+2*Math.PI-0.00001))} Z`} fill={color}><title>{item.domain} · {item.value} · {item.sessions}</title></path>;})}
      {graph.kind==='donut'&&<circle cx="90" cy="70" r="31" fill="var(--card)"/>}
    </svg>}
    {graph.kind==='histogram'&&<PolarisCartesian status={status} xLabels={observations>0}
      label={t('Histogramme des tranches observées')} english={english} grid={graph.grid} xGrid={graph.xGrid!==false} tooltip={graph.tooltip}
      bounds={{from:binMin,to:binMin+binWidth*binCount}} xValues={Array.from({length:binCount},(_,i)=>binMin+binWidth*(i+.5))}
      timeLabel={intervalLabel} tooltipLabel={intervalLabel} xTitle={[graph.xTitle,first?.unit].filter(Boolean).join(" · ")}
      axes={{left:{...graph.axes.left,title:graph.axes.left.title||t(config?.percent?'Fréquence':'Effectif')}}} barSpan={binWidth}
      data={observations&&first?[{id:first.series.id,name:seriesName(first.series,english),color:graphColor(first.series.color),axis:'left',kind:'bar',unit:config?.percent?'%':t('tranches'),
        points:bins.map((count,i)=>({time:binMin+(i+.5)*binWidth,value:config?.percent?count/observations*100:count}))}]:[]}/>}
    {graph.kind==='cartesian'&&<PolarisCartesian status={status} axisUnits={axisUnits} data={stackInvalid?[]:cartesianData} bounds={numericSource?numericBounds:categorical?{from:-.5,to:Math.max(.5,categories.length-.5)}:bounds} zone={active.zone} english={english} label={t('Graphique multi-KPI')}
      axes={stack?{left:{...graph.axes.left,logarithmic:false,min:0,max:percent?100:null},right:{...graph.axes.right,logarithmic:false,min:0,max:percent?100:null}}:graph.axes} stackBars={!!stackVerified&&stack&&dimensionMode!=='stacked-area'} stackArea={!!stackVerified&&dimensionMode==='stacked-area'} totals={grouping?totalByTime:undefined} xTitle={numericSource?[graph.xTitle||seriesName(numericSource,english),xData?.unit].filter(Boolean).join(' · '):graph.xTitle} grid={graph.grid} xGrid={graph.xGrid!==false} xLabels={graph.xLabels!==false&&(!numericSource||numericScale)&&(!categorical||categories.length>0)} tooltip={graph.tooltip} crosshair={graph.crosshair??graph.tooltip}
      {...(graph.xTicks!=null?{xTicks:graph.xTicks}:{})} {...(numericSource?{xValues:numericTicks,timeLabel:numericLabel,tooltipLabel:value=>numericLabel(value,true)}:categorical?{xValues:categories.length?categories.map(item=>item.index):[0],timeLabel:value=>{const label=categoryLabel(value);return label.length>16?label.slice(0,15)+'…':label;},tooltipLabel:categoryLabel}: {})} timeOnly={graph.xFormat==='time'} showNames={graph.seriesLabels===true} showCurrent={graph.showCurrent===true}
      thresholds={graph.showThresholds===false?[]:graph.thresholds.map(item=>({...item,color:graphColor(item.color)}))}
      {...(numericSource||categorical?{}:{onZoom:(from:number,to:number)=>setZoom(zoomRange(from,to,active.zone)??undefined)})}/>}
    </div>
    {graph.legend&&<ChartLegend items={grouping?measured.filter(item=>item.series.id.includes('\0')).map(({series:s})=>({
        id:s.id,name:seriesName(s,english),color:graphColor(s.color),kind:s.kind,visible:!hidden.includes(s.id),
      })):graph.series.filter(s=>s.visible&&s.id!==numericSource?.id).map(s=>({id:s.id,name:seriesName(s,english),color:graphColor(s.color),...(graph.kind==='cartesian'?{kind:s.kind}:{}),visible:!hidden.includes(s.id)}))}
      onToggle={id=>setHidden(items=>items.includes(id)?items.filter(item=>item!==id):[...items,id])}/>}
    {zoom&&<div className="visual-legend"><button type="button" onClick={()=>setZoom(undefined)}>{t('Réinitialiser le zoom')}</button></div>}
  </div>;
}
