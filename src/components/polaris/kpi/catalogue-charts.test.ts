import {describe,it,expect} from 'vitest';
import {addCatalogueGraph,addCatalogueSeries,catalogueRange,initialGraph,measuredValue,setSeriesAxis} from './catalogue-charts';
import {NETWORK_KPIS} from './network-kpis';
describe('catalogue chart rules',()=>{
  it('starts with one chart and limits only the catalogue to two',()=>{const first=[initialGraph()];expect(first).toHaveLength(1);const two=addCatalogueGraph(first,2);expect(two).toHaveLength(2);expect(two[1]?.series).toEqual([]);expect(addCatalogueGraph(two,3)).toHaveLength(2);});
  it('adds compatible series without replacing existing series',()=>{const kpi=NETWORK_KPIS[1];const out=addCatalogueSeries(initialGraph(),kpi,NETWORK_KPIS);expect(out.graph.series.map(s=>s.id)).toEqual(['kpi.sessions.total','kpi.sessions.failed']);expect(addCatalogueSeries(out.graph,kpi,NETWORK_KPIS).graph.series).toHaveLength(2);});
  it('separates percent from sessions on the right axis',()=>{const out=addCatalogueSeries(initialGraph(),NETWORK_KPIS[2],NETWORK_KPIS);expect(out.graph.series[1]?.axis).toBe('right');expect(setSeriesAxis(out.graph,NETWORK_KPIS[2].id,'left',NETWORK_KPIS)).toEqual(out.graph);});
  it('rejects incompatible distributions without removing existing series',()=>{const graph=initialGraph();expect(addCatalogueSeries(graph,NETWORK_KPIS[5],NETWORK_KPIS)).toEqual({graph,error:'incompatible'});});
  it('inherits global time without overwriting custom time',()=>{const global={mode:'relative',minutes:30,zone:'UTC'} as const;const custom={mode:'relative',minutes:5,zone:'UTC'} as const;expect(catalogueRange(initialGraph(),global)).toEqual(global);expect(catalogueRange({...initialGraph(),time:custom},global)).toEqual(custom);});
  it('keeps missing measurements distinct from actual zero',()=>{expect(measuredValue(null,'sessions')).toBeNull();expect(measuredValue(undefined,'sessions')).toBeNull();expect(measuredValue(0,'sessions')).toBe(0);expect(measuredValue(.5,'%')).toBe(50);});
});