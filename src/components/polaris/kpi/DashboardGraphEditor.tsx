import { GridColumns } from './GridColumns';
import { LibraryResizeHandle } from '../LibraryControls';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChartLine, X } from 'lucide-react';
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

export function GraphContextPanel({width,resize,t,title,label,onClose,children,footer,icon,min=320}:PanelProps & {
  title:string;label:string;children:ReactNode;footer?:ReactNode;icon?:ReactNode;min?:number;
}) {
  const panel=useRef<HTMLElement>(null);
  useEffect(()=>{panel.current?.focus({preventScroll:true});},[]);
  return <>
    <LibraryResizeHandle label={t('Largeur des réglages')} value={width} min={min} max={520} onChange={resize}
      direction={-1} step={16} className="kpi-resize dashboard-settings-divider"/>
    <aside ref={panel} tabIndex={-1} aria-label={label} className="dashboard-settings"
      style={{width}} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();onClose();}}}>
      <header className="dashboard-settings-heading">
        {icon&&<span className="dashboard-settings-icon">{icon}</span>}
        <h3 title={title}>{title}</h3>
        <Button type="button" size="icon" variant="ghost" onClick={onClose} aria-label={t('Fermer')}><X/></Button>
      </header>
      {children}
      {footer&&<footer className="dashboard-settings-footer">{footer}</footer>}
    </aside>
  </>;
}

function SettingsPanel({onApply,onReset,error,children,localWorkspace=false,live=false,initial=false,invalid=false,icon,...panel}:PanelProps & {
  initial?:boolean;invalid?:boolean;title:string;onApply:()=>void;onReset?:()=>void;error:string;children:ReactNode;localWorkspace?:boolean;live?:boolean;icon?:ReactNode;
}) {
  const {t,onClose}=panel;
  return <GraphContextPanel {...panel} icon={icon} label={t(localWorkspace?'Réglages du graphique':'Réglages du tableau de bord')} footer={<>
    {error&&<p role="alert" className="mr-auto text-xs text-danger">{t(error)}</p>}
    {onReset&&!live&&!initial&&<Button type="button" size="sm" variant="ghost" onClick={onReset}>{t('Réinitialiser')}</Button>}
    {/* Live editing: the dashboard already shows every change, so Cancel restores instead of closing. */}
    <Button type="button" size="sm" variant="outline" onClick={live&&onReset?onReset:onClose}>{t('Annuler')}</Button>
    {/* First validation of a Display KPI graph: nothing is requested before this OK. */}
    <Button type="button" size="sm" className="dashboard-primary" disabled={initial&&invalid} onClick={onApply}>{initial?'OK':t('Appliquer')}</Button>
  </>}>{children}</GraphContextPanel>;
}

export default function DashboardGraphEditor({ definitions, userKpis, graph, title, now, english, onGraph, onTitle, onApply, localWorkspace=false, live=false, initial=false, ...panel }:PanelProps & {
  initial?:boolean;
  definitions:readonly CatalogueKpi[];
  userKpis:readonly UserKpi[];
  graph:Graph;
  title:string;
  now:number;
  english:boolean;
  localWorkspace?:boolean;
  live?:boolean;
  onGraph:(graph:Graph,title?:string)=>void;
  onTitle:(title:string)=>void;
  onApply:(graph:Graph,title:string)=>void;
}) {
  const applied=useRef({graph,title});
  const [timeValid,setTimeValid]=useState(true);
  const [error,setError]=useState('');
  if(graph.time.mode==='global'||graph.aggregation==='global')return null;
  const invalid=!timeValid||!graph.series.length||!!validateGraphDraft(graph,now,definitions);

  return <SettingsPanel {...panel} localWorkspace={localWorkspace} live={live} initial={initial} invalid={invalid} icon={<ChartLine size={15} aria-hidden="true"/>} title={title||panel.t('Graphique')} error={error} onReset={()=>{onGraph(applied.current.graph,applied.current.title);setTimeValid(true);setError('');}} onApply={()=>{
    const message=timeValid?validateGraphDraft(graph,now,definitions):'La période du graphique est invalide.';
    if(message){
      setError(english&&message==='Les bornes d’un graphique groupé doivent tomber sur une minute entière.'
        ?'Grouped charts require start and end times on whole minutes.':message);
      return;
    }
    applied.current={graph,title:title.trim()};
    onApply(graph,title.trim());
  }}>
    <GraphSettings definitions={definitions} userKpis={userKpis} graph={graph} title={title} range={graph.time}
      aggregation={graph.aggregation} dashboard={!localWorkspace} now={now} english={english} t={panel.t}
      onGraph={next=>{setError('');onGraph(next);}} onTitle={onTitle}
      onTimeValidity={valid=>{setTimeValid(valid);if(valid)setError('');}}/>
  </SettingsPanel>;
}

export function DashboardDetailsEditor({metadata,onApply,english=false,...panel}:PanelProps & {
  metadata:Metadata;english?:boolean;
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
      <div className="kpi-form-row"><span>{english?'Default layout':'Disposition par défaut'}</span><GridColumns
        value={draft.columns??2} english={english} onChange={columns=>setDraft({...draft,columns})}/></div>
      <div className="kpi-segment" role="group" aria-label={t('Visibilité')}>
        {(['private','shared'] as const).map(value=><Button type="button" size="sm" variant="ghost" key={value}
          aria-pressed={draft.visibility===value} onClick={()=>setDraft({...draft,visibility:value})}>{t(value==='private'?'Privé':'Partagé')}</Button>)}
      </div>
    </div>
  </SettingsPanel>;
}
