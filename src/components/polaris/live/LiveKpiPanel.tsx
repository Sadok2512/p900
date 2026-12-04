import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ChartNoAxesCombined, Copy, GripVertical, Maximize2, Minimize2, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { TreeBranch } from '../kpi/WorkspaceTree';
import { LIVE_KPIS } from './live-kpi-catalogue';
import type { LiveThroughputPoint } from './live-throughput';
type Widget={id:string;series:string[];type:'line'|'bar'|'area'|'points'|'value'|'table';height?:number};
const defaults:Widget[]=[{id:'throughput',series:['dl','ul'],type:'line'}];
const key='polaris-live-kpi-display';
export default function LiveKpiPanel({data,tracking,running,t}:{data:LiveThroughputPoint[];tracking:boolean;running:boolean;t:(text:string)=>string}) {
  const [widgets,setWidgets]=useState<Widget[]>(defaults);
  const [selector,setSelector]=useState(false);
  const [search,setSearch]=useState('');
  const [minutes,setMinutes]=useState(5);
  const [expanded,setExpanded]=useState<string>();
  const [selected,setSelected]=useState('throughput');
  const [ready,setReady]=useState(false);
  useEffect(()=>{try{const saved:unknown=JSON.parse(localStorage.getItem(key)??'null');if(Array.isArray(saved)&&saved.length&&saved.length<=12){const clean=saved.filter((w):w is Widget=>!!w&&typeof w==='object'&&typeof w.id==='string'&&Array.isArray(w.series)&&w.series.length>0&&w.series.every((id:unknown)=>LIVE_KPIS.some(k=>k.id===id))&&['line','bar','area','points','value','table'].includes(w.type));if(clean.length){setWidgets(clean);setSelected(clean[0]?.id??'throughput');}}}catch{}setReady(true);},[]);
  useEffect(()=>{if(ready)try{localStorage.setItem(key,JSON.stringify(widgets));}catch{}},[widgets,ready]);
  const latest=data.at(-1)?.ts??0;
  const points=data.filter(p=>p.ts>=latest-minutes*60000).map(p=>({...p,total:p.dl!=null&&p.ul!=null?p.dl+p.ul:null}));
  const add=(id:string)=>setWidgets(old=>{const target=old.find(w=>w.id===selected);return target?old.map(w=>w===target?{...w,series:[...new Set([...w.series,id])]}:w):[...old,{id:crypto.randomUUID(),series:[id],type:'line'}];});
  const change=(id:string,patch:Partial<Widget>)=>setWidgets(old=>old.map(w=>w.id===id?{...w,...patch}:w));
  const move=(index:number,delta:number)=>setWidgets(old=>{const next=[...old];const item=next[index],other=next[index+delta];if(item&&other){next[index]=other;next[index+delta]=item;}return next;});
  const clock=(value:number)=>new Date(value).toLocaleTimeString('fr-FR',{timeZone:'UTC',hour:'2-digit',minute:'2-digit'});
  return <div className="live-kpi-panel">
    <div className="live-kpi-toolbar"><Button variant="outline" size="sm" aria-expanded={selector} onClick={()=>setSelector(!selector)}><Plus/>{t('Sélectionner KPI')}</Button>
      <select aria-label={t('Période KPI')} value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>{[1,5,15,30].map(n=><option key={n} value={n}>{n} min</option>)}</select>
      <span className="live-kpi-status">{t(!tracking?'Aucun UE suivi':!running?'En pause':data.length?'En direct':'En attente de mesures')}</span>
      <Button variant="ghost" size="icon" title={t('Réinitialiser')} aria-label={t('Réinitialiser KPI')} onClick={()=>{setWidgets(defaults);setSelected('throughput');setExpanded(undefined);}}><RotateCcw/></Button>
    </div>
    {selector&&<div className="live-kpi-selector"><label className="live-search"><Search/><input aria-label={t('Rechercher un KPI Live')} placeholder={t('Rechercher un KPI…')} value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <TreeBranch label="User Plane" count={LIVE_KPIS.length} initialOpen forceOpen={!!search}><TreeBranch label="Throughput" count={LIVE_KPIS.length} initialOpen forceOpen={!!search}>
        {LIVE_KPIS.filter(k=>k.name.toLowerCase().includes(search.toLowerCase())).map(k=><Button variant="ghost" className="live-kpi-leaf" key={k.id} title={k.name} draggable onDragStart={e=>e.dataTransfer.setData('application/polaris-live-kpi',k.id)} onClick={()=>add(k.id)}><ChartNoAxesCombined/><span>{k.name}</span><small>{k.unit}</small><Plus/></Button>)}
      </TreeBranch></TreeBranch></div>}
    <div className="live-kpi-widgets" data-expanded={!!expanded}>{widgets.filter(w=>!expanded||expanded===w.id).map((widget)=>{
      const index=widgets.findIndex(w=>w.id===widget.id);
      const defs=widget.series.flatMap(id=>{const k=LIVE_KPIS.find(k=>k.id===id);return k?[k]:[];});
      const chartParts=<><CartesianGrid stroke="var(--border)" vertical={false}/><XAxis dataKey="ts" tickFormatter={clock} stroke="var(--muted-foreground)" fontSize={11} minTickGap={50}/><YAxis stroke="var(--muted-foreground)" fontSize={11} width={42}/><Tooltip labelFormatter={value=>clock(Number(value))} contentStyle={{background:'var(--card)',borderColor:'var(--border)',color:'var(--foreground)',fontSize:12}}/><Legend verticalAlign="bottom" iconType="plainline"/></>;
      return <article key={widget.id} className="live-kpi-widget" style={widget.height?{height:widget.height}:undefined} data-selected={selected===widget.id} onFocus={()=>setSelected(widget.id)} onClick={()=>setSelected(widget.id)} onMouseUp={e=>{const height=Math.round(e.currentTarget.getBoundingClientRect().height);if(widget.height&&Math.abs(height-widget.height)>3||!widget.height&&height>350)change(widget.id,{height});}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const kpi=e.dataTransfer.getData('application/polaris-live-kpi');if(LIVE_KPIS.some(k=>k.id===kpi)){change(widget.id,{series:[...new Set([...widget.series,kpi])]});return;}const source=e.dataTransfer.getData('application/polaris-live-widget');setWidgets(old=>{const from=old.findIndex(w=>w.id===source),to=old.findIndex(w=>w.id===widget.id);const next=[...old];const item=next[from];if(item&&to>=0){next.splice(from,1);next.splice(to,0,item);}return next;});}}>
        <header><Button variant="ghost" size="icon" draggable title={t('Déplacer')} aria-label={t('Déplacer')+' '+widget.id} onDragStart={e=>e.dataTransfer.setData('application/polaris-live-widget',widget.id)}><GripVertical/></Button><h3>{defs.length>1?'Throughput UL / DL':defs[0]?.name}</h3><span>Mb/s</span><Button variant="ghost" size="icon" title={t('Agrandir')} aria-label={t('Agrandir')+' '+widget.id} onClick={()=>setExpanded(expanded?undefined:widget.id)}>{expanded?<Minimize2/>:<Maximize2/>}</Button></header>
        <div className="live-kpi-widget-tools"><select aria-label={t('Visualisation')+' '+widget.id} value={widget.type} onChange={e=>change(widget.id,{type:e.target.value as Widget['type']})}>{([['line','Lignes'],['area','Aire'],['bar','Barres'],['points','Points'],['value','Valeur'],['table','Tableau']] as const).map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}</select>
          <Button variant="ghost" size="icon" disabled={index===0} aria-label={t('Monter')+' '+widget.id} title={t('Monter')} onClick={()=>move(index,-1)}><ArrowUp/></Button><Button variant="ghost" size="icon" disabled={index===widgets.length-1} aria-label={t('Descendre')+' '+widget.id} title={t('Descendre')} onClick={()=>move(index,1)}><ArrowDown/></Button>
          <Button variant="ghost" size="icon" disabled={widgets.length>=12} aria-label={t('Dupliquer')+' '+widget.id} title={t('Dupliquer')} onClick={()=>setWidgets(old=>[...old,{...widget,id:crypto.randomUUID()}])}><Copy/></Button><Button variant="ghost" size="icon" aria-label={t('Retirer')+' '+widget.id} title={t('Retirer')} onClick={()=>{setWidgets(old=>old.filter(w=>w.id!==widget.id));setExpanded(undefined);}}><Trash2/></Button>
        </div>
        <div className="live-kpi-values">{defs.map(k=><span key={k.id}><small>{k.name}</small><strong>{points.at(-1)?.[k.id]!=null?points.at(-1)?.[k.id]?.toFixed(2):'—'}</strong><small>Mb/s</small><Button variant="ghost" size="icon" disabled={defs.length===1} title={t('Retirer')+' '+k.name} aria-label={t('Retirer')+' '+k.name} onClick={()=>change(widget.id,{series:widget.series.filter(id=>id!==k.id)})}><Trash2/></Button></span>)}</div>
        {widget.type==='value'?null:!points.length?<p className="live-no-data">{t(tracking?'En attente de mesures GTP-U…':'Aucune mesure — aucun UE suivi.')}</p>:widget.type==='table'?<div className="live-kpi-data-table"><table><thead><tr><th>UTC</th>{defs.map(k=><th key={k.id}>{k.name} · Mb/s</th>)}</tr></thead><tbody>{points.map((p,i)=><tr key={i}><td>{clock(p.ts)}</td>{defs.map(k=><td key={k.id}>{p[k.id]?.toFixed(2)??'—'}</td>)}</tr>)}</tbody></table></div>:<div className="live-kpi-chart"><ResponsiveContainer width="100%" height="100%">
          {widget.type==='bar'?<BarChart data={points}>{chartParts}{defs.map(k=><Bar key={k.id} dataKey={k.id} name={k.name} fill={k.color}/>)}</BarChart>:widget.type==='area'?<AreaChart data={points}>{chartParts}{defs.map(k=><Area key={k.id} type="linear" dataKey={k.id} name={k.name} stroke={k.color} fill={k.color} fillOpacity={.06} connectNulls={false}/>)}</AreaChart>:<LineChart data={points}>{chartParts}{defs.map(k=><Line key={k.id} type="linear" dataKey={k.id} name={k.name} stroke={k.color} strokeWidth={widget.type==='points'?0:1.6} dot={widget.type==='points'} connectNulls={false} isAnimationActive={false}/>)}</LineChart>}
        </ResponsiveContainer></div>}
      </article>;
    })}</div>
    {!widgets.length&&<Button variant="outline" size="sm" onClick={()=>{const id=crypto.randomUUID();setWidgets([{id,series:['dl','ul'],type:'line'}]);setSelected(id);}}><Plus/>{t('Ajouter un graphique')}</Button>}
  </div>;
}