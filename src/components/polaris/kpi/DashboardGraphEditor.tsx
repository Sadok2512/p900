import type { CatalogueKpi } from './catalogue-charts';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { validateGraphDraft } from './dashboard-graphs';
import GraphSettings from './GraphSettings';
import VisualGraphView from './VisualGraphView';
import type { Graph } from './visual-graph';

export default function DashboardGraphEditor({ definitions, graph, title, now, english, t, onClose, onApply }: {
  definitions?:readonly CatalogueKpi[];
  graph: Graph;
  title: string;
  now: number;
  english: boolean;
  t: (text: string) => string;
  onClose: () => void;
  onApply: (graph: Graph, title: string) => void;
}) {
  const [draft,setDraft]=useState(()=>structuredClone(graph));
  const [name,setName]=useState(title);
  const [timeValid,setTimeValid]=useState(true);
  const [error,setError]=useState('');
  if(draft.time.mode==='global'||draft.aggregation==='global')return null;

  return <Dialog open onOpenChange={open=>{if(!open)onClose();}}>
    <DialogContent className="visual-editor" aria-describedby={undefined}>
      <header className="visual-editor-heading"><span>{t('Modifier le graphique')}</span><DialogTitle>{name||t('Graphique')}</DialogTitle></header>
      <div className="visual-editor-body">
      <div className="visual-editor-preview">
        {draft.series.length?<VisualGraphView definitions={definitions} graph={draft} range={draft.time} aggregation={draft.aggregation} now={now} refresh={0} t={t} english={english}/>
          :<p className="m-auto text-xs text-muted-foreground">{t('Aucune série configurée')}</p>}
      </div>
      <section className="visual-editor-settings"><GraphSettings definitions={definitions} graph={draft} title={name} range={draft.time} aggregation={draft.aggregation} now={now} english={english}
        t={t} onGraph={setDraft} onTitle={setName} onTimeValidity={setTimeValid}/></section>
      </div>
      <footer className="visual-editor-footer">
        {error&&<p role="alert" className="mr-auto text-xs text-danger">{t(error)}</p>}
        <Button type="button" variant="outline" onClick={onClose}>{t('Annuler')}</Button>
        <Button type="button" className="dashboard-primary" onClick={()=>{
          const message=timeValid?validateGraphDraft(draft,now,definitions):'La période du graphique est invalide.';
          if(message){setError(message);return;}
          onApply(draft,name.trim());
        }}>{t('Appliquer')}</Button>
      </footer>
    </DialogContent>
  </Dialog>;
}
