import React, { useEffect, useMemo, useRef, useState } from 'react';
import { records, supportsQueryApi, useDatasets, useQueryCatalog, useQueryCatalogParam, useSessionEstimate, useVersion, usePolarisMode, identityKindSupport, identityKindNote } from '@/lib/polaris-api';
import { INTERFACE_PROTOCOL, interfaceProtocolLabel } from '@/lib/polaris-ui/interfaceProtocol';
import { CATALOG_DEFAULT_KEYS } from '@/lib/polaris-ui/column-catalog';
import { InterfaceBadge } from '../ui/InterfaceBadge';
import { Button as ActionButton } from '@/components/ui/button';

export const SESSION_QUERY_BASE_COLUMN_KEYS = ['start','res','cause','rat','sub','dur'];
export const SESSION_QUERY_INTERFACE_COLUMNS = {
  N1: [['proc','Procédure NAS'],['n1cause','Cause 5GMM/5GSM'],['tmsi','TMSI / GUTI']],
  N2: [['core','AMF'],['ran','gNB'],['ngapcause','Cause NGAP']],
  N3: [['n3volume','Volume UL/DL'],['n3rate','Débit max'],['n3qos','QFI / 5QI']],
  N4: [['n4seid','SEID'],['n4cause','Cause PFCP'],['n4lat','Latence']],
  SBI: [['sbiservices','Services'],['sbihttp','Statut HTTP'],['sbiidentities','MSISDN / IMEI']],
  'S1-MME': [['core','MME'],['ran','eNB'],['s1cause','Cause S1AP'],['mtmsi','M-TMSI']],
  S11: [['s11apn','APN'],['s11qci','QCI'],['s11cause','Cause S11']],
  'S1-U': [['s1uvolume','Volume UL/DL'],['s1urate','Débit max'],['s1uteid','TEID']],
};
export const defaultVariableColumns = interfaces => interfaces.flatMap(name=>(SESSION_QUERY_INTERFACE_COLUMNS[name]||[]).map(([key])=>key));
/** 2.9.6 — les colonnes d'une requête à l'ouverture : catalogue par défaut puis colonnes des interfaces. */
export const defaultQueryColumns = interfaces => [...new Set([...CATALOG_DEFAULT_KEYS, ...defaultVariableColumns(interfaces)])];

const unique = values => [...new Set(values.filter(value => value != null && String(value).trim() && String(value) !== '—' && String(value) !== 'undefined').map(String))];
const Button = ({active=false,disabled=false,children,...props}) => <button type="button" disabled={disabled} {...props} className={`h-8 px-3 rounded-md border text-[12.5px] transition ${active?'border-[var(--app-accent)] bg-[var(--app-accent)] text-white':'border-border bg-card text-ink-2 hover:border-border-strong'} disabled:cursor-not-allowed disabled:opacity-45`}>{children}</button>;
const Icon = ({children}) => <span className="w-5 h-5 rounded-full bg-muted text-[11px] font-semibold grid place-items-center text-ink-2 shrink-0">{children}</span>;


/* ------------------------------------------------------------------ */
/* Nouvelle requête v2 (simulation) — une seule page :
 *   1. Périmètre réseau   2. Période
 *   3. Recherche : soit une identité d'abonné (recherche rapide), soit
 *      Interface → Protocole → Message → attributs et valeurs (choix multiple)
 *   Chaque critère est un bloc de l'étape 3 ; « + ET / + OU » en ajoute un. Puis Exécuter.
 * Le brouillon garde la forme lue par filterBody (conds = tableaux). */

// Identifiants standard d'un abonné, dans l'ordre des colonnes de l'Analyzer.
export const IDENTITY_KINDS = [
  { k:'IMSI', l:'IMSI / SUPI', hint:'15 chiffres · ex. 001010000000001', digits:true },
  { k:'TMSI', l:'TMSI / GUTI', hint:'5G-GUTI ou GUTI · hexadécimal' },
  { k:'S-TMSI', l:'S-TMSI', hint:'MMEC + M-TMSI · hexadécimal' },
  { k:'M-TMSI', l:'M-TMSI', hint:'32 bits · hexadécimal' },
  { k:'IMEI', l:'IMEI(SV) / PEI', hint:'15 ou 16 chiffres', digits:true },
  { k:'MSISDN', l:'MSISDN / GPSI', hint:'numéro E.164, sans « + »', digits:true },
];
const IDENTITY_KEYS = IDENTITY_KINDS.map(x=>x.k);
// Reconnaît le type d'identifiant à la saisie ; l'utilisateur peut toujours le corriger d'un clic.
export const detectIdentityKind = raw => { const v=String(raw??'').trim().replace(/^(imsi|supi|imei|imeisv|pei|msisdn|gpsi|tmsi|guti)[-:\s]*/i,''); const named=/^(imsi|supi)/i.test(raw)?'IMSI':/^(imei|pei)/i.test(raw)?'IMEI':/^(msisdn|gpsi)/i.test(raw)?'MSISDN':/^(tmsi|guti)/i.test(raw)?'TMSI':null; if(named) return named; if(/^\d{16}$/.test(v)) return 'IMEI'; if(/^\d{15}$/.test(v)) return 'IMSI'; if(/^\+?\d{9,13}$/.test(v)) return 'MSISDN'; if(/^(0x)?[0-9a-f]{8}$/i.test(v)&&/[a-f]/i.test(v)) return 'M-TMSI'; if(/^(0x)?[0-9a-f]{10}$/i.test(v)&&/[a-f]/i.test(v)) return 'S-TMSI'; if(/^(0x)?[0-9a-f-]{16,}$/i.test(v)&&/[a-f-]/i.test(v)) return 'TMSI'; return null; };
const maskValue = value => { const v=String(value??''); return v.length>4 ? `••••${v.slice(-4)}` : v; };

// Plans de contrôle proposés par technologie (le plan usager n'a pas de message à chercher).
const CONTROL_INTERFACES = { '5G SA':['N1','N2','N4','SBI'], 'LTE':['S1-MME','S11','S5-C','S6a'] };

// Attributs de démonstration — valeurs fictives, PLMN de test 001/01. En service, la liste vient du
// catalogue observé (GET /sessions/catalog) et les valeurs de la fiche du paramètre.
const DEMO_ATTRIBUTES = [
  [/^NGAP InitialUEMessage/, [
    ['NAS-PDU / message_type','énuméré',[['Registration Request',9],['Service Request',4],['Deregistration Request',1]]],
    ['RRCEstablishmentCause','énuméré',[['mo-Signalling',8],['mo-Data',4],['mt-Access',1],['emergency',1]]],
    ['UserLocationInformation / nr_cell_id','hex',[['0x000000001',10],['0x000000002',4]]],
    ['UserLocationInformation / tAC','hex',[['000001',14]]],
    ['UserLocationInformation / pLMNIdentity','PLMN',[['001/01',14]]],
    ['FiveG-S-TMSI','présence',[['présent',5],['absent',9]]],
    ['UEContextRequest','énuméré',[['requested',14]]],
    ['RAN-UE-NGAP-ID','entier',[['1',5],['2',4],['3',3],['7',2]]],
  ]],
  [/^S1AP InitialUEMessage/, [
    ['NAS-PDU / message_type','énuméré',[['Attach Request',5],['Service Request',2],['Tracking Area Update Request',1]]],
    ['RRC-Establishment-Cause','énuméré',[['mo-Signalling',5],['mo-Data',2],['mt-Access',1]]],
    ['EUTRAN-CGI / cell-ID','hex',[['0x0000101',6],['0x0000102',2]]],
    ['TAI / tAC','hex',[['0001',8]]],
    ['TAI / pLMNidentity','PLMN',[['001/01',8]]],
    ['S-TMSI','présence',[['présent',3],['absent',5]]],
    ['eNB-UE-S1AP-ID','entier',[['1',4],['2',3],['5',1]]],
  ]],
  [/^(NGAP|S1AP) (Uplink|Downlink)NASTransport/, [
    ['NAS-PDU / message_type','énuméré',[['Authentication Request',6],['Authentication Response',6],['Security Mode Command',5],['Security Mode Complete',5],['PDU Session Establishment Request',4],['PDU Session Establishment Reject',1]]],
    ['NAS-PDU / cause','énuméré',[['#27 Missing or unknown DNN',1],['#7 5GS services not allowed',1]]],
    ['AMF-UE-NGAP-ID / MME-UE-S1AP-ID','entier',[['1',9],['2',7],['3',4]]],
  ]],
  [/InitialContextSetup|PDUSessionResourceSetup/, [
    ['Cause','énuméré',[['radioNetwork / radio-connection-with-ue-lost',1],['misc / unspecified',1]]],
    ['PDUSessionID / E-RAB-ID','entier',[['1',5],['5',3]]],
    ['QosFlowIdentifier / QCI','entier',[['9',6],['5',2]]],
    ['UEAggregateMaximumBitRate','débit',[['1 Gbit/s',6],['100 Mbit/s',2]]],
  ]],
  [/^PFCP/, [
    ['Cause','énuméré',[['Request accepted (1)',6],['Session context not found (65)',1]]],
    ['SEID','hex',[['0x0000000000000001',3],['0x0000000000000002',3]]],
    ['Node ID','FQDN',[['smf.demo.lab',4],['upf.demo.lab',3]]],
    ['Create PDR / PDR ID','entier',[['1',3],['2',3]]],
    ['Create FAR / Apply Action','énuméré',[['FORW',5],['BUFF',1],['DROP',1]]],
  ]],
  [/^(Nsmf|Nudm|Nausf|Namf)/, [
    ['http.status','entier',[['200',6],['201',4],['403',1]]],
    ['http.method','énuméré',[['POST',6],['GET',4],['PUT',1]]],
    ['dnn','chaîne',[['internet',5],['ims',1],['absent',1]]],
    ['sNssai / sst','entier',[['1',7]]],
    ['problemDetails / cause','chaîne',[['DNN_NOT_SUPPORTED',1]]],
    ['pduSessionId','entier',[['1',5],['5',1]]],
  ]],
  [/^GTPv2/, [
    ['Cause','énuméré',[['Request accepted (16)',6],['Context not found (64)',1]]],
    ['APN','chaîne',[['internet',5],['ims',1]]],
    ['EPS Bearer ID','entier',[['5',6]]],
    ['Bearer QoS / QCI','entier',[['9',5],['5',1]]],
    ['RAT Type','énuméré',[['EUTRAN (6)',6]]],
  ]],
  [/^Registration Request$/, [
    ['5GS registration type','énuméré',[['initial registration',6],['mobility registration updating',2],['periodic registration updating',1]]],
    ['5GS mobile identity / type','énuméré',[['SUCI',6],['5G-GUTI',3]]],
    ['ngKSI / TSC','énuméré',[['native',9]]],
    ['Requested NSSAI / sst','entier',[['1',9]]],
    ['UE security capability / 5G-EA','liste',[['EA0, EA1, EA2',9]]],
  ]],
  [/^Attach Request$/, [
    ['EPS attach type','énuméré',[['EPS attach',4],['combined EPS/IMSI attach',1]]],
    ['EPS mobile identity / type','énuméré',[['IMSI',3],['GUTI',2]]],
    ['ESM container / PDN type','énuméré',[['IPv4',4],['IPv4v6',1]]],
  ]],
  [/^PDU Session Establishment (Request|Accept|Reject)/, [
    ['PDU session type','énuméré',[['IPv4',4],['IPv4v6',1]]],
    ['DNN','chaîne',[['internet',4],['absent',1]]],
    ['SSC mode','énuméré',[['SSC mode 1',5]]],
    ['5GSM cause','énuméré',[['#27 Missing or unknown DNN',1]]],
  ]],
  [/^(Authentication|Security Mode|Identity)/, [
    ['Security header type','énuméré',[['plain',6],['integrity protected',5],['integrity protected and ciphered',4]]],
    ['ngKSI / KSI','entier',[['0',9],['1',3]]],
    ['Selected NAS security algorithms','énuméré',[['5G-EA0 / 5G-IA2',5],['EEA0 / EIA2',3]]],
  ]],
  [/^Diameter/, [
    ['Result-Code','entier',[['2001 DIAMETER_SUCCESS',4],['5001 USER_UNKNOWN',1]]],
    ['Visited-PLMN-Id','PLMN',[['001/01',5]]],
    ['RAT-Type','énuméré',[['EUTRAN (1004)',5]]],
    ['Origin-Host','FQDN',[['mme.demo.lab',3],['hss.demo.lab',2]]],
  ]],
];
const demoAttributes = message => (DEMO_ATTRIBUTES.find(([re])=>re.test(String(message)))?.[1] ?? [['Cause','énuméré',[]]]).map(([path,type,values])=>({ path, type, values: values.map(([value,occurrences])=>({ value, occurrences })) }));
const protocolOf = (name, messages) => {
  const protocols = unique(messages.filter(message=>message.interface===name).map(message=>message.protocol).filter(Boolean));
  return protocols.length===1 ? protocols[0] : INTERFACE_PROTOCOL[name];
};

const catalogMessages = catalog => records(catalog?.protocol_tree).flatMap(iface=>records(iface.protocols).flatMap(protocol=>records(protocol.messages).map(message=>({interface:iface.interface,protocol:protocol.protocol,name:message.message,occurrences:message.detail?.occurrences??0,params:records(message.detail?.params)}))));
// Démo : les messages réellement présents dans les sessions fictives, comptés par interface.
// Une interface peut porter plusieurs protocoles : NAS dans N2 et S1-MME, un service par API sur SBI.
const NAS_PROTOCOL = { N2:'NAS-5GS', 'S1-MME':'NAS-EPS' };
const demoMessages = (rows) => { const map=new Map(); const add=(iface,protocol,name)=>{ const key=`${iface}|${protocol}|${name}`; const cur=map.get(key)??{interface:iface,protocol,name,occurrences:0}; cur.occurrences+=1; map.set(key,cur); };
  rows.forEach(row=>records(row.d?.msgs).forEach(m=>{ const iface=String(m[0]); const name=String(m[1]).replace(/ ×[\d  ]+ \((UL|DL)\)$/,''); add(iface, iface==='SBI' ? name.split(' ')[0] : (INTERFACE_PROTOCOL[iface]??'—'), name); if (NAS_PROTOCOL[iface] && m[3]) add(iface, NAS_PROTOCOL[iface], String(m[3])); })); return [...map.values()]; };

const Card = ({n,title,sub,children,className=''}) => <section className={`polaris-card px-5 py-4 ${className}`}><div className="flex items-baseline gap-2.5 mb-3"><Icon>{n}</Icon><h2 className="text-[14px] font-semibold text-foreground">{title}</h2>{sub&&<span className="text-[12px] text-muted-foreground">{sub}</span>}</div>{children}</section>;
const Cap = ({children}) => <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-2">{children}</div>;
const Column = ({step,title,unit,children}) => <div className="flex min-h-0 min-w-0 flex-col border-r border-border last:border-r-0"><div className="h-8 shrink-0 px-3 flex items-center gap-2 border-b border-border bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{step&&<span className="grid h-4 w-4 place-items-center rounded-full bg-card border border-border font-mono text-[10px] normal-case text-ink-2">{step}</span>}{title}{unit&&<span className="ml-auto normal-case font-normal tracking-normal text-muted-foreground">{unit}</span>}</div><div className="flex-1 min-h-0 overflow-auto scroll-thin p-1.5">{children}</div></div>;
const Pick = ({active,children,right,...props}) => <button type="button" {...props} className={`w-full min-h-8 px-2.5 py-1 rounded-md flex items-center gap-2 text-left text-[12.5px] ${active?'bg-brand-soft text-brand font-semibold':'text-ink-2 hover:bg-surface-2'}`}><span className="min-w-0 flex-1 truncate">{children}</span>{right}</button>;

let blockSeq=0; const newBlockId = () => `b${++blockSeq}`;
// Reconstruit les blocs d'une requête existante : identités ensemble, un bloc par message, les autres filtres (modèles) à part.
const initBlocks = conds => { const list=(conds||[]).filter(c=>c[1]); const out=[]; const ids=list.filter(c=>['IMSI','TMSI','S-TMSI','M-TMSI','IMEI','MSISDN'].includes(c[0])); if(ids.length) out.push({id:newBlockId(),mode:'identity',conds:ids});
  const byMsg=new Map(); for(const c of list.filter(c=>c[0]==='Message'||c[0]==='Paramètre')) { const k=`${c[3]}|${c[1]}`; byMsg.set(k,[...(byMsg.get(k)||[]),c]); } for(const cs of byMsg.values()) out.push({id:newBlockId(),mode:'protocol',conds:cs});
  const other=list.filter(c=>!out.some(b=>b.conds.includes(c))); for(const c of other) out.push({id:newBlockId(),mode:'generic',conds:[c]});
  return out.length?out:[{id:newBlockId(),mode:'all',conds:[]}]; };
export const criterionLabel = criterion => {
  if (!criterion?.[1]) return 'incomplet';
  if (IDENTITY_KEYS.includes(criterion[0])) return `${IDENTITY_KINDS.find(x=>x.k===criterion[0]).l} = ${maskValue(criterion[1])}`;
  if (criterion[0] === 'Paramètre') return `${criterion[1]} · ${criterion[5]} = ${String(criterion[7]).split(' | ').join(' ou ')}`;
  if (criterion[0] === 'Message') return `${criterion[1]} présent`;
  return `${criterion[0]} ${criterion[2]||'='} ${criterion[1]}`;
};

function ObservedValues({selected,enabled,render}) {
  const detail = useQueryCatalogParam(selected, enabled);
  const values = records(detail.data?.data?.observed_values).map(item=>({ value:String(item.value ?? item), occurrences:item.occurrences ?? item.count ?? null }));
  return render(values, detail.isFetching);
}

function IdentitySearch({d,up,demo}) {
  const [kind,setKindState] = useState('IMSI');
  const [manual,setManual] = useState(false);
  const [value,setValueState] = useState('');
  const setKind = next => { setKindState(next); setManual(true); };
  const setValue = next => { setValueState(next); if(!next) setManual(false); else if(!manual) { const found=detectIdentityKind(next); if(found) setKindState(found); } };
  const detected = !manual && value.trim() ? detectIdentityKind(value) : null;
  const def = IDENTITY_KINDS.find(x=>x.k===kind);
  const clean = def.digits ? value.replace(/\D/g,'') : value.trim();
  const identities = d.conds.filter(c=>IDENTITY_KEYS.includes(c[0]));
  // 2.9.3 (b) (cœur #13 7392830832, CLAUDE1 7392868443) — seul l'IMSI/SUPI est cherchable par l'Analyzer.
  const unsupportedOf = k => demo ? null : identityKindSupport(k);
  const unsupported = unsupportedOf(kind);
  const add = () => { if (!clean || unsupported) return; if (d.conds.some(c=>c[0]===kind&&c[1]===clean)) { setValue(''); return; } up({conds:[...d.conds,[kind,clean,'=']]}); setValue(''); };
  return <div className="space-y-4">
    <div><Cap>Type d’identifiant <span className="normal-case font-normal tracking-normal">· reconnu à la saisie, modifiable</span></Cap>
      <div role="radiogroup" aria-label="Type d’identifiant" className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-6">
        {IDENTITY_KINDS.map(item=><button key={item.k} type="button" role="radio" aria-checked={kind===item.k} disabled={!!unsupportedOf(item.k)} title={unsupportedOf(item.k)||identityKindNote(item.k)||undefined} onClick={()=>setKind(item.k)} className={`h-[52px] rounded-lg border px-3 text-left transition disabled:opacity-45 disabled:cursor-not-allowed ${kind===item.k?'border-[var(--app-accent)] bg-brand-soft':'border-border bg-card hover:border-border-strong'}`}><div className={`text-[12.5px] font-semibold ${kind===item.k?'text-brand':'text-foreground'}`}>{item.l}</div><div className="truncate text-[10.5px] text-muted-foreground">{item.hint}</div></button>)}
      </div>
    </div>
    <div><Cap>Valeur exacte <span className="normal-case font-normal tracking-normal">· collez directement un IMSI, un IMEI, un MSISDN ou un TMSI</span></Cap>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label={`Valeur ${def.l}`} value={value} onChange={e=>setValue(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') add(); }} placeholder={def.hint} className="h-10 min-w-[280px] flex-1 rounded-lg border border-border bg-card px-3 font-mono text-[13px] outline-none focus:border-[var(--app-accent)]"/>
        <button type="button" onClick={add} disabled={!clean||!!unsupported} className="h-10 px-4 rounded-lg bg-[var(--app-accent)] text-white text-[13px] font-semibold disabled:opacity-40">Ajouter</button>
      </div>
      {unsupported&&<div role="status" className="mt-2 text-[11.5px] text-warning">{unsupported}</div>}
      {/* 2.9.5 (cœur #13 7404400001) — la recherche TMSI ne voit que les sessions décodées NAS. */}
      {!unsupported&&identityKindNote(kind)&&<div role="note" className="mt-2 text-[11.5px] text-muted-foreground">{identityKindNote(kind)}</div>}
      {detected&&<div className="mt-2 text-[11.5px] text-brand">Type reconnu automatiquement : <b>{IDENTITY_KINDS.find(x=>x.k===detected).l}</b> — cliquez un autre type pour le corriger.</div>}
      <p className="mt-2 text-[11.5px] text-muted-foreground">Recherche sur tous les plans de contrôle du périmètre. La valeur est masquée dès qu’elle est ajoutée ; plusieurs identifiants peuvent être cumulés.</p>
    </div>
    {identities.length>0&&<div><Cap>Identifiants ajoutés</Cap><div className="flex flex-wrap gap-2">{identities.map((c,i)=><span key={`${c[0]}-${c[1]}-${i}`} className="inline-flex items-center gap-2 h-8 pl-3 pr-1 rounded-full border border-border bg-card text-[12px]"><b className="font-semibold">{IDENTITY_KINDS.find(x=>x.k===c[0]).l}</b><span className="font-mono">{maskValue(c[1])}</span><button type="button" aria-label="Retirer" onClick={()=>up({conds:d.conds.filter(x=>x!==c)})} className="w-6 h-6 rounded-full grid place-items-center text-subtle hover:bg-muted hover:text-danger">×</button></span>)}</div></div>}
  </div>;
}

function ProtocolExplorer({d,up,messages,demo,queryApiEnabled,catalog}) {
  const interfaces = useMemo(()=>{ const allowed=CONTROL_INTERFACES[d.rat]??[]; const seen=unique(messages.map(m=>m.interface)); const list=allowed.filter(name=>seen.includes(name)); return list.length?list:seen.filter(name=>!['N3','S1-U','S5-U','N6','SGi'].includes(name)); },[messages,d.rat]);
  const [iface,setIface] = useState(null);
  const [proto,setProto] = useState(null);
  const [message,setMessage] = useState(null);
  const [filter,setFilter] = useState('');
  const [attrFilter,setAttrFilter] = useState('');
  const [openAttr,setOpenAttr] = useState(null);
  const current = interfaces.includes(iface) ? iface : interfaces[0] ?? null;
  const jumping = useRef(false);
  const [query,setQuery] = useState('');
  const [pending,setPending] = useState(null);
  const controlMessages = useMemo(()=>messages.filter(m=>interfaces.includes(m.interface)),[messages,interfaces]);
  const q = query.trim().toLowerCase();
  const hits = useMemo(()=>{ if(!q) return []; const out=[]; controlMessages.forEach(m=>{ if(`${m.name} ${interfaceProtocolLabel(m.interface,m.protocol)} ${m.protocol}`.toLowerCase().includes(q)) out.push({m,attr:null}); (demo?demoAttributes(m.name):records(m.params).map(x=>({path:x.param_path}))).forEach(a=>{ if(String(a.path).toLowerCase().includes(q)) out.push({m,attr:a.path}); }); }); return out.sort((a,b)=>(a.attr?1:0)-(b.attr?1:0)||b.m.occurrences-a.m.occurrences).slice(0,12); },[q,controlMessages,demo]);
  const frequent = useMemo(()=>[...controlMessages].sort((a,b)=>b.occurrences-a.occurrences).slice(0,6),[controlMessages]);
  const jump = (m,attr=null) => { jumping.current=true; setIface(m.interface); setPending({protocol:m.protocol,name:m.name,attr}); setQuery(''); };
  const protocols = useMemo(()=>{ const names=unique(messages.filter(m=>m.interface===current).map(m=>m.protocol)); const main=INTERFACE_PROTOCOL[current]; return names.sort((a,b)=>(a===main?-1:b===main?1:a.localeCompare(b))); },[messages,current]);
  const protocol = current ? (protocols.includes(proto) ? proto : protocols[0] ?? null) : null;
  // Saut depuis la recherche ou un raccourci : les trois niveaux sont posés ensemble,
  // et les remises à zéro en cascade sont suspendues le temps que la sélection se stabilise.
  useEffect(()=>{ if(jumping.current) return; setProto(null); },[current]);
  useEffect(()=>{ if(jumping.current) return; setMessage(null); setOpenAttr(null); setFilter(''); },[current,protocol]);
  useEffect(()=>{ if(jumping.current) return; setOpenAttr(null); setAttrFilter(''); },[message]);
  useEffect(()=>{ if(!pending) return; jumping.current=true; setProto(pending.protocol); setMessage(pending.name); setFilter(''); setAttrFilter(''); setOpenAttr(pending.attr); setPending(null); const timer=setTimeout(()=>{ jumping.current=false; document.querySelector('[data-picked-message="true"]')?.scrollIntoView({block:'nearest'}); },60); return ()=>clearTimeout(timer); },[pending]);
  const list = messages.filter(m=>m.interface===current&&m.protocol===protocol).filter(m=>!filter.trim()||m.name.toLowerCase().includes(filter.trim().toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
  const picked = message ? messages.find(m=>m.interface===current&&m.protocol===protocol&&m.name===message) : null;
  const attributes = useMemo(()=>{ if(!picked) return []; if(demo) return demoAttributes(picked.name); return records(picked.params).map(param=>({ path:param.param_path, type:param.type??'', occurrences:param.occurrences, values:null })); },[picked,demo]);
  const shownAttributes = attributes.filter(a=>!attrFilter.trim()||a.path.toLowerCase().includes(attrFilter.trim().toLowerCase()));
  const isWhole = picked && d.conds.some(c=>c[0]==='Message'&&c[1]===picked.name&&c[3]===current);
  const condOf = path => d.conds.find(c=>c[0]==='Paramètre'&&c[1]===picked?.name&&c[3]===current&&c[5]===path);
  const valuesOf = path => { const c=condOf(path); return c?String(c[7]).split(' | '):[]; };
  const anyValue = picked && d.conds.some(c=>c[0]==='Paramètre'&&c[1]===picked.name&&c[3]===current);
  const toggleWhole = () => up({conds:isWhole?d.conds.filter(c=>!(c[0]==='Message'&&c[1]===picked.name&&c[3]===current)):[...d.conds,['Message',picked.name,'=',current,'Message','',protocol,'']]});
  const toggleValue = (path,value) => {
    const existing=condOf(path); const values=valuesOf(path); const next=values.includes(value)?values.filter(v=>v!==value):[...values,value];
    const rest=d.conds.filter(c=>c!==existing&&!(c[0]==='Message'&&c[1]===picked.name&&c[3]===current));
    up({conds:next.length?[...rest,['Paramètre',picked.name,next.length>1?'dans':'=',current,'Paramètre',path,protocol,next.join(' | ')]]:rest});
  };
  const setAll = (path,values) => { const existing=condOf(path); const rest=d.conds.filter(c=>c!==existing); up({conds:values.length?[...rest,['Paramètre',picked.name,values.length>1?'dans':'=',current,'Paramètre',path,protocol,values.join(' | ')]]:rest}); };
  const valueList = (attribute,values,loading) => loading ? <div className="px-2 py-1.5 text-[11.5px] text-muted-foreground">Chargement des valeurs observées…</div> : values.length===0 ? <div className="px-2 py-1.5 text-[11.5px] text-muted-foreground">Aucune valeur observée pour cet attribut.</div> : <div>
    <div className="flex items-center gap-3 px-2 pb-1 text-[11px]"><button type="button" onClick={()=>setAll(attribute.path,values.map(v=>v.value))} className="text-brand">Tout cocher</button><button type="button" onClick={()=>setAll(attribute.path,[])} className="text-brand">Tout décocher</button><span className="ml-auto text-subtle">occurrences</span></div>
    {values.map(item=>{ const on=valuesOf(attribute.path).includes(item.value); return <label key={item.value} className={`flex items-center gap-2 h-7 px-2 rounded cursor-pointer text-[12px] ${on?'bg-brand-soft':'hover:bg-surface-2'}`}><input type="checkbox" checked={on} onChange={()=>toggleValue(attribute.path,item.value)} aria-label={`${attribute.path} = ${item.value}`}/><span className="min-w-0 flex-1 truncate font-mono" title={item.value}>{item.value}</span>{item.occurrences!=null&&<span className="font-mono text-[11px] text-muted-foreground tabular-nums">{item.occurrences}</span>}</label>; })}
  </div>;
  return <div>
    <div className="relative mb-2.5 flex flex-wrap items-center gap-3">
      <div className="relative min-w-[300px] flex-1 max-w-[560px]">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"><path d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.35-4.35"/></svg>
        <input aria-label="Rechercher un message ou un attribut" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'&&hits[0]) jump(hits[0].m,hits[0].attr); if(e.key==='Escape') setQuery(''); }} placeholder="Aller directement à un message ou un attribut : Initial UE, Registration, cause, DNN…" className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-[13px] outline-none focus:border-[var(--app-accent)]"/>
        {q&&<div role="listbox" aria-label="Résultats" className="absolute inset-x-0 top-11 z-30 max-h-72 overflow-auto scroll-thin rounded-lg border border-border bg-card p-1 shadow-lg">{hits.length?hits.map((hit,position)=><button type="button" role="option" aria-selected={position===0} key={`${hit.m.interface}-${hit.m.protocol}-${hit.m.name}-${hit.attr??''}`} onClick={()=>jump(hit.m,hit.attr)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] hover:bg-surface-2 ${position===0?'bg-surface-2':''}`}><InterfaceBadge name={hit.m.interface} protocol={hit.m.protocol}/><span className="text-muted-foreground">{hit.m.protocol}</span><span className="min-w-0 flex-1 truncate"><b className="font-semibold">{hit.m.name.startsWith(hit.m.protocol+' ')?hit.m.name.slice(hit.m.protocol.length+1):hit.m.name}</b>{hit.attr&&<span className="font-mono text-[11.5px] text-ink-2"> · {hit.attr}</span>}</span><span className="text-[11px] text-muted-foreground">{hit.attr?'attribut':'message'}</span></button>):<div className="p-2 text-[12.5px] text-muted-foreground">Aucun message ni attribut observé ne correspond à « {query.trim()} ».</div>}</div>}
      </div>
      <nav aria-label="Sélection en cours" className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground">{current&&<InterfaceBadge name={current} protocol={protocol}/>}{picked&&<><span>›</span><span className="truncate font-semibold text-foreground">{picked.name.startsWith(protocol+' ')?picked.name.slice(protocol.length+1):picked.name}</span><button type="button" onClick={()=>setMessage(null)} className="ml-1 text-[11.5px] text-brand">changer</button></>}</nav>
    </div>
    <div className="overflow-x-auto rounded-lg border border-border bg-card"><div className="grid" style={{gridTemplateColumns:'minmax(150px,0.7fr) minmax(130px,0.6fr) minmax(230px,1.3fr) minmax(320px,1.8fr)',minWidth:840,height:'clamp(288px, calc(100vh - 470px), 460px)'}}>
      <Column step="a" title="Interface" unit="messages">
        {interfaces.map(name=><Pick key={name} active={current===name} onClick={()=>setIface(name)} right={<span className="font-mono text-[11px] text-muted-foreground tabular-nums">{messages.filter(m=>m.interface===name).length}</span>}><InterfaceBadge name={name} protocol={protocolOf(name,messages)}/></Pick>)}
        {!interfaces.length&&<div className="p-2 text-[12px] text-muted-foreground">Aucun plan de contrôle observé pour {d.rat}.</div>}
      </Column>
      <Column step="b" title="Protocole" unit="messages">
        {current ? protocols.map(name=><Pick key={name} active={protocol===name} onClick={()=>setProto(name)} right={<span className="font-mono text-[11px] text-muted-foreground tabular-nums">{messages.filter(m=>m.interface===current&&m.protocol===name).length}</span>}><InterfaceBadge name={current} protocol={name}/></Pick>) : <div className="p-2 text-[12px] text-muted-foreground">Choisissez une interface.</div>}
      </Column>
      <Column step="c" title="Message" unit="occurrences">
        {current ? <><input aria-label="Rechercher un message" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Rechercher un message…" className="mb-1.5 h-8 w-full rounded-md border border-border px-2.5 text-[12px] outline-none focus:border-[var(--app-accent)]"/>
          {list.map(m=><Pick key={m.name} data-picked-message={message===m.name} active={message===m.name} onClick={()=>setMessage(m.name)} right={<span className="font-mono text-[11px] text-muted-foreground tabular-nums">{m.occurrences}</span>}>{m.name.startsWith(protocol+' ')?m.name.slice(protocol.length+1):m.name}</Pick>)}
          {!list.length&&<div className="p-2 text-[12px] text-muted-foreground">Aucun message ne correspond.</div>}</> : <div className="p-2 text-[12px] text-muted-foreground">Les messages observés apparaissent ici.</div>}
      </Column>
      <Column step="d" title="Attributs et valeurs" unit={picked?`${attributes.length} attribut${attributes.length>1?'s':''}`:null}>
        {!picked ? <div className="p-2">
          <div className="text-[12.5px] text-ink-2">Choisissez un message dans la colonne <b className="font-semibold">c</b> : ses attributs et leurs valeurs observées s’affichent ici, à cocher.</div>
          {frequent.length>0&&<><div className="mt-4 mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Messages les plus observés</div><div className="flex flex-wrap gap-1.5">{frequent.map(m=><button type="button" key={`${m.interface}-${m.protocol}-${m.name}`} onClick={()=>jump(m)} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card pl-1.5 pr-3 text-[12px] text-ink-2 hover:border-[var(--app-accent)] hover:text-brand"><InterfaceBadge name={m.interface} protocol={m.protocol}/>{m.protocol!==INTERFACE_PROTOCOL[m.interface]&&<span className="text-[11px] text-muted-foreground">{m.protocol}</span>}{m.name.startsWith(m.protocol+' ')?m.name.slice(m.protocol.length+1):m.name}</button>)}</div></>}
        </div> : <>
          <label className={`flex items-center gap-2 min-h-9 px-2.5 rounded-md border cursor-pointer text-[12.5px] ${isWhole?'border-[var(--app-accent)] bg-brand-soft':'border-border hover:bg-surface-2'}`}><input type="checkbox" checked={!!isWhole||!!anyValue} disabled={!!anyValue} onChange={toggleWhole} aria-label="Message entier"/><span><b className="font-semibold">Message présent</b> <span className="text-muted-foreground">{anyValue?'— déjà exigé par les valeurs cochées':'— quelles que soient ses valeurs'}</span></span></label>
          <input aria-label="Filtrer les attributs" value={attrFilter} onChange={e=>setAttrFilter(e.target.value)} placeholder="Filtrer les attributs…" className="my-1.5 h-8 w-full rounded-md border border-border px-2.5 text-[12px] outline-none focus:border-[var(--app-accent)]"/>
          {shownAttributes.map(attribute=>{ const open=openAttr===attribute.path; const chosen=valuesOf(attribute.path); return <div key={attribute.path} className={`mb-1 rounded-md border ${chosen.length?'border-[var(--app-accent)]':'border-border'}`}>
            <button type="button" aria-expanded={open} onClick={()=>setOpenAttr(open?null:attribute.path)} className="w-full min-h-8 px-2.5 py-1 flex items-center gap-2 text-left text-[12px]"><span className="text-subtle w-3">{open?'▾':'▸'}</span><span className="min-w-0 flex-1 truncate font-mono" title={attribute.path}>{attribute.path}</span>{attribute.type&&<span className="text-[10.5px] text-subtle">{attribute.type}</span>}{chosen.length>0&&<span className="rounded bg-[var(--app-accent)] px-1.5 text-[10.5px] font-semibold text-white">{chosen.length}</span>}</button>
            {open&&<div className="border-t border-border-subtle p-1.5">{attribute.values ? valueList(attribute,attribute.values,false) : <ObservedValues selected={{interface:current,protocol,message:picked.name,param_path:attribute.path}} enabled={queryApiEnabled} render={(values,loading)=>valueList(attribute,values,loading)}/>}</div>}
          </div>; })}
          {!shownAttributes.length&&<div className="p-2 text-[12px] text-muted-foreground">Aucun attribut ne correspond.</div>}
        </>}
      </Column>
    </div></div>
    <p className="mt-2 text-[11.5px] text-muted-foreground">{demo?'Mode Démo : messages des sessions fictives, attributs et valeurs d’exemple (PLMN de test 001/01).':'Messages, attributs et valeurs réellement observés dans le périmètre et la période choisis.'} Plusieurs valeurs cochées d’un même attribut = l’une ou l’autre.</p>
  </div>;
}

function normalizeDraft(draft) {
  // Un modèle ou une ancienne requête peut porter la technologie comme condition : elle devient le périmètre.
  const ratCond = Array.isArray(draft.conds) ? draft.conds.find(c=>c[0]==='RAT'&&['5G SA','LTE'].includes(c[1])) : null;
  if (ratCond) draft = { ...draft, rat: ratCond[1], conds: draft.conds.filter(c=>c!==ratCond) };
  return {
    ...draft,
    rat: draft.rat || '5G SA',
    nodes: Array.isArray(draft.nodes) ? draft.nodes : [],
    periodMode: draft.periodMode || 'period',
    period: draft.period || '1 h',
    interfaces: Array.isArray(draft.interfaces) ? draft.interfaces : [],
    variableColumns: Array.isArray(draft.variableColumns) ? draft.variableColumns : defaultQueryColumns(Array.isArray(draft.interfaces) ? draft.interfaces : []),
    customColumns: Array.isArray(draft.customColumns) ? draft.customColumns : [],
    conds: Array.isArray(draft.conds) ? draft.conds : [],
    join: draft.join || 'ET',
  };
}


export default function SessionQueryEditor({draft,setDraft,dirty,run,save,cancel,sessionRows=[]}) {
  const d = normalizeDraft(draft);
  const { demo } = usePolarisMode();
  const datasets = useDatasets();
  const version = useVersion();
  const queryApiEnabled = supportsQueryApi(version.data);
  const catalogScope = useMemo(()=>({...(d.rat?{technologies:d.rat}:{}),...(d.periodMode==='run'&&d.scope?{run_id:d.scope}:{})}),[d.rat,d.periodMode,d.scope]);
  const catalog = useQueryCatalog(queryApiEnabled,catalogScope);
  // Étape 3 répétable : chaque critère est un bloc (identité, ou interface · protocole · message) ; « + ET / + OU » en ouvre un nouveau.
  const [blocks,setBlocks] = useState(()=>initBlocks(d.conds));
  const [activeB,setActiveB] = useState(()=>null);
  const [customFrom,setCustomFrom] = useState(d.from||'');
  const [customTo,setCustomTo] = useState(d.to||'');
  // Les colonnes variables suivent les interfaces des critères : aucune étape « Colonnes » à remplir.
  const up = patch => { const next={...d,...patch}; if (patch.conds) { const used=unique(patch.conds.filter(c=>c[0]==='Message'||c[0]==='Paramètre').map(c=>c[3])); next.interfaces=used; next.variableColumns=defaultQueryColumns(used); } setDraft(next); };
  const commit = next => { setBlocks(next); up({conds:next.flatMap(b=>b.conds)}); };
  const addBlock = join => { const b={id:newBlockId(),mode:'identity',conds:[]}; setBlocks([...blocks,b]); setActiveB(b.id); up({join}); };
  const toggle = (key,value) => up({[key]:d[key].includes(value)?d[key].filter(item=>item!==value):[...d[key],value]});

  const rowsForRat = useMemo(()=>sessionRows.filter(row=>!row.rat || row.rat===d.rat || row.technology===d.rat),[sessionRows,d.rat]);
  const observedNodes = useMemo(()=>{ const fromCatalog=unique(records(catalog.data?.data?.network_elements).map(item=>item.role)); return (fromCatalog.length?fromCatalog:unique(rowsForRat.flatMap(row=>Array.isArray(row.d?.nodes)?row.d.nodes:[]))).sort(); },[catalog.data,rowsForRat]);
  const messages = useMemo(()=>{ const fromCatalog=catalogMessages(catalog.data?.data); return fromCatalog.length?fromCatalog:demoMessages(rowsForRat); },[catalog.data,rowsForRat]);
  const runOptions = useMemo(()=>records(datasets.data?.data,'datasets').map(item=>({ id:item.dataset_id ?? item.id ?? null, label:item.name ?? item.label ?? item.dataset_id ?? item.id ?? null })).filter(item=>item.id && item.label),[datasets.data]);

  const estimateKey=JSON.stringify({conds:d.conds,join:d.join,rat:d.rat,nodes:d.nodes,periodMode:d.periodMode,period:d.period,from:d.from,to:d.to,scope:d.scope});
  const [estimateDraft,setEstimateDraft]=useState(d);
  useEffect(()=>{const timer=setTimeout(()=>setEstimateDraft(d),350);return()=>clearTimeout(timer);},[estimateKey]);
  const estimate=useSessionEstimate(estimateDraft);
  const estimateTotal=Number(estimate.data?.meta?.total);
  const hasMessage = (row,name) => records(row.d?.msgs).some(m=>String(m[1]).startsWith(name)||m[3]===name);
  const demoTotal = useMemo(()=>{ if(!demo) return null; const pass=(row,c)=>c[0]==='Message'||c[0]==='Paramètre'?hasMessage(row,c[1]):c[0]==='Résultat'?row.res===c[1]:c[0]==='Procédure'?String(row.proc??'').includes(c[1]):c[0]==='Cause'?String(row.cause??'').includes(c[1]):c[0]==='Interface'?records(row.d?.msgs).some(m=>m[0]===c[1]):true; const tests=d.conds.filter(c=>c[1]&&!IDENTITY_KEYS.includes(c[0])); return rowsForRat.filter(row=>!tests.length||(d.join==='OU'?tests.some(c=>pass(row,c)):tests.every(c=>pass(row,c)))).length; },[demo,rowsForRat,d.conds,d.join]);
  const estimateLabel=demoTotal!=null?demoTotal.toLocaleString('fr-FR'):estimate.isFetching?'calcul…':Number.isFinite(estimateTotal)?estimateTotal.toLocaleString('fr-FR'):'—';

  const criteria = d.conds.filter(c=>c[1]);
  const scopeLabel = d.periodMode==='run' ? (runOptions.find(item=>String(item.id)===String(d.scope))?.label || 'Run non sélectionné') : d.period==='personnalisée' ? 'période personnalisée' : (d.period==='24 h'?'24 dernières heures':d.period==='1 h'?'dernière heure':'15 dernières minutes');
  const summaryPeriod = d.periodMode==='run'
    ? (runOptions.find(item=>String(item.id)===String(d.scope))?.label || d.scope || '—')
    : d.period==='personnalisée' ? `${d.from ? d.from.replace('T',' · ') : '—'} → ${d.to ? d.to.replace('T',' · ') : '—'} · heure locale` : scopeLabel;

  return <div className="flex-1 min-h-0 flex flex-col bg-surface-2">
   <div className="flex-1 min-h-0 overflow-auto scroll-thin"><div className="w-full px-8 py-5 space-y-3.5">
    <header className="flex flex-wrap items-end gap-x-4 gap-y-2">
      <label className="min-w-[280px] flex-1 max-w-[640px]"><span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-1">Nom de la requête</span><input aria-label="Nom de la requête" value={d.name||''} onChange={e=>up({name:e.target.value})} placeholder="Nouvelle requête" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-[16px] font-semibold tracking-[-0.01em] outline-none focus:border-[var(--app-accent)]"/></label>
      <p className="pb-2.5 text-[12.5px] text-muted-foreground">Le périmètre et la période suffisent : la requête rend alors toutes les sessions.</p>
      {dirty&&<span className="ml-auto pb-2.5 text-[11.5px] text-warning">● Modifications non enregistrées</span>}
    </header>

    <div className="grid gap-3.5 lg:grid-cols-2">
      <Card n="1" title="Périmètre réseau" sub="technologie et éléments observés">
        <div className="space-y-4">
          <div><Cap>Technologie (RAT)</Cap><div className="flex gap-2">{['5G SA','LTE'].map(rat=><Button key={rat} active={d.rat===rat} onClick={()=>up({rat,nodes:[],conds:d.conds.filter(c=>IDENTITY_KEYS.includes(c[0]))})}>{rat}</Button>)}</div></div>
          <div><Cap>Éléments de réseau <span className="normal-case font-normal tracking-normal">· aucun choix = tous</span></Cap><div className="flex flex-wrap gap-2">{observedNodes.map(node=><Button key={node} active={d.nodes.includes(node)} onClick={()=>toggle('nodes',node)}>{node}</Button>)}{!observedNodes.length&&<span className="text-[12.5px] text-muted-foreground">Aucun élément remonté par les sessions observées.</span>}</div></div>
        </div>
      </Card>
      <Card n="2" title="Période" sub="horaire de capture ou run de scénario">
        <div className="space-y-4">
          <div className="inline-flex rounded-lg border border-border p-1">{[['period','Plage horaire'],['run','Run de scénario']].map(([value,label])=><button type="button" key={value} onClick={()=>up({periodMode:value,scope:value==='run'?d.scope:''})} className={`h-8 px-3 rounded-md text-[12.5px] ${d.periodMode===value?'bg-[var(--app-accent)] text-white font-semibold':'text-muted-foreground'}`}>{label}</button>)}</div>
          {d.periodMode==='period'?<><div className="flex flex-wrap gap-2">{['15 min','1 h','24 h','personnalisée'].map(period=><Button key={period} active={d.period===period} onClick={()=>up({period})}>{period}</Button>)}</div>{d.period==='personnalisée'&&<div className="flex flex-wrap gap-3"><label className="text-[12px] text-muted-foreground">Début · heure locale<input aria-label="Début personnalisé" type="datetime-local" value={customFrom} onChange={e=>{setCustomFrom(e.target.value);up({from:e.target.value});}} className="block mt-1 h-9 rounded-md border border-border px-2 text-foreground"/></label><label className="text-[12px] text-muted-foreground">Fin · heure locale<input aria-label="Fin personnalisée" type="datetime-local" value={customTo} onChange={e=>{setCustomTo(e.target.value);up({to:e.target.value});}} className="block mt-1 h-9 rounded-md border border-border px-2 text-foreground"/></label></div>}</>:<div>{runOptions.length?<select aria-label="Run de scénario" value={d.scope||''} onChange={e=>up({scope:e.target.value})} className="h-9 min-w-[320px] rounded-md border border-border bg-card px-3 text-[12.5px]"><option value="">Sélectionner un run observé</option>{runOptions.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select>:<div className="text-[12.5px] text-muted-foreground">Aucun run exploitable renvoyé par l’API.</div>}</div>}
        </div>
      </Card>
    </div>

    {blocks.map((b,i)=>{ const openB=activeB===b.id||blocks.length===1; const scoped={...d,conds:b.conds}; const upB=patch=>patch.conds?commit(blocks.map(x=>x.id===b.id?{...x,conds:patch.conds}:x)):up(patch);
      const tabs=[...(i===0?[['all','Toutes les sessions','par défaut']]:[]),['identity','Identité abonné','recherche rapide'],['protocol','Interface · Protocole · Message','attributs et valeurs']];
      const setModeB=value=>{ if(value===b.mode) return; if(value==='all') { const first={id:b.id,mode:'all',conds:[]}; setActiveB(b.id); commit([first]); return; } commit(blocks.map(x=>x.id===b.id?{...x,mode:value,conds:[]}:x)); };
      const removeB=()=>{ const rest=blocks.filter(x=>x.id!==b.id); const next=rest.length?rest:[{id:newBlockId(),mode:'all',conds:[]}]; setActiveB(next[next.length-1].id); commit(next); };
      const summary=<div className="grid gap-1.5">{b.conds.length?b.conds.map((c,k)=><div key={k} className="flex items-center gap-2 rounded-md border border-border bg-card px-3 min-h-9 text-[12px]">{c[3]&&(c[0]==='Message'||c[0]==='Paramètre')?<InterfaceBadge name={c[3]} protocol={c[6]}/>:<span className="rounded-[3px] border border-border bg-surface-2 px-1.5 py-[3px] text-[11px] font-semibold text-ink-2">{IDENTITY_KEYS.includes(c[0])?'Identité':'Filtre'}</span>}<span className="min-w-0 flex-1 truncate font-mono" title={IDENTITY_KEYS.includes(c[0])?undefined:criterionLabel(c)}>{IDENTITY_KEYS.includes(c[0])?`${c[0]} = ${String(c[1]).length>4?'••••'+String(c[1]).slice(-4):c[1]}`:criterionLabel(c)}</span><button type="button" aria-label="Retirer cette condition" title="Retirer cette condition" onClick={()=>upB({conds:b.conds.filter(x=>x!==c)})} className="w-6 h-6 rounded grid place-items-center text-subtle hover:bg-muted hover:text-danger">×</button></div>):<div className="text-[12.5px] text-muted-foreground">Aucune condition choisie pour ce critère.</div>}</div>;
      return <React.Fragment key={b.id}>
        {i>0&&<div className="flex items-center gap-2 pl-5 text-[12px]" role="group" aria-label="Opérateur entre les critères">{['ET','OU'].map(value=><button key={value} type="button" onClick={()=>up({join:value})} aria-pressed={d.join===value} className={`h-7 rounded-md border px-3 font-semibold ${d.join===value?'border-[var(--app-accent)] bg-[var(--app-accent)] text-white':'border-border bg-card text-muted-foreground hover:text-foreground'}`}>{value}</button>)}<span className="text-muted-foreground">{d.join==='OU'?'la session remplit l’un des critères':'la session remplit tous les critères'}{blocks.length>2?' · un seul opérateur pour toute la requête':''}</span></div>}
        <Card n={i===0?'3':`3.${i+1}`} title={i===0?'Affiner la recherche':`Critère ${i+1}`} sub={i===0?'facultatif — sans critère, toutes les sessions du périmètre et de la période sont affichées':b.conds.length?`${b.conds.length} condition${b.conds.length>1?'s':''}`:'à définir'}>
          {!openB&&<div className="flex items-start gap-3"><div className="min-w-0 flex-1">{summary}</div>{b.mode!=='generic'&&<button type="button" onClick={()=>setActiveB(b.id)} className="h-8 px-3 rounded-md border border-border bg-card text-[12px] text-ink-2 hover:border-[var(--app-accent)] hover:text-brand">Modifier</button>}<button type="button" onClick={removeB} className="h-8 px-3 rounded-md border border-border bg-card text-[12px] text-ink-2 hover:border-danger hover:text-danger">Retirer</button></div>}
          <div className={openB?'':'hidden'}>
            {b.mode==='generic' ? <div className="flex items-start gap-3"><div className="min-w-0 flex-1">{summary}</div><button type="button" onClick={removeB} className="h-8 px-3 rounded-md border border-border bg-card text-[12px] text-ink-2 hover:border-danger hover:text-danger">Retirer</button></div> : <>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div role="tablist" aria-label="Mode de recherche" className="inline-flex flex-wrap rounded-lg border border-border p-1 bg-card">
                {tabs.map(([value,label,hint])=><button key={value} type="button" role="tab" aria-selected={b.mode===value} onClick={()=>setModeB(value)} className={`h-9 px-4 rounded-md text-[12.5px] flex items-center gap-2 ${b.mode===value?'bg-[var(--app-accent)] text-white font-semibold':'text-muted-foreground hover:text-foreground'}`}>{label}<span className={`text-[11px] font-normal ${b.mode===value?'text-white/80':'text-subtle'}`}>{hint}</span></button>)}
              </div>
              {blocks.length>1&&<button type="button" onClick={removeB} className="ml-auto h-8 px-3 rounded-md border border-border bg-card text-[12px] text-ink-2 hover:border-danger hover:text-danger">Retirer ce critère</button>}
            </div>
            {b.mode==='all' ? <div className="rounded-lg border border-dashed border-border bg-surface-2 px-4 py-4 text-[12.5px] text-ink-2"><b className="font-semibold">Aucun critère : la requête rend toutes les sessions</b> <span className="text-muted-foreground">— {d.rat}{d.nodes.length?`, ${d.nodes.join(' · ')}`:', tous les éléments de réseau'}, {scopeLabel}.</span><div className="mt-1 text-[11.5px] text-muted-foreground">Vous pouvez exécuter tout de suite, puis filtrer dans la liste. Pour cibler un abonné ou un message, choisissez un des deux autres onglets.</div></div>
              : b.mode==='identity' ? <IdentitySearch d={scoped} up={upB} demo={demo}/> : <ProtocolExplorer d={scoped} up={upB} messages={messages} demo={demo&&!catalogMessages(catalog.data?.data).length} queryApiEnabled={queryApiEnabled} catalog={catalog.data?.data}/>}
            </>}
          </div>
        </Card>
      </React.Fragment>; })}
    {blocks[blocks.length-1].conds.length>0&&<div className="flex flex-wrap items-center gap-2 pl-5 text-[12.5px]"><span className="font-semibold text-foreground">Ajouter un critère</span>{[['ET','et aussi'],['OU','ou bien']].map(([value,hint])=><button key={value} type="button" onClick={()=>addBlock(value)} title={blocks.length>1&&d.join!==value?`Passe toute la requête en ${value} : un seul opérateur par requête`:undefined} className="h-8 pl-2.5 pr-3 rounded-md border border-border bg-card inline-flex items-center gap-1.5 font-semibold text-ink-2 hover:border-[var(--app-accent)] hover:text-brand"><span className="text-[15px] leading-none">+</span>{value}<span className="font-normal text-muted-foreground">{hint}</span></button>)}<span className="text-muted-foreground">ouvre un nouveau choix : identité abonné ou interface · protocole · message</span></div>}
   </div></div>
   <footer className="shrink-0 min-w-0 bg-card border-t border-border px-4 sm:px-8">
     <section aria-label="Résumé de la requête" className="max-h-36 overflow-auto scroll-thin py-3 text-[12px] tabular-nums">
       <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-2"><h2 className="text-[13px] font-semibold text-foreground">Résumé de la requête</h2><span className="min-w-0 break-all text-muted-foreground">{d.name||'Nouvelle requête'}</span></div>
       <dl className="flex flex-wrap gap-x-6 gap-y-1.5 text-ink-2">
         <div className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">Périmètre</dt><dd className="break-words">{d.rat} · {d.nodes.length?d.nodes.join(' · '):'Tous les éléments de réseau'}</dd></div>
         <div className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{d.periodMode==='run'?'Run de scénario':'Période'}</dt><dd className="break-words">{summaryPeriod}</dd></div>
       </dl>
       {criteria.length ? <ol className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">{criteria.map((c,i)=><li key={i} className="flex min-w-0 max-w-full items-start gap-2">{i>0&&<span className="font-semibold text-brand">{d.join}</span>}<div className="min-w-0 flex flex-wrap items-center gap-2">{c[3]&&(c[0]==='Message'||c[0]==='Paramètre')&&<InterfaceBadge name={c[3]} protocol={c[6]}/>}<span className="break-all text-foreground">{criterionLabel(c)}</span></div></li>)}</ol> : <p className="mt-2 text-ink-2">Toutes les sessions du périmètre et de la période · aucun critère supplémentaire</p>}
     </section>
     <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle py-2">
       <div className="mr-auto text-right leading-tight" title="Estimation sans exécution"><div className="text-[18px] font-semibold tabular-nums text-foreground" aria-label="Estimation des sessions">{estimateLabel}</div><div className="text-[10.5px] text-muted-foreground">sessions estimées</div></div>
       <ActionButton type="button" variant="outline" onClick={cancel}>Annuler</ActionButton>
       <ActionButton type="button" variant="outline" onClick={save}>Enregistrer</ActionButton>
       <ActionButton type="button" onClick={run} className="bg-brand text-primary-foreground hover:bg-brand/90">{criteria.length?'Exécuter →':'Afficher toutes les sessions →'}</ActionButton>
     </div>
   </footer>
  </div>;
}
