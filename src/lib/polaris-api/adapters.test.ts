import { describe, expect, it } from 'vitest';
import { available, toLegacySession, toLegacyCallflow, healthKpi, querySupport, filterBody, filterSessionRows, versionComponents, toLegacyProbe } from './adapters';
import { demoResponse, shouldUseDemo } from './demo';
describe('POLARIS data rules', () => {
  it('uses release_cause with the explicit normal kind when failure_causes is empty', () => {
    expect(toLegacySession({ failure_causes: [], release_cause: 'User inactivity', release_cause_kind: 'normal' })).toMatchObject({ cause: 'User inactivity', causeKind: 'normal' });
  });
  it('uses release_cause with the explicit failure kind when failure_causes is empty', () => {
    expect(toLegacySession({ failure_causes: [], release_cause: 'Radio connection lost', release_cause_kind: 'failure' })).toMatchObject({ cause: 'Radio connection lost', causeKind: 'failure' });
  });
  it('keeps failure_causes ahead of release_cause', () => {
    expect(toLegacySession({ failure_causes: [{ domain: 'NAS', value: 'Rejected' }], release_cause: 'User inactivity', release_cause_kind: 'normal' })).toMatchObject({ cause: 'NAS Rejected', causeKind: null });
  });
  it('never invents a release cause or its classification', () => {
    for (const session of [{}, { release_cause_kind: 'normal' }, { release_cause: 'Unknown', release_cause_kind: 'other' }]) {
      expect(toLegacySession(session)).toMatchObject({ cause: '—', causeKind: null });
    }
  });
  it('uses existing isolated demo rows only when demo is on', () => {
    expect(shouldUseDemo(false)).toBe(false);
    expect(shouldUseDemo(true)).toBe(true);
    expect(demoResponse<unknown[]>('/sessions')?.data).toHaveLength(12);
    expect(demoResponse('/sessions')?.meta['demo']).toBe(true);
    expect(demoResponse('/auth/me')).toBeUndefined();
  });
  it('missing values do not become zero; measured zero remains zero', () => {
    expect(available(undefined)).toBe('—'); expect(available(null)).toBe('—'); expect(available(0)).toBe(0);
    expect(toLegacySession({}).comp).toBe('—'); expect(toLegacySession({}).dur).toBe('—');
  });
  it('maps the observed session fields and never fabricates an identifier', () => {
    const row = toLegacySession({session_id:'lte-session-a',anchor_capture_id:'cap-a',first_packet_number:67,ue_pseudonym:'psn-test',state:'ACTIVE',technology:'LTE',procedure:'Attach',decode_completeness:97,interfaces:['S1-MME','S11'],ue_ip:'198.51.100.10'});
    expect(row).toMatchObject({id:'lte-session-a',cap:'cap-a',seq:67,ue:'psn-test',res:'—',rat:'LTE',proc:'Attach',comp:97,interfaces:['S1-MME','S11'],missingSessionId:false});
    const missing = toLegacySession({ue_pseudonym:'psn-no-id'});
    expect(missing.id).toBeUndefined();
    expect(missing.missingSessionId).toBe(true);
  });
  it('falls back to the first API-ordered callflow event when session anchors are absent', () => {
    const row = toLegacySession(
      {session_id:'session-without-anchor'},
      {event_id:'first-event',capture_id:'capture-first',packet_references:[{packet_number:73}]}
    );
    expect(row).toMatchObject({cap:'capture-first',seq:73});
    const explicit = toLegacySession(
      {session_id:'session-with-anchor',anchor_capture_id:'capture-session',first_packet_number:19},
      {event_id:'first-event',capture_id:'capture-first',packet_references:[{packet_number:73}]}
    );
    expect(explicit).toMatchObject({cap:'capture-session',seq:19});
  });
  it('never reorders returned events by timestamp', () => {
    const d = toLegacyCallflow([{event_id:'b',message_name:'second capture',source_participant:'MME',destination_participant:'eNB',procedure_group:'Attach',packet_references:[{packet_number:22}],decoding_status:'DECODED'}, {event_id:'a',message_name:'first timestamp but second API row',source_participant:'eNB',destination_participant:'MME',procedure_group:'Attach',packet_references:[{packet_number:11}],decoding_status:'PARTIAL'}], [], []);
    expect(d.msgs.map(m => m[1])).toEqual(['second capture', 'first timestamp but second API row']);
    expect(d.evidence.map(e=>e.event_id)).toEqual(['b','a']);
    expect(d.evidence.map(e=>e.packet_number)).toEqual([22,11]);
    // 2.6.1 : les EVENTS ne sont jamais réordonnés ; seules les colonnes suivent l'ordre réseau.
    expect(d.nodes).toEqual(['eNB','MME']);
  });
  it('keys repeated procedure groups by their first event id', () => {
    const d = toLegacyCallflow([
      {event_id:'pfcp-a',procedure_group:'PFCP Session'},
      {event_id:'registration',procedure_group:'UE Registration and Context'},
      {event_id:'pfcp-b',procedure_group:'PFCP Session'},
    ], [], []);
    expect(d.procs).toEqual([
      ['PFCP Session',0,0,'pfcp-a'],
      ['UE Registration and Context',1,1,'registration'],
      ['PFCP Session',2,2,'pfcp-b'],
    ]);
  });
  it('maps observed correlation edges to EXACT/OUVERT with rules', () => {
    const d = toLegacyCallflow([], [], {edges:[
      {edge_id:'edge-1',confidence:'EXACT',evidence_type:'EXACT_TUNNEL_MATCH',rule_id:'s5c-s5u-teid',matching_identifiers:['teid=0x0000be90'],matched_rules:['s5c-s5u-teid']},
      {edge_id:'edge-2',confidence:'OPEN',evidence_type:'OPEN_MISSING_KEY',rule_id:'s1mme-s6a-pseudonym',matched_rules:[]},
      {edge_id:'edge-3',confidence:'probable',rule_id:'forbidden'}
    ]});
    expect(d.links.map(l=>l[5])).toEqual(['EXACT','OUVERT']);
    expect(d.links[0]?.[4]).toContain('s5c-s5u-teid');
    expect(d.links[0]?.[4]).toContain('teid=0x0000be90');
    expect(d.links[0]?.[6]).toEqual(['s5c-s5u-teid']);
  });
  it('toLegacyCallflow derives nodes from events when /callflow returns nodes:[] (ANR1 #10 N3)', () => {
    // Payload réelle ANR1 pour 5g-session-c330d205adafa233 :
    // /api/v1/sessions/:id/callflow renvoie events=21 et nodes=[],
    // ce qui laissait le Ladder sans colonnes et affichait
    // "Aucun message visible — réaffiche une interface ou déplie
    // une procédure." même quand 21 events existaient.
    const d = toLegacyCallflow({
      events: [
        { event_id:'e1', interface:'N2', message_name:'InitialUEMessage',
          source_participant:'gNB', destination_participant:'AMF' },
        { event_id:'e2', interface:'N2', message_name:'Registration Request',
          source_participant:'gNB', destination_participant:'AMF' },
        { event_id:'e3', interface:'N4', message_name:'PFCP Session Establishment Request',
          source_participant:'SMF', destination_participant:'UPF' },
        { event_id:'e4', interface:'N4', message_name:'PFCP Session Establishment Response',
          source_participant:'UPF', destination_participant:'SMF' },
      ],
      nodes: [],
    }, {}, {});
    // nodes dérivés des source/destination_participant, dédupliqués.
    expect(new Set(d.nodes)).toEqual(new Set(['gNB','AMF','SMF','UPF']));
    // msgs intact : 4 lignes, interface + message_name + "src → dst".
    expect(d.msgs.length).toBe(4);
    expect(d.msgs[0]).toEqual(['N2','InitialUEMessage','gNB → AMF', null, null, null]);
    expect(d.msgs[2]).toEqual(['N4','PFCP Session Establishment Request','SMF → UPF', null, null, null]);
  });
  it('toLegacyCallflow uses only endpoints that appear in the events', () => {
    const d = toLegacyCallflow({
      events: [
        { event_id:'x', interface:'N2', message_name:'m',
          source_participant:'gNB', destination_participant:'AMF' },
      ],
      nodes: ['AMF','gNB','AUSF/UDM'],
    }, {}, {});
    expect(d.nodes).toEqual(['gNB','AMF']);
  });
  // 2.8.12 (lot 28, défaut 3, ordre cœur #10 7263518817) — invariant du
  // Ladder : chaque participant de chaque message a SA colonne. Avant,
  // un participant absent de `nodes` (ou vide) donnait nodeIdx = -1 et
  // la flèche partait du bord gauche, hors de toute colonne.
  const columnOf = (nodes: string[], n: string) => nodes.indexOf(n);
  const everyParticipantHasAColumn = (d: { nodes: string[]; msgs: unknown[][] }) =>
    d.msgs.every(m => String(m[2]).split(' → ').every(p => columnOf(d.nodes, p) >= 0));
  it('gives a column to a participant missing from explicit nodes (lot 28)', () => {
    const d = toLegacyCallflow({
      events: [
        { event_id:'s1', interface:'SBI', message_name:'POST /nausf-auth/v1/ue-authentications',
          source_participant:'AMF', destination_participant:'AUSF' },
        { event_id:'s2', interface:'SBI', message_name:'POST /nudm-ueau/v1/generate-auth-data',
          source_participant:'SCP', destination_participant:'UDM' },
      ],
      nodes: ['gNB','AMF','AUSF/UDM'],
    }, {}, {});
    expect(everyParticipantHasAColumn(d)).toBe(true);
    expect(d.nodes).toEqual(['AMF','AUSF','UDM','SCP']);
  });
  it('shows an unknown participant as an explicit Inconnu column, never off the chart (lot 28)', () => {
    for (const nodes of [[], ['gNB','AMF']]) {
      const d = toLegacyCallflow({
        events: [
          { event_id:'u1', interface:'SBI', message_name:'POST /npcf-am-policy-control/v1/policies',
            source_participant:'', destination_participant:'AMF' },
          { event_id:'u2', interface:'SBI', message_name:'201 Created' },
        ],
        nodes,
      }, {}, {});
      expect(everyParticipantHasAColumn(d)).toBe(true);
      expect(d.msgs[0]?.[2]).toBe('Inconnu → AMF');
      expect(d.msgs[1]?.[2]).toBe('Inconnu → Inconnu');
      expect(d.nodes[d.nodes.length - 1]).toBe('Inconnu');
      expect(d.nodes.filter(n => n === '—')).toEqual([]);
    }
  });
  it('keeps AUSF and UDM in separate columns with SBI as the first event', () => {
    const d = toLegacyCallflow({
      events: [
        { event_id:'a1', interface:'SBI', message_name:'POST /nausf-auth/v1/ue-authentications',
          source_participant:'AMF', destination_participant:'AUSF' },
        { event_id:'a2', interface:'SBI', message_name:'POST /nudm-ueau/v1/generate-auth-data',
          source_participant:'AUSF', destination_participant:'UDM' },
      ],
      nodes: [],
    }, {}, {});
    expect(everyParticipantHasAColumn(d)).toBe(true);
    expect(d.nodes).toEqual(['AMF','AUSF','UDM']);
    expect(d.msgs[1]?.[2]).toBe('AUSF → UDM');
  });
  // 2.8.13 (lot 28, défaut 5, ordre cœur #10 7263693618) — le Résultat
  // d'une ligne n'est JAMAIS tiré de `state` (état de cycle de vie :
  // HISTORICAL_CONTEXT, RELEASED…). La liste de l'API ne porte aucun
  // résultat de procédure : la ligne affiche « — ».
  it('never derives the session result from the lifecycle state (lot 28)', () => {
    for (const state of ['HISTORICAL_CONTEXT', 'RELEASED', 'UNKNOWN', 'FAILED', 'SUCCESS', undefined]) {
      expect(toLegacySession({ session_id: 's-1', ...(state === undefined ? {} : { state }) }).res).toBe('—');
    }
  });
  // 2.8.15 (lot 28, défaut 2, arbitrage cœur #10 7263693618 §2) — ordre
  // d'AFFICHAGE : par heure entre captures quand une seule sonde, ordre
  // canonique pour départager ; un événement sans heure reste collé à son
  // voisin de la même capture ; plusieurs sondes : regroupement par sonde.
  const ev = (id: string, capture: string, t?: number, probe?: string) => ({
    event_id: id, capture_id: capture, interface: capture, message_name: id,
    source_participant: 'A', destination_participant: 'B',
    ...(t === undefined ? { timestamp: '' } : { observed_epoch_ms: t }), ...(probe ? { probe_id: probe } : {}),
  });
  const order = (d: { msgs: unknown[][] }) => d.msgs.map(m => m[1]);
  it('orders a single-probe callflow by time across captures, canonical order on ties (lot 28)', () => {
    const d = toLegacyCallflow({ events: [
      ev('n4-req', 'N4', undefined), ev('n4-resp', 'N4', 5_000), ev('n4-mod', 'N4', 9_000),
      ev('sbi-1', 'SBI', 1_000), ev('sbi-2', 'SBI', 5_000),
    ] }, {}, {});
    // n4-req n'a pas d'heure : il précède sa réponse de la même capture.
    expect(order(d)).toEqual(['sbi-1', 'n4-req', 'n4-resp', 'sbi-2', 'n4-mod']);
    expect((d as { displayOrder?: string }).displayOrder).toBe('time');
  });
  it('keeps the canonical order when one capture has no time at all (lot 28)', () => {
    const d = toLegacyCallflow({ events: [ev('b', 'N4', undefined), ev('a', 'SBI', 1_000)] }, {}, {});
    expect(order(d)).toEqual(['b', 'a']);
    expect((d as { displayOrder?: string }).displayOrder).toBe('canonical');
  });
  it('groups by probe and never sorts by time across probes (lot 28)', () => {
    const d = toLegacyCallflow({ events: [
      ev('p1-late', 'N4', 9_000, 'probe-a'), ev('p2-early', 'SBI', 1_000, 'probe-b'), ev('p1-early', 'N2', 2_000, 'probe-a'),
    ] }, {}, {});
    // 2.8.18 — l'attente encodait l'ordre canonique DANS une sonde ; une
    // sonde n'ayant qu'une horloge, son groupe est désormais trié par heure.
    expect(order(d)).toEqual(['p1-early', 'p1-late', 'p2-early']);
    expect((d as { displayOrder?: string }).displayOrder).toBe('probe');
  });
  // 2.8.18 (ordre cœur #10 7280724785 §2a, relevé ANR2 7280886191 : 5 reculs
  // d'heure sur 74 flèches en mode multi-sonde) — une sonde n'a qu'une horloge :
  // DANS chaque groupe de sonde, l'ordre est celui d'une sonde seule (heure,
  // ordre canonique pour départager, sans-heure collé à sa capture).
  it('orders each probe group by time, never across probes (lot 28)', () => {
    const d = toLegacyCallflow({ events: [
      ev('a-n4-late', 'N4', 9_000, 'probe-a'), ev('b-sbi', 'SBI', 1_000, 'probe-b'),
      ev('a-n2-early', 'N2', 2_000, 'probe-a'), ev('a-n4-req', 'N4', undefined, 'probe-a'),
      ev('b-n4', 'N4b', 500, 'probe-b'),
    ] }, {}, {});
    // probe-a d'abord (premier vu), trié par heure ; a-n4-req, sans heure,
    // reste collé à son voisin horodaté de la même capture (a-n4-late) ;
    // probe-b ensuite, trié par heure à l'intérieur du groupe.
    expect(order(d)).toEqual(['a-n2-early', 'a-n4-late', 'a-n4-req', 'b-n4', 'b-sbi']);
    expect((d as { displayOrder?: string }).displayOrder).toBe('probe');
  });
  it('lists every observed version component and package UI version', () => {
    const rows = versionComponents({backend_api:'2.11.6',web_frontend:'2.11.6',platform_core:'2.11.6',session_engine:'0.5.7',correlation_engine:'0.6.6',event_schema:'1.6.1',callflow_schema:'1.3.2',decoders:{diameter:'0.2.6',gtpu:'0.2.1'}},'0.9.1');
    expect(Object.fromEntries(rows)).toMatchObject({'POLARIS':'2.11.6','API':'2.11.6','Web frontend':'2.11.6','UI package.json':'0.9.1','Session engine':'0.5.7','Correlation engine':'0.6.6','Event schema':'1.6.1','Callflow schema':'1.3.2',diameter:'0.2.6',gtpu:'0.2.1'});
  });
  it('computes only available probe health metrics, with guarded denominators', () => {
    expect(healthKpi('kpi.probe.dumpcap',{dumpcap_active:6,dumpcap_expected:12})).toBe(50);
    expect(healthKpi('kpi.probe.disk',undefined,{free_bytes:25,total_bytes:100})).toBe(25);
    expect(healthKpi('kpi.probe.segments',{segments_dropped:0})).toBe(0);
    expect(healthKpi('kpi.probe.dumpcap',{dumpcap_active:6})).toBeNull();
    expect(healthKpi('kpi.probe.segments',{zero_event_segments:3})).toBeNull();
    expect(healthKpi('kpi.5g.pdu',{dumpcap_active:6,dumpcap_expected:12})).toBeNull();
  });
  it('supports 2.19 protocol criteria while rejecting unsupported grouping and templates', () => {
    expect(querySupport({conds:[],group:'Cause'},false)).not.toBeNull();
    expect(querySupport({conds:[],join:'OU'},false)).toBeNull();
    expect(querySupport({conds:[['Paramètre','NGAP.InitialUEMessage','=','N2','Paramètre','protocolIEs/cause','NGAP','16']],join:'ET'},false)).toBeNull();
    expect(querySupport({conds:[['Paramètre','NGAP.InitialUEMessage','=','N2','Paramètre']],join:'ET'},false)).toBeNull();
    expect(querySupport({conds:[['Cause','#27','≠']]},false)).not.toBeNull();
    expect(querySupport({conds:[],tpl:'Capture'},false)).not.toBeNull();
    expect(querySupport({conds:[['Interface','N4','=']]},false)).toBeNull();
    expect(filterBody({conds:[['Message','SessionEstablishmentRequest','=','N4'],['Cause','#27'],['IMSI','001010000000201'],['Résultat','Échec']]})).toEqual({
      criteria:[{message:'SessionEstablishmentRequest',interface:'N4',op:'eq'}],
      combinator:'and',
      causes:[{value:'#27'}],
      search:'001010000000201',
      failures_only:true,
    });
    // D2 : deux valeurs du même attribut, choisies séparément, forment un seul critère « in ».
    const rrc=(value:string)=>['Paramètre','InitialUEMessage','=','N2','Paramètre','RRCEstablishmentCause','NGAP',value];
    expect(filterBody({conds:[rrc('rrc_establishment_cause=3'),rrc('rrc_establishment_cause=4')],join:'ET'})['criteria']).toEqual([
      {message:'InitialUEMessage',interface:'N2',protocol:'NGAP',param_path:'RRCEstablishmentCause',op:'in',values:['rrc_establishment_cause=3','rrc_establishment_cause=4']},
    ]);
    // Deux attributs différents restent deux critères.
    expect((filterBody({conds:[rrc('rrc_establishment_cause=3'),['Paramètre','InitialUEMessage','=','N2','Paramètre','Cause','NGAP','0']],join:'ET'})['criteria'] as unknown[]).length).toBe(2);
    // D3 : une condition Interface est envoyée comme critère, une condition RAT comme technologie.
    expect(filterBody({conds:[['Interface','N4','=']]})).toEqual({criteria:[{interface:'N4',message:'',op:'eq'}],combinator:'and'});
    expect(filterBody({conds:[['RAT','LTE','=']]})).toEqual({technologies:['LTE']});
    expect(filterBody({conds:[['RAT','LTE','=']],rat:'5G SA'})['technologies']).toEqual(['5G SA']);
    const now=Date.parse('2026-11-16T10:00:00Z');
    expect(filterSessionRows({conds:[],rat:'5G SA',period:'1 h'},[
      {session_id:'recent',technology:'5G SA',start_timestamp:`${now/1000-60}.123Z`},
      {session_id:'old',technology:'5G SA',start_timestamp:now/1000-7200},
      {session_id:'lte',technology:'LTE',start_timestamp:now/1000-60},
    ],now).map(row=>row.session_id)).toEqual(['recent']);
  });
});

describe('2.6.1 ordre canonique du ladder', () => {
  it('place UE, gNB, AMF, SMF, UPF dans cet ordre quel que soit l’ordre d’apparition', async () => {
    const { orderLadderNodes } = await import('./adapters');
    expect(orderLadderNodes(['SMF', 'UPF', 'gNB', 'AMF'])).toEqual(['gNB', 'AMF', 'SMF', 'UPF']);
    expect(orderLadderNodes(['UDM', 'UPF', 'UE', 'AMF', 'gNB', 'SMF'])).toEqual(['UE', 'gNB', 'AMF', 'SMF', 'UPF', 'UDM']);
    expect(orderLadderNodes(['AMF','SMF','UDM','UDR','PCF','NRF','NSSF','BSF','UPF','AUSF','gNB','UE']))
      .toEqual(['UE','gNB','AMF','SMF','UPF','AUSF','UDM','UDR','PCF','BSF','NRF','NSSF']);
  });
  it('LTE : UE, eNB, MME, HSS, SGW, PGW, PCRF, IMS', async () => {
    const { orderLadderNodes } = await import('./adapters');
    expect(orderLadderNodes(['AS','PGW-U','S-CSCF','PCRF','MME','SGW-C','HSS','eNB','PGW-C','P-CSCF','SGW-U','UE','I-CSCF']))
      .toEqual(['UE','eNB','MME','HSS','SGW-C','SGW-U','PGW-C','PGW-U','PCRF','P-CSCF','I-CSCF','S-CSCF','AS']);
  });
  it('ordonne les instances et les nœuds inconnus indépendamment de l’arrivée', async () => {
    const { orderLadderNodes } = await import('./adapters');
    const nodes=['X2','AMF','X1','gNB-2','gNB-1','X1'];
    expect(orderLadderNodes(nodes)).toEqual(['gNB-1','gNB-2','AMF','X1','X2']);
    expect(orderLadderNodes([...nodes].reverse())).toEqual(orderLadderNodes(nodes));
  });
});

describe('2.16.2 host metrics per probe', () => {
  const safety = { filesystem: { usage_percent: 79, available_bytes: 1 } } as never;
  const metrics = { cpu: { usage_percent: 16 }, disk: { usage_percent: 79 } } as never;
  it('never shows the Analyzer host disk or CPU on a distributed probe', () => {
    const row = toLegacyProbe({ probe_id: 'r', distributed: true } as never, 0, metrics, safety);
    expect(row.disk).toBeNull();
    expect(row.cpu).toBeNull();
    expect(row.diskFreeBytes).toBeNull();
  });
  it('keeps host metrics on the local probe', () => {
    const row = toLegacyProbe({ probe_id: 'l', distributed: false } as never, 0, metrics, safety);
    expect(row.disk).toBe(79);
    expect(row.cpu).toBe(16);
  });
});
