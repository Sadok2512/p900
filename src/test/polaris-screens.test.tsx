import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PolarisApp from '@/components/polaris/PolarisApp';
import { PolarisDataProvider, UI_VERSION } from '@/lib/polaris-api';

const session = { session_id: 's1', anchor_capture_id:'c1', first_packet_number:45, ue_pseudonym: 'ue-test', technology: '5G SA', state: 'ACTIVE', procedure:'Registration', decode_completeness:100, interfaces:['N2'], message_count:1, ue_ip:'198.51.100.10' };
const event = { event_id:'e1', capture_id:'c1', interface:'N2', protocol:'NGAP', message_name:'Registration Accept', source_participant:'AMF', destination_participant:'UE', direction:'CORE_TO_RAN', decoding_status:'DECODED', semantic_status:'SUCCESS', procedure_group:'Registration', packet_references:[{packet_number:45}], decoded_ie_tree:{result:'accepted'}, errors:[] };
const clearSubscriber=['001','01','012','345','6789'].join('');
const clearTemporary=['0x','C0','FF','EE','01'].join('');
const identities={imsi:clearSubscriber,tmsi:[{value:clearTemporary}],s_tmsi:[{value:['01',clearTemporary.slice(2)].join('')}],m_tmsi:[{value:clearTemporary.slice(2)}],imei:{value:['35','2099','00','176','148'].join('')},msisdn:['33','6','00','00','00','01'].join('')};
const payloads: Record<string,unknown> = {
  '/auth/me':{role:'operator',permissions:['probes.create','probes.update','probes.delete','probes.software_update']}, '/health':{status:'healthy',coordination_open:false,quarantined_segments:{count:1,items:[{source_path:'/capture/N2-00042.pcapng',source_sha256:'test-sha'}]}}, '/version':{backend_api:'2.11.6',web_frontend:'2.11.6',platform_core:'2.11.6',session_engine:'0.5.7',correlation_engine:'0.6.6',event_schema:'1.6.1',callflow_schema:'1.3.2',decoders:{ngap:'0.6.0'}},
  '/metrics':{capture_state:'active',pending_segments:7,segments_ingested:18,ingestion_failures:0,open_segments:2,zero_event_segments:1,dumpcap_active:6,dumpcap_expected:12,capture_owned_bytes_percent:563.8018}, '/storage/safety':{filesystem:{usage_percent:75,available_bytes:268435456}},
  '/sessions':[session], '/sessions/filter':[session], '/sessions/s1':session, '/sessions/s1/events':[event], '/sessions/s1/callflow':{events:[event]}, '/sessions/s1/procedures':[], '/sessions/s1/correlations':{edges:[{edge_id:'edge-1',source_event_id:'e1',target_event_id:'e1',source_interface:'N2',target_interface:'N2',matching_identifiers:['ctx=test'],rule_id:'context-rule',rule_version:'1',matched_rules:['context-rule'],evidence_description:'same context',evidence_type:'EXACT_CONTEXT',confidence:'EXACT',scope:'session',limitations:[],packet_references:[]}]},
  '/sessions/catalog':{columns:[],filters:{},always_present_columns:[],session_count:1,protocol_tree:[{interface:'N2',protocols:[{protocol:'NGAP',messages:[{message:'TEST.Message',detail:{occurrences:1,params:[{param_path:'test/cause',type:'enum',occurrences:1,observed_values:[{value:'ok',count:1}],decoded_from_octets:true}]}}]}]}],network_elements:[{role:'AMF',address:'amf-test',occurrences:1}],scope:{}},
  '/sessions/catalog/search':{results:[{interface:'N2',protocol:'NGAP',message:'TEST.Message',param_path:'test/cause',type:'enum',occurrences:1}],total:1,query:{q:'cause'}},
  '/sessions/catalog/param':{interface:'N2',protocol:'NGAP',message:'TEST.Message',param_path:'test/cause',type:'enum',occurrences:1,observed_values:[{value:'ok',count:1}],decoded_from_octets:true,example_sessions:[{session_id:'s1',event_id:'e1',capture_id:'c1',seq:45}]},
  '/sessions/columns':[{...session,fields:[{interface:'N2',protocol:'NGAP',message:'TEST.Message',param_path:'test/cause',mode:'last',value:'ok',proof:[{event_id:'e1',capture_id:'c1',seq:45}]}]}],
  '/events/e1':{...event,decoded_ie_tree:{...event.decoded_ie_tree,imsi:clearSubscriber}}, '/events/e1/provenance':{capture_id:'c1',event_id:'e1',packet_number:45}, '/packets':[{id:'p1'}], '/packets/c1/45/dissect':{dissection:['subscriber',clearSubscriber].join('=')}, '/sessions/s1/identities':identities, '/identities/lookup':{subscriber_pseudonym:'subscriber-psn-test',sessions:['s1'],matches:[]},
  '/probes':[{id:'p1',probe_id:'p1',name:'lab-probe',host:'localhost',mgmt_ip:'127.0.0.1',site:'lab-a',probe_type:'virtual',role:'Capture',status:'healthy',version:'probe-test'}], '/probes/p1':{id:'p1',probe_id:'p1',name:'lab-probe',host:'localhost',mgmt_ip:'127.0.0.1',site:'lab-a',probe_type:'virtual',version:'probe-test'}, '/probes/p1/interfaces':[{interface:'ens3',role:'N2',bpf_filter:'sctp port 38412'}],
  '/interfaces':[{name:'N2',interface:'N2',device:'br-test',protocol:'NGAP',status:'CAPTURING'}], '/interfaces/runtime':[{interface:'N2',pid:9001,active:true,bpf_filter:'sctp port 38412',device:'br-test'}], '/captures':[], '/modules':[], '/datasets':[{id:'d1',name:'Dataset test'}], '/sessions/available_causes':['#27'], '/correlation/rules':[], '/cell-reference':{active_snapshot_id:null,snapshots:[]}
};
let fetcher: ReturnType<typeof vi.fn<(url: string, options?: RequestInit) => Promise<Response>>>;
beforeEach(()=>{
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal('ResizeObserver', class { observe(){} unobserve(){} disconnect(){} });
  fetcher = vi.fn(async (url: string, _options?: RequestInit) => { const path=url.replace('/api/v1','').split('?')[0] ?? ''; const operatorEnvelope=/\/identities$|^\/identities$|^\/events\/|^\/packets\/.*\/dissect$/.test(path); return new Response(JSON.stringify({data:payloads[path] ?? [],meta:{total:1,...(operatorEnvelope?{identity_access:'operator'}:{})}}),{headers:{'Content-Type':'application/json'}}); });
  vi.stubGlobal('fetch',fetcher);
  xhrUploadGate=null;
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
// 2.10.101 — l'envoi du CSV du référentiel passe par XHR (progression mesurée sur les
// octets envoyés). Ce faux XHR annonce la moitié du corps, attend `xhrUploadGate` si un
// test le pose, annonce la fin de l'envoi, puis route la requête vers `fetcher`.
let xhrUploadGate: Promise<void> | null = null;
class FakeXhr {
  upload: { onprogress: ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null; onerror: (() => void) | null = null; onabort: (() => void) | null = null;
  status = 0; responseText = ''; method = 'GET'; url = ''; headers: Record<string, string> = {}; responseHeaders = '';
  open(method: string, url: string) { this.method = method; this.url = url; }
  setRequestHeader(name: string, value: string) { this.headers[name] = value; }
  getAllResponseHeaders() { return this.responseHeaders; }
  abort() { this.onabort?.(); }
  send(body: unknown) {
    const total = body instanceof Blob ? body.size : 0;
    if (total) this.upload.onprogress?.({ lengthComputable: true, loaded: Math.floor(total / 2), total });
    void (async () => {
      try {
        if (xhrUploadGate) await xhrUploadGate;
        if (total) this.upload.onprogress?.({ lengthComputable: true, loaded: total, total });
        const response = await fetcher(this.url, { method: this.method, body: body as BodyInit, headers: this.headers });
        this.status = response.status; this.responseText = await response.text();
        this.responseHeaders = [...response.headers.entries()].map(([name, value]) => `${name}: ${value}`).join('\r\n');
        this.onload?.();
      } catch { this.onerror?.(); }
    })();
  }
}
function newQueryButton() {
  return screen.getByRole('button',{name:'Nouvelle requête'});
}
function expectReadyQuery() {
  expect(screen.getByRole('button',{name:/^Exécuter$/})).toBeEnabled();
}
async function executeQuery() {
  expectReadyQuery();
  fireEvent.click(screen.getByRole('button',{name:/^Exécuter$/}));
}
function open(hash: string, initialAuth=payloads['/auth/me']) {
  window.history.replaceState({},'', '/#'+hash);
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  client.setQueryData(['polaris','api','/auth/me',{}],{data:initialAuth,meta:{}},{updatedAt:1});
  return render(<QueryClientProvider client={client}><PolarisDataProvider><PolarisApp/></PolarisDataProvider></QueryClientProvider>);
}
describe('main screens with simulated REST responses',()=>{
  it('opens a modifiable copy of a system query without overwriting its template', async()=>{
    open('sessions');
    fireEvent.keyDown(await screen.findByRole('button',{name:'Actions pour Toutes les sessions'}),{key:'ArrowDown'});
    fireEvent.click(await screen.findByRole('menuitem',{name:'Modifier'}));
    const name = await screen.findByRole('textbox',{name:'Nom de la requête'});
    expect(name).toHaveValue('Toutes les sessions (copie)');
    fireEvent.change(name,{target:{value:'Ma copie'}});
    expectReadyQuery();
    fireEvent.click(screen.getByRole('button',{name:'Enregistrer'}));
    const stored = JSON.parse(localStorage.getItem('polaris-saved-queries') ?? '[]') as {n:string}[];
    expect(stored.map(query=>query.n)).toEqual(['Ma copie']);
  });
  it('Sessions recovers from a malformed saved-query root without crashing', async()=>{
    localStorage.setItem('polaris-saved-queries','{}');
    open('sessions');
    expect(await screen.findAllByRole('button',{name:'Nouvelle requête'})).not.toHaveLength(0);
    await waitFor(()=>expect(localStorage.getItem('polaris-saved-queries')).toBe('[]'));
    expect(screen.queryByText('Cette page n’a pas pu être chargée')).not.toBeInTheDocument();
  });

  it('2.10.4 localizes the query library and blocks a duplicate execution while pending', async()=>{
    localStorage.setItem('polaris-saved-queries',JSON.stringify([{n:'Contrôle PFCP',desc:'Examiner la signalisation de la session.',c:[]}]));
    const original = fetcher.getMockImplementation();
    let release!: () => void;
    const pending = new Promise<void>(resolve=>{release=resolve;});
    fetcher.mockImplementation(async (url:string,options?:RequestInit)=>{
      if(url==='/api/v1/sessions/filter' && options?.method==='POST') await pending;
      if (!original) throw new Error("Missing fetch implementation");
      return original(url,options);
    });
    try {
      open('sessions');
      expect(screen.getByRole('button',{name:/^Requêtes système/})).toBeInTheDocument();
      expect(screen.getByRole('button',{name:/^Requêtes partagées/})).toBeInTheDocument();
      const row = (await screen.findByText('Contrôle PFCP',{selector:'td span'})).closest('tr')!;
      expect(within(row).getByText('Examiner la signalisation de la session.')).toBeInTheDocument();
      fireEvent.click(within(row).getByRole('button',{name:'Exécuter'}));
      await waitFor(()=>expect(within(row).getByRole('button',{name:'En cours…'})).toBeDisabled());
      fireEvent.doubleClick(row);
      expect(fetcher.mock.calls.filter(([url,options])=>url==='/api/v1/sessions/filter'&&options?.method==='POST')).toHaveLength(1);
    } finally { release(); }
  });

  it.each([null, 'system'])('2.10.6 starts light with a dark system preference and stored theme %s', stored => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      media, matches: media === '(prefers-color-scheme: dark)',
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    if (stored) localStorage.setItem('polaris-display-mode', stored);
    open('home');
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('2.10.6 preserves explicit dark and toggles and persists the theme from the header', () => {
    localStorage.setItem('polaris-display-mode', 'dark');
    const app = open('home');
    expect(document.documentElement).toHaveClass('dark');
    fireEvent.click(screen.getByRole('button', {name:'Activer le thème clair'}));
    expect(document.documentElement).not.toHaveClass('dark');
    expect(localStorage.getItem('polaris-display-mode')).toBe('light');
    fireEvent.click(screen.getByRole('button', {name:'Activer le thème sombre'}));
    expect(localStorage.getItem('polaris-display-mode')).toBe('dark');
    app.unmount();
    open('home');
    expect(document.documentElement).toHaveClass('dark');
  });

  it('2.10.5 Home shows aggregate metrics and hides infrastructure from the standard user', async()=>{
    open('home');
    await within(screen.getByRole('main')).findByText('18');
    expect(within(screen.getByRole('contentinfo',{name:'Barre d’état'})).getByText('18')).toBeInTheDocument();
    expect(screen.getByRole('heading',{name:'Bienvenue'})).toBeInTheDocument();
    expect(screen.getByTestId('capture-stock-percent')).not.toHaveTextContent('%');
    expect(screen.getByTestId('capture-stock-percent')).toHaveTextContent('—');
    expect(screen.getByTestId('quarantine-count')).toHaveTextContent('1');
    const modules = within(screen.getByRole('region',{name:'Modules principaux'}));
    expect(modules.getAllByRole('button')).toHaveLength(4);
    const nodes = modules.getByRole('button',{name:/^Nodes/});
    expect(nodes).toBeDisabled();
    expect(nodes).toHaveTextContent('ADMINISTRATEUR');
    fireEvent.click(nodes);
    expect(screen.queryByText('N2-00042.pcapng')).not.toBeInTheDocument();
    expect(fetcher.mock.calls.some(([url])=>String(url).startsWith('/api/v1/probes'))).toBe(false);
    expect(screen.getByRole('button',{name:'1 alerte active'})).toBeInTheDocument();
  });

  it('2.10.7 allows the verified administrator to open the Nodes card', async()=>{
    const original = payloads['/auth/me'];
    payloads['/auth/me'] = {role:'administrator',authenticated:true};
    try {
      open('home');
      const nodes = await screen.findByRole('button',{name:/^Nodes/});
      await waitFor(()=>expect(nodes).toBeEnabled());
      fireEvent.click(nodes);
      expect(await screen.findByRole('tab',{name:'Node Manager'})).toBeInTheDocument();
    } finally { payloads['/auth/me'] = original; }
  });

  it('2.10.5 a standard user cannot open Nodes through the hash', async()=>{
    open('nodes');
    await screen.findByRole('heading',{name:'Bienvenue'});
    expect(screen.queryByRole('tab',{name:'Node Manager'})).not.toBeInTheDocument();
    expect(fetcher.mock.calls.some(([url])=>String(url).startsWith('/api/v1/probes'))).toBe(false);
  });

  it('Home renders an em dash when capture stock and quarantine are null', async()=>{
    const previousHealth=payloads['/health']; const previousMetrics=payloads['/metrics'];
    payloads['/health']={status:'healthy',quarantined_segments:null};
    payloads['/metrics']={capture_state:'active',capture_owned_bytes_percent:null};
    try {
      open('home');
      expect(await screen.findByTestId('capture-stock-percent')).toHaveTextContent('—');
      expect(screen.getByTestId('quarantine-count')).toHaveTextContent('—');
    } finally { payloads['/health']=previousHealth; payloads['/metrics']=previousMetrics; }
  });
  it('Analyzer executes filter, displays session and reads callflow and provenance', async()=>{
    open('sessions'); fireEvent.click(newQueryButton());
    await executeQuery();
    await screen.findAllByText('Registration Accept');
    await waitFor(()=>expect(fetcher.mock.calls.some(([url])=>String(url).includes('/sessions/s1/callflow?'))).toBe(true));
    await screen.findAllByText('Registration Accept');
    await waitFor(()=>expect(fetcher.mock.calls.some(([url])=>String(url).endsWith('/events/e1/provenance'))).toBe(true));
    expect(document.body.textContent).not.toContain('private');
    expect(document.body.textContent).not.toContain('198.51.100.10');
    expect(fetcher.mock.calls.some(([url,options])=>String(url)==='/api/v1/sessions/filter' && options?.method==='POST')).toBe(true);
  });
  // 2.8.21 — test 2.8.19 « Hex désactivé » remplacé, par ordre (cœur #13
  // 7381796968 §2) : l'onglet devient « Décodé » et lit `/decoded`. Sa garde
  // « aucun appel à /dissect » est reprise par les deux tests 2.8.21 ci-dessous
  // et par `dissection.test.ts`.
  it('Analyzer expands nested decoding and keeps subscriber metadata in UE Info', async()=>{
    const original=payloads['/events/e1'];
    payloads['/events/e1']={...event,decoded_ie_tree:{LongNamedInformationElement:{nested:{specificField:'payload evidence'}}}};
    try {
      open('sessions');fireEvent.click(newQueryButton());
      await executeQuery();
      const panel=await screen.findByRole('complementary',{name:'Décodage'});
      expect(await within(panel).findByText('payload evidence')).toBeInTheDocument();
      expect(within(panel).queryByText('Informations UE')).not.toBeInTheDocument();
      fireEvent.click(within(panel).getByRole('button',{name:'Tout replier'}));
      expect(within(panel).queryByText('payload evidence')).not.toBeInTheDocument();
      fireEvent.click(within(panel).getByRole('button',{name:'Tout déplier'}));
      expect(within(panel).getByText('payload evidence')).toBeInTheDocument();
      fireEvent.click(within(panel).getByRole('button',{name:'UE Info'}));
      expect(within(panel).getByText('Identifiant UE')).toBeInTheDocument();
      expect(within(panel).queryByText('payload evidence')).not.toBeInTheDocument();
      fireEvent.click(within(panel).getByRole('button',{name:'Arbre du message'}));
      expect(await within(panel).findByText('payload evidence')).toBeInTheDocument();
    } finally { payloads['/events/e1']=original; }
  });
  it('2.10.16 — Décodé restores the label and tooltip for a saved Hex selection', async()=>{
    localStorage.setItem('polaris-insp-tab','Hex');
    open('sessions'); fireEvent.click(newQueryButton());
    await executeQuery();
    const panel=await screen.findByRole('complementary',{name:'Décodage'});
    const tab=within(panel).getByRole('button',{name:'Champs du paquet'});
    expect(tab).toHaveAttribute('title','Champs décodés autorisés du paquet');
    expect(tab).toHaveAttribute('aria-pressed','true');
    expect(within(panel).queryByRole('button',{name:'Hex'})).not.toBeInTheDocument();
  });
  it('2.8.21 — the « Décodé » tab reads /decoded and never calls /dissect (cœur #13 7381796968)', async()=>{
    payloads['/packets/c1/45/decoded']={protocols:['ngap'],fields:[{protocol:'ngap',field:'ngap.procedureCode',value:'15'}]};
    open('sessions'); fireEvent.click(newQueryButton());
    await executeQuery();
    await screen.findAllByText('Registration Accept');
    fireEvent.click(screen.getByRole('button',{name:'Champs du paquet'}));
    expect(await screen.findByText('ngap.procedureCode')).toBeInTheDocument();
    expect(fetcher.mock.calls.some(([url])=>String(url).endsWith('/packets/c1/45/decoded'))).toBe(true);
    expect(fetcher.mock.calls.filter(([url])=>String(url).includes('/dissect'))).toEqual([]);
    delete payloads['/packets/c1/45/decoded'];
  });
  it('2.11.4 — Inspector does not call /packets automatically and hides the « Paquets : N » line', async()=>{
    open('sessions'); fireEvent.click(newQueryButton());
    await executeQuery();
    await screen.findAllByText('Registration Accept');
    const panel=await screen.findByRole('complementary',{name:'Décodage'});
    fireEvent.click(within(panel).getByRole('button',{name:'Preuves'}));
    await within(panel).findByText(/event_id/);
    expect(within(panel).queryByText(/Paquets\s*:/)).not.toBeInTheDocument();
    expect(fetcher.mock.calls.filter(([url])=>/\/packets(?:\?|$)/.test(String(url)))).toEqual([]);
  });
  it('2.8.21 — an authentication message shows « Payload masqué », not an error (cœur #13 7381796968)', async()=>{
    const base=fetcher.getMockImplementation();
    fetcher.mockImplementation(async (url: string, init?: RequestInit) => String(url).includes('/decoded')
      ? new Response(JSON.stringify({error:{code:'DECODE_REFUSED_AUTH_VECTOR',message:'refused'}}),{status:403,headers:{'Content-Type':'application/json'}})
      : base ? base(url,init) : Promise.reject(new Error("Missing fetch implementation")));
    open('sessions'); fireEvent.click(newQueryButton());
    await executeQuery();
    await screen.findAllByText('Registration Accept');
    fireEvent.click(screen.getByRole('button',{name:'Champs du paquet'}));
    expect(await screen.findByText("Payload masqué : vecteur d'authentification")).toBeInTheDocument();
    expect(screen.queryByRole('alert',{name:/decoded/i})).toBeNull();
  });
  it('2.8.3 rend les 3 lots 100/100/58, le compteur complet et les 58 badges vTAP', async()=>{
    const makeEvents=(start:number,count:number,probeType?:string)=>Array.from({length:count},(_,offset)=>({
      ...event,
      event_id:`evt-${start+offset}`,
      seq:start+offset,
      message_name:`SBI message ${start+offset}`,
      ...(probeType?{probe_type:probeType}:{}),
    }));
    fetcher.mockImplementation(async (url:string)=>{
      const raw=String(url); const path=raw.replace('/api/v1','').split('?')[0]??'';
      if(path==='/sessions/s1/callflow'){
        const cursor=new URLSearchParams(raw.split('?')[1]??'').get('cursor');
        const data=!cursor
          ? {events:makeEvents(0,100),pagination:{next_cursor:'c1',returned_events:100,total_events:258}}
          : cursor==='c1'
            ? {events:makeEvents(100,100),pagination:{next_cursor:'c2',returned_events:100,total_events:258}}
            : {events:makeEvents(200,58,'vtap'),pagination:{next_cursor:null,returned_events:58,total_events:258}};
        return new Response(JSON.stringify({data,meta:{}}),{headers:{'Content-Type':'application/json'}});
      }
      const operatorEnvelope=/\/identities$|^\/identities$|^\/events\/|^\/packets\/.*\/dissect$/.test(path);
      return new Response(JSON.stringify({data:payloads[path]??[],meta:{total:1,...(operatorEnvelope?{identity_access:'operator'}:{})}}),{headers:{'Content-Type':'application/json'}});
    });
    open('sessions'); fireEvent.click(newQueryButton()); await executeQuery();
    await waitFor(()=>expect(document.querySelector('[data-session-event-count]')).toHaveTextContent('258 événements'));
    expect(fetcher.mock.calls.filter(([url])=>String(url).includes('/sessions/s1/callflow')).map(([url])=>String(url))).toHaveLength(3);
    fireEvent.click(screen.getByRole('button',{name:'Messages'}));
    expect(await screen.findAllByTitle('probe_type=vtap')).toHaveLength(58);
  },15000);
  // 2.9.3 (cœur OIRAN-POLARIS #13 7393325263 §3) — l'éditeur « Requêtes v2 » de
  // Sadok (f701213) remplace les cinq étapes de 2.7.0 par une page : périmètre,
  // période, affiner (Toutes / Identité / Interface · Protocole · Message),
  // critères retenus. L'étape « Colonnes » est supprimée : les colonnes suivent
  // les interfaces des critères. Les tests de l'ancien éditeur sont adaptés,
  // leurs assertions réseau gardées.
  it('2.9.3 renders the one-page query editor without undefined, and no « Colonnes » step', async()=>{
    open('sessions'); fireEvent.click(newQueryButton());
    for (const name of ['Périmètre réseau','Période','Critères de recherche']) expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    const tabs=within(screen.getByRole('tablist',{name:'Mode de recherche'})).getAllByRole('tab');
    expect(tabs.map(tab=>tab.textContent)).toEqual(['Toutes les sessions','Identité abonné','Interface · Protocole · Message','Procédure · Résultat · Cause']);
    expect(screen.queryByRole('button',{name:/^Colonnes/})).toBeNull();
    expect(document.body.textContent).not.toContain('undefined');
  });
  it('applies without estimating, and disables the identity types the Analyzer cannot search', async()=>{
    open('sessions'); fireEvent.click(newQueryButton());
    expectReadyQuery();
    expect(fetcher.mock.calls.some(([url,options])=>String(url)==='/api/v1/sessions/filter'&&options?.method==='POST')).toBe(false);
    expect(screen.getByRole('button',{name:'Exécuter'})).toBeEnabled();
    fireEvent.click(screen.getByRole('tab',{name:/^Identité abonné/}));
    expect(screen.getByRole('radio',{name:/^IMSI \/ SUPI/})).not.toBeDisabled();
    // 2.9.4 (Analyzer 2.32.0) — IMEI, MSISDN et TMSI réactivés ; S-TMSI et M-TMSI restent désactivés.
    for (const label of ['TMSI / GUTI','IMEI\\(SV\\) \\/ PEI','MSISDN / GPSI']) {
      expect(screen.getByRole('radio',{name:new RegExp('^'+label)})).not.toBeDisabled();
    }
    for (const label of ['S-TMSI','M-TMSI']) {
      const tile=screen.getByRole('radio',{name:new RegExp('^'+label)});
      expect(tile).toBeDisabled();
      expect(tile.getAttribute('title')).toMatch(/^Non disponible : l’Analyzer ne sait pas encore chercher par /);
    }
    // Le type n'est affiché qu'une fois : la tuile, plus d'étiquette à côté du champ (f).
    expect(screen.getAllByText('IMSI / SUPI')).toHaveLength(1);
  },10000);
  it('2.12.0 — « Procédure · Résultat · Cause » sends procedures, failures_only and causes with the operator', async()=>{
    payloads['/sessions/available_procedures']=[{name:'Registration',sessions:12},{name:'Handover',sessions:3}];
    payloads['/sessions/available_causes']=[{domain:'NGAP',value:'radioNetwork/unspecified',sessions:2}];
    try {
      open('sessions');fireEvent.click(newQueryButton());
      fireEvent.click(screen.getByRole('tab',{name:'Procédure · Résultat · Cause'}));
      const execute=screen.getByRole('button',{name:'Exécuter'});
      expect(execute).toBeDisabled();
      fireEvent.click(screen.getByRole('radio',{name:'En échec'}));
      fireEvent.click(await screen.findByRole('button',{name:/^Registration/}));
      fireEvent.click(screen.getByRole('button',{name:'Échec'}));
      fireEvent.click(await screen.findByRole('button',{name:/^NGAP · radioNetwork\/unspecified/}));
      fireEvent.click(screen.getByRole('button',{name:'OU'}));
      expect(execute).toBeEnabled();
      fireEvent.click(execute);
      await waitFor(()=>expect(fetcher.mock.calls.some(([url,options])=>String(url)==='/api/v1/sessions/filter'&&options?.method==='POST')).toBe(true));
      const call=fetcher.mock.calls.find(([url,options])=>String(url)==='/api/v1/sessions/filter'&&options?.method==='POST');
      expect(JSON.parse(String(call?.[1]?.body))).toEqual(expect.objectContaining({
        procedures:[{name:'Registration',outcome:'failure'}],failures_only:true,
        causes:[{domain:'NGAP',value:'radioNetwork/unspecified'}],combinator:'or'}));
    } finally { delete payloads['/sessions/available_procedures']; payloads['/sessions/available_causes']=['#27']; }
  },10000);
  it('2.12.1 — « toutes » sends only the name, and INVALID_PROCEDURE_OUTCOME is shown without blocking the query', async()=>{
    payloads['/sessions/available_procedures']=[{name:'Registration',sessions:4}];
    const base=fetcher.getMockImplementation();
    fetcher.mockImplementation(async (url: string, init?: RequestInit) => String(url)==='/api/v1/sessions/filter'&&init?.method==='POST'
      ? new Response(JSON.stringify({error:{code:'INVALID_PROCEDURE_OUTCOME',message:'unknown outcome'}}),{status:400,headers:{'Content-Type':'application/json'}})
      : base ? base(url,init) : Promise.reject(new Error("Missing fetch implementation")));
    try {
      open('sessions');fireEvent.click(newQueryButton());
      fireEvent.click(screen.getByRole('tab',{name:'Procédure · Résultat · Cause'}));
      fireEvent.click(await screen.findByRole('button',{name:/^Registration/}));
      const execute=screen.getByRole('button',{name:'Exécuter'});
      fireEvent.click(execute);
      const alert=await screen.findByText(/INVALID_PROCEDURE_OUTCOME/);
      expect(alert).toHaveTextContent('unknown outcome');
      const call=fetcher.mock.calls.find(([url,options])=>String(url)==='/api/v1/sessions/filter'&&options?.method==='POST');
      expect(JSON.parse(String(call?.[1]?.body)).procedures).toEqual([{name:'Registration'}]);
      expect(screen.getByRole('tab',{name:'Procédure · Résultat · Cause'})).toBeInTheDocument();
      await waitFor(()=>expect(execute).toBeEnabled());
    } finally { if(base)fetcher.mockImplementation(base); delete payloads['/sessions/available_procedures']; }
  },10000);
  it('2.12.0 — a 404 on available_procedures shows the Analyzer 2.64.0 notice and offers no procedure', async()=>{
    const base=fetcher.getMockImplementation();
    fetcher.mockImplementation(async (url: string, init?: RequestInit) => String(url).includes('/sessions/available_procedures')
      ? new Response(JSON.stringify({error:{code:'NOT_FOUND',message:'not found'}}),{status:404,headers:{'Content-Type':'application/json'}})
      : base ? base(url,init) : Promise.reject(new Error("Missing fetch implementation")));
    open('sessions');fireEvent.click(newQueryButton());
    fireEvent.click(screen.getByRole('tab',{name:'Procédure · Résultat · Cause'}));
    expect(await screen.findByText("Disponible avec l'Analyzer 2.64.0")).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup',{name:'Issue de la procédure'})).toBeNull();
    expect(await screen.findByRole('button',{name:/^#27/})).toBeInTheDocument();
  },10000);
  it('2.13.0 — Documentation lists the served pages, renders Markdown and opens the explicit anchor', async()=>{
    payloads['/docs']=[{slug:'colonnes-sessions',title:'Colonnes des sessions',order:2},{slug:'criteres-requete',title:'Critères de requête',order:1}];
    payloads['/docs/criteres-requete']={slug:'criteres-requete',markdown:'# Critères de requête\n\n## Procédure {#procedure}\n\nNom servi.\n\n<a id="resultat"></a>\n\n## Résultat\n\n| Valeur | Sens |\n|---|---|\n| `failures_only` | sessions en échec |\n\nVoir [les colonnes](colonnes-sessions.md#release_cause) et [le site](https://example.org/x).\n'};
    payloads['/docs/colonnes-sessions']={markdown:'# Colonnes des sessions\n\n## Cause de fin {#release_cause}\n\nLibellé PFCP servi.\n'};
    try {
      open('docs/criteres-requete/procedure');
      const pages=await screen.findByRole('navigation',{name:'Pages'});
      await waitFor(()=>expect(within(pages).getAllByRole('link').map(link=>link.textContent)).toEqual(['Critères de requête','Colonnes des sessions']));
      const heading=await screen.findByRole('heading',{name:'Procédure',level:2});
      expect(heading).toHaveAttribute('data-doc-target','true');
      expect(screen.getByRole('table')).toBeInTheDocument();
      expect(screen.getByText('failures_only').tagName).toBe('CODE');
      expect(screen.getByRole('link',{name:'les colonnes'})).toHaveAttribute('href','#docs/colonnes-sessions/release_cause');
      expect(screen.getByRole('link',{name:'le site'})).toHaveAttribute('target','_blank');
      // Une ancre absente de la page : la page s'ouvre en haut, sans titre ciblé.
      window.location.hash='docs/criteres-requete/inconnue';
      await waitFor(()=>expect(document.querySelector('[data-doc-target]')).toBeNull());
      // Recherche plein texte sur les pages chargées.
      fireEvent.change(screen.getByRole('searchbox',{name:'Rechercher dans la documentation'}),{target:{value:'pfcp'}});
      const results=await screen.findByRole('navigation',{name:'Résultats de recherche'});
      await waitFor(()=>expect(within(results).getByRole('link')).toHaveAttribute('href','#docs/colonnes-sessions/release_cause'));
      expect(within(results).getByText(/2\/2 pages chargées/)).toBeInTheDocument();
    } finally { delete payloads['/docs']; delete payloads['/docs/criteres-requete']; delete payloads['/docs/colonnes-sessions']; }
  },10000);
  it('2.13.0 — a 404 on /docs shows the Analyzer 2.63.3 notice', async()=>{
    const base=fetcher.getMockImplementation();
    fetcher.mockImplementation(async (url: string, init?: RequestInit) => String(url).split('?')[0]==='/api/v1/docs'
      ? new Response(JSON.stringify({error:{code:'NOT_FOUND',message:'not found'}}),{status:404,headers:{'Content-Type':'application/json'}})
      : base ? base(url,init) : Promise.reject(new Error("Missing fetch implementation")));
    try {
      open('docs');
      expect(await screen.findByText("Documentation disponible avec l'Analyzer 2.63.3")).toBeInTheDocument();
      expect(screen.queryByRole('navigation',{name:'Pages'})).toBeNull();
    } finally { if(base)fetcher.mockImplementation(base); }
  },10000);
  it('2.13.0 — the « ? » of Procédure, Résultat and Cause point at criteres-requete and its explicit anchors', async()=>{
    open('sessions');fireEvent.click(newQueryButton());
    fireEvent.click(screen.getByRole('tab',{name:'Procédure · Résultat · Cause'}));
    expect(screen.getByRole('link',{name:'Documentation : Procédure'})).toHaveAttribute('href','#docs/criteres-requete/procedure');
    expect(screen.getByRole('link',{name:'Documentation : Résultat'})).toHaveAttribute('href','#docs/criteres-requete/resultat');
    expect(screen.getByRole('link',{name:'Documentation : Cause'})).toHaveAttribute('href','#docs/criteres-requete/cause');
  },10000);
  it('enables Execute without Apply and requires completion of a new criterion', async()=>{
    open('sessions');fireEvent.click(newQueryButton());
    const execute=screen.getByRole('button',{name:'Exécuter'});
    expect(execute).toBeEnabled();
    expect(screen.queryByRole('button',{name:'Appliquer'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Run de scénario'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'LTE'}));
    expect(execute).toBeEnabled();
    fireEvent.click(screen.getByRole('button',{name:'Ajouter un critère'}));
    expect(execute).toBeDisabled();
    expect(screen.getByText(/Complétez le critère en cours/)).toBeInTheDocument();
    expect(fetcher.mock.calls.some(([url,options])=>String(url)==='/api/v1/sessions/filter'&&options?.method==='POST')).toBe(false);
  });
  it('2.9.5 shows that the TMSI / GUTI search matches NAS-decoded sessions only', async()=>{
    open('sessions'); fireEvent.click(newQueryButton());
    fireEvent.click(await screen.findByRole('tab',{name:/^Identité abonné/}));
    const tile=screen.getByRole('radio',{name:/^TMSI \/ GUTI/});
    expect(tile.getAttribute('title')).toBe('Correspondance partielle : sessions décodées NAS seulement');
    fireEvent.click(tile);
    expect(await screen.findByRole('note')).toHaveTextContent('Correspondance partielle : sessions décodées NAS seulement');
  },10000);
  it('does not call the 2.19 catalog before 2.19.0 and enables it automatically at 2.19.0', async()=>{
    open('sessions'); fireEvent.click(newQueryButton());
    await waitFor(()=>expect(fetcher.mock.calls.some(([url])=>String(url)==='/api/v1/version')).toBe(true));
    expect(fetcher.mock.calls.some(([url])=>String(url).startsWith('/api/v1/sessions/catalog'))).toBe(false);
    cleanup();
    const previousVersion=payloads['/version'];
    payloads['/version']={backend_api:'2.19.0'};
    try {
      open('sessions'); fireEvent.click(newQueryButton());
      await waitFor(()=>expect(fetcher.mock.calls.some(([url])=>String(url).startsWith('/api/v1/sessions/catalog?')||String(url)==='/api/v1/sessions/catalog')).toBe(true));
      fireEvent.click(screen.getByRole('tab',{name:/^Interface · Protocole · Message/}));
      expect((await screen.findAllByRole('button',{name:/^TEST\.Message/})).length).toBeGreaterThan(0);
      // La recherche de l'explorateur est locale : jamais `/catalog/search`, donc jamais une saisie dans l'URL.
      fireEvent.change(screen.getByRole('textbox',{name:'Rechercher un message ou un attribut'}),{target:{value:clearSubscriber}});
      expect(fetcher.mock.calls.some(([url])=>String(url).includes('/sessions/catalog/search'))).toBe(false);
    } finally { payloads['/version']=previousVersion; }
  },10000);
  it('uses the 2.58.2 catalogue enum before observations and sends its exact value for a zero-result query',async()=>{
    const version=payloads['/version'],catalog=payloads['/sessions/catalog'],result=payloads['/sessions/filter'];
    const unseen='cause_category=radio_network,cause_value=20';
    payloads['/version']={backend_api:'2.58.2'};
    payloads['/sessions/catalog']={protocol_tree:[{interface:'N2',protocols:[{protocol:'NGAP',messages:[
      {message:'UEContextReleaseRequest',detail:{params:[
        {param_path:'Cause',type:'enum',enumerated:true,truncated:true,observed_values:[{value:'cause_category=radio_network,cause_value=0',count:1}],
          values:[{value:'cause_category=radio_network,cause_value=0',label:'radioNetwork · unspecified (0)',observed:true,count:1},
            {value:unseen,label:'radioNetwork · user-inactivity (20)',observed:false,count:0}]},
        {param_path:'AMF-UE-NGAP-ID',type:'integer'},
      ]}},
    ]}]}]};
    payloads['/sessions/filter']=[];
    try {
      open('sessions');fireEvent.click(newQueryButton());
      fireEvent.click(screen.getByRole('tab',{name:/^Interface · Protocole · Message/}));
      fireEvent.click(await screen.findByRole('button',{name:'UEContextReleaseRequest'}));
      fireEvent.click(screen.getByRole('button',{name:/^▸.*Cause/}));
      expect(screen.queryByRole('textbox',{name:'Saisir une valeur'})).not.toBeInTheDocument();
      expect(screen.getByRole('checkbox',{name:'Tout cocher'})).toBeEnabled();
      fireEvent.click(screen.getByRole('checkbox',{name:'Tout cocher'}));
      expect(screen.getByRole('checkbox',{name:'Cause = radioNetwork · user-inactivity (20)'})).toBeChecked();
      fireEvent.click(screen.getByRole('button',{name:'Tout décocher'}));
      fireEvent.change(screen.getByRole('textbox',{name:'Filtrer les valeurs'}),{target:{value:'inactivity'}});
      expect(screen.queryByRole('checkbox',{name:'Cause = radioNetwork · unspecified (0)'})).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('checkbox',{name:'Cause = radioNetwork · user-inactivity (20)'}));
      expect(fetcher.mock.calls.some(([url])=>String(url).includes('/catalog/param'))).toBe(false);
      fireEvent.click(screen.getByRole('button',{name:/AMF-UE-NGAP-ID/}));
      const manual=await screen.findByRole('textbox',{name:'Saisir une valeur'});
      fireEvent.change(manual,{target:{value:'123456789012345'}});
      fireEvent.keyDown(manual,{key:'Enter'});
      expect(screen.queryByRole('checkbox',{name:'AMF-UE-NGAP-ID = 123456789012345'})).not.toBeInTheDocument();
      fireEvent.change(manual,{target:{value:'12345'}});
      fireEvent.keyDown(manual,{key:'Enter'});
      expect(screen.getByRole('checkbox',{name:'AMF-UE-NGAP-ID = 12345'})).toBeChecked();
      await executeQuery();
      const request=fetcher.mock.calls.find(([url,options])=>url==='/api/v1/sessions/filter'&&options?.method==='POST');
      expect(JSON.parse(String(request?.[1]?.body)).criteria).toEqual([
        {interface:'N2',protocol:'NGAP',message:'UEContextReleaseRequest',param_path:'Cause',op:'eq',value:unseen},
        {interface:'N2',protocol:'NGAP',message:'UEContextReleaseRequest',param_path:'AMF-UE-NGAP-ID',op:'eq',value:'12345'},
      ]);
      await screen.findByText('Aucune session',{selector:'td'});
    } finally {payloads['/version']=version;payloads['/sessions/catalog']=catalog;payloads['/sessions/filter']=result;}
  });
  it('2.9.3 explores observed values, executes the criterion with proof', async()=>{
    const previousVersion=payloads['/version']; const previousFilter=payloads['/sessions/filter'];
    payloads['/version']={backend_api:'2.19.1'};
    payloads['/sessions/filter']=[{...session,matched_criteria:[{criterion_index:0,event_id:'e1',capture_id:'c1',seq:45}]}];
    try {
      open('sessions'); fireEvent.click(newQueryButton());
      fireEvent.click(screen.getByRole('tab',{name:/^Interface · Protocole · Message/}));
      fireEvent.click((await screen.findAllByRole('button',{name:/^TEST\.Message/}))[0]!);
      fireEvent.click(await screen.findByRole('button',{name:/test\/cause/}));
      const execute=screen.getByRole('button',{name:/^Exécuter$/});
      const filterRequests=()=>fetcher.mock.calls.filter(([url,options])=>url==='/api/v1/sessions/filter'&&options?.method==='POST').map(([,options])=>JSON.parse(String(options?.body)));
      expect(filterRequests()).toEqual([]);
      const value=await screen.findByRole('checkbox',{name:'test/cause = ok'});
      fireEvent.click(value);
      expect(execute).toBeEnabled();
      expect(filterRequests()).toEqual([]);
      fireEvent.click(value);
      expect(execute).toBeDisabled();
      expect(screen.getByText(/Sélectionnez une valeur pour chaque attribut/)).toBeInTheDocument();
      fireEvent.click(value);
      await executeQuery();
      expect(filterRequests().map(body=>body.limit)).toEqual([100]);
      await screen.findByRole('button',{name:'✓ C1'});
      const filterCall=fetcher.mock.calls.find(([url,options])=>String(url)==='/api/v1/sessions/filter'&&options?.method==='POST'&&JSON.parse(String(options?.body)).limit===100);
      expect(JSON.parse(String(filterCall?.[1]?.body))).toEqual(expect.objectContaining({criteria:[expect.objectContaining({interface:'N2',protocol:'NGAP',message:'TEST.Message',param_path:'test/cause',op:'eq',value:'ok'})],combinator:'and'}));
    } finally { payloads['/version']=previousVersion; payloads['/sessions/filter']=previousFilter; }
  },15000);
  it('2.9.3 keeps the six base columns and derives three columns per N1/N2/N3 interface from the criteria', async()=>{
    // L'étape « Colonnes » de 2.7.0 n'existe plus : la règle reste, portée par
    // `defaultVariableColumns`, que l'éditeur applique aux interfaces des critères.
    const { SESSION_QUERY_BASE_COLUMN_KEYS, defaultVariableColumns } = await import('@/components/polaris/query/SessionQueryEditor');
    expect(SESSION_QUERY_BASE_COLUMN_KEYS).toEqual(['start','res','cause','rat','sub','dur']);
    expect(defaultVariableColumns(['N1'])).toEqual(['proc','n1cause','tmsi']);
    expect(defaultVariableColumns(['N2','N3'])).toEqual(['core','ran','ngapcause','n3volume','n3rate','n3qos']);
  });
  describe('2.9.12 sessions grid', () => {
    const queryName = 'Test largeur';
    async function runSavedQuery() {
      const row = (await screen.findByText(queryName, {selector:'td span'})).closest('tr')!;
      fireEvent.doubleClick(row);
      return (await screen.findByRole('columnheader', {name:'Début UTC'})).closest('table')!;
    }
    beforeEach(() => {
      localStorage.setItem('polaris-saved-queries', JSON.stringify([{n:queryName,c:[]}]));
    });

    it('allows horizontal scrolling', async () => {
      open('sessions');
      const table = await runSavedQuery();
      expect(table.parentElement).toHaveClass('overflow-x-auto');
      expect(table.parentElement).not.toHaveClass('overflow-x-hidden');
    });

    it('pins the header and exactly the first two columns, including body cells', async () => {
      open('sessions');
      const table = await runSavedQuery();
      expect(table.tHead).toHaveClass('sticky', 'top-0');
      const headers = Array.from(table.tHead!.rows[table.tHead!.rows.length - 1]!.cells);
      expect(headers.filter(header => header.classList.contains('sticky')).map(header => header.textContent)).toEqual(['Début UTC','Abonné']);
      expect(headers[0]).toHaveStyle({left:'0px'});
      expect(headers[1]).toHaveStyle({left:'118px'});
      const row = table.tBodies[0]!.rows[0]!;
      expect(Array.from(row.cells).filter(cell => cell.classList.contains('sticky'))).toEqual([row.cells[0], row.cells[1]]);
      expect(row.cells[1]).toHaveStyle({left:'118px'});
    });

    it('saves a dragged width with the query and reads it on reopening', async () => {
      const app = open('sessions');
      let table = await runSavedQuery();
      const start = within(table).getByRole('columnheader', {name:'Début UTC'});
      fireEvent.mouseDown(within(start).getByTitle('Redimensionner'), {clientX:100});
      fireEvent.mouseMove(window, {clientX:160});
      fireEvent.mouseUp(window, {clientX:160});
      expect(table.querySelector('col')).toHaveStyle({width:'178px'});
      fireEvent.click(screen.getByRole('button', {name:'Modifier la requête'}));
      vi.spyOn(window,'confirm').mockReturnValueOnce(true);
      expectReadyQuery();
    fireEvent.click(screen.getByRole('button', {name:'Enregistrer'}));
      expect(JSON.parse(localStorage.getItem('polaris-saved-queries')!)[0].draft.columnWidths).toEqual({start:178});
      app.unmount();
      open('sessions');
      table = await runSavedQuery();
      expect(table.querySelector('col')).toHaveStyle({width:'178px'});
      expect(within(table).getByRole('columnheader', {name:'Abonné'})).toHaveStyle({left:'178px'});
    });
  });
  it('2.9.13 shows protected xDR identities and keeps clear non-subscriber values out of the grid', async()=>{
    const pseudonym = 'psn-0123456789abcdef0123456789abcdef';
    const previous = payloads['/sessions/s1/identities'];
    payloads['/sessions/s1/identities'] = {...identities, msisdn:pseudonym};
    try {
      open('sessions');
      fireEvent.click(screen.getByRole('button',{name:'Afficher toutes les sessions'}));
      const header = await screen.findByRole('columnheader',{name:'MSISDN / GPSI'});
      const table = header.closest('table')!;
      await waitFor(()=>expect(table.tBodies[0]!.rows[0]!.cells[(header as HTMLTableCellElement).cellIndex]).toHaveTextContent(pseudonym));
      expect(table.tBodies[0]!.rows[0]!.cells[(header as HTMLTableCellElement).cellIndex]).toHaveAttribute('title',pseudonym);
      expect(within(table).queryByText(clearTemporary)).not.toBeInTheDocument();
      expect(within(table).getAllByText(clearSubscriber)).not.toHaveLength(0);
    } finally { payloads['/sessions/s1/identities']=previous; }
  });
  it('2.10.2 shows declared outcomes without using a session state as an outcome', async()=>{
    const previous = payloads['/sessions/filter'];
    payloads['/sessions/filter'] = [
      {...session, result:'SUCCESS'},
      {...session, session_id:'s2', result:'FAILURE'},
      {...session, session_id:'s3', result:'INCOMPLETE'},
      {...session, session_id:'s4', state:'ACTIVE'},
    ];
    try {
      open('sessions');
      fireEvent.click(screen.getByRole('button',{name:'Afficher toutes les sessions'}));
      const header = await screen.findByRole('columnheader',{name:'Résultat'}) as HTMLTableCellElement;
      const table = header.closest('table')!;
      await waitFor(()=>expect(Array.from(table.tBodies[0]!.rows,row=>row.cells[header.cellIndex]?.textContent)).toEqual([
        'SUCCESS','FAILED','PARTIAL','—',
      ]));
    } finally { payloads['/sessions/filter']=previous; }
  });
  it('2.9.6 offers the main column list in query mode, served columns active and the others greyed', async()=>{
    open('sessions'); fireEvent.click(newQueryButton()); await executeQuery();
    await screen.findAllByText('Registration Accept');
    // 2.9.6 (cœur #13 7405300148) — la vue xDR par défaut, dans l'ordre ; les colonnes non servies sont visibles, « à venir ».
    const headers=screen.getAllByRole('columnheader').map(header=>header.textContent||'');
    const at=(text: string)=>headers.findIndex(header=>header.startsWith(text));
    expect(at('Début UTC')).toBeGreaterThanOrEqual(0);
    expect(at('Début UTC')).toBeLessThan(at('Type de session'));
    expect(at('Type de session')).toBeLessThan(at('Résultat'));
    expect(at('Résultat')).toBeLessThan(at('MSISDN'));
    expect(at('Cellule')).toBeLessThan(at('Durée'));
    expect(at('Durée')).toBeLessThan(at('Volume DL / UL'));
    expect(headers[at('Type de session')]).toContain('à venir');
    expect(headers[at('Cellule')]).not.toContain('à venir');
    // L'ancien panneau est fusionné dans « Colonnes » : la vue xDR y a sa catégorie, chaque colonne une seule fois.
    fireEvent.click(screen.getByRole('button',{name:'Colonnes'}));
    const xdr=await screen.findByRole('region',{name:'xDR'});
    expect(within(xdr).getByRole('checkbox',{name:'Type de session'})).toBeChecked();
    expect(xdr).toHaveTextContent('à venir');
    expect(within(xdr).getByRole('button',{name:'Figer Type de session'})).toHaveAttribute('aria-pressed','false');
    expect(within(xdr).queryByRole('checkbox',{name:'Résultat'})).not.toBeInTheDocument();
    expect(screen.getAllByRole('checkbox',{name:'MSISDN / GPSI'})).toHaveLength(1);
    fireEvent.click(within(xdr).getByRole('checkbox',{name:'Type de session'}));
    await waitFor(()=>expect(screen.getAllByRole('columnheader').some(header=>(header.textContent||'').startsWith('Type de session'))).toBe(false));
  },15000);
  it('2.9.8 shows the interfaces of each session with their event counts, and filters by interface', async()=>{
    const previousFilter=payloads['/sessions/filter'];
    payloads['/sessions/filter']=[
      {...session,session_id:'s1',interface_events:[{name:'N2',events:3},{name:'N3',events:2}]},
      {...session,session_id:'s2',ue_pseudonym:'ue-two',interface_events:[{name:'N2',events:1},{name:'N4',events:1}]},
    ];
    try {
      open('sessions'); fireEvent.click(newQueryButton()); await executeQuery();
      expect(await screen.findByTitle('N2: NGAP · 3 events')).toBeInTheDocument();
      const headers=screen.getAllByRole('columnheader').map(header=>header.textContent||'');
      const at=(text: string)=>headers.findIndex(header=>header.startsWith(text));
      expect(at('Interfaces impliquées')).toBe(at('RAT')+1);
      expect(screen.getByTitle('N4: PFCP · 1 events')).toBeInTheDocument();
      fireEvent.change(screen.getByRole('combobox',{name:'Filtrer par interface'}),{target:{value:'N3'}});
      fireEvent.change(screen.getByRole('combobox',{name:"Mode du filtre d'interface"}),{target:{value:'without'}});
      await waitFor(()=>expect(screen.queryByTitle('N2: NGAP · 3 events')).not.toBeInTheDocument());
      expect(screen.getByTitle('N4: PFCP · 1 events')).toBeInTheDocument();
      fireEvent.change(screen.getByRole('combobox',{name:"Mode du filtre d'interface"}),{target:{value:'via'}});
      await waitFor(()=>expect(screen.queryByTitle('N4: PFCP · 1 events')).not.toBeInTheDocument());
      expect(screen.getByTitle('N2: NGAP · 3 events')).toBeInTheDocument();
    } finally { payloads['/sessions/filter']=previousFilter; }
  },15000);
  it('2.11.3 no longer offers the old column panel or protocol columns in the actions menu', async()=>{
    open('sessions'); fireEvent.click(newQueryButton()); await executeQuery();
    await screen.findAllByText('Registration Accept');
    fireEvent.click(screen.getByTitle("Plus d'actions"));
    expect(screen.getByRole('button',{name:'Réinitialiser les colonnes'})).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Gérer les colonnes'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Ajouter une colonne de protocole'})).not.toBeInTheDocument();
  });
  it('2.9.3 restores the criteria of a saved query', async()=>{
    const previousVersion=payloads['/version']; payloads['/version']={backend_api:'2.19.1'};
    try {
      open('sessions'); fireEvent.click(newQueryButton());
      fireEvent.change(screen.getByRole('textbox',{name:'Nom de la requête'}),{target:{value:'Critères sauvegardés'}});
      fireEvent.click(screen.getByRole('tab',{name:/^Interface · Protocole · Message/}));
      fireEvent.click((await screen.findAllByRole('button',{name:/^TEST\.Message/}))[0]!);
      fireEvent.click(await screen.findByRole('button',{name:/test\/cause/}));
      fireEvent.click(await screen.findByRole('checkbox',{name:'test/cause = ok'}));
      expectReadyQuery();
    fireEvent.click(screen.getByRole('button',{name:'Enregistrer'}));
      fireEvent.click(screen.getByTitle('Requêtes')); await screen.findAllByText('Critères sauvegardés');
      // Bibliothèque v3 (7295331) : « Modifier » est dans le menu d'actions de la ligne.
      fireEvent.keyDown(screen.getByRole('button',{name:'Actions pour Critères sauvegardés'}),{key:'ArrowDown'});
      fireEvent.click(await screen.findByRole('menuitem',{name:'Modifier'}));
      // Second commit de Sadok (7295331) : la carte « Critères retenus » est supprimée
      // (étape 3 répétable). Le critère restauré se prouve par le corps de la requête relancée.
      expect(await screen.findByDisplayValue('Critères sauvegardés')).toBeInTheDocument();
      const before=fetcher.mock.calls.length;
      await executeQuery();
      await waitFor(()=>expect(fetcher.mock.calls.slice(before).some(([url,options])=>String(url)==='/api/v1/sessions/filter'&&options?.method==='POST'&&JSON.parse(String(options?.body)).limit===100)).toBe(true));
      const rerun=fetcher.mock.calls.slice(before).find(([url,options])=>String(url)==='/api/v1/sessions/filter'&&options?.method==='POST'&&JSON.parse(String(options?.body)).limit===100);
      expect(JSON.parse(String(rerun?.[1]?.body))).toEqual(expect.objectContaining({criteria:[expect.objectContaining({interface:'N2',protocol:'NGAP',message:'TEST.Message',param_path:'test/cause',value:'ok'})]}));
    } finally { payloads['/version']=previousVersion; }
  },15000);
  it('2.9.3 turns an IMSI identity criterion into the real identity filter body', async()=>{
    open('sessions'); fireEvent.click(newQueryButton());
    fireEvent.click(screen.getByRole('tab',{name:/^Identité abonné/}));
    fireEvent.change(screen.getByRole('textbox',{name:'Valeur IMSI / SUPI'}),{target:{value:clearSubscriber}});
    fireEvent.click(screen.getByRole('button',{name:'Ajouter'}));
    await executeQuery();
    await waitFor(()=>expect(fetcher.mock.calls.some(([url,options])=>String(url)==='/api/v1/sessions/filter' && options?.method==='POST' && JSON.parse(String(options?.body)).limit===100)).toBe(true));
    const request=fetcher.mock.calls.find(([url,options])=>String(url)==='/api/v1/sessions/filter' && options?.method==='POST' && JSON.parse(String(options?.body)).limit===100);
    expect(JSON.parse(String(request?.[1]?.body))).toEqual(expect.objectContaining({search:clearSubscriber,technologies:['5G SA'],limit:100}));
    // L'identité saisie ne part jamais dans une URL.
    expect(fetcher.mock.calls.some(([url])=>String(url).includes(clearSubscriber))).toBe(false);
  });
  it('loads clear identities only for the visible operator page', async()=>{
    open('sessions'); fireEvent.click(screen.getByRole('button',{name:'Afficher toutes les sessions'}));
    expect((await screen.findAllByText(clearSubscriber)).length).toBeGreaterThan(0);
    const calls=fetcher.mock.calls.filter(([url])=>String(url).endsWith('/sessions/s1/identities'));
    expect(calls).toHaveLength(1);
    const panel=screen.getByRole('complementary',{name:'Décodage'});
    fireEvent.click(within(panel).getByRole('button',{name:'UE Info'}));
    expect(await within(panel).findByText(clearTemporary)).toBeInTheDocument();
  });
  it('loads callflow and identities lazily for only the opened session', async()=>{
    const previousSessions=payloads['/sessions']; const previousFilter=payloads['/sessions/filter'];
    const second={...session,session_id:'s2',anchor_capture_id:'c2',first_packet_number:46,ue_pseudonym:'ue-second'};
    payloads['/sessions']=[session,second]; payloads['/sessions/filter']=[session,second];
    try {
      open('sessions'); fireEvent.click(screen.getByRole('button',{name:'Afficher toutes les sessions'}));
      await screen.findAllByText('ue-second');
      await waitFor(()=>expect(fetcher.mock.calls.some(([url])=>String(url).includes('/sessions/s1/callflow?'))).toBe(true));
      expect(fetcher.mock.calls.some(([url])=>String(url).includes('/sessions/s2/callflow?'))).toBe(false);
      expect(fetcher.mock.calls.some(([url])=>String(url).endsWith('/sessions/s2/identities'))).toBe(false);
    } finally { payloads['/sessions']=previousSessions; payloads['/sessions/filter']=previousFilter; }
  });
  it('keeps identities directly accessible without deriving access from auth/me', async()=>{
    const previous=payloads['/auth/me']; payloads['/auth/me']={role:'viewer'};
    try {
      open('sessions'); fireEvent.click(screen.getByRole('button',{name:'Afficher toutes les sessions'}));
      expect((await screen.findAllByText(clearSubscriber)).length).toBeGreaterThan(0);
      expect(fetcher.mock.calls.some(([url])=>String(url).includes('/sessions/s1/identities'))).toBe(true);
      expect(screen.queryByText('connexion requise')).not.toBeInTheDocument();
    } finally { payloads['/auth/me']=previous; }
  });
  it('Analyzer can display every session with an unfiltered request', async()=>{
    open('sessions'); fireEvent.click(screen.getByRole('button',{name:'Afficher toutes les sessions'}));
    await screen.findAllByText('ue-test');
    const request=fetcher.mock.calls.find(([url,options])=>String(url)==='/api/v1/sessions/filter' && options?.method==='POST');
    expect(request).toBeDefined();
    expect(JSON.parse(String(request?.[1]?.body))).toEqual({ limit: 100 }); // 2.5.1 — pagination, aucun filtre
    expect(screen.getAllByText('Toutes les sessions').length).toBeGreaterThan(0);
    expect(screen.queryByRole('checkbox',{name:'Démo'})).not.toBeInTheDocument(); // demo removed
  });
  it('2.14.0 — column filters refine the whole result without changing the query, and a cell value applies as a filter', async()=>{
    const base=payloads['/sessions/filter'];
    payloads['/sessions/filter']=[{...session,session_id:'s1',technology:'5G SA',result:'SUCCESS',message_count:3},{...session,session_id:'s2',technology:'LTE',result:'FAILURE',message_count:9,ue_pseudonym:'ue-lte'},{...session,session_id:'s3',technology:'LTE',result:'SUCCESS',message_count:12,ue_pseudonym:'ue-lte-2'}];
    try {
      open('sessions'); fireEvent.click(screen.getByRole('button',{name:'Afficher toutes les sessions'}));
      await screen.findAllByText('ue-lte');
      const rowCount=()=>document.querySelectorAll('tr.polaris-session-row').length;
      expect(rowCount()).toBe(3);
      expect(screen.queryByRole('group',{name:'Filtres actifs'})).toBeNull();
      const requests=()=>fetcher.mock.calls.filter(([url,options])=>String(url)==='/api/v1/sessions/filter'&&options?.method==='POST').length;
      const before=requests();
      // Depuis une cellule : la valeur complète devient le filtre de sa colonne.
      const lteCell=screen.getAllByRole('cell').find(cell=>cell.textContent?.startsWith('LTE'));
      fireEvent.click(within(lteCell as HTMLElement).getByRole('button',{name:'Appliquer comme filtre'}));
      const strip=await screen.findByRole('group',{name:'Filtres actifs'});
      expect(strip).toHaveTextContent('RAT = LTE');
      await waitFor(()=>expect(rowCount()).toBe(2));
      expect(document.querySelector('.analyzer-session-summary summary')).toHaveTextContent('2 / 3');
      // Un second filtre sur une autre colonne se combine en ET.
      const failed=screen.getAllByRole('cell').find(cell=>cell.textContent?.includes('FAILED'));
      fireEvent.click(within(failed as HTMLElement).getByRole('button',{name:'Appliquer comme filtre'}));
      await waitFor(()=>expect(rowCount()).toBe(1));
      expect(strip).toHaveTextContent('Résultat = Échec');
      expect(document.querySelector('.analyzer-session-summary summary')).toHaveTextContent('1 / 3');
      // La requête d'origine n'est pas rejouée ni modifiée par un filtre de colonne standard.
      expect(requests()).toBe(before);
      fireEvent.click(within(strip).getByRole('button',{name:/^Retirer le filtre RAT/}));
      await waitFor(()=>expect(rowCount()).toBe(1));
      fireEvent.click(within(strip).getByRole('button',{name:'Tout effacer'}));
      await waitFor(()=>expect(rowCount()).toBe(3));
      expect(screen.queryByRole('group',{name:'Filtres actifs'})).toBeNull();
    } finally { payloads['/sessions/filter']=base; }
  },10000);
  it('2.11.3 takes over the old column panel choices, pins from « Colonnes » and restores defaults', async()=>{
    localStorage.setItem('polaris-session-column-layout',JSON.stringify({order:[],pinned:['start','sub','rat'],hidden:[]}));
    localStorage.setItem('polaris-grid-hidden-cols',JSON.stringify(['cause']));
    try {
      open('sessions'); fireEvent.click(screen.getByRole('button',{name:'Afficher toutes les sessions'}));
      await screen.findAllByText('ue-test');
      // Les choix de l'ancien panneau sont repris, puis ses clés effacées.
      expect(screen.queryByRole('columnheader',{name:'Cause'})).not.toBeInTheDocument();
      expect(localStorage.getItem('polaris-session-column-layout')).toBeNull();
      expect(localStorage.getItem('polaris-grid-hidden-cols')).toBeNull();
      const order=()=>screen.getAllByRole('columnheader').map(header=>header.getAttribute('aria-label'));
      expect(order().slice(0,3)).toEqual(['Début UTC','Abonné','RAT']);
      fireEvent.click(screen.getByRole('button',{name:'Colonnes'}));
      // 2.9.1 (W4, cœur #13 7390174712) — colonne « Session » toujours obligatoire.
      expect(await screen.findByRole('checkbox',{name:'Session'})).toBeDisabled();
      expect(screen.getByRole('checkbox',{name:'Cause'})).not.toBeChecked();
      expect(screen.getByRole('button',{name:'Libérer RAT'})).toHaveAttribute('aria-pressed','true');
      fireEvent.click(screen.getByRole('button',{name:'Libérer RAT'}));
      await waitFor(()=>expect(order().slice(0,3)).not.toContain('RAT'));
      const last=order().at(-1);
      fireEvent.click(screen.getByRole('button',{name:`Figer ${last}`}));
      await waitFor(()=>expect(order()[2]).toBe(last));
      fireEvent.click(screen.getByRole('button',{name:'Par défaut'}));
      await waitFor(()=>expect(screen.getByRole('columnheader',{name:'Cause'})).toBeInTheDocument());
      expect(order().slice(0,2)).toEqual(['Début UTC','Abonné']);
      expect(order()[2]).not.toBe(last);
    } finally { localStorage.removeItem('polaris-session-column-layout'); localStorage.removeItem('polaris-grid-hidden-cols'); localStorage.removeItem('polaris-session-column-visibility'); }
  });
  it('2.9.1 (W4) — one session identifier column, no separate Session ID column (cœur #13 7390174712)', async()=>{
    open('sessions'); fireEvent.click(screen.getByRole('button',{name:'Afficher toutes les sessions'}));
    await screen.findAllByText('ue-test');
    expect(screen.queryByRole('columnheader',{name:'Session ID'})).not.toBeInTheDocument();
    expect(screen.getAllByRole('columnheader',{name:'Session'})).toHaveLength(1);
  });
  it('keeps a session without session_id non-clickable and never requests a fallback id', async()=>{
    const previousSessions=payloads['/sessions']; const previousFilter=payloads['/sessions/filter'];
    payloads['/sessions']=[{...session,session_id:undefined}]; payloads['/sessions/filter']=[{...session,session_id:undefined}];
    try {
      open('sessions'); fireEvent.click(screen.getByRole('button',{name:'Afficher toutes les sessions'}));
      const absent=await screen.findByText('identifiant absent'); fireEvent.click(absent);
      expect(fetcher.mock.calls.some(([url])=>/\/sessions\/(row-|undefined|null)/.test(String(url)))).toBe(false);
    } finally { payloads['/sessions']=previousSessions; payloads['/sessions/filter']=previousFilter; }
  });
  it('shows the failed detail endpoint and HTTP status', async()=>{
    fetcher.mockImplementation(async (url: string) => {
      const path=url.replace('/api/v1','').split('?')[0] ?? '';
      if (path==='/sessions/s1') return new Response(JSON.stringify({error:{code:'NOT_FOUND'}}),{status:404,headers:{'Content-Type':'application/json'}});
      return new Response(JSON.stringify({data:payloads[path] ?? [],meta:{total:1}}),{headers:{'Content-Type':'application/json'}});
    });
    open('sessions'); fireEvent.click(newQueryButton()); await executeQuery();
    expect(await screen.findByRole('alert')).toHaveTextContent('Détail indisponible · /sessions/s1 · GET /sessions/s1 · HTTP 404');
  });
  it('renders repeated procedure group names without duplicate React keys', async()=>{
    const previous=payloads['/sessions/s1/callflow'];
    payloads['/sessions/s1/callflow']={events:[
      {...event,event_id:'pfcp-a',procedure_group:'PFCP Session'},
      {...event,event_id:'registration',procedure_group:'UE Registration and Context'},
      {...event,event_id:'pfcp-b',procedure_group:'PFCP Session'},
    ]};
    const consoleError=vi.spyOn(console,'error').mockImplementation(()=>{});
    try {
      open('sessions'); fireEvent.click(newQueryButton()); await executeQuery();
      await screen.findAllByText(/Registration Accept/);
      // 2.9.1 (W3) — the analysis panel is folded by default; this guard covers
      // the procedure group names it renders, so it opens it from the rail
      // (ANR2 OIRAN-POLARIS #13 7391235388, CLAUDE1 7391292735).
      fireEvent.click(screen.getByRole('button',{name:'Analyse sessions'}));
      fireEvent.click(await screen.findByRole('button',{name:/^Filtrer/}));
      expect(screen.getByRole('dialog',{name:'Filtres du Ladder'})).toBeTruthy();
      expect(await screen.findAllByRole('checkbox',{name:'PFCP Session'})).toHaveLength(1);
      expect(screen.getByRole('complementary',{name:'Analyse sessions'})).toBeTruthy();
      expect(consoleError.mock.calls.flat().join(' ')).not.toContain('same key');
    } finally { payloads['/sessions/s1/callflow']=previous; consoleError.mockRestore(); }
  });
  function openNodesAsAdministrator() {
    const handler = fetcher.getMockImplementation();
    fetcher.mockImplementation(async (url:string,options?:RequestInit)=>{
      if(url==='/api/v1/auth/me') return new Response(JSON.stringify({data:{role:'administrator',authenticated:true}}),{headers:{'Content-Type':'application/json'}});
      if (!handler) throw new Error("Missing fetch implementation");
      return handler(url,options);
    });
    return open('nodes');
  }
  it('Nodes uses probes and server version; capture actions remain directly available', async()=>{
    openNodesAsAdministrator(); await screen.findByText('lab-probe'); expect(screen.getByText('probe-test')).toBeInTheDocument();
    // 2.9.3 (ANR2 OIRAN-POLARIS #13 7395428146) — second commit de Sadok : le statut est
    // dans la navigation et n'affiche son libellé que s'il porte une information
    // (connexion en cours ou en erreur) ; connecté, l'état se lit dans l'info-bulle du contrôle.
    expect(await screen.findAllByTitle('POLARIS connecté')).not.toHaveLength(0);
    expect(screen.getByRole('button',{name:'Ajouter une sonde'})).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Déploiements'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('lab-probe'));
    fireEvent.click(await screen.findByRole('tab',{name:'Actions'}));
    await screen.findByRole('textbox',{name:'Cible de capture'}); expect(screen.getByRole('textbox',{name:'Cible de capture'})).toBeEnabled();
    expect(screen.getByRole('button',{name:'Valider la capture'})).toBeEnabled();
    expect(screen.getByRole('button',{name:'Démarrer la capture'})).toBeEnabled();
    expect(screen.getByRole('button',{name:'Arrêter la capture'})).toBeEnabled();
  });
  it('shows a neutral inline error when the server refuses a capture action', async()=>{
    fetcher.mockImplementation(async (url: string, options: RequestInit = {}) => {
      const path=url.replace('/api/v1','').split('?')[0] ?? '';
      if(path==='/captures/validate' && options?.method==='POST') return new Response(JSON.stringify({error:{code:'FORBIDDEN'}}),{status:403,headers:{'Content-Type':'application/json'}});
      return new Response(JSON.stringify({data:payloads[path] ?? [],meta:{total:1}}),{headers:{'Content-Type':'application/json'}});
    });
    const browserAlert=vi.spyOn(window,'alert').mockImplementation(()=>{});
    openNodesAsAdministrator(); fireEvent.click(await screen.findByText('lab-probe')); fireEvent.click(await screen.findByRole('tab',{name:'Actions'}));
    fireEvent.click(await screen.findByRole('button',{name:'Valider la capture'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Action refusée par le serveur (HTTP 403)');
    expect(browserAlert).not.toHaveBeenCalled();
    browserAlert.mockRestore();
  });
  it('registers a probe with the published OIRAN payload', async()=>{
    openNodesAsAdministrator();
    fireEvent.click(await screen.findByRole('button',{name:'Ajouter une sonde'}));
    fireEvent.change(screen.getByLabelText('Nom de la sonde'),{target:{value:'Lab vProbe Site A'}});
    fireEvent.change(screen.getByLabelText('Serveur ou namespace'),{target:{value:'namespace.container.local'}});
    fireEvent.change(screen.getByLabelText('Adresse de gestion'),{target:{value:'10.77.0.1'}});
    fireEvent.change(screen.getByLabelText('Site de la sonde'),{target:{value:'Lab A'}});
    fireEvent.click(screen.getByRole('button',{name:'Enregistrer la sonde'}));
    await waitFor(()=>expect(fetcher.mock.calls.some(([url,options])=>String(url)==='/api/v1/probes' && options?.method==='POST')).toBe(true));
    const request=fetcher.mock.calls.find(([url,options])=>String(url)==='/api/v1/probes' && options?.method==='POST');
    expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({probe_id:'vprobe-lab-vprobe-site-a',probe_type:'virtual',host:'namespace.container.local',mgmt_ip:'10.77.0.1',site:'Lab A'});
  });
  it('hides unsupported probe mutation controls in real mode', async()=>{
    openNodesAsAdministrator(); await screen.findByText('lab-probe');
    expect(screen.queryByRole('button',{name:'Actions lab-probe'})).not.toBeInTheDocument();
    expect(fetcher.mock.calls.some(([url,options])=>String(url).includes('/probes/p1')&&['PUT','DELETE'].includes(String(options?.method)))).toBe(false);
  });
  it('does not expose user or role management screens', async()=>{
    openNodesAsAdministrator();
    await screen.findByRole('tab',{name:'Node Manager'});
    expect(screen.queryByRole('tab',{name:'Users & Roles'})).not.toBeInTheDocument();
    expect(fetcher.mock.calls.some(([url])=>/\/api\/v1\/(users|roles)(?:\?|$)/.test(String(url)))).toBe(false);
  });
  // 2.10.101 (demande Sadok, ANR2 OIRAN-POLARIS #14 7543702237) — bilan, un seul bouton, envoi mesuré.
  const cellReferenceFetch=(dryRun:Record<string,unknown>,imported?:Record<string,unknown>)=>async (url:string,options:RequestInit={})=>{
    if(String(url).includes('/cell-reference?dry_run=true')) return new Response(JSON.stringify({data:dryRun,meta:{}}),{headers:{'Content-Type':'application/json'}});
    if(imported&&/\/cell-reference(\?skip_invalid=true)?$/.test(String(url))&&options.method==='POST') return new Response(JSON.stringify({data:imported,meta:{}}),{status:201,headers:{'Content-Type':'application/json'}});
    const path=String(url).replace('/api/v1','').split('?')[0]??'';
    return new Response(JSON.stringify({data:payloads[path]??[],meta:{total:1}}),{headers:{'Content-Type':'application/json'}});
  };
  const chooseCsv=(csv='technology,mcc,mnc\n')=>{
    const file=new File([csv],'cells.csv',{type:'text/csv'});
    fireEvent.change(screen.getByLabelText('Fichier CSV du référentiel'),{target:{files:[file]}});
    return file;
  };
  it('shows the cell-reference summary instead of row tables and refuses a file over the limit (1 GiB fallback)', async()=>{
    fetcher.mockImplementation(cellReferenceFetch({valid_rows:2500,errors:[],snapshot_id:'snapshot-test',cells_by_technology:{'5G':2500},preview:[{technology:'5G',mcc:'001',mnc:'01',gnb_id:100,nci:1638407,cell_id:7,latitude:48.1,longitude:2.1,vendor:'VendorA'}]}));
    openNodesAsAdministrator(); fireEvent.click(await screen.findByRole('tab',{name:'Référentiel cellules'}));
    expect(screen.getByText(/maximum 1 Go/)).toBeInTheDocument();
    chooseCsv();
    expect(await screen.findByText('Cellules prêtes à importer')).toBeInTheDocument();
    expect(screen.getByText('2500')).toBeInTheDocument();
    expect(screen.queryByText('VendorA')).toBeNull();
    expect(screen.queryByText('1638407')).toBeNull();
    expect(screen.getByRole('button',{name:'Valider l’import'})).toBeEnabled();
    const dryRun=fetcher.mock.calls.find(([url])=>String(url).includes('dry_run=true'));
    expect(dryRun?.[1]?.headers).toMatchObject({'Content-Type':'text/csv'});
    const large=new File(['x'],'large.csv',{type:'text/csv'}); Object.defineProperty(large,'size',{value:1024*1024*1024+1});
    const calls=fetcher.mock.calls.length;
    fireEvent.change(screen.getByLabelText('Fichier CSV du référentiel'),{target:{files:[large]}});
    expect(await screen.findByText('Fichier trop volumineux : maximum 1 Go.')).toBeInTheDocument();
    expect(fetcher.mock.calls.slice(calls).some(([url])=>String(url).includes('/cell-reference?dry_run'))).toBe(false);
  });
  it('reads the cell-reference size limit served by the Analyzer (max_csv_bytes, 2.10.97)', async()=>{
    fetcher.mockImplementation(async (url:string)=>{
      const path=String(url).replace('/api/v1','').split('?')[0]??'';
      const data=path==='/cell-reference'?{active_snapshot_id:null,snapshots:[],max_csv_bytes:50*1024*1024}:payloads[path]??[];
      return new Response(JSON.stringify({data,meta:{total:1}}),{headers:{'Content-Type':'application/json'}});
    });
    openNodesAsAdministrator(); fireEvent.click(await screen.findByRole('tab',{name:'Référentiel cellules'}));
    expect(await screen.findByText(/maximum 50 Mo/)).toBeInTheDocument();
    const large=new File(['x'],'large.csv',{type:'text/csv'}); Object.defineProperty(large,'size',{value:50*1024*1024+1});
    fireEvent.change(screen.getByLabelText('Fichier CSV du référentiel'),{target:{files:[large]}});
    expect(await screen.findByText('Fichier trop volumineux : maximum 50 Mo.')).toBeInTheDocument();
  });
  it('shows the cell-reference error total by code when nothing is importable and keeps choosing another file possible', async()=>{
    fetcher.mockImplementation(cellReferenceFetch({valid_rows:0,errors:[{line:1,column:'site_name',code:'UNKNOWN_COLUMN',message:'unknown column'}],error_count:4321,errors_truncated:true,snapshot_id:'snapshot-test',cells_by_technology:{},preview:[]}));
    openNodesAsAdministrator(); fireEvent.click(await screen.findByRole('tab',{name:'Référentiel cellules'}));
    chooseCsv();
    expect(await screen.findByText('4321')).toBeInTheDocument();
    expect(screen.getByText('UNKNOWN_COLUMN : 1',{exact:false})).toBeInTheDocument();
    expect(screen.getByText(/sur les 1 premières/)).toBeInTheDocument();
    expect(screen.queryByText('unknown column')).toBeNull();
    expect(screen.getByText('Aucune cellule importable : choisissez un autre fichier.')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Valider l’import'})).toBeNull();
    expect(screen.getByLabelText('Fichier CSV du référentiel')).toBeEnabled();
  });
  it('imports a clean cell-reference file with the single « Valider l’import » button, all or nothing', async()=>{
    fetcher.mockImplementation(cellReferenceFetch({valid_rows:2,errors:[],error_count:0,error_counts:{},duplicates_ignored:0,rows_skipped:0,conflicts_excluded:0,snapshot_id:'snapshot-test',cells_by_technology:{'5G':1,LTE:1},preview:[]},{snapshot_id:'snapshot-test',cell_count:2,cells_by_technology:{'5G':1,LTE:1},duplicates_ignored:0,rows_skipped:0,conflicts_excluded:0}));
    openNodesAsAdministrator(); fireEvent.click(await screen.findByRole('tab',{name:'Référentiel cellules'}));
    const file=chooseCsv();
    fireEvent.click(await screen.findByRole('button',{name:'Valider l’import'}));
    expect(await screen.findByText('Cellules importées')).toBeInTheDocument();
    expect(screen.getByText('Snapshot importé. Activez-le dans la liste ci-dessous.')).toBeInTheDocument();
    expect(screen.queryByText('Cellules prêtes à importer')).toBeNull();
    expect(screen.queryByRole('button',{name:'Valider l’import'})).toBeNull();
    const imported=fetcher.mock.calls.find(([url,options])=>/\/cell-reference$/.test(String(url))&&(options as RequestInit|undefined)?.method==='POST');
    expect(imported?.[1]?.body).toBe(file);
    expect(fetcher.mock.calls.some(([url])=>String(url).includes('skip_invalid'))).toBe(false);
  });
  it('imports only the valid cell-reference rows with the same button when there are errors, the excluded count shown before the click', async()=>{
    const counters={duplicates_ignored:6,rows_skipped:8030,conflicts_excluded:4};
    fetcher.mockImplementation(cellReferenceFetch({valid_rows:2,errors:[{line:5,column:'row',code:'MISSING_FIELD',message:'row has the wrong number of columns'}],error_count:8032,error_counts:{MISSING_FIELD:8027,BAD_TEXT:3,CONFLICTING_CELL:2},...counters,snapshot_id:'snapshot-test',cells_by_technology:{'5G':1,LTE:1},preview:[]},{snapshot_id:'snapshot-test',cell_count:2,cells_by_technology:{'5G':1,LTE:1},...counters,error_counts:{MISSING_FIELD:8027,BAD_TEXT:3,CONFLICTING_CELL:2}}));
    openNodesAsAdministrator(); fireEvent.click(await screen.findByRole('tab',{name:'Référentiel cellules'}));
    const file=chooseCsv();
    expect(await screen.findByText('8034 lignes écartées (erreurs et conflits) ne seront pas importées ; 2 cellules seront importées.')).toBeInTheDocument();
    expect(screen.getByText('BAD_TEXT : 3 · CONFLICTING_CELL : 2 · MISSING_FIELD : 8027')).toBeInTheDocument();
    for(const label of ['Doublons ignorés','Lignes écartées','Conflits exclus']) expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByText('row has the wrong number of columns')).toBeNull();
    expect(screen.getAllByRole('button',{name:/Valider|Importer|Confirmer/})).toHaveLength(1);
    fireEvent.click(screen.getByRole('button',{name:'Valider l’import'}));
    expect(await screen.findByText('Cellules importées')).toBeInTheDocument();
    const imported=fetcher.mock.calls.find(([url,options])=>String(url).includes('/cell-reference?skip_invalid=true')&&(options as RequestInit|undefined)?.method==='POST');
    expect(imported?.[1]?.body).toBe(file);
    expect(fetcher.mock.calls.some(([url,options])=>/\/cell-reference$/.test(String(url))&&(options as RequestInit|undefined)?.method==='POST')).toBe(false);
  });
  it('does not offer to import a file with errors to an Analyzer without skip_invalid (no rows_skipped served)', async()=>{
    fetcher.mockImplementation(cellReferenceFetch({valid_rows:2,errors:[{line:3,column:'nci/eci',code:'DUPLICATE_CELL',message:'cell already appears in this snapshot'}],error_count:1,snapshot_id:'snapshot-test',cells_by_technology:{'5G':2},preview:[]}));
    openNodesAsAdministrator(); fireEvent.click(await screen.findByRole('tab',{name:'Référentiel cellules'}));
    chooseCsv();
    expect(await screen.findByText(/l’Analyzer servi ne sait pas importer les seules lignes valides/)).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Valider l’import'})).toBeNull();
    expect(screen.queryByText('Doublons ignorés')).toBeNull();
  });
  it('measures the cell-reference upload on the bytes sent, then waits for the server without a made-up percentage', async()=>{
    let releaseUpload=()=>{}; xhrUploadGate=new Promise<void>(resolve=>{releaseUpload=resolve;});
    let answer=(_response:Response)=>{}; const pending=new Promise<Response>(resolve=>{answer=resolve;});
    fetcher.mockImplementation(async (url:string)=>{
      if(String(url).includes('/cell-reference?dry_run=true')) return pending;
      const path=String(url).replace('/api/v1','').split('?')[0]??'';
      return new Response(JSON.stringify({data:payloads[path]??[],meta:{total:1}}),{headers:{'Content-Type':'application/json'}});
    });
    openNodesAsAdministrator(); fireEvent.click(await screen.findByRole('tab',{name:'Référentiel cellules'}));
    chooseCsv('technology,mcc,mnc,gnb_id\n');
    const bar=await screen.findByRole('progressbar',{name:'Envoi du CSV'});
    expect(bar).toHaveAttribute('aria-valuenow','50');
    expect(screen.getByText('50 %')).toBeInTheDocument();
    releaseUpload();
    expect(await screen.findByText('Validation en cours')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
    answer(new Response(JSON.stringify({data:{valid_rows:1,errors:[],error_count:0,snapshot_id:'snapshot-test',cells_by_technology:{'5G':1},preview:[]},meta:{}}),{headers:{'Content-Type':'application/json'}}));
    expect(await screen.findByText('Cellules prêtes à importer')).toBeInTheDocument();
    expect(screen.queryByText('Validation en cours')).toBeNull();
  });
  it('keeps POLARIS connected when only probes fails and names the failing endpoint', async()=>{
    fetcher.mockImplementation(async (url: string) => {
      const path=url.replace('/api/v1','').split('?')[0] ?? '';
      if(path==='/probes') return new Response(JSON.stringify({error:{code:'UPSTREAM'}}),{status:502,headers:{'Content-Type':'application/json'}});
      return new Response(JSON.stringify({data:payloads[path] ?? [],meta:{total:1}}),{headers:{'Content-Type':'application/json'}});
    });
    openNodesAsAdministrator();
    // 2.9.3 (ANR2 OIRAN-POLARIS #13 7395428146) — second commit de Sadok : le statut est
    // dans la navigation et n'affiche son libellé que s'il porte une information
    // (connexion en cours ou en erreur) ; connecté, l'état se lit dans l'info-bulle du contrôle.
    expect(await screen.findAllByTitle('POLARIS connecté')).not.toHaveLength(0);
    expect(await screen.findAllByText(/GET \/api\/v1\/probes → HTTP 502/)).not.toHaveLength(0);
  });
  it('adds then removes a fictive interface through the Administration contract', async()=>{
    let interfaces=[...(payloads['/interfaces'] as Array<Record<string,unknown>>)];
    fetcher.mockImplementation(async (url: string, options: RequestInit = {}) => {
      const path=url.replace('/api/v1','').split('?')[0] ?? '';
      if (path==='/interfaces' && options?.method==='POST') {
        const body=JSON.parse(String(options?.body)); interfaces=[...interfaces,body];
        return new Response(JSON.stringify({data:body,meta:{}}),{headers:{'Content-Type':'application/json'}});
      }
      if (path==='/interfaces/TEST-FICTIVE' && options?.method==='DELETE') {
        interfaces=interfaces.filter(row=>row['name']!=='TEST-FICTIVE');
        return new Response(JSON.stringify({data:{deleted:true},meta:{}}),{headers:{'Content-Type':'application/json'}});
      }
      const data=path==='/interfaces'?interfaces:payloads[path] ?? [];
      return new Response(JSON.stringify({data,meta:{total:Array.isArray(data)?data.length:1}}),{headers:{'Content-Type':'application/json'}});
    });
    openNodesAsAdministrator();
    fireEvent.click(await screen.findByText('lab-probe'));
    fireEvent.click(await screen.findByRole('tab',{name:'Live Capture'}));
    fireEvent.click(await screen.findByRole('button',{name:'Ajouter une interface'}));
    fireEvent.change(screen.getByLabelText('Nom logique (N2, S1-MME, IMS…)'),{target:{value:'TEST-FICTIVE'}});
    fireEvent.change(screen.getByLabelText('Bridge ou NIC'),{target:{value:'br-fictive'}});
    fireEvent.change(screen.getByLabelText('Filtre BPF'),{target:{value:'udp port 9'}});
    fireEvent.change(screen.getByLabelText('Protocole attendu'),{target:{value:'TEST'}});
    fireEvent.click(screen.getByRole('button',{name:'Confirmer'}));
    const fictive=await screen.findByText('TEST-FICTIVE: TEST');
    fireEvent.click(within(fictive.closest('tr')!).getByRole('button',{name:'Supprimer'}));
    const removalDialog=screen.getByRole('dialog');
    fireEvent.change(within(removalDialog).getByLabelText('Tapez TEST-FICTIVE'),{target:{value:'TEST-FICTIVE'}});
    fireEvent.click(within(removalDialog).getByRole('button',{name:'Supprimer'}));
    await waitFor(()=>expect(screen.queryByText('TEST-FICTIVE: TEST')).not.toBeInTheDocument());
    const post=fetcher.mock.calls.find(([url,options])=>String(url)==='/api/v1/interfaces' && options?.method==='POST');
    const remove=fetcher.mock.calls.find(([url,options])=>String(url)==='/api/v1/interfaces/TEST-FICTIVE' && options?.method==='DELETE');
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({name:'TEST-FICTIVE',device:'br-fictive',bpf_filter:'udp port 9',protocol:'TEST'});
    expect(JSON.parse(String(remove?.[1]?.body))).toEqual({confirmation:'TEST-FICTIVE',preserve_segments:true});
  });
  it('keeps Probe Health out of the standard user KPI catalogue', async()=>{
    open('kpi');
    expect(await screen.findByRole('heading',{name:'Sessions observées'})).toBeInTheDocument();
    expect(screen.queryByText('Probe Health')).not.toBeInTheDocument();
    expect(screen.queryByText('50.0 %')).not.toBeInTheDocument();
  });
  it('Display KPI creates a new unconfigured graph and requests nothing before OK', async()=>{
    open('kpi');
    expect(await screen.findByRole('heading',{name:'Sessions observées'})).toBeInTheDocument();
    const requested=()=>fetcher.mock.calls.filter(([url])=>String(url).includes('kpi=kpi.sessions.failed')).length;
    fireEvent.keyDown(screen.getAllByRole('button',{name:'Actions Sessions en échec'})[0]!,{key:'Enter'});
    fireEvent.click(await screen.findByRole('menuitem',{name:'Afficher le KPI'}));
    // The graph and its settings panel both carry the KPI name as title.
    expect(await screen.findAllByRole('heading',{name:'Sessions en échec',level:3})).toHaveLength(2);
    expect(screen.getByRole('heading',{name:'Sessions observées'})).toBeInTheDocument();
    expect(screen.getByText('2 graphiques')).toBeInTheDocument();
    expect(screen.getByText('Configurez les paramètres du KPI.')).toBeInTheDocument();
    const settings=screen.getByRole('complementary',{name:'Réglages du graphique'});
    expect(within(settings).getByRole('button',{name:'Données'})).toHaveAttribute('aria-pressed','true');
    expect(within(settings).queryByRole('button',{name:'Appliquer'})).not.toBeInTheDocument();
    await new Promise(resolve=>setTimeout(resolve,50));
    expect(requested()).toBe(0);
    fireEvent.click(within(settings).getByRole('button',{name:'OK'}));
    await waitFor(()=>expect(requested()).toBeGreaterThan(0));
    expect(screen.queryByText('Configurez les paramètres du KPI.')).not.toBeInTheDocument();
    expect(within(screen.getByRole('complementary',{name:'Réglages du graphique'})).getByRole('button',{name:'Appliquer'})).toBeInTheDocument();
    // A second Display KPI cancelled before OK removes only the new graph.
    fireEvent.keyDown(screen.getAllByRole('button',{name:'Actions Sessions en échec'})[0]!,{key:'Enter'});
    fireEvent.click(await screen.findByRole('menuitem',{name:'Afficher le KPI'}));
    expect(await screen.findByText('3 graphiques')).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('complementary',{name:'Réglages du graphique'})).getByRole('button',{name:'Annuler'}));
    expect(await screen.findByText('2 graphiques')).toBeInTheDocument();
    // Information opens the sheet without creating a graph.
    fireEvent.keyDown(screen.getAllByRole('button',{name:'Actions Sessions en échec'})[0]!,{key:'Enter'});
    fireEvent.click(await screen.findByRole('menuitem',{name:'Information'}));
    expect(await screen.findByRole('complementary',{name:'Fiche KPI'})).toBeInTheDocument();
    expect(screen.getByText('2 graphiques')).toBeInTheDocument();
  });
  it('allows verified administrators to see the existing aggregate Probe Health value', async()=>{
    const original = payloads['/auth/me'];
    payloads['/auth/me'] = {role:'administrator',authenticated:true};
    try {
      open('kpi');
      fireEvent.click(await screen.findByRole('button',{name:'Ajouter un graphique'}));
      fireEvent.click(await screen.findByRole('button', {name:/^Probe Health/}));
      fireEvent.click(screen.getByRole('button',{name:/^Dumpcap actifs/}));
      expect(await screen.findByText('50.0 %')).toBeInTheDocument();
      expect(fetcher.mock.calls.some(([url]) => String(url).startsWith('/api/v1/probes'))).toBe(false);
    } finally { payloads['/auth/me'] = original; }
  });
  it('renders actual KPI zeroes and keeps missing buckets distinct', async()=>{
    const fallback = fetcher.getMockImplementation() as (url: string, options?: RequestInit) => Promise<Response>;
    fetcher.mockImplementation((url, options) => {
      if (!String(url).startsWith('/api/v1/kpi/series?')) return fallback(url, options);
      return Promise.resolve(new Response(JSON.stringify({data:{points:[
        {t_ns:'1796392800000000000',value:0},
        {t_ns:'1796392860000000000',value:null},
      ]}}),{status:200}));
    });
    open('kpi');
    const plot=await screen.findByRole('img',{name:'Graphique multi-KPI'});
    await waitFor(()=>expect(plot.querySelectorAll('circle[r="2.75"]')).toHaveLength(1));
    expect(fetcher.mock.calls.some(([url]) => String(url).includes('kpi=kpi.sessions.total'))).toBe(true);
  });
  it('Live exposes the real trace search without enabling Demo', async()=>{
    open('live'); expect(screen.getByRole('button',{name:'Rechercher'})).toBeEnabled();
    expect(screen.getByRole('option',{name:'Pseudonyme'})).toBeInTheDocument();
  });
  it('2.6.3 — Live : une trace IMSI armée sans aucun message ne fait pas planter la page', async()=>{
    class FakeEventSource { onmessage=null; onerror=null; addEventListener(){} close(){} constructor(){} }
    vi.stubGlobal('EventSource', FakeEventSource);
    const previous=payloads['/live/traces'];
    payloads['/live/traces']={trace_id:'trace-x',armed:true,expires_at:Math.floor(Date.now()/1000)+1800,subscriber_pseudonyms:['psn-test']};
    open('live');
    const input=screen.getByPlaceholderText('UE-…');
    fireEvent.change(input,{target:{value:'001010000000201'}});
    expect((screen.getByRole('combobox',{name:'Type d’identifiant'}) as HTMLSelectElement).value).toBe('imsi');
    fireEvent.click(screen.getByRole('button',{name:'Rechercher'}));
    expect(await screen.findByText('UE Info')).toBeInTheDocument();
    expect(screen.queryByText(/PDU #1 · 5QI 9/)).not.toBeInTheDocument();
    payloads['/live/traces']=previous;
  });
  it('2.7.2 — Live : un message réel (endpoints objets) s\'affiche sans planter', async()=>{
    const listeners: Record<string,(e:{data:string,lastEventId?:string})=>void> = {};
    class FakeEventSource { onerror=null; addEventListener(k:string,f:(e:{data:string})=>void){ listeners[k]=f; } close(){} constructor(){} }
    vi.stubGlobal('EventSource', FakeEventSource);
    const previous=payloads['/live/traces'];
    payloads['/live/traces']={trace_id:'trace-y',armed:false,expires_at:Math.floor(Date.now()/1000)+1800,subscriber_pseudonyms:['psn-test']};
    open('live');
    fireEvent.change(screen.getByPlaceholderText('UE-…'),{target:{value:'001010000000201'}});
    fireEvent.click(screen.getByRole('button',{name:'Rechercher'}));
    await screen.findByText('UE Info');
    await waitFor(()=>expect(listeners['message']).toBeTypeOf('function'));
    listeners['message']!({lastEventId:'1',data:JSON.stringify({interface:'N2',protocol:'NGAP',message_name:'InitialUEMessage',direction:'UPLINK',source:{address:'10.77.21.10',network_function:'gNB'},destination:{address:'10.77.21.11',network_function:'AMF'},capture_id:'cap',packet_number:7,event_id:'e7'})});
    expect(await screen.findAllByText('InitialUEMessage')).not.toHaveLength(0);
    for (const mode of ['Lignes','Flèches']) { const b=screen.queryByRole('button',{name:mode}); if(b) fireEvent.click(b); }
    expect(screen.getAllByText('InitialUEMessage').length).toBeGreaterThan(0);
    payloads['/live/traces']=previous;
  });
  it('2.8.7 — Live conserve NAS et NGAP du même paquet et remplace une révision en place', async()=>{
    const listeners: Record<string,(e:{data:string,lastEventId?:string})=>void> = {};
    class FakeEventSource { onerror=null; addEventListener(k:string,f:(e:{data:string})=>void){ listeners[k]=f; } close(){} constructor(){} }
    vi.stubGlobal('EventSource', FakeEventSource);
    const previous=payloads['/live/traces'];
    payloads['/live/traces']={trace_id:'trace-dedup',armed:false,expires_at:Math.floor(Date.now()/1000)+1800,subscriber_pseudonyms:['psn-test']};
    const message=(overrides:Record<string,unknown>)=>({interface:'N2',protocol:'NGAP',message_name:'NGAP message',source:{network_function:'gNB'},destination:{network_function:'AMF'},capture_id:'cap',packet_number:7,revision:0,...overrides});
    try {
      open('live');
      fireEvent.change(screen.getByPlaceholderText('UE-…'),{target:{value:'001010000000201'}});
      fireEvent.click(screen.getByRole('button',{name:'Rechercher'}));
      await screen.findByText('UE Info');
      await waitFor(()=>expect(listeners['message']).toBeTypeOf('function'));
      act(()=>listeners['message']!({data:JSON.stringify(message({stable_event_key:'ngap:cap:7',event_id:'ngap-7'}))}));
      act(()=>listeners['message']!({data:JSON.stringify(message({stable_event_key:'nas:cap:7',event_id:'nas-7',protocol:'NAS-5GS',message_name:'Registration Request'}))}));
      expect(await screen.findAllByText('NGAP message')).not.toHaveLength(0);
      expect(await screen.findAllByText('Registration Request')).not.toHaveLength(0);
      fireEvent.click(screen.getByRole('button',{name:'Lignes'}));
      const nasCell=screen.getByRole('cell',{name:'Registration Request'});
      fireEvent.click(nasCell);
      await waitFor(()=>expect(screen.getAllByText('Registration Request').some((element)=>element.tagName==='B')).toBe(true));
      expect(screen.getAllByText('NGAP message').some((element)=>element.tagName==='B')).toBe(false);
      act(()=>listeners['message']!({data:JSON.stringify(message({stable_event_key:'ngap:cap:7',event_id:'ngap-7-r1',revision:1,message_name:'NGAP message revised'}))}));
      expect(await screen.findAllByText('NGAP message revised')).not.toHaveLength(0);
      expect(screen.queryByText('NGAP message')).not.toBeInTheDocument();
      expect(screen.getAllByText('Registration Request').length).toBeGreaterThan(0);
    } finally { payloads['/live/traces']=previous; }
  });
  async function openLiveDesignTrace(identities:Record<string,unknown> = {}) {
    const listeners: Record<string,(event:{data:string})=>void> = {};
    class FakeEventSource {
      addEventListener(name:string, listener:(event:{data:string})=>void) { listeners[name]=listener; }
      close() {}
    }
    vi.stubGlobal('EventSource', FakeEventSource);
    const previous=payloads['/live/traces'];
    payloads['/live/traces']={trace_id:'trace-design',armed:true,expires_at:Math.floor(Date.now()/1000)+1800,subscriber_pseudonyms:['psn-test'],identities};
    try {
      open('live');
      fireEvent.change(screen.getByPlaceholderText('UE-…'),{target:{value:'001010000000201'}});
      fireEvent.click(screen.getByRole('button',{name:'Rechercher'}));
      await waitFor(()=>expect(listeners['message']).toBeTypeOf('function'));
    } finally { payloads['/live/traces']=previous; }
    return (event:Record<string,unknown>,kind='message')=>act(()=>listeners[kind]!({data:JSON.stringify({
      capture_id:'live-test',packet_number:1,event_id:'live-1',source:{network_function:'gNB'},destination:{network_function:'AMF'},
      procedure:'Test procedure',timestamp:{seconds:1796400000,nanoseconds:123400000},...event,
    })}));
  }
  it('orders Live Ladder nodes even when SBI arrives first, preserving both arrow directions', async()=>{
    const send=await openLiveDesignTrace();
    const flow=()=>document.querySelector('.live-ladder-canvas')!;
    const nodeNames=()=>Array.from(flow().querySelectorAll('[data-flow-node]'),node=>node.getAttribute('data-flow-node'));
    send({event_id:'sbi',interface:'SBI',protocol:'HTTP/2',message_name:'SBI first',source:{network_function:'UDM'},destination:{network_function:'AUSF'}});
    expect(nodeNames()).toEqual(['AUSF','UDM']);
    send({event_id:'n4',interface:'N4',protocol:'PFCP',message_name:'N4 next',source:{network_function:'SMF'},destination:{network_function:'UPF'}});
    send({event_id:'n2',interface:'N2',protocol:'NGAP',message_name:'Access request'});
    send({event_id:'n2-response',interface:'N2',protocol:'NGAP',message_name:'Access response',source:{network_function:'AMF'},destination:{network_function:'gNB'}});
    expect(nodeNames()).toEqual(['gNB','AMF','SMF','UPF','AUSF','UDM']);
    const position=(name:string)=>Number(flow().querySelector(`[data-flow-node="${name}"] text`)?.getAttribute('x'));
    const arrow=(name:RegExp)=>screen.getByRole('button',{name}).querySelector('svg path');
    const gnb=position('gNB'),amf=position('AMF');
    expect(gnb).toBeLessThan(amf);
    expect(arrow(/^Access request/)?.getAttribute('d')).toMatch(new RegExp(`^M${amf},.* l-7,-3.5`));
    expect(arrow(/^Access response/)?.getAttribute('d')).toMatch(new RegExp(`^M${gnb},.* l7,-3.5`));
  });

  it('Live Trace keeps replay hidden and counts only current messages', async()=>{
    const send=await openLiveDesignTrace();
    const flow=()=>document.querySelector('.live-trace-scroll')!;
    const counter=()=>screen.getByText('Messages',{selector:'span'}).textContent;
    send({interface:'N2',protocol:'NGAP',message_name:'Archived message'},'history');
    send({interface:'N2',protocol:'NGAP',message_name:'Flagged archive',historical:true,packet_number:2,event_id:'live-2'});
    const history=screen.getByRole('button',{name:'Historique avant la trace (2)'});
    expect(history).toHaveAttribute('aria-pressed','false');
    expect(counter()).toBe('Messages 0');
    expect(flow().querySelectorAll('[data-live-row]')).toHaveLength(0);
    send({interface:'N2',protocol:'NGAP',message_name:'Current message'});
    expect(counter()).toBe('Messages 1');
    fireEvent.click(history);
    expect(history).toHaveAttribute('aria-pressed','true');
    for(const mode of ['Flèches','Lignes']){
      fireEvent.click(screen.getByRole('button',{name:mode}));
      const items=Array.from(flow().querySelectorAll('[data-live-row], .live-trace-start'));
      expect(items.slice(0,2).every(row=>row.getAttribute('data-historical')==='true')).toBe(true);
      expect(items.slice(0,2).every(row=>!row.hasAttribute('data-live-highlight'))).toBe(true);
      expect(items[3]).toHaveAttribute('data-live-highlight','true');
      expect(items[2]?.textContent).toBe('Début de la trace');
      expect(items[3]?.textContent).toContain('Current message');
      expect(counter()).toBe('Messages 1');
    }
    fireEvent.click(history);
    expect(flow().querySelectorAll('[data-live-row]')).toHaveLength(1);
    expect(flow().querySelector('.live-trace-start')).toBeNull();
  });
  it('Live filters by the served interface and keeps nested NAS with its NGAP transport', async()=>{
    const send = await openLiveDesignTrace();
    send({interface:'N2',protocol:'NAS',message_name:'Nested NAS sample'});
    send({interface:'N4',protocol:'PFCP',message_name:'PFCP sample',packet_number:2,event_id:'live-2'});
    send({protocol:'NAS',message_name:'No reported interface',packet_number:3,event_id:'live-3'});
    fireEvent.click(screen.getByRole('button',{name:'Lignes'}));
    expect(screen.getByRole('columnheader',{name:'Début UTC'})).toHaveClass('live-trace-utc');
    const nas = screen.getAllByRole('row').find(row=>row.textContent?.includes('Nested NAS sample'))!;
    expect(within(nas).getByText('N2: NGAP · NAS')).toBeInTheDocument();
    const unknown = screen.getAllByRole('row').find(row=>row.textContent?.includes('No reported interface'))!;
    expect(within(unknown).getByText('NAS',{exact:true})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Filtrer'}));
    const filters=screen.getByRole('dialog');
    const interfaces=within(filters).getByRole('group',{name:'Interfaces'});
    const protocols=within(filters).getByRole('group',{name:'Protocoles'});
    fireEvent.click(within(interfaces).getByRole('button',{name:'Tout désélectionner'}));
    fireEvent.click(within(interfaces).getByRole('checkbox',{name:'N2: NGAP'}));
    fireEvent.click(within(interfaces).getByRole('checkbox',{name:'N4: PFCP'}));
    fireEvent.click(within(protocols).getByRole('button',{name:'Tout désélectionner'}));
    fireEvent.click(within(protocols).getByRole('checkbox',{name:'NAS'}));
    fireEvent.click(within(protocols).getByRole('checkbox',{name:'PFCP'}));
    fireEvent.click(within(filters).getByRole('button',{name:'Appliquer'}));
    expect(screen.getByRole('cell',{name:'PFCP sample'})).toBeInTheDocument();
    expect(screen.queryByRole('cell',{name:'No reported interface'})).not.toBeInTheDocument();
    expect(screen.getByRole('cell',{name:'Nested NAS sample'})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:/^Filtrer/}));
    fireEvent.click(screen.getByRole('button',{name:'Réinitialiser'}));
    fireEvent.click(screen.getByRole('button',{name:'Appliquer'}));
    expect(screen.getByRole('cell',{name:'No reported interface'})).toBeInTheDocument();
  });
  it('Live decoding displays the server pseudonym but excludes raw session identifiers', async()=>{
    const send = await openLiveDesignTrace({imsi:clearSubscriber,tmsi:clearTemporary,imei:'raw-device-identifier'});
    send({interface:'N2',protocol:'NGAP',message_name:'Identity guard sample',
      decoded_ie_tree:[
        {name:'session_identifiers',source:'session_identifiers',fields:[
          {name:'subscriber_pseudonym',value:'psn-approved',pseudonymized:true},
          {name:'unchecked_identifier',value:'raw-unflagged-field'},
          {name:'string_flag_identifier',value:'raw-string-flag',pseudonymized:'true'},
          {name:'pdu_session_id',value:'raw-session-field',pseudonymized:false},
        ]},
        {name:'unchecked_flat',source:'session_identifiers',value:'raw-unflagged-flat'},
        {name:'Equipment',fields:[{name:'IMEI',value:'raw-equipment-field',label:'raw-equipment-label'}]},
      ],
      session_identifiers:[{name:'teid',value:'raw-top-level-field',pseudonymized:false}],
    });
    fireEvent.click(screen.getByRole('button',{name:'Lignes'}));
    fireEvent.click(screen.getByRole('cell',{name:'Identity guard sample'}));
    const detail = screen.getByRole('complementary',{name:'Détail du message'});
    expect(within(detail).getByRole('button',{name:'session_identifiers'})).toHaveAttribute('aria-expanded','true');
    expect(within(detail).getByText('psn-approved')).toBeInTheDocument();
    expect(within(detail).getByRole('button',{name:'Equipment'})).toBeInTheDocument();
    expect(detail).not.toHaveTextContent(/raw-unflagged-field|raw-string-flag|raw-unflagged-flat|raw-session-field|raw-equipment-field|raw-equipment-label|raw-top-level-field/);
    fireEvent.click(screen.getByRole('tab',{name:'UE Info'}));
    expect(screen.getByText(clearSubscriber,{exact:true})).toBeInTheDocument();
    expect(screen.queryByText(clearTemporary,{exact:true})).not.toBeInTheDocument();
    expect(screen.queryByText('raw-device-identifier',{exact:true})).not.toBeInTheDocument();
  });
  it('relocates the expanded Payload and preserves the split and message when panels are toggled',async()=>{
    const send=await openLiveDesignTrace();
    send({interface:'N2',protocol:'NGAP',message_name:'Decoded event',decoded_ie_tree:[
      {name:'Parameters',fields:[{name:'Nested',fields:[{name:'ObservedCause',value:'received'},{name:'OtherField',value:'available'}]},
        {name:'session_identifiers',fields:[{name:'unchecked_nested',value:'raw-nested'}]}]},
    ]});
    expect(screen.getByRole('separator',{name:'Largeur du détail'})).toHaveAttribute('aria-valuenow','35');
    fireEvent.click(screen.getByRole('button',{name:/^Decoded event · N2/}));
    const payload=screen.getByRole('tabpanel',{name:'Payload'});
    const tree=within(payload);
    expect(tree.getByText('received')).toBeInTheDocument();
    expect(tree.queryByText('raw-nested')).not.toBeInTheDocument();
    fireEvent.change(tree.getByRole('textbox',{name:'Rechercher un champ'}),{target:{value:'ObservedCause'}});
    expect(tree.queryByText('OtherField')).not.toBeInTheDocument();
    fireEvent.change(tree.getByRole('textbox',{name:'Rechercher un champ'}),{target:{value:''}});
    fireEvent.click(tree.getByRole('button',{name:'Tout replier'}));
    expect(tree.queryByText('received')).not.toBeInTheDocument();
    fireEvent.click(tree.getByRole('button',{name:'Tout déplier'}));
    expect(tree.getByText('received')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('separator',{name:'Largeur du détail'}),{key:'ArrowLeft'});
    fireEvent.click(screen.getByRole('button',{name:'Masquer le panneau UE'}));
    expect(screen.queryByRole('tabpanel',{name:'Payload'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Afficher le panneau UE'}));
    expect(screen.getByRole('separator',{name:'Largeur du détail'})).toHaveAttribute('aria-valuenow','37');
    expect(screen.getByRole('complementary',{name:'Détail du message'})).toHaveTextContent('Decoded event');
  });
  it('Live pause retains selected message and delivers buffered events on resume', async()=>{
    const send = await openLiveDesignTrace();
    send({interface:'N2',protocol:'NGAP',message_name:'Selected before pause'});
    fireEvent.click(screen.getByRole('button',{name:'Lignes'}));
    fireEvent.click(screen.getByRole('cell',{name:'Selected before pause'}));
    fireEvent.click(screen.getByRole('button',{name:/Pause$/}));
    expect(screen.getByRole('status',{name:'État du flux'})).toHaveTextContent('En pause');
    send({interface:'N2',protocol:'NGAP',message_name:'Buffered sample',packet_number:2,event_id:'live-2'});
    expect(screen.queryByRole('cell',{name:'Buffered sample'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:/Reprendre/}));
    expect(await screen.findByRole('cell',{name:'Buffered sample'})).toBeInTheDocument();
    expect(screen.getByRole('complementary',{name:'Détail du message'})).toHaveTextContent('Selected before pause');
  });
  it('keeps one active trace and selected message while changing Live tabs',async()=>{
    const send=await openLiveDesignTrace();
    send({interface:'N2',protocol:'NGAP',message_name:'Persistent selected message'});
    fireEvent.click(screen.getByRole('button',{name:'Lignes'}));
    fireEvent.click(screen.getByRole('cell',{name:'Persistent selected message'}));
    fireEvent.click(screen.getByRole('tab',{name:'KPI Live'}));
    send({interface:'N4',protocol:'PFCP',message_name:'Message received in KPI tab',packet_number:2,event_id:'live-tab-2'});
    expect(screen.getByRole('tab',{name:'KPI Live'})).toHaveAttribute('aria-selected','true');
    fireEvent.click(screen.getByRole('tab',{name:'Procédures'}));
    fireEvent.click(screen.getByRole('tab',{name:'UE Info'}));
    expect(screen.getByRole('cell',{name:'Message received in KPI tab'})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab',{name:'Payload'}));
    expect(screen.getByRole('complementary',{name:'Détail du message'})).toHaveTextContent('Persistent selected message');
    expect(fetcher.mock.calls.filter(([url,options])=>url==='/api/v1/live/traces'&&options?.method==='POST')).toHaveLength(1);
  });
  it('2.8.11 — ouvre directement le call flow provisoire de la trace et conserve IMS et N3-IMS', async()=>{
    class FakeEventSource { onmessage=null; onerror=null; addEventListener(){} close(){} constructor(){} }
    vi.stubGlobal('EventSource', FakeEventSource);
    const traceId='trace-callflow-test';
    fetcher.mockImplementation(async (url:string,options?:RequestInit)=>{
      const raw=String(url); const path=raw.replace('/api/v1','').split('?')[0]??'';
      if(path==='/live/traces' && options?.method==='POST') return new Response(JSON.stringify({data:{trace_id:traceId,armed:false,expires_at:Math.floor(Date.now()/1000)+1800,subscriber_pseudonyms:['psn-test']},meta:{}}),{headers:{'Content-Type':'application/json'}});
      if(path===`/live/traces/${traceId}/callflow`) return new Response(JSON.stringify({data:{
        session_id:`live-${traceId}`,provisional:true,source:'live-trace',technology:'5G',complete:false,dropped_events:2,
        capture_references:[],procedures:[],correlation_edges:[],
        events:[
          {...event,event_id:'sip-ims',seq:1,interface:'IMS',protocol:'SIP',message_name:'INVITE IMS'},
          {...event,event_id:'sip-n3ims',seq:2,interface:'N3-IMS',protocol:'SIP',message_name:'INVITE N3-IMS'},
        ],pagination:{next_cursor:null,returned_events:2,total_events:2},
      },meta:{}}),{headers:{'Content-Type':'application/json'}});
      const data=path==='/live/traces'?[]:payloads[path]??[];
      return new Response(JSON.stringify({data,meta:{total:Array.isArray(data)?data.length:1}}),{headers:{'Content-Type':'application/json'}});
    });
    open('live');
    fireEvent.change(screen.getByPlaceholderText('UE-…'),{target:{value:'001010000000201'}});
    fireEvent.click(screen.getByRole('button',{name:'Rechercher'}));
    await waitFor(()=>expect(fetcher.mock.calls.some(([url,options])=>url==='/api/v1/live/traces'&&options?.method==='POST')).toBe(true));
    fireEvent.keyDown(screen.getByRole('button',{name:'Actions Live Trace'}),{key:'Enter'});
    fireEvent.click(await screen.findByRole('menuitem',{name:'Call flow de la trace'}));
    expect(await screen.findByText('Call flow provisoire — issu de la trace')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('Call flow incomplet, 2 événements écartés');
    expect(await screen.findAllByText('INVITE IMS')).not.toHaveLength(0);
    expect(await screen.findAllByText('INVITE N3-IMS')).not.toHaveLength(0);
    expect(fetcher.mock.calls.some(([url])=>String(url).includes(`/live/traces/${traceId}/callflow?limit=100`))).toBe(true);
    expect(fetcher.mock.calls.some(([url])=>String(url).includes(`/sessions/live-${traceId}`))).toBe(false);
  });
  it.each([['home',false],['settings',true],['sessions',false],['kpi',false],['live',false],['nodes',false]])(
    'POLARIS watermark scope on %s', async (page, expected) => {
      if (page === 'nodes') {
        openNodesAsAdministrator();
        await screen.findByText('lab-probe');
      } else {
        open(page);
      }
      const mark = document.querySelector('.polaris-workspace-watermark');
      if (expected) {
        expect(mark).toHaveAttribute('aria-hidden','true');
        expect(mark?.querySelectorAll('path')).toHaveLength(2);
      } else {
        expect(mark).not.toBeInTheDocument();
      }
    },
  );
  it('Settings reads every lab component and UI package version', async()=>{
    open('settings'); fireEvent.click(screen.getByRole('button',{name:/À propos/})); await screen.findAllByText('2.11.6'); expect(screen.getAllByText(UI_VERSION).length).toBeGreaterThan(0); expect(screen.getByText('0.6.6')).toBeInTheDocument(); expect(screen.getByText('ngap')).toBeInTheDocument(); expect(screen.getByText(`POLARIS ${UI_VERSION}`)).toBeInTheDocument(); expect(screen.queryByRole('button',{name:/Sécurité/})).not.toBeInTheDocument();
  });
  it('Dashboards distinguish an empty API library from an unavailable service', async()=>{
    open('kpi');
    expect(within(screen.getByRole('navigation',{name:'Navigation principale'})).queryByRole('button',{name:'Dashboards'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Dashboards'}));
    expect(screen.getByRole('navigation',{name:'Bibliothèque de dashboards'})).toBeInTheDocument();
    // 2.10.32 : la liste servie, même vide, porte le tableau système livré avec l'application.
    expect((await screen.findAllByRole('button',{name:'Synthèse réseau'})).length).toBeGreaterThan(0);
    expect(screen.queryByText('Service de tableaux de bord indisponible')).not.toBeInTheDocument();
    // L'état vide reste visible là où le tableau système n'apparaît pas.
    fireEvent.click(screen.getByRole('button',{name:/^Mes tableaux de bord/}));
    expect(await screen.findByText('Aucun tableau de bord')).toBeInTheDocument();
    expect(screen.queryByText('Service de tableaux de bord indisponible')).not.toBeInTheDocument();
  });
  it('An unavailable dashboard service shows no system dashboard either', async()=>{
    const fallback=fetcher.getMockImplementation() as (url:string,options?:RequestInit)=>Promise<Response>;
    fetcher.mockImplementation((url:string,options?:RequestInit)=>{
      if(url==='/api/v1/dashboards')return Promise.resolve(new Response(JSON.stringify({error:{code:'UPSTREAM'}}),{status:502,headers:{'Content-Type':'application/json'}}));
      return fallback(url,options);
    });
    open('kpi');fireEvent.click(screen.getByRole('button',{name:'Dashboards'}));
    expect(await screen.findByText('Service de tableaux de bord indisponible')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Synthèse réseau'})).not.toBeInTheDocument();
  });
  it('The system dashboard is built in, read-only and never requested from Analyzer', async()=>{
    open('kpi');fireEvent.click(screen.getByRole('button',{name:'Dashboards'}));
    fireEvent.click((await screen.findAllByRole('button',{name:'Synthèse réseau'}))[0]!);
    expect(await screen.findByRole('heading',{level:2,name:'Synthèse réseau'})).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Modifier'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Ajouter un graphique'})).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary',{name:'Graph Settings'})).not.toBeInTheDocument();
    expect(screen.queryByText('Glisser un KPI ici')).not.toBeInTheDocument();
    expect(fetcher.mock.calls.some(([url])=>String(url).includes('/dashboards/system'))).toBe(false);
    expect(fetcher.mock.calls.some(([url,options])=>String(url).includes('/dashboards')&&(options as RequestInit|undefined)?.method!=null&&(options as RequestInit).method!=='GET')).toBe(false);
  });
  it('A system dashboard copy stores its chart types on the server', async()=>{
    const fallback=fetcher.getMockImplementation() as (url:string,options?:RequestInit)=>Promise<Response>;
    const payloads:Array<{visibility:string;widgets:Array<{graph:{id:string;kind:string;series:Array<{kind:string}>}}>}>=[];
    fetcher.mockImplementation(async(url,options)=>{
      const request=options as RequestInit|undefined;
      if(String(url).endsWith('/auth/me'))return new Response(JSON.stringify({data:{authenticated:true,role:'operator'}}),{headers:{'Content-Type':'application/json'}});
      if(String(url).endsWith('/dashboards')&&request?.method==='POST'){
        const data=JSON.parse(String(request.body));
        payloads.push(data);
        return new Response(JSON.stringify({data:{...data,id:'dashboard-system-copy',owner_role:'operator',revision:1,archived:false}}),{status:201,headers:{'Content-Type':'application/json'}});
      }
      return fallback(String(url),request);
    });
    open('kpi');fireEvent.click(screen.getByRole('button',{name:'Dashboards'}));
    const create=await screen.findByRole('button',{name:'Nouveau tableau de bord'});
    await waitFor(()=>expect(create).toBeEnabled());
    const actions=await within(await screen.findByRole('table')).findByRole('button',{name:'Actions Synthèse réseau'});
    fireEvent.keyDown(actions,{key:'Enter'});
    fireEvent.click(await screen.findByRole('menuitem',{name:'Dupliquer'}));
    fireEvent.click(within(await screen.findByRole('dialog',{name:'Dupliquer'})).getByRole('button',{name:'Confirmer'}));
    expect(await screen.findByRole('button',{name:'Lecture'})).toHaveAttribute('aria-pressed','true');
    expect(payloads).toHaveLength(1);
    const copy=payloads[0]!;
    expect(copy.visibility).toBe('private');
    expect(copy.widgets.map(widget=>widget.graph?.kind)).toEqual(['card','card','card','card','pie','cartesian','cartesian','cartesian']);
    expect(copy.widgets.slice(5).map(widget=>widget.graph.series[0]?.kind)).toEqual(['bar','bar','line']);
    expect(new Set(copy.widgets.map(widget=>widget.graph.id)).size).toBe(8);
  });
  it('keeps new KPI drafts in independent internal tabs across workspace changes',async()=>{
    const fallback=fetcher.getMockImplementation() as (url:string,options?:RequestInit)=>Promise<Response>;
    const respond=(data:unknown)=>new Response(JSON.stringify({data}),{status:200,headers:{'Content-Type':'application/json'}});
    fetcher.mockImplementation((url,options)=>{
      if(url==='/api/v1/auth/me')return Promise.resolve(respond({authenticated:true,role:'operator'}));
      if(url==='/api/v1/kpi/user')return Promise.resolve(respond([]));
      if(url==='/api/v1/kpi/dimensions')return Promise.resolve(respond({interfaces:[]}));
      return fallback(url,options);
    });
    open('kpi',{authenticated:true,role:'operator'});
    const plus=await screen.findByRole('button',{name:'Nouvel onglet KPI'});
    fireEvent.click(await screen.findByRole('button',{name:'Nouveau KPI'}));
    fireEvent.change(screen.getByRole('textbox',{name:'Nom du KPI'}),{target:{value:'Premier brouillon'}});
    fireEvent.click(plus);
    expect(screen.getByRole('textbox',{name:'Nom du KPI'})).toHaveValue('');
    fireEvent.change(screen.getByRole('textbox',{name:'Nom du KPI'}),{target:{value:'Second brouillon'}});
    fireEvent.click(screen.getByRole('button',{name:'Catalogue KPI'}));
    expect(screen.queryByRole('textbox',{name:'Nom du KPI'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Premier brouillon'}));
    expect(screen.getByRole('textbox',{name:'Nom du KPI'})).toHaveValue('Premier brouillon');
    expect(screen.queryByRole('button',{name:'Plage horaire'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Second brouillon'}));
    expect(screen.getByRole('textbox',{name:'Nom du KPI'})).toHaveValue('Second brouillon');
    expect(fetcher.mock.calls.some(([url])=>url.includes('/kpi/user/preview'))).toBe(false);
  });
  it('Dashboard edits open an inline panel and Apply remains separate from Save', async()=>{
    const fallback=fetcher.getMockImplementation() as (url:string,options?:RequestInit)=>Promise<Response>;
    const respond=(data:unknown)=>new Response(JSON.stringify({data}),{status:200,headers:{'Content-Type':'application/json'}});
    const saved={id:'dashboard-test',name:'Dashboard proof',description:'',visibility:'private',widgets:[],owner_role:'operator',revision:1,archived:false,updated_at_ns:'1796400000000000000',widget_count:0};
    let created=false;
    let update:(Omit<typeof saved,'widgets'>&{widgets:unknown[]})|undefined;
    fetcher.mockImplementation((url:string,options?:RequestInit)=>{
      if(url==='/api/v1/auth/me')return Promise.resolve(respond({authenticated:true,role:'operator'}));
      if(url==='/api/v1/dashboards'&&options?.method==='POST'){
        expect(JSON.parse(String(options?.body))).toEqual({name:'Dashboard proof',description:'',visibility:'private',widgets:[]});
        created=true; return Promise.resolve(respond(saved));
      }
      if(url==='/api/v1/dashboards')return Promise.resolve(respond(created?[saved]:[]));
      if(url==='/api/v1/dashboards/dashboard-test'){
        if(options?.method==='PUT')update={...saved,...JSON.parse(String(options.body)),revision:2};
        return Promise.resolve(respond(update??saved));
      }
      return fallback(url,options);
    });
    open('kpi');fireEvent.click(screen.getByRole('button',{name:'Dashboards'}));
    const secondaryNav=screen.getByRole('navigation',{name:'Navigation KPI'});
    const library=screen.getByRole('navigation',{name:'Bibliothèque de dashboards'});
    expect(secondaryNav).not.toContainElement(library);
    // La recherche est à droite des filtres, plus dans la barre latérale.
    expect(within(library).queryByRole('textbox',{name:'Rechercher un tableau de bord'})).not.toBeInTheDocument();
    expect(screen.getByRole('textbox',{name:'Rechercher un tableau de bord'})).toBeInTheDocument();
    expect(screen.queryByRole('group',{name:'Densité'})).not.toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveClass('query-compact');
    expect(screen.getByRole('group',{name:'Technologie des tableaux de bord'})).toBeInTheDocument();
    expect(screen.getByRole('separator',{name:'Largeur de la colonne Nom'})).toBeInTheDocument();
    const create=await screen.findByRole('button',{name:'Nouveau tableau de bord'});
    await waitFor(()=>expect(create).toBeEnabled());
    fireEvent.click(create);
    const dialog=screen.getByRole('dialog',{name:'Nouveau dashboard'});
    fireEvent.change(within(dialog).getByLabelText(/^Nom/),{target:{value:'Dashboard proof'}});
    fireEvent.click(within(dialog).getByRole('button',{name:'Créer le dashboard'}));
    expect(await screen.findByRole('button',{name:'Lecture'})).toHaveAttribute('aria-pressed','true');
    expect(screen.queryByRole('button',{name:'Ajouter un graphique'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Nouveau tableau de bord'})).not.toBeInTheDocument();
    const settingsName='Réglages du tableau de bord';
    expect(screen.queryByRole('complementary',{name:settingsName})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Édition'}));
    expect(within(screen.getByRole('complementary',{name:settingsName})).getByLabelText('Nom')).toHaveValue('Dashboard proof');
    fireEvent.keyDown(screen.getByRole('button',{name:'Ajouter un widget'}),{key:'Enter'});
    fireEvent.click(await screen.findByRole('menuitem',{name:/^Graphique$/}));
    expect(screen.getByText('Glisser un KPI ici')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const settings=screen.getByRole('complementary',{name:settingsName});
    const divider=screen.getByRole('separator',{name:'Largeur des réglages'});
    fireEvent.keyDown(divider,{key:'ArrowLeft'});
    expect(divider).toHaveAttribute('aria-valuenow','376');
    const resources=screen.getByRole('navigation',{name:'Bibliothèque de dashboards'});
    fireEvent.click(within(resources).getByRole('button',{name:/^Sessions observées$/}));
    fireEvent.click(within(resources).getByRole('button',{name:'Ajouter Sessions en échec'}));
    fireEvent.click(within(settings).getByRole('button',{name:'Séries'}));
    expect(within(settings).getByRole('button',{name:/^Sessions observées$/})).toBeInTheDocument();
    expect(within(settings).getByRole('button',{name:/^Sessions en échec$/})).toBeInTheDocument();
    fireEvent.click(within(settings).getByRole('button',{name:'Appliquer'}));
    expect(screen.getByRole('complementary',{name:settingsName})).toBe(settings);
    expect(within(settings).getByRole('button',{name:'Séries'})).toHaveAttribute('aria-pressed','true');
    expect(update).toBeUndefined();

    fireEvent.click(within(settings).getByRole('button',{name:'Affichage'}));
    fireEvent.change(within(settings).getByLabelText('Nom'),{target:{value:'Applied title'}});
    fireEvent.click(within(settings).getByRole('button',{name:'Appliquer'}));
    expect(screen.getAllByRole('heading',{name:'Applied title'})).toHaveLength(2);
    // Live editing: the widget shows the change before Apply; Cancel restores the last applied settings and keeps the panel open.
    fireEvent.change(within(settings).getByLabelText('Nom'),{target:{value:'Temporary title'}});
    expect(screen.getAllByRole('heading',{name:'Temporary title'})).toHaveLength(2);
    fireEvent.click(within(settings).getByRole('button',{name:'Annuler'}));
    expect(screen.queryByRole('heading',{name:'Temporary title'})).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading',{name:'Applied title'})).toHaveLength(2);
    expect(screen.getByRole('complementary',{name:settingsName})).toBe(settings);
    // The widget reserves no control row: its actions are overlay buttons, and nothing was sent to the server.
    expect(screen.getByRole('toolbar',{name:'Actions Applied title'})).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Actions Applied title'})).not.toBeInTheDocument();
    expect(update).toBeUndefined();
    fireEvent.click(screen.getByRole('button',{name:'Enregistrer'}));
    await waitFor(()=>expect(screen.getByRole('button',{name:'Lecture'})).toHaveAttribute('aria-pressed','true'));
    expect(update?.widgets).toEqual([expect.objectContaining({title:'Applied title',graph:expect.objectContaining({series:expect.arrayContaining([
      expect.objectContaining({kpi:'kpi.sessions.total'}),expect.objectContaining({kpi:'kpi.sessions.failed'}),
    ])})})]);
  },15000);
  // 2.9.3 (cœur #13 7394347496 §3) — point de sécurité : en mode réel, aucun compte
  // fictif ni changement de compte ; le rôle affiché vient de l'API (/auth/me).
  it('in real mode the account menu offers no account switch and shows the role from /auth/me', async()=>{
    open('home');
    fireEvent.click(await screen.findByRole('button',{name:/^Compte : /}));
    expect(screen.queryByText('Changer de compte (démo)')).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitemradio')).not.toBeInTheDocument();
    expect(await screen.findAllByText('Opérateur')).not.toHaveLength(0);
    expect(screen.queryByText('Analyste démo')).not.toBeInTheDocument();
  });
  // 2.9.3 (cœur #13 7394347496 §3) — le contrôle Démo, désormais dans la navigation
  // principale, ne bascule jamais en silence : en Démo, « Données de démo » est affiché.
  // 2.9.3 (cœur #13 7395522501 §2) — connecté, l'état se voit d'un coup d'œil : une
  // pastille verte, sans texte, nommée « POLARIS connecté ».
  it('keeps a single live status control connected to the Live screen', async()=>{
    open('home');
    const block=await screen.findByRole('group',{name:'État de la plateforme'});
    fireEvent.click(within(block).getByRole('button'));
    await waitFor(()=>expect(window.location.hash).toBe('#live'));
  });
  it('legacy #templates opens KPI with access to the permanent dashboard library', async()=>{
    open('templates');
    await waitFor(()=>expect(window.location.hash).toBe('#kpi'));
    expect(await screen.findByRole('button',{name:'Dashboards'})).toBeEnabled();
  });
  it('offline remains empty, no automatic demo fallback', async()=>{
    fetcher.mockRejectedValue(new TypeError('offline')); open('home'); await screen.findByText('Contrôle de santé indisponible');
    expect(screen.queryByText('18')).not.toBeInTheDocument(); expect(screen.queryByText('Données de démo')).not.toBeInTheDocument();
  });
});
