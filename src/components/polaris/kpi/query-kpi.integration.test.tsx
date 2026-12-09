import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import KpiDisplayView from './KpiDisplayView';
import SaveKpiDialog from './SaveKpiDialog';
import { kpiFromQuery } from './query-kpi';

const response = (data:unknown,meta={}) => new Response(JSON.stringify({data,meta}),{headers:{'Content-Type':'application/json'}});
const provider = (node:React.ReactNode) => <QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>;
const criterion = ['Paramètre','InitialUEMessage','=','N2','','RRCEstablishmentCause','NGAP','mo-Data'];
const auth = {authenticated:true,role:'operator',user:{user_id:'u1'}};
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

it('Save as KPI sends only the fields the Analyzer stores and refreshes the KPI list',async()=>{
  let listed=0;
  const fetcher=vi.fn(async (url:string,options?:RequestInit)=>{
    if(url.endsWith('/auth/me'))return response(auth);
    if(url.endsWith('/kpi/catalog'))return response({sections:[]});
    if(url.endsWith('/kpi/user')&&options?.method==='POST')return response({...JSON.parse(String(options.body)),id:'k1',revision:1,owner_role:'operator'});
    if(url.endsWith('/kpi/user')){listed+=1;return response([]);}
    throw new Error('unexpected route '+url);
  });
  vi.stubGlobal('fetch',fetcher);
  const onOpen=vi.fn();
  render(provider(<SaveKpiDialog source={kpiFromQuery({name:'Accès mo-Data',conds:[criterion]})} mode="save" onClose={vi.fn()} onOpen={onOpen} onDisplay={vi.fn()}/>));
  expect(screen.getByText('NR')).toBeInTheDocument();
  expect(screen.queryByText(/Catégorie/)).not.toBeInTheDocument();
  await waitFor(()=>expect(listed).toBe(1));
  fireEvent.change(screen.getByLabelText('Description'),{target:{value:'Accès data'}});
  fireEvent.click(screen.getByRole('button',{name:'Partagé'}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Enregistrer'})).toBeEnabled());
  fireEvent.click(screen.getByRole('button',{name:'Enregistrer'}));
  await screen.findByRole('status');
  const post=fetcher.mock.calls.find(([url,options])=>url.endsWith('/kpi/user')&&options?.method==='POST');
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({name:'Accès mo-Data',description:'Accès data',visibility:'shared',interface:'N2',message:'InitialUEMessage',
    attribute:'RRCEstablishmentCause',values:['mo-Data'],group_by:'none',count:'messages',divided_by:null});
  await waitFor(()=>expect(listed).toBe(2));
  fireEvent.click(screen.getByRole('button',{name:'Ouvrir dans le KPI Builder'}));
  expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({id:'k1'}));
});

it('Save as KPI refuses a request the lab cannot keep in full and writes nothing',async()=>{
  const fetcher=vi.fn(async (url:string,_options?:RequestInit)=>url.endsWith('/auth/me')?response(auth):response([]));
  vi.stubGlobal('fetch',fetcher);
  render(provider(<SaveKpiDialog source={kpiFromQuery({conds:[criterion,['Cause','radio lost','=','ngap']]})} mode="save" onClose={vi.fn()} onOpen={vi.fn()} onDisplay={vi.fn()}/>));
  expect(within(screen.getByRole('alert')).getByText('Critère Cause : radio lost')).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Enregistrer'})).not.toBeInTheDocument();
  expect(fetcher.mock.calls.some(([,options])=>options?.method==='POST')).toBe(false);
});

it('Display KPI asks the lab nothing before OK, then shows results and keeps the settings open',async()=>{
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  Element.prototype.scrollIntoView ??= vi.fn();
  const previews:{url:string;body:unknown}[]=[];
  let fail=false;
  const fetcher=vi.fn(async (url:string,options?:RequestInit)=>{
    if(url.includes('/kpi/dimensions/values'))return response([{value:'mo-Data',count:4},{value:'mo-Signalling',count:2}]);
    if(url.includes('/kpi/user/preview?')&&options?.method==='POST'){
      previews.push({url,body:JSON.parse(String(options.body))});
      if(fail)return new Response(JSON.stringify({error:{code:'KPI_FAILED',message:'boom'}}),{status:500,headers:{'Content-Type':'application/json'}});
      return response({points:[{t_ns:String(BigInt(Date.now())*1_000_000n),value:4}]});
    }
    throw new Error('unexpected route '+url);
  });
  vi.stubGlobal('fetch',fetcher);
  const close=vi.fn();
  render(provider(<KpiDisplayView definition={kpiFromQuery({name:'Accès mo-Data',conds:[criterion]}).draft!} role="operator" t={text=>text} english={false} close={close} onEdit={vi.fn()}/>));
  const panel=()=>within(screen.getByRole('complementary',{name:'Réglages du graphique'}));
  expect(screen.getByText('Configurez les paramètres du KPI.')).toBeInTheDocument();
  await panel().findByRole('combobox',{name:'Ajouter une valeur'}).catch(()=>undefined);
  expect(previews).toHaveLength(0);
  fireEvent.click(panel().getByRole('button',{name:'OK'}));
  await screen.findByRole('img',{name:'Graphique multi-KPI'});
  expect(previews).toHaveLength(1);
  expect(previews[0]?.body).toMatchObject({interface:'N2',message:'InitialUEMessage',attribute:'RRCEstablishmentCause',values:['mo-Data'],count:'messages'});
  expect(screen.getByRole('complementary',{name:'Réglages du graphique'})).toBeInTheDocument();
  // Un réglage de données attend « Appliquer » ; rien ne part avant.
  fireEvent.click(panel().getByRole('button',{name:'Sessions distinctes'}));
  expect(screen.getByText(/Réglages de données à appliquer/)).toBeInTheDocument();
  expect(previews).toHaveLength(1);
  fail=true;
  fireEvent.click(panel().getByRole('button',{name:'Appliquer'}));
  await waitFor(()=>expect(previews).toHaveLength(2));
  expect(previews[1]?.body).toMatchObject({count:'sessions'});
  expect(await screen.findByText('Échec de la requête KPI')).toBeInTheDocument();
  expect(screen.getByRole('complementary',{name:'Réglages du graphique'})).toBeInTheDocument();
  expect(close).not.toHaveBeenCalled();
});

it('Display KPI cancelled before the first OK closes the graph without any request',()=>{
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  const fetcher=vi.fn(async (_url:string)=>response([]));
  vi.stubGlobal('fetch',fetcher);
  const close=vi.fn();
  render(provider(<KpiDisplayView definition={kpiFromQuery({conds:[['Message','Attach request','=','S1-MME','','','NAS-EPS']]}).draft!} role="operator" t={text=>text} english={false} close={close} onEdit={vi.fn()}/>));
  fireEvent.click(within(screen.getByRole('complementary',{name:'Réglages du graphique'})).getByRole('button',{name:'Annuler'}));
  expect(close).toHaveBeenCalled();
  expect(fetcher.mock.calls.some(([url])=>String(url).includes('/kpi/user/preview'))).toBe(false);
});
