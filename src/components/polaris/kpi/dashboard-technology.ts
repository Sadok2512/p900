import { LIBRARY_RATS } from '../LibraryDataTable';
import type { CatalogueKpi } from './catalogue-charts';
import type { Widget } from './dashboard-api';

export function dashboardTechnology(widgets:readonly Widget[],definitions:ReadonlyMap<string,CatalogueKpi>) {
  const ids=new Set(widgets.flatMap(widget=>widget.graph
    ? widget.graph.series.map(series=>series.kpi)
    : widget.kpi?[widget.kpi]:[]));
  const groups=[...ids].map(id=>definitions.get(id)?.group);
  return {
    rats:LIBRARY_RATS.filter(rat=>groups.includes(rat)),
    all:groups.includes('Global')||[...ids].some(id=>id.startsWith('kpi.')&&definitions.get(id)?.group==='Réseau'),
  };
}
