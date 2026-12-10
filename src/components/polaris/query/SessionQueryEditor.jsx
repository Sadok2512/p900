import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { records, supportsQueryApi, useAvailableCauses, useAvailableProcedures, useQueryCatalog, useQueryCatalogParam, querySupport, useVersion, usePolarisMode, identityKindSupport, identityKindNote } from '@/lib/polaris-api';
import { INTERFACE_PROTOCOL, interfaceProtocolLabel } from '@/lib/polaris-ui/interfaceProtocol';
import { CATALOG_DEFAULT_KEYS } from '@/lib/polaris-ui/column-catalog';
import { InterfaceBadge } from '../ui/InterfaceBadge';
import { Button as ActionButton } from '@/components/ui/button';

import { ChartNoAxesCombined, Check, Filter, LoaderCircle, Play } from 'lucide-react';
import TimeRangeSelector from '../kpi/TimeRangeSelector';
import { formatTimestamp } from '../kpi/time-range';
import { QUERY_PERIODS, queryPeriodOption } from '@/lib/query-period';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { acceptsManualCriterion, criteriaValues } from './criteria-values';
import DocHelp from '../docs/DocHelp';
import { QUERY_HELP, QUERY_HELP_SLUG } from '../docs/docs-rules';
import { availableCauses, availableProcedures, causeCondition, procedureCondition, proceduresUnsupported, isOutcomeCondition, outcomeLabel, FAILURE_CONDITION, PROCEDURE_OUTCOMES, PROCEDURES_MIN_ANALYZER } from './outcome-criteria';
import './session-query-editor.css';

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
const maskValue = value => { const v=String(value??''); return v.length>4 ? `••••${v.slice(-4)}` : '••••'; };

// Plans de contrôle proposés par technologie (le plan usager n'a pas de message à chercher).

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

export const catalogMessages = catalog => records(catalog?.protocol_tree).flatMap(iface=>records(iface.protocols).flatMap(protocol=>records(protocol.messages).map(message=>({interface:iface.interface,protocol:protocol.protocol,name:message.message,params:records(message.detail?.params)}))));
// Démo : les messages réellement présents dans les sessions fictives, comptés par interface.
// Une interface peut porter plusieurs protocoles : NAS dans N2 et S1-MME, un service par API sur SBI.
const NAS_PROTOCOL = { N2:'NAS-5GS', 'S1-MME':'NAS-EPS' };
const demoMessages = (rows) => { const map=new Map(); const add=(iface,protocol,name)=>{ const key=`${iface}|${protocol}|${name}`; const cur=map.get(key)??{interface:iface,protocol,name}; map.set(key,cur); };
  rows.forEach(row=>records(row.d?.msgs).forEach(m=>{ const iface=String(m[0]); const name=String(m[1]).replace(/ ×[\d  ]+ \((UL|DL)\)$/,''); add(iface, iface==='SBI' ? name.split(' ')[0] : (INTERFACE_PROTOCOL[iface]??'—'), name); if (NAS_PROTOCOL[iface] && m[3]) add(iface, NAS_PROTOCOL[iface], String(m[3])); })); return [...map.values()]; };

export const Card = ({title,children}) => <section className="query-builder-panel"><h2 className="mb-2 text-sm font-semibold text-foreground">{title}</h2>{children}</section>;
const Cap = ({children}) => <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-2">{children}</div>;
export function NetworkScope({rat,nodes,observedNodes,onRat,onNode,disabled,note,english=false}) {
  const L=(fr,en)=>english?en:fr;
  return <Card title={L('Périmètre réseau','Network scope')}>
        <div className="space-y-2">
          <div><Cap>{L('Technologie (RAT)','Technology (RAT)')}</Cap><div className="flex gap-2">{['','LTE','5G NSA','5G SA'].map(value=><Button key={value} active={rat===value} disabled={disabled} onClick={()=>onRat(value)}>{value||L('Toutes','All')}</Button>)}</div></div>
          <div><Cap>{L('Éléments de réseau','Network elements')}</Cap><div className="flex flex-wrap gap-2">{observedNodes.map(node=><Button key={node} active={nodes.includes(node)} disabled={disabled} onClick={()=>onNode(node)}>{node}</Button>)}{!observedNodes.length&&<span className="text-[12.5px] text-muted-foreground">{L("Aucun élément observé.","No network elements observed.")}</span>}</div></div>
          {note&&<p className="text-xs text-muted-foreground">{note}</p>}
        </div>
      </Card>;
}
export function BuilderName({label,placeholder,value,onChange}) {
  return <label className="min-w-0 flex-1 max-w-[540px]"><span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-1">{label}</span><input aria-label={label} value={value} onChange={event=>onChange(event.target.value)} placeholder={placeholder} className="h-8 w-full rounded-lg border border-border bg-card px-3 text-[14px] font-semibold tracking-[-0.01em] outline-none focus:border-[var(--app-accent)]"/></label>;
}
export function BuilderFooter({label,summary,children}) {
  return <footer className="query-builder-actions" aria-label={label}>
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">{summary}</div>
    {children}
  </footer>;
}
export function CriteriaBar({label,count,children,actions}) {
  return <section aria-label={label} className="query-builder-criteria">
    <strong>{count}</strong>
    <div className="query-builder-chips">{children}</div>
    {actions}
  </section>;
}
export function ApplyCriteria({disabled,onClick,label='Appliquer'}) {
  return <ActionButton type="button" disabled={disabled} onClick={onClick} className="ml-auto query-builder-primary"><Check size={14}/> {label}</ActionButton>;
}
const Column = ({title,unit,children}) => <div className="query-builder-column"><div className="query-builder-column-head">{title}{unit&&<span className="ml-auto font-normal text-muted-foreground">{unit}</span>}</div><div className="min-h-0 flex-1 overflow-auto scroll-thin p-1.5">{children}</div></div>;
const Pick = ({active,children,right,...props}) => <button type="button" {...props} className={`w-full min-h-8 px-2.5 py-1 rounded-md flex items-center gap-2 text-left text-[12.5px] ${active?'bg-brand-soft text-brand font-semibold':'text-ink-2 hover:bg-surface-2'}`}><span className="min-w-0 flex-1 truncate">{children}</span>{right}</button>;

let blockSeq=0; const newBlockId = () => `b${++blockSeq}`;
// Reconstruit les blocs d'une requête existante : identités ensemble, un bloc par message, les autres filtres (modèles) à part.
const initBlocks = conds => { const list=(conds||[]).filter(c=>c[1]); const out=[]; const ids=list.filter(c=>['IMSI','TMSI','S-TMSI','M-TMSI','IMEI','MSISDN'].includes(c[0])); if(ids.length) out.push({id:newBlockId(),mode:'identity',conds:ids});
  const byMsg=new Map(); for(const c of list.filter(c=>c[0]==='Message'||c[0]==='Paramètre')) { const k=`${c[3]}|${c[6]}|${c[1]}`; byMsg.set(k,[...(byMsg.get(k)||[]),c]); } for(const cs of byMsg.values()) out.push({id:newBlockId(),mode:'protocol',conds:cs});
  const outcome=list.filter(isOutcomeCondition); if(outcome.length) out.push({id:newBlockId(),mode:'outcome',conds:outcome});
  const other=list.filter(c=>!out.some(b=>b.conds.includes(c))); for(const c of other) out.push({id:newBlockId(),mode:'generic',conds:[c]});
  return out.length?out:[{id:newBlockId(),mode:'all',conds:[]}]; };
const protocolCondition = c => c[0]==='Message'||c[0]==='Paramètre';
function criterionDetails(c,english) {
  const all=english?'All':'Toutes les valeurs';
  const values=String(c[7]??'').split(' | ').filter(Boolean);
  if(c[0]==='Message')return [c[1],all,all];
  if(c[0]==='Paramètre'){
    const detail=c[8]==='pending'?(english?'Select a value':'Sélectionnez une valeur')
      : c[8]==='all'?`${c[5]} = ${all}`
      : values.length>5?`${c[5]} · ${values.length} ${english?'selected values':'valeurs sélectionnées'}`
      : values.length>1?`${c[5]} IN (${values.join(', ')})`:`${c[5]} ${c[2]||'='} ${values[0]??''}`;
    return [c[1],detail,values.length?`${c[5]} · ${values.join(', ')}`:detail];
  }
  if(IDENTITY_KEYS.includes(c[0]))return [IDENTITY_KINDS.find(x=>x.k===c[0]).l,maskValue(c[1])];
  if(c[0]==='Procédure')return [`${english?'Procedure':'Procédure'} · ${c[1]}`,outcomeLabel(c[3],english)];
  if(c[0]==='Cause'&&c[3])return ['Cause',`${c[3]} · ${c[1]}`];
  if(c[0]==='Résultat'&&isOutcomeCondition(c))return [english?'Result':'Résultat',english?'Failure':'Échec'];
  return [c[0],`${c[2]||'='} ${c[1]}`];
}

function CriterionRow({condition,english,onEdit,onRemove}) {
  const [name,detail,title]=criterionDetails(condition,english);
  return <div className="query-criterion-row">
    {protocolCondition(condition)&&condition[3]?<InterfaceBadge name={condition[3]} protocol={condition[6]}/>
      :<span className="text-muted-foreground text-xs">{IDENTITY_KEYS.includes(condition[0])?(english?'Subscriber identity':'Identité abonné'):(english?'Filter':'Filtre')}</span>}
    <div className="min-w-0 flex-1">
      <div className="truncate" title={name}>{name}</div>
      <div className="truncate text-muted-foreground" title={title}>{detail}</div>
    </div>
    {onEdit&&<ActionButton type="button" variant="ghost" onClick={onEdit}>{english?'Edit':'Modifier'}</ActionButton>}
    <ActionButton type="button" variant="ghost" aria-label={english?'Remove criterion':'Retirer ce critère'} onClick={onRemove}>×</ActionButton>
  </div>;
}

function SelectAllValues({all,some,disabled,label,onChange}) {
  const input=useRef(null);
  useEffect(()=>{if(input.current)input.current.indeterminate=some&&!all;},[all,some]);
  return <label className="flex items-center gap-1">
    <input ref={input} type="checkbox" checked={all} disabled={disabled} onChange={onChange}/>{label}
  </label>;
}

function ObservedValues({selected,enabled,render}) {
  const detail = useQueryCatalogParam(selected, enabled);
  const values = criteriaValues(detail.data?.data?.observed_values).sort((a,b)=>a.value.localeCompare(b.value,undefined,{numeric:true}));
  if(detail.isError)return <div role="alert" className="p-2 text-xs text-danger">Valeurs indisponibles. <button type="button" onClick={()=>void detail.refetch()}>Réessayer</button></div>;
  return render(values, detail.isFetching, detail.data?.data?.truncated===true);
}

function IdentitySearch({d,up,demo,english,editing}) {
  const L=(fr,en)=>english?en:fr;
  const [target,setTarget]=useState(editing);
  const [kind,setKindState] = useState(editing?.[0]??'IMSI');
  const [manual,setManual] = useState(!!editing);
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
  const add = () => { if (!clean || unsupported) return; if (d.conds.some(c=>c[0]===kind&&c[1]===clean)) { setValue(''); return; } up({conds:target&&d.conds.includes(target)?d.conds.map(c=>c===target?[kind,clean,'=']:c):[...d.conds,[kind,clean,'=']]}); setTarget(null); setValue(''); };
  return <div className="space-y-2">
    <div><Cap>{L('Type d’identifiant','Identity type')}</Cap>
      <div role="radiogroup" aria-label={L("Type d’identifiant","Identity type")} className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-6">
        {IDENTITY_KINDS.map(item=><button key={item.k} type="button" role="radio" aria-checked={kind===item.k} disabled={!!unsupportedOf(item.k)} title={unsupportedOf(item.k)||identityKindNote(item.k)||undefined} onClick={()=>setKind(item.k)} className={`h-[52px] rounded-lg border px-3 text-left transition disabled:opacity-45 disabled:cursor-not-allowed ${kind===item.k?'border-[var(--app-accent)] bg-brand-soft':'border-border bg-card hover:border-border-strong'}`}><div className={`text-[12.5px] font-semibold ${kind===item.k?'text-brand':'text-foreground'}`}>{item.l}</div><div className="truncate text-[10.5px] text-muted-foreground">{item.hint}</div></button>)}
      </div>
    </div>
    <div><Cap>{L('Valeur exacte','Exact value')}</Cap>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label={`${L("Valeur","Value")} ${def.l}`} value={value} onChange={e=>setValue(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') add(); }} placeholder={def.hint} className="h-10 min-w-[280px] flex-1 rounded-lg border border-border bg-card px-3 font-mono text-[13px] outline-none focus:border-[var(--app-accent)]"/>
        <button type="button" onClick={add} disabled={!clean||!!unsupported} className="h-10 px-4 rounded-lg bg-[var(--app-accent)] text-white text-[13px] font-semibold disabled:opacity-40">{target?L("Remplacer","Replace"):L("Ajouter","Add")}</button>
      </div>
      {unsupported&&<div role="status" className="mt-2 text-[11.5px] text-warning">{unsupported}</div>}
      {/* 2.9.5 (cœur #13 7404400001) — la recherche TMSI ne voit que les sessions décodées NAS. */}
      {!unsupported&&identityKindNote(kind)&&<div role="note" className="mt-2 text-[11.5px] text-muted-foreground">{identityKindNote(kind)}</div>}
      {detected&&<div className="mt-2 text-[11.5px] text-brand">Type reconnu automatiquement : <b>{IDENTITY_KINDS.find(x=>x.k===detected).l}</b> — cliquez un autre type pour le corriger.</div>}
      <p className="mt-2 text-[11.5px] text-muted-foreground">Recherche sur tous les plans de contrôle du périmètre. La valeur est masquée dès qu’elle est ajoutée ; plusieurs identifiants peuvent être cumulés.</p>
    </div>
    {identities.length>0&&<div><Cap>{L("Identifiants ajoutés","Selected identities")}</Cap><div className="flex flex-wrap gap-2">{identities.map((c,i)=><span key={`${c[0]}-${c[1]}-${i}`} className="inline-flex items-center gap-2 h-8 pl-3 pr-1 rounded-full border border-border bg-card text-[12px]"><b className="font-semibold">{IDENTITY_KINDS.find(x=>x.k===c[0]).l}</b><span className="font-mono">{maskValue(c[1])}</span><button type="button" aria-label="Retirer" onClick={()=>up({conds:d.conds.filter(x=>x!==c)})} className="w-6 h-6 rounded-full grid place-items-center text-subtle hover:bg-muted hover:text-danger">×</button></span>)}</div></div>}
  </div>;
}

const sameCause=(c,cause)=>c[0]==='Cause'&&c[1]===cause.value&&(c[3]||'')===cause.domain;
// Onglet « Procédure · Résultat · Cause » : trois listes, chaque choix est un critère du bloc.
function OutcomeSearch({d,up,english,procedures,causes}) {
  const L=(fr,en)=>english?en:fr;
  const [outcome,setOutcome]=useState('all');
  const [procFilter,setProcFilter]=useState('');
  const [causeFilter,setCauseFilter]=useState('');
  const unsupported=proceduresUnsupported(procedures.error);
  const procList=useMemo(()=>availableProcedures(procedures.data?.data),[procedures.data]);
  const causeList=useMemo(()=>availableCauses(causes.data?.data),[causes.data]);
  const match=(value,filter)=>!filter.trim()||value.toLowerCase().includes(filter.trim().toLowerCase());
  const inputClass="mb-1.5 h-8 w-full rounded-md border border-border px-2.5 text-[12px] outline-none focus:border-[var(--app-accent)]";
  const note=text=><div className="p-2 text-[12px] text-muted-foreground">{text}</div>;
  const sessions=n=>n===null?null:<span className="shrink-0 text-[11px] font-normal tabular-nums text-muted-foreground" title={L('Sessions','Sessions')}>{n}</span>;
  const toggleProcedure=name=>{
    const existing=d.conds.find(c=>c[0]==='Procédure'&&c[1]===name);
    if(!existing)return up({conds:[...d.conds,procedureCondition(name,outcome)]});
    if((existing[3]||'all')===outcome)return up({conds:d.conds.filter(c=>c!==existing)});
    up({conds:d.conds.map(c=>c===existing?procedureCondition(name,outcome):c)});
  };
  const help=(topic,label)=><span className="inline-flex items-center gap-1.5">{label}<DocHelp slug={QUERY_HELP_SLUG} anchor={QUERY_HELP[topic]} label={label} english={english}/></span>;
  const failure=d.conds.find(c=>c[0]==='Résultat'&&isOutcomeCondition(c));
  const toggleCause=cause=>{
    const existing=d.conds.find(c=>sameCause(c,cause));
    up({conds:existing?d.conds.filter(c=>c!==existing):[...d.conds,causeCondition(cause)]});
  };
  return <div className="query-builder-grid" style={{gridTemplateColumns:'minmax(0,1.3fr) 1px minmax(0,.7fr) 1px minmax(0,1.3fr)'}}>
    <Column title={help('procedure',L('Procédure','Procedure'))}>
      {unsupported ? <p role="status" className="p-2 text-[12px] text-warning">{L(`Disponible avec l'Analyzer ${PROCEDURES_MIN_ANALYZER}`,`Available with Analyzer ${PROCEDURES_MIN_ANALYZER}`)}</p> : <>
        <div role="radiogroup" aria-label={L('Issue de la procédure','Procedure outcome')} className="mb-1.5 flex flex-wrap gap-1">
          {PROCEDURE_OUTCOMES.map(item=><Button key={item[0]} role="radio" aria-checked={outcome===item[0]} active={outcome===item[0]} onClick={()=>setOutcome(item[0])}>{item[english?2:1]}</Button>)}
        </div>
        <input aria-label={L('Rechercher une procédure','Search procedures')} value={procFilter} onChange={e=>setProcFilter(e.target.value)} placeholder={L('Rechercher une procédure…','Search procedures…')} className={inputClass}/>
        {procedures.isFetching&&!procList.length ? <p role="status" className="p-2 text-[12px] text-muted-foreground">{L('Chargement des procédures…','Loading procedures…')}</p>
          : procedures.isError ? <p role="alert" className="p-2 text-[12px] text-danger">{L('Procédures indisponibles.','Procedures unavailable.')} <button type="button" className="underline" onClick={()=>void procedures.refetch()}>{L('Réessayer','Retry')}</button></p>
          : !procList.length ? note(L('Aucune procédure observée.','No observed procedure.'))
          : procList.filter(p=>match(p.name,procFilter)).map(p=>{ const chosen=d.conds.find(c=>c[0]==='Procédure'&&c[1]===p.name);
            return <Pick key={p.name} title={p.name} active={!!chosen} aria-pressed={!!chosen} onClick={()=>toggleProcedure(p.name)} right={<>
              {chosen&&<span className="shrink-0 text-[11px] font-normal text-brand">{outcomeLabel(chosen[3],english)}</span>}{sessions(p.sessions)}</>}>{p.name}</Pick>; })}
      </>}
    </Column>
    <div className="bg-border" aria-hidden="true"/>
    <Column title={help('result',L('Résultat','Result'))}>
      <Pick active={!!failure} aria-pressed={!!failure} onClick={()=>up({conds:failure?d.conds.filter(c=>c!==failure):[...d.conds,FAILURE_CONDITION]})}>{L('Échec','Failure')}</Pick>
      {note(L('Sessions en échec uniquement.','Failed sessions only.'))}
    </Column>
    <div className="bg-border" aria-hidden="true"/>
    <Column title={help('cause','Cause')}>
      <input aria-label={L('Rechercher une cause','Search causes')} value={causeFilter} onChange={e=>setCauseFilter(e.target.value)} placeholder={L('Rechercher une cause…','Search causes…')} className={inputClass}/>
      {causes.isFetching&&!causeList.length ? <p role="status" className="p-2 text-[12px] text-muted-foreground">{L('Chargement des causes…','Loading causes…')}</p>
        : causes.isError ? <p role="alert" className="p-2 text-[12px] text-danger">{L('Causes indisponibles.','Causes unavailable.')} <button type="button" className="underline" onClick={()=>void causes.refetch()}>{L('Réessayer','Retry')}</button></p>
        : !causeList.length ? note(L('Aucune cause observée.','No observed cause.'))
        : causeList.filter(c=>match(`${c.domain} ${c.value}`,causeFilter)).map(c=>{ const chosen=d.conds.some(x=>sameCause(x,c)); const label=c.domain?`${c.domain} · ${c.value}`:c.value;
          return <Pick key={`${c.domain}|${c.value}`} title={label} active={chosen} aria-pressed={chosen} onClick={()=>toggleCause(c)} right={sessions(c.sessions)}>{label}</Pick>; })}
    </Column>
  </div>;
}

function AttributeTree({attributes,render,depth=0}) {
  const groups=new Map();
  for(const attribute of attributes){
    const parts=attribute.path.split(/\s*\/\s*/);
    const group=parts.length>depth+1?parts[depth]:null;
    if(!groups.has(group))groups.set(group,[]);
    groups.get(group).push(attribute);
  }
  return [...groups].map(([group,items])=>group===null?items.map(attribute=>render(attribute)):
    <details className="query-builder-tree" key={group} open>
      <summary>{group}</summary>
      <div><AttributeTree attributes={items} render={render} depth={depth+1}/></div>
    </details>);
}

// `attributePick` : même sélecteur, mais le quatrième panneau choisit un seul attribut extractible
// (colonnes d'attribut du tableau Sessions) au lieu de composer des critères.
export function ProtocolExplorer({d,up,messages,demo,queryApiEnabled,appliedCriteria,source,reserveHeight=0,initial,english=false,attributePick=null}) {
  const L=(fr,en)=>english?en:fr;
  const initialMessage=source?.initial??initial;
  const interfaces = useMemo(()=>unique(messages.map(m=>m.interface)).sort(),[messages]);
  const [iface,setIface] = useState(initialMessage?.interface??null);
  const [proto,setProto] = useState(initialMessage?.protocol??null);
  const [message,setMessage] = useState(initialMessage?.message??null);
  const [filter,setFilter] = useState('');
  const [attrFilter,setAttrFilter] = useState('');
  const [openAttr,setOpenAttr] = useState(initialMessage?.attribute??null);
  const [valueQuery,setValueQuery]=useState('');
  const [manualValue,setManualValue]=useState('');
  const [widths,setWidths]=useState(()=>{
    try {
      const stored=JSON.parse(localStorage.getItem('polaris-query-catalogue-widths')??'null');
      if(Array.isArray(stored)&&stored.length===4&&stored.every((value,index)=>Number.isFinite(value)&&value>=[10,11,15,20][index])&&Math.abs(stored.reduce((sum,value)=>sum+value,0)-100)<0.01)return stored;
    } catch {}
    return [15,18,30,37];
  });
  const grid=useRef(null);
  const resize=useRef(null);
  useLayoutEffect(()=>{
    const columns=grid.current;
    const scroller=columns?.closest('.query-builder-workspace');
    if(!columns||!scroller)return;
    const fit=()=>{
      const available=scroller.getBoundingClientRect().bottom-columns.getBoundingClientRect().top-scroller.scrollTop-20-reserveHeight;
      if(available>0)columns.style.height=`${Math.max(270,Math.floor(available))}px`;
    };
    fit();
    const observer=new ResizeObserver(fit);
    observer.observe(scroller);
    return ()=>observer.disconnect();
  },[reserveHeight]);

  const setColumnWidth=(width,index,delta)=>{
    const minimum=[10,11,15,20];
    const change=Math.min(width[index+1]-minimum[index+1],Math.max(minimum[index]-width[index],delta));
    const next=width.map((value,i)=>value+(i===index?change:i===index+1?-change:0));
    setWidths(next);
    try { localStorage.setItem('polaris-query-catalogue-widths',JSON.stringify(next)); } catch {}
  };
  const separator=index=><div role="separator" aria-label={`Redimensionner la colonne ${index+1}`} aria-orientation="vertical" aria-valuenow={Math.round(widths[index])} tabIndex={0} className="query-builder-divider"
    onKeyDown={event=>{if(['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();setColumnWidth(widths,index,event.key==='ArrowLeft'?-2:2);}}}
    onPointerDown={event=>{if(event.button!==0)return;event.currentTarget.setPointerCapture(event.pointerId);resize.current={x:event.clientX,widths};}}
    onPointerMove={event=>{if(resize.current&&grid.current)setColumnWidth(resize.current.widths,index,(event.clientX-resize.current.x)/grid.current.clientWidth*100);}}
    onLostPointerCapture={()=>{resize.current=null;}}/>;
  useEffect(()=>{setManualValue('');setValueQuery('');},[iface,proto,message,openAttr]);
  const current = interfaces.includes(iface) ? iface : interfaces[0] ?? null;
  const jumping = useRef(!!initialMessage?.message);
  const [query,setQuery] = useState('');
  const [pending,setPending] = useState(null);
  const controlMessages = useMemo(()=>messages.filter(m=>interfaces.includes(m.interface)),[messages,interfaces]);
  const q = query.trim().toLowerCase();
  const hits = useMemo(()=>{ if(!q) return []; const out=[]; controlMessages.forEach(m=>{ if(`${m.name} ${interfaceProtocolLabel(m.interface,m.protocol)} ${m.protocol}`.toLowerCase().includes(q)) out.push({m,attr:null}); (demo?demoAttributes(m.name):records(m.params).map(x=>({path:x.param_path}))).forEach(a=>{ if(String(a.path).toLowerCase().includes(q)) out.push({m,attr:a.path}); }); }); return out.sort((a,b)=>(a.attr?1:0)-(b.attr?1:0)||a.m.name.localeCompare(b.m.name)||String(a.attr??'').localeCompare(String(b.attr??''))); },[q,controlMessages,demo]);
  const containerIn = (paths,path) => paths.some(other=>other!==path&&String(other).startsWith(`${path}/`));
  const jump = (m,attr=null) => { jumping.current=true; setIface(m.interface); setPending({protocol:m.protocol,name:m.name,attr}); setQuery(''); selectMessage(m); if(attributePick&&attr&&!containerIn(records(m.params).map(x=>x.param_path),attr)) attributePick.onPick(m,attr); };
  const protocols = useMemo(()=>{ const names=unique(messages.filter(m=>m.interface===current).map(m=>m.protocol)); const main=INTERFACE_PROTOCOL[current]; return names.sort((a,b)=>(a===main?-1:b===main?1:a.localeCompare(b))); },[messages,current]);
  const protocol = current ? (protocols.includes(proto) ? proto : protocols[0] ?? null) : null;
  // Saut depuis la recherche ou un raccourci : les trois niveaux sont posés ensemble,
  // et les remises à zéro en cascade sont suspendues le temps que la sélection se stabilise.
  // Les remises à zéro suivent un vrai changement de niveau, jamais le montage : une sélection initiale survit aussi au double montage de développement.
  const lastLevels = useRef({current,protocol,message});
  useEffect(()=>{
    const previous=lastLevels.current;
    lastLevels.current={current,protocol,message};
    if(jumping.current) return;
    if(previous.current!==current) setProto(null);
    if(previous.current!==current||previous.protocol!==protocol){ setMessage(null); setOpenAttr(null); setFilter(''); }
    if(previous.message!==message){ setOpenAttr(null); setAttrFilter(''); }
  },[current,protocol,message]);
  useEffect(()=>{ if(!pending) return; jumping.current=true; setProto(pending.protocol); setMessage(pending.name); setFilter(''); setAttrFilter(''); setOpenAttr(pending.attr); setPending(null); const timer=setTimeout(()=>{ jumping.current=false; document.querySelector('[data-picked-message="true"]')?.scrollIntoView?.({block:'nearest'}); },60); return ()=>clearTimeout(timer); },[pending]);
  useEffect(()=>{jumping.current=false;},[]);
  const list = messages.filter(m=>m.interface===current&&m.protocol===protocol).filter(m=>!filter.trim()||m.name.toLowerCase().includes(filter.trim().toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
  const picked = message ? messages.find(m=>m.interface===current&&m.protocol===protocol&&m.name===message) : null;
  const attributes = useMemo(()=>{ if(!picked) return []; if(demo) return demoAttributes(picked.name); return records(picked.params).map(param=>({ path:param.param_path, type:param.type??'', observed:param.observed, enumerated:param.enumerated===true, values:param.enumerated===true?criteriaValues(param.values):null })); },[picked,demo]);
  const pickedName = picked?.name ?? null;
  useEffect(()=>{ attributePick?.onContext?.({interface:current,protocol,message:pickedName}); },[current,protocol,pickedName]);
  const shownAttributes = attributes.filter(a=>!attrFilter.trim()||a.path.toLowerCase().includes(attrFilter.trim().toLowerCase()));
  const matchesMessage=(c,m)=>protocolCondition(c)&&c[1]===m?.name&&c[3]===m?.interface&&(!c[6]||c[6]===m?.protocol);
  const isWhole = picked && !d.conds.some(c=>c[0]==='Paramètre'&&matchesMessage(c,picked));
  const condOf = path => d.conds.find(c=>c[0]==='Paramètre'&&matchesMessage(c,picked)&&c[5]===path);
  const valuesOf = path => { if(source&&picked)return source.valuesOf(picked,path); return String(condOf(path)?.[7]??'').split(' | ').filter(Boolean); };
  const whole = m => ['Message',m.name,'=',m.interface,'Message','',m.protocol,''];
  const selectMessage=m=>{
    if(attributePick)return;
    if(source){source.onMessage(m);return;}
    if(!d.conds.some(c=>matchesMessage(c,m)))up({conds:[...d.conds,whole(m)]});
  };
  const setWhole=()=>source ? source.onMessage(picked,true) : up({conds:[...d.conds.filter(c=>!matchesMessage(c,picked)),whole(picked)]});
  const setAll = (path,values,complete=false) => {
    if(source){source.onValues(picked,path,values);return;}
    const rest=d.conds.filter(c=>!matchesMessage(c,picked)||(c[0]!=='Message'&&c[5]!==path));
    const condition=['Paramètre',picked.name,values.length>1?'dans':'=',current,'Paramètre',path,protocol,values.join(' | ')];
    if(complete||!values.length)condition.push(complete?'all':'pending');
    up({conds:[...rest,condition]});
  };
  const valueList = (attribute,values,loading,truncated=false) => {
    const chosen=valuesOf(attribute.path);
    const limit=source?.maxValues??Infinity;
    const listed=new Set(values.map(value=>value.value));
    const visible=[...values,...chosen.filter(value=>!listed.has(value)).map(value=>({value}))];
    const query=valueQuery.trim().toLocaleLowerCase();
    const matches=visible.filter(item=>[item.value,item.label].some(text=>text?.toLocaleLowerCase().includes(query)));
    const fullSelection=values.map(value=>value.value);
    const allChosen=!truncated&&fullSelection.length>0&&chosen.length===fullSelection.length&&fullSelection.every(value=>chosen.includes(value));
    const canType=!demo&&!source&&!attribute.enumerated&&acceptsManualCriterion(attribute.path,attribute.type,'1');
    const manual=manualValue.trim();
    const addManual=()=>{
      if(!acceptsManualCriterion(attribute.path,attribute.type,manual)||chosen.includes(manual))return;
      setAll(attribute.path,[...chosen,manual]);setManualValue('');
    };
    return <div>
      {canType&&<div className="mb-1 flex gap-2 px-2">
        <input aria-label="Saisir une valeur" placeholder="Saisir une valeur…" className="min-w-0 flex-1 h-7 rounded border border-border px-2 text-xs"
          value={manualValue} onChange={event=>setManualValue(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();addManual();}}}/>
        <button type="button" className="text-xs text-brand disabled:opacity-40" disabled={!acceptsManualCriterion(attribute.path,attribute.type,manual)||chosen.includes(manual)} onClick={addManual}>Ajouter</button>
      </div>}
      {loading?<div className="px-2 py-1.5 text-[11.5px] text-muted-foreground">Chargement des valeurs…</div>:<>
        {truncated&&<p className="px-2 py-1 text-xs text-warning">Liste des observations partielle.</p>}
        {(visible.length>0||chosen.length>0)&&<div className="flex items-center gap-3 px-2 pb-1 text-[11px]">
          <SelectAllValues all={allChosen} some={chosen.length>0} disabled={!values.length||truncated||fullSelection.length>limit}
            label={L('Tout cocher','Select all')} onChange={()=>setAll(attribute.path,allChosen?[]:fullSelection,!allChosen)}/>
          <button type="button" onClick={()=>setAll(attribute.path,[])} className="text-brand">{L('Tout décocher','Clear selection')}</button>
        </div>}
        {visible.length>0?<><input aria-label={L("Filtrer les valeurs","Filter values")} placeholder={L("Filtrer les valeurs…","Filter values…")} className="mx-2 mb-1 h-7 rounded border border-border px-2 text-xs" value={valueQuery} onChange={event=>setValueQuery(event.target.value)}/>
          {matches.map(item=>{const on=chosen.includes(item.value);return <label key={item.value} className={`flex items-center gap-2 min-h-7 px-2 rounded cursor-pointer text-[12px] ${on?'bg-brand-soft':'hover:bg-surface-2'}`}>
            <input type="checkbox" checked={on} disabled={!on&&chosen.length>=limit} onChange={()=>{const next=on?chosen.filter(v=>v!==item.value):[...chosen,item.value];setAll(attribute.path,next,!truncated&&next.length===fullSelection.length&&fullSelection.every(v=>next.includes(v)));}} aria-label={`${attribute.path} = ${item.label??item.value}`}/>
            <span className="min-w-0 flex-1 truncate text-brand" title={item.label?`${item.label} · ${item.value}`:item.value}>{item.label??item.value}</span>
            {item.observed===true&&<span className="shrink-0 text-[10px] text-muted-foreground">Observée</span>}
          </label>;})}
          {!matches.length&&<p className="px-2 text-xs text-muted-foreground">Aucune valeur ne correspond.</p>}
        </>:<p className="px-2 py-1 text-xs text-muted-foreground">Aucune valeur proposée pour cet attribut.</p>}
      </>}
    </div>;
  };
  return <div>
    <div className="relative mb-2.5 flex flex-wrap items-center gap-3">
      <div className="relative min-w-0 flex-1 max-w-[460px]">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"><path d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.35-4.35"/></svg>
        <input aria-label={L("Rechercher un message ou un attribut","Search messages or attributes")} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'&&hits[0]) jump(hits[0].m,hits[0].attr); if(e.key==='Escape') setQuery(''); }} placeholder={L("Rechercher un message ou un attribut…","Search messages or attributes…")} className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-[13px] outline-none focus:border-[var(--app-accent)]"/>
        {q&&<div role="listbox" aria-label="Résultats" className="absolute inset-x-0 top-11 z-30 max-h-72 overflow-auto scroll-thin rounded-lg border border-border bg-card p-1 shadow-lg">{hits.length?hits.map((hit,position)=><button type="button" role="option" aria-selected={position===0} key={`${hit.m.interface}-${hit.m.protocol}-${hit.m.name}-${hit.attr??''}`} onClick={()=>jump(hit.m,hit.attr)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] hover:bg-surface-2 ${position===0?'bg-surface-2':''}`}><InterfaceBadge name={hit.m.interface} protocol={hit.m.protocol}/><span className="text-muted-foreground">{hit.m.protocol}</span><span className="min-w-0 flex-1 truncate"><b className="font-semibold">{hit.m.name.startsWith(hit.m.protocol+' ')?hit.m.name.slice(hit.m.protocol.length+1):hit.m.name}</b>{hit.attr&&<span className="font-mono text-[11.5px] text-ink-2"> · {hit.attr}</span>}</span><span className="text-[11px] text-muted-foreground">{hit.attr?'attribut':'message'}</span></button>):<div className="p-2 text-[12.5px] text-muted-foreground">Aucun message ni attribut ne correspond à « {query.trim()} ».</div>}</div>}
      </div>
      <nav aria-label="Sélection en cours" className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground">{current&&<InterfaceBadge name={current} protocol={protocol}/>}{picked&&<><span>›</span><span className="truncate font-semibold text-foreground">{picked.name.startsWith(protocol+' ')?picked.name.slice(protocol.length+1):picked.name}</span>{attributePick?.selected&&<><span>›</span><span className="truncate font-mono text-[11.5px] text-foreground" title={attributePick.selected}>{attributePick.selected}</span></>}<button type="button" onClick={()=>setMessage(null)} className="ml-1 text-[11.5px] text-brand">{L('changer','change')}</button></>}</nav>
    </div>
    <div className="query-builder-grid" ref={grid} style={{gridTemplateColumns:widths.map(width=>`minmax(0,${width}fr)`).join(' 5px ')}}>
      <Column title="Interface">
        {interfaces.map(name=><Pick key={name} active={current===name} onClick={()=>setIface(name)}><InterfaceBadge name={name} protocol={protocolOf(name,messages)}/></Pick>)}
        {!interfaces.length&&<div className="p-2 text-[12px] text-muted-foreground">Aucun plan de contrôle observé pour {d.rat}.</div>}
      </Column>
      {separator(0)}
      <Column title={L("Protocole","Protocol")}>
        {current ? protocols.map(name=><Pick key={name} active={protocol===name} onClick={()=>setProto(name)}><InterfaceBadge name={current} protocol={name}/></Pick>) : <div className="p-2 text-[12px] text-muted-foreground">Choisissez une interface.</div>}
      </Column>
      {separator(1)}
      <Column title="Message">
        {current ? <><input aria-label={L("Rechercher un message","Search messages")} value={filter} onChange={e=>setFilter(e.target.value)} placeholder={L("Rechercher un message…","Search messages…")} className="mb-1.5 h-8 w-full rounded-md border border-border px-2.5 text-[12px] outline-none focus:border-[var(--app-accent)]"/>
          {list.map(m=>{
            const matches=c=>(c[0]==='Message'||c[0]==='Paramètre')&&c[1]===m.name&&c[3]===m.interface&&(!c[6]||c[6]===m.protocol);
            const selected=d.conds.some(matches), included=appliedCriteria.some(matches);
            const name=m.name.startsWith(protocol+' ')?m.name.slice(protocol.length+1):m.name;
            return <Pick key={m.name} title={name} data-picked-message={message===m.name} active={message===m.name} onClick={()=>{setMessage(m.name);selectMessage(m);}} right={<>
              {selected&&<span className="text-brand" title="Sélectionné" aria-label="Sélectionné">●</span>}
              {included&&<Check size={13} className="shrink-0 text-success" aria-label="Appliqué"/>}
              {m.observed===false&&<span className="text-[10px] text-muted-foreground">Non observé</span>}
            </>}>{name}</Pick>;
          })}
          {!list.length&&<div className="p-2 text-[12px] text-muted-foreground">Aucun message ne correspond.</div>}</> : <div className="p-2 text-[12px] text-muted-foreground">Les messages du catalogue apparaissent ici.</div>}
      </Column>
      {separator(2)}
      <Column title={attributePick?L("Attribut","Attribute"):L("Attributs et valeurs","Attributes and values")}>
        {!picked ? <p className="p-2 text-xs text-muted-foreground">{L('Sélectionnez un message','Select a message')}</p> : attributePick ? <>
          <input aria-label={L("Filtrer les attributs","Filter attributes")} value={attrFilter} onChange={e=>setAttrFilter(e.target.value)} placeholder={L("Filtrer les attributs…","Filter attributes…")} className="mb-1.5 h-8 w-full rounded-md border border-border px-2.5 text-[12px] outline-none focus:border-[var(--app-accent)]"/>
          <AttributeTree attributes={shownAttributes} render={attribute=>{ const container=containerIn(attributes.map(item=>item.path),attribute.path); const on=attributePick.selected===attribute.path; return <button key={attribute.path} type="button" disabled={container} aria-pressed={on} aria-label={`${L('Attribut','Attribute')} ${attribute.path}`} title={container?L('Conteneur : choisissez un de ses champs','Container: pick one of its fields'):attribute.path} onClick={()=>attributePick.onPick(picked,attribute.path)} className={`w-full min-h-8 px-2.5 py-1 rounded-md flex items-center gap-2 text-left text-[12px] disabled:cursor-not-allowed disabled:opacity-50 ${on?'bg-brand-soft text-brand font-semibold':'text-ink-2 hover:bg-surface-2'}`}><span className="min-w-0 flex-1 truncate font-mono">{attribute.path}</span>{attribute.type&&<span className="text-[10.5px] text-subtle">{attribute.type}</span>}{attribute.observed===false&&<span className="text-[10px] text-muted-foreground">{L('Non observé','Not observed')}</span>}</button>; }}/>
          {!shownAttributes.length&&<div className="p-2 text-[12px] text-muted-foreground">{L('Aucun attribut ne correspond.','No attribute matches.')}</div>}
        </> : <>
          <div className="flex flex-wrap gap-1" role="group" aria-label={L('Sélection des valeurs','Value selection')}>
            <Button active={source?!attributes.some(attr=>source.valuesOf(picked,attr.path).length):!!isWhole} onClick={setWhole}>{L('Toutes les valeurs','All values')}</Button>
            {!source&&<Button active={!isWhole} disabled={!attributes.length} onClick={()=>{
              const path=openAttr??d.conds.find(c=>c[0]==='Paramètre'&&matchesMessage(c,picked))?.[5]??attributes[0].path;
              setOpenAttr(path);
              if(isWhole)setAll(path,[]);
            }}>{L('Valeurs spécifiques','Specific attribute values')}</Button>}
          </div>
          <input aria-label={L("Filtrer les attributs","Filter attributes")} value={attrFilter} onChange={e=>setAttrFilter(e.target.value)} placeholder={L("Filtrer les attributs…","Filter attributes…")} className="my-1.5 h-8 w-full rounded-md border border-border px-2.5 text-[12px] outline-none focus:border-[var(--app-accent)]"/>
          <AttributeTree attributes={shownAttributes} render={attribute=>{ const open=openAttr===attribute.path; const chosen=source?source.valuesOf(picked,attribute.path):valuesOf(attribute.path); const condition=condOf(attribute.path); return <div key={attribute.path} className={`query-builder-field ${chosen.length?'bg-brand-soft':''}`}>
            <button type="button" aria-expanded={open} onClick={()=>setOpenAttr(open?null:attribute.path)} className="w-full min-h-8 px-2.5 py-1 flex items-center gap-2 text-left text-[12px]"><span className="text-subtle w-3">{open?'▾':'▸'}</span><span className="min-w-0 flex-1 truncate font-mono" title={attribute.path}>{attribute.path}</span>{attribute.type&&<span className="text-[10.5px] text-subtle">{attribute.type}</span>}{attribute.observed===false&&<span className="text-[10px] text-muted-foreground">Non observé</span>}{chosen.length>0&&<span className="rounded bg-[var(--app-accent)] px-1.5 text-[10.5px] font-semibold text-white">{chosen.length}</span>}</button>
            {open&&<div className="border-t border-border-subtle p-1.5">
              {!source&&condition&&chosen.length===1&&<label className="mx-2 flex items-center gap-2 text-xs text-muted-foreground">Comparaison
                <select aria-label={`Comparaison · ${attribute.path}`} value={condition[2]} onChange={event=>up({conds:d.conds.map(item=>item===condition?[...item.slice(0,2),event.target.value,...item.slice(3,8)]:item)})}>
                  {['=','≠',...(/^[-+]?\d+$/.test(chosen[0])||['>','<'].includes(condition[2])?['>','<']:[]),'contient'].map(operator=><option key={operator}>{operator}</option>)}
                </select>
              </label>}
              {source ? source.renderAttribute(picked,attribute.path,(values,loading,truncated)=>valueList(attribute,values,loading,truncated)) : attribute.values ? valueList(attribute,attribute.values,false) : <ObservedValues selected={{interface:current,protocol,message:picked.name,param_path:attribute.path}} enabled={queryApiEnabled} render={(values,loading,truncated)=>valueList(attribute,values,loading,truncated)}/>}</div>}
          </div>; }}/>
          {!shownAttributes.length&&<div className="p-2 text-[12px] text-muted-foreground">Aucun attribut ne correspond.</div>}
        </>}
      </Column>
    </div>
    {demo&&<p className="mt-2 text-[11.5px] text-muted-foreground">{demo?'Mode Démo : messages des sessions fictives, attributs et valeurs d’exemple (PLMN de test 001/01).':'Messages, attributs et valeurs réellement observés dans le périmètre et la période choisis.'} Plusieurs valeurs cochées d’un même attribut = l’une ou l’autre.</p>}
  </div>;
}

function normalizeDraft(draft) {
  // Un modèle ou une ancienne requête peut porter la technologie comme condition : elle devient le périmètre.
  const ratCond = Array.isArray(draft.conds) ? draft.conds.find(c=>c[0]==='RAT'&&['5G SA','LTE'].includes(c[1])) : null;
  if (ratCond) draft = { ...draft, rat: ratCond[1], conds: draft.conds.filter(c=>c!==ratCond) };
  return {
    ...draft,
    rat: draft.rat ?? '5G SA',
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


export default function SessionQueryEditor({draft,setDraft,dirty,run,executing,save,saving=false,cancel,sessionRows=[],english=false,saved=false,onKpi}) {
  const d = normalizeDraft(draft);
  const { demo } = usePolarisMode();
  const L=(fr,en)=>english?en:fr;
  const version = useVersion();
  const queryApiEnabled = supportsQueryApi(version.data);
  const catalog = useQueryCatalog(queryApiEnabled,d.rat?{technologies:d.rat}:{},60_000);
  // Étape 3 répétable : chaque critère est un bloc (identité, ou interface · protocole · message) ; « + ET / + OU » en ouvre un nouveau.
  const [blocks,setBlocks] = useState(()=>initBlocks(d.conds));
  const outcomeNeeded=!demo&&(blocks.some(b=>b.mode==='outcome')||d.conds.some(c=>c[0]==='Procédure'));
  const availableProcedureList=useAvailableProcedures(outcomeNeeded), availableCauseList=useAvailableCauses(outcomeNeeded);
  const proceduresMissing=proceduresUnsupported(availableProcedureList.error);
  const [activeB,setActiveB] = useState(()=>blocks[0]?.id??null);
  const [focus,setFocus]=useState(null);
  const [detailsOpen,setDetailsOpen]=useState(false);
  const activeSection=useRef(null);
  useEffect(()=>{if(activeB)activeSection.current?.scrollIntoView?.({block:'nearest'});},[activeB,focus]);
  const up = patch => {
    const next={...d,...patch};
    if (patch.conds) {
      const used=unique(patch.conds.filter(protocolCondition).map(c=>c[3]));
      next.interfaces=used;
      next.variableColumns=defaultQueryColumns(used);
    }
    setDraft(next);
  };
  const commit = next => { setBlocks(next); up({conds:next.flatMap(b=>b.conds)}); };
  const addBlock = () => {
    const b={id:newBlockId(),mode:'identity',conds:[]};
    setBlocks([...blocks,b]);
    setActiveB(b.id);
  };
  const toggle = (key,value) => up({[key]:d[key].includes(value)?d[key].filter(item=>item!==value):[...d[key],value]});

  const rowsForRat = useMemo(()=>sessionRows.filter(row=>!row.rat || row.rat===d.rat || row.technology===d.rat),[sessionRows,d.rat]);
  const observedNodes = useMemo(()=>{ const fromCatalog=unique(records(catalog.data?.data?.network_elements).map(item=>item.role)); return (fromCatalog.length?fromCatalog:unique(rowsForRat.flatMap(row=>Array.isArray(row.d?.nodes)?row.d.nodes:[]))).sort(); },[catalog.data,rowsForRat]);
  const messages = useMemo(()=>{ const fromCatalog=catalogMessages(catalog.data?.data); return demo&&!fromCatalog.length?demoMessages(rowsForRat):fromCatalog; },[catalog.data,rowsForRat,demo]);
  const criteria = d.conds.filter(c=>c[1]);
  const periodValue=d.period==='personnalisée'&&Number.isFinite(Date.parse(d.from))&&Number.isFinite(Date.parse(d.to))
    ? {mode:'absolute',from:d.from,to:d.to,zone:'local'}:{mode:'relative',minutes:queryPeriodOption(d.period)?.[0]??60,zone:'local'};
  const changePeriod=range=>up(range.mode==='absolute'
    ? {periodMode:'period',scope:'',period:'personnalisée',from:range.from,to:range.to}
    : {periodMode:'period',scope:'',period:Object.keys(QUERY_PERIODS).find(key=>QUERY_PERIODS[key][0]===range.minutes)??'1 h',from:'',to:''});
  const validation=(blocks.some(b=>['identity','protocol','outcome'].includes(b.mode)&&!b.conds.length)
    ? L('Complétez le critère en cours.','Complete the current criterion.') : null)
    || (proceduresMissing&&d.conds.some(c=>c[0]==='Procédure'&&c[1])?L(`Critère Procédure : disponible avec l'Analyzer ${PROCEDURES_MIN_ANALYZER}`,`Procedure criterion: available with Analyzer ${PROCEDURES_MIN_ANALYZER}`):null)
    || (criteria.some(c=>c[8]==='pending')?L('Sélectionnez une valeur pour chaque attribut.','Select a value for each attribute.'):null)
    || (d.periodMode==='run'&&!d.scope?L('Le scénario enregistré est indisponible.','The saved scenario is unavailable.'):null)
    || (d.periodMode!=='run'&&d.period==='personnalisée'&&!(Date.parse(d.from)<Date.parse(d.to))?L('Le début doit précéder la fin.','Start must precede end.'):null)
    || querySupport(d,demo);
  const canAct=!validation&&!executing;
  const snapshot=()=>({...structuredClone(d),timeAnchorMs:Date.now()});
  const periodSummary=d.periodMode==='run'?L('Scénario enregistré','Saved scenario')
    : periodValue.mode==='absolute'?L('Période absolue','Absolute range')
    : (queryPeriodOption(d.period)??QUERY_PERIODS['1 h'])[english?2:1];
  const editCriterion=(block,c)=>{
    setDetailsOpen(false);
    setFocus({block:block.id,criterion:c,token:Date.now()});
    setActiveB(block.id);
  };
  const removeCriterion=(block,c)=>{
    const remaining=block.conds.filter(item=>item!==c);
    const next=remaining.length?blocks.map(item=>item===block?{...item,conds:remaining}:item):blocks.filter(item=>item!==block);
    commit(next.length?next:initBlocks([]));
    if(activeB===block.id&&!remaining.length)setActiveB(next[0]?.id??null);
  };

  return <div className="query-builder kpi-module flex-1 min-h-0 flex flex-col bg-surface-2">
   <div className="query-builder-workspace flex-1 min-h-0 overflow-auto scroll-thin"><div className="w-full px-3 py-2 space-y-2">
    <header className="flex flex-wrap items-end gap-x-4 gap-y-2">
      <BuilderName label={L("Nom de la requête","Query name")} value={d.name||''} onChange={name=>up({name})} placeholder={L("Nouvelle requête","New query")}/>
      {dirty&&<span className="ml-auto pb-2.5 text-[11.5px] text-warning">● Modifications non enregistrées</span>}
    </header>

    <div className="grid gap-2 lg:grid-cols-2">
      <NetworkScope english={english} rat={d.rat} nodes={d.nodes} observedNodes={observedNodes} onNode={node=>toggle('nodes',node)}
        onRat={rat=>{if(rat===d.rat)return;const conds=d.conds.filter(c=>IDENTITY_KEYS.includes(c[0]));const next=initBlocks(conds);setBlocks(next);setActiveB(next[0].id);up({rat,nodes:[],conds});}}/>
      <Card title={L("Période","Period")}>
        <div className="space-y-2">
          {d.periodMode==='run'&&<p className="text-xs text-muted-foreground">{L('Scénario enregistré','Saved scenario')} · <span className="break-all">{d.scope}</span></p>}
          <TimeRangeSelector sessionSearch english={english} value={periodValue} now={Date.now()} onChange={changePeriod} label={L('Sélection de période','Time range')} triggerText={d.periodMode==='run'?L('Changer la période','Change time range'):undefined}/>
        </div>
      </Card>
    </div>

    {blocks.map((b,i)=>{ const openB=activeB===b.id||blocks.length===1; const scoped={...d,conds:b.conds}; const upB=patch=>patch.conds?commit(blocks.map(x=>x.id===b.id?{...x,conds:patch.conds}:x)):up(patch);
      const tabs=[...(i===0?[['all',L('Toutes les sessions','All sessions')]]:[]),['identity',L('Identité abonné','Subscriber identity')],['protocol',L('Interface · Protocole · Message','Interface · Protocol · Message')],['outcome',L('Procédure · Résultat · Cause','Procedure · Result · Cause')]];
      const setModeB=value=>{ if(value===b.mode) return; setFocus(null); if(value==='all') { const first={id:b.id,mode:'all',conds:[]}; setActiveB(b.id); commit([first]); return; } commit(blocks.map(x=>x.id===b.id?{...x,mode:value,conds:[]}:x)); };
      const removeB=()=>{ const rest=blocks.filter(x=>x.id!==b.id); const next=rest.length?rest:[{id:newBlockId(),mode:'all',conds:[]}]; setActiveB(next[next.length-1].id); commit(next); };
      const summary=<div className="grid min-w-0 gap-1.5">{b.conds.map((c,k)=><CriterionRow key={k} condition={c} english={english}
        onEdit={b.mode!=='generic'?()=>editCriterion(b,c):undefined} onRemove={()=>removeCriterion(b,c)}/>)}</div>;
      return <React.Fragment key={b.id}>
        <div ref={openB?activeSection:undefined}>
        <Card title={i===0?L('Critères de recherche','Search criteria'):`${L('Critère','Criterion')} ${i+1}`}>
          {!openB&&summary}
          {openB&&<div>
            {b.mode==='generic' ? summary : <>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <div role="tablist" aria-label={L("Mode de recherche","Search mode")} className="inline-flex flex-wrap rounded-lg border border-border p-1 bg-card">
                {tabs.map(([value,label])=><button key={value} type="button" role="tab" aria-selected={b.mode===value} onClick={()=>setModeB(value)} className={`h-8 px-3 rounded-md text-[12.5px] flex items-center gap-2 ${b.mode===value?'bg-brand-soft text-brand font-semibold':'text-muted-foreground hover:text-foreground'}`}>{label}</button>)}
              </div>
              {blocks.length>1&&<button type="button" onClick={removeB} className="ml-auto h-8 px-3 rounded-md border border-border bg-card text-[12px] text-ink-2 hover:border-danger hover:text-danger">{L("Retirer ce critère","Remove criterion")}</button>}
            </div>
            {b.mode==='all' ? null
              : b.mode==='outcome' ? <OutcomeSearch d={scoped} up={upB} english={english} procedures={availableProcedureList} causes={availableCauseList}/>
              : b.mode==='identity' ? <IdentitySearch d={scoped} up={upB} demo={demo} english={english} key={focus?.block===b.id?focus.token:b.id} editing={focus?.block===b.id?focus.criterion:undefined}/>
              : !queryApiEnabled&&!demo ? <p className="text-xs text-muted-foreground">Catalogue indisponible sur cet Analyzer.</p>
              : <>
                {catalog.error&&!demo&&<div role="alert" className="mb-2 flex items-center gap-2 text-xs text-danger">
                  <span>{L('Catalogue indisponible.','Catalogue unavailable.')} {catalog.error.message}</span>
                  <ActionButton type="button" variant="ghost" size="sm" disabled={catalog.isFetching} onClick={()=>void catalog.refetch()}>{L('Réessayer','Retry')}</ActionButton>
                </div>}
                {catalog.isLoading&&!catalog.data&&!catalog.error&&!demo
                  ? <p role="status" className="text-xs text-muted-foreground">{L('Chargement du catalogue…','Loading catalogue…')}</p>
                  : (catalog.data||demo)&&<>
                    {catalog.isFetching&&!demo&&<span role="status" aria-label={L('Actualisation du catalogue','Refreshing catalogue')} className="mb-1 inline-flex text-muted-foreground"><LoaderCircle size={12} className="animate-spin motion-reduce:animate-none"/></span>}
                    {!messages.length&&!demo
                      ? <p role="status" className="text-xs text-muted-foreground">{L('Aucun message observé sur cette période — élargissez la période','No messages observed during this period — widen the time period')}</p>
                      : <ProtocolExplorer d={scoped} up={upB} messages={messages} demo={demo&&!catalogMessages(catalog.data?.data).length} queryApiEnabled={queryApiEnabled} appliedCriteria={[]} english={english} key={focus?.block===b.id?focus.token:b.id}
                        initial={(()=>{const c=focus?.block===b.id?focus.criterion:b.conds[0];return c&&protocolCondition(c)?{interface:c[3],protocol:c[6],message:c[1],attribute:c[5]||undefined}:undefined;})()}/>}
                  </>}
              </>}
            </>}
          </div>}
        </Card>
        </div>
      </React.Fragment>; })}
    <div className="flex flex-wrap items-center gap-2 pl-3">
      <ActionButton type="button" variant="outline" disabled={blocks.some(b=>b.mode!=='all'&&!b.conds.length)}
        onClick={addBlock}>{L('Ajouter un critère','Add criterion')}</ActionButton>
      <div role="group" aria-label={L('Opérateur de la requête','Query operator')} className="flex gap-1">
        {['ET','OU'].map((value,index)=><Button key={value} active={d.join===value} aria-pressed={d.join===value}
          onClick={()=>up({join:value})}>{english?['AND','OR'][index]:value}</Button>)}
      </div>
    </div>
   </div></div>
   <div className="query-footer-summary">
     <Popover open={detailsOpen} onOpenChange={setDetailsOpen}>
       <PopoverTrigger asChild><ActionButton variant="ghost" type="button" className="min-w-0 max-w-full">
         <Filter size={14} className="shrink-0"/><span className="truncate">{criteria.length} {english?(criteria.length===1?'criterion':'criteria'):(criteria.length===1?'critère':'critères')} · {english?(d.join==='OU'?'OR':'AND'):d.join} · {d.rat||L('Toutes','All')} · {periodSummary}</span>
       </ActionButton></PopoverTrigger>
       <PopoverContent align="start" side="top" className="query-criteria-popover" aria-label={L('Détail des critères','Criteria details')}>
         {criteria.length?blocks.flatMap(block=>block.conds.map((c,k)=><CriterionRow key={block.id+'-'+k} condition={c} english={english}
           onEdit={block.mode!=='generic'?()=>editCriterion(block,c):undefined} onRemove={()=>removeCriterion(block,c)}/>))
           :<span className="text-xs text-muted-foreground">{L('Aucun critère','No criteria')}</span>}
       </PopoverContent>
     </Popover>
     {criteria.length>0&&<ActionButton variant="ghost" type="button" onClick={()=>{setActiveB(null);setFocus(null);commit(initBlocks([]));}}>{L('Tout effacer','Clear all')}</ActionButton>}
   </div>
   <div className="query-compact-action-bar">
     <BuilderFooter label={L('Actions de la requête','Query actions')} summary={
       <span role="status" title={validation||undefined} className={validation?'truncate text-danger':'truncate text-muted-foreground'}>
         {executing?L('Exécution…','Running…'):`${saved&&!dirty?L('Enregistrée','Saved'):L('Brouillon','Draft')} · ${validation||L('Prête à exécuter','Ready to run')}`}
       </span>}>
       <ActionButton type="button" variant="outline" disabled={executing} onClick={cancel}>{L('Annuler','Cancel')}</ActionButton>
       {onKpi&&<>
         <ActionButton type="button" variant="outline" disabled={executing||!criteria.length} title={L('Graphique de ce critère dans le module KPI','Graph of this criterion in the KPI module')} onClick={()=>onKpi('display',snapshot())}><ChartNoAxesCombined size={14}/> {L('Afficher le KPI','Display KPI')}</ActionButton>
         <ActionButton type="button" variant="outline" disabled={executing||!criteria.length} onClick={()=>onKpi('save',snapshot())}>{L('Enregistrer comme KPI','Save as KPI')}</ActionButton>
       </>}
       <ActionButton type="button" variant="outline" disabled={!canAct||saving} onClick={()=>save(snapshot())}>{L('Enregistrer','Save')}</ActionButton>
       <ActionButton type="button" disabled={!canAct} onClick={()=>run(snapshot())} className="query-builder-primary"><Play size={14}/> {L('Exécuter','Run')}</ActionButton>
     </BuilderFooter>
   </div>
  </div>;
}
