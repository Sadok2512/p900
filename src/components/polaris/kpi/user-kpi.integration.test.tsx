import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserKpiEditor } from './UserKpiEditor';
import CatalogueChartPanel from './CatalogueChartPanel';
import { DEFAULT_TIME_RANGE } from './time-range';

const response = (data:unknown,meta={}) => new Response(JSON.stringify({data,meta}),{headers:{'Content-Type':'application/json'}});
const provider = (node:React.ReactNode) => <QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>;
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

it('tests an observed grouped KPI without writing, invalidates a changed draft and saves only the validated definition',async()=>{
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  Element.prototype.scrollIntoView ??= vi.fn();
  const add=vi.fn();
  const fetcher=vi.fn(async (url: string,options?: RequestInit) => {
    if(url.endsWith('/sessions/catalog'))return response({protocol_tree:[],network_elements:[]});
    if(url.endsWith('/kpi/dimensions'))return response({interfaces:[{name:'N2',messages:[{name:'UEContextReleaseRequest',attributes:[{name:'cause',count:3}]}]}]});
    if(url.includes('/kpi/dimensions/values'))return response([{value:'radio-connection-with-ue-lost',count:3}],{index_truncated:true});
    if(url.endsWith('/kpi/user')&&options?.method==='POST')return response({...JSON.parse(String(options.body)),id:'saved-kpi',revision:1,owner_role:'operator'});
    if(url.includes('/kpi/user/preview?')&&options?.method==='POST')return response({series:[{value:'radio-connection-with-ue-lost',points:[{t_ns:String(BigInt(Date.now())*1_000_000n),value:3}]}]});
    throw new Error('unexpected route '+url);
  });
  vi.stubGlobal('fetch',fetcher);
  render(provider(<UserKpiEditor users={[]} role="operator" t={text=>text} close={vi.fn()} add={add}/>));
  fireEvent.change(screen.getByLabelText('Nom du KPI'),{target:{value:'Release request par cause'}});
  await screen.findByRole('button',{name:'UEContextReleaseRequest'}).then(fireEvent.click);
  fireEvent.click(screen.getByRole('button',{name:/cause/}));
  expect(await screen.findByRole('checkbox',{name:'cause = radio-connection-with-ue-lost'})).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Tout cocher'})).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox',{name:'Utiliser cet attribut'}));
  fireEvent.click(screen.getByText('Groupement par attribut'));
  fireEvent.click(screen.getByRole('checkbox',{name:'Grouper par valeur'}));
  const saveButton=screen.getByRole('button',{name:'Enregistrer'});
  const previewButton=screen.getByRole('button',{name:'Tester le KPI'});
  expect(saveButton).toBeDisabled();
  expect(previewButton).toBeDisabled();
  expect(screen.queryByRole('complementary',{name:'Test du KPI'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Appliquer'}));
  fireEvent.click(previewButton);
  const scope=within(screen.getByRole('complementary',{name:'Test du KPI'}));
  expect(fetcher.mock.calls.some(([url])=>url.includes('/kpi/user/preview'))).toBe(false);
  fireEvent.click(scope.getByRole('button',{name:'Exécuter le test'}));
  await scope.findByRole('img',{name:'Graphique multi-KPI'});
  fireEvent.click(scope.getByRole('button',{name:'Tableau'}));
  expect(await scope.findByText('radio-connection-with-ue-lost')).toBeInTheDocument();
  expect(fetcher.mock.calls.some(([url])=>url.endsWith('/kpi/user'))).toBe(false);
  expect(saveButton).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Nom du KPI'),{target:{value:'Release request par cause vérifiée'}});
  expect(saveButton).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Appliquer'}));
  fireEvent.click(scope.getByRole('button',{name:'Exécuter le test'}));
  await scope.findByText('radio-connection-with-ue-lost');
  fireEvent.click(saveButton);
  const save=fetcher.mock.calls.find(([url,options])=>url.endsWith('/kpi/user')&&options?.method==='POST');
  expect(JSON.parse(String(save?.[1]?.body))).toEqual({name:'Release request par cause vérifiée',description:'',interface:'N2',message:'UEContextReleaseRequest',attribute:'cause',values:null,group_by:'value',count:'messages',divided_by:null,visibility:'private'});
  fireEvent.click(await screen.findByRole('button',{name:'Ajouter à un dashboard'}));
  expect(add).toHaveBeenCalledWith('user:saved-kpi');
});

it('lists a 2.58.2 unobserved decoder source and saves the raw normalized KPI value',async()=>{
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  const raw='NGAP cause_category=radio_network,cause_value=20';
  const fetcher=vi.fn(async (url:string,options?: RequestInit)=>{
    if(url.endsWith('/sessions/catalog'))return response({protocol_tree:[],network_elements:[]});
    if(url.endsWith('/kpi/dimensions'))return response({interfaces:[{name:'N2',messages:[
      {name:'UEContextReleaseRequest',observed:false,count:0,attributes:[{name:'cause',observed:false,count:0}]},
    ]}]});
    if(url.includes('/kpi/dimensions/values'))return response([
      {value:raw,label:'radioNetwork · user-inactivity (20)',observed:false,count:0},
      ...Array.from({length:50},(_,i)=>({value:`defined-${i}`,label:`3GPP case ${i}`,observed:false,count:0})),
    ]);
    if(url.includes('/kpi/user/preview'))return response({points:[]});
    if(url.endsWith('/kpi/user')&&options?.method==='POST')return response({...JSON.parse(String(options.body)),id:'saved-kpi',revision:1,owner_role:'operator'});
    throw new Error('unexpected route '+url);
  });
  vi.stubGlobal('fetch',fetcher);
  render(provider(<UserKpiEditor users={[]} role="operator" t={text=>text} close={vi.fn()} add={vi.fn()}/>));
  fireEvent.change(screen.getByLabelText('Nom du KPI'),{target:{value:'Release par cause'}});
  fireEvent.click(await screen.findByRole('button',{name:/UEContextReleaseRequest.*Non observé/}));
  fireEvent.click(screen.getByRole('button',{name:/cause.*Non observé/}));
  const value=await screen.findByRole('checkbox',{name:'cause = radioNetwork · user-inactivity (20)'});
  expect(screen.getAllByRole('checkbox',{name:/^cause =/})).toHaveLength(51);
  expect(screen.getByRole('button',{name:'Tout cocher'})).toBeDisabled();
  fireEvent.click(value);
  fireEvent.click(screen.getByRole('button',{name:'Appliquer'}));
  fireEvent.click(screen.getByRole('button',{name:'Tester le KPI'}));
  const preview=within(screen.getByRole('complementary',{name:'Test du KPI'}));
  fireEvent.click(preview.getByRole('button',{name:'Exécuter le test'}));
  const saveButton=screen.getByRole('button',{name:'Enregistrer'});
  await waitFor(()=>expect(saveButton).toBeEnabled());
  fireEvent.click(saveButton);
  await screen.findByRole('button',{name:'Ajouter à un dashboard'});
  const save=fetcher.mock.calls.find(([url,options])=>url.endsWith('/kpi/user')&&options?.method==='POST');
  expect(JSON.parse(String(save?.[1]?.body))).toMatchObject({interface:'N2',message:'UEContextReleaseRequest',attribute:'cause',values:[raw]});
});

it('requests the computed catalogue code and leaves non-computed series absent',async()=>{
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  const fetcher=vi.fn(async (_url: string)=>response({points:[{t_ns:'1796428800000000000',value:2}]}));
  vi.stubGlobal('fetch',fetcher);
  render(provider(<CatalogueChartPanel
    graph={{id:1,series:[{id:'GLB_TOTAL_SESSIONS',axis:'left',style:'line'},{id:'APP_WEB',axis:'left',style:'line'}],time:{mode:'global'}}}
    global={DEFAULT_TIME_RANGE} now={1796429700000} refresh={0}
    definitions={[{id:'GLB_TOTAL_SESSIONS',name:'Sessions',group:'Réseau',unit:'sessions',status:'computed'},{id:'APP_WEB',name:'Web',group:'APP',unit:'sessions',status:'not_decoded'}]}
    active english={false} onSelect={vi.fn()} onKpi={vi.fn()} onChange={vi.fn()} onClose={vi.fn()} onTime={vi.fn()} onReset={vi.fn()} onDrop={vi.fn()}/>));
  await screen.findByRole('img',{name:'Série chronologique du KPI'});
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(String(fetcher.mock.calls[0]?.[0])).toContain('kpi=GLB_TOTAL_SESSIONS');
});

it('explains unavailable user KPI creation without suppressing the system catalogue',async()=>{
  const {default:RealKpiCatalogue}=await import('./RealKpiCatalogue');
  const fetcher=vi.fn(async (url:string)=>{
    if(url.endsWith('/auth/me'))return response({authenticated:true,role:'operator'});
    if(url.endsWith('/kpi/user'))return new Response(null,{status:404});
    if(url.endsWith('/kpi/catalog'))return response({sections:[{key:'GLB',name:'Réseau',kpis:[{id:'GLB-1',code:'GLB_TOTAL_SESSIONS',name:'Sessions totales',description:'Sessions',status:'computed'}]}]});
    return response({points:[]});
  });
  vi.stubGlobal('fetch',fetcher);
  render(provider(<RealKpiCatalogue t={text=>text} english={false} admin={false} definitions={[]}/>));
  const notice=await screen.findByText('La création de KPI utilisateur nécessite une API disponible sur l’Analyzer en service.');
  const action=screen.getByRole('button',{name:'Nouveau KPI'});
  expect(action).toBeDisabled();
  expect(action).toHaveAccessibleDescription(notice.textContent);
  fireEvent.click(action);
  expect(screen.queryByRole('heading',{name:'Nouveau KPI'})).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox',{name:'Rechercher un KPI'}),{target:{value:'GLB_TOTAL_SESSIONS'}});
  expect(await screen.findByRole('button',{name:/Sessions totales/})).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(fetcher.mock.calls.some(([url])=>url.includes('/kpi/dimensions'))).toBe(false);
});
