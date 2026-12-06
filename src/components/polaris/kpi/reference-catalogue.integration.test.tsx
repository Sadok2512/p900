import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import VisualGraphView from './VisualGraphView';
import { createGraph, graphSeries } from './visual-graph';
import {REFERENCE_KPIS} from './reference-catalogue';
import {DEFAULT_TIME_RANGE} from './time-range';

afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('does not request reference measurements when selecting, refreshing or changing time',async()=>{
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  const definition=REFERENCE_KPIS.find(k=>k.code==='NR_REG_INITIAL_SR');
  if(!definition)throw new Error('Missing requested catalogue definition');
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const props={graph:createGraph([graphSeries(definition.id,0)]),range:DEFAULT_TIME_RANGE,aggregation:'15m' as const,
    now:Date.parse('2026-12-05T00:21:00Z'),refresh:0,definitions:[definition],english:false,t:(text:string)=>text};
  const view=render(<QueryClientProvider client={client}><VisualGraphView {...props}/></QueryClientProvider>);
  view.rerender(<QueryClientProvider client={client}><VisualGraphView {...props} refresh={1} range={{mode:'relative',minutes:43200,zone:'UTC'}}/></QueryClientProvider>);
  await new Promise(resolve=>setTimeout(resolve,20));
  expect(fetcher).not.toHaveBeenCalled();
  expect(client.getQueryCache().getAll().every(query=>query.state.data===undefined)).toBe(true);
});