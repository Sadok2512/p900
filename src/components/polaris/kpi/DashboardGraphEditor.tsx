import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CatalogueKpi } from './catalogue-charts';
import type { Metadata } from './dashboard-api';
import { validateGraphDraft } from './dashboard-graphs';
import GraphSettings from './GraphSettings';
import type { UserKpi } from './user-kpi-api';
import type { Graph } from './visual-graph';

type PanelProps = {
  width:number;
  resize:(width:number)=>void;
  t:(value:string)=>string;
  onClose:()=>void;
};

function SettingsPanel({width,resize,t,title,onClose,onApply,error,children}:PanelProps & {
  title:string;
  onApply:()=>void;
  error:string;
  children:ReactNode;
}) {
  const panel=useRef<HTMLElement>(null);
  useEffect(()=>{panel.current?.focus({preventScroll:true});},[]);
  const setWidth=(candidate:number)=>resize(Math.max(320,Math.min(520,candidate)));
  return <>
    <div className="kpi-resize dashboard-settings-divider" role="separator" aria-label={t('Largeur des réglages')} tabIndex={0}
      aria-orientation="vertical" aria-valuemin={320} aria-valuemax={520} aria-valuenow={width}
      onKeyDown={event=>{
        if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
        event.preventDefault();
        setWidth(width+(event.key==='ArrowLeft'?16:-16));
      }}
      onPointerDown={event=>{
        if(event.button!==0)return;
        const handle=event.currentTarget,start=event.clientX;
        handle.setPointerCapture(event.pointerId);
        const move=(pointer:PointerEvent)=>setWidth(width+start-pointer.clientX);
        handle.addEventListener('pointermove',move);
        handle.addEventListener('lostpointercapture',()=>handle.removeEventListener('pointermove',move),{once:true});
      }}/>
    <aside ref={panel} tabIndex={-1} aria-label={t('Réglages du tableau de bord')} className="dashboard-settings"
      style={{width}} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();onClose();}}}>
      <header className="dashboard-settings-heading">
        <h3 title={title}>{title}</h3>
        <Button type="button" size="icon" variant="ghost" onClick={onClose} aria-label={t('Fermer')}><X/></Button>
      </header>
      {children}
      <footer className="dashboard-settings-footer">
        {error&&<p role="alert" className="mr-auto text-xs text-danger">{t(error)}</p>}
        <Button type="button" size="sm" variant="outline" onClick={onClose}>{t('Annuler')}</Button>
        <Button type="button" size="sm" className="dashboard-primary" onClick={onApply}>{t('Appliquer')}</Button>
      </footer>
    </aside>
  </>;
}

export default function DashboardGraphEditor({ definitions, userKpis, graph, title, now, english, onGraph, onTitle, onApply, ...panel }:PanelProps & {
  definitions:readonly CatalogueKpi[];
  userKpis:readonly UserKpi[];
  graph:Graph;
  title:string;
  now:number;
  english:boolean;
  onGraph:(graph:Graph)=>void;
  onTitle:(title:string)=>void;
  onApply:(graph:Graph,title:string)=>void;
}) {
  const [timeValid,setTimeValid]=useState(true);
  const [error,setError]=useState('');
  if(graph.time.mode==='global'||graph.aggregation==='global')return null;

  return <SettingsPanel {...panel} title={title||panel.t('Graphique')} error={error} onApply={()=>{
    const message=timeValid?validateGraphDraft(graph,now,definitions):'La période du graphique est invalide.';
    if(message){setError(message);return;}
    onApply(graph,title.trim());
  }}>
    <GraphSettings definitions={definitions} userKpis={userKpis} graph={graph} title={title} range={graph.time}
      aggregation={graph.aggregation} now={now} english={english} t={panel.t}
      onGraph={next=>{setError('');onGraph(next);}} onTitle={onTitle}
      onTimeValidity={valid=>{setTimeValid(valid);if(valid)setError('');}}/>
  </SettingsPanel>;
}

export function DashboardDetailsEditor({metadata,onApply,...panel}:PanelProps & {
  metadata:Metadata;
  onApply:(metadata:Metadata)=>void;
}) {
  const [draft,setDraft]=useState(metadata);
  const [error,setError]=useState('');
  const {t}=panel;
  return <SettingsPanel {...panel} title={t('Tableau de bord')} error={error} onApply={()=>{
    const name=draft.name.trim();
    if(!name){setError('Le nom est obligatoire.');return;}
    onApply({...draft,name});
  }}>
    <div className="visual-settings-scroll dashboard-details-fields">
      <label>{t('Nom')}<input maxLength={80} value={draft.name} onChange={event=>{setError('');setDraft({...draft,name:event.target.value});}}/></label>
      <label>{t('Description')}<textarea maxLength={300} rows={3} value={draft.description} onChange={event=>setDraft({...draft,description:event.target.value})}/></label>
      <div className="kpi-segment" role="group" aria-label={t('Visibilité')}>
        {(['private','shared'] as const).map(value=><Button type="button" size="sm" variant="ghost" key={value}
          aria-pressed={draft.visibility===value} onClick={()=>setDraft({...draft,visibility:value})}>{t(value==='private'?'Privé':'Partagé')}</Button>)}
      </div>
    </div>
  </SettingsPanel>;
}
