import { KPI_SERIES_PALETTE } from './visual-graph';
import {ChartLegend} from './PolarisChart';
import PolarisCartesian from './PolarisCartesian';
import {useEffect,useRef,useState} from 'react';
import {useQueries} from '@tanstack/react-query';
import {Maximize2,Minimize2,RefreshCw,Settings2,Table2,Trash2,X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {DropdownMenuItem} from '@/components/ui/dropdown-menu';
import {PolarisApiError} from '@/lib/polaris-api/client';
import {healthKpi,useResource} from '@/lib/polaris-api';
import type {Metrics,Safety} from '@/lib/polaris-api/types';
import ActionMenu from './ActionMenu';
import TimeRangeSelector,{TimeNavigation} from './TimeRangeSelector';
import {catalogueRange,measuredValue,setSeriesAxis,type CatalogueGraph,type CatalogueKpi} from './catalogue-charts';
import {DEFAULT_TIME_RANGE,canAutoRefresh,formatTimestamp,rangeValidation,retentionFrom,timeBounds,timeRequest,zoomRange,type TimeRange} from './time-range';
import {aggregatedSeries,aggregationLabel,effectiveAggregation,fixedAggregationStep,type TemporalAggregation} from './temporal-aggregation';
import { LibraryResizeHandle } from '../LibraryControls';
import {canQueryCatalogueKpi} from './reference-catalogue';

type Props={graph:CatalogueGraph;global:TimeRange;aggregation?:TemporalAggregation;now:number;refresh:number;definitions:readonly CatalogueKpi[];active:boolean;english:boolean;onSelect:()=>void;onKpi:(id:string)=>void;onChange:(graph:CatalogueGraph)=>void;onClose:()=>void;onTime:(range:TimeRange)=>void;onReset:()=>void;onSettings?:(open:boolean)=>void;settingsActive?:boolean;zoomed?:boolean;onDrop:(id:string)=>void};
const colors=KPI_SERIES_PALETTE;
export default function CatalogueChartPanel(p:Props) {
  const {graph,global,now,refresh,definitions,english}=p;
  const L=(fr:string,en:string)=>english?en:fr;
  const [hidden,setHidden]=useState<string[]>([]);
  const [table,setTable]=useState(false),[settings,setSettings]=useState<CatalogueGraph>(),[fullscreen,setFullscreen]=useState(false);
  const panel=useRef<HTMLElement>(null);
  const [settingsWidth,setSettingsWidth]=useState(365);
  const [tab,setTab]=useState<'data'|'display'|'axes'|'series'>('data');
  const [localNow,setLocalNow]=useState<number>();
  const [localRefresh,setLocalRefresh]=useState(0);
  const openSettings=()=>{setSettings({...graph,time:range,aggregation});setTab('data');p.onSettings?.(true);};
  const closeSettings=()=>{setSettings(undefined);p.onSettings?.(false);};
  const tick=()=>{setLocalNow(Date.now());setLocalRefresh(value=>value+1);};
  useEffect(()=>{if(p.settingsActive===false)setSettings(undefined);},[p.settingsActive]);
  const clock=localNow??now;
  const range=catalogueRange(graph,global),params=timeRequest(range,clock),bounds=timeBounds(range,clock);
  const aggregation=effectiveAggregation(p.aggregation??'15m',graph.aggregation);
  useEffect(()=>{
    if(!graph.refreshSeconds||!canAutoRefresh(range))return;
    const interval=setInterval(()=>{if(!document.hidden)tick();},graph.refreshSeconds*1000);
    return ()=>clearInterval(interval);
  },[graph.refreshSeconds,range.mode]);
  const step=fixedAggregationStep(aggregation);
  const queries=useQueries({queries:graph.series.map(series=>({queryKey:['polaris','kpi-series',series.id,params,aggregation,refresh,localRefresh],queryFn:({signal}:{signal:AbortSignal})=>aggregatedSeries(series.id,range,clock,aggregation,signal),enabled:canQueryCatalogueKpi(definitions.find(d=>d.id===series.id)),retry:false,staleTime:60000,refetchOnWindowFocus:false}))});
  const entries=graph.series.map((series,index)=>({series,definition:definitions.find(d=>d.id===series.id),query:queries[index]}));
  const name=(id:string)=>{const [key,label]=id.split('\0');const k=definitions.find(d=>d.id===key);return [(english?k?.en:undefined)??k?.name??key,label].filter(Boolean).join(' · ');};
  const title=graph.series.length===1?name(graph.series[0]?.id??''):graph.series.length?graph.series.map(series=>name(series.id)).join(' · '):L('Graphique','Graph')+' '+graph.id;
  useEffect(()=>{const changed=()=>setFullscreen(document.fullscreenElement===panel.current);document.addEventListener('fullscreenchange',changed);return()=>document.removeEventListener('fullscreenchange',changed);},[]);
  const toggleFullscreen=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await panel.current?.requestFullscreen();}catch{setFullscreen(false);}};
  const retention=entries.map(e=>retentionFrom(e.query?.data?.data.retention??e.query?.data?.meta['retention'])).filter(r=>r!=null).reduce<{from?:number;to?:number}>((out,r)=>({...out,...(r.from==null?{}:{from:Math.max(out.from??r.from,r.from)}),...(r.to==null?{}:{to:Math.min(out.to??r.to,r.to)})}),{});
  const retained=retention.from!=null||retention.to!=null;
  const errors=entries.filter(e=>e.query?.isError);
  const seriesData=entries.flatMap((e,index)=>{
    const response=e.query?.data?.data;
    const base={id:e.series.id,axis:e.series.axis,style:e.series.style,unit:e.definition?.unit??'',color:colors[index%colors.length]!};
    return response?.series?response.series.map((group,groupIndex)=>({...base,id:base.id+'\0'+group.value,color:colors[(index+groupIndex)%colors.length]!,points:group.points})):[{...base,points:response?.points??[]}];
  });
  const visible=seriesData.filter(series=>!hidden.includes(series.id));
  const anyPoints=seriesData.some(s=>s.points.length),anyValue=seriesData.some(s=>s.points.some(point=>measuredValue(point.value,s.unit)!=null));
  const causes=entries[0]?.query?.data?.data.causes;
  const stamps=[...new Set(seriesData.flatMap(s=>s.points.map(point=>point.t_ns)))].sort((a,b)=>Number(a)-Number(b));
  const numeric=(value:unknown,unit:string)=>{const n=measuredValue(value,unit);return n==null?'—':new Intl.NumberFormat(english?'en-GB':'fr-FR',{maximumFractionDigits:2}).format(n);};
  return <article ref={panel} className="catalogue-chart-panel" data-active={p.active} aria-label={L('Graphique','Graph')+' '+graph.id} tabIndex={0} onClick={p.onSelect} onFocus={p.onSelect} onDragOver={event=>{event.preventDefault();event.dataTransfer.dropEffect='copy';}} onDrop={event=>{event.preventDefault();p.onDrop(event.dataTransfer.getData('application/polaris-kpi'));}}>
    <header className="catalogue-chart-header"><h3 title={title}>{title}</h3>
      <Button variant="ghost" size="icon" title={L('Tableau','Table')} aria-label={L('Tableau','Table')} aria-pressed={table} onClick={()=>setTable(!table)}><Table2/></Button>
      <Button variant="ghost" size="icon" title={L('Plein écran','Full screen')} aria-label={L('Plein écran','Full screen')} onClick={()=>void toggleFullscreen()}>{fullscreen?<Minimize2/>:<Maximize2/>}</Button>
      <ActionMenu label={L('Actions du graphique','Graph actions')+' '+graph.id}><DropdownMenuItem onSelect={openSettings}><Settings2/>{L('Configurer les séries, axes et temps','Configure series, axes and time')}</DropdownMenuItem></ActionMenu>
      <Button variant="ghost" size="icon" title={L('Fermer le graphique','Close graph')} aria-label={L('Fermer le graphique','Close graph')+' '+graph.id} onClick={event=>{event.stopPropagation();if(settings)closeSettings();p.onClose();}}><X/></Button>
    </header>
    <div className="catalogue-chart-main">
    <div className="catalogue-plot-body">
      {graph.time.mode!=='global'&&<p className="catalogue-plot-bounds" title={formatTimestamp(bounds.from,range.zone,english)+' → '+formatTimestamp(bounds.to,range.zone,english)}>{L('Période personnalisée','Custom range')} · {aggregationLabel(aggregation)}</p>}
      {errors.map(e=>{const error=e.query?.error;const service=error instanceof PolarisApiError&&(error.status===0||error.status===404||error.status>=500);return <p key={e.series.id} role="alert" className="text-xs text-danger">{name(e.series.id)} · {service?L('Service indisponible','Service unavailable'):L('Erreur de requête','Query error')}{error instanceof PolarisApiError?' · '+error.code:''}</p>;})}
      {entries.some(e=>e.definition&&!canQueryCatalogueKpi(e.definition)&&!e.definition.id.startsWith('kpi.probe.'))&&<p className="text-xs text-muted-foreground">{entries.filter(e=>e.definition&&!canQueryCatalogueKpi(e.definition)&&!e.definition.id.startsWith('kpi.probe.')).map(e=>name(e.series.id)).join(' · ')} · {entries.some(e=>e.definition?.source==='reference')?L('Non raccordé au serveur','Not connected to the server'):L('Série indisponible','Series unavailable')}</p>}
      {!graph.series.length?<p className="catalogue-chart-status">{L('Aucune série','No series')}</p>
        :entries.every(e=>e.definition?.source==='reference')?<p role="status" className="catalogue-chart-status"><span className="block text-center text-2xl">—</span>{L('Mesures indisponibles','Measurements unavailable')}</p>
        :graph.series[0]?.id.startsWith('kpi.probe.')?<ProbeValue id={graph.series[0].id} unit={definitions.find(d=>d.id===graph.series[0]?.id)?.unit??''} english={english}/>
        :rangeValidation(range,now,retained?retention:undefined)==='retention'?<p role="alert" className="catalogue-chart-status text-warning">{L('Période hors de l’historique disponible','Range outside available history')}</p>
        :causes?.length?<div className="flex-1 overflow-auto"><table className="catalogue-table"><thead><tr><th>{L('Cause','Cause')}</th><th>{L('Sessions','Sessions')}</th></tr></thead><tbody>{causes.map(c=><tr key={c.domain+':'+c.value}><td>{c.domain} · {c.value}</td><td>{numeric(c.sessions,'sessions')}</td></tr>)}</tbody></table></div>
        :table&&anyPoints?<div className="flex-1 overflow-auto"><table className="catalogue-table"><thead><tr><th>{L('Date et heure','Date and time')}</th>{seriesData.map(s=><th key={s.id}>{name(s.id)} · {s.unit}</th>)}</tr></thead><tbody>{stamps.map(stamp=><tr key={stamp}><td>{formatTimestamp(Number(stamp)/1e6,range.zone,english)}</td>{seriesData.map(s=><td key={s.id}>{numeric(s.points.find(point=>point.t_ns===stamp)?.value,s.unit)}</td>)}</tr>)}</tbody></table></div>
        :anyValue&&visible.length?<PolarisCartesian data={visible.map(series=>({...series,name:name(series.id),kind:series.style,...(step?{intervalMs:step*1000}:{}),points:series.points.map(point=>({time:Number(point.t_ns)/1e6,value:measuredValue(point.value,series.unit)}))}))}
          bounds={bounds} zone={range.zone} english={english} grid={graph.grid!==false} xGrid={graph.xGrid!==false} tooltip={graph.tooltip!==false} crosshair={graph.crosshair!==false} label={L('Série chronologique du KPI','KPI time series')}
          onZoom={(from,to)=>{const range=zoomRange(from,to,p.graph.time.mode==='global'?p.global.zone:p.graph.time.zone);if(range)p.onTime(range);}}/>:anyValue?<p className="catalogue-chart-status">{L('Aucune série visible','No visible series')}</p>
        :<p role="status" className="catalogue-chart-status">{entries.some(e=>canQueryCatalogueKpi(e.definition)&&e.query?.isPending)?L('Chargement du KPI…','Loading KPI…'):errors.length?L('Mesures indisponibles','Measurements unavailable'):anyPoints?L('Mesures manquantes','Missing measurements'):L('Aucune donnée sur la période sélectionnée.','No data for the selected period.')}</p>}
      {p.zoomed&&<Button variant="ghost" size="sm" onClick={p.onReset}>{L('Réinitialiser le zoom','Reset zoom')}</Button>}
      <ChartLegend items={seriesData.map(series=>({id:series.id,name:name(series.id),color:series.color,visible:!hidden.includes(series.id)}))} onToggle={id=>{
        p.onKpi(id.split('\0')[0]!);
        setHidden(ids=>ids.includes(id)?ids.filter(item=>item!==id):[...ids,id]);
      }}/>
    </div>
    {settings&&<>
      <LibraryResizeHandle label={L('Largeur des réglages','Settings width')} value={settingsWidth} min={280} max={490} direction={-1} onChange={setSettingsWidth} className="kpi-resize"/>
      <aside className="dashboard-settings catalogue-chart-settings" style={{width:settingsWidth}} aria-label={L('Réglages du graphique','Graph settings')}>
        <header className="dashboard-settings-heading"><h3 title={title}>{title}</h3><Button variant="ghost" size="icon" aria-label={L('Fermer les réglages','Close settings')} onClick={closeSettings}><X/></Button></header>
        <div className="visual-settings-tabs">{([['data',L('Données','Data')],['display',L('Affichage','Display')],['axes',L('Axes','Axes')],['series',L('Séries','Series')]] as const).map(([id,label])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>
        <div className="visual-settings-scroll">
          {tab==='data'&&<>
            <TimeRangeSelector value={catalogueRange(settings,global)} now={clock} english={english} aggregation={effectiveAggregation(aggregation,settings.aggregation)}
              onChange={(time,interval)=>setSettings({...settings,time,aggregation:interval})} {...(retained?{retention}:{})}/>
            <TimeNavigation range={catalogueRange(settings,global)} now={clock} english={english}
              onChange={time=>setSettings({...settings,time})} onReset={()=>setSettings({...settings,time:DEFAULT_TIME_RANGE})}/>
            <label>{L('Actualisation','Refresh')}<select value={settings.refreshSeconds??0} onChange={event=>setSettings({...settings,refreshSeconds:Number(event.target.value)})}>
              <option value="0">{L('Manuelle','Manual')}</option><option value="30">30 s</option><option value="60">60 s</option><option value="300">5 min</option>
            </select></label>
            <Button type="button" variant="outline" size="sm" onClick={tick}><RefreshCw/>{L('Actualiser','Refresh')}</Button>
          </>}
          {tab==='display'&&([['xGrid',L('Grille X','X grid')],['grid',L('Grille Y','Y grid')],['tooltip',L('Infobulle','Tooltip')],['crosshair',L('Réticule','Crosshair')]] as const).map(([key,label])=>
            <label key={key} className="visual-check"><input type="checkbox" checked={settings[key]!==false} onChange={event=>setSettings({...settings,[key]:event.target.checked})}/>{label}</label>)}
          {(tab==='series'||tab==='axes')&&settings.series.map(series=><fieldset key={series.id}><legend>{name(series.id)}</legend>
            {tab==='series'?<>
              <label>{L('Style','Style')}<select aria-label={L('Style','Style')+' '+name(series.id)} value={series.style} onChange={event=>setSettings({...settings,series:settings.series.map(s=>s.id===series.id?{...s,style:event.target.value==='bar'?'bar':event.target.value==='points'?'points':'line'}:s)})}><option value="line">{L('Ligne','Line')}</option><option value="bar">{L('Barres','Bars')}</option><option value="points">{L('Points','Points')}</option></select></label>
              <Button variant="ghost" size="sm" onClick={()=>setSettings({...settings,series:settings.series.filter(s=>s.id!==series.id)})}><Trash2/>{L('Retirer','Remove')}</Button>
            </>:<label>{L('Axe','Axis')}<select aria-label={L('Axe','Axis')+' '+name(series.id)} value={series.axis} onChange={event=>setSettings(setSeriesAxis(settings,series.id,event.target.value==='right'?'right':'left',definitions))}>{(['left','right'] as const).map(axis=><option key={axis} value={axis} disabled={settings.series.some(s=>s.id!==series.id&&s.axis===axis&&definitions.find(d=>d.id===s.id)?.unit!==definitions.find(d=>d.id===series.id)?.unit)}>{axis==='left'?L('Axe gauche','Left axis'):L('Axe droit','Right axis')}</option>)}</select></label>}
          </fieldset>)}
        </div>
        <footer className="dashboard-settings-footer"><Button variant="outline" size="sm" onClick={closeSettings}>{L('Annuler','Cancel')}</Button><Button size="sm" className="dashboard-primary" onClick={()=>{p.onChange(settings);closeSettings();}}>{L('Appliquer','Apply')}</Button></footer>
      </aside>
    </>}
    </div>
  </article>;
}

function ProbeValue({id,unit,english}:{id:string;unit:string;english:boolean}) {
  const metrics=useResource<Metrics>('/metrics',{},id!=='kpi.probe.disk',false);
  const storage=useResource<Safety>('/storage/safety',{},id==='kpi.probe.disk',false);
  const query=id==='kpi.probe.disk'?storage:metrics;
  const value=healthKpi(id,metrics.data?.data,storage.data?.data);
  return <p role="status" className="catalogue-chart-status">{value!=null?<strong className="text-2xl kpi-technical">{Number(value).toFixed(unit==='%'?1:0)} {unit==='count'?'':unit}</strong>:query.isPending?(english?'Loading…':'Chargement…'):query.isError?(english?'Monitoring service unavailable':'Service de supervision indisponible'):'—'}</p>;
}
