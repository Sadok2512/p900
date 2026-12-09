import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChartLine, Save, Settings2, SquarePen, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from '@/lib/polaris-api/client';
import { InterfaceBadge } from '../ui/InterfaceBadge';
import type { CatalogueKpi } from './catalogue-charts';
import { withVisualChanges } from './catalogue-workspace';
import { GraphContextPanel } from './DashboardGraphEditor';
import { validateGraphDraft } from './dashboard-graphs';
import GraphSettings from './GraphSettings';
import { KpiCheck, SearchChoice } from './KpiControls';
import type { NetworkSeries } from './network-kpis';
import { chartRequestError } from './PolarisChart';
import { interfaceTechnology } from './query-kpi';
import { DEFAULT_AGGREGATION, fixedAggregationStep, type TemporalAggregation } from './temporal-aggregation';
import { DEFAULT_TIME_RANGE, timeBounds, timeRequest, type TimeRange } from './time-range';
import type { UserKpi, UserKpiDraft } from './user-kpi-api';
import { createGraph, graphSeries, type Graph } from './visual-graph';
import VisualGraphView from './VisualGraphView';

const PREVIEW = 'user:preview';
type Applied = { definition: UserKpiDraft; graph: Graph; now: number };
/** Ce qui change les mesures demandées au lab ; le reste (type, axes, couleurs) s'affiche tout de suite. */
const dataKey = (definition: UserKpiDraft, graph: Graph) => JSON.stringify([definition.count, definition.group_by, definition.values, graph.time, graph.aggregation]);

/**
 * « Afficher le KPI » : une vue graphique dédiée. Le graphique reste vide et rien n'est demandé au lab avant le premier OK ;
 * ensuite « Appliquer » relance le calcul, et le panneau de réglages reste ouvert.
 */
export default function KpiDisplayView({ definition: initial, record, role, t, english, close, onSave, onEdit }: {
  definition: UserKpiDraft; record?: UserKpi | undefined; role?: string | undefined; t: (value: string) => string; english: boolean;
  close: () => void; onSave?: ((draft: UserKpiDraft) => void) | undefined; onEdit: (draft: UserKpiDraft, record?: UserKpi) => void;
}) {
  const l = (fr: string, en: string) => english ? en : fr;
  const [definition, setDefinition] = useState(() => structuredClone(initial));
  const [graph, setGraph] = useState<Graph>(() => ({ ...createGraph([graphSeries(PREVIEW, 0)]), time: DEFAULT_TIME_RANGE, aggregation: DEFAULT_AGGREGATION }));
  const [title, setTitle] = useState(initial.name);
  const [applied, setApplied] = useState<Applied>();
  const [open, setOpen] = useState(true);
  const [width, setWidth] = useState(380);
  const [timeValid, setTimeValid] = useState(true);
  const [error, setError] = useState('');
  const [openedAt] = useState(() => Date.now());
  const unit = definition.divided_by ? '%' : definition.count === 'sessions' ? 'sessions' : 'messages';
  const definitions = useMemo<CatalogueKpi[]>(() => [{ id: PREVIEW, name: title || initial.name, group: '', unit }], [title, initial.name, unit]);
  const range = (applied?.graph.time ?? graph.time) as TimeRange;
  const aggregation = (applied?.graph.aggregation ?? graph.aggregation) as TemporalAggregation;
  const preview = useQuery({
    queryKey: ['polaris', 'kpi-display', role, applied?.definition, applied?.graph.time, applied?.graph.aggregation, applied?.now],
    queryFn: ({ signal }) => {
      const snapshot = applied!;
      const time = snapshot.graph.time as TimeRange, interval = snapshot.graph.aggregation as TemporalAggregation;
      const step = fixedAggregationStep(interval);
      const bounds = timeBounds(time, snapshot.now);
      const params = step ? timeRequest(time, snapshot.now, step) : {
        from: String(BigInt(Math.trunc(bounds.from)) * 1_000_000n), to: String(BigInt(Math.trunc(bounds.to)) * 1_000_000n), granularity: interval,
      };
      return request<NetworkSeries>('/kpi/user/preview', { method: 'POST', body: snapshot.definition, params, signal });
    },
    enabled: !!applied, retry: false, refetchOnWindowFocus: false, staleTime: Infinity,
  });
  const values = useQuery({
    queryKey: ['polaris', 'user-kpi-values', role, { interface: definition.interface, message: definition.message, attribute: definition.attribute }],
    queryFn: ({ signal }) => request<{ value: string; count: number; label?: string | null }[]>('/kpi/dimensions/values', { params: { interface: definition.interface, message: definition.message, attribute: definition.attribute ?? '' }, signal }),
    enabled: open && !!definition.attribute, retry: false, staleTime: 60_000,
  });
  const pendingData = !!applied && dataKey(applied.definition, applied.graph) !== dataKey(definition, graph);
  const invalid = !timeValid || !graph.series.length || !!validateGraphDraft(graph, openedAt, definitions);
  const apply = () => {
    const message = timeValid ? validateGraphDraft(graph, Date.now(), definitions) : 'La période du graphique est invalide.';
    if (message) { setError(t(message)); return; }
    setError('');
    setApplied({ definition: structuredClone(definition), graph: structuredClone(graph), now: Date.now() });
  };
  const cancel = () => {
    // Avant le premier OK, annuler retire le graphique ; après, il revient à son dernier état appliqué.
    if (!applied) { close(); return; }
    setDefinition(structuredClone(applied.definition)); setGraph(structuredClone(applied.graph)); setTimeValid(true); setError('');
  };
  const shown = applied ? withVisualChanges(applied.graph, graph, definitions) : graph;
  const status = !applied ? { text: l('Configurez les paramètres du KPI.', 'Configure the KPI settings.') }
    : preview.isError ? chartRequestError(preview.error, english) : preview.isFetching ? { text: t('Calcul en cours…') } : undefined;
  const patch = (fields: Partial<UserKpiDraft>) => setDefinition(current => ({ ...current, ...fields }));
  const selected = definition.values ?? [];
  const technology = interfaceTechnology(definition.interface);
  return <section className="kpi-module kpi-display flex flex-1 min-h-0 bg-surface-2" aria-label={l('Graphique du KPI', 'KPI graph')}>
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex min-h-(--ui-header-height,40px) flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-1">
        <ChartLine size={15} aria-hidden="true" className="text-muted-foreground"/>
        <h2 className="min-w-0 truncate text-[13px] font-semibold">{title || initial.name}</h2>
        <InterfaceBadge name={definition.interface}/>
        {technology && <span className="text-[11px] text-muted-foreground">{technology}</span>}
        <span className="text-[11px] text-muted-foreground">{record ? l('KPI enregistré', 'Saved KPI') : l('Non enregistré', 'Not saved')}</span>
        {pendingData && <span role="status" className="text-[11.5px] text-warning">● {l('Réglages de données à appliquer', 'Data settings to apply')}</span>}
        <span className="ml-auto flex items-center gap-1">
          {!open && <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}><Settings2/>{l('Réglages', 'Settings')}</Button>}
          <Button type="button" size="sm" variant="outline" onClick={() => onEdit(definition, record)}><SquarePen/>{l('Ouvrir dans le KPI Builder', 'Open in KPI Builder')}</Button>
          {!record && onSave && <Button type="button" size="sm" variant="outline" onClick={() => onSave({ ...definition, name: title.trim() || definition.name })}><Save/>{l('Enregistrer comme KPI', 'Save as KPI')}</Button>}
          <Button type="button" size="icon" variant="ghost" aria-label={l('Fermer le graphique', 'Close graph')} onClick={close}><X/></Button>
        </span>
      </header>
      <div className="dashboard-widget flex min-h-0 flex-1 flex-col bg-card">
        <VisualGraphView graph={shown} range={range} aggregation={aggregation} now={applied?.now ?? openedAt} refresh={0} t={t} english={english}
          definitions={definitions} queryEnabled={false} previewData={applied ? preview.data?.data : undefined} previewStatus={status}/>
      </div>
    </div>
    {open && <GraphContextPanel width={width} resize={setWidth} t={t} onClose={() => setOpen(false)} title={title || t('Graphique')} label={t('Réglages du graphique')}
      icon={<ChartLine size={15} aria-hidden="true"/>} footer={<>
        {error && <p role="alert" className="mr-auto text-xs text-danger">{error}</p>}
        <Button type="button" size="sm" variant="outline" onClick={cancel}>{t('Annuler')}</Button>
        <Button type="button" size="sm" className="dashboard-primary" disabled={!applied && invalid} onClick={apply}>{applied ? t('Appliquer') : 'OK'}</Button>
      </>}>
      <section className="border-b border-border px-2 py-2 text-[12px]" aria-label={l('Filtres et dimensions', 'Filters and dimensions')}>
        <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{l('Filtres et dimensions', 'Filters and dimensions')}</h4>
        <p className="mb-1 break-words text-muted-foreground">{definition.message}{definition.attribute ? ' · ' + definition.attribute : ''}</p>
        <div className="kpi-form-row"><span>{l('Compter', 'Count')}</span><div className="kpi-segment" role="group" aria-label={l('Compter', 'Count')}>
          {(['messages', 'sessions'] as const).map(value => <Button type="button" size="sm" variant="ghost" key={value} aria-pressed={definition.count === value}
            onClick={() => patch({ count: value })}>{value === 'messages' ? 'Messages' : l('Sessions distinctes', 'Distinct sessions')}</Button>)}
        </div></div>
        {definition.attribute && <>
          <div className="kpi-form-row"><span>{l('Valeurs', 'Values')}</span>
            <SearchChoice label={l('Ajouter une valeur', 'Add a value')} placeholder={values.isFetching ? l('Chargement…', 'Loading…') : values.isError ? l('Valeurs indisponibles', 'Values unavailable') : l('Ajouter une valeur', 'Add a value')}
              value="" english={english} disabled={!values.data?.data?.length}
              options={(values.data?.data ?? []).filter(row => !selected.includes(row.value)).map(row => ({ value: row.value, label: `${row.label || row.value} (${row.count})` }))}
              onChange={value => { if (value) patch({ values: [...selected, value] }); }}/></div>
          <p className="flex flex-wrap gap-1">{selected.length ? selected.map(value => <span key={value} className="inline-flex items-center gap-1 rounded border border-border bg-surface-2 px-1.5 py-0.5">
            <span className="max-w-44 truncate" title={value}>{value}</span>
            <button type="button" aria-label={l('Retirer la valeur ', 'Remove value ') + value} className="text-muted-foreground hover:text-danger" onClick={() => { const next = selected.filter(item => item !== value); patch({ values: next.length ? next : null }); }}>×</button>
          </span>) : <span className="text-muted-foreground">{l('Toutes les valeurs', 'All values')}</span>}</p>
          <KpiCheck checked={definition.group_by === 'value'} onChange={checked => patch({ group_by: checked ? 'value' : 'none' })}>{l('Grouper par valeur', 'Group by value')}</KpiCheck>
        </>}
      </section>
      <GraphSettings definitions={definitions} graph={graph} title={title} range={graph.time as TimeRange} aggregation={graph.aggregation as TemporalAggregation}
        now={openedAt} english={english} t={t} onGraph={next => { setError(''); setGraph(next); }} onTitle={setTitle} onTimeValidity={valid => { setTimeValid(valid); if (valid) setError(''); }}/>
    </GraphContextPanel>}
  </section>;
}
