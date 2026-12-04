// @ts-nocheck
import DecodeTree from '../ui/DecodeTree';
import { Activity, ArrowRight, Flag, List, Maximize2, Minimize2, PanelRightClose, PanelRightOpen, Pause, Play, Search, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import LiveKpiPanel from './LiveKpiPanel';
import { observedProcedures } from './live-procedures';
import { liveDecodedTree, liveObservedIdentity, liveTimestampUtc } from './live-display';
import './live-trace.css';
import { interfaceInk } from '@/lib/polaris-ui/interfaceColors';
import { PayloadValue } from '../ui/PayloadValue';
import { useLiveDemo, usePolarisMode } from '@/lib/polaris-api';
import { apiPath, request } from '@/lib/polaris-api/client';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { InterfaceBadge } from '../ui/InterfaceBadge';
import {
  LIVE_BUFFER_MAX,
  countsAsLiveTraffic,
  liveTraceUiState,
  validateLiveIdentity,
  findExistingTrace,
  buildOpenSessionContext,
  persistOpenSessionContext,
} from './live-validation';
import { decideLiveMessage, upsertLiveMessage } from './live-message-dedup';
import { appendLiveThroughputPoint, liveThroughputPoint } from './live-throughput';
import { LIVE_TRACE_DURATION_S, historicalMarker, ladderNodes, liveMessageCorrelation, liveTechnology, showsUncertainLink } from './live-ladder';
import { interfaceProtocolLabel, interfaceSearchText } from '@/lib/polaris-ui/interfaceProtocol';
import { liveAttachment, liveSeedBanner, observedSubscriberPseudonym } from './live-attachment';

/* ---------- Scripts (demo) : [ifc, proto, from, to, message, procedure, result, cause, kind] ---------- */
const fingerprint = (s) => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return 'sha256:' + h.toString(16).padStart(8,'0') + '…'; };

const useStore = (key, init) => { const [v,setV] = useState(init); useEffect(()=>{ try{ const s=localStorage.getItem(key); if(s) setV(JSON.parse(s)); }catch{} },[key]); const set=(x)=>setV(p=>{ const n=typeof x==='function'?x(p):x; try{localStorage.setItem(key,JSON.stringify(n));}catch{} return n; }); return [v,set]; };
const card = 'polaris-card';
const Btn = ({ primary, on, children, className='', ...p }) => <Button variant={primary?'default':'outline'} size="sm" {...p} className={`live-control ${primary?'live-primary':''} ${on?'live-selected':''} ${className}`}>{children}</Button>;
const TONES = {
  Success: 'text-success border-success-line bg-success-soft',
  Failure: 'text-danger border-danger-line bg-danger-soft',
  Warning: 'text-warning border-warning-line bg-warning-soft',
  Neutral: 'text-muted-foreground border-border bg-surface-2',
};
const Tag = ({ tone='Neutral', children }) => <span className={`text-[11px] font-medium rounded px-1.5 py-[1px] border whitespace-nowrap ${TONES[tone]}`}>{children}</span>;
// 2.7.2 — le backend Live envoie `source` / `destination` sous forme
// d'objet endpoint {address, network_function, port} : affiché tel quel,
// React plantait (« Objects are not valid as a React child »).
export const endpointLabel = (endpoint) => {
  if (endpoint == null) return '—';
  if (typeof endpoint !== 'object') return String(endpoint);
  return endpoint.network_function || endpoint.address || '—';
};
const resultTone = result => /^(?:Échec|Failed|Failure|Rejected|[45]\d{2})$/i.test(result) ? 'Failure'
  : /^(?:Succès|Success|Accepted|2\d{2})$/i.test(result) ? 'Success' : 'Neutral';
const statusTone = status => ['Trouvé','ACTIVE'].includes(status) ? 'Success'
  : ['COUPÉE','Invalide','Refusé'].includes(status) ? 'Failure'
  : ['OUVERT','ARMÉE','Indisponible'].includes(status) ? 'Warning' : 'Neutral';
const fmtRate = (v) => v>=1000?(v/1000).toFixed(2)+' Gb/s':v>=1?v.toFixed(1)+' Mb/s':(v*1000).toFixed(0)+' kb/s';
const messageRowKey = (m) => m.renderKey||m.liveKey||m.eventId||`${m.cap}-${m.seq}`;

export default function LiveModule({ t, setPage, onOpenTraceCallflow }) {
  const { demo } = usePolarisMode();
  const liveData = useLiveDemo(); const DIR = liveData.directory; const NODES = liveData.nodes;
  const [ttype, setTtype] = useState('pseudonym');
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null); // {st, ue, err}
  const [traceId, setTraceId] = useState(null);
  const [realUe, setRealUe] = useState(null);
  const [journal, setJournal] = useState([]);
  const [msgs, setMsgs] = useState([]); const [buf, setBuf] = useState([]);
  const [running, setRunning] = useState(true);
  const [marks, setMarks] = useState([]);
  const [delay, setDelay] = useState(0);
  const [ttl, setTtl] = useState(LIVE_TRACE_DURATION_S);
  // 2.5.0 (ANR1 #10 Live-IMSI) — corrélation live → sessions Analyzer
  // alimentée par GET /live/traces/:id/sessions. Permet d'enrichir
  // les boutons « Ouvrir la session » avec le vrai session_id.
  const [correlatedSessions, setCorrelatedSessions] = useState([]);
  // Dernier SSE event id reçu : repassé au serveur sur reconnexion
  // en query param (?last_event_id=N) pour une reprise propre après
  // pause/déconnexion. Le header Last-Event-ID géré par le browser
  // ne traverse pas withCredentials sur certains CORS strict.
  const lastEventId = useRef(null);
  // La reprise réseau utilise l'id SSE opaque attendu par l'API. La dernière
  // clé d'ordre (capture_id, seq) est conservée séparément pour diagnostiquer
  // la reprise. La déduplication métier utilise stable_event_key/event_id.
  const lastOrderKey = useRef(null);
  const deliveredMessageRevisions = useRef(new Map());
  // Requête de trace conservée uniquement en mémoire pour pouvoir réarmer
  // après un redémarrage API (le store de traces backend est volatil).
  // Cette valeur n'est jamais journalisée ni persistée.
  const traceRequestRef = useRef(null);
  const [lastLiveEventAt, setLastLiveEventAt] = useState(null);
  const [sseReconnecting, setSseReconnecting] = useState(false);
  const [sseClock, setSseClock] = useState(Date.now());
  const [streamError, setStreamError] = useState(null);
  const [mode, setMode] = useStore('polaris-live-mode', 'ladder');
  const [sel, setSel] = useState(null);
  const [hide, setHide] = useState([]); const [fq, setFq] = useState('');
  const [interfaceFilter, setInterfaceFilter] = useState('');
  const [protocolFilter, setProtocolFilter] = useState('');
  const [rightW, setRightW] = useStore('polaris-live-right-width', 40);
  const split = useRef(null);
  const [rightOpen, setRightOpen] = useStore('polaris-live-right', true);
  const [rightTab,setRightTab] = useState('ue');
  const [procedureKeys,setProcedureKeys] = useState(null);
  const [full, setFull] = useState(null); // 'sig' | 'thr'
  const [thr, setThr] = useState([]); // {ts, dl, ul}
  // 2.8.20 (cœur #13 7381613289) — compteurs de la trace (event SSE `stats`,
  // sans identité) : amorçage, G-PDU rattachés.
  const [traceStats, setTraceStats] = useState(null);
  const seq = useRef(0);
  const runningRef = useRef(true);
  const sigBox = useRef(null); const atEnd = useRef(true); const resumePosition = useRef(null);
  const onSigScroll = (e) => { const b = e.currentTarget; atEnd.current = b.scrollTop + b.clientHeight >= b.scrollHeight - 40; };
  const ue = demo ? (res?.ue && DIR[res.ue]) : realUe;
  const tech = liveTechnology(ue?.tech, msgs);
  const tracking = demo ? !!(ue && (res?.st === 'Trouvé' || res?.st === 'OUVERT')) : !!traceId;
  const liveState = liveTraceUiState({jobStarted:!!traceId&&ttl>0,reconnecting:sseReconnecting,lastEventAt:lastLiveEventAt,now:sseClock});
  // 2.8.20 (cœur #13 7381613289 ; CLAUDE1 7381551908) — rattachement réel,
  // bandeau d'amorçage et pseudonyme d'abonné observé (jamais en clair).
  const ueKeys = Array.isArray(realUe?.info?.keys) ? realUe.info.keys : [];
  const attachment = liveAttachment({demo,demoStatus:res?.st,messages:msgs.length,throughputPoints:thr.length,stats:traceStats,keys:ueKeys});
  const seedBanner = demo ? null : liveSeedBanner(traceStats);
  const subscriberPseudonym = demo ? null : observedSubscriberPseudonym(res?.identities?.subscriber_pseudonyms, ueKeys, traceStats);

  useEffect(() => { setMsgs([]); setBuf([]); setThr([]); setMarks([]); setRealUe(null); setProcedureKeys(null); seq.current = 0; setSel(null); setTtl(LIVE_TRACE_DURATION_S); }, [res?.ue, demo]);
  useEffect(() => { runningRef.current=running; },[running]);
  useEffect(()=>{ if(demo||!traceId)return; const timer=setInterval(()=>{setSseClock(Date.now());setTtl(v=>Math.max(0,v-1));},1000); return()=>clearInterval(timer);},[demo,traceId]);
  useEffect(()=>{setMsgs([]);setBuf([]);setThr([]);setMarks([]);setRealUe(null);setSel(null);setProcedureKeys(null);lastEventId.current=null;lastOrderKey.current=null;deliveredMessageRevisions.current=new Map();setLastLiveEventAt(null);setSseReconnecting(false);setStreamError(null);setTraceStats(null);},[traceId]);
  useEffect(() => { if (!tracking || !demo) return; const script = liveData.scripts[tech]; const t0 = Date.now();
    const id = setInterval(() => {
      const s = script[seq.current % script.length]; seq.current++;
      const m = { cap: ue.cap, seq: 1200 + seq.current, ts: new Date().toLocaleTimeString('fr-FR'), utc: new Date().toISOString().replace('T',' ').slice(0,-1), rel: ((Date.now()-t0)/1000).toFixed(3), ifc:s[0], proto:s[1], from:s[2], to:s[3], name:s[4], proc:s[5], res:s[6], cause:s[7], kind:s[8], corr: res.st==='Trouvé'?'EXACT':'OUVERT' };
      const now = Date.now(); const k = now/4000; const p = { ts: now, dl: Math.max(0, 42 + Math.sin(k)*14 + (Math.random()-0.5)*10), ul: Math.max(0, 6 + Math.cos(k/1.3)*2 + (Math.random()-0.5)*2) };
      if (running) { setMsgs(x => [...x, m].slice(-400)); setThr(x => [...x, p].filter(z => now - z.ts < 30*60000)); }
      else { setBuf(b => [...b, { m, p }]); }
      setDelay(2 + Math.round(Math.random()*4)); setTtl(v => Math.max(0, v-1));
    }, 1000); return () => clearInterval(id); }, [tracking, running, tech, res?.st]);
  const pause = () => { runningRef.current=false; atEnd.current=false; setRunning(false); };
  const resume = () => {
    const box = sigBox.current;
    if (box) {
      const top = box.getBoundingClientRect().top;
      const anchor = [...box.querySelectorAll('[data-live-row]')].find(row => row.getBoundingClientRect().bottom > top + 28);
      resumePosition.current = { x:box.scrollLeft, y:box.scrollTop, key:anchor?.dataset.liveRow, offset:anchor ? anchor.getBoundingClientRect().top - top : 0 };
    }
    atEnd.current=false;
    setMsgs(x => buf.filter(b=>b.m).reduce((rows,b)=>upsertLiveMessage(rows,b.m,b.action||'append',LIVE_BUFFER_MAX),x)); setThr(x => buf.filter(b=>b.p).reduce((points,b)=>appendLiveThroughputPoint(points,b.p),x)); setBuf([]); runningRef.current=true; setRunning(true); };

  useEffect(()=>{ if(demo||!traceId)return;
    // 2.5.0 (ANR1 #10 Live-IMSI) — reprise après pause/reconnexion :
    // on repasse lastEventId.current au back via query param
    // ?last_event_id=N (fallback header Last-Event-ID géré par le
    // browser sur certains CORS). Le back honore les deux sources
    // d'id depuis 2.16.0.
    let source=null; let retryTimer=null; let stopped=false; let retryAttempt=0;
    const connect=()=>{
      const lastId=lastEventId.current;
      const params=lastId!=null?{last_event_id:String(lastId)}:{};
      source=new EventSource(apiPath(`/live/traces/${encodeURIComponent(traceId)}/stream`,params),{withCredentials:true});
      source.onopen=()=>{retryAttempt=0;setSseReconnecting(false);setStreamError(null);};
      const receive=(kind)=>(event)=>{
        let data;try{data=JSON.parse(event.data)}catch{return}
        if(event?.lastEventId)lastEventId.current=event.lastEventId;
        if(countsAsLiveTraffic(kind)){setLastLiveEventAt(Date.now());setSseClock(Date.now());}
        if(kind==='message'||kind==='history'){
          const decision=decideLiveMessage(deliveredMessageRevisions.current,data);
          if(decision.action==='ignore')return;
          lastOrderKey.current={captureId:data.capture_id,seq:data.packet_number};
          if(deliveredMessageRevisions.current.size>LIVE_BUFFER_MAX*2)deliveredMessageRevisions.current=new Map(Array.from(deliveredMessageRevisions.current).slice(-LIVE_BUFFER_MAX));
          const utc=liveTimestampUtc(data.timestamp);
          const m={cap:data.capture_id,seq:data.packet_number,eventId:data.event_id,liveKey:decision.key,revision:decision.revision,renderKey:decision.key||`${String(data.capture_id??'')}\u0000${String(data.packet_number??'')}\u0000${String(data.event_id??'')}\u0000${Date.now()}-${Math.random()}`,ts:utc==='—'?utc:utc.slice(11),utc,rel:'—',ifc:data.interface,proto:data.protocol,from:endpointLabel(data.source),to:endpointLabel(data.destination),name:data.message_name,proc:data.procedure,res:data.result||'—',cause:data.cause||'',kind:data.phase||'message',corr:liveMessageCorrelation(kind),decoded:liveDecodedTree(data.decoded_ie_tree)};if(runningRef.current)setMsgs(x=>upsertLiveMessage(x,m,decision.action,LIVE_BUFFER_MAX));else setBuf(x=>[...x,{m,action:decision.action}].slice(-LIVE_BUFFER_MAX));
        }else if(kind==='throughput'){const p=liveThroughputPoint(data);if(!p)return;if(runningRef.current)setThr(x=>appendLiveThroughputPoint(x,p));else setBuf(x=>[...x,{p}].slice(-LIVE_BUFFER_MAX));}else if(kind==='ue_info'){setRealUe({tech:data.technology||'5G',info:data});}else if(kind==='status'){setTtl(Math.max(0,Number(data.expires_at||0)-Math.floor(Date.now()/1000)));}else if(kind==='stats'){setTraceStats(data);}
      };
      ['message','history','throughput','ue_info','procedure','marker','status','stats'].forEach(k=>source.addEventListener(k,receive(k)));
      source.onerror=()=>{if(stopped)return;source?.close();setSseReconnecting(true);setStreamError('Flux SSE interrompu — reconnexion en cours');const delay=Math.min(1000*(2**retryAttempt),10_000);retryAttempt+=1;retryTimer=setTimeout(async()=>{
        if(stopped)return;
        // Une trace survit aux coupures réseau ordinaires : on reprend alors
        // le même id SSE. Après redémarrage API, son store volatil répond 404 ;
        // au deuxième échec seulement, vérifier la liste puis réarmer la même
        // clé. Aucun timestamp ne participe à la reprise.
        if(retryAttempt>=2&&traceRequestRef.current){try{
          const list=await request('/live/traces',{clearIdentityResponse:true,timeoutMs:5000});
          const exists=Array.isArray(list?.data)&&list.data.some(trace=>trace.trace_id===traceId);
          if(!exists){const out=await request('/live/traces',{method:'POST',body:traceRequestRef.current,clearIdentityResponse:true,timeoutMs:5000});
            if(out?.data?.trace_id&&out.data.trace_id!==traceId){setTtl(Math.max(0,out.data.expires_at-Math.floor(Date.now()/1000)));setTraceId(out.data.trace_id);return;}}
        }catch{/* API encore indisponible : la boucle EventSource reprend. */}}
        connect();
      },delay);};
    };
    connect();
    return()=>{stopped=true;if(retryTimer)clearTimeout(retryTimer);source?.close();}; },[traceId,demo]);

  // 2.5.0 (ANR1 #10 Live-IMSI) — corrélation IMSI → sessions.
  // Appelé après POST /live/traces (quand un trace_id vient d'être
  // alloué) et répété toutes les 10 s pendant la trace active pour
  // rattraper les sessions nouvellement observées. Lecture seule ;
  // l'endpoint renvoie session_id + dataset_id + source, jamais
  // d'IMSI clair-text.
  useEffect(()=>{ if(demo||!traceId){ setCorrelatedSessions([]); return; }
    let cancelled = false;
    const fetchSessions = async () => {
      try {
        const out = await request(`/live/traces/${encodeURIComponent(traceId)}/sessions`, { clearIdentityResponse: true });
        if (!cancelled && Array.isArray(out?.data?.sessions)) {
          setCorrelatedSessions(out.data.sessions);
        }
      } catch { /* silent : non-bloquant */ }
    };
    fetchSessions();
    const interval = setInterval(fetchSessions, 10_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [traceId, demo]);

  const find = async (e) => { e?.preventDefault(); const v=q.trim(); if(!v){setRes({st:'Invalide',err:t('Identifiant requis.')});return;}
    if(!demo){
      // 2.5.0 (ANR1 #10 Live-IMSI) — validation stricte côté UI
      // avant POST : évite les erreurs serveur silencieuses et
      // donne un retour explicite (ex. « IMSI invalide — 14 ou 15
      // chiffres »).
      const check = validateLiveIdentity(ttype, v);
      if (!check.ok) { setRes({st:'Invalide',err:t(check.reason)}); return; }
      try {
        // 2.5.0 (ANR1 #10 Live-IMSI) — anti-doublon de trace :
        // si une trace active existe déjà sur le même pseudonyme,
        // on la réutilise plutôt que d'en pousser une nouvelle
        // (MAX_TRACES=10 côté back, UX idempotente).
        let list;
        try { list = await request('/live/traces', { clearIdentityResponse: true }); } catch { /* best-effort */ }
        const activeTraces = Array.isArray(list?.data) ? list.data : [];
        const traceRequest={key_type:ttype,value:check.normalized,duration_s:LIVE_TRACE_DURATION_S,interfaces:[]};
        traceRequestRef.current=traceRequest;
        const out=await request('/live/traces',{method:'POST',body:traceRequest,clearIdentityResponse:true});
        setTraceId(out.data.trace_id);
        setTtl(Math.max(0,out.data.expires_at-Math.floor(Date.now()/1000)));
        const expectedPseudo = out.data.subscriber_pseudonyms?.[0] ?? null;
        const dup = findExistingTrace(activeTraces, ttype, expectedPseudo);
        setRes({st:out.data.armed?'ARMÉE':'OUVERT',ue:expectedPseudo,identities:out.data.identities??out.data,reusedTraceId: dup ? dup.trace_id : null});
        setJournal(j=>[{ts:new Date().toLocaleTimeString('fr-FR'),who:'SD',a:`trace ${ttype}`,c:'valeur protégée',r:out.data.armed?'ARMÉE':'OUVERT'},...j]);
      } catch(error){setRes({st:'Indisponible',err:error?.message||'API Live indisponible'});}
      return;
    }
    let r;
    if (ttype === 'pseudo') { if (!/^ue-[0-9a-f]{4}$/.test(v)) r = { st:'Invalide', err:t('Format pseudonyme : ue-xxxx') }; else r = DIR[v] ? { st:DIR[v].st, ue:v } : { st:'Non trouvé' }; setJournal(j => [{ ts:new Date().toLocaleTimeString('fr-FR'), who:'SD', a:'recherche pseudo', c:v, r:r.st }, ...j]); }
    else if (ttype === 'guti') { r = /^[0-9A-F-]{8,}$/i.test(v) ? (v.toUpperCase().includes('0A7E91F0') ? { st:'Trouvé', ue:'ue-7f3a' } : { st:'Non trouvé' }) : { st:'Invalide', err:t('Format GUTI/TMSI invalide.') }; }
    else if (ttype === 'cell') { r = ['0A1F','0B07'].includes(v.toUpperCase()) ? { st:'Trouvé', ue: v.toUpperCase()==='0A1F'?'ue-7f3a':'ue-21c0' } : { st:'Non trouvé' }; }
    else { r = /482/.test(v) ? { st:'Trouvé', ue:'ue-7f3a' } : /219/.test(v) ? { st:'Trouvé', ue:'ue-21c0' } : { st:'Non trouvé' }; }
    setRes(r); };
  const addMarker=async()=>{if(!traceId)return;await request(`/live/traces/${encodeURIComponent(traceId)}/markers`,{method:'POST',body:{label:`Marqueur ${marks.length+1}`}});const key=msgs.at(-1)&&messageRowKey(msgs.at(-1));if(key!=null)setMarks(m=>[...m,key]);};

  const shown = useMemo(() => msgs.filter(m => (!procedureKeys||procedureKeys.includes(messageRowKey(m))) && !hide.includes(m.ifc)
    && (!interfaceFilter || m.ifc === interfaceFilter)
    && (!protocolFilter || m.proto === protocolFilter)
    && (!fq.trim() || (interfaceSearchText(m.ifc,m.proto)+' '+m.name+' '+m.proc+' '+m.cause+' '+m.proto).toLowerCase().includes(fq.trim().toLowerCase()))),
  [msgs, hide, fq, interfaceFilter, protocolFilter, procedureKeys]);
  const observedInterfaces = useMemo(() => {
    const byName = new Map();
    for (const {ifc, proto} of msgs) {
      if (!ifc) continue;
      if (!byName.has(ifc)) byName.set(ifc, new Set());
      if (proto) byName.get(ifc).add(proto);
    }
    return byName;
  }, [msgs]);
  const ifcs = [...observedInterfaces.keys()];
  const observedProtocol = name => observedInterfaces.get(name)?.size===1 ? [...observedInterfaces.get(name)][0] : undefined;
  const protocols = [...new Set(msgs.filter(m=>!interfaceFilter || m.ifc === interfaceFilter).map(m=>m.proto).filter(Boolean))];
  useLayoutEffect(() => {
    const box = sigBox.current;
    if (!box) return;
    if (resumePosition.current) {
      const {x,y,key,offset} = resumePosition.current;
      resumePosition.current = null;
      const anchor = key && [...box.querySelectorAll('[data-live-row]')].find(row => row.dataset.liveRow === key);
      box.scrollTop = anchor ? box.scrollTop + anchor.getBoundingClientRect().top - box.getBoundingClientRect().top - offset : y;
      box.scrollLeft = x;
    } else if (running && atEnd.current) box.scrollTop = box.scrollHeight;
  }, [shown, mode, running]);
  const selM = msgs.find(m => messageRowKey(m) === sel);
  const detailWidth = value => Math.max(24, Math.min(65, value));
  const drag = (e, kind) => {
    e.preventDefault();
    const x0=e.clientX, w0=rightW, width=split.current?.clientWidth || 1;
    const mv=ev=>setRightW(detailWidth(w0 - (ev.clientX-x0)*100/width));
    const handle=e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    handle.addEventListener('pointermove',mv);
    handle.addEventListener('lostpointercapture',()=>handle.removeEventListener('pointermove',mv),{once:true});
  };
  const exportCsv = () => { const h='capture_id,seq,t_rel,interface,protocol,message,src,dst,procedure,result,cause\n'; const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([h+shown.map(m=>[m.cap,m.seq,m.rel,m.ifc,m.proto,m.name,m.from,m.to,m.proc,m.res,m.cause].map(x=>`"${x}"`).join(',')).join('\n')],{type:'text/csv'})); a.download='live-'+res.ue+'.csv'; a.click(); };

  const sig = <div className="live-callflow">
    <div className="min-h-10 px-2 py-1 flex flex-wrap items-center gap-1.5 border-b border-border-subtle">
      <div className="flex rounded-md border border-border p-0.5 bg-surface-2">{[['ladder','Flèches'],['table','Lignes']].map(([k,n])=><Button variant="ghost" size="sm" key={k} aria-pressed={mode===k} onClick={()=>setMode(k)} className={mode===k?'live-mode-active':''}>{t(n)}</Button>)}</div>
      <select aria-label={t('Interface')} value={interfaceFilter} onChange={event=>{setInterfaceFilter(event.target.value);setProtocolFilter('');}} className="h-7 max-w-36 rounded border border-border bg-card px-1 text-[12px]">
        <option value="">{t('Toutes interfaces')}</option>{ifcs.map(name=><option value={name} key={name}>{interfaceProtocolLabel(name,observedProtocol(name))}</option>)}
      </select>
      <select aria-label={t('Protocole')} value={protocolFilter} onChange={event=>setProtocolFilter(event.target.value)} className="h-7 max-w-28 rounded border border-border bg-card px-1 text-[12px]">
        <option value="">{t('Tous protocoles')}</option>{protocols.map(protocol=><option key={protocol}>{protocol}</option>)}
      </select>
      <input aria-label={t('Filtrer messages…')} value={fq} onChange={e=>setFq(e.target.value)} placeholder={t('Filtrer messages…')} className="h-7 w-44 px-2.5 rounded-md border border-border text-[12px] outline-none focus:border-[var(--app-accent)]"/>
      <span className="ml-auto text-[11px] text-subtle tabular-nums">{shown.length}/{msgs.length}</span>
      {mode==='table' && <Btn disabled={!shown.length} onClick={exportCsv}>CSV</Btn>}
      <Button variant="ghost" size="icon" title={t('Plein écran')} aria-label={t('Plein écran Call Flow')} onClick={()=>setFull(full==='sig'?null:'sig')}>{full==='sig'?<Minimize2/>:<Maximize2/>}</Button>
    </div>
    {tracking && seedBanner && <div data-testid="live-seed-banner" className="px-3 py-2 text-[12px] text-warning bg-warning-soft border-b border-warning-line">{t(seedBanner)}</div>}
    <div ref={sigBox} onScroll={onSigScroll} className="live-trace-scroll scroll-thin">
      {!tracking ? <Empty t={t} demo={demo} res={res}/> : mode==='ladder' ? <Ladder t={t} msgs={shown} nodes={ladderNodes(NODES[tech], shown)} sel={sel} setSel={setSel} marks={marks}/> :
        <table className="live-trace-table w-full text-[12px]"><thead><tr className="text-left text-[11px] text-subtle">{['Début UTC','Capture','Seq','t (s)','Interface : protocole','Message','Source','Destination','Procédure','Résultat','Cause',''].map(h=><th key={h} scope="col" className={`px-2 py-1.5 font-semibold text-ink-2 border-b border-border whitespace-nowrap ${h==='Début UTC'?'live-trace-utc':''}`}>{t(h)}</th>)}</tr></thead>
          <tbody>{shown.map(m=><tr key={messageRowKey(m)} data-live-row={messageRowKey(m)} aria-selected={sel===messageRowKey(m)} data-marked={marks.includes(messageRowKey(m))} tabIndex={0} onKeyDown={e=>{if(e.target===e.currentTarget && (e.key==='Enter'||e.key===' ')){e.preventDefault();setSel(messageRowKey(m));}}} onClick={()=>setSel(messageRowKey(m))} className="cursor-pointer whitespace-nowrap border-b border-border-subtle focus-visible:outline focus-visible:outline-brand">
            <td className="live-trace-utc px-2 py-1 font-mono tabular-nums text-ink-2">{m.utc}</td>
            <td className="px-2 py-1 font-mono text-subtle">{m.cap}</td><td className="px-2.5 font-mono">{m.seq}</td><td className="px-2.5 font-mono text-subtle">{m.rel}</td><td className="px-2.5"><InterfaceBadge name={m.ifc} protocol={m.proto}/></td><td className="px-2.5 text-foreground">{m.name}</td><td className="px-2.5">{m.from}</td><td className="px-2.5">{m.to}</td><td className="px-2.5 text-muted-foreground">{m.proc}</td><td className="px-2.5"><Tag tone={resultTone(m.res)}>{m.res}</Tag></td><td className="px-2.5 text-danger">{m.cause}</td>
            <td className="px-2.5"><button onClick={e=>{e.stopPropagation();setSel(messageRowKey(m));setMode('ladder');}} className="text-[11px] text-brand">{t('→ ladder')}</button></td></tr>)}</tbody></table>}
    </div>
    {<div aria-label="Légende des interfaces" className="flex shrink-0 gap-1 overflow-x-auto scroll-thin border-t border-border px-3 py-1">
      {!ifcs.length&&<span className="text-xs text-muted-foreground">{t('Interfaces')} · —</span>}
      {ifcs.map(name=>{
        const hidden = hide.includes(name);
        return <Button variant="ghost" size="sm" key={name} type="button" aria-pressed={!hidden} onClick={()=>setHide(list=>hidden?list.filter(item=>item!==name):[...list,name])}
          className={hidden?'opacity-45 line-through':'hover:opacity-70'}><InterfaceBadge name={name} protocol={observedProtocol(name)}/></Button>;
      })}
    </div>}
  </div>;

  const openEvidence = () => { persistOpenSessionContext(buildOpenSessionContext(selM, correlatedSessions)); setPage('sessions'); };
  const detail = selM && <aside aria-label={t('Détail du message')} className={card+' overflow-hidden'}>
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2 text-[12px]">
      <b className="text-[13px]">{selM.name}</b>
      <InterfaceBadge name={selM.ifc} protocol={selM.proto}/>
      <Tag tone={resultTone(selM.res)}>{selM.res}</Tag>
      <Tag tone={selM.corr==='EXACT'?'Success':'Warning'}>{selM.corr}</Tag>
      {selM.cause && <Tag tone="Failure">{selM.cause}</Tag>}
      <Button variant="ghost" size="icon" type="button" aria-label={t('Fermer le détail')} onClick={()=>setSel(null)} className="ml-auto px-2 text-muted-foreground hover:text-foreground">×</Button>
    </div>
    <div className="space-y-2 px-3 py-2">
      <div className="flex flex-wrap gap-x-3 text-[11px] text-ink-2">
        <span>UTC <PayloadValue value={selM.utc}/></span><span>capture_id <PayloadValue value={selM.cap}/></span><span>seq <PayloadValue value={selM.seq}/></span>
        <span><PayloadValue value={`${selM.from} → ${selM.to}`}/></span>
      </div>
      {selM.decoded ? <div className="max-h-[55vh] overflow-auto scroll-thin"><DecodeTree key={messageRowKey(selM)} tree={selM.decoded}/></div> : <p className="text-[12px] text-muted-foreground">{t('Arbre de décodage indisponible')}</p>}
      <div className="flex gap-2"><Btn onClick={openEvidence}>{t('Décodage complet')} →</Btn><Btn onClick={openEvidence}>{t('Preuves')} →</Btn></div>
    </div>
  </aside>;

  return (
    <div className="live-trace">
      <div className="live-workspace-shell">
      {/* Top zone */}
      <div className="live-toolbar">
        <div className="live-toolbar-main">
          <h1 className="text-[15px] font-semibold text-foreground">Live Trace</h1>
          <form onSubmit={find} className="live-identity-search">
            <select aria-label={t('Type d’identifiant')} value={ttype} onChange={e=>{setTtype(e.target.value);setQ('');}} className="h-full px-2 text-[12px] bg-surface-2 border-r border-border outline-none">
              <option value="pseudonym">{t('Pseudonyme')}</option><option value="imsi">IMSI / SUPI</option><option value="tmsi">TMSI / GUTI</option><option value="s_tmsi">S-TMSI</option><option value="m_tmsi">M-TMSI</option><option value="imei">IMEI</option><option value="msisdn">MSISDN</option>
            </select>
            <input aria-label={t('Identifiant UE')} value={q} onChange={e=>{const v=e.target.value; setQ(v); if(ttype==='pseudonym' && /^(imsi-)?\d{14,15}$/i.test(v.trim())) setTtype('imsi');}} type="text" autoComplete="off" placeholder={ttype==='pseudonym'?'UE-…':'identité en clair'} className="w-48 px-3 text-[13px] font-mono outline-none"/>
            <Button type="submit" className="live-primary" size="sm"><Search/>{t('Rechercher')}</Button>
          </form>
          {res && <span className="flex items-center gap-1.5 text-[12px]">{!traceId && <Tag tone={statusTone(res.st)}>{t(res.st)}</Tag>}{res.ue && <span className="font-mono text-foreground">{res.ue}</span>}{(streamError||res.err) && <span className="text-danger">{streamError||res.err}</span>}</span>}
          <div className="live-toolbar-actions">
            <span role="status" aria-label={t('État du flux')} className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
              <span className={`w-[7px] h-[7px] rounded-full ${tracking&&!running?'bg-warning':liveState==='ACTIVE'||(tracking&&demo)?'bg-success':'bg-track'}`}/>
              {tracking&&!running?t('En pause'):liveState==='ACTIVE'||(tracking&&demo)?t('En direct'):t(traceId?liveState:'ARRÊTÉE')}
            </span>
            {tracking && demo && <span className="text-[12px] text-warning bg-warning-soft border border-warning-line rounded px-1.5 h-6 grid place-items-center">{t('Retard import')} {delay} s</span>}
            <Btn disabled={!tracking} onClick={()=>running?pause():resume()}>{running?<Pause/>:<Play/>}{running?t('Pause'):t('Reprendre')+(buf.length?` (+${buf.length})`:'')}</Btn>
            <Btn disabled={!tracking||(!msgs.length&&!traceId)} onClick={demo?()=>{const key=messageRowKey(msgs[msgs.length-1]);setMarks(m=>[...m,key]);}:addMarker}><Flag/>{t('Marqueur')}</Btn>
            {!demo && traceId && <Btn onClick={()=>onOpenTraceCallflow?.(traceId)}><Activity/>Call flow de la trace →</Btn>}
            <Btn onClick={()=>{persistOpenSessionContext(buildOpenSessionContext(selM||null, correlatedSessions));setPage('sessions');}}><ArrowRight/>Session Explorer →</Btn>
          </div>
        </div>
        {/* compact counters */}
        <div className="w-full px-3 min-h-7 py-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted-foreground border-t border-border-subtle">
          {[['Trace sélectionnée', tracking?'1':'—'],['Expiration', tracking?`${Math.floor(ttl/60)}:${String(ttl%60).padStart(2,'0')}`:'—'],['Messages',msgs.length],['Tampon',buf.length],['Marqueurs',marks.length],['Techno',ue?.tech||msgs.length?tech:'—']].map(([n,v])=><span key={n}>{t(n)} <b className="text-foreground tabular-nums">{v}</b></span>)}
          {demo && <span className="ml-auto text-warning">{t('Données de démo — API live POLARIS (WebSocket) non connectée')}</span>}
        </div>
      </div>

      <div ref={split} className="live-trace-split">
        <div className="live-left-panel">{sig}{detail&&<div className="live-message-inspector">{detail}</div>}</div>
        {rightOpen&&full!=='sig'?<>
          <div role="separator" aria-label={t('Largeur du détail')} aria-orientation="vertical" aria-valuenow={rightW} aria-valuemin={24} aria-valuemax={65} tabIndex={0}
            onPointerDown={e=>drag(e,'w')} onDoubleClick={()=>setRightW(40)} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setRightW(detailWidth(rightW+(e.key==='ArrowLeft'?2:-2)));}}}
            className="live-trace-resize"><span/></div>
          <aside className="live-trace-detail" style={{'--live-detail-width':`${detailWidth(rightW)}%`}} aria-label={t('Suivi UE')}>
            <div className="live-detail-tabs" role="tablist" aria-label={t('Suivi UE')}>
              {[["ue","UE Info",UserRound],["procedures","Procédures",List],["kpi","KPI Live",Activity]].map(([id,label,Icon])=><Button variant="ghost" role="tab" id={'live-tab-'+id} aria-controls={'live-panel-'+id} aria-selected={rightTab===id} key={id} onClick={()=>setRightTab(id)}><Icon/>{t(label)}</Button>)}
              <Button variant="ghost" size="icon" title={t('Masquer le panneau UE')} aria-label={t('Masquer le panneau UE')} onClick={()=>setRightOpen(false)}><PanelRightClose/></Button>
            </div>
            <div className="live-tab-content" role="tabpanel" id="live-panel-ue" aria-labelledby="live-tab-ue" hidden={rightTab!=='ue'}>
              <UeInfo t={t} ue={ue} res={res} tracking={tracking} msgs={msgs} attachment={attachment} subscriberPseudonym={subscriberPseudonym}/>
              <details className="live-info-section" open><summary>{t('Journal des recherches')}</summary>
                {journal.length===0?<p className="live-no-data">{t('Aucune recherche dans cette session.')}</p>:journal.slice(0,6).map((j,i)=><div key={i} className="live-search-entry"><time>{j.ts}</time><span>{t(j.a)}</span><span>{t(j.r)}</span></div>)}
              </details>
            </div>
            <div className="live-tab-content" role="tabpanel" id="live-panel-procedures" aria-labelledby="live-tab-procedures" hidden={rightTab!=='procedures'}>
              {procedureKeys&&<Btn onClick={()=>setProcedureKeys(null)}>{t('Tous les messages')}</Btn>}
              <Procedures t={t} msgs={msgs} tracking={tracking} onGo={p=>{const keys=p.messages.map(messageRowKey);setProcedureKeys(keys);setSel(keys[0]);setFq('');setHide([]);setInterfaceFilter('');setProtocolFilter('');atEnd.current=false;requestAnimationFrame(()=>{const box=sigBox.current;if(box)box.scrollTop=0;});}}/>
            </div>
            <div className="live-tab-content" role="tabpanel" id="live-panel-kpi" aria-labelledby="live-tab-kpi" hidden={rightTab!=='kpi'}>
              <LiveKpiPanel data={thr} running={running} tracking={tracking} t={t}/>
            </div>
          </aside>
        </>:<div className="live-detail-rail"><Button variant="ghost" size="icon" aria-label={t('Afficher le panneau UE')} title={t('Afficher le panneau UE')} onClick={()=>{setRightOpen(true);setFull(null);}}><PanelRightOpen/></Button></div>}
      </div>
      </div>
    </div>
  );
}

function Empty({ t, demo, res }) {
  return <div className="h-full min-h-[240px] grid place-items-center text-center px-6"><div>
    <div className="mx-auto w-9 h-9 rounded-full bg-muted grid place-items-center text-subtle">⌕</div>
    <div className="mt-3 text-[13px] font-medium text-foreground">{res?.st==='Non trouvé'?t('Aucun abonné rattaché à cet identifiant'):t('Recherchez un UE pour démarrer le suivi')}</div>
    </div></div>;
}

function Ladder({ t, msgs, nodes, sel, setSel, marks }) {
  const W = Math.max(660,nodes.length*160+180), col = (W-180) / Math.max(1,nodes.length), cx = (n) => 100+col * nodes.indexOf(n) + col / 2, RH = 38;
  return <div className="live-ladder-canvas" style={{width:W}}>
    <div className="sticky top-0 z-10 bg-card grid border-b border-border-subtle" style={{ gridTemplateColumns: `repeat(${nodes.length},1fr)` }}>{nodes.map(n => <div key={n} className="text-center text-[11.5px] font-semibold text-ink-2 py-2">{n}</div>)}</div>
    <svg viewBox={`0 0 ${W} ${msgs.length * RH + 12}`} className="w-full block" style={{ height: msgs.length * RH + 12 }} preserveAspectRatio="none">
      {nodes.map(n => <line key={n} x1={cx(n)} x2={cx(n)} y1={0} y2={msgs.length * RH + 12} stroke="var(--border)" />)}
      {msgs.map((m, i) => { const y = i * RH + 22, a = cx(m.from), b = cx(m.to), c = interfaceInk(m.ifc), on = sel === messageRowKey(m), fail = resultTone(m.res) === 'Failure';
        return <g key={messageRowKey(m)} data-live-row={messageRowKey(m)} onClick={() => setSel(messageRowKey(m))} className="cursor-pointer">
          <rect x={0} y={y - 20} width={W} height={RH} fill={on ? 'var(--brand-soft)' : marks.includes(messageRowKey(m)) ? 'var(--warning-soft)' : 'transparent'} />
          {on&&<rect x={0} y={y-20} width={2} height={RH} fill="var(--app-accent-ink)"/>}
          <line x1={a} x2={b} y1={y} y2={y} stroke={c} strokeWidth={on ? 2.4 : 1.5}  />
          <path d={b > a ? `M${b},${y} l-7,-3.5 v7z` : `M${b},${y} l7,-3.5 v7z`} fill={c} />
          <text x={(a + b) / 2} y={y - 6} fontSize="11" textAnchor="middle" fill={fail ? 'var(--danger)' : 'var(--foreground)'} fontWeight={on ? 600 : 400}>{m.name}{m.cause ? ' · ' + m.cause.split(' ').slice(0, 2).join(' ') : ''}</text>
          <text x={6} y={y + 4} fontSize="10" fill="var(--muted-foreground)" fontFamily="monospace">{m.ts==='—'?m.seq:m.ts}</text>
          <text x={W - 6} y={y + 4} fontSize="9.5" textAnchor="end" fill={c}>{interfaceProtocolLabel(m.ifc,m.proto)}{historicalMarker(m.corr)}{showsUncertainLink(m.corr) ? ' ·?' : ''}</text>
        </g>; })}
    </svg></div>;
}

function UeInfo({ t, ue, res, tracking, msgs, attachment, subscriberPseudonym, onHide }) {
  const last = msgs[msgs.length - 1]; const lastFail = [...msgs].reverse().find(m => m.res === 'Échec');
  const reg = msgs.find(m => /Registration Accept|Attach Accept/.test(m.name)); const pdu = [...msgs].reverse().find(m => /PDU Session Establishment (Accept|Reject)|Create Session Response/.test(m.name));
  const Row = ({ n, v, s }) => <div className="live-info-row"><span>{n}</span>{v!=null ? <PayloadValue value={v} className="text-[11.5px]" title={s ? 'preuve : seq ' + s : undefined}/> : <span className="text-subtle italic">{t('Non disponible')}</span>}{v && s && <span className="ml-auto shrink-0 font-mono text-[11px] text-brand">#{s}</span>}</div>;
  const Sec = ({ title, children }) => <details className="live-info-section" open><summary>{t(title)}</summary>{children}</details>;
  const [proof, setProof] = useState(false);
  // 2.6.3 — en mode réel, `ue` reste null jusqu'au premier event ue_info
  // (trace ARMÉE, aucun message encore) : `ue.tech` faisait planter toute la page.
  const tech = liveTechnology(ue?.tech, msgs);
  const I = ue?.info || {}; const clearIdentities={...(res?.identities??{}),...I}; const has = (k) => { const v = I[k]; if (!tracking || v==null) return [null, null]; if(!Array.isArray(v))return [typeof v==='string'||typeof v==='number'?v:null,null]; if(v[0]==null)return [null,null]; if (v[1] == null) return v; const need = v[1] < 1000 ? v[1] + 400 : v[1]; return msgs.some(m => m.seq >= need) ? [v[0], need] : [null, null]; };
  return <div className={card + ' overflow-hidden'}>
    <div className="live-info-update">{tracking && <span>{t('màj')} {last?.ts??'—'} UTC</span>}</div>
    {!tracking ? <div className="px-4 py-6 text-[12.5px] text-subtle">{t('Aucun UE suivi.')}</div> : <>
      <Sec title="Identité">
        <Row n={t('Pseudonyme')} v={res.ue} s={null} />
        {[['IMSI / SUPI','subscriber'],['TMSI / GUTI','temporary'],['S-TMSI','s_tmsi'],['M-TMSI','m_tmsi'],['IMEI(SV) / PEI','equipment'],['MSISDN / GPSI','directory']].map(([label,kind])=>{
          // 2.8.20 — l'abonné observé par la trace s'affiche par son
          // pseudonyme ; aucune valeur en clair n'est dérivée.
          const observed = liveObservedIdentity(clearIdentities,kind);
          const shown = kind==='subscriber' && observed==='non observé' && subscriberPseudonym ? `observé · ${subscriberPseudonym}` : observed;
          return <Row key={kind} n={label} v={shown} s={null}/>;
        })}
        <div className="flex items-center gap-2 py-1 text-[12px]"><span className="w-[120px] text-subtle">{t('Rattachement')}</span><Tag tone={attachment === 'EXACT' ? 'Success' : 'Warning'}>{attachment}</Tag><button onClick={() => setProof(!proof)} className="ml-auto text-[11px] text-brand">{proof ? t('masquer') : t('preuve')}</button></div>
        {proof && <div className="text-[11px] text-ink-2 bg-surface-2 rounded p-2 mb-1">{ue?.proof ?? t('Non disponible')}</div>}
      </Sec>
      <Sec title="Réseau radio">{['Technologie', 'PLMN', 'Site', 'Cell Name', tech === 'LTE' ? 'ECGI' : 'NR-CGI', 'TAC', tech === 'LTE' ? 'eNB ID' : 'gNB ID'].map(k => { const [v, s] = has(k); return <Row key={k} n={k} v={v} s={s} />; })}</Sec>
      <Sec title="Cœur réseau">{(tech === 'LTE' ? ['MME', 'SGW', 'APN', 'Bearer ID', 'QCI'] : ['AMF', 'SMF', 'UPF', 'DNN', 'S-NSSAI', 'PDU Session ID', '5QI', 'QFI']).map(k => { const [v, s] = has(k); return <Row key={k} n={k} v={v} s={s} />; })}</Sec>
      <Sec title="État UE">
        <Row n={tech === 'LTE' ? 'Attach' : 'Registration'} v={reg ? 'REGISTERED' : msgs.length ? t('en cours') : null} s={reg?.seq} />
        <Row n="RM / CM" v={null} />
        <Row n={tech === 'LTE' ? 'Bearer' : 'PDU Session'} v={pdu ? (resultTone(pdu.res)==='Failure'?'REJECTED':resultTone(pdu.res)==='Success'?'ACTIVE':null) : null} s={pdu?.seq} />
        <Row n={t('Dernière procédure')} v={last?.proc} s={last?.seq} />
        <Row n={t('Dernier message')} v={last?.name} s={last?.seq} />
        <Row n={t('Dernier échec')} v={lastFail?.cause} s={lastFail?.seq} />
      </Sec></>}
  </div>;
}

function Procedures({ t, msgs, tracking, onGo }) {
  const list=useMemo(()=>observedProcedures(msgs),[msgs]);
  const counters=[['En cours','En cours'],['Succès','Succès'],['Échecs','Échec'],['Incomplètes','Incomplète'],['Inconnues','Inconnu']];
  return <div className="live-procedures">
    <div className="live-procedure-counts">{counters.map(([label,state])=><span key={label}><strong>{list.filter(p=>p.status===state).length}</strong><small>{t(label)}</small></span>)}</div>
    {!tracking||!list.length?<p className="live-no-data">{t('Aucune procédure observée.')}</p>:list.map((p,index)=><Button variant="ghost" key={index} className="live-procedure-row" onClick={()=>onGo(p)}>
      <span className="live-procedure-title"><span>{p.name}</span><Tag tone={p.status==='Échec'?'Failure':p.status==='Succès'?'Success':p.status==='Inconnu'?'Neutral':'Warning'}>{t(p.status)}</Tag></span>
      <span className="live-procedure-meta">{p.start.utc??'—'} UTC · {p.messages.length} {t('Messages')}</span>
      <span className="live-procedure-message">{p.last.name}</span>
      {p.cause&&<span className="text-danger">{p.cause}</span>}
      <span className="live-procedure-interfaces">{[...new Set(p.messages.map(m=>m.ifc).filter(Boolean))].map(ifc=><InterfaceBadge key={ifc} name={ifc}/>)}</span>
    </Button>)}
  </div>;
}
