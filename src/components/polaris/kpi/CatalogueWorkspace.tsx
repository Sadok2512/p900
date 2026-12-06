import {useRef,useState} from 'react';
import {Plus} from 'lucide-react';
import {Button} from '@/components/ui/button';
import CatalogueChartPanel from './CatalogueChartPanel';
import {DEFAULT_TIME_RANGE,type TimeRange} from './time-range';
import {addCatalogueGraph,catalogueRange,type CatalogueGraph,type CatalogueKpi} from './catalogue-charts';
import { DEFAULT_AGGREGATION } from './temporal-aggregation';
import './catalogue-workspace.css';

type Props={graphs:CatalogueGraph[];active:number;definitions:readonly CatalogueKpi[];english:boolean;onGraphs:(graphs:CatalogueGraph[])=>void;onActive:(id:number)=>void;onKpi:(id:string)=>void;onDrop:(id:string,graphId:number)=>void;error:string;sheet:React.ReactNode;onSettings?:(open:boolean)=>void};
export default function CatalogueWorkspace(p:Props) {
  const global=DEFAULT_TIME_RANGE;
  const [now]=useState(Date.now),[split,setSplit]=useState(50);
  const [bases,setBases]=useState<Record<number,TimeRange>>({});
  const [settingsId,setSettingsId]=useState<number>();
  const nextId=useRef(2),panels=useRef<HTMLDivElement>(null);
  const L=(fr:string,en:string)=>p.english?en:fr;
  const change=(graph:CatalogueGraph)=>p.onGraphs(p.graphs.map(g=>g.id===graph.id?graph:g));
  const zoom=(graph:CatalogueGraph,range:TimeRange)=>{
    setBases(value=>value[graph.id]?value:{...value,[graph.id]:catalogueRange(graph,global)});
    change({...graph,time:range});
  };
  const reset=(graph:CatalogueGraph)=>{
    change({...graph,time:bases[graph.id]??DEFAULT_TIME_RANGE});
    setBases(value=>{const copy={...value};delete copy[graph.id];return copy;});
  };
  const add=()=>{const id=nextId.current++;const graphs=addCatalogueGraph(p.graphs,id);p.onGraphs(graphs);p.onActive(id);};
  return <div className="catalogue-visual">
    <div className="catalogue-toolbar">
      {p.sheet}<span className="catalogue-count">{p.graphs.length}/2</span><Button variant="ghost" className="kpi-control" disabled={p.graphs.length>=2} onClick={add}><Plus/>{L('Ajouter un graphique','Add Graph')}</Button>
    </div>
    {p.error&&<p role="alert" className="px-3 py-2 text-xs text-warning">{p.error}</p>}
    <div className="catalogue-panels" ref={panels}>{p.graphs.map((graph,index)=><div key={graph.id} className="contents"><div className="min-h-0 flex flex-col" style={{flex:p.graphs.length===1?1:index===0?split:100-split}}><CatalogueChartPanel graph={graph} global={global} aggregation={DEFAULT_AGGREGATION} now={now} refresh={0} definitions={p.definitions} active={p.active===graph.id} english={p.english} onSelect={()=>p.onActive(graph.id)} zoomed={!!bases[graph.id]} settingsActive={settingsId===graph.id} onSettings={open=>{setSettingsId(open?graph.id:undefined);p.onSettings?.(open);}} onKpi={p.onKpi} onChange={change} onClose={()=>{const remaining=p.graphs.filter(g=>g.id!==graph.id);p.onGraphs(remaining);if(p.active===graph.id)p.onActive(remaining[0]?.id??0);}} onTime={range=>zoom(graph,range)} onReset={()=>reset(graph)} onDrop={id=>p.onDrop(id,graph.id)}/></div>
      {index===0&&p.graphs.length===2&&<div role="separator" aria-label={L('Hauteur des graphiques','Chart heights')} aria-orientation="horizontal" aria-valuemin={25} aria-valuemax={75} aria-valuenow={Math.round(split)} tabIndex={0} className="catalogue-splitter" onKeyDown={event=>{if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();setSplit(value=>Math.max(25,Math.min(75,value+(event.key==='ArrowUp'?-5:5))));}}} onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);}} onPointerMove={event=>{if(!event.currentTarget.hasPointerCapture(event.pointerId)||!panels.current)return;const box=panels.current.getBoundingClientRect();setSplit(Math.max(25,Math.min(75,(event.clientY-box.top)/box.height*100)));}}/>}
    </div>)}</div>
  </div>;
}