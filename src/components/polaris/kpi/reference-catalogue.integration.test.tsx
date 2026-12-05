import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import CatalogueChartPanel from './CatalogueChartPanel';
import {REFERENCE_KPIS} from './reference-catalogue';
import {DEFAULT_TIME_RANGE} from './time-range';

afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('does not request reference measurements when selecting, refreshing or changing time',async()=>{
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  const definition=REFERENCE_KPIS.find(k=>k.code==='NR_REG_INITIAL_SR');
  if(!definition)throw new Error('Missing requested catalogue definition');
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const props={graph:{id:2,series:[{id:definition.id,axis:'left' as const,style:'line' as const}],time:{mode:'global' as const}},global:DEFAULT_TIME_RANGE,now:Date.parse('2026-12-05T00:21:00Z'),refresh:0,definitions:[definition],active:true,english:false,onSelect:vi.fn(),onKpi:vi.fn(),onChange:vi.fn(),onClose:vi.fn(),onTime:vi.fn(),onReset:vi.fn(),onDrop:vi.fn()};
  const view=render(<QueryClientProvider client={client}><CatalogueChartPanel {...props}/></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button',{name:'Tableau'}));
  view.rerender(<QueryClientProvider client={client}><CatalogueChartPanel {...props} refresh={1} global={{mode:'relative',minutes:43200,zone:'UTC'}}/></QueryClientProvider>);
  await new Promise(resolve=>setTimeout(resolve,20));
  expect(fetcher).not.toHaveBeenCalled();
  expect(client.getQueryCache().getAll().every(query=>query.state.data===undefined)).toBe(true);
});