// @ts-nocheck
import DecodeTree from '../ui/DecodeTree';
import { Activity, ArrowRight, Braces, Copy, Flag, Info, List, Maximize2, Minimize2, PanelRightClose, PanelRightOpen, Pause, Play, Search, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import LiveKpiPanel from './LiveKpiPanel';
import { observedProcedures } from './live-procedures';
import { liveDecodedTree, liveObservedIdentity, liveTimestampUtc } from './live-display';
import './live-trace.css';
import LiveCallFlow from './LiveCallFlow';
import TraceNodesPanel from './TraceNodesPanel';
import ActionMenu from '../kpi/ActionMenu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DropdownMenuCheckboxItem, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { copyDisplayedText } from '@/lib/polaris-ui/copy-text';
import { LibraryResizeHandle } from '../LibraryControls';
import LiveTraceFilters, { liveProtocol, noLiveFilters } from './LiveTraceFilters';
import { highlightLiveRow } from './live-row-highlight';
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
import { LIVE_TRACE_DURATION_S, historicalMarker, liveMessageCorrelation, liveTechnology } from './live-ladder';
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

export default function LiveModule({ t, english=false, setPage, onOpenTraceCallflow }) {
  const { demo } = usePolarisMode();
  const liveData = useLiveDemo(); const DIR = liveData.directory;
  const [ttype, setTtype] = useState('pseudonym');
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null); // {st, ue, err}
  const [traceId, setTraceId] = useState(null);
  const [realUe, setRealUe] = useState(null);
  const [journal, setJournal] = useState([]);
  const [msgs, setMsgs] = useState([]); const [buf, setBuf] = useState([]);
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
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
  const deliveredHistoryRevisions = useRef(new Map());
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
  const [filters, setFilters] = useState(noLiveFilters);
  const [technicalColumns, setTechnicalColumns] = useStore('polaris-live-technical-columns', []);
  const [columnWidths, setColumnWidths] = useStore('polaris-live-column-widths', {});
  const [following, setFollowing] = useState(true);
  const [rightW, setRightW] = useStore('polaris-live-right-width', 35);
  const split = useRef(null);
  const [rightOpen, setRightOpen] = useStore('polaris-live-right', true);
  const [rightTab,setRightTab] = useState('payload');
  const [procedureKeys,setProcedureKeys] = useState(null);
  const [full, setFull] = useState(null); // 'sig' | 'thr'
  const [thr, setThr] = useState([]); // {ts, dl, ul}
  // 2.8.20 (cœur #13 7381613289) — compteurs de la trace (event SSE `stats`,
  // sans identité) : amorçage, G-PDU rattachés.
  const [traceStats, setTraceStats] = useState(null);
  const [traceCount,setTraceCount]=useState(null);
  const seq = useRef(0);
  const runningRef = useRef(true);
  const sigBox = useRef(null); const atEnd = useRef(true); const resumePosition = useRef(null);
  const onSigScroll = event => {
    const box = event.currentTarget;
    if (box.scrollTop + box.clientHeight < box.scrollHeight - 40) {
      atEnd.current = false;
      setFollowing(false);
    }
  };
  const toggleFollowing = () => {
    atEnd.current = !following;
    setFollowing(!following);
  };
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

  useEffect(() => { setMsgs([]); setHistory([]); setShowHistory(false); setBuf([]); setThr([]); setMarks([]); setRealUe(null); setProcedureKeys(null); seq.current = 0; setSel(null); if(demo)setTtl(LIVE_TRACE_DURATION_S); }, [res?.ue, demo]);
  useEffect(() => { runningRef.current=running; },[running]);
  useEffect(()=>{ if(demo||!traceId)return; const timer=setInterval(()=>{setSseClock(Date.now());setTtl(v=>Math.max(0,v-1));},1000); return()=>clearInterval(timer);},[demo,traceId]);
  useEffect(()=>{setMsgs([]);setHistory([]);setShowHistory(false);setBuf([]);setThr([]);setMarks([]);setRealUe(null);setSel(null);setRightTab('payload');setProcedureKeys(null);lastEventId.current=null;lastOrderKey.current=null;deliveredMessageRevisions.current=new Map();deliveredHistoryRevisions.current=new Map();setLastLiveEventAt(null);setSseReconnecting(false);setStreamError(null);setTraceStats(null);},[traceId]);
  useEffect(() => { if (!tracking || !demo) return; const script = liveData.scripts[tech]; const t0 = Date.now();
    const id = setInterval(() => {
      const s = script[seq.current % script.length]; seq.current++;
      const m = { receivedAt: Date.now(), cap: ue.cap, seq: 1200 + seq.current, ts: new Date().toLocaleTimeString('fr-FR'), utc: new Date().toISOString().replace('T',' ').slice(0,-1), rel: ((Date.now()-t0)/1000).toFixed(3), ifc:s[0], proto:s[1], from:s[2], to:s[3], name:s[4], proc:s[5], res:s[6], cause:s[7], kind:s[8], corr: res.st==='Trouvé'?'EXACT':'OUVERT' };
      const now = Date.now(); const k = now/4000; const p = { ts: now, dl: Math.max(0, 42 + Math.sin(k)*14 + (Math.random()-0.5)*10), ul: Math.max(0, 6 + Math.cos(k/1.3)*2 + (Math.random()-0.5)*2) };
      if (running) { setMsgs(x => [...x, m].slice(-400)); setThr(x => [...x, p].filter(z => now - z.ts < 30*60000)); }
      else { setBuf(b => [...b, { m, p }]); }
      setDelay(2 + Math.round(Math.random()*4)); setTtl(v => Math.max(0, v-1));
    }, 1000); return () => clearInterval(id); }, [tracking, running, tech, res?.st]);
  const pause = () => { runningRef.current=false; setRunning(false); };
  const resume = () => {
    const box = sigBox.current;
    if (box && !atEnd.current) {
      const top = box.getBoundingClientRect().top;
      const anchor = [...box.querySelectorAll('[data-live-row]')].find(row => row.getBoundingClientRect().bottom > top + 28);
      resumePosition.current = { x:box.scrollLeft, y:box.scrollTop, key:anchor?.dataset.liveRow, offset:anchor ? anchor.getBoundingClientRect().top - top : 0 };
    }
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
        const historical=kind==='history'||kind==='message'&&data?.historical===true;
        if(kind==='message'&&(!data||typeof data!=='object'))return;
        if(!historical&&countsAsLiveTraffic(kind)){setLastLiveEventAt(Date.now());setSseClock(Date.now());}
        if(kind==='message'||kind==='history'){
          if(!data||typeof data!=='object')return;
          const revisions=historical?deliveredHistoryRevisions:deliveredMessageRevisions;
          const decision=decideLiveMessage(revisions.current,data);
          if(decision.action==='ignore')return;
          if(!historical)lastOrderKey.current={captureId:data.capture_id,seq:data.packet_number};
          if(revisions.current.size>LIVE_BUFFER_MAX*2)revisions.current=new Map(Array.from(revisions.current).slice(-LIVE_BUFFER_MAX));
          const utc=liveTimestampUtc(data.timestamp);
          const m={receivedAt:!historical&&decision.action==='append'?Date.now():undefined,cap:data.capture_id,seq:data.packet_number,eventId:data.event_id,liveKey:decision.key,revision:decision.revision,renderKey:historical&&decision.key?'history:'+decision.key:decision.key||`${String(data.capture_id??'')}\u0000${String(data.packet_number??'')}\u0000${String(data.event_id??'')}\u0000${Date.now()}-${Math.random()}`,ts:utc==='—'?utc:utc.slice(11),utc,rel:'—',ifc:data.interface,proto:data.protocol,from:endpointLabel(data.source),to:endpointLabel(data.destination),name:data.message_name,proc:data.procedure,res:data.result||'—',cause:data.cause||'',kind:data.phase||'message',corr:liveMessageCorrelation(historical?'history':kind),decoded:liveDecodedTree(data.decoded_ie_tree)};
          if(historical)setHistory(x=>upsertLiveMessage(x,m,decision.action,LIVE_BUFFER_MAX));
          else if(runningRef.current)setMsgs(x=>upsertLiveMessage(x,m,decision.action,LIVE_BUFFER_MAX));else setBuf(x=>[...x,{m,action:decision.action}].slice(-LIVE_BUFFER_MAX));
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
        setTraceCount(list?new Set([...activeTraces.map(trace=>trace.trace_id).filter(Boolean),out.data.trace_id]).size:null);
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

  const visibleSource=useMemo(()=>showHistory?[...history,...msgs]:msgs,[showHistory,history,msgs]);
  const shown = useMemo(() => visibleSource.filter(m => (!procedureKeys||procedureKeys.includes(messageRowKey(m))) && !hide.includes(m.ifc)
    && (filters.interfaces === null || filters.interfaces.includes(m.ifc))
    && (filters.protocols === null || filters.protocols.includes(liveProtocol(m)))
    && (!fq.trim() || (interfaceSearchText(m.ifc,m.proto)+' '+m.name+' '+m.proc+' '+m.cause+' '+m.proto).toLowerCase().includes(fq.trim().toLowerCase()))),
  [visibleSource, hide, fq, filters, procedureKeys]);
  const observedInterfaces = useMemo(() => {
    const byName = new Map();
    for (const {ifc, proto} of visibleSource) {
      if (!ifc) continue;
      if (!byName.has(ifc)) byName.set(ifc, new Set());
      if (proto) byName.get(ifc).add(proto);
    }
    return byName;
  }, [visibleSource]);
  const ifcs = [...observedInterfaces.keys()];
  const observedProtocol = name => observedInterfaces.get(name)?.size===1 ? [...observedInterfaces.get(name)][0] : undefined;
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
  }, [shown, mode, running, following]);
  const selM = visibleSource.find(m => messageRowKey(m) === sel);
  const detailWidth = value => Number.isFinite(value)?Math.max(24, Math.min(65, value)):35;
  const drag = e => {
    e.preventDefault();
    const x0=e.clientX, w0=detailWidth(rightW), width=split.current?.clientWidth || 1;
    const mv=ev=>setRightW(detailWidth(w0 - (ev.clientX-x0)*100/width));
    const handle=e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    handle.addEventListener('pointermove',mv);
    handle.addEventListener('lostpointercapture',()=>handle.removeEventListener('pointermove',mv),{once:true});
  };
  const selectMessage = key => {setSel(key);setRightTab('payload');if(!rightOpen)setRightOpen(true);if(full)setFull(null);};
  const toggleHistory=()=>{
    if(showHistory){
      if(selM?.corr==='HISTORIQUE')setSel(null);
    }
    atEnd.current=false;
    setFollowing(false);
    setShowHistory(!showHistory);
    if(sigBox.current)sigBox.current.scrollTop=0;
  };
  const showBoundary=showHistory&&history.length>0;
  const boundaryIndex=shown.filter(message=>message.corr==='HISTORIQUE').length;
  const exportCsv = () => { const h='capture_id,seq,t_rel,interface,protocol,message,src,dst,procedure,result,cause\n'; const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([h+shown.filter(message=>message.corr!=='HISTORIQUE').map(m=>[m.cap,m.seq,m.rel,m.ifc,m.proto,m.name,m.from,m.to,m.proc,m.res,m.cause].map(x=>`"${x}"`).join(',')).join('\n')],{type:'text/csv'})); a.download='live-'+res.ue+'.csv'; a.click(); };

  const columns = [
    ['Début UTC', 174, 'live-trace-utc', m=>m.utc],
    ['Interface : protocole', 132, 'live-trace-ifc', m=><><InterfaceBadge name={m.ifc} protocol={m.proto}/>{historicalMarker(m.corr)}</>],
    ['Message', 310, '', m=>m.name],
    ['Source', 92, '', m=>m.from], ['Destination', 100, '', m=>m.to],
    ['Procédure', 144, '', m=>m.proc], ['Résultat', 90, '', m=><Tag tone={resultTone(m.res)}>{m.res}</Tag>],
    ['Cause', 128, 'text-danger', m=>m.cause],
    ['Capture', 180, 'font-mono', m=>m.cap], ['Seq', 80, 'font-mono', m=>m.seq],
    ['t (s)', 76, 'font-mono', m=>m.rel],
  ].filter(([label])=>!['Capture','Seq'].includes(label)||technicalColumns.includes(label));
  const widthOf = ([label, width]) => columnWidths[label] ?? width;
  const sig = <div className="live-callflow" aria-label={t('Call Flow')}>
    <div className="live-flow-toolbar">
      <div className="flex rounded-md border border-border p-0.5 bg-surface-2">{[['ladder','Flèches'],['table','Lignes']].map(([k,n])=><Button variant="ghost" size="sm" key={k} aria-pressed={mode===k} onClick={()=>setMode(k)} className={mode===k?'live-mode-active':''}>{t(n)}</Button>)}</div>
      <LiveTraceFilters messages={visibleSource} value={filters} onApply={setFilters} t={t}/>
      <input type="search" aria-label={t('Rechercher un message')} value={fq} onChange={event=>setFq(event.target.value)} placeholder={t('Rechercher un message')} className="live-flow-search"/>
      <Button variant="ghost" size="sm" aria-pressed={following} onClick={toggleFollowing}>{t('Défilement auto')}</Button>
      {mode==='table'&&<ActionMenu label={t('Gérer les colonnes')}>
        {['Capture','Seq'].map(label=><DropdownMenuCheckboxItem key={label} checked={technicalColumns.includes(label)}
          onSelect={event=>event.preventDefault()} onCheckedChange={checked=>setTechnicalColumns(list=>checked?[...list,label]:list.filter(item=>item!==label))}>{t(label)}</DropdownMenuCheckboxItem>)}
        <DropdownMenuItem onSelect={()=>{setColumnWidths({});setTechnicalColumns([]);}}>{t('Réinitialiser')}</DropdownMenuItem>
      </ActionMenu>}
      <span className="ml-auto text-[11px] text-subtle tabular-nums">{shown.length}/{visibleSource.length}</span>
      <Button variant="ghost" size="icon" title={t('Plein écran')} aria-label={t('Plein écran Call Flow')} onClick={()=>setFull(full==='sig'?null:'sig')}>{full==='sig'?<Minimize2/>:<Maximize2/>}</Button>
    </div>
    <div ref={sigBox} onScroll={onSigScroll} className="live-trace-scroll scroll-thin">
      {!tracking ? <Empty t={t} demo={demo} res={res}/> : mode==='ladder' ? <LiveCallFlow t={t} msgs={shown} source={visibleSource} selected={sel} onSelect={selectMessage} keyOf={messageRowKey} marks={marks} boundaryIndex={showBoundary?boundaryIndex:null}/> :
        <table className="live-trace-table text-[12px]" style={{width:columns.reduce((total,column)=>total+widthOf(column),0),'--live-utc-width':widthOf(columns[0])+'px'}}>
          <colgroup>{columns.map(column=><col key={column[0]} style={{width:widthOf(column)}}/>)}</colgroup>
          <thead><tr>{columns.map(column=>{
            const [label, defaultWidth, css]=column;
            return <th key={label} scope="col" aria-label={t(label)} className={css}>
              <span>{t(label)}</span>
              <LibraryResizeHandle label={t('Largeur de la colonne')+' '+t(label)} value={widthOf(column)} min={56} max={640}
                onChange={width=>setColumnWidths(previous=>({...previous,[label]:width}))}
                onReset={()=>setColumnWidths(previous=>({...previous,[label]:defaultWidth}))}/>
            </th>;
          })}</tr></thead>
          <tbody>{Array.from({length:shown.length+Number(showBoundary)},(_,index)=>{
            if(showBoundary&&index===boundaryIndex)return <tr key="trace-start" className="live-trace-start"><td colSpan={columns.length}>{t('Début de la trace')}</td></tr>;
            const m=shown[index-Number(showBoundary&&index>boundaryIndex)];
            const key=messageRowKey(m);
            return <tr key={key} ref={node=>highlightLiveRow(node,m.receivedAt)} data-live-row={key} data-historical={m.corr==='HISTORIQUE'}
              aria-selected={sel===key} data-marked={marks.includes(key)} tabIndex={0}
              onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();selectMessage(key);}}}
              onClick={()=>selectMessage(key)}>
              {columns.map(([label,,css,render])=>{
                const content=render(m);
                return <td key={label} className={css}><span title={typeof content==='string'?content:undefined}>{content}</span></td>;
              })}
            </tr>;
          })}</tbody>
        </table>}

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
  const detail = selM ? <aside aria-label={t('Détail du message')} className={card+' overflow-hidden'}>
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2 text-[12px]">
      <b className="text-[13px]">{selM.name}</b>
      <InterfaceBadge name={selM.ifc} protocol={selM.proto}/>
      <span className="text-muted-foreground">{selM.from} → {selM.to}</span>
      {!selM.decoded&&<span className="text-muted-foreground">{t('Décodage indisponible')}</span>}
      <div className="ml-auto flex items-center">
        <ActionMenu label={t('Actions du message')}>
          <DropdownMenuItem onSelect={()=>setMode('ladder')}>{t('Flèches')}</DropdownMenuItem>
          <DropdownMenuItem onSelect={openEvidence}>{t('Décodage complet')}</DropdownMenuItem>
          <DropdownMenuItem onSelect={openEvidence}>{t('Preuves')}</DropdownMenuItem>
        </ActionMenu>
        <Button variant="ghost" size="icon" type="button" aria-label={t('Fermer le détail')} onClick={()=>setSel(null)}>×</Button>
      </div>
    </div>
    <div className="space-y-2 px-3 py-2">
      {selM.decoded ? <div className="live-payload-tree"><DecodeTree key={messageRowKey(selM)} tree={selM.decoded} defaultExpanded inspector translate={t} filterMatches copyDisplayed/></div> : <p className="text-[12px] text-muted-foreground">{t('Arbre de décodage indisponible')}</p>}
      <details className="live-payload-technical" key={messageRowKey(selM)}>
        <summary>{t('Détails techniques')}</summary>
        <dl><dt>UTC</dt><dd><PayloadValue value={selM.utc}/></dd>
        <dt>capture_id</dt><dd><PayloadValue value={selM.cap}/></dd>
        <dt>seq</dt><dd><PayloadValue value={selM.seq}/></dd></dl>
      </details>
    </div>
  </aside> : <p className="live-no-data">{t('Sélectionnez un message pour afficher son décodage.')}</p>;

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
          {res && <span className="flex items-center gap-1.5 text-[12px]">{!traceId && <Tag tone={statusTone(res.st)}>{t(res.st)}</Tag>}{(streamError||res.err) && <span className="text-danger">{streamError||res.err}</span>}</span>}
          <div className="live-toolbar-actions">
            <span role="status" aria-label={t('État du flux')} className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
              <span className={`w-[7px] h-[7px] rounded-full ${tracking&&!running?'bg-warning':liveState==='ACTIVE'||(tracking&&demo)?'bg-success':'bg-track'}`}/>
              {tracking&&ttl<=0?t('Expirée'):tracking&&!running?t('En pause'):streamError?t('Erreur de flux'):liveState==='ACTIVE'||(tracking&&demo)?'LIVE':t(traceId?liveState:'ARRÊTÉE')}
            </span>
            {tracking && demo && <span className="text-[12px] text-warning bg-warning-soft border border-warning-line rounded px-1.5 h-6 grid place-items-center">{t('Retard import')} {delay} s</span>}
            <Btn disabled={!tracking} onClick={()=>running?pause():resume()}>{running?<Pause/>:<Play/>}{running?t('Pause'):t('Reprendre')+(buf.length?` (+${buf.length})`:'')}</Btn>
            <Btn disabled={!tracking||(!msgs.length&&!traceId)} onClick={demo?()=>{const key=messageRowKey(msgs[msgs.length-1]);setMarks(m=>[...m,key]);}:addMarker}><Flag/>{t('Marqueur')}</Btn>

            <Btn onClick={()=>{persistOpenSessionContext(buildOpenSessionContext(selM||null, correlatedSessions));setPage('sessions');}}><ArrowRight/>Session Explorer →</Btn>
            <ActionMenu label={t('Actions Live Trace')}>
              {!demo&&traceId&&<DropdownMenuItem onSelect={()=>onOpenTraceCallflow?.(traceId)}><Activity/>{t('Call flow de la trace')}</DropdownMenuItem>}
              <DropdownMenuItem disabled={!shown.some(message=>message.corr!=='HISTORIQUE')} onSelect={exportCsv}>{t('Exporter CSV')}</DropdownMenuItem>
            </ActionMenu>
          </div>
        </div>
        {/* compact counters */}
        <div className="w-full px-3 min-h-7 py-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted-foreground border-t border-border-subtle">
          {[['Traces actives',traceCount??(demo&&tracking?1:'—')],['Expiration', tracking?`${Math.floor(ttl/60)}:${String(ttl%60).padStart(2,'0')}`:'—'],['Messages',msgs.length],['Tampon',buf.length],['Marqueurs',marks.length],['Techno',ue?.tech||msgs.length?tech:'—']].map(([n,v])=><span key={n}>{t(n)} <b className="text-brand font-medium tabular-nums">{v}</b></span>)}
          {tracking&&history.length>0&&<button type="button" className="live-seed-indicator" aria-pressed={showHistory} onClick={toggleHistory}>
            {t('Historique avant la trace')} ({history.length})
          </button>}
          {tracking&&seedBanner&&<Popover><PopoverTrigger asChild>
            <button type="button" className="live-seed-indicator" data-testid="live-seed-banner" title={t(seedBanner)}><Info size={13}/>{t('UE déjà attaché avant la trace')}</button>
          </PopoverTrigger><PopoverContent className="max-w-72 p-2 text-xs">{t(seedBanner)}</PopoverContent></Popover>}
          {demo && <span className="ml-auto text-warning">{t('Données de démo — API live POLARIS (WebSocket) non connectée')}</span>}
        </div>
      </div>

      <div ref={split} className="live-trace-split">
        <div className="live-left-panel">{sig}</div>
        {rightOpen&&full!=='sig'&&
          <div role="separator" aria-label={t('Largeur du détail')} aria-orientation="vertical" aria-valuenow={rightW} aria-valuemin={24} aria-valuemax={65} tabIndex={0}
            onPointerDown={drag} onDoubleClick={()=>setRightW(35)} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setRightW(detailWidth(rightW+(e.key==='ArrowLeft'?2:-2)));}}}
            className="live-trace-resize"><span/></div>}
          <aside className="live-trace-detail" hidden={!rightOpen||full==='sig'} style={{'--live-detail-width':`${detailWidth(rightW)}%`}} aria-label={t('Suivi UE')}>
            <div className="live-detail-tabs" role="tablist" aria-label={t('Suivi UE')}>
              {[["payload","Payload",Braces],["ue","UE Info",UserRound],["procedures","Procédures",List],["kpi","KPI Live",Activity],["nodes","3 nodes",List]].map(([id,label,Icon])=><Button variant="ghost" role="tab" id={'live-tab-'+id} aria-controls={'live-panel-'+id} aria-selected={rightTab===id} key={id} onClick={()=>setRightTab(id)}><Icon/>{t(label)}</Button>)}
              <Button variant="ghost" size="icon" title={t('Masquer le panneau UE')} aria-label={t('Masquer le panneau UE')} onClick={()=>setRightOpen(false)}><PanelRightClose/></Button>
            </div>
            <div className="live-tab-content" role="tabpanel" id="live-panel-payload" aria-labelledby="live-tab-payload" hidden={rightTab!=='payload'}>
              {detail}
            </div>
            <div className="live-tab-content" role="tabpanel" id="live-panel-ue" aria-labelledby="live-tab-ue" hidden={rightTab!=='ue'}>
              <UeInfo t={t} ue={ue} res={res} tracking={tracking} msgs={msgs} attachment={attachment} subscriberPseudonym={subscriberPseudonym}/>
              <details className="live-info-section" open><summary>{t('Journal des recherches')}</summary>
                {journal.length===0?<p className="live-no-data">{t('Aucune recherche dans cette session.')}</p>:journal.slice(0,6).map((j,i)=><div key={i} className="live-search-entry"><time>{j.ts}</time><span>{t(j.a)}</span><span>{t(j.r)}</span></div>)}
              </details>
            </div>
            <div className="live-tab-content" role="tabpanel" id="live-panel-procedures" aria-labelledby="live-tab-procedures" hidden={rightTab!=='procedures'}>
              {procedureKeys&&<Btn onClick={()=>setProcedureKeys(null)}>{t('Tous les messages')}</Btn>}
              <Procedures t={t} msgs={msgs} tracking={tracking} now={sseClock} onGo={p=>{const keys=p.messages.map(messageRowKey);setProcedureKeys(keys);setSel(keys[0]);setFq('');setHide([]);setFilters(noLiveFilters);atEnd.current=false;setFollowing(false);requestAnimationFrame(()=>{const box=sigBox.current;if(box)box.scrollTop=0;});}}/>
            </div>
            <div className="live-tab-content" role="tabpanel" id="live-panel-nodes" aria-labelledby="live-tab-nodes" hidden={rightTab!=='nodes'}>
              {rightTab==='nodes'&&<TraceNodesPanel t={t} traceId={traceId} demo={demo}/>}
            </div>
            <div className="live-tab-content" role="tabpanel" id="live-panel-kpi" aria-labelledby="live-tab-kpi" hidden={rightTab!=='kpi'}>
              <LiveKpiPanel english={english} data={thr} running={running} tracking={tracking} visible={rightTab==='kpi'&&rightOpen&&full!=='sig'} t={t}/>
            </div>
          </aside>
        {(!rightOpen||full==='sig')&&<div className="live-detail-rail"><Button variant="ghost" size="icon" aria-label={t('Afficher le panneau UE')} title={t('Afficher le panneau UE')} onClick={()=>{setRightOpen(true);setFull(null);}}><PanelRightOpen/></Button></div>}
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

function LiveInfoSection({title,children}) {
  return <details className="live-info-section" open><summary>{title}</summary>{children}</details>;
}

function UeInfo({ t, ue, res, tracking, msgs, attachment, subscriberPseudonym, onHide }) {
  const [copyStatus,setCopyStatus]=useState('');
  const last = msgs[msgs.length - 1]; const lastFail = [...msgs].reverse().find(m => m.res === 'Échec');
  const reg = msgs.find(m => /Registration Accept|Attach Accept/.test(m.name)); const pdu = [...msgs].reverse().find(m => /PDU Session Establishment (Accept|Reject)|Create Session Response/.test(m.name));
  const Row = ({ n, v, s, copy }) => <div className="live-info-row"><span>{n}</span>{v!=null ? <PayloadValue value={v} className="text-[11.5px]" title={String(v)}/> : <span className="text-subtle italic">{t('Non disponible')}</span>}{copy&&v&&v!=='non observé'?<button className="live-copy" type="button" aria-label={t('Copier')+' '+n} onClick={async()=>setCopyStatus(t(await copyDisplayedText(String(v))?'Copié':'Copie indisponible'))}><Copy size={13}/></button>:v&&s?<span className="text-brand" title={'preuve : seq '+s}>#{s}</span>:null}</div>;
  const [proof, setProof] = useState(false);
  // 2.6.3 — en mode réel, `ue` reste null jusqu'au premier event ue_info
  // (trace ARMÉE, aucun message encore) : `ue.tech` faisait planter toute la page.
  const tech = liveTechnology(ue?.tech, msgs);
  const I = ue?.info || {}; const clearIdentities={...(res?.identities??{}),...I}; const has = (k) => { const v = I[k]; if (!tracking || v==null) return [null, null]; if(!Array.isArray(v))return [typeof v==='string'||typeof v==='number'?v:null,null]; if(v[0]==null)return [null,null]; if (v[1] == null) return v; const need = v[1] < 1000 ? v[1] + 400 : v[1]; return msgs.some(m => m.seq >= need) ? [v[0], need] : [null, null]; };
  return <div className={card + ' overflow-hidden'}>
    <div className="live-info-update">{tracking && <span>{t('màj')} {last?.ts??'—'} UTC</span>}</div>
    {!tracking ? <div className="px-4 py-6 text-[12.5px] text-subtle">{t('Aucun UE suivi.')}</div> : <>
      <LiveInfoSection title={t('Identité')}>
        <Row n={t('Pseudonyme')} v={subscriberPseudonym??res?.ue} s={null} copy />
        {[['IMSI / SUPI','subscriber'],['TMSI / GUTI','temporary'],['S-TMSI','s_tmsi'],['M-TMSI','m_tmsi'],['IMEI(SV) / PEI','equipment'],['MSISDN / GPSI','directory']].map(([label,kind])=>{
          // 2.8.20 — l'abonné observé par la trace s'affiche par son
          // pseudonyme ; aucune valeur en clair n'est dérivée.
          const observed = liveObservedIdentity(clearIdentities,kind);
          const shown = kind==='subscriber' && observed==='non observé' && subscriberPseudonym ? `observé · ${subscriberPseudonym}` : observed;
          return <Row key={kind} n={label} v={shown} s={null} copy/>;
        })}
        <div className="flex items-center gap-2 py-1 text-[12px]"><span className="w-[120px] text-subtle">{t('Rattachement')}</span><Tag tone={attachment === 'EXACT' ? 'Success' : 'Warning'}>{attachment}</Tag><button onClick={() => setProof(!proof)} className="ml-auto text-[11px] text-brand">{proof ? t('masquer') : t('preuve')}</button></div>
        {proof && <div className="text-[11px] text-ink-2 bg-surface-2 rounded p-2 mb-1">{ue?.proof ?? t('Non disponible')}</div>}
      </LiveInfoSection>
      {copyStatus&&<p role="status" className="live-info-update">{copyStatus}</p>}
      <LiveInfoSection title={t('Réseau radio')}>{['Technologie', 'PLMN', 'Site', 'Cell Name', 'PCI', 'EARFCN', 'NR-ARFCN', tech === 'LTE' ? 'ECGI' : 'NR-CGI', 'TAC', tech === 'LTE' ? 'eNB ID' : 'gNB ID'].map(k => { const [v, s] = has(k); return <Row key={k} n={k} v={v} s={s} />; })}</LiveInfoSection>
      <LiveInfoSection title={t('Session')}>{(tech === 'LTE' ? ['MME', 'SGW', 'APN', 'Bearer ID', 'QCI'] : ['AMF', 'SMF', 'UPF', 'DNN', 'S-NSSAI', 'PDU Session ID', '5QI', 'QFI']).map(k => { const [v, s] = has(k); return <Row key={k} n={k} v={v} s={s} />; })}</LiveInfoSection>
      <LiveInfoSection title={t('État UE')}>
        <Row n={tech === 'LTE' ? 'Attach' : 'Registration'} v={reg ? 'REGISTERED' : null} s={reg?.seq} />
        <Row n="RM / CM" v={null} />
        <Row n={tech === 'LTE' ? 'Bearer' : 'PDU Session'} v={pdu ? (resultTone(pdu.res)==='Failure'?'REJECTED':resultTone(pdu.res)==='Success'?'ACTIVE':null) : null} s={pdu?.seq} />
        <Row n={t('Dernière procédure')} v={last?.proc} s={last?.seq} />
        <Row n={t('Dernier message')} v={last?.name} s={last?.seq} />
        <Row n={t('Dernier échec')} v={lastFail?.cause} s={lastFail?.seq} />
      </LiveInfoSection></>}
  </div>;
}

function procedureDuration(procedure,now) {
  const ms=value=>value?Date.parse(value.replace(' ','T')+'Z'):NaN;
  const start=ms(procedure.start.utc);
  const end=procedure.status==='En cours'&&procedure.start.corr!=='HISTORIQUE'?now:ms(procedure.last.utc);
  return Number.isFinite(start)&&Number.isFinite(end)&&end>=start?`${((end-start)/1000).toLocaleString('fr-FR',{maximumFractionDigits:2})} s`:'—';
}

function Procedures({ t, msgs, tracking, now, onGo }) {
  const list=useMemo(()=>observedProcedures(msgs).sort((a,b)=>Number(b.status==='En cours')-Number(a.status==='En cours')||(a.start.utc??'').localeCompare(b.start.utc??'')),[msgs]);
  const counters=[['En cours','En cours'],['Succès','Succès'],['Échecs','Échec'],['Incomplètes','Incomplète'],['Inconnues','Inconnu']];
  return <div className="live-procedures">
    <div className="live-procedure-counts">{counters.map(([label,state])=><span key={label}><strong>{list.filter(p=>p.status===state).length}</strong><small>{t(label)}</small></span>)}</div>
    {!tracking||!list.length?<p className="live-no-data">{t('Aucune procédure observée.')}</p>:list.map((p,index)=><Button variant="ghost" key={index} className="live-procedure-row" onClick={()=>onGo(p)}>
      <span className="live-procedure-title"><span>{p.name}</span><Tag tone={p.status==='Échec'?'Failure':p.status==='Succès'?'Success':p.status==='Inconnu'?'Neutral':'Warning'}>{t(p.status)}</Tag></span>
      <span className="live-procedure-meta">{p.start.utc??'—'} · {procedureDuration(p,now)} · {p.messages.length} {t('Messages')}</span>
      <span className="live-procedure-message">{p.last.name}</span>
      {p.cause&&p.status==='Échec'&&<span className="text-danger">{p.cause}{p.messages.find(message=>message.cause===p.cause)?.utc&&<> · {p.messages.find(message=>message.cause===p.cause).utc}</>}</span>}
      <span className="live-procedure-interfaces">{[...new Map(p.messages.filter(m=>m.ifc).map(m=>[interfaceProtocolLabel(m.ifc,m.proto),m])).entries()].map(([key,message])=><InterfaceBadge key={key} name={message.ifc} protocol={message.proto}/>)}</span>
    </Button>)}
  </div>;
}
