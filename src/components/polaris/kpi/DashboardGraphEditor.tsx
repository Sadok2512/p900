import { GridColumns } from './GridColumns';
import { LibraryResizeHandle } from '../LibraryControls';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ChartLine, PanelsTopLeft, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CatalogueKpi } from './catalogue-charts';
import type { Metadata } from './dashboard-api';
import { validateGraphDraft } from './dashboard-graphs';
import { DASHBOARD_TECHNOLOGIES, dashboardTechnology } from './dashboard-technology';
import GraphSettings from './GraphSettings';
import type { UserKpi } from './user-kpi-api';
import type { Graph } from './visual-graph';

type PanelProps = {
  width:number;
  resize:(width:number)=>void;
  t:(value:string)=>string;
  onClose:()=>void;
  /** Widget settings only: returns to the dashboard properties without leaving Edit mode. */
  onBack?:(()=>void)|undefined;
};

export function GraphContextPanel({width,resize,t,title,label,onClose,onBack,children,footer,icon,min=320}:PanelProps & {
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
        {onBack&&<Button type="button" size="icon" variant="ghost" onClick={onBack} aria-label={t('Retour au tableau de bord')} title={t('Retour au tableau de bord')}><ArrowLeft/></Button>}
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

type Properties=Pick<Metadata,'name'|'description'|'visibility'|'columns'|'technology'>;
const properties=({name,description,visibility,columns,technology}:Metadata):Properties=>
  ({name,description,visibility,...(columns?{columns}:{}),...(technology?{technology}:{})});

/**
 * Dashboard properties, edited live: every change goes straight to the dashboard draft.
 * Apply confirms (new restore point), Cancel returns to the last confirmed properties; neither saves nor closes.
 */
export function DashboardDetailsEditor({metadata,onChange,english=false,...panel}:PanelProps & {
  metadata:Metadata;english?:boolean;
  onChange:(metadata:Properties)=>void;
}) {
  const {t}=panel;
  const current=properties(metadata);
  const [applied,setApplied]=useState(current);
  const technology=dashboardTechnology(current.technology);
  const missing=!current.name.trim();
  const l=(fr:string,en:string)=>english?en:fr;
  const set=(fields:Partial<Properties>)=>onChange({...current,...fields});
  return <GraphContextPanel {...panel} title={t('Tableau de bord')} label={t('Réglages du tableau de bord')}
    icon={<PanelsTopLeft size={15} aria-hidden="true"/>} footer={<>
      {missing&&<p role="alert" className="mr-auto text-xs text-danger">{t('Le nom est obligatoire.')}</p>}
      <Button type="button" size="sm" variant="outline" onClick={()=>onChange(applied)}>{t('Annuler')}</Button>
      <Button type="button" size="sm" className="dashboard-primary" disabled={missing} onClick={()=>setApplied(current)}>{t('Appliquer')}</Button>
    </>}>
    <div className="visual-settings-scroll dashboard-details">
      <section aria-label={l('Informations générales','General information')}>
        <h4>{l('Informations générales','General information')}</h4>
        <label className="kpi-form-row"><span>{t('Nom')}</span><input className="kpi-field" maxLength={80} value={current.name} onChange={event=>set({name:event.target.value})}/></label>
        <label className="kpi-form-row dashboard-details-top"><span>{t('Description')}</span><textarea className="kpi-field" maxLength={300} rows={2} value={current.description} onChange={event=>set({description:event.target.value})}/></label>
        <div className="kpi-form-row"><span>{t('Technologie')}</span><div className="kpi-segment dashboard-segment" role="group" aria-label={t('Technologie')}>
          {DASHBOARD_TECHNOLOGIES.map(value=><Button type="button" size="sm" variant="ghost" key={value}
            aria-pressed={technology===value} onClick={()=>set({technology:value})}>{value}</Button>)}
        </div></div>
      </section>
      <section aria-label={t('Visibilité')}>
        <h4>{t('Visibilité')}</h4>
        <div className="kpi-segment dashboard-segment" role="group" aria-label={t('Visibilité')}>
          {(['private','shared'] as const).map(value=><Button type="button" size="sm" variant="ghost" key={value}
            aria-pressed={current.visibility===value} onClick={()=>set({visibility:value})}>{t(value==='private'?'Privé':'Partagé')}</Button>)}
        </div>
      </section>
      <section aria-label={l('Disposition','Layout')}>
        <h4>{l('Disposition','Layout')}</h4>
        <GridColumns value={current.columns??2} english={english} onChange={columns=>set({columns})}/>
      </section>
    </div>
  </GraphContextPanel>;
}
