import { ChevronDown, ChevronRight, EllipsisVertical, Layers, LoaderCircle, PanelLeftClose, PanelLeftOpen, Play, Plus, Search, Server, Star, UserRound, UsersRound, X } from 'lucide-react';
import KpiModule from './kpi/KpiModule';
import { Modal as LibModal, Menu as LibMenu, btn as libBtn, btnP as libBtnP, inp as libInp, useStore as useLibStore } from './kpi/Dashboards';
import { ConditionBadge } from './ui/ConditionBadge';
import { conditionTone } from '@/lib/polaris-ui/conditionTone';
import LiveModule from './live/LiveModule';
import { useHealth, useAuthMe, useVersion, useMetrics, useLiveMetrics, useInterfaceRuntime, useStorageSafety, useSessions, useSessionBundle, useLiveTraceCallflow, useProbes, useProbeResources, useDatasets, useAvailableCauses, useTrafficDemo, useKpiCatalogue, useDemoLibrary, usePolarisMode, useSessionFilter, useSessionIdentities, useEvent, useProvenance, usePackets, usePacketDecoded, useCorrelationRules, useQueryCatalog, useQueryCatalogSearch, useSessionColumns, supportsQueryApi, apiPath, records, useCaptureAction, TRAFFIC_ENABLED, UI_VERSION, toLegacySession, toLegacyCallflow, callflowExportPath, toLegacyProbe, available, querySupport, filterSessionRows, versionComponents, decoderVersions, topBarLiveIndicator, identityValue, identityProofs, observedIdentity } from '@/lib/polaris-api';
import { decodedViewState } from '@/lib/polaris-ui/decoded';
import { cellFromTree, isDisplayLeaf, normalizeIeTree } from '@/lib/polaris-ui/ie-tree';
import { ladderLabel, ladderLabelSpace } from '@/lib/polaris-ui/ladder-label';
import { LAYOUT_DEFAULTS, LAYOUT_KEY, loadLayout } from '@/lib/polaris-ui/layout';
import { loadSavedQueries, saveSavedQueries, saveSavedMeta, savedListWithMeta, SAVED_META_KEY } from '@/lib/saved-queries';
import { realLibraryUser } from '@/lib/library-user';
import { DataStatus } from '@/lib/polaris-api/status';
import SessionAnalysis, { VerdictBadge } from './analyzer/SessionAnalysis';
import ProbeTypeBadge from './analyzer/ProbeTypeBadge';
import Administration from './admin/Administration';
import LiveCapture from './admin/LiveCapture';
import ProbeRegistration from './admin/ProbeRegistration';
import ProbeManagement from './admin/ProbeManagement';
import { loadHidden, saveHidden, toggleHidden, isVisible, sanitizeHidden } from './admin/modules';
import SubscriberJourney, { OtherSessions } from './analyzer/SubscriberJourney';
import GeoPanel from './analyzer/GeoPanel';
import SessionQueryEditor, { SESSION_QUERY_BASE_COLUMN_KEYS, SESSION_QUERY_INTERFACE_COLUMNS, defaultQueryColumns } from './query/SessionQueryEditor';
import { COLUMN_CATALOG, CATALOG_DEFAULT_KEYS, XDR_COLUMNS, catalogStatusLabel, interfaceEventsOf, orderXdrFirst } from '@/lib/polaris-ui/column-catalog';
import { PROTOCOL_COLUMN_MODES, protocolColumnHeader, protocolFieldDisplay } from '@/lib/polaris-ui/protocol-columns';
import FieldColumnExplorer from './query/FieldColumnExplorer';
import { shortPseudo, groupBySubscriber } from './analyzer/subscriber';
import { InterfaceBadge, AvailabilityStatus, TechnicalValue, BpfFilterDisplay } from './ui/InterfaceBadge';
import { interfaceInk } from '@/lib/polaris-ui/interfaceColors';
import { APP_THEMES, DEFAULT_THEME, POLARIS_TEAL, accentOf, normalizeTheme } from '@/lib/polaris-ui/appThemes';
import { interfaceProtocolLabel } from '@/lib/polaris-ui/interfaceProtocol';
import { PayloadValue } from './ui/PayloadValue';
import { visibleMessages, withoutNestedNas, withNestedNasLabels, filterOptions, emptyFilter, filterActive, pageItems, pageSlice, timeOf, toMs, fmtUtc, fmtDuration, sessionNumberLabel } from './analyzer/analysis';
import React, { useState, useMemo, useEffect, useRef } from 'react';

/* Données fictives — PLMN de test 001/01. Tri canonique (capture_id, seq). */
const nodeIdx = (nodes, n) => nodes.indexOf(n==='AUSF'||n==='UDM' ? 'AUSF/UDM' : n);
const fmtV = (v,u) => u==='%'?v.toFixed(1)+' %':u==='ms'?Math.round(v)+' ms':u==='s'?v.toFixed(1)+' s':String(Math.round(v));
const FIELDS = [
  ['Résultat',['Succès','Échec']],['RAT',['5G SA','LTE']],
  ['Procédure',['Registration','PDU Session','Service Request','Attach','Tracking Area Update','Detach','Deregistration','E-RAB Release']],
  ['Cause',['5GSM #27','5GMM #7','S6a 5001','S1AP radio #20']],
  ['Interface',['N2','SBI','N4','N3','S1-MME','S6a','S11','S1-U']],['Cellule',['gNB-1','eNB-1']],['UE',['UE-7f3a','UE-9b14','UE-2c90','UE-51de']],
];
const test = (s,[k,v]) => ({
  'Résultat':()=>s.res===v,'RAT':()=>s.rat===v,'Procédure':()=>String(s.proc ?? '').includes(v),'Cause':()=>String(s.cause ?? '').includes(v),
  'Interface':()=>s.d.msgs.some(m=>m[0]===v),'Message':()=>s.d.msgs.some(m=>String(m[1]).startsWith(v)||m[3]===v),'Paramètre':()=>s.d.msgs.some(m=>String(m[1]).startsWith(v)||m[3]===v),'Cellule':()=>String(s.cell ?? '').includes(v),'UE':()=>s.ue===v,
}[k] || (()=>true))();

/* ------------------------------------------------------------------ */
const EN = {"Débit, santé TCP, applications, congestion": "Throughput, TCP health, applications, congestion", "Aucune charge utile, aucune URL complète stockée.": "No payload, no full URL stored.", "Volume": "Volume", "Débit DL": "DL throughput", "Flux actifs": "Active flows", "Établissement TCP": "TCP setup", "RTT médian": "Median RTT", "Flux congestionnés": "Congested flows", "Vue d'ensemble": "Overview", "Catégorie": "Category", "Application": "Application", "Cellule": "Cell", "Vidéo": "Video", "Transfert": "Transfer", "Messagerie": "Messaging", "Voix": "Voice", "Jeu": "Gaming", "Non identifié": "Unidentified", "Réseau réel : agrégé uniquement, sans historique par abonné.": "Live network: aggregated only, no per-subscriber history.", "Santé TCP": "TCP health", "Sans réponse": "No response", "Retransmissions": "Retransmissions", "ACK dupliqués": "Duplicate ACKs", "Fenêtre nulle": "Zero window", "RTT intra-capture et même interface uniquement.": "RTT intra-capture and same interface only.", "Congestion cellules × temps": "Cell congestion × time", "Radio": "Radio", "Cœur/Internet": "Core/Internet", "Limite QoS": "QoS limit", "Limite récepteur": "Receiver limit", "Limite application": "Application limit", "INDÉTERMINÉ": "UNDETERMINED", "Flux": "Flows", "Règle": "Rule", "Verdict": "Verdict", "Détail du flux": "Flow detail", "Règle appliquée": "Applied rule", "Ouvrir la session dans l'Analyzer →": "Open session in Analyzer →", "Taux d’établissement TCP": "TCP setup rate", "RTT TCP": "TCP RTT", "Retransmissions TCP": "TCP retransmissions", "Live delayed by": "Live delayed by", "flux pris après décodage — dumpcap jamais touchés": "stream taken after decoding — dumpcap never touched", "Cible": "Target", "Pause": "Pause", "Reprendre": "Resume", "Traces actives": "Active traces", "Expiration": "Expires in", "Messages reçus": "Messages received", "En tampon (pause)": "Buffered (paused)", "Signalisation live": "Live signalling", "en direct": "live", "en pause": "paused", "Ordre (capture_id, seq) — chaque message est retrouvable à l'identique dans l'Analyzer.": "Order (capture_id, seq) — every message is found identical in the Analyzer.", "Chaîne d'identité": "Identity chain", "masqué": "masked", "Débit live": "Live throughput", "Rapport d'usage PFCP": "PFCP usage report", "écart": "gap", "RTP live": "Live RTP", "Codec": "Codec", "Débit": "Bitrate", "Pertes": "Loss", "Gigue": "Jitter", "Déséquencement": "Reordering", "estimation G.107": "G.107 estimate", "En-têtes seulement — aucune charge audio lue ni stockée.": "Headers only — no audio payload read or stored.", "Journal des traces": "Trace log", "trace créée": "trace created", "recherche IMSI": "IMSI lookup", "consultation historique": "history viewed", "Données de démo": "Demo data", "Fraîcheur : 4 s": "Freshness: 4 s", "moyenne": "average", "échecs": "failures", "maintenant": "now", "il y a": "", "preuve": "evidence", "Analyse": "Analysis", "Template": "Template", "il y a 3 min": "3 min ago", "il y a 12 min": "12 min ago", "il y a 40 min": "40 min ago", "il y a 2 h": "2 h ago", "Données de démo — POLARIS non connecté.": "Demo data — POLARIS not connected.", "Accueil": "Home", "Administrateur": "Administrator", "Topologie et état des nœuds du réseau.": "Network node topology and status.", "Analyzer": "Analyzer", "Nœuds": "Nodes", "KPI": "KPI", "Live": "Live", "Trafic": "Traffic", "Templates": "Templates", "Paramètres": "Settings", "Compte": "Account", "Notifications": "Notifications", "Rechercher…": "Search…", "← Retour": "← Back", "Gérez votre compte et l'apparence de POLARIS": "Manage your account and the look of POLARIS", "Apparence": "Appearance", "Couleur et thème": "Color and theme", "Sécurité": "Security", "Mot de passe": "Password", "À propos": "About", "Version et build": "Version and build", "Langue": "Language", "Français ou English": "French or English", "Couleur de l'application": "App color", "Choisissez la couleur d'accent utilisée dans toute l'interface.": "Choose the accent color used across the interface.", "Bleu": "Blue", "Gris": "Grey", "Vert": "Green", "Rose": "Pink", "Violet": "Violet", "Ambre": "Amber", "Turquoise": "Turquoise", "Utilisez au moins 8 caractères, avec majuscules, chiffres et symboles.": "Use at least 8 characters, with uppercase letters, numbers and symbols.", "Mot de passe actuel": "Current password", "Nouveau mot de passe": "New password", "Confirmer le mot de passe": "Confirm password", "Mettre à jour le mot de passe": "Update password", "Versions des composants installés.": "Versions of installed components.", "Langue de l'interface": "Interface language", "Choisissez la langue utilisée dans POLARIS.": "Choose the language used in POLARIS.", "Mot de passe actuel requis et 8 caractères minimum.": "Current password required, 8 characters minimum.", "Les mots de passe ne correspondent pas.": "Passwords do not match.", "Mot de passe mis à jour.": "Password updated.", "Bienvenue sur POLARIS": "Welcome to POLARIS", "Analyse, diagnostic et supervision des sessions et du trafic réseau.": "Analysis, diagnostics and monitoring of network sessions and traffic.", "Nouvelle analyse": "New analysis", "Ouvrir un template": "Open a template", "Explorer un run": "Explore a run", "Trace live": "Live trace", "Bientôt": "Soon", "Modules": "Modules", "KPI & Anomalies": "KPI & Anomalies", "Plan usager": "User plane", "Requêtes, ladder et corrélation des sessions 4G/5G.": "Queries, ladder and correlation of 4G/5G sessions.", "Indicateurs par procédure et détection d'écarts.": "Per-procedure indicators and anomaly detection.", "Suivi en temps réel des sessions capturées.": "Real-time tracking of captured sessions.", "Débits et flux N3 / S1-U par session.": "N3 / S1-U throughput and flows per session.", "Requêtes enregistrées et modèles prêts à l'emploi.": "Saved queries and ready-to-use models.", "Ouvrir →": "Open →", "Activité récente": "Recent activity", "Voir tout": "View all", "Aucune activité pour l'instant": "No activity yet", "Vos analyses, requêtes KPI, templates et runs consultés apparaîtront ici.": "Your analyses, KPI queries, templates and viewed runs will appear here.", "Lancer une analyse →": "Start an analysis →", "État de la plateforme": "Platform status", "Voir la supervision": "View monitoring", "Capture": "Capture", "dumpcap actifs / attendus": "active / expected dumpcap", "Fraîcheur des données": "Data freshness", "dernier import": "last import", "Alertes": "Alerts", "points de vigilance": "watch points", "Service POLARIS non connecté : aucune donnée en direct.": "POLARIS service not connected: no live data.", "Données à jour · retard 4 s": "Data up to date · 4 s delay", "Fraîcheur : — (POLARIS non connecté)": "Freshness: — (POLARIS not connected)", "Rechercher un KPI…": "Search a KPI…", "Santé sonde": "Probe health", "Procédures 5G": "5G procedures", "Procédures 4G": "4G procedures", "Session N4": "N4 session", "Erreurs": "Errors", "Latence": "Latency", "Corrélation": "Correlation", "Dumpcap actifs": "Active dumpcap", "Segments ignorés": "Dropped segments", "Retard d’import": "Import lag", "Disque disponible": "Disk available", "Succès Registration": "Registration success", "Succès PDU Session": "PDU Session success", "Succès Service Request": "Service Request success", "Succès Attach": "Attach success", "Succès E-RAB Setup": "E-RAB Setup success", "Succès établissement N4": "N4 establishment success", "Erreurs S6a": "S6a errors", "Erreurs SBI par NF": "SBI errors per NF", "Latence par procédure": "Latency per procedure", "Taux de liens EXACT": "EXACT link rate", "Séries": "Series", "Heatmap causes × temps": "Causes × time heatmap", "Top-N": "Top-N", "Granularité": "Granularity", "Aucune donnée à afficher": "No data to display", "Chaque point cliquable ouvrira l'Analyzer pré-filtré (fenêtre + dimension).": "Each clickable point will open the Analyzer pre-filtered (window + dimension).", "Requête générée": "Generated query", "Fiche KPI": "KPI sheet", "Formule": "Formula", "Événements sources": "Source events", "Dimensions": "Dimensions", "Unité": "Unit", "Règle de dédup": "Dedup rule", "Invariant": "Invariant", "Explorer dans l'Analyzer →": "Explore in Analyzer →", "Anomalies": "Anomalies", "Règles et invariants": "Rules and invariants", "Nouveauté": "Novelty", "Invariant de comptage": "Counting invariant", "succès + échec = total, par procédure et par minute": "success + failure = total, per procedure per minute", "Cause obligatoire": "Mandatory cause", "toute procédure en échec porte une cause (NAS, Diameter, HTTP…)": "every failed procedure carries a cause (NAS, Diameter, HTTP…)", "Ordre canonique": "Canonical order", "seq strictement croissant dans une capture (capture_id, seq)": "seq strictly increasing within a capture (capture_id, seq)", "Cause jamais vue": "Never-seen cause", "une cause d’échec absente du référentiel historique": "a failure cause absent from the historical reference", "Séquence hors flux 3GPP": "Out-of-flow 3GPP sequence", "enchaînement de messages incompatible avec la procédure": "message sequence incompatible with the procedure", "jamais déclenchée": "never triggered", "Une anomalie se ferme avec une preuve, ou reste OUVERTE.": "An anomaly closes with evidence, or stays OPEN.", "Requêtes": "Queries", "Requête": "Query", "Session": "Session", "Comparaison": "Comparison", "Trace": "Trace", "Fermer l'onglet": "Close tab", "Nouvel onglet": "New tab", "Vue partagée": "Shared view", "Toutes les sessions": "All sessions", "Nouvelle requête": "New query", "Segments en attente": "Pending segments", "À importer": "To import", "Échecs ingestion": "Ingestion failures", "Import": "Import", "Segments ingérés": "Ingested segments", "Importés": "Imported", "Segments ouverts": "Open segments", "Capture en cours": "Capture in progress", "Segments sans événement": "Zero-event segments", "Décodage": "Decoding", "Stockage": "Storage", "État de capture": "Capture state", "Opérationnel": "Operational", "Vigilance": "Warning", "Échec": "Failure", "Inconnu": "Unknown", "Information": "Information", "POLARIS connecté": "POLARIS connected", "Connexion POLARIS…": "Connecting to POLARIS…"};
let LANG = 'fr';
EN["Afficher toutes les sessions"] = "Display all sessions";
Object.assign(EN,{"Contrôle de santé indisponible":"Health check unavailable","erreur réseau":"network error","la plateforme répond, les métriques sont à jour.":"the platform responds, metrics are up to date.","Indicateurs de la plateforme":"Platform indicators","À examiner : segments non importés.":"To review: segments not imported.","Détail":"Detail"});
const t = s => LANG==='en' ? (EN[s] ?? s) : s;
const I = ({d,c='w-4 h-4'}) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={c}><path d={d}/></svg>;
const ic = {
  search:'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.35-4.35', x:'M18 6 6 18M6 6l12 12', plus:'M12 5v14M5 12h14',
  cols:'M4 5h16v14H4zM10 5v14M16 5v14', dl:'M12 4v11m0 0-4-4m4 4 4-4M5 20h14', lock:'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  play:'M7 5l12 7-12 7z', star:'M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z', chev:'m6 9 6 6 6-6',
  lens:'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Zm9 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z', pin:'M9 4h6l-1 6 4 3H6l4-3zM12 13v7',
  split:'M4 5h16v14H4zM12 5v14',
};
const Tag = ({i,protocol}) => <InterfaceBadge name={i} protocol={protocol}/>;
/* Badge strip for a probe row: compact, capped, the overflow in a tooltip. */
const InterfaceStrip = ({names}) => {
  const list = [...new Set((Array.isArray(names) ? names : []).filter(Boolean))];
  if (!list.length) return <span className="text-[11px] text-faint">aucune interface remontée</span>;
  return <span className="mt-1 flex flex-wrap items-center gap-1">{list.slice(0,4).map(i=><InterfaceBadge key={i} name={i}/>)}{list.length>4 && <span className="text-[11px] text-subtle" title={list.slice(4).map(name=>interfaceProtocolLabel(name)).join(', ')}>+{list.length-4}</span>}</span>;
};
const Res = ({r}) => <span className="inline-flex items-center gap-1.5"><span className={`w-[7px] h-[7px] rounded-full ${r==='Succès'||r==='success'?'bg-success':r==='Échec'||r==='failed'?'bg-warning':'bg-track'}`}/>{r}</span>;
// 2.6.0 (ANR1 #10 E2E-5G) — map complète par statut, un seul
// mapping par clé. L'ancien switch dupliquait 'OUVERT' (vert +
// rouge) ce qui laissait la 2e définition écraser la 1re.
const STAT_CLASS = {
  'EXACT': 'text-success bg-success-soft border-success-line',
  'STRONG': 'text-success bg-success-soft border-success-line',
  'OUVERT': 'text-warning bg-warning-soft border-warning-line',
  'OPEN': 'text-warning bg-warning-soft border-warning-line',
  'POSSIBLE': 'text-warning bg-warning-soft border-warning-line',
  'UNKNOWN': 'text-muted-foreground bg-muted border-border',
  'MISSING': 'text-danger bg-danger-soft border-danger-line',
  'WEAK': 'text-danger bg-danger-soft border-danger-line',
};
const Stat = ({s}) => {
  const m = STAT_CLASS[s] || 'text-muted-foreground bg-muted border-border';
  return <span className={`inline-block text-[11px] font-semibold tracking-wide border rounded-[3px] px-1.5 py-[2px] ${m}`}>{s}</span>;
};
const Lbl = ({children}) => <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.06em] mb-1.5">{children}</div>;

function TopBarLive({metrics,demo,onOpen}) {
  const [pendingHistory,setPendingHistory] = useState([]);
  const lastSample = useRef(0);
  useEffect(()=>{
    if (demo) { lastSample.current=0; setPendingHistory([]); return; }
    const pending=metrics.data?.data?.pending_segments, sampledAt=metrics.dataUpdatedAt;
    if (!sampledAt || sampledAt===lastSample.current || typeof pending!=='number') return;
    lastSample.current=sampledAt;
    setPendingHistory(history=>[...history,pending].slice(-4));
  },[demo,metrics.dataUpdatedAt,metrics.data?.data?.pending_segments]);
  const data=metrics.data?.data;
  const indicator=topBarLiveIndicator({demo,apiReachable:!(metrics.isError||metrics.isRefetchError)&&!!data,captureState:data?.capture_state,pendingHistory});
  const sampledAt=metrics.dataUpdatedAt ? new Date(metrics.dataUpdatedAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}) : '—';
  const title=`capture_state: ${available(data?.capture_state)}\nsegments ingérés: ${available(data?.segments_ingested)}\npending: ${available(data?.pending_segments)}\ndernier relevé: ${sampledAt}`;
  return <button type="button" onClick={onOpen} title={title} aria-label={`État capture : ${indicator.label}`} className="h-9 px-2.5 flex items-center gap-2 rounded-md hover:bg-muted font-semibold text-[12.5px] tracking-wide" style={{color:indicator.color}}><span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${indicator.pulse?'polaris-live-pulse':''}`} style={{backgroundColor:indicator.color}}/><span>{indicator.label}</span></button>;
}

function TopBarVersion({version}) {
  const data=version.data?.data;
  const title=`backend_api: ${available(data?.backend_api)}\nsession_engine: ${available(data?.session_engine)}\ncorrelation_engine: ${available(data?.correlation_engine)}\nevent_schema: ${available(data?.event_schema)}\ndecoders: ${decoderVersions(data?.decoders)}`;
  return <div title={title} className="flex flex-col justify-center leading-none whitespace-nowrap"><span className="text-[17px] font-semibold tracking-tight text-foreground leading-[20px]">POLARIS</span><span className="text-[10.5px] text-muted-foreground font-mono leading-[14px] mt-0.5">{UI_VERSION}</span></div>;
}

// Comptes fictifs de démonstration : l'application n'a pas encore de comptes côté serveur.
const DEMO_USERS = [
  {id:'u1',name:'Analyste démo',role:'Analyste réseau',initials:'AD'},
  {id:'u2',name:'Équipe cœur 5G',role:'Ingénierie cœur',initials:'C5'},
  {id:'u3',name:'Équipe EPC',role:'Ingénierie 4G',initials:'EP'},
];
const DEMO_OWNERS = {'Sessions passant par N4':'u2','Erreurs S6a':'u3'};
const userName = id => DEMO_USERS.find(u=>u.id===id)?.name || 'Utilisateur';
function AccountMenu({user,onSwitch,onMine,onSettings,accent}) {
  const [open,setOpen] = useState(false); const box = useRef(null);
  useEffect(()=>{ if(!open) return; const close=e=>{ if(box.current && !box.current.contains(e.target)) setOpen(false); }; const esc=e=>{ if(e.key==='Escape') setOpen(false); }; document.addEventListener('mousedown',close); document.addEventListener('keydown',esc); return ()=>{ document.removeEventListener('mousedown',close); document.removeEventListener('keydown',esc); }; },[open]);
  const item='w-full h-9 px-3 flex items-center gap-2.5 text-left text-[13px] text-foreground hover:bg-surface-2 outline-none focus-visible:bg-surface-2';
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={()=>setOpen(o=>!o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Compte : ${user.name}`} className="h-9 pl-1 pr-2 flex items-center gap-2 rounded-md hover:bg-muted outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]">
        <span style={{background:accent}} className="w-7 h-7 rounded-full grid place-items-center text-white text-[11px] font-semibold tracking-wide">{user.initials}</span>
        <span className="hidden lg:flex flex-col items-start leading-none"><span className="text-[12.5px] font-semibold text-foreground">{user.name}</span><span className="text-[10.5px] text-muted-foreground mt-0.5">{user.role}</span></span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-muted-foreground"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      {open && <div role="menu" className="absolute right-0 top-11 z-50 w-[260px] rounded-xl border border-border bg-card shadow-lg overflow-hidden">
        <div className="px-3 py-3 flex items-center gap-2.5 border-b border-border-subtle"><span style={{background:accent}} className="w-9 h-9 rounded-full grid place-items-center text-white text-[12px] font-semibold">{user.initials}</span><span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold text-foreground">{user.name}</span><span className="block truncate text-[12px] text-muted-foreground">{user.role}</span></span></div>
        <button role="menuitem" type="button" className={item} onClick={()=>{ setOpen(false); onMine?.(); }}>Mes requêtes</button>
        <button role="menuitem" type="button" className={item} onClick={()=>{ setOpen(false); onSettings?.(); }}>Paramètres</button>
        {/* 2.9.3 (cœur #13 7394347496 §3) — changement de compte en Démo seulement : sans onSwitch (mode réel), aucun compte fictif. */}
        {onSwitch && <><div className="px-3 pt-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground border-t border-border-subtle">Changer de compte (démo)</div>
        {DEMO_USERS.map(u=><button key={u.id} role="menuitemradio" aria-checked={u.id===user.id} type="button" className={item} onClick={()=>{ setOpen(false); onSwitch?.(u); }}><span className="w-6 h-6 rounded-full bg-surface-2 border border-border grid place-items-center text-[10px] font-semibold text-ink-2">{u.initials}</span><span className="flex-1 truncate">{u.name}</span>{u.id===user.id && <span className="text-[11px] text-brand font-semibold">actif</span>}</button>)}</>}
        <div className="h-9 px-3 flex items-center text-[13px] text-muted-foreground border-t border-border-subtle" title="Inactif dans la démonstration">Se déconnecter</div>
      </div>}
    </div>
  );
}

function TopBar({page,setPage,onAnalyzer,accent,onSettings,metrics,version,demo,hidden=[],user,onSwitchUser,onMine}) {
  return (
    <header className="h-14 shrink-0 bg-card border-b border-border flex items-center px-4 lg:px-5 gap-4 lg:gap-8 min-w-0">
      <div className="flex items-center gap-2.5 shrink-0">
        <div style={{background:POLARIS_TEAL}} className="w-8 h-8 rounded-[7px] grid place-items-center"><svg viewBox="0 0 24 24" className="w-[18px] h-[18px]"><path d="M12 2 13.6 10.4 22 12 13.6 13.6 12 22 10.4 13.6 2 12 10.4 10.4Z" fill="#fff"/></svg></div>
        <TopBarVersion version={version}/>
      </div>
      <nav aria-label="Navigation principale" className="flex h-full min-w-0 overflow-x-auto scroll-thin gap-1 lg:gap-2">
        {[['home','Accueil'],['sessions','Analyzer'],['kpi','KPI'],['live','Live'],...(TRAFFIC_ENABLED && demo ? [['trafic','Traffic']] : [])].filter(([k])=>isVisible(hidden,k)).map(([k,n]) => {
          const on = page===k, ok = ['home','sessions','nodes','kpi','live','trafic'].includes(k);
          return <button key={k} type="button" onClick={()=>{ if(ok) { setPage(k); if(k==='sessions' && onAnalyzer) onAnalyzer(); } }} className={`relative shrink-0 px-3 h-full flex items-center text-[14px] outline-none focus-visible:bg-muted rounded-sm transition-colors ${ok?'cursor-pointer':'cursor-default'} ${on?'text-foreground font-semibold':'text-muted-foreground font-medium hover:text-foreground'}`} aria-current={on?'page':undefined}>{t(n)}{on && <span style={{background:accent}} className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-sm"/>}</button>;
        })}
      </nav>
      <div className="ml-auto shrink-0 flex items-center gap-2 lg:gap-4 text-[13px]">
        <DataStatus t={t} inline/>
        <TopBarLive metrics={metrics} demo={demo} onOpen={()=>setPage('live')}/>
        <button type="button" title={t("Notifications")} className="w-9 h-9 rounded-md grid place-items-center text-muted-foreground hover:bg-muted hover:text-foreground"><I d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" c="w-[18px] h-[18px]"/></button>
        <button type="button" onClick={onSettings} title={t("Paramètres")} className="w-9 h-9 rounded-md grid place-items-center text-muted-foreground hover:bg-muted hover:text-foreground"><I d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21h-4v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3v-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V3h4v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.1v4h-.1a1.7 1.7 0 0 0-1.5 1Z" c="w-[18px] h-[18px]"/></button>
        {user && <><span className="w-px h-6 bg-border"/><AccountMenu user={user} onSwitch={onSwitchUser} onMine={onMine} onSettings={onSettings} accent={accent}/></>}
      </div>
    </header>
  );
}

function Tabs({tabs,active,home,onPick,onClose,onHome,onNew}) {
  return (
    <div className="h-10 shrink-0 bg-card border-b border-border flex items-end px-3 gap-px overflow-x-auto scroll-thin">
      <button onClick={onHome} title={t("Requêtes")} className={`shrink-0 h-8 px-3 flex items-center gap-1.5 text-[12.5px] rounded-t-md border border-b-0 ${home?'bg-card border-border text-foreground font-medium shadow-[inset_0_2px_0_var(--app-accent)]':'border-transparent text-muted-foreground hover:text-foreground hover:bg-white/60'}`}><I d={ic.cols} c="w-3.5 h-3.5"/>{t("Requêtes")}</button>
      <span className="w-px h-4 bg-muted mb-2 mx-1 shrink-0"/>
      {tabs.map(tb => (
        <div key={tb.id} onClick={()=>onPick(tb.id)} className={`group shrink-0 h-8 pl-3 pr-1.5 flex items-center gap-2 text-[12.5px] rounded-t-md border border-b-0 cursor-pointer max-w-[300px] ${tb.id===active?'bg-card border-border text-foreground shadow-[inset_0_2px_0_var(--app-accent)]':'border-transparent text-muted-foreground hover:bg-white/60'}`}>
          {tb.live && <span className="w-[6px] h-[6px] rounded-full bg-success shrink-0"/>}
          <span className="text-[11px] text-subtle shrink-0">{t(tb.k)}</span>
          <span className={`${tb.id===active?'font-medium':''} truncate`}>{tb.n}</span>{tb.dirty && <span title="Modifications non enregistrées" className="w-[7px] h-[7px] rounded-full bg-warning shrink-0"/>}{tb.mode==='edit' && <span className="text-[11px] text-subtle shrink-0">édition</span>}
          <button onClick={e=>{e.stopPropagation(); onClose(tb.id);}} title={t("Fermer l'onglet")} aria-label={t("Fermer l'onglet")} className="w-5 h-5 shrink-0 grid place-items-center rounded text-subtle hover:text-danger hover:bg-muted"><I d={ic.x} c="w-3 h-3"/></button>
        </div>
      ))}
      <button onClick={onNew} title={t("Nouvel onglet")} aria-label={t("Nouvel onglet")} className="shrink-0 h-8 w-8 grid place-items-center text-muted-foreground hover:text-foreground"><I d={ic.plus}/></button>
      <button className="ml-auto mb-1 shrink-0 h-7 px-2 flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"><I d={ic.split} c="w-3.5 h-3.5"/>{t("Vue partagée")}</button>
    </div>
  );
}

function QueryPanel({conds,setConds}) {
  const [tpl,setTpl] = useState('Parcourir');
  const [adding,setAdding] = useState(false);
  const [f,setF] = useState(FIELDS[0][0]);
  const [v,setV] = useState(FIELDS[0][1][0]);
  const vals = (FIELDS.find(x=>x[0]===f)||FIELDS[0])[1];
  return (
    <aside className="w-[264px] shrink-0 bg-card border-r border-border flex flex-col">
      <div className="p-4 space-y-5 overflow-auto scroll-thin flex-1">
        <div><Lbl>Gabarit</Lbl>
          <div className="grid grid-cols-4 rounded-md border border-border p-[2px] bg-surface-2">
            {['Trace','Parcourir','Inspecter','Capture'].map(t => <button key={t} onClick={()=>setTpl(t)} className={`h-6 rounded-[4px] text-[11.5px] ${tpl===t?'bg-card text-foreground shadow-sm font-medium':'text-muted-foreground'}`}>{t}</button>)}
          </div>
        </div>
        <div><Lbl>Portée</Lbl>
          <div className="h-8 rounded-md border border-border px-2.5 flex items-center text-[13px]">Run 5G #482<span className="ml-auto text-subtle font-mono text-[11.5px]">c41 → c43</span><I d={ic.chev} c="w-3.5 h-3.5 ml-1.5 text-subtle"/></div>
        </div>
        <div><Lbl>Conditions</Lbl>
          <div className="space-y-1.5">
            {conds.map((c,i) => (
              <div key={i} className="flex"><ConditionBadge field={c[0]} value={c[1]} size="md" className="flex-1 pr-0"><button onClick={()=>setConds(conds.filter((_,j)=>j!==i))} aria-label="Retirer" className="ml-auto w-7 h-full grid place-items-center opacity-70 hover:opacity-100 hover:text-danger"><I d={ic.x} c="w-3.5 h-3.5"/></button></ConditionBadge></div>
            ))}
            {adding ? (
              <div className="rounded-md border border-foreground p-2 space-y-1.5 bg-surface-2">
                <select value={f} onChange={e=>{setF(e.target.value); setV(FIELDS.find(x=>x[0]===e.target.value)[1][0]);}} className="w-full h-7 rounded border border-border text-[12.5px] px-1.5 bg-card">{FIELDS.map(x=><option key={x[0]}>{x[0]}</option>)}</select>
                <select value={v} onChange={e=>setV(e.target.value)} className="w-full h-7 rounded border border-border text-[12.5px] px-1.5 bg-card">{vals.map(x=><option key={x} value={x}>{f==='Interface'?interfaceProtocolLabel(x):x}</option>)}</select>
                <div className="flex gap-1.5"><button onClick={()=>{setConds([...conds,[f,v]]); setAdding(false);}} className="flex-1 h-7 rounded bg-[var(--app-accent)] text-white text-[12px] font-medium">Ajouter</button><button onClick={()=>setAdding(false)} className="h-7 px-2 rounded border border-border text-[12px] bg-card">Annuler</button></div>
              </div>
            ) : <button onClick={()=>setAdding(true)} className="w-full h-8 rounded-md border border-dashed border-border-strong text-[12.5px] text-muted-foreground hover:border-foreground hover:text-foreground flex items-center justify-center gap-1.5"><I d={ic.plus} c="w-3.5 h-3.5"/>Ajouter une condition</button>}
          </div>
        </div>
        <div><Lbl>Regrouper par</Lbl>
          <div className="h-8 rounded-md border border-border px-2.5 flex items-center text-[13px] text-subtle">Aucun<I d={ic.chev} c="w-3.5 h-3.5 ml-auto"/></div>
        </div>
        <button className="w-full h-8 rounded-md bg-[var(--app-accent)] hover:opacity-90 text-white text-[13px] font-medium flex items-center justify-center gap-2"><I d={ic.play} c="w-3.5 h-3.5"/>Exécuter</button>
        <div className="border-t border-border-subtle pt-4"><Lbl>Requêtes enregistrées</Lbl>
          {['Échecs · run 482','PDU Session 5G · toutes causes','Attach LTE · certification','Liens à prouver SBI'].map((q,k) => (
            <div key={q} className="flex items-center gap-2 h-7 px-1 rounded text-[12.5px] text-ink-2 hover:bg-surface-2"><I d={ic.star} c={`w-3.5 h-3.5 ${k<2?'text-warning':'text-faint'}`}/>{q}</div>
          ))}
        </div>
      </div>
    </aside>
  );
}

const durOf = r => { if (r.multiCapture) return null; if (r.durMs!==undefined) return r.durMs; const a=toMs(r.start_timestamp), b=toMs(r.end_timestamp); return a!=null&&b!=null ? b-a : null; };
const GRID_GROUPS = [
  {k:'session',l:'Tous protocoles'},
  {k:'nas',l:'NAS — 5GS / EPS'},
  {k:'ran',l:'NGAP / S1AP'},
  {k:'correlation',l:'Corrélation multi-protocole'},
];
const firstObserved = (row,keys) => { for (const key of keys) { const value=row[key]; if(value!==undefined&&value!==null&&value!=='') return value; } return '—'; };
const joinedObserved = (row,left,right,unit='') => { const a=firstObserved(row,left), b=firstObserved(row,right); return a==='—'&&b==='—'?'—':`${a==='—'?'—':a}${unit} / ${b==='—'?'—':b}${unit}`; };
/** 2.9.6 (audit CLAUDE1 7405228341) — une recherche de paramètres refusée n'est jamais une liste vide muette. */
const protocolSearchErrorText = error => error?.code==='HEAVY_WORK_IN_PROGRESS' ? `Publication en cours : nouvel essai dans ${error?.retryAfterSeconds??60} s.` : `Recherche impossible : ${error?.code||'erreur'}.`;
function sessionOutcome(row) {
  const reported = String(row.result ?? row.res ?? '').trim().toUpperCase();
  switch (reported) {
    case 'SUCCÈS':
    case 'SUCCESS': return 'SUCCESS';
    case 'ÉCHEC':
    case 'FAILURE':
    case 'FAILED': return 'FAILED';
    case 'PARTIEL':
    case 'INCOMPLET':
    case 'PARTIAL':
    case 'INCOMPLETE': return 'PARTIAL';
    default: return '—';
  }
}

const compactProcedure = value => String(value ?? '')
  .replace(/\b(?:background|lifecycle)\b/gi,'')
  .replace(/\(\s*\)/g,'')
  .replace(/^[\s·:/–—-]+|[\s·:/–—-]+$/g,'')
  .replace(/\s{2,}/g,' ');

function CopyValue({ value, label }) {
  const [status,setStatus] = useState('');
  return <button type="button" aria-label={label} title={status||label} className="shrink-0 rounded px-0.5 text-subtle hover:text-brand focus-visible:text-brand"
    onClick={async event=>{
      event.stopPropagation();
      try {
        await navigator.clipboard.writeText(value);
        setStatus('Copié');
      } catch {
        setStatus('Copie indisponible');
      }
    }}>
    <I d="M8 8h12v12H8zM16 8V4H4v12h4" c="w-3 h-3"/>
    <span role="status" className="sr-only">{status}</span>
  </button>;
}

const PINNED_SESSION_COLUMNS = ['start','sub'];
const isGridPseudonym = value => /^psn-[0-9a-f]{32}$/i.test(String(value ?? ''));
const gridIdentity = (identities,kind) => {
  const value = observedIdentity(identities,kind);
  return value==='non observé'||isGridPseudonym(value)?value:'masqué';
};
const sessionColumnWidth = (column, width) => Number.isFinite(width)
  ? Math.max(48,Math.min(PINNED_SESSION_COLUMNS.includes(column.k)?280:800,Math.round(width)))
  : column.w;

const GRID_COLS = [
  // 2.9.1 (W4) — Numéro et Session ID fusionnés : une seule colonne d'identifiant,
  // l'identifiant complet en info-bulle.
  {k:'num',l:'Session',g:'session',w:132,v:r=>sessionNumberLabel(r),t:r=>r.session_id??sessionNumberLabel(r),mono:true,required:true},
  {k:'start',l:'Début UTC',g:'session',w:118,required:true,v:r=>fmtUtc(toMs(r.start_timestamp)),mono:true},
  // 2.8.13 (lot 28, défaut 5) — « — » quand aucun résultat de procédure n'est connu ; jamais `state`.
  {k:'res',l:'Résultat',g:'session',w:96,v:sessionOutcome},
  {k:'dur',l:'Durée',g:'session',w:112,v:r=>{if(r.multiCapture) return 'multi-sonde'; const d=durOf(r);return d==null?(r.dur??'—'):fmtDuration(d);},sort:r=>durOf(r)??-1},
  {k:'ue',l:'UE',g:'session',w:96,v:r=>r.ue,mono:true},
  {k:'sub',l:'Abonné',g:'session',w:140,required:true,v:r=>identityValue(r.identities,'subscriber') ?? r.subscriber_imsi ?? (r.subscriber_pseudonym?shortPseudo(r.subscriber_pseudonym):'—'),mono:true},
  {k:'rat',l:'RAT',g:'session',w:64,v:r=>r.rat},
  {k:'proc',l:'Procédure',g:'session',w:130,v:r=>r.proc},
  {k:'imsi',l:'IMSI / SUPI',g:'nas',w:164,v:r=>observedIdentity(r.identities,'subscriber'),identity:true,kind:'subscriber',mono:true},
  {k:'tmsi',l:'TMSI / GUTI',g:'nas',w:164,v:r=>gridIdentity(r.identities,'temporary'),identity:true,kind:'temporary',mono:true},
  {k:'s_tmsi',l:'S-TMSI',g:'nas',w:156,v:r=>gridIdentity(r.identities,'s_tmsi'),identity:true,kind:'s_tmsi',mono:true},
  {k:'m_tmsi',l:'M-TMSI',g:'nas',w:148,v:r=>gridIdentity(r.identities,'m_tmsi'),identity:true,kind:'m_tmsi',mono:true},
  {k:'imei',l:'IMEI(SV) / PEI',g:'nas',w:164,v:r=>gridIdentity(r.identities,'equipment'),identity:true,kind:'equipment',mono:true},
  {k:'msisdn',l:'MSISDN / GPSI',g:'nas',w:164,v:r=>gridIdentity(r.identities,'directory'),identity:true,kind:'directory',mono:true},
  {k:'cause',l:'Cause',g:'nas',w:120,v:r=>r.cause||'—'},
  {k:'pdu',l:'PDU Session',g:'nas',w:88,v:r=>r.pdu_session_id??'—',mono:true},
  {k:'cell',l:'Cellule',g:'ran',w:84,v:r=>r.cell??'—'},
  {k:'core',l:'AMF/MME',g:'ran',w:90,v:r=>r.core_node??r.serving_node??'—'},
  {k:'ran',l:'gNB/eNB',g:'ran',w:90,v:r=>r.serving_ran_node??r.ran_node??r.gnb??r.enb??r.serving_node??'—'},
  {k:'ifc',l:'Interfaces',g:'correlation',w:132,v:r=>[...new Set(r.interfaces??[])].map(name=>interfaceProtocolLabel(name)).join(', ')},
  // 2.9.6 (audit CLAUDE1 7405254930) — champs servis par ligne : `message_count`, `dataset_id`.
  // 2.9.6 (cœur #13 7405300148) — colonnes xDR pas encore servies : visibles, « à venir », jamais remplies.
  {k:'xdr_type',l:'Type de session',g:'session',w:96,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_traffic',l:'Type de trafic',g:'session',w:96,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_app',l:'Application / domaine',g:'session',w:120,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_step',l:'Étape en échec',g:'session',w:96,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_terminal',l:'Terminal',g:'session',w:88,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_dnn',l:'DNN / APN',g:'session',w:88,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_5qi',l:'5QI / QCI',g:'session',w:72,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_volume',l:'Volume DL / UL',g:'session',w:104,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_rate',l:'Débit moyen DL / UL',g:'session',w:112,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_setup',l:"Temps d'établissement",g:'session',w:112,queryOnly:true,pending:true,v:()=>'—'},
  {k:'xdr_voice',l:'Voix (appelé, code SIP, durée)',g:'session',w:132,queryOnly:true,pending:true,v:()=>'—'},
  // 2.9.8 (cœur #13 7406138035) — interfaces de la session et nombre d'events (`interface_events`, Analyzer 2.38.1).
  {k:'ifaces',l:'Interfaces impliquées',g:'correlation',w:150,v:r=>interfaceEventsOf(r).map(item=>interfaceProtocolLabel(item.name)).join(', ')||'—'},
  {k:'msgs',l:'Nb messages',g:'correlation',w:84,v:r=>r.message_count??'—',sort:r=>Number(r.message_count)||-1,mono:true},
  {k:'dataset',l:'Jeu de données',g:'session',w:132,v:r=>r.dataset_id??'—',mono:true},
  {k:'ex',l:'Liens EXACT',g:'correlation',w:90,v:r=>r.ex,mono:true},
  {k:'comp',l:'Compl.',g:'correlation',w:68,v:r=>r.comp==='—'?'—':`${r.comp} %`,sort:r=>Number(r.comp)||-1},
  {k:'n1cause',l:'Cause 5GMM/5GSM',g:'nas',w:132,queryOnly:true,v:r=>firstObserved(r,['nas_cause','cause_5gmm','cause_5gsm','cause'])},
  {k:'ngapcause',l:'Cause NGAP',g:'ran',w:112,queryOnly:true,v:r=>firstObserved(r,['ngap_cause','cause_ngap'])},
  {k:'n3volume',l:'Volume UL/DL',g:'correlation',w:132,queryOnly:true,v:r=>joinedObserved(r,['uplink_bytes','volume_ul_bytes'],['downlink_bytes','volume_dl_bytes'])},
  {k:'n3rate',l:'Débit max',g:'correlation',w:110,queryOnly:true,v:r=>firstObserved(r,['max_bitrate_bps','peak_bitrate_bps'])},
  {k:'n3qos',l:'QFI / 5QI',g:'correlation',w:104,queryOnly:true,v:r=>joinedObserved(r,['qfi'],['five_qi','5qi'])},
  {k:'n4seid',l:'SEID',g:'correlation',w:128,queryOnly:true,v:r=>firstObserved(r,['seid','cp_seid','up_seid']),mono:true},
  {k:'n4cause',l:'Cause PFCP',g:'correlation',w:112,queryOnly:true,v:r=>firstObserved(r,['pfcp_cause'])},
  {k:'n4lat',l:'Latence',g:'correlation',w:96,queryOnly:true,v:r=>firstObserved(r,['pfcp_latency_ms','n4_latency_ms'])},
  {k:'sbiservices',l:'Services',g:'correlation',w:150,queryOnly:true,v:r=>firstObserved(r,['sbi_services','services'])},
  {k:'sbihttp',l:'Statut HTTP',g:'correlation',w:104,queryOnly:true,v:r=>firstObserved(r,['http_status','sbi_http_status'])},
  {k:'sbiidentities',l:'MSISDN / IMEI',g:'nas',w:174,queryOnly:true,v:r=>r.identities?`${gridIdentity(r.identities,'directory')} / ${gridIdentity(r.identities,'equipment')}`:'—',mono:true},
  {k:'s1cause',l:'Cause S1AP',g:'ran',w:112,queryOnly:true,v:r=>firstObserved(r,['s1ap_cause','cause_s1ap'])},
  {k:'mtmsi',l:'M-TMSI',g:'nas',w:148,queryOnly:true,v:r=>gridIdentity(r.identities,'m_tmsi'),identity:true,kind:'m_tmsi',mono:true},
  {k:'s11apn',l:'APN',g:'correlation',w:116,queryOnly:true,v:r=>firstObserved(r,['apn'])},
  {k:'s11qci',l:'QCI',g:'correlation',w:72,queryOnly:true,v:r=>firstObserved(r,['qci'])},
  {k:'s11cause',l:'Cause S11',g:'correlation',w:104,queryOnly:true,v:r=>firstObserved(r,['s11_cause','gtpv2_cause'])},
  {k:'s1uvolume',l:'Volume UL/DL',g:'correlation',w:132,queryOnly:true,v:r=>joinedObserved(r,['uplink_bytes','volume_ul_bytes'],['downlink_bytes','volume_dl_bytes'])},
  {k:'s1urate',l:'Débit max',g:'correlation',w:110,queryOnly:true,v:r=>firstObserved(r,['max_bitrate_bps','peak_bitrate_bps'])},
  {k:'s1uteid',l:'TEID',g:'correlation',w:116,queryOnly:true,v:r=>firstObserved(r,['teid','teids']),mono:true},
];
function Grid({rows,sel,setSel,conds,setConds,onEdit,height,identityMap={},queryDraft=null,onColumnsChange,onDraftChange}) {
  const { demo } = usePolarisMode(); const sessions = useSessions({ page:1, page_size:100, sort:'capture_id', order:'asc' },false);
  const version = useVersion();
  const queryApiEnabled = supportsQueryApi(version.data);
  const [addProtocolColumn,setAddProtocolColumn] = useState(false);
  // 2.9.11 (CLAUDE1 #13 7406772778 §2) — le catalogue complet n'est chargé qu'à l'ouverture de « Ajouter une colonne de protocole ».
  const protocolCatalog = useQueryCatalog(queryApiEnabled&&addProtocolColumn);
  const protocolColumns = useSessionColumns(queryApiEnabled);
  const [protocolSearch,setProtocolSearch] = useState('');
  const [protocolMode,setProtocolMode] = useState('last');
  // 2.9.6 (audit CLAUDE1 7405228341) — « Toutes les interfaces » : la recherche n'est plus limitée à celles des critères.
  const [protocolAllInterfaces,setProtocolAllInterfaces] = useState(false);
  const protocolSearchResults = useQueryCatalogSearch(protocolSearch,protocolAllInterfaces?[]:queryDraft?.interfaces||[],queryApiEnabled);
  const [protocolValues,setProtocolValues] = useState({});
  const [more,setMore] = useState(false);
  const [manageCols,setManageCols] = useState(false);
  const [txt,setTxt] = useState('');
  const [sort,setSort] = useState(null);
  const tableRef = useRef(null);
  const stopResize = useRef(null);
  const [dragWidth,setDragWidth] = useState(null);
  useEffect(()=>()=>stopResize.current?.(),[]);
  const widths = queryDraft?.columnWidths ?? {};
  const [hiddenCols,setHiddenCols] = useState(()=>{ try { const value=JSON.parse(localStorage.getItem('polaris-grid-hidden-cols'))||[]; return Array.isArray(value)?value.filter(k=>GRID_COLS.some(c=>c.k===k&&!c.required)):[]; } catch(e) { return []; } });
  useEffect(()=>{ try { localStorage.setItem('polaris-grid-hidden-cols',JSON.stringify(hiddenCols)); } catch(e) {} },[hiddenCols]);
  const queryMode=!!queryDraft&&!queryDraft.legacyColumns;
  const customColumns=useMemo(()=>queryMode&&Array.isArray(queryDraft.customColumns)?queryDraft.customColumns:[],[queryMode,queryDraft]);
  const customKey=JSON.stringify(customColumns);
  const fieldKey=field=>`${field.interface}|${field.protocol}|${field.message||''}|${field.param_path}|${field.mode}`;
  useEffect(()=>{
    const ids=rows.map(row=>row.session_id??row.id).filter(Boolean).map(String);
    if(!queryApiEnabled||!queryMode||!ids.length||!customColumns.length){setProtocolValues({});return;}
    protocolColumns.mutate({session_ids:ids,columns:[],fields:customColumns.map(column=>({interface:column.interface,protocol:column.protocol,message:column.message,param_path:column.param_path,mode:column.mode}))},{onSuccess:response=>{
      const next={};
      records(response.data).forEach(row=>{const id=String(row.session_id??'');next[id]={};records(row.fields).forEach(field=>{next[id][fieldKey(field)]=field;});});
      setProtocolValues(next);
    }});
  },[queryApiEnabled,queryMode,customKey,rows]);
  // 2.9.6 (cœur #13 7405300148) — la vue xDR d'abord, dans son ordre, puis les autres colonnes.
  const queryColumnKeys=useMemo(()=>queryMode?orderXdrFirst([...SESSION_QUERY_BASE_COLUMN_KEYS,...(Array.isArray(queryDraft.variableColumns)?queryDraft.variableColumns:defaultQueryColumns(queryDraft.interfaces||[]))]):null,[queryMode,queryDraft]);
  // 2.9.10 (cœur #13 7406299982 §3) — en-tête lisible, valeur étiquetée par l'Analyzer (2.38.2), valeur brute en info-bulle ; triable et filtrable.
  const customGridCols=useMemo(()=>customColumns.map(column=>({k:`protocol:${column.id}`,l:protocolColumnHeader(column),g:'protocol',w:200,protocolColumn:column,v:r=>{const field=protocolValues[String(r.session_id??r.id)]?.[fieldKey(column)];if(!field)return protocolColumns.isPending?'calcul…':'—';return protocolFieldDisplay(field).text;}})),[customKey,protocolValues,protocolColumns.isPending]);
  const addCustomColumn = item => { const id=`${item.interface}|${item.protocol}|${item.message}|${item.param_path}|${protocolMode}`; const next={id,label:protocolColumnHeader(item),interface:item.interface,protocol:item.protocol,message:item.message,param_path:item.param_path,mode:protocolMode}; onDraftChange?.({...queryDraft,customColumns:[...(queryDraft.customColumns||[]).filter(column=>column.id!==id),next]}); closeMore(); };
  const removeCustomColumn = id => onDraftChange?.({...queryDraft,customColumns:(queryDraft.customColumns||[]).filter(column=>column.id!==id)});
  const visibleCols = useMemo(()=>{
    const columns = queryMode
      ? [...queryColumnKeys.map(key=>GRID_COLS.find(c=>c.k===key)).filter(Boolean),...customGridCols]
      : GRID_COLS.filter(c=>!c.queryOnly&&!hiddenCols.includes(c.k));
    return [
      ...PINNED_SESSION_COLUMNS.map(key=>GRID_COLS.find(c=>c.k===key)),
      ...columns.filter(c=>!PINNED_SESSION_COLUMNS.includes(c.k)),
    ];
  },[hiddenCols,queryMode,queryColumnKeys,customGridCols]);
  const W = c => sessionColumnWidth(c,dragWidth?.key===c.k?dragWidth.width:widths[c.k]);
  const pinnedLeft = c => c.k==='start'?0:W(visibleCols[0]);
  const saveWidths = columnWidths => onDraftChange?.({...queryDraft,columnWidths});
  const closeMore = () => { setMore(false); setManageCols(false); setAddProtocolColumn(false); };
  const resetCols = () => {
    onDraftChange?.({...queryDraft,columnWidths:{},...(queryMode?{variableColumns:defaultQueryColumns(queryDraft.interfaces||[])}:{})});
    if(!queryMode) setHiddenCols([]);
    setSort(null);
    closeMore();
  };
  const toggleCol = c => { if((queryMode&&SESSION_QUERY_BASE_COLUMN_KEYS.includes(c.k))||c.required) return; if(queryMode){const current=queryDraft.variableColumns||defaultQueryColumns(queryDraft.interfaces||[]);onColumnsChange?.(current.includes(c.k)?current.filter(key=>key!==c.k):[...current,c.k]);}else setHiddenCols(value=>value.includes(c.k)?value.filter(k=>k!==c.k):[...value,c.k]); if(sort?.[0]===c.k) setSort(null); };
  const resize = (event,c) => {
    event.preventDefault();
    event.stopPropagation();
    stopResize.current?.();
    const startX = event.clientX;
    const startWidth = W(c);
    const cursor = document.body.style.cursor;
    const widthAt = x => sessionColumnWidth(c,startWidth+x-startX);
    const move = e => setDragWidth({key:c.k,width:widthAt(e.clientX)});
    const stop = () => {
      window.removeEventListener('mousemove',move);
      window.removeEventListener('mouseup',finish);
      window.removeEventListener('blur',cancel);
      document.body.style.cursor = cursor;
      stopResize.current = null;
    };
    const cancel = () => { stop(); setDragWidth(null); };
    const finish = e => {
      cancel();
      const width = widthAt(e.clientX);
      if(width!==startWidth) saveWidths({...widths,[c.k]:width});
    };
    stopResize.current = stop;
    document.body.style.cursor = 'col-resize';
    window.addEventListener('mousemove',move);
    window.addEventListener('mouseup',finish);
    window.addEventListener('blur',cancel);
  };
  const fitColumns = () => {
    const fitted = {...widths};
    const measured = visibleCols.map(()=>0);
    for(const row of tableRef.current.rows) {
      if(row.cells.length!==visibleCols.length) continue;
      for(const [index,cell] of Array.from(row.cells).entries()) {
        const content = cell.firstElementChild;
        if(!content) continue;
        const probe = content.cloneNode(true);
        Object.assign(probe.style,{position:'absolute',visibility:'hidden',width:'max-content',maxWidth:'none'});
        cell.appendChild(probe);
        measured[index] = Math.max(measured[index],probe.getBoundingClientRect().width);
        probe.remove();
      }
    }
    visibleCols.forEach((column,index)=>{
      fitted[column.k] = measured[index] ? sessionColumnWidth(column,Math.ceil(measured[index])+24) : column.w;
    });
    saveWidths(fitted);
    closeMore();
  };
  const q = txt.trim().toLowerCase();
  // 2.9.8 (cœur #13 7406138035) — filtre par interface sur la liste chargée : « passe par » ou « sans ».
  const [ifaceFilter,setIfaceFilter] = useState({name:'',mode:'via'});
  const ifaceNames = useMemo(()=>[...new Set(rows.flatMap(r=>interfaceEventsOf(r).map(item=>item.name)))].sort(),[rows]);
  const shown = useMemo(()=>{
    // 2.9.10 — les colonnes de protocole sont filtrables et triables comme les autres.
    const allCols=[...GRID_COLS,...customGridCols];
    let out = q ? rows.filter(r=>allCols.some(c=>!c.identity&&String(c.v(r)).toLowerCase().includes(q))) : rows;
    if (ifaceFilter.name) out = out.filter(r=>{ const has=interfaceEventsOf(r).some(item=>item.name===ifaceFilter.name); return ifaceFilter.mode==='without'?!has:has; });
    const sortCol = sort ? allCols.find(x=>x.k===sort[0]) : null;
    if (sortCol) { const c=sortCol; const f=c.sort||c.v; out=[...out].sort((a,b)=>{const x=f(a),y=f(b); return (typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),undefined,{numeric:true}))*sort[1];}); }
    return out;
  },[rows,q,sort,ifaceFilter,customGridCols]);
  const [grouped,setGrouped] = useState(false); const [openGroups,setOpenGroups] = useState([]);
  const [size,setSize] = useState(25); const [page,setPage] = useState(1);
  const condKey = JSON.stringify(conds);
  useEffect(()=>{ setPage(1); },[q,condKey,size]);
  const pages = Math.max(1,Math.ceil(shown.length/size)); const cur = Math.min(page,pages);
  const rawPageRows = pageSlice(shown,cur,size);
  // 2.4.0 (ANR1 #10) — identityMap porte la version détaillée
  // (avec objets `_proof`) chargée via /sessions/:id/identities
  // pour la session ouverte. Si absente, on replie sur
  // `row.identities` fourni directement par /api/v1/sessions
  // depuis oiran-api 2.15.0 (shape compacte sans `_proof`).
  // N1 : les 6 cellules identity lisent cette shape compacte sans
  // nécessiter l'ouverture de la session.
  const pageRows=useMemo(()=>rawPageRows.map(row=>({...row,identities:identityMap[row.session_id] ?? row.identities})),[rawPageRows,identityMap]);
  const ko = rows.filter(r=>sessionOutcome(r)==='FAILED').length;
  const resultsKnown = rows.some(r=>sessionOutcome(r)!=='—');
  const cell = (c,r) => {
    const v = c.v(r);
    if (c.protocolColumn) { const field=protocolValues[String(r.session_id??r.id)]?.[fieldKey(c.protocolColumn)]; const proof=records(field?.proof); const raw=protocolFieldDisplay(field).raw; return <button type="button" disabled={!proof.length} onClick={event=>{event.stopPropagation();setSel(r.key ?? r.id);}} title={[raw!=null?`valeur brute : ${raw}`:null,...proof.map(item=>`${item.capture_id}·${item.seq} · ${item.event_id}`)].filter(Boolean).join('\n')||undefined} className="block w-full truncate text-left disabled:cursor-default">{String(v)}</button>; }
    if (c.k==='start' && Array.isArray(r.matched_criteria) && r.matched_criteria.length) return <span>{String(v)}{r.matched_criteria.map((hit,index)=><button type="button" key={`${hit.criterion_index}-${hit.event_id}-${index}`} onClick={event=>{event.stopPropagation();setSel(r.key ?? r.id);}} title={`${hit.capture_id}·${hit.seq} · ${hit.event_id}`} className="ml-1 rounded bg-success-soft px-1 text-[10px] font-semibold text-success">✓ C{Number(hit.criterion_index)+1}</button>)}</span>;
    if (c.k==='res') return v==='—' ? <span className="text-subtle" title="Aucun résultat de procédure fourni pour cette session">—</span> : <VerdictBadge v={v}/>;
    if (c.k==='sub') {
      if(v==='—') return <span className="text-subtle" title="Identité chargée à l’ouverture de la session">—</span>;
      return <>{v}{r.subscriber_session_count!=null && <span className="ml-1 rounded bg-brand-soft text-brand px-1 text-[11px] font-sans font-semibold">{r.subscriber_session_count} sessions</span>}</>;
    }
    if (c.k==='proc') return compactProcedure(v)||'—';
    if (c.k==='ifc') return <span className="flex gap-1">{[...new Set(r.interfaces ?? [])].map(i=><Tag key={i} i={i}/>)}</span>;
    if (c.k==='ifaces') { const list=interfaceEventsOf(r); return list.length?<span className="whitespace-nowrap">{list.map(item=><span className="mr-1" key={item.name} title={item.events==null?`${interfaceProtocolLabel(item.name)} · nombre non servi`:`${interfaceProtocolLabel(item.name)} · ${item.events} events`}><Tag i={item.name}/></span>)}</span>:<span className="text-subtle">—</span>; }
    if (c.identity) {
      // 2.4.0 (ANR1 #10) — distinction stricte :
      //   undefined => pas encore chargé pour cette session
      //                → « ouvrir la session » (contrat d'origine).
      //   null       => oiran-api a répondu mais vault vide
      //                → « non observé » (preuve API).
      //   object     => shape complète ou compacte 2.15.0, on
      //                extrait valeur + preuves.
      if (r.identities === undefined) return <span className="text-subtle font-sans" title="Identité chargée à l’ouverture de la session">—</span>;
      const values = identityProofs(r.identities,c.kind).filter(proof=>c.kind==='subscriber'||isGridPseudonym(proof.value));
      const extra = Math.max(0, values.length - 1);
      const title = values.map(x=>`${x.value} — ${x.role} — ${x.capture_id}·${x.packet_number}`).join('\n');
      return <span className="font-mono" title={title||undefined}>{v==='—'?'non observé':v}{extra>0&&<span className="ml-1 rounded bg-brand-soft text-brand px-1 font-sans text-[10px]">+{extra}</span>}</span>;
    }
    if (c.k==='cause') return <span className={sessionOutcome(r)==='FAILED'?'text-danger':'text-muted-foreground'}>{v}</span>;
    return v;
  };
  const queryHeaderGroups = [];
  if(queryMode) {
    for(const column of visibleCols.slice(PINNED_SESSION_COLUMNS.length)) {
      const label = XDR_COLUMNS.some(item=>item.key===column.k) ? 'VUE xDR'
        : column.protocolColumn?.interface
          ?? (queryDraft.interfaces||[]).find(name=>(SESSION_QUERY_INTERFACE_COLUMNS[name]||[]).some(([key])=>key===column.k))
          ?? '';
      const previous = queryHeaderGroups.at(-1);
      if(previous?.label===label) previous.count++;
      else queryHeaderGroups.push({key:column.k,label,count:1});
    }
  }
  return (
    <section className="flex flex-col min-h-0 bg-card shrink-0 rounded-xl border border-border overflow-hidden" style={{height}}>
      <div className="h-10 shrink-0 flex items-center gap-3 px-3 border-b border-border">
        <span className="text-[13px] font-semibold text-foreground">Sessions</span>
        {protocolColumns.error?.code==='FIELD_NOT_EXPOSABLE'&&<span role="alert" className="text-[11.5px] text-warning">Colonne de protocole refusée : champ d'identité ou de clé (FIELD_NOT_EXPOSABLE).</span>}
        <select aria-label="Filtrer par interface" value={ifaceFilter.name} onChange={event=>setIfaceFilter(f=>({...f,name:event.target.value}))} className="h-7 rounded-md border border-border bg-card px-1.5 text-[12px]"><option value="">Toutes interfaces</option>{ifaceNames.map(name=><option key={name} value={name}>{interfaceProtocolLabel(name)}</option>)}</select>
        <select aria-label="Mode du filtre d'interface" value={ifaceFilter.mode} onChange={event=>setIfaceFilter(f=>({...f,mode:event.target.value}))} className="h-7 rounded-md border border-border bg-card px-1.5 text-[12px]"><option value="via">Passe par</option><option value="without">Sans</option></select>
        <div className="flex-1 h-7 rounded-md border border-border flex items-center gap-1.5 px-2 focus-within:border-[var(--app-accent)]">
          <I d={ic.search} c="w-[14px] h-[14px] text-muted-foreground"/>
          {conds.map((c,i) => { const identity=['IMSI','TMSI','S-TMSI','M-TMSI','IMEI','MSISDN'].includes(c[0]); const param=c[0]==='Paramètre'&&c[5]; return <ConditionBadge key={i} field={param?c[5]:c[0]} value={identity?(c[1]==='masqué'?'masqué':String(c[1]).length>4?'••••'+String(c[1]).slice(-4):c[1]):param?c[7]:c[1]} op={param&&c[2]==='dans'?'∈':(c[2]||'=')} className="pr-1"><button onClick={()=>setConds(conds.filter((_,j)=>j!==i))} aria-label="Retirer" className="opacity-70 hover:opacity-100"><I d={ic.x} c="w-3 h-3"/></button></ConditionBadge>; })}
          <input aria-label="Rechercher dans les sessions" value={txt} onChange={e=>setTxt(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'&&txt){ const f=FIELDS.find(x=>x[1].some(v=>v.toLowerCase()===txt.toLowerCase())); if(f){ setConds([...conds,[f[0],f[1].find(v=>v.toLowerCase()===txt.toLowerCase())]]); setTxt(''); } } }}
            placeholder="Rechercher dans les sessions…" className="flex-1 min-w-[140px] outline-none text-[12.5px] placeholder:text-subtle"/>
        </div>
        <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">{demo || sessions.data || rows.length ? shown.length : '—'}</span> sessions
          <div className="w-14 h-1.5 rounded-full bg-muted overflow-hidden flex"><div className="bg-[#16A34A]" style={{width:`${rows.length?(rows.length-ko)/rows.length*100:0}%`}}/><div className="bg-danger" style={{width:`${rows.length?ko/rows.length*100:0}%`}}/></div>
          <span className="tabular-nums">{demo || ((sessions.data || rows.length) && resultsKnown) ? ko : '—'} échecs</span>
        </div>
        <button onClick={onEdit} className="h-7 px-2.5 rounded-md border border-border text-[12px] flex items-center gap-1.5 text-ink-2 hover:bg-surface-2"><I d={ic.search} c="w-3.5 h-3.5"/>Modifier la requête</button>
        <div className="relative">
          <button onClick={()=>{setMore(m=>!m);setManageCols(false);}} title="Plus d'actions" aria-expanded={more} className="h-7 w-7 rounded-md border border-border grid place-items-center text-ink-2 hover:bg-surface-2">⋯</button>
          {more && <><div className="fixed inset-0 z-30" onClick={closeMore}/>{manageCols ? <div role="dialog" aria-label="Gérer les colonnes" className="absolute right-0 top-8 z-40 w-80 bg-card border border-border rounded-lg shadow-lg text-[12.5px] overflow-hidden">
            <div className="h-9 px-3 flex items-center border-b border-border"><button onClick={()=>setManageCols(false)} aria-label="Retour aux actions" className="mr-2 text-muted-foreground hover:text-foreground">←</button><span className="font-semibold text-foreground">Gérer les colonnes</span><button onClick={()=>queryMode?onColumnsChange?.(defaultQueryColumns(queryDraft.interfaces||[])):setHiddenCols([])} className="ml-auto text-[11.5px] text-brand">Tout afficher</button></div>
            <div className="max-h-[420px] overflow-auto scroll-thin p-2.5 space-y-3">
            {queryMode?<><section aria-label="Base"><div className="px-1 mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Base</div>{SESSION_QUERY_BASE_COLUMN_KEYS.map(key=>GRID_COLS.find(c=>c.k===key)).filter(Boolean).map(c=><label key={c.k} className="h-7 px-1 flex items-center gap-2 rounded cursor-not-allowed"><input type="checkbox" aria-label={c.l} checked disabled/><span>{c.l}</span><span className="ml-auto text-[11px] text-subtle">verrouillée</span></label>)}</section><section aria-label="Vue xDR"><div className="px-1 mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Vue xDR (par défaut)</div>{XDR_COLUMNS.filter(column=>!SESSION_QUERY_BASE_COLUMN_KEYS.includes(column.key)).map(column=>{const c=GRID_COLS.find(item=>item.k===column.key);return c?<label key={column.key} className="h-7 px-1 flex items-center gap-2 rounded hover:bg-surface-2 cursor-pointer"><input type="checkbox" aria-label={`xDR · ${column.label}`} checked={(queryDraft.variableColumns||[]).includes(c.k)} onChange={()=>toggleCol(c)}/><span>{column.label}</span>{column.status!=='served'&&<span className="ml-auto text-[11px] text-subtle">{catalogStatusLabel(column.status)}</span>}</label>:null;})}</section>{COLUMN_CATALOG.map(group=><section key={group.group} aria-label={group.group}><div className="px-1 mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{group.group}</div>{group.columns.map(column=>{const c=column.gridKey?GRID_COLS.find(item=>item.k===column.gridKey):null;const reason=catalogStatusLabel(column.status);return c?<label key={column.label} className="h-7 px-1 flex items-center gap-2 rounded hover:bg-surface-2 cursor-pointer"><input type="checkbox" aria-label={column.label} checked={(queryDraft.variableColumns||[]).includes(c.k)} onChange={()=>toggleCol(c)}/><span>{column.label}</span></label>:<label key={column.label} className="h-7 px-1 flex items-center gap-2 rounded cursor-not-allowed text-subtle"><input type="checkbox" aria-label={column.label} checked={false} disabled/><span>{column.label}</span><span className="ml-auto text-[11px]">{reason}</span></label>;})}</section>)}<section aria-label="Colonnes de protocole"><div className="px-1 mb-1 flex items-center text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Colonnes de protocole<button type="button" onClick={()=>{setManageCols(false);setAddProtocolColumn(true);}} className="ml-auto normal-case tracking-normal font-semibold text-brand">+ Ajouter</button></div>{customColumns.length?customColumns.map(column=>{const header=protocolColumnHeader(column);return <div key={column.id} className="h-7 px-1 flex items-center gap-2 rounded"><span className="min-w-0 flex-1 truncate" title={column.param_path}>{header}</span><span className="text-[11px] text-subtle">{PROTOCOL_COLUMN_MODES.find(mode=>mode.value===column.mode)?.label??column.mode}</span><button type="button" aria-label={`Retirer ${header}`} onClick={()=>removeCustomColumn(column.id)} className="text-muted-foreground hover:text-foreground">×</button></div>;}):<div className="px-1 text-[11.5px] text-subtle">N'importe quel champ observé, de n'importe quel message.</div>}</section>{(queryDraft.interfaces||[]).map(name=><details key={name} open aria-label={interfaceProtocolLabel(name)}><summary className="px-1 mb-1 cursor-pointer text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{interfaceProtocolLabel(name)}</summary>{(SESSION_QUERY_INTERFACE_COLUMNS[name]||[]).map(([key,label])=>{const c=GRID_COLS.find(column=>column.k===key);return c?<label key={key} className="h-7 px-1 flex items-center gap-2 rounded hover:bg-surface-2 cursor-pointer"><input type="checkbox" aria-label={`${interfaceProtocolLabel(name)} · ${label}`} checked={(queryDraft.variableColumns||[]).includes(key)} onChange={()=>toggleCol(c)}/><span>{label}</span></label>:null;})}</details>)}</>:GRID_GROUPS.map(group=><section key={group.k} aria-label={group.l}><div className="px-1 mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{group.l}</div>{GRID_COLS.filter(c=>c.g===group.k&&!c.queryOnly).map(c=><label key={c.k} className={`h-7 px-1 flex items-center gap-2 rounded hover:bg-surface-2 ${c.required?'cursor-not-allowed':'cursor-pointer'}`}><input type="checkbox" aria-label={c.l} checked={!hiddenCols.includes(c.k)} disabled={c.required} onChange={()=>toggleCol(c)}/><span>{c.l}</span>{c.required&&<span className="ml-auto text-[11px] text-subtle">obligatoire</span>}</label>)}</section>)}
            </div>
            <div className="p-2 border-t border-border text-[11px] text-muted-foreground">{queryMode?'Les choix sont enregistrés avec la requête.':'Les choix sont enregistrés dans ce navigateur.'}</div>
          </div> : addProtocolColumn ? <div role="dialog" aria-label="Ajouter une colonne de protocole" className="absolute right-0 top-8 z-40 w-[40rem] rounded-lg border border-border bg-card p-4 shadow-lg"><div className="flex items-center"><span className="font-semibold">Ajouter une colonne de protocole</span><button type="button" onClick={()=>setAddProtocolColumn(false)} className="ml-auto text-muted-foreground">×</button></div>{queryApiEnabled?<><div className="mt-3 flex gap-2"><input aria-label="Rechercher un paramètre après affichage" value={protocolSearch} onChange={event=>setProtocolSearch(event.target.value)} placeholder="Rechercher un paramètre observé" className="h-8 min-w-64 flex-1 rounded border border-border px-2 text-[12px]"/><label className="flex items-center gap-1 text-[11.5px] text-muted-foreground"><input type="checkbox" aria-label="Toutes les interfaces" checked={protocolAllInterfaces} onChange={event=>setProtocolAllInterfaces(event.target.checked)}/>Toutes les interfaces</label><select aria-label="Agrégation après affichage" value={protocolMode} onChange={event=>setProtocolMode(event.target.value)} className="h-8 rounded border border-border bg-card px-2 text-[12px]">{PROTOCOL_COLUMN_MODES.map(mode=><option key={mode.value} value={mode.value}>{mode.label}</option>)}</select></div><div className="mt-2 max-h-64 overflow-auto rounded border border-border p-1">{!protocolSearch.trim()?<><div className="p-2 text-[12px] text-muted-foreground">Tapez un nom de paramètre (ex. amf, cause, snssai), ou parcourez les champs observés.</div><FieldColumnExplorer catalog={protocolCatalog.data?.data} loading={protocolCatalog.isFetching} error={protocolCatalog.isError&&!protocolCatalog.isFetching?protocolCatalog.error:null} onRetry={()=>protocolCatalog.refetch()} onPick={addCustomColumn}/></>:protocolSearchResults.isFetching?<div className="p-2 text-[12px] text-muted-foreground">Recherche…</div>:protocolSearchResults.isError?<div role="alert" className="p-2 text-[12px] text-warning">{protocolSearchErrorText(protocolSearchResults.error)} <button type="button" onClick={()=>protocolSearchResults.refetch()} className="underline">Réessayer</button></div>:records(protocolSearchResults.data?.data?.results).length===0?<div className="p-2 text-[12px] text-muted-foreground">Aucun paramètre observé pour « {protocolSearch.trim()} ».</div>:records(protocolSearchResults.data?.data?.results).map((item,position)=>!item.param_path?<div key={`message-${item.interface}-${item.protocol}-${item.message}-${position}`} className="px-2 pt-2 text-[11px] font-semibold text-muted-foreground">{interfaceProtocolLabel(item.interface,item.protocol)} · {item.message}</div>:<button type="button" key={`${item.interface}-${item.protocol}-${item.message}-${item.param_path}-${position}`} onClick={()=>addCustomColumn(item)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[11.5px] hover:bg-surface-2"><InterfaceBadge name={item.interface} protocol={item.protocol}/><span className="font-mono">{item.message} · {item.param_path}</span><span className="ml-auto">+</span></button>)}</div><div className="mt-2 text-[11px] text-muted-foreground">Les valeurs sont chargées par POST /sessions/columns, sans relancer la requête.</div></>:<><div className="mt-3 rounded-md border border-dashed border-border bg-surface-2 p-3 text-[12px] text-muted-foreground">Arbre des paramètres, agrégation et calcul sur tout le résultat disponibles avec oiran-api 2.19.0.</div><button type="button" disabled className="mt-3 h-8 rounded-md border border-border px-3 text-[12px] opacity-50">GET /api/v1/sessions/catalog</button></>}</div> : <div className="absolute right-0 top-8 z-40 w-60 bg-card border border-border rounded-lg shadow-lg py-1 text-[12.5px]">
            <button onClick={()=>setManageCols(true)} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.cols} c="w-3.5 h-3.5 text-muted-foreground"/>Gérer les colonnes</button>
            {queryMode&&<button onClick={()=>setAddProtocolColumn(true)} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.plus} c="w-3.5 h-3.5 text-muted-foreground"/>Ajouter une colonne de protocole</button>}
            <button onClick={()=>{setGrouped(g=>!g);closeMore();}} aria-pressed={grouped} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.cols} c="w-3.5 h-3.5 text-muted-foreground"/>{grouped?'Ne plus grouper':'Grouper par abonné'}</button>
            <button onClick={fitColumns} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.cols} c="w-3.5 h-3.5 text-muted-foreground"/>Ajuster les colonnes</button>
            <button onClick={resetCols} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.cols} c="w-3.5 h-3.5 text-muted-foreground"/>Réinitialiser les colonnes</button>
            <button onClick={closeMore} className="w-full px-3 h-8 flex items-center gap-2 hover:bg-surface-2"><I d={ic.dl} c="w-3.5 h-3.5 text-muted-foreground"/>Exporter</button>
          </div>}</>}
        </div>
      </div>
      <div className="flex-1 min-w-0 overflow-y-auto overflow-x-auto scroll-thin">
        <table ref={tableRef} className="text-[12px] whitespace-nowrap border-separate border-spacing-0 table-fixed" style={{width:visibleCols.reduce((total,c)=>total+W(c),0)}}>
          <colgroup>{visibleCols.map(c=><col key={c.k} style={{width:W(c)}}/>)}</colgroup>
          <thead className="sticky top-0 z-20">
            {queryMode&&<tr>
              <td colSpan={PINNED_SESSION_COLUMNS.length} className="sticky left-0 z-10 h-6 border-b border-r border-border bg-card"/>
              {queryHeaderGroups.map(group=><th key={group.key} colSpan={group.count} className="h-6 overflow-hidden border-b border-r border-border bg-card px-2 text-left text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{interfaceProtocolLabel(group.label)}</th>)}
            </tr>}
            <tr>{visibleCols.map((c,k) => <th key={c.k} scope="col" title={c.l} aria-sort={sort?.[0]===c.k?(sort[1]>0?'ascending':'descending'):'none'} onClick={()=>setSort(s=>s?.[0]===c.k?(s[1]>0?[c.k,-1]:null):[c.k,1])} style={k<PINNED_SESSION_COLUMNS.length?{left:pinnedLeft(c)}:undefined} className={`h-7 px-2 text-left font-semibold text-ink-2 bg-muted border-b border-border cursor-pointer select-none hover:text-foreground ${k<PINNED_SESSION_COLUMNS.length?'sticky z-10 border-r':'relative'}`}>
              <span className="block truncate">{c.lock && <I d={ic.lock} c="inline w-3 h-3 mr-1"/>}{c.l}{c.pending&&<span className="ml-1 text-[10px] font-normal text-subtle" title="Donnée pas encore servie par l’Analyzer">à venir</span>}{sort?.[0]===c.k && <span className="ml-1 text-foreground">{sort[1]>0?'↑':'↓'}</span>}</span>
              <span onMouseDown={e=>resize(e,c)} onClick={e=>e.stopPropagation()} onDoubleClick={e=>{e.stopPropagation();const next={...widths};delete next[c.k];saveWidths(next);}} title="Redimensionner" className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-[var(--app-accent)]/40"/></th>)}</tr>
          </thead>
          <tbody>
            {(grouped ? groupBySubscriber(pageRows).flatMap(g=>{ const open=g.key==null||openGroups.includes(g.key); return [g.key==null?null:{__group:g.key,n:g.rows.length,open}, ...(open?g.rows:[])].filter(Boolean); }) : pageRows).map((r,rowIndex) => {
              if (r.__group) return <tr key={`g-${r.__group}`} onClick={()=>setOpenGroups(o=>o.includes(r.__group)?o.filter(x=>x!==r.__group):[...o,r.__group])} className="cursor-pointer"><td colSpan={visibleCols.length} className="h-7 px-2 border-b border-border bg-surface-2 text-[12px] font-medium text-foreground">{r.open?'▾':'▸'} Abonné <span className="font-mono">{shortPseudo(r.__group)}</span> <span className="ml-1 rounded bg-brand-soft text-brand px-1 text-[11px] font-semibold">{r.n} sessions</span></td></tr>;
              const on = sel===(r.key ?? r.id);
              const clickable = r.id != null;
              return (
                <tr key={r.key ?? r.id ?? `missing-session-${rowIndex}`} onClick={()=>{if(clickable)setSel(r.key ?? r.id);}} aria-selected={on} aria-disabled={!clickable} data-striped={rowIndex%2===1} className={`polaris-session-row group ${clickable?'cursor-pointer':'cursor-default opacity-70'}`}>
                  {visibleCols.map((c,k)=>{
                    const pinned = k<PINNED_SESSION_COLUMNS.length;
                    const value = c.t?c.t(r):c.v(r);
                    const copyable = (c.k==='num' && clickable) || (c.k==='sub' && value!=='—');
                    return <td key={c.k} title={c.pending?'Donnée pas encore servie par l’Analyzer':String(value??'')} style={pinned?{left:pinnedLeft(c)}:undefined} className={`h-7 overflow-hidden px-2 border-b border-border-subtle ${c.mono?'font-mono text-[11.5px]':''} ${pinned?'sticky z-10 border-r border-r-border':''} ${c.pending?'text-subtle':'text-foreground'}`}>
                      <span className={copyable?'flex min-w-0 items-center gap-1':'block truncate'}><span className="block min-w-0 truncate">{cell(c,r)}</span>{copyable&&<CopyValue key={String(value)} value={String(value)} label={c.k==='num'?'Copier l’identifiant de session':'Copier l’abonné'}/>}</span>
                    </td>;
                  })}
                </tr>
              );
            })}
            {shown.length===0 && <tr><td colSpan={visibleCols.length} className="px-3 py-8 text-left text-muted-foreground">{q ? 'Aucune session ne correspond à la recherche' : demo || sessions.data ? 'Aucune session' : 'POLARIS non connecté'}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="h-9 shrink-0 flex items-center gap-3 px-3 border-t border-border bg-card text-[12px] text-ink-2 whitespace-nowrap overflow-hidden">
        <span className="tabular-nums">{shown.length ? `${(cur-1)*size+1}–${Math.min(cur*size,shown.length)}` : '0'} sur <b>{shown.length}</b> sessions</span>
        <label className="ml-auto flex items-center gap-1.5 text-muted-foreground">Lignes par page
          <select aria-label="Lignes par page" value={size} onChange={e=>setSize(Number(e.target.value))} className="h-6 px-1 rounded border border-border bg-card text-foreground outline-none">{[10,25,50,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
        <nav aria-label="Pagination des sessions" className="flex items-center gap-0.5">
          {[['|<',1,'Première page'],['<',cur-1,'Page précédente']].map(([l,p,a])=><button key={a} aria-label={a} disabled={cur<=1} onClick={()=>setPage(p)} className="h-6 min-w-6 px-1 rounded text-ink-2 hover:bg-muted disabled:opacity-30 disabled:hover:bg-transparent">{l}</button>)}
          {pages>1 && pageItems(cur,pages).map((p,i)=>p==='…'?<span key={'g'+i} className="px-1 text-subtle">…</span>:<button key={p} aria-current={p===cur?'page':undefined} onClick={()=>setPage(p)} className={`h-6 min-w-6 px-1.5 rounded tabular-nums ${p===cur?'bg-[var(--app-accent)] text-white font-medium':'hover:bg-muted'}`}>{p}</button>)}
          {[['>',cur+1,'Page suivante'],['>|',pages,'Dernière page']].map(([l,p,a])=><button key={a} aria-label={a} disabled={cur>=pages} onClick={()=>setPage(p)} className="h-6 min-w-6 px-1 rounded text-ink-2 hover:bg-muted disabled:opacity-30 disabled:hover:bg-transparent">{l}</button>)}
        </nav>
      </div>
    </section>
  );
}

const demoMessageNumber = (d,k) => d.evidence ? null : k+1;
const isCause = m => !!(m && m[4] && /^cause|code|result/i.test(m[4]));
function useWidth() {
  const ref = useRef(null); const [w,setW] = useState(900);
  useEffect(()=>{ if(!ref.current) return; const ro = new ResizeObserver(e=>setW(Math.floor(e[0].contentRect.width))); ro.observe(ref.current); return ()=>ro.disconnect(); },[]);
  return [ref,w];
}
function Ladder({d,sel,setSel,lens,hidden,collapsed,width,zoom=1,timers=false,allowed}) {
  const nodeCount = d.nodes.length;
  const firstNode = 382;
  const rightMargin = timers ? 130 : 70;
  const intervals = Math.max(1,nodeCount-1);
  const W = Math.max(640,firstNode+intervals*105+rightMargin,Math.round(width*zoom));
  const spacing = Math.min((nodeCount<=2?210:260)*Math.max(1,zoom),(W-firstNode-rightMargin)/intervals);
  const x = k => firstNode + k*spacing;
  const ROW = 28, TOP = 42;
  const procedureKey = p => `${p[0]}:${p[3] ?? p[1]}`;
  const inCollapsed = k => d.procs.some(p=>collapsed.includes(procedureKey(p)) && k>=p[1] && k<=p[2]);
  const vis = d.msgs.map((m,k)=>k).filter(k=>!hidden.includes(d.msgs[k][0]) && !inCollapsed(k) && (!allowed || allowed.has(k)));
  // 2.9.1 (W3) — libellé complet : place jusqu'au bord droit, deux lignes
  // au besoin (rangée plus haute), « … » seulement au-delà.
  const ROW2 = 40;
  const labels = vis.map(k => {
    const m = d.msgs[k];
    const [a,b] = m[2].split(' → ').map(s=>nodeIdx(d.nodes,s));
    const full = m[1] + (m[3] ? '  ·  '+m[3] : '');
    // Timers affichés à W-8 (ancrés à droite) : 48 px réservés (relecture CLAUDE1 7390329970).
    const space = ladderLabelSpace(timers ? W-58 : W, x(a), x(b));
    return { full, ...ladderLabel(full, space) };
  });
  const tops = []; let acc = TOP;
  for (const label of labels) { tops.push(acc); acc += label.lines.length > 1 ? ROW2 : ROW; }
  const H = acc + 16;
  const lensCause = lens && d.msgs.some(m=>m[5]===lens && isCause(m));
  return (
    <svg width={W} height={H} className="block select-none" aria-label="Call Flow">
      {d.nodes.map((nd,k) => <g key={nd} data-flow-node={nd}><line x1={x(k)} x2={x(k)} y1="34" y2={H} stroke="var(--border)" strokeDasharray="0"/><rect x={x(k)-48} y="8" width="96" height="24" rx="6" fill="var(--surface-2)" stroke="var(--border)"/><text x={x(k)} y="24" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--foreground)">{nd}</text></g>)}
      {vis.length===0 && <text x={W/2} y={TOP+20} textAnchor="middle" fontSize="12" fill="var(--muted-foreground)">Aucun message visible — réaffiche une interface ou déplie une procédure.</text>}
      {vis.map((k,row) => {
        const m = d.msgs[k];
        const [a,b] = m[2].split(' → ').map(s=>nodeIdx(d.nodes,s));
        const { full, lines } = labels[row];
        const rowH = lines.length > 1 ? ROW2 : ROW;
        const y = tops[row] + rowH - 12, x1 = x(a), x2 = x(b), dir = x2>x1?1:-1, c = interfaceInk(m[0]);
        const on = sel===k, lit = lens && m[5]===lens, cause = isCause(m);
        const pstart = d.procs.find(p=>p[1]===k);
        return (
          <g key={k} data-selected={on} onClick={()=>setSel(k)} className="cursor-pointer">
            <title>{`${k+1}. ${interfaceProtocolLabel(m[0],d.evidence?.[k]?.protocol)} · ${full} · ${m[2]}${m[4]?` · ${m[4]} ${m[5]}`:''}`}</title>
            <rect x="0" y={y-rowH+12} width={W} height={rowH} fill={on?'var(--brand-soft)':lit?(lensCause?'var(--danger-soft)':'var(--warning-soft)'):'transparent'}/>
            {on && <rect x="0" y={y-rowH+12} width="3" height={rowH} fill="var(--app-accent)"/>}
            <text x="12" y={y+4} fontSize="10.5" fill="var(--subtle)" fontFamily="Geist Mono">{String(d.evidence?.[k]?.seq ?? k+1).padStart(2,'0')}</text>
            <text x="40" y={y+4} fontSize="10.5" fill="var(--muted-foreground)" fontFamily="Geist Mono">{fmtUtc(timeOf(d.evidence?.[k]))}</text>
            <foreignObject x="126" y={y-11} width="142" height="22">
              <InterfaceBadge name={m[0]} protocol={d.evidence?.[k]?.protocol} className="max-w-full truncate"/>
            </foreignObject>
            {pstart && (() => {
              // 2.14.9 (ANR1 #10 17:44) : libellé procédure complet
              // en title (tooltip SVG). Colonne élargie 7→14 chars
              // sans redessiner la page ; au-delà on tronque + ellipse
              // pour conserver l'alignement vertical.
              const full = String(pstart[0]);
              const compact = compactProcedure(full);
              const limit = 14;
              const shown = compact.length > limit ? compact.slice(0,limit-1)+'…' : compact;
              return (
                <g>
                  <title>{full}</title>
                  <text x="273" y={y+4} fontSize="10.5" fill="var(--ink-2)" fontWeight="600">{shown}</text>
                </g>
              );
            })()}
            {timers && row>0 && (()=>{const a=timeOf(d.evidence?.[vis[row-1]]), b=timeOf(d.evidence?.[k]); return a!=null&&b!=null ? <text x={W-8} y={y+4} textAnchor="end" fontSize="10" fill="var(--subtle)" fontFamily="Geist Mono">+{fmtDuration(b-a)}</text> : null;})()}
            <line x1={x1} x2={x2 - dir*7} y1={y} y2={y} stroke={c} strokeWidth={on?2.5:1.2}/>
            <path d={`M${x2},${y} l${-dir*7},-3.5 l0,7 z`} fill={c}/>
            <text x={Math.min(x1,x2)+7} y={y-5-(lines.length-1)*13} fontSize="11.5" fill="var(--foreground)" fontWeight={on?600:450}>{lines.map((line,i)=><tspan key={i} x={Math.min(x1,x2)+7} dy={i===0?0:13}>{line}</tspan>)}</text>
            {cause && <g><rect x={Math.max(x1,x2)+8} y={y-9} width={(m[5].length+7)*6.4} height="17" rx="4" fill="var(--danger-soft)" stroke="var(--danger-line)"/><text x={Math.max(x1,x2)+14} y={y+3} fontSize="10.5" fill="var(--danger)" fontWeight="600">{m[4].replace(/^cause /,'')} {m[5]}</text></g>}
          </g>
        );
      })}
    </svg>
  );
}

function usePopover() {
  const [open,setOpen] = useState(false); const ref = useRef(null);
  useEffect(()=>{ if(!open) return; const down=e=>{ if(ref.current && !ref.current.contains(e.target)) setOpen(false); }; const key=e=>{ if(e.key==='Escape') setOpen(false); };
    document.addEventListener('mousedown',down); document.addEventListener('keydown',key); return ()=>{ document.removeEventListener('mousedown',down); document.removeEventListener('keydown',key); }; },[open]);
  return [open,setOpen,ref];
}
// 2.9.1 (W6) — une seule rangée d'outils : les actions rares dans un menu « … »,
// aucune fonction retirée.
function LadderMore({children}) {
  const [open,setOpen,ref] = usePopover();
  return <div ref={ref} className="relative shrink-0">
    <button onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-haspopup="menu" title="Plus d'outils du Ladder" className="h-7 w-7 rounded-md border border-border text-ink-2 hover:bg-surface-2">⋯</button>
    {open && <div role="menu" aria-label="Outils du Ladder" className="absolute right-0 top-8 z-40 min-w-[13rem] rounded-lg border border-border bg-card p-1.5 shadow-lg flex flex-col gap-1 [&_button]:h-7 [&_button]:w-full [&_button]:justify-start">{children}</div>}
  </div>;
}
function LadderFilter({flow,value,onApply}) {
  const [open,setOpen,ref] = usePopover(); const [draft,setDraft] = useState(value); const [pq,setPq] = useState('');
  useEffect(()=>{ if(open) setDraft(value); },[open]);
  const opts = useMemo(()=>filterOptions(flow),[flow]);
  const toggle = (key,v) => setDraft(d=>({...d,[key]:d[key].includes(v)?d[key].filter(x=>x!==v):[...d[key],v]}));
  const active = filterActive(value);
  const H = ({children}) => <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-1">{children}</div>;
  const sel = "h-7 w-full px-1.5 rounded border border-border bg-card text-[12px] outline-none focus:border-[var(--app-accent)]";
  return <div ref={ref} className="relative shrink-0">
    <button onClick={()=>setOpen(o=>!o)} aria-expanded={open} className={`h-7 px-2 rounded-md border text-[12px] flex items-center gap-1.5 ${active?'border-[var(--app-accent)] text-brand':'border-border text-ink-2 hover:bg-surface-2'}`}>
      <I d="M3 5h18l-7 8v5l-4 2v-7z" c="w-3.5 h-3.5"/>Filter{active && <span aria-label="Filtres actifs" className="w-1.5 h-1.5 rounded-full bg-[var(--app-accent)]"/>}</button>
    {open && <div role="dialog" aria-label="Filtres du Ladder" className="absolute right-0 top-8 z-40 w-[300px] bg-card border border-border rounded-lg shadow-lg flex flex-col max-h-[420px] text-[12px] text-foreground">
      <div className="flex-1 overflow-auto scroll-thin p-3 space-y-3">
        <section><H>Procédures</H>
          <input aria-label="Rechercher une procédure" value={pq} onChange={e=>setPq(e.target.value)} placeholder="Rechercher…" className={sel+" mb-1.5"}/>
          <div className="flex gap-3 mb-1 text-[11.5px]"><button onClick={()=>setDraft(d=>({...d,procs:[]}))} className="text-brand">Tout sélectionner</button><button onClick={()=>setDraft(d=>({...d,procs:opts.procs}))} className="text-brand">Tout désélectionner</button></div>
          {opts.procs.filter(p=>p.toLowerCase().includes(pq.toLowerCase())).map(p=><label key={p} className="flex items-center gap-2 h-6 cursor-pointer"><input type="checkbox" checked={!draft.procs.includes(p)} onChange={()=>toggle('procs',p)}/><span className="truncate">{p}</span></label>)}
          {opts.procs.length===0 && <div className="text-muted-foreground">Aucune procédure.</div>}
        </section>
        <section><H>Messages</H><div className="space-y-1.5">
          <input aria-label="Nom de message" value={draft.text} onChange={e=>setDraft(d=>({...d,text:e.target.value}))} placeholder="Nom de message…" className={sel}/>
          <select aria-label="Type de message" value={draft.type} onChange={e=>setDraft(d=>({...d,type:e.target.value}))} className={sel}><option value="">Tous les types</option>{opts.types.map(x=>{
            const labels = [...new Set(flow.msgs.flatMap((message,index)=>flow.evidence?.[index]?.protocol===x?[interfaceProtocolLabel(message[0],x)]:[]))];
            return <option key={x} value={x}>{labels.length?labels.join(' / '):x}</option>;
          })}</select>
          {opts.dirs.length>0 && <select aria-label="Sens" value={draft.dir} onChange={e=>setDraft(d=>({...d,dir:e.target.value}))} className={sel}><option value="">UL et DL</option>{opts.dirs.map(x=><option key={x}>{x}</option>)}</select>}
          <div className="text-[11px] text-muted-foreground">Les interfaces se filtrent dans la légende en bas du tableau.</div>
        </div></section>
        {opts.results.length>0 && <section><H>Résultats</H>{opts.results.map(r=><label key={r} className="flex items-center gap-2 h-6 cursor-pointer"><input type="checkbox" checked={!draft.results.includes(r)} onChange={()=>toggle('results',r)}/><VerdictBadge v={r}/></label>)}</section>}
      </div>
      <div className="shrink-0 flex justify-end gap-2 p-2 border-t border-border">
        <button onClick={()=>{const e=emptyFilter(); setDraft(e); onApply(e);}} className="h-7 px-2.5 rounded-md border border-border text-ink-2">Réinitialiser</button>
        <button onClick={()=>{onApply(draft); setOpen(false);}} className="h-7 px-3 rounded-md bg-[var(--app-accent)] text-white font-medium">Appliquer</button>
      </div>
    </div>}
  </div>;
}

function Detail({s,sel,setSel,lens,ui,onOpenSession}) {
  const { demo } = usePolarisMode();
  const [tab,setTab] = useState('Ladder');
  const [hidden,setHidden] = useState([]);
  const [collapsed,setCollapsed] = useState([]);
  const [ref,width] = useWidth();
  const [zoom,setZoom] = useState(1); const [timers,setTimers] = useState(false);
  const [mf,setMf] = useState(emptyFilter);
  // 2.9.2 (cœur #13 7391000174) — « NAS rattaché » par défaut : la ligne d'un NAS
  // imbriqué sous son NGAP (Analyzer 2.30.0, `nested_in`) est masquée ; il se lit sous le NAS-PDU.
  const [nasAttached,setNasAttached] = useState(true);
  useEffect(()=>{ setHidden([]); setCollapsed([]); setMf(emptyFilter()); },[s.id]);
  const ifs = [...new Set(s.d.msgs.map(m=>m[0]))];
  const shownIdx = useMemo(()=>withoutNestedNas(s.d,visibleMessages(s.d,hidden,mf),nasAttached),[s.d,hidden,mf,nasAttached]); const shownSet = useMemo(()=>new Set(shownIdx),[shownIdx]);
  const step = dir => { const n=s.d.msgs.length; let k=sel; for(let i=0;i<n;i++){ k=(k+dir+n)%n; if(shownSet.has(k)) break; } setSel(k); };
  useEffect(()=>{ const f=e=>{ if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return; if(e.key==='ArrowDown'||e.key==='j'){e.preventDefault();step(1);} if(e.key==='ArrowUp'||e.key==='k'){e.preventDefault();step(-1);} if(e.key==='f'&&tab==='Ladder') ui.setFull(v=>!v); if(e.key==='Escape') ui.setFull(false); }; window.addEventListener('keydown',f); return ()=>window.removeEventListener('keydown',f); });
  const tb = "h-7 px-2 rounded-md text-[12px] flex items-center gap-1.5 border transition";
  const d = s.d, ex = d.links.filter(l=>l[5]==='EXACT').length;
  // 2.9.2 (relecture CLAUDE1 #13 7391245993) — la ligne parente porte le nom du NAS masqué.
  const ladderFlow = useMemo(()=>withNestedNasLabels(d,nasAttached),[d,nasAttached]);
  return (
    <section className="flex-1 min-h-0 flex flex-col bg-card rounded-xl border border-border overflow-hidden">
      <div className="px-3 border-b border-border">
        {s.detailErrors?.map(error => <div key={error.endpoint} role="alert" className="pt-1.5 text-[12px] text-danger">Détail indisponible · {error.endpoint} · {error.message}</div>)}
        <div className="min-h-[38px] flex flex-wrap items-center gap-x-3 min-w-0">
          {['Ladder','Messages','Corrélation','Plan usager','Comparer'].map(t => <button key={t} onClick={()=>setTab(t)} className={`h-[38px] shrink-0 whitespace-nowrap text-[12.5px] border-b-2 ${tab===t?'border-[var(--app-accent)] text-foreground font-medium':'border-transparent text-muted-foreground hover:text-foreground'}`}>{t}</button>)}
          <span className="ml-auto"/>
          <LadderFilter flow={d} value={mf} onApply={setMf}/>
          <LadderMore>{!s.provisional && <><button disabled={demo} onClick={()=>{window.location.href=apiPath(callflowExportPath(String(s.id), s.dataset_id));}} className={tb+" border-border"}>Exporter</button><button disabled={demo || s.cap==='—'} onClick={()=>{if(window.confirm('Télécharger cet extrait pcap ?')) window.location.href=apiPath(`/captures/${encodeURIComponent(s.cap)}/download`);}} className={tb+" border-border"}>PCAP</button></>}
          <button onClick={()=>setZoom(z=>Math.max(0.6,+(z-0.2).toFixed(1)))} title="Zoom arrière" className={`${tb} border-border text-ink-2`}>−</button>
          <button onClick={()=>setZoom(1)} title="Ajuster à la largeur" className={`${tb} border-border text-ink-2 tabular-nums`}>{zoom===1?'Ajusté':`${Math.round(zoom*100)} %`}</button>
          <button onClick={()=>setZoom(z=>Math.min(3,+(z+0.2).toFixed(1)))} title="Zoom avant" className={`${tb} border-border text-ink-2`}>+</button>
          <button onClick={()=>setNasAttached(v=>!v)} aria-pressed={nasAttached} title="Le NAS imbriqué se lit sous le NAS-PDU de son NGAP ; désactiver pour revoir sa ligne" className={`${tb} ${nasAttached?'border-[var(--app-accent)] text-brand':'border-border text-ink-2'}`}>NAS rattaché</button>
          <button onClick={()=>setTimers(v=>!v)} aria-pressed={timers} title="Afficher les délais entre messages" className={`${tb} ${timers?'border-[var(--app-accent)] text-brand':'border-border text-ink-2'}`}>Timers</button>
          {!ui.full && <button onClick={()=>ui.setGridHidden(v=>!v)} className={`${tb} border-border text-ink-2 hover:bg-surface-2`}>{ui.gridHidden?'Afficher le tableau':'Masquer le tableau'}</button>}
</LadderMore>
          <button onClick={()=>step(-1)} title="Message précédent (↑)" className={`${tb} shrink-0 border-border text-ink-2 hover:bg-surface-2`}>↑</button>
          <button onClick={()=>step(1)} title="Message suivant (↓)" className={`${tb} shrink-0 border-border text-ink-2 hover:bg-surface-2`}>↓</button>
          <button onClick={()=>ui.setFull(v=>!v)} title="Plein écran (F)" className={`${tb} shrink-0 ${ui.full?'border-transparent bg-[var(--app-accent)] text-white':'border-border text-ink-2 hover:bg-surface-2'}`}><I d={ui.full?'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5':'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} c="w-3.5 h-3.5"/>{ui.full?'Quitter':'Plein écran'}</button>
          {s.detailLoading && d.msgs.length===0
            ? <span className="shrink-0 whitespace-nowrap text-[12px] text-muted-foreground">chargement…</span>
            : <span title={`${shownIdx.length} messages affichés ; ${d.loadedEvents ?? d.msgs.length} événements chargés sur ${d.totalEvents ?? d.msgs.length}`} className="shrink-0 whitespace-nowrap text-[12px] text-muted-foreground"><b className="text-foreground tabular-nums">{d.loadedEvents ?? d.msgs.length} / {d.totalEvents ?? d.msgs.length}</b> événements chargés</span>}
        </div>
      </div>
      <div ref={ref} className="flex-1 overflow-auto scroll-thin">
        {s.detailLoading && d.msgs.length===0 && <div role="status" className="p-6 text-center text-[12.5px] text-muted-foreground">Chargement du déroulé de la session…</div>}
        {tab==='Ladder' && d.displayOrder==='probe' && <p className="px-3 py-1 text-[11.5px] text-muted-foreground">Plusieurs sondes : messages regroupés par sonde, sans tri par heure entre sondes.</p>}
        {tab==='Ladder' && d.displayOrder==='canonical' && <p className="px-3 py-1 text-[11.5px] text-muted-foreground">Heures incomplètes : ordre canonique (capture, séquence).</p>}
        {tab==='Ladder' && !(s.detailLoading && d.msgs.length===0) && <Ladder d={ladderFlow} sel={sel} setSel={setSel} lens={lens} hidden={hidden} collapsed={collapsed} width={width} zoom={zoom} timers={timers} allowed={shownSet}/>}
        {tab==='Messages' && <table className="w-full text-[12.5px]"><tbody>{d.msgs.map((m,k)=>[m,k]).filter(([,k])=>shownSet.has(k)).map(([m,k])=>(
          <tr key={k} onClick={()=>setSel(k)} className={`cursor-pointer ${sel===k?'bg-brand-soft':'hover:bg-surface-2'}`}>
            <td className="h-7 px-4 border-b border-border-subtle font-mono text-[11.5px] text-subtle w-12">{available(d.evidence?.[k]?.seq ?? (demoMessageNumber(d,k)))}</td><td className="px-2 border-b border-border-subtle w-20"><Tag i={m[0]} protocol={d.evidence?.[k]?.protocol}/></td>
            <td className="px-2 border-b border-border-subtle"><span className="inline-flex items-center gap-2">{m[1]}<ProbeTypeBadge probeType={d.evidence?.[k]?.probe_type}/></span>{m[3]&&<span className="text-muted-foreground"> · {m[3]}</span>}</td><td className="px-2 border-b border-border-subtle text-muted-foreground">{m[2]}</td>
            <td className="px-4 border-b border-border-subtle font-mono text-[11.5px] text-muted-foreground">{m[4]?`${m[4]} ${m[5]}`:''}</td></tr>))}</tbody></table>}
        {tab==='Corrélation' && <table className="w-full text-[12.5px]"><thead><tr>{['De','Vers','Clé','Messages','Statut'].map(h=><th key={h} className="h-8 px-4 text-left font-medium text-muted-foreground bg-surface-2 border-b border-border">{h}</th>)}</tr></thead><tbody>{d.links.map((l,k)=>(
          <tr key={k}><td className="h-8 px-4 border-b border-border-subtle"><Tag i={l[2]} protocol={d.evidence?.[l[0]]?.protocol}/></td><td className="px-4 border-b border-border-subtle"><Tag i={l[3]} protocol={d.evidence?.[l[1]]?.protocol}/></td><td className="px-4 border-b border-border-subtle font-mono text-[12px]">{l[4]}</td><td className="px-4 border-b border-border-subtle font-mono text-[12px] text-muted-foreground">{l[0]===null?'—':l[0]+1}{l[1]!==null?` ↔ ${l[1]+1}`:' → aucun'}</td><td className="px-4 border-b border-border-subtle"><Stat s={l[5]}/></td></tr>))}</tbody></table>}
        {(tab==='Plan usager'||tab==='Comparer') && <div className="p-8 text-[13px] text-muted-foreground">{tab==='Plan usager' ? `Volumes UL / DL par TEID, comparés aux règles et rapports d’usage ${interfaceProtocolLabel('N4')}.` : 'Choisis une session réussie de même procédure pour aligner les deux flux et voir le point de bifurcation.'}</div>}
      </div>
    
      <div className="shrink-0 h-7 px-3 flex items-center gap-1.5 border-t border-border bg-card overflow-x-auto scroll-thin" aria-label="Légende des interfaces"><span className="text-[11px] text-muted-foreground shrink-0">Interfaces</span>{ifs.map(i=>{const off=hidden.includes(i); return <button key={i} aria-pressed={!off} onClick={()=>setHidden(off?hidden.filter(x=>x!==i):[...hidden,i])} title={off?`Afficher ${i}`:`Masquer ${i}`} className={`h-6 px-0.5 rounded-md border transition ${off?'opacity-35 border-transparent':'border-border bg-card'}`}><Tag i={i}/></button>;})}<span className="ml-auto text-[11px] text-muted-foreground shrink-0 hidden lg:inline">cliquer pour masquer ou afficher une interface</span></div>
    </section>
  );
}

function LiveTraceCallflow({traceId,onClose}) {
  const query = useLiveTraceCallflow(traceId);
  const [selectedMessage,setSelectedMessage] = useState(0);
  const [lens,setLens] = useState(null);
  const [full,setFull] = useState(false);
  const [gridHidden,setGridHidden] = useState(true);
  const body = query.data?.data;
  const detail = body ? toLegacyCallflow(body, body.procedures, {edges:body.correlation_edges}) : null;
  const session = detail ? {
    id: body.session_id,
    session_id: body.session_id,
    cap: body.capture_references?.[0] ?? '—',
    ue: '—',
    rat: body.technology ?? '—',
    cell: '—',
    provisional: true,
    d: detail,
    detailErrors: [],
    detailLoading: query.isFetching,
  } : null;
  const dropped = Number(body?.dropped_events ?? 0);
  return <main className="flex-1 min-h-0 p-3 bg-surface-2 flex flex-col gap-3">
    <div className="polaris-card px-4 py-3 flex flex-wrap items-center gap-3">
      <button type="button" onClick={onClose} className="h-8 px-3 rounded-md border border-border bg-card text-[12.5px]">← Retour au Live</button>
      <strong className="text-[13px]">Call flow provisoire — issu de la trace</strong>
      <span className="text-[12px] text-muted-foreground">Il ne contient que les événements rattachés depuis l’ouverture de la trace.</span>
    </div>
    {body?.complete === false && <div role="alert" className="rounded-md border border-warning-line bg-warning-soft px-4 py-2 text-[12.5px] text-warning">Call flow incomplet, {Number.isFinite(dropped) ? dropped : 0} événements écartés</div>}
    {query.isPending && <div role="status" className="polaris-card p-6 text-muted-foreground">Chargement du call flow de la trace…</div>}
    {query.isError && <div role="alert" className="polaris-card p-6 text-danger">Call flow indisponible · {query.error?.message ?? 'cause inconnue'}</div>}
    {session && <div className="flex-1 min-h-0 flex"><Detail s={session} sel={selectedMessage} setSel={setSelectedMessage} lens={lens} ui={{full,setFull,gridHidden,setGridHidden}} onOpenSession={()=>{}}/></div>}
  </main>;
}

function DecodeNode({k,v,path,open,toggle,q,selected,onSelect}) {
  // 2.9.0 (W1) — une feuille étiquetée (Analyzer 2.29.0) montre son étiquette, la brute en info-bulle.
  const labelled = isDisplayLeaf(v);
  const leaf = labelled || v==null || typeof v!=='object';
  const isOpen = open[path] ?? false;
  const text = labelled ? v.__display : leaf ? v==null?'—':String(v) : '';
  const raw = labelled ? v.__raw ?? '—' : text;
  const hit = q && (String(k).toLowerCase().includes(q) || text.toLowerCase().includes(q));
  const copy = e => { e.stopPropagation(); try { navigator.clipboard?.writeText(leaf?`${k}: ${raw}${labelled?` (${text})`:''}`:`${k}: ${JSON.stringify(v)}`); } catch(err) {} };
  const hex = leaf && typeof v==='number' ? ` (0x${v.toString(16)})` : '';
  // La valeur se replie dans sa colonne, indépendamment du nom du champ.
  return <div>
    <div onClick={()=>{onSelect(path);if(!leaf)toggle(path);}} aria-current={selected===path} className={`polaris-decode-row group grid grid-cols-[12px_minmax(0,42%)_minmax(0,1fr)_auto] items-start gap-x-1 rounded px-1 hover:bg-muted ${leaf?'':'cursor-pointer'} ${hit?'bg-brand-soft':''}`}>
      <button type="button" aria-label={leaf?`Sélectionner ${k}`:`${isOpen?'Replier':'Déplier'} ${k}`} aria-expanded={leaf?undefined:isOpen} className="text-subtle focus-visible:text-brand">{leaf?'·':isOpen?'▾':'▸'}</button>
      <span className="text-ink-2 truncate" title={String(k)}>{k}</span>
      {leaf ? <PayloadValue value={text} className="min-w-0" title={labelled?`brut : ${raw}`:v==null?'—':undefined}>{text}{hex}</PayloadValue> : <span className="text-subtle">{Array.isArray(v)?`[${v.length}]`:`{${Object.keys(v).length}}`}</span>}
      <button onClick={copy} title="Copier nom et valeur" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-[11px] text-muted-foreground hover:text-foreground">copier</button>
    </div>
    {!leaf && isOpen && <div className="polaris-decode-branch">{Object.entries(v).map(([ck,cv])=><DecodeNode key={ck} k={ck} v={cv} path={`${path}.${ck}`} open={open} toggle={toggle} q={q} selected={selected} onSelect={onSelect}/>)}</div>}
  </div>;
}
function DecodeTree({tree}) {
  const normalized = useMemo(()=>{
    const v = normalizeIeTree(tree);
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  },[tree]);
  const [open,setOpen] = useState({}); const [q,setQ] = useState('');
  const [selected,setSelected] = useState(null);
  const all = {}; const walk=(v,p)=>{ if(v&&typeof v==='object'){ all[p]=true; Object.entries(v).forEach(([k,c])=>walk(c,`${p}.${k}`)); } };
  Object.entries(normalized).forEach(([k,v])=>walk(v,k));
  const qq = q.trim().toLowerCase();
  const view = qq ? all : open;
  return <div className="rounded-md border border-border">
    <div className="flex items-center gap-1 p-1.5 border-b border-border">
      <input aria-label="Rechercher un champ" value={q} onChange={e=>setQ(e.target.value)} placeholder="Rechercher un champ…" className="flex-1 min-w-0 h-6 px-1.5 rounded border border-border text-[11.5px] outline-none focus:border-[var(--app-accent)]"/>
      <button onClick={()=>setOpen(all)} className="h-6 px-1.5 rounded border border-border text-[11px] text-ink-2">Tout déplier</button>
      <button onClick={()=>setOpen({})} className="h-6 px-1.5 rounded border border-border text-[11px] text-ink-2">Tout replier</button>
    </div>
    <div className="p-1.5 font-mono text-[11.5px] leading-[1.7]">{Object.keys(normalized).length ? Object.entries(normalized).map(([k,v])=><DecodeNode key={k} k={k} v={v} path={k} open={view} toggle={p=>setOpen(o=>({...o,[p]:!o[p]}))} q={qq} selected={selected} onSelect={setSelected}/>) : <div className="text-muted-foreground px-1">Arbre de décodage vide.</div>}</div>
  </div>;
}

// 2.9.1 (W5) — TMSI / GUTI n'est attribué que dans un Registration Accept
// (chiffré au lab) : « non observé » seul laissait croire à un défaut.
// 2.9.1 (W5 ; cœur 7390292424) — la cellule n'est connue que pour ce message.
const cellInMessage = cell => cell ? `${cell} (vu dans ce message)` : undefined;
const temporaryInMessage = value => /^non observé$/i.test(String(value ?? '')) ? 'non observé dans ce message' : value;
function Inspector({s,sel,lens,setLens,width,onHide}) {
  // 2.8.21 — l'onglet « Hex » mémorisé devient « Décodé ».
  const [tab,setTab] = useState(()=>{ try { const saved=localStorage.getItem('polaris-insp-tab')||'Décodage'; return saved==='Hex'?'Décodé':saved; } catch(e) { return 'Décodage'; } });
  useEffect(()=>{ try { localStorage.setItem('polaris-insp-tab',tab); } catch(e) {} },[tab]);
  const d = s.d, m = d.msgs[Math.min(sel,d.msgs.length-1)];
  const evidence = d.evidence?.[Math.min(sel,d.msgs.length-1)];
  const identities=useSessionIdentities(s.session_id,true,s.dataset_id);
  const eventQuery = useEvent(evidence?.event_id ?? evidence?.id,true,s.dataset_id); const provenance = useProvenance(evidence?.event_id ?? evidence?.id,s.dataset_id); const packetRef=provenance.data?.data?.packet_references?.[0]??evidence?.packet_references?.[0]??{}; const packetCapture=provenance.data?.data?.capture_id??evidence?.capture_id; const packetNumber=packetRef.packet_number??evidence?.seq; const packets = usePackets({capture_id:packetCapture,packet_number:packetNumber}, packetCapture!=null && packetNumber!=null); const decoded = usePacketDecoded(packetCapture, packetNumber, tab==='Décodé'); const rules = useCorrelationRules(); const versions = useVersion();
  const proof = provenance.data?.data ?? evidence ?? {};
  const probeType = eventQuery.data?.data?.probe_type ?? evidence?.probe_type ?? proof?.probe_type;
  const ids=identities.data?.data??{};
  if (!m) return <aside className="p-4 text-muted-foreground">Non disponible</aside>;
  const shared = m[5] ? d.msgs.filter(x=>x[5]===m[5]).length : 0;
  return (
    <aside style={{width}} aria-label="Décodage" className="shrink-0 bg-card flex flex-col min-w-0 rounded-xl border border-border overflow-hidden">
      <div className="h-10 shrink-0 flex items-end gap-3 px-3 border-b border-border overflow-x-auto scroll-thin">
        {['Décodage','Preuves','Décodé','Identité'].map(t => <button key={t} onClick={()=>setTab(t)} className={`h-9 text-[12.5px] border-b-2 ${tab===t?'border-[var(--app-accent)] text-foreground font-medium':'border-transparent text-muted-foreground hover:text-foreground'}`}>{t}</button>)}
        <button onClick={onHide} title="Masquer le panneau" className="ml-auto mb-2 w-7 h-7 rounded-md grid place-items-center text-subtle hover:bg-muted hover:text-foreground"><I d="M15 4v16M4 4h16v16H4z" c="w-3.5 h-3.5"/></button>
      </div>
      <div className="flex-1 overflow-auto scroll-thin p-3 text-[12px]">
        {tab==='Décodage' && <div className="space-y-3">
          <div><div className="flex items-center gap-2"><Tag i={m[0]} protocol={eventQuery.data?.data?.protocol ?? evidence?.protocol}/><ProbeTypeBadge probeType={probeType}/><span className="font-mono text-[11.5px] text-muted-foreground">message #<PayloadValue value={available(evidence?.seq ?? Math.min(sel,d.msgs.length-1)+1)}/></span>{evidence?.decoding_status && <span className="ml-auto text-[11px] font-semibold text-muted-foreground border border-border rounded px-1">{String(evidence.decoding_status)}</span>}</div>
            <div className="mt-1 text-[13px] font-semibold text-foreground leading-snug">{m[1]}</div><div className="text-muted-foreground text-[12px]">{m[2]}</div></div>
          {eventQuery.isPending && evidence && <div className="text-muted-foreground">Chargement du décodage…</div>}
          {eventQuery.isError && <div role="alert" className="rounded-md border border-danger-line bg-danger-soft px-2 py-1.5 text-[11.5px] text-danger">Échec <span className="font-mono">GET {apiPath(`/events/${encodeURIComponent(String(evidence?.event_id ?? evidence?.id ?? ''))}`)}</span> → {eventQuery.error.status ? `HTTP ${eventQuery.error.status}` : 'réseau'}{eventQuery.error.code && eventQuery.error.code!=='HTTP_ERROR' ? ` · ${eventQuery.error.code}` : ''}{evidence?.decoded_ie_tree ? ' — arbre affiché depuis le callflow.' : ''}</div>}
          {(()=>{ const t = eventQuery.data?.data?.decoded_ie_tree ?? evidence?.decoded_ie_tree; return (eventQuery.data || t) ? <DecodeTree key={String(evidence?.event_id ?? sel)} tree={t&&typeof t==='object'?t:t==null?{}:{valeur:t}}/> : null; })()}
          {!eventQuery.data && !evidence?.decoded_ie_tree && <div className="rounded-md border border-border bg-surface-2 p-3 font-mono text-[11.5px] leading-[1.9] text-ink-2">
            <div>▾ {m[1].split(' ')[0]} PDU</div>
            <div className="pl-4">▾ {m[1].split(' ').slice(1).join(' ')}</div>
            <div className="pl-8">ue : <PayloadValue value={s.ue}/> <span className="text-subtle">(pseudonyme)</span></div>
            {m[3] && <><div className="pl-8">▾ NAS-PDU</div><div className="pl-12">message : <PayloadValue value={m[3]}/></div>
              <div className="pl-12">identité : <PayloadValue value={observedIdentity(ids,'subscriber')}/></div></>}
            {m[4] && <div className="pl-8">{m[4]} : <PayloadValue value={m[5]}/></div>}
          </div>}
          <div><Lbl>Informations UE</Lbl><dl className="grid grid-cols-[100px_1fr] gap-y-0.5 text-[11.5px]">
            {[['IMSI / SUPI',observedIdentity(ids,'subscriber')],['TMSI / GUTI',temporaryInMessage(observedIdentity(ids,'temporary'))],['S-TMSI',observedIdentity(ids,'s_tmsi')],['M-TMSI',observedIdentity(ids,'m_tmsi')],['IMEI(SV) / PEI',observedIdentity(ids,'equipment')],['MSISDN / GPSI',observedIdentity(ids,'directory')],['Identifiant UE',s.ue],['Technologie',s.rat],['Cellule',cellInMessage(cellFromTree(eventQuery.data?.data?.decoded_ie_tree ?? evidence?.decoded_ie_tree))],['PCI',s.pci],['EARFCN / ARFCN',s.arfcn ?? s.earfcn ?? s.nr_arfcn],['MME / AMF',s.core_node ?? s.serving_node],['PDU Session ID',s.pdu_session_id]].map(([k,v])=><React.Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0"><PayloadValue value={available(v)} title={String(available(v))}/></dd></React.Fragment>)}
          </dl></div>
          <details className="rounded-md border border-border"><summary className="px-2 h-7 flex items-center cursor-pointer text-[11.5px] font-medium text-ink-2">Métadonnées techniques</summary>
            <dl className="grid grid-cols-[110px_1fr] gap-y-1 font-mono text-[11.5px] p-2 pt-0">
              <dt className="text-muted-foreground">capture_id</dt><dd><PayloadValue value={available(proof.capture_id)}/></dd><dt className="text-muted-foreground">seq</dt><dd><PayloadValue value={available(proof.seq)}/></dd>
              <dt className="text-muted-foreground">packet_number</dt><dd><PayloadValue value={available(proof.packet_number)}/></dd><dt className="text-muted-foreground">probe_type</dt><dd><PayloadValue value={available(probeType)}/></dd><dt className="text-muted-foreground">décodeurs</dt><dd><PayloadValue value={decoderVersions(versions.data?.data?.decoders)}/></dd>
            </dl></details>
          {m[5] && (isCause(m) ? <div className="rounded-md border border-danger-line bg-danger-soft p-3">
            <div className="flex items-center gap-2 font-medium text-danger"><I d="M12 8v5M12 16h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" c="w-4 h-4"/>Lentille de cause</div>
            <div className="text-muted-foreground mt-1"><span className="font-mono text-danger">{m[4].replace(/^cause /,'')} {m[5]}</span> — cause d'échec, pas une clé de corrélation. Présente dans {shared} message(s).</div>
            <button onClick={()=>setLens(lens===m[5]?null:m[5])} className={`mt-2 h-7 px-3 rounded-md text-[12px] font-medium ${lens===m[5]?'border border-border text-ink-2':'bg-danger text-white'}`}>{lens===m[5]?'Retirer le surlignage':'Surligner la cause'}</button>
          </div> : <div className="rounded-md border border-border p-3">
            <div className="flex items-center gap-2 font-medium text-foreground"><I d={ic.lens} c="w-4 h-4"/>Lentille de clé</div>
            <div className="text-muted-foreground mt-1"><span className="font-mono text-[11.5px] text-subtle">{m[4]}</span> <span className="font-mono text-warning">{m[5]}</span> apparaît dans {shared} message(s) de la session.</div>
            <button onClick={()=>setLens(lens===m[5]?null:m[5])} className={`mt-2 h-7 px-3 rounded-md text-[12px] font-medium ${lens===m[5]?'border border-border text-ink-2':'bg-[var(--app-accent)] text-white'}`}>{lens===m[5]?'Retirer le surlignage':'Surligner dans la session'}</button>
          </div>)}
        </div>}
        {tab==='Preuves' && <div className="space-y-2"><div>event_id <PayloadValue value={available(proof.event_id ?? evidence?.id)}/> · seq <PayloadValue value={available(proof.seq)}/></div>{provenance.isError && <div>{provenance.error.message}</div>}{packets.data && <div>Paquets : {records(packets.data.data,'packets').length}</div>}<div>Règles : {rules.isError ? rules.error.message : JSON.stringify(rules.data?.data ?? [])}</div>{d.links.map((l,k)=>(
          <div key={k} className="rounded-md border border-border p-3"><div className="flex items-center gap-2"><Tag i={l[2]} protocol={d.evidence?.[l[0]]?.protocol}/><span className="text-subtle">→</span><Tag i={l[3]} protocol={d.evidence?.[l[1]]?.protocol}/><span className="ml-auto"><Stat s={l[5]}/></span></div>
          <div className="font-mono text-[11.5px] mt-2 text-ink-2">{l[4]}</div><div className="text-[11.5px] text-subtle mt-0.5">messages {l[0]===null?'—':l[0]+1}{l[1]!==null?` ↔ ${l[1]+1}`:` → aucun message ${interfaceProtocolLabel('N4')}`} · matched_rules : {JSON.stringify(l[6] ?? [])}</div></div>))}</div>}
        {tab==='Décodé' && (()=>{ if(decoded.isPending && decoded.fetchStatus!=='idle') return <div className="text-muted-foreground">Chargement du décodage…</div>;
          if(!decoded.data && !decoded.error) return <div role="status" className="text-muted-foreground">Paquet non identifié : décodage indisponible.</div>;
          const view=decodedViewState(decoded.data?.data, decoded.error); if(view.kind!=='fields') return <div role="status" className={view.kind==='unavailable'?'text-muted-foreground':'rounded-md border border-border bg-surface-2 px-2 py-1.5 text-ink-2'}>{view.message}</div>;
          if(!view.fields.length) return <div role="status" className="text-muted-foreground">Aucun champ décodé sur la liste blanche.</div>;
          return <table className="w-full text-[11.5px]"><thead><tr className="text-left text-subtle"><th className="py-1 pr-2 font-medium">Protocole</th><th className="py-1 pr-2 font-medium">Champ</th><th className="py-1 font-medium">Valeur</th></tr></thead>
            <tbody>{view.fields.map((f,k)=><tr key={k} className="border-t border-border-subtle align-top"><td className="py-1 pr-2"><InterfaceBadge name={m[0]} protocol={f.protocol}/></td><td className="py-1 pr-2 font-mono text-ink-2 break-all">{f.field}</td><td className="py-1"><PayloadValue value={f.value}/></td></tr>)}</tbody></table>; })()}
        {tab==='Identité' && <div><Lbl>Pseudonyme</Lbl><PayloadValue value={s.ue}/><dl className="mt-3 grid grid-cols-[120px_1fr] gap-1">{[['IMSI / SUPI','subscriber'],['TMSI / GUTI','temporary'],['S-TMSI','s_tmsi'],['M-TMSI','m_tmsi'],['IMEI(SV) / PEI','equipment'],['MSISDN / GPSI','directory']].map(([k,kind])=><React.Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0"><PayloadValue value={observedIdentity(ids,kind)}/></dd></React.Fragment>)}</dl></div>}
      </div>
    </aside>
  );
}


/* ------------------------------ ACCUEIL ------------------------------ */
const IFACES = ['N2','N3','N4','SBI','N6','S1-MME','S1-U','S5-U','S11','S5-C','S6a','Sxa/Sxb'];
const Dot = ({st}) => <span className={`w-[8px] h-[8px] rounded-full ${st==='ok'?'bg-success':st==='warn'?'bg-warning':st==='error'?'bg-danger':'bg-track'}`}/>;
const Bar = ({v,warn=70,crit=85}) => <div className="flex items-center gap-2"><div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden"><div className={`h-full ${v>=crit?'bg-danger':v>=warn?'bg-warning':'bg-[var(--app-accent)]'}`} style={{width:`${v}%`}}/></div><span className="tabular-nums text-[12px] text-ink-2 w-9">{v} %</span></div>;
const fmtBytes = v => typeof v!=='number'?'—':v>=1024**3?`${(v/1024**3).toFixed(2)} GiB`:v>=1024**2?`${(v/1024**2).toFixed(1)} MiB`:v>=1024?`${(v/1024).toFixed(1)} KiB`:`${v} B`;
const Card = ({title,action,children,className=''}) => (
  <section className={`polaris-card ${className}`}>
    <div className="h-12 px-5 flex items-center border-b border-border-subtle"><h3 className="text-[15px] font-semibold text-foreground">{title}</h3>{action && <span className="ml-auto text-[12px] text-foreground font-medium cursor-pointer">{action}</span>}</div>
    {children}
  </section>
);

const HOME_ACTIONS = [
  ['tpl','Ouvrir un template','M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z','templates'],
  ['run','Explorer un run','M4 6h16M4 12h16M4 18h10','sessions'],
  ['live','Trace live','M3 12h4l3-8 4 16 3-8h4','live'],
];
const MODULES = [
  ['POLARIS Analyzer','Requêtes, ladder et corrélation des sessions 4G/5G.','M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.35-4.35','sessions'],
  ['POLARIS Monitor','Indicateurs par procédure et détection d\'écarts.','M4 20V10M10 20V4M16 20v-7M22 20H2','kpi'],
  ['POLARIS Live','Suivi en temps réel des sessions capturées.','M3 12h4l3-8 4 16 3-8h4','live'],
  ['Traffic','Débit, santé TCP, applications, congestion','M4 7h16M4 12h16M4 17h16','trafic'],
  ['POLARIS Nodes','Topologie et état des nœuds du réseau.','M12 5v4M5 19l4-5M19 19l-4-5M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM12 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM4 18a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM20 18a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z','nodes',true],
];
const Soon = () => <span className="text-[11px] font-medium text-subtle border border-border rounded px-1.5 py-[1px]">{t("Bientôt")}</span>;

// Status tone from real values only: unavailable → gray, never green by default.
function homeTone(key, v) {
  if (v === undefined || v === null || v === '') return 'unknown';
  const n = Number(v);
  if (key === 'capture') { const x = String(v).toLowerCase(); return ['capturing','running','active'].includes(x) ? 'ok' : ['degraded','warning','partial','starting','stopping'].includes(x) ? 'warn' : ['failed','error','stopped'].includes(x) ? 'fail' : 'unknown'; }
  if (!Number.isFinite(n)) return 'unknown';
  if (key === 'failures') return n > 0 ? 'fail' : 'ok';
  if (key === 'pending' || key === 'zero') return n > 0 ? 'warn' : 'ok';
  if (key === 'disk') return n < 10 ? 'fail' : n < 20 ? 'warn' : 'ok';
  return 'neutral';
}
const HOME_TONE = { ok: 'var(--success)', warn: 'var(--warning)', fail: 'var(--danger)', unknown: 'var(--subtle)', neutral: 'var(--muted-foreground)' };
const HOME_TONE_LABEL = { ok: 'Opérationnel', warn: 'Vigilance', fail: 'Échec', unknown: 'Inconnu', neutral: 'Information' };
const captureStockPercent = value => typeof value==='number' && Number.isFinite(value) ? `${value.toLocaleString(LANG==='en'?'en-US':'fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})} %` : '—';
const quarantineCount = value => typeof value==='number' && Number.isFinite(value) ? value.toLocaleString(LANG==='en'?'en-US':'fr-FR') : '—';
const segmentName = value => { const parts=String(value??'').split('/').filter(Boolean); return parts.at(-1) || '—'; };

function Home({setPage,onNew,hidden=[]}) {
  const { demo } = usePolarisMode();
  const health = useHealth(), metrics = useMetrics(), safety = useStorageSafety();
  const m = metrics.data?.data, h = health.data?.data;
  const quarantine = h?.quarantined_segments;
  const quarantineItems = Array.isArray(quarantine?.items) ? quarantine.items : [];
  const go = tg => tg && setPage(tg);
  const mods = MODULES.filter(x=>(x[3]!=='trafic'||TRAFFIC_ENABLED) && isVisible(hidden,x[3]));
  const cols = mods.length <= 2 ? 'lg:grid-cols-2' : mods.length === 4 ? 'lg:grid-cols-4' : mods.length % 3 === 0 || mods.length === 5 ? 'lg:grid-cols-3' : 'lg:grid-cols-4';
  const activity = demo ? [['Analyse','Run 5G #482 · Registration','il y a 3 min','sessions'],['KPI','Succès PDU Session · 15 min','il y a 12 min','kpi'],['Template','Échecs Attach par cellule','il y a 40 min','templates'],['Analyse','Run 4G #219 · E-RAB Setup','il y a 2 h','sessions']] : [];
  const status = [['capture','Capture','État de capture',m?.capture_state ?? h?.capture_state],['pending','Segments en attente','À importer',m?.pending_segments],['failures','Échecs ingestion','Import',m?.ingestion_failures],['ingested','Segments ingérés','Importés',m?.segments_ingested],['open','Segments ouverts','Capture en cours',m?.open_segments],['zero','Segments sans événement','Décodage',m?.zero_event_segments],['disk','Disque disponible','Stockage',safety.data?.data?.free_percent]];
  const healthOnly = !demo && health.isError && metrics.isSuccess;
  const conn = demo ? ['warn','Données de démo'] : healthOnly ? ['warn',`${t("Contrôle de santé indisponible")} (${health.error?.status ? 'HTTP '+health.error.status : t('erreur réseau')}) — ${t("la plateforme répond, les métriques sont à jour.")}`] : health.isError ? ['fail',health.error.message] : health.isPending ? ['unknown','Connexion POLARIS…'] : ['ok','POLARIS connecté'];
  const capRaw = m?.capture_state ?? h?.capture_state;
  const capturing = typeof capRaw==='string' && /captur|running|active/i.test(capRaw);
  const fails = m?.ingestion_failures;
  const keyTiles = [['capture','Capture','État de capture',capRaw],['ingested','Segments ingérés','Importés',m?.segments_ingested],['failures','Échecs ingestion','Import',fails],['disk','Disque disponible','Stockage',safety.data?.data?.free_percent]];
  const detail = status.filter(([k])=>!keyTiles.some(x=>x[0]===k));
  const card = "polaris-card";
  const sectionHead = (title, action) => <div className="h-12 px-5 flex items-center border-b border-border-subtle"><h2 className="text-[15px] font-semibold text-foreground">{t(title)}</h2><div className="ml-auto">{action}</div></div>;
  const fmtTile = (k,raw) => raw==null ? '—' : k==='disk' && typeof raw==='number' ? `${raw.toFixed(1)} %` : typeof raw==='number' ? raw.toLocaleString(LANG==='en'?'en-US':'fr-FR') : String(raw);
  return (
    <div className="flex-1 overflow-auto scroll-thin bg-surface-2">
      <div className="polaris-content-shell min-h-full px-8 pt-6 pb-8 flex flex-col gap-6">
        <header className={`${card} px-6 py-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-4`}>
          <div className="min-w-0">
            <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] text-foreground">{t("Bienvenue sur POLARIS")}</h1>
            <p className="mt-1.5 text-[14.5px] text-muted-foreground">{t("Analyse, diagnostic et supervision des sessions et du trafic réseau.")}</p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface-2 px-3 py-1 text-[12.5px]">
              <span className="relative flex w-2 h-2">{conn[0]==='ok' && <span className="absolute inset-0 rounded-full animate-ping opacity-60" style={{background:HOME_TONE.ok}}/>}<span className="relative w-2 h-2 rounded-full" style={{background:HOME_TONE[conn[0]]}}/></span>
              <span className="text-muted-foreground">{t(conn[1])}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {HOME_ACTIONS.map(([k,n,d,tg])=>(
              <button key={k} disabled={!tg} onClick={()=>go(tg)} className="h-10 px-4 rounded-lg border border-border bg-card text-[13.5px] text-foreground flex items-center gap-2 hover:border-border-strong hover:bg-surface-2 transition disabled:text-subtle disabled:hover:bg-card disabled:cursor-not-allowed">
                <I d={d} c="w-4 h-4 text-muted-foreground"/>{t(n)}{!tg && <Soon/>}</button>))}
            <button onClick={()=>onNew?onNew():setPage('sessions')} className="h-10 px-4 rounded-lg bg-[var(--app-accent)] text-white text-[13.5px] font-medium flex items-center gap-2 shadow-[0_1px_2px_rgba(0,0,0,0.12)] hover:opacity-90 transition"><I d={ic.plus} c="w-4 h-4"/>{t("Nouvelle analyse")}</button>
          </div>
        </header>

        <section aria-label={t("Modules")}>
          <h2 className="text-[15px] font-semibold text-foreground mb-3">{t("Modules")}</h2>
          <div className={`grid grid-cols-1 sm:grid-cols-2 ${cols} gap-4`}>
            {mods.map(([n,desc,d,tg,adm])=>(
              <button key={n} disabled={!tg} onClick={()=>go(tg)} className={`group relative overflow-hidden text-left ${card} p-5 min-h-[150px] flex flex-col gap-3 transition duration-200 hover:-translate-y-0.5 hover:border-[var(--app-accent)] hover:shadow-[0_10px_28px_-12px_rgba(15,23,42,0.25)] focus-visible:outline-2 focus-visible:outline-[var(--app-accent)] disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:hover:border-border`}>
                <span className="absolute inset-x-0 top-0 h-1 bg-[var(--app-accent)] opacity-0 group-hover:opacity-100 transition"/>
                <span className="flex items-center gap-3">
                  <span className={`w-11 h-11 shrink-0 rounded-xl grid place-items-center ${tg?'bg-[var(--app-accent)] text-white shadow-[0_4px_10px_-4px_var(--app-accent)]':'bg-muted text-subtle'}`}><I d={d} c="w-5 h-5"/></span>
                  <span className={`text-[16px] font-semibold flex items-center gap-1.5 flex-wrap ${tg?'text-foreground':'text-muted-foreground'}`}>{t(n)}{adm && <span className="text-[10.5px] font-semibold uppercase tracking-wide rounded px-1.5 py-[1px] border border-border text-muted-foreground">{t("Administrateur")}</span>}</span>
                </span>
                <span className="text-[13.5px] leading-[1.5] text-muted-foreground flex-1">{t(desc)}</span>
                <span className="text-[13.5px] font-medium">{tg ? <span className="text-brand inline-flex items-center gap-1 group-hover:gap-2 transition-all">{t("Ouvrir →")}</span> : <Soon/>}</span>
              </button>))}
          </div>
        </section>

        <section aria-label={t("Indicateurs de la plateforme")}>
          <div className="flex items-center mb-3"><h2 className="text-[15px] font-semibold text-foreground">{t("Indicateurs de la plateforme")}</h2><button onClick={()=>setPage('nodes')} className="ml-auto text-[13px] font-medium text-foreground hover:underline">{t("Voir la supervision")}</button></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {keyTiles.map(([k,n,d,raw])=>{ const tone = homeTone(k,raw); const alert = k==='failures' && typeof raw==='number' && raw>0; return (
              <div key={k} className={`${card} p-5 flex flex-col gap-2 ${alert?'border-warning-line bg-warning-soft':''}`}>
                <div className="flex items-center gap-2">
                  <span className="relative flex w-2.5 h-2.5">{k==='capture' && capturing && <span className="absolute inset-0 rounded-full animate-ping opacity-70" style={{background:HOME_TONE[tone]}}/>}<span title={t(HOME_TONE_LABEL[tone])} aria-label={t(HOME_TONE_LABEL[tone])} className="relative w-2.5 h-2.5 rounded-full" style={{background:HOME_TONE[tone]}}/></span>
                  <span className="text-[13.5px] font-medium text-foreground">{t(n)}</span>
                  <span className="ml-auto text-[12px] text-subtle">{t(d)}</span>
                </div>
                <div title={`event_id=${available(m?.event_id)} · seq=${available(m?.seq)}`} className={`text-[30px] leading-none font-semibold tabular-nums tracking-[-0.02em] ${alert?'text-warning':'text-foreground'}`}>{fmtTile(k,raw)}</div>
                <div className="text-[12.5px] text-muted-foreground">{alert ? t("À examiner : segments non importés.") : t(HOME_TONE_LABEL[tone])}</div>
              </div>); })}
          </div>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4" aria-label="Moniteurs de capture">
            <div className={`${card} p-5 flex flex-col gap-2`}>
              <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-muted-foreground"/><span className="text-[13.5px] font-medium text-foreground">{t("Stock capture")}</span><span className="ml-auto text-[12px] text-subtle">{t("Octets possédés")}</span></div>
              <div className="text-[30px] leading-none font-semibold tabular-nums tracking-[-0.02em] text-foreground" data-testid="capture-stock-percent">{captureStockPercent(m?.capture_owned_bytes_percent)}</div>
              <div className="text-[12.5px] text-muted-foreground">{t("Valeur réelle non plafonnée")}</div>
            </div>
            <div className={`${card} p-5 flex flex-col gap-2`}>
              <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-muted-foreground"/><span className="text-[13.5px] font-medium text-foreground">{t("Segments quarantinés")}</span><span className="ml-auto text-[12px] text-subtle">{t("Exclus de l'ingestion")}</span></div>
              <div className="text-[30px] leading-none font-semibold tabular-nums tracking-[-0.02em] text-foreground" data-testid="quarantine-count">{quarantineCount(quarantine?.count)}</div>
              {quarantineItems.length>0 ? <details className="text-[12.5px] text-muted-foreground"><summary className="cursor-pointer font-medium text-foreground">{t("Voir la liste")}</summary><ul className="mt-2 space-y-1" aria-label="Segments en quarantaine">{quarantineItems.map((item,index)=><li key={`${item.source_sha256??'segment'}-${index}`} className="font-mono truncate">{segmentName(item.source_path)}</li>)}</ul></details> : <div className="text-[12.5px] text-muted-foreground">{quarantine?.count==null ? t("Donnée indisponible") : t("Aucun segment exclu")}</div>}
            </div>
          </div>
        </section>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5 items-stretch">
          <section className={`${card} overflow-hidden flex flex-col`}>
            {sectionHead("Activité récente", <button disabled className="text-[13px] text-subtle cursor-not-allowed">{t("Voir tout")}</button>)}
            {activity.length ? <div className="divide-y divide-border-subtle">{activity.map(([ty,n,w,tg])=>(
              <button key={n} onClick={()=>setPage(tg)} className="w-full text-left px-5 h-12 flex items-center gap-3 hover:bg-surface-2"><span className="text-[12px] font-medium text-muted-foreground bg-muted rounded px-1.5 py-[1px] w-[76px] text-center">{t(ty)}</span><span className="text-[14px] text-foreground truncate">{n}</span><span className="ml-auto text-[12.5px] text-subtle shrink-0">{t(w)}</span></button>))}</div>
            : <div className="flex-1 px-5 py-8 flex flex-col items-center justify-center text-center gap-2">
                <span className="w-11 h-11 rounded-full bg-muted grid place-items-center text-subtle"><I d="M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z" c="w-5 h-5"/></span>
                <div className="text-[14px] font-medium text-foreground">{t("Aucune activité pour l'instant")}</div><div className="text-[13px] text-muted-foreground max-w-sm">{t("Vos analyses, requêtes KPI, templates et runs consultés apparaîtront ici.")}</div>
                <button onClick={()=>onNew?onNew():setPage('sessions')} className="mt-1 text-[13.5px] font-medium text-brand hover:underline">{t("Lancer une analyse →")}</button>
              </div>}
          </section>
          <section className={`${card} overflow-hidden`}>
            {sectionHead("État de la plateforme", <span className="text-[12.5px] text-subtle">{t("Détail")}</span>)}
            <div className="grid grid-cols-1 sm:grid-cols-2">
              {detail.map(([k,n,d,raw])=>{ const tone = homeTone(k,raw); return (
                <div key={k} className="px-5 h-14 flex items-center gap-2.5 border-b border-border-subtle sm:odd:border-r">
                  <span title={t(HOME_TONE_LABEL[tone])} aria-label={t(HOME_TONE_LABEL[tone])} className="w-2.5 h-2.5 rounded-full shrink-0" style={{background:HOME_TONE[tone]}}/>
                  <div className="min-w-0"><div className="text-[14px] text-foreground truncate">{t(n)}</div><div className="text-[12.5px] text-subtle truncate">{t(d)}</div></div>
                  <span title={`event_id=${available(m?.event_id)} · seq=${available(m?.seq)}`} className="ml-auto text-[15px] font-semibold tabular-nums text-foreground">{available(raw)}</span>
                </div>); })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/* ---------------- PROBE MANAGER : liste des sondes, puis fiche détaillée ---------------- */
const PROBE_TABS = ['Général','Live Capture','Stockage et ingestion','Actions'];

function ProbeDetails({ node, onBack }) {
  const { demo } = usePolarisMode();
  const health = useHealth();
  const metrics = useMetrics(); const safety = useStorageSafety();
  const resources = useProbeResources(node.id ?? node.n);
  const runtime = useInterfaceRuntime();
  const [tab,setTab] = useState(PROBE_TABS[0]);
  const [target,setTarget] = useState(''); const [actionError,setActionError] = useState('');
  const capture = useCaptureAction();
  const doCapture = (action,id) => { if ((action==='start'||action==='stop') && !window.confirm('Confirmer cette action de capture ?')) return; capture.mutate({action,id,target},{onError:e=>setActionError(e.message)}); };
  const failure = (query,path) => query.isError ? `GET /api/v1${path} → ${query.error?.status ? `HTTP ${query.error.status}` : 'erreur réseau'}` : null;
  const raw = node.raw ?? {};
  const lifecycle = available(raw.lifecycle_state ?? raw.lifecycle ?? raw.state ?? raw.probe_state);
  const captureState = available(raw.capture_state ?? metrics.data?.data?.capture_state ?? health.data?.data?.capture_state);
  const storage = safety.data?.data ?? {}, filesystem = storage.filesystem ?? {};
  const freePercent = typeof storage.free_percent==='number' ? storage.free_percent : typeof filesystem.usage_percent==='number' ? Math.max(0,100-filesystem.usage_percent) : null;
  const diskAvailable = freePercent==null && filesystem.available_bytes==null ? null : `${freePercent==null?'—':freePercent.toFixed(2)+' %'} · ${fmtBytes(filesystem.available_bytes)} libres`;
  const online = node.st==='ok' || node.st==='warn';
  const ifaceRows = (() => {
    const scoped = records(resources.probeInterfaces.data?.data,'interfaces'), global = records(resources.interfaces.data?.data,'interfaces');
    const base = [...new Map([...global,...scoped].map(x => [String(x.name ?? x.interface ?? '—'), { ...global.find(g => String(g.name ?? g.interface ?? '—') === String(x.name ?? x.interface ?? '—')), ...x }])).values()];
    const rt = records(runtime.data?.data,'interfaces');
    return base.map(x => {
      const name = String(x.name ?? x.interface ?? '—');
      const r = rt.find(y => String(y.interface ?? y.name ?? '') === name) ?? {};
      return { name, protocol: x.protocol ?? r.protocol ?? null, source: x.device ?? x.bridge ?? r.device ?? x.capture_point ?? null,
               bpf: x.bpf_filter ?? x.filter ?? r.bpf_filter ?? null, active: typeof r.active==='boolean' ? r.active : null };
    });
  })();
  const captures = records(resources.captures.data?.data,'captures');
  const running = captures.find(c => ['CAPTURING','STARTING','RUNNING'].includes(String(c.state ?? c.status ?? '').toUpperCase())
    && String(c.probe_id ?? c.probe ?? c.node ?? '') === String(node.id ?? node.n));
  const row = (label,value) => <div className="flex justify-between gap-4 border-b border-border-subtle py-1.5 last:border-0"><span className="text-muted-foreground">{label}</span><span className="font-mono text-[12px] text-foreground text-right truncate" title={String(value)}>{value}</span></div>;
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 flex-wrap">
        <button type="button" onClick={onBack} className="h-8 px-3 rounded-md border border-border bg-card text-[12.5px] text-ink-2 hover:bg-surface-2">← Sondes</button>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="font-mono text-[15px] font-semibold text-foreground truncate">{node.n}</h2>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-2"><Dot st={node.st}/>{online ? 'En ligne' : 'Hors ligne'}</span>
          </div>
          <div className="text-[11.5px] text-subtle mt-0.5">{available(node.role)} · {available(node.info)} · ID {available(node.id ?? node.n)}</div>
        </div>
      </div>
      <div role="tablist" aria-label="Fiche sonde" className="flex gap-1 border-b border-border overflow-x-auto scroll-thin">
        {PROBE_TABS.map(x => <button key={x} role="tab" aria-selected={tab===x} onClick={()=>setTab(x)} className={`relative shrink-0 h-10 px-3 text-[13px] ${tab===x?'text-foreground font-semibold':'text-muted-foreground hover:text-foreground'}`}>{x}{tab===x && <span className="absolute inset-x-3 bottom-0 h-[2px] bg-[var(--app-accent)]"/>}</button>)}
      </div>
      <div role="tabpanel" aria-label={tab} className="space-y-5">
        {tab==='Général' && <>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card title="Identité et état">
            <div className="p-4 text-[12.5px]">
              {row('Nom',available(node.n))}{row('ID',available(node.id ?? node.n))}{row('Type',available(node.role))}{row('Hôte',available(node.info))}
              {row('Version logicielle',`${available(node.ver)}${node.exp && String(node.ver).includes(node.exp) ? ' · ✓ attendue' : ''}`)}
              {row('État',online ? 'En ligne' : 'Hors ligne')}{row('Dernier battement',available(node.seen))}
              {row('État du cycle de vie',lifecycle)}{row('État de capture',captureState)}
            </div>
            {!demo && (resources.probe.isError || health.isError) && <div className="px-4 pb-4">{failure(resources.probe,'/probes/'+String(node.id ?? node.n)) ?? failure(health,'/health')}</div>}
          </Card>
          <Card title="Télémétrie de la sonde">
            <div className="p-4 space-y-3 text-[12.5px]">
              <div className="flex items-center justify-between gap-4"><span className="text-muted-foreground">CPU</span>{node.cpu==null ? <span className="text-faint">—</span> : <Bar v={Math.round(node.cpu)}/>}</div>
              <div className="flex items-center justify-between gap-4"><span className="text-muted-foreground">RAM</span>{node.memoryBytes==null ? <span className="text-faint">—</span> : <span className="font-mono text-[12px]">{fmtBytes(node.memoryBytes)}<span className="text-subtle"> · anon {fmtBytes(node.memoryAnonBytes)} · file {fmtBytes(node.memoryFileBytes)}</span></span>}</div>
              <div className="flex items-center justify-between gap-4"><span className="text-muted-foreground">Disque</span>{node.disk==null ? <span className="text-faint">—</span> : <div className="flex items-center gap-2"><Bar v={Math.round(node.disk)} warn={95} crit={99}/><span className="text-[11px] text-subtle">{fmtBytes(node.diskFreeBytes)} libres · seuils 95 / 99 %</span></div>}</div>
              <div className="pt-1 border-t border-border-subtle">{row('Disque disponible (plateforme)',available(diskAvailable))}{row('Segments ingérés',available(metrics.data?.data?.segments_ingested))}{row('Échecs ingestion',available(metrics.data?.data?.ingestion_failures))}</div>
            </div>
            {(safety.isError || metrics.isError) && <div className="px-4 pb-4">{failure(safety,'/storage/safety') ?? failure(metrics,'/metrics')}</div>}
          </Card>
        </div>
        <Card title="Interfaces et points de capture">
          <table className="w-full text-[12.5px]"><thead><tr>{['Interface','Protocole','Source de capture','Filtre BPF','Disponibilité'].map(h=><th key={h} className="h-8 px-4 text-left font-medium text-muted-foreground bg-surface-2 border-b border-border-subtle">{h}</th>)}</tr></thead>
            <tbody>{ifaceRows.map(x=><tr key={x.name} className="hover:bg-surface-2"><td className="h-10 px-4 border-b border-border-subtle"><InterfaceBadge name={x.name} protocol={x.protocol}/></td><td className="px-4 border-b border-border-subtle text-[12px] text-ink-2">{available(x.protocol)}</td><td className="px-4 border-b border-border-subtle"><TechnicalValue value={x.source}/></td><td className="px-4 border-b border-border-subtle"><BpfFilterDisplay filter={x.bpf}/></td>
              <td className="px-4 border-b border-border-subtle"><AvailabilityStatus active={x.active}/></td></tr>)}
              {!ifaceRows.length && <tr><td colSpan="5" className="p-4 text-subtle">{resources.probeInterfaces.isPending || resources.interfaces.isPending ? 'Connexion POLARIS…' : 'Aucune interface renvoyée par /probes/{id}/interfaces ni /interfaces'}</td></tr>}
            </tbody></table>
          <div className="px-4 py-3 text-[11.5px] text-subtle">{ifaceRows.length ? (records(resources.probeInterfaces.data?.data,'interfaces').length ? 'Liste fournie par /probes/{id}/interfaces · disponibilité par /interfaces/runtime.' : 'Liste fournie par /interfaces · disponibilité par /interfaces/runtime.') : (failure(resources.probeInterfaces,'/probes/'+String(node.id ?? node.n)+'/interfaces') ?? failure(resources.interfaces,'/interfaces'))}</div>
        </Card>
        </>}
        {tab==='Live Capture' && <LiveCapture probe={node}/>}
        {tab==='Stockage et ingestion' && <Card title="Stockage et ingestion">
          <div className="p-4 space-y-3 text-[12.5px]">{[['Disque disponible',diskAvailable],['Segments ingérés',metrics.data?.data?.segments_ingested],['Échecs ingestion',metrics.data?.data?.ingestion_failures],['Segments en attente',metrics.data?.data?.pending_segments],['Segments ouverts',metrics.data?.data?.open_segments]].map(([label,value])=><div key={label} className="flex justify-between border-b border-border-subtle py-1.5 last:border-0"><span className="text-muted-foreground">{label}</span><span className="font-mono text-[12px]">{available(value)}</span></div>)}</div>
          {(safety.isError || metrics.isError) && <div className="px-4 pb-4 text-danger">{failure(safety,'/storage/safety') ?? failure(metrics,'/metrics')}</div>}
          <div className="px-4 py-3 text-[11.5px] text-subtle">Endpoints plateforme : /storage/safety et /metrics.</div>
        </Card>}
        {tab==='Actions' && <Card title="Actions sur la sonde">
          <div className="p-4 space-y-4 text-[12.5px]">
            <div className="space-y-2">
              <Lbl>Capture</Lbl>
              <div className="flex items-center gap-2 flex-wrap">
                <input aria-label="Cible de capture" value={target} onChange={e=>setTarget(e.target.value)} placeholder="Cible de capture" className="h-8 px-3 border border-border rounded-md text-[12.5px]"/>
                <button type="button" onClick={()=>doCapture('validate')} className="h-8 px-3 rounded-md border border-border bg-card text-[12.5px] text-ink-2">Valider la capture</button>
                <button type="button" onClick={()=>doCapture('start')} className="h-8 px-3 rounded-md bg-[var(--app-accent)] text-white text-[12.5px] font-medium">Démarrer la capture</button>
                <button type="button" onClick={()=>doCapture('stop',running?.id ?? running?.capture_id)} className="h-8 px-3 rounded-md border border-danger-line bg-card text-[12.5px] text-danger">Arrêter la capture</button>
              </div>
              {actionError && <div role="alert" className="text-[12px] text-danger">{actionError}</div>}
            </div>
            {demo && <div><Lbl>Cycle de vie</Lbl><div className="text-[12px] text-subtle">Données de démo</div></div>}
          </div>
        </Card>}
      </div>
      <div className="text-[11.5px] text-subtle">{demo ? 'Données de démo' : 'POLARIS'}</div>
    </div>
  );
}

function Nodes({ initialOpen = null } = {}) {
  const { demo } = usePolarisMode(); const probes = useProbes();
  const metrics = useMetrics(); const safety = useStorageSafety(); const version = useVersion();
  const [open,setOpen] = useState(initialOpen);
  const [registering,setRegistering] = useState(false);
  const [menu,setMenu] = useState(null);
  const [managing,setManaging] = useState(null);
  const raw = records(probes.data?.data, 'probes');
  const nodes = raw.map((n,i)=>({ ...(demo ? n : toLegacyProbe(n,i,metrics.data?.data,safety.data?.data,version.data?.data?.backend_api)), raw:n }));
  const current = open==null ? null : nodes.find(n=>n.n===open) ?? null;
  const failure = (query,path) => query.isError ? `GET /api/v1${path} → ${query.error?.status ? `HTTP ${query.error.status}` : 'erreur réseau'}` : null;
  if (current) return <ProbeDetails node={current} onBack={()=>setOpen(null)}/>;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <div className="text-[13px] text-muted-foreground">{failure(probes,'/probes') ?? `${nodes.length} sondes enregistrées · POLARIS`}</div>
        <button type="button" onClick={()=>setRegistering(true)} className="h-8 px-3 rounded-md bg-[var(--app-accent)] text-white text-[12px] font-medium">Ajouter une sonde</button>
      </div>
      <Card title="Sondes">
        <table className="w-full text-[12.5px]">
          <thead><tr>{['Sonde','Rôle','État','Version servie','CPU','Mémoire','Disque','Dernier contact',''].map(h=><th key={h} className="h-8 px-4 text-left font-medium text-muted-foreground bg-surface-2 border-b border-border-subtle">{h}</th>)}</tr></thead>
          <tbody>
            {nodes.map(n => (
              <tr key={n.n} onClick={()=>setOpen(n.n)} className="cursor-pointer hover:bg-surface-2">
                <td className="h-11 px-4 border-b border-border-subtle"><div className="font-mono text-[12px] text-foreground">{n.n}</div><div className="text-[11.5px] text-subtle">{n.info}</div><InterfaceStrip names={n.interfaces ?? n.connected_interfaces}/></td>
                <td className="px-4 border-b border-border-subtle text-ink-2">{n.role}</td>
                <td className="px-4 border-b border-border-subtle"><span className="inline-flex items-center gap-1.5"><Dot st={n.st}/>{n.st==='ok'?'Opérationnel':n.st==='warn'?'Vigilance':'—'}</span></td>
                <td className="px-4 border-b border-border-subtle"><span className="font-mono text-[11.5px]">{n.ver}</span>{n.exp && n.ver.includes(n.exp) && <span className="ml-1.5 text-[11px] text-success">✓ attendue</span>}</td>
                <td className="px-4 border-b border-border-subtle">{n.cpu==null?<span className="text-faint">—</span>:<Bar v={Math.round(n.cpu)}/>}</td>
                <td className="px-4 border-b border-border-subtle">{n.memoryBytes==null?<span className="text-faint">—</span>:<div><div className="font-mono text-[11.5px]">{fmtBytes(n.memoryBytes)}</div><div className="text-[11px] text-subtle mt-0.5">anon {fmtBytes(n.memoryAnonBytes)} · file {fmtBytes(n.memoryFileBytes)}</div></div>}</td>
                <td className="px-4 border-b border-border-subtle">{n.disk==null?<span className="text-faint">—</span>:<div><Bar v={Math.round(n.disk)} warn={95} crit={99}/><div className="text-[11px] text-subtle mt-0.5">{fmtBytes(n.diskFreeBytes)} libres · seuils 95 / 99 %</div></div>}</td>
                <td className="px-4 border-b border-border-subtle text-muted-foreground">{n.seen}</td>
                <td className="relative px-4 border-b border-border-subtle text-right">{demo && <><button type="button" aria-label={`Actions ${n.n}`} onClick={event=>{event.stopPropagation();setMenu(menu===n.n?null:n.n);}} className="h-8 w-8 rounded-md text-[18px] leading-none hover:bg-muted">⋯</button>{menu===n.n&&<><button type="button" aria-label="Fermer le menu" onClick={event=>{event.stopPropagation();setMenu(null);}} className="fixed inset-0 z-40 cursor-default"/><div className="absolute right-3 top-9 z-50 w-52 rounded-md border border-border bg-card py-1 text-left shadow-lg"><button type="button" onClick={event=>{event.stopPropagation();setOpen(n.n);setMenu(null);}} className="w-full px-3 py-2 text-[12.5px] hover:bg-surface-2">Détails</button><button type="button" onClick={event=>{event.stopPropagation();setManaging({mode:'edit',node:n});setMenu(null);}} className="w-full px-3 py-2 text-[12.5px] hover:bg-surface-2">Modifier</button><button type="button" onClick={event=>{event.stopPropagation();setManaging({mode:'software',node:n});setMenu(null);}} className="w-full px-3 py-2 text-[12.5px] hover:bg-surface-2">Mettre à jour le logiciel</button><div className="my-1 border-t border-border"/><button type="button" onClick={event=>{event.stopPropagation();setManaging({mode:'delete',node:n});setMenu(null);}} className="w-full px-3 py-2 text-[12.5px] text-danger hover:bg-danger-soft">Supprimer</button></div></>}</>}</td>
              </tr>
            ))}
            {!nodes.length && <tr><td colSpan="9" className="px-4 py-8 text-center text-subtle">{probes.isPending ? 'Connexion au Node Manager…' : failure(probes,'/probes') ? `${failure(probes,'/probes')} · nouvelle tentative dans 5 s` : 'Aucune sonde renvoyée par /probes'}</td></tr>}
          </tbody>
        </table>
      </Card>
      {registering && <ProbeRegistration backendVersion={version.data?.data?.backend_api} onClose={()=>setRegistering(false)}/>}
      {managing && <ProbeManagement mode={managing.mode} node={managing.node} onClose={()=>setManaging(null)}/>}
      <div className="text-[11.5px] text-subtle">{demo ? "Données de démo" : "POLARIS"}</div>
    </div>
  );
}

const STARTERS = [
  ['Échecs du dernier run','Toutes les sessions en échec, triées par capture',[['Résultat','Échec']]],
  ['PDU Session 5G','Établissements de session de données en 5G SA',[['Procédure','PDU Session'],['RAT','5G SA']]],
  ['Attach LTE','Attachements 4G et bearers par défaut',[['Procédure','Attach'],['RAT','LTE']]],
  ['Plan de contrôle N4','Sessions avec échanges PFCP',[['Interface','N4']]],
];

const matchQ = (s,conds,join) => { const r = conds.map(c=>c[2]==='≠'?!test(s,c):test(s,c)); return join==='OU' ? (r.length===0 || r.some(Boolean)) : r.every(Boolean); };
const TPLS = [['Trace','Toutes les sessions d’un UE'],['Parcourir','Une ligne par session'],['Inspecter','Une ligne par message'],['Capture','Extrait pcap d’une session']];
const SCOPES = ['Run 5G #482','lte-run-976bd44b','Captures c41 → c43','Fenêtre horaire'];
const GROUPS = ['Aucun','Procédure','Résultat','Cause','Cellule','UE'];
const mkDraft = (o={}) => ({tpl:'Parcourir',scope:'',conds:[],join:'ET',group:'Aucun',name:'',rat:'5G SA',nodes:[],periodMode:'period',period:'1 h',timeAnchorMs:Date.now(),interfaces:[],variableColumns:[...CATALOG_DEFAULT_KEYS],customColumns:[],...o});

// Page « Requêtes » v2 (simulation) : les actions d'abord, la recherche dans la liste qu'elle filtre,
// et une ligne enregistrée peut être lancée, modifiée, mise en favori ou supprimée.
function savedScope(query,lang='fr') {
  const draft = query.draft;
  const rat = draft?.rat ?? query.c.find(condition=>condition[0]==='RAT')?.[1] ?? null;
  if(!draft) return [rat,query.p||null];
  const L = (fr,en) => lang==='en'?en:fr;
  const periods = {
    'personnalisée':L('période personnalisée','custom period'),
    '24 h':L('24 dernières heures','last 24 hours'),
    '15 min':L('15 dernières minutes','last 15 minutes'),
  };
  return [rat,draft.periodMode==='run' ? draft.scope||L('run non choisi','no run selected')
    : periods[draft.period] ?? L('dernière heure','last hour')];
}
function savedConditionPresentation(condition) {
  const [type,rawValue,operator,iface,,path,protocol,values] = condition;
  const identity = ['IMSI','TMSI','S-TMSI','M-TMSI','IMEI','MSISDN'].includes(type);
  const parameter = type==='Paramètre'&&path;
  const context = (parameter||type==='Message')&&iface ? interfaceProtocolLabel(iface,protocol) : '';
  const value = identity&&rawValue!=='masqué'&&String(rawValue).length>4 ? '••••'+String(rawValue).slice(-4)
    : parameter ? String(values).split(' | ').join(' ou ')
    : rawValue;
  return {field:context?`${context} · ${parameter?path:type}`:parameter?path:type,value,op:operator==='dans'?'∈':operator||'='};
}
const savedCondBadge = (condition,key) => <ConditionBadge key={key} {...savedConditionPresentation(condition)}/>;
const savedConditionSummary = condition => {
  const {field,op,value} = savedConditionPresentation(condition);
  return `${field} ${op} ${field==='Interface'?interfaceProtocolLabel(value):value}`;
};

const QUERY_SIDEBAR_WIDTH = 260;
const QUERY_FILTERS = [
  ['all','Toutes les requêtes','All queries',Layers],
  ['fav','Favoris','Favorites',Star],
  ['system','Requêtes système','System queries',Server],
  ['my','Mes requêtes','My queries',UserRound],
  ['shared','Requêtes partagées','Shared queries',UsersRound],
];
const QUERY_COLUMNS = [
  {key:'fav',fr:'Favori',en:'Favorite',width:44},
  {key:'n',fr:'Nom',en:'Name',width:290,min:170,sort:true},
  {key:'o',fr:'Propriétaire',en:'Owner',width:146,min:115,sort:true},
  {key:'t',fr:'Technologie',en:'Technology',width:104,min:88,sort:true},
  {key:'period',fr:'Période',en:'Period',width:140,min:105},
  {key:'conditions',fr:'Conditions',en:'Conditions'},
  {key:'last',fr:'Dernière exécution',en:'Last execution',width:166,min:125},
  {key:'r',fr:'Résultats',en:'Results',width:94,min:78,sort:true},
  {key:'actions',fr:'Actions',en:'Actions',width:150},
];
const dateOfExecution = value => {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};
function queryResultCount(value) {
  const count = typeof value==='string'&&/^\d+$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(count)&&count>=0 ? count : null;
}
const queryKey = query => `${query.sys?'system':'saved'}:${query.n}`;

function QueryResizeHandle({label,value,min,max,onChange,onReset,className=''}) {
  const pointer = useRef(null);
  const resize = next => onChange(Math.min(max,Math.max(min,next)));
  return <div role="separator" aria-orientation="vertical" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={min} aria-valuemax={max}
    tabIndex={0} className={`query-resize-handle ${className}`}
    onPointerDown={event=>{
      if(event.button!==0) return;
      event.preventDefault();
      pointer.current = {x:event.clientX,width:value};
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event=>{if(pointer.current) resize(pointer.current.width+event.clientX-pointer.current.x);}}
    onLostPointerCapture={()=>{pointer.current=null;}}
    onDoubleClick={onReset}
    onKeyDown={event=>{
      if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight') return;
      event.preventDefault();
      resize(value+(event.key==='ArrowRight'?12:-12));
    }}/>
}

function QueryLibrary({saved,system=[],onNew,onOpen,onRun,onEdit,onToggleFav,onDelete,onTogglePub,onDuplicate,onRename,user,flt:fltProp,setFlt:setFltProp,onDisplayAll,executing=null,lang}) {
  const L = (fr,en) => lang==='en'?en:fr;
  const [q,setQ] = useState('');
  const [catLocal,setCatLocal] = useState('all');
  const legacy = {Toutes:'all','Mes requêtes':'my',Publiques:'shared',Favoris:'fav'};
  const cat = legacy[fltProp] ?? fltProp ?? catLocal;
  const setCat = setFltProp ?? setCatLocal;
  const [side,setSide] = useLibStore('polaris-query-side',true);
  const [storedSideWidth,setSideW] = useLibStore('polaris-query-sidew',QUERY_SIDEBAR_WIDTH);
  const sideW = Number.isFinite(storedSideWidth) ? Math.min(420,Math.max(200,storedSideWidth)) : QUERY_SIDEBAR_WIDTH;
  const [widths,setWidths] = useLibStore('polaris-query-column-widths', {});
  const [open,setOpen] = useState({system:true,my:true,shared:true});
  const [sel,setSel] = useState(null);
  const [menu,setMenu] = useState(null);
  const [modal,setModal] = useState(null);
  const [sort,setSort] = useState(['',1]);
  const mine = x => !x.sys && (!user || x.owner===user.id);
  const everything = [...system,...saved];
  const cats = {all:everything,fav:everything.filter(x=>x.fav),system,my:saved.filter(mine),shared:saved.filter(x=>!mine(x))};
  const needle = q.trim().toLowerCase();
  const match = x => !needle || [x.n,x.desc,x.sys?L('Système','System'):mine(x)?L('Vous','You'):userName(x.owner),...x.c.map(c=>[c.join(' '),c[0]==='Interface'?interfaceProtocolLabel(c[1]):interfaceProtocolLabel(c[3],c[6])].join(' ')),...savedScope(x,lang)].join(' ').toLowerCase().includes(needle);
  const val = (x,k) => k==='n'?x.n.toLowerCase():k==='o'?(x.sys?'0':mine(x)?'1':userName(x.owner)):k==='t'?(savedScope(x)[0]||''):k==='r'?(queryResultCount(x.r)??-1):'';
  const base = cats[cat] ?? everything;
  const list = base.filter(match).sort((a,b)=>sort[0]?(val(a,sort[0])>val(b,sort[0])?1:val(a,sort[0])<val(b,sort[0])?-1:0)*sort[1]:0);
  const [,frTitle,enTitle] = QUERY_FILTERS.find(([key])=>key===cat) ?? QUERY_FILTERS[0];
  const title = L(frTitle,enTitle);
  const run = x => {
    if(executing!==null) return;
    if(x.all) onDisplayAll?.();
    else (onRun||onOpen)(x);
  };
  const edit = x => (onEdit||onOpen)(x);
  const dup = x => x.sys
    ? onNew(mkDraft({tpl:'Parcourir',conds:x.c.map(y=>[y[0],y[1],'=']),name:x.n+L(' (copie)',' (copy)')}),x.n+L(' (copie)',' (copy)'))
    : (onDuplicate||edit)(x);
  const actions = x => {
    const own = mine(x);
    return [
      own&&(onEdit||onOpen)&&[L('Modifier','Edit'),()=>edit(x)],
      own&&onRename&&[L('Renommer','Rename'),()=>setModal({k:'rename',x,name:x.n})],
      [L('Dupliquer','Duplicate'),()=>dup(x)],
      own&&onTogglePub&&[x.pub?L('Rendre privée','Make private'):L('Partager (rendre publique)','Share publicly'),()=>onTogglePub(x)],
      [L('Exporter (JSON)','Export (JSON)'),()=>setModal({k:'export',x})],
      own&&onDelete&&[L('Supprimer','Delete'),()=>setModal({k:'delete',x}),true],
    ];
  };
  const sideRow = active => `query-nav-row ${active?'query-nav-active':''}`;
  const search = <div className="query-library-search">
    <Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true"/>
    <input value={q} onChange={event=>setQ(event.target.value)} placeholder={L('Rechercher…','Search…')}
      aria-label={L('Rechercher une requête','Search queries')} className="w-full min-w-0 bg-transparent outline-none"/>
    {q&&<button type="button" onClick={()=>setQ('')} aria-label={L('Effacer la recherche','Clear search')} className="query-icon-button"><X className="size-3.5"/></button>}
  </div>;
  const empty = needle ? L(`Aucune requête ne correspond à « ${q.trim()} ».`,`No queries match “${q.trim()}”.`) : ({
    my:L('Aucune requête personnelle.','No personal queries.'),
    shared:L('Aucune requête partagée avec vous.','No queries shared with you.'),
    fav:L('Aucune requête favorite.','No favorite queries.'),
  }[cat] ?? L('Aucune requête.','No queries.'));
  const widthOf = column => column.min&&Number.isFinite(widths?.[column.key]) ? Math.min(640,Math.max(column.min,widths[column.key])) : column.width;
  const tableMinWidth = QUERY_COLUMNS.reduce((sum,column)=>sum+(widthOf(column)??200),0);
  const recordFormat = new Intl.DateTimeFormat(lang==='en'?'en-GB':'fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'UTC'});
  const numberFormat = new Intl.NumberFormat(lang==='en'?'en-GB':'fr-FR');
  const loadingAll = executing==='all';

  return <div className="query-library flex flex-1 min-h-0 min-w-0">
    {side&&<>
      <aside aria-label={L('Bibliothèque de requêtes','Query library')} style={{width:sideW}} className="query-sidebar">
        <div className="flex items-center gap-1.5 px-2.5 py-2.5">
          {search}
          <button type="button" onClick={()=>setSide(false)} title={L('Masquer la bibliothèque','Hide query library')} aria-label={L('Masquer la bibliothèque','Hide query library')} className="query-icon-button"><PanelLeftClose className="size-4"/></button>
        </div>
        <nav aria-label={L('Catégories de requêtes','Query categories')} className="min-h-0 flex-1 overflow-auto scroll-thin px-2 pb-3">
          {QUERY_FILTERS.map(([key,fr,en,Icon])=>{
            const label=L(fr,en);
            const expandable=key!=='all'&&key!=='fav';
            const items=expandable?cats[key].filter(match):cats[key];
            return <div key={key} className={key==='system'?'mt-2 border-t border-border pt-2':undefined}>
              <div className={sideRow(cat===key)}>
                {expandable?<button type="button" aria-expanded={open[key]} aria-label={open[key]?L(`Replier ${label}`,`Collapse ${label}`):L(`Déplier ${label}`,`Expand ${label}`)}
                  onClick={()=>setOpen(current=>({...current,[key]:!current[key]}))} className="query-sidebar-chevron">{open[key]?<ChevronDown className="size-3.5"/>:<ChevronRight className="size-3.5"/>}</button>:<span className="w-5 shrink-0"/>}
                <button type="button" aria-current={cat===key?'true':undefined} onClick={()=>setCat(key)} className="query-category-button">
                  <Icon className="size-3.5 shrink-0 opacity-80" aria-hidden="true"/><span className="truncate">{label}</span>
                  <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">{items.length}</span>
                </button>
              </div>
              {expandable&&open[key]&&items.map(x=><button type="button" key={queryKey(x)} onClick={()=>{setCat(key);setSel(queryKey(x));}} onDoubleClick={()=>run(x)} title={x.n}
                className={`${sideRow(cat===key&&sel===queryKey(x))} query-sidebar-item`}>
                <span className="min-w-0 flex-1 truncate">{x.n}</span>{x.fav&&<Star className="size-3 shrink-0 fill-current text-brand" aria-hidden="true"/>}
              </button>)}
              {expandable&&open[key]&&!items.length&&<p className="query-sidebar-item my-0 py-1 text-[11.5px] text-muted-foreground">{L('Aucune requête','No queries')}</p>}
            </div>;
          })}
        </nav>
      </aside>
      <QueryResizeHandle label={L('Largeur de la bibliothèque','Query library width')} value={sideW} min={200} max={420}
        onChange={setSideW} onReset={()=>setSideW(QUERY_SIDEBAR_WIDTH)} className="query-sidebar-resize"/>
    </>}
    <section aria-label={title} className="query-workspace">
      <div className="query-toolbar">
        {!side&&<button type="button" onClick={()=>setSide(true)} title={L('Afficher la bibliothèque','Show query library')} aria-label={L('Afficher la bibliothèque','Show query library')} className="query-icon-button"><PanelLeftOpen className="size-4"/></button>}
        <h2 className="text-[14px] font-semibold whitespace-nowrap">{title}</h2>
        <span className="text-[12px] text-muted-foreground tabular-nums whitespace-nowrap">{list.length}{needle?` / ${base.length}`:''} {L(list.length===1?'requête':'requêtes',list.length===1?'query':'queries')}</span>
        {!side&&<div className="min-w-[155px] w-[235px]">{search}</div>}
        <div className="ml-auto flex items-center gap-2">
          {onDisplayAll&&<button type="button" onClick={onDisplayAll} disabled={executing!==null} className={libBtn}>{loadingAll?L('Chargement…','Loading…'):L('Afficher toutes les sessions','Show all sessions')}</button>}
          <button type="button" onClick={()=>onNew()} className={`${libBtnP} query-primary`}><Plus className="size-3.5" aria-hidden="true"/>{L('Nouvelle requête','New query')}</button>
        </div>
      </div>
      <div className="query-table-scroll scroll-thin">
        <table className="query-table" style={{minWidth:tableMinWidth}}>
          <colgroup>{QUERY_COLUMNS.map(column=><col key={column.key} style={{width:widthOf(column)}}/>)}</colgroup>
          <thead><tr>{QUERY_COLUMNS.map(column=>{
            const label=L(column.fr,column.en);
            const sorted=sort[0]===column.key;
            return <th scope="col" key={column.key} aria-sort={column.sort?(sorted?(sort[1]>0?'ascending':'descending'):'none'):undefined}
              className={column.key==='r'?'text-right':column.key==='fav'?'text-center':''}>
              {column.key==='fav'?<><Star className="mx-auto size-3.5 text-muted-foreground" aria-hidden="true"/><span className="sr-only">{label}</span></>:
                column.sort?<button type="button" className="query-header-button" onClick={()=>setSort(current=>[column.key,current[0]===column.key?-current[1]:1])}>{label}{sorted&&(sort[1]>0?' ↑':' ↓')}</button>:label}
              {column.min&&<QueryResizeHandle label={L(`Largeur de la colonne ${label}`,`${label} column width`)} value={widthOf(column)} min={column.min} max={640}
                onChange={value=>setWidths(current=>({...current,[column.key]:value}))} onReset={()=>setWidths(current=>({...current,[column.key]:column.width}))} className="query-column-resize"/>}
            </th>;
          })}</tr></thead>
          <tbody>
            {list.map(x=>{
              const [rat,period] = savedScope(x,lang);
              const conditions = x.c.filter(y=>y[0]!=='RAT');
              const key = queryKey(x);
              const running = executing===(x.all?'all':key);
              const OwnerIcon = x.sys?Server:mine(x)?UserRound:UsersRound;
              const recorded = dateOfExecution(x.last);
              const legacyTime = typeof x.last==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.last);
              const count = queryResultCount(x.r);
              const owner = x.sys?L('Système','System'):mine(x)?L('Vous','You'):userName(x.owner);
              const visibility = x.pub?L('Partagée','Shared'):L('Privée','Private');
              return <tr key={key} aria-selected={sel===key} aria-busy={running||undefined} onClick={()=>setSel(key)} onDoubleClick={()=>run(x)}>
                <td><button type="button" disabled={!onToggleFav} onClick={event=>{event.stopPropagation();onToggleFav?.(x);}} aria-pressed={!!x.fav}
                  aria-label={x.fav?L(`Retirer « ${x.n} » des favoris`,`Remove “${x.n}” from favorites`):L(`Ajouter « ${x.n} » aux favoris`,`Add “${x.n}” to favorites`)}
                  title={x.fav?L('Retirer des favoris','Remove from favorites'):L('Ajouter aux favoris','Add to favorites')} className={`query-icon-button mx-auto ${x.fav?'text-brand':'text-muted-foreground'}`}>
                  <Star className={`size-4 ${x.fav?'fill-current':''}`} aria-hidden="true"/>
                </button></td>
                <td><span className="query-name" title={x.n}>{x.n}</span>{x.desc&&<span className="query-description" title={x.desc}>{x.desc}</span>}</td>
                <td><span className="query-owner" title={owner}><OwnerIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true"/><span className="truncate">{owner}</span></span>
                  {!x.sys&&<span className="query-visibility">{visibility}</span>}</td>
                <td>{rat?<span className="polaris-cond query-technology" data-cond={conditionTone('RAT',rat)}>{rat}</span>:<span className="text-muted-foreground">{L('Toutes','All')}</span>}</td>
                <td className="query-secondary"><span className="block truncate" title={period||undefined}>{period||'—'}</span></td>
                <td>{conditions.length?<span className="query-conditions">{conditions.slice(0,7).map(savedCondBadge)}{conditions.length>7&&<span className="query-condition-overflow"
                  title={conditions.map(savedConditionSummary).join('\n')} aria-label={conditions.map(savedConditionSummary).join(', ')}>+{conditions.length-7}</span>}</span>:<span className="query-secondary">{L('Toutes les sessions','All sessions')}</span>}</td>
                <td className="query-secondary whitespace-nowrap tabular-nums">{recorded?<time dateTime={recorded.toISOString()} title={recorded.toISOString()}>{recordFormat.format(recorded)} UTC</time>:legacyTime?x.last:'—'}</td>
                <td className={`text-right tabular-nums font-medium ${!count?'text-muted-foreground':''}`}>{count===null?'—':numberFormat.format(count)}</td>
                <td onClick={event=>event.stopPropagation()} onDoubleClick={event=>event.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1 relative whitespace-nowrap">
                    <button type="button" onClick={()=>run(x)} disabled={executing!==null} className="query-run query-primary" aria-busy={running||undefined} title={L('Exécuter et ouvrir dans un onglet','Run and open in a tab')}>
                      {running?<LoaderCircle className="size-3.5 motion-safe:animate-spin" aria-hidden="true"/>:<Play className="size-3.5" aria-hidden="true"/>}
                      {running?L('En cours…','Running…'):L('Exécuter','Run')}
                    </button>
                    <button type="button" onClick={()=>setMenu(menu===key?null:key)} aria-expanded={menu===key} aria-haspopup="menu" aria-label={L(`Actions pour ${x.n}`,`Actions for ${x.n}`)}
                      title={L('Actions','Actions')} className="query-icon-button"><EllipsisVertical className="size-4" aria-hidden="true"/></button>
                    {menu===key&&<LibMenu items={actions(x)} onClose={()=>setMenu(null)}/>}
                  </div>
                </td>
              </tr>;
            })}
            {!list.length&&<tr><td colSpan={QUERY_COLUMNS.length} className="query-empty">{empty}</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
      {modal?.k==='rename' && <LibModal title={L('Renommer la requête','Rename query')} onClose={()=>setModal(null)} footer={<><button className={libBtn} onClick={()=>setModal(null)}>{L('Annuler','Cancel')}</button><button className={libBtnP} disabled={!modal.name.trim()||everything.some(y=>y.n===modal.name.trim()&&y!==modal.x)} onClick={()=>{ onRename(modal.x,modal.name.trim()); setModal(null); }}>{L('Renommer','Rename')}</button></>}><input autoFocus value={modal.name} onChange={e=>setModal({...modal,name:e.target.value})} className={libInp}/>{everything.some(y=>y.n===modal.name.trim()&&y!==modal.x)&&<div className="text-[11.5px] text-warning">{L('Ce nom est déjà utilisé.','That name is already in use.')}</div>}</LibModal>}
      {modal?.k==='export' && <LibModal w={560} title={L(`Exporter « ${modal.x.n} » (JSON)`,`Export “${modal.x.n}” (JSON)`)} onClose={()=>setModal(null)} footer={<button className={libBtnP} onClick={()=>setModal(null)}>{L('Fermer','Close')}</button>}><textarea readOnly onFocus={e=>e.target.select()} value={JSON.stringify({name:modal.x.n,join:modal.x.draft?.join||'ET',rat:savedScope(modal.x)[0],period:savedScope(modal.x)[1],conditions:modal.x.c.map(y=>['IMSI','TMSI','S-TMSI','M-TMSI','IMEI','MSISDN'].includes(y[0])?[y[0],'(identité non exportée)']:y)},null,1)} className="w-full h-[240px] rounded-[5px] border border-border p-2 font-mono text-[11.5px] outline-none"/></LibModal>}
      {modal?.k==='delete' && <LibModal title={L('Supprimer la requête','Delete query')} onClose={()=>setModal(null)} footer={<><button className={libBtn} onClick={()=>setModal(null)}>{L('Annuler','Cancel')}</button><button className="h-[30px] px-3 rounded-[5px] bg-danger text-white text-[12.5px] font-semibold" onClick={()=>{ onDelete(modal.x); setModal(null); }}>{L('Supprimer','Delete')}</button></>}><div className="text-[13px]">{L(`« ${modal.x.n} » sera supprimée. Cette action ne peut pas être annulée.`,`“${modal.x.n}” will be deleted permanently.`)}</div></LibModal>}
  </div>;
}

function QSec({n,title,sub,children}) {
  const [open,setOpen] = useState(true);
  return (
    <section className="polaris-card">
      <button onClick={()=>setOpen(!open)} className="w-full px-5 h-11 flex items-center gap-3 text-left">
        <span className="w-5 h-5 rounded-full bg-muted text-[11px] font-semibold grid place-items-center text-ink-2">{n}</span>
        <span className="text-[13px] font-semibold">{title}</span><span className="text-[11.5px] text-subtle">{sub}</span>
        <I d={ic.chev} c={`w-3.5 h-3.5 ml-auto text-subtle transition ${open?'':'-rotate-90'}`}/>
      </button>
      {open && <div className="px-5 pb-4">{children}</div>}
    </section>
  );
}

function QueryEditor({draft,setDraft,dirty,run,save,cancel,sessionRows=[]}) {
  const { demo } = usePolarisMode(); const datasets = useDatasets(); const causes = useAvailableCauses();
  const scopes = records(datasets.data?.data, 'datasets');
  const fieldList = demo ? FIELDS : [['Message',[]],['Cause',Array.isArray(causes.data?.data) ? causes.data.data.map(x=>typeof x==='string'?x:String(x.cause ?? x.code ?? '—')) : []],['Interface',FIELDS.find(x=>x[0]==='Interface')[1]],['UE',sessionRows.map(x=>x.ue)]];

  const [f,setF] = useState(fieldList[0][0]);
  const [v,setV] = useState(fieldList[0][1][0] || '');
  const [op,setOp] = useState('=');
  const [err,setErr] = useState('');
  const vals = (fieldList.find(x=>x[0]===f)||fieldList[0])[1];
  const up = o => setDraft({...draft,...o});
  const count = sessionRows.filter(s=>matchQ(s,draft.conds,draft.join)).length;
  const idField = x => x==='UE' || x==='IMSI';
  const exec = () => {
    const unsupported = querySupport(draft,demo); if (unsupported) return setErr(unsupported);
    if (draft.tpl==='Trace' && !draft.conds.some(c=>c[0]==='UE')) return setErr('Le gabarit Trace exige une condition UE.');
    setErr(''); run();
  };
  return (
    <div className="flex-1 overflow-auto scroll-thin bg-surface-2">
      <div className="polaris-content-shell px-8 py-6 space-y-3">
        <div className="flex items-end gap-4 pb-1">
          <div><div className="text-[12px] text-muted-foreground">POLARIS Analyzer · Requête</div>
            <input value={draft.name} onChange={e=>up({name:e.target.value})} placeholder="Nouvelle requête" className="text-[24px] font-semibold tracking-[-0.02em] leading-[1.15] text-foreground mt-1 bg-transparent outline-none w-[520px] placeholder:text-foreground"/></div>
          <span className="ml-auto text-[12px] text-muted-foreground">{dirty && <span className="mr-3 inline-flex items-center gap-1.5 text-warning"><span className="w-1.5 h-1.5 rounded-full bg-warning"/>Modifications non enregistrées</span>}Aperçu : <b className="text-foreground tabular-nums">{demo ? count : '—'}</b> sessions</span>
        </div>
        <QSec n={1} title="Gabarit" sub="ce que la requête retourne">
          <div className="grid grid-cols-4 gap-2">{TPLS.map(([x,d]) => <button key={x} onClick={()=>up({tpl:x})} className={`text-left rounded-md border px-3 py-2 transition ${draft.tpl===x?'border-[var(--app-accent)] ring-1 ring-[var(--app-accent)]':'border-border hover:border-border-strong'}`}><div className="text-[13px] font-medium uppercase tracking-wide">{x}</div><div className="text-[11.5px] text-subtle mt-0.5">{d}</div></button>)}</div>
        </QSec>
        <QSec n={2} title="Portée" sub="run, captures ou fenêtre horaire">
          <div className="flex flex-wrap gap-2">{(demo ? SCOPES : scopes.map(x=>String(x.id))).map(x => <button key={x} onClick={()=>up({scope:x})} className={`h-8 px-3 rounded-md border text-[12.5px] ${draft.scope===x?'border-[var(--app-accent)] bg-[var(--app-accent)] text-white':'border-border text-ink-2 hover:border-border-strong'}`}>{x}</button>)}</div>
        </QSec>
        <QSec n={3} title="Conditions" sub="champ, opérateur, valeur">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[12px] text-muted-foreground">Combinaison
              <div className="flex rounded-md border border-border p-[2px]">{['ET','OU'].map(j=><button key={j} onClick={()=>up({join:j})} className={`h-6 px-2.5 rounded-[4px] text-[11.5px] ${draft.join===j?'bg-[var(--app-accent)] text-white font-medium':'text-muted-foreground'}`}>{j}</button>)}</div>
              <span className="text-subtle">· NON via l’opérateur ≠</span></div>
            <div className="flex flex-wrap gap-2 min-h-[32px]">
              {draft.conds.length===0 && <span className="text-[12.5px] text-subtle self-center">Aucune condition : toutes les sessions de la portée.</span>}
              {draft.conds.map((c,i) => <span key={i} className="inline-flex items-center h-8 rounded-md border border-border text-[12.5px] overflow-hidden">{i>0 && <span className="px-2 h-full flex items-center text-[11px] font-semibold text-subtle border-r border-border">{draft.join}</span>}<ConditionBadge field={c[0]} value={c[1]} op={c[2]||'='} size="md" className="rounded-none border-0 pr-0"><button onClick={()=>up({conds:draft.conds.filter((_,j)=>j!==i)})} aria-label="Retirer" className="w-7 h-full grid place-items-center opacity-70 hover:opacity-100 hover:text-danger"><I d={ic.x} c="w-3.5 h-3.5"/></button></ConditionBadge></span>)}
            </div>
            <div className="flex items-center gap-2">
              <select value={f} onChange={e=>{setF(e.target.value); setV(fieldList.find(x=>x[0]===e.target.value)[1][0] || '');}} className="h-8 rounded-md border border-border text-[12.5px] px-2 bg-card">{fieldList.map(x=><option key={x[0]}>{x[0]}</option>)}</select>
              <select value={op} onChange={e=>setOp(e.target.value)} className="h-8 rounded-md border border-border text-[12.5px] px-2 bg-card"><option>=</option><option>≠</option></select>
              <input value={v} onChange={e=>setV(e.target.value)} list="polaris-filter-values" className="h-8 rounded-md border border-border text-[12.5px] px-2 bg-card min-w-[180px]"/><datalist id="polaris-filter-values">{vals.map(x=><option key={x} value={x}/>)}</datalist>
              <button onClick={()=>up({conds:[...draft.conds,[f,v,op]]})} className="h-8 px-3 rounded-md border border-border text-[12.5px] hover:bg-surface-2 flex items-center gap-1.5"><I d={ic.plus} c="w-3.5 h-3.5"/>Ajouter</button>
            </div>
          </div>
        </QSec>
        {demo && <QSec n={4} title="Regrouper par" sub="facultatif"><div className="flex flex-wrap gap-2">{GROUPS.map(g=><button key={g} onClick={()=>up({group:g})} className={`h-8 px-3 rounded-md border text-[12.5px] ${draft.group===g?'border-[var(--app-accent)] text-foreground ring-1 ring-[var(--app-accent)]':'border-border text-muted-foreground hover:border-border-strong'}`}>{g}</button>)}</div></QSec>}
        <section className="polaris-card px-5 h-14 flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-muted text-[11px] font-semibold grid place-items-center text-ink-2">5</span><span className="text-[13px] font-semibold mr-3">Actions</span>
          {err && <span className="text-[12px] text-danger">{err}</span>}
          <button onClick={cancel} className="ml-auto h-9 px-3 rounded-md border border-border bg-card text-[12.5px] text-ink-2 hover:bg-muted">Annuler</button>
          <button onClick={save} className="h-9 px-3 rounded-md border border-border bg-card text-[12.5px] text-ink-2 hover:bg-muted">Enregistrer</button>
          <button onClick={exec} className="h-9 px-5 rounded-md bg-[var(--app-accent)] hover:opacity-90 text-white text-[13px] font-medium flex items-center gap-2"><I d={ic.play} c="w-3.5 h-3.5"/>Exécuter la requête</button>
        </section>
      </div>
    </div>
  );
}

const THEMES = APP_THEMES.map(t => [t.id, t.label, t.hex]);
function Settings({theme,setTheme,displayMode,setDisplayMode,lang,setLang,onClose}) {
  const version = useVersion();
  const [sec,setSec]=useState('apparence');
  const accent = accentOf(theme);
  const SECS=[['apparence','Apparence','Couleur et thème'],['langue','Langue','Français ou English'],['apropos','À propos','Version et build']];
  const Card = ({title,desc,children}) => <section className="bg-card rounded-xl border border-border shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
    <div className="px-7 pt-6 pb-5 border-b border-border-subtle"><h2 className="text-[18px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2><p className="mt-1 text-[14px] text-muted-foreground">{desc}</p></div>
    <div className="p-7">{children}</div></section>;
  return (
    <div className="flex-1 overflow-auto scroll-thin">
      <div className="relative h-36 shrink-0" style={{background:`linear-gradient(120deg, ${accent}, ${accent}CC 60%, ${accent}88)`}}>
        <svg aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1200 144" preserveAspectRatio="xMidYMid slice">
          <defs><radialGradient id="polGlow"><stop offset="0" stopColor="#fff" stopOpacity=".9"/><stop offset=".3" stopColor="#cfe8ff" stopOpacity=".35"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></radialGradient></defs>
          <circle cx="389" cy="22" r="0.6" fill="#fff" opacity="0.39"/><circle cx="643" cy="53" r="0.6" fill="#fff" opacity="0.85"/><circle cx="258" cy="12" r="1.3" fill="#fff" opacity="0.39"/><circle cx="109" cy="61" r="0.6" fill="#fff" opacity="0.87"/><circle cx="757" cy="84" r="0.6" fill="#fff" opacity="0.67"/><circle cx="476" cy="141" r="0.6" fill="#fff" opacity="0.66"/><circle cx="160" cy="60" r="0.6" fill="#fff" opacity="0.66"/><circle cx="672" cy="98" r="0.6" fill="#fff" opacity="0.67"/><circle cx="767" cy="54" r="0.6" fill="#fff" opacity="0.66"/><circle cx="743" cy="71" r="1.3" fill="#fff" opacity="0.78"/><circle cx="559" cy="133" r="1" fill="#fff" opacity="0.51"/><circle cx="953" cy="101" r="0.8" fill="#fff" opacity="0.40"/><circle cx="360" cy="71" r="1" fill="#fff" opacity="0.75"/><circle cx="346" cy="141" r="0.6" fill="#fff" opacity="0.63"/><circle cx="198" cy="49" r="1.3" fill="#fff" opacity="0.58"/><circle cx="1154" cy="11" r="1" fill="#fff" opacity="0.54"/><circle cx="420" cy="72" r="1.3" fill="#fff" opacity="0.39"/><circle cx="112" cy="39" r="0.6" fill="#fff" opacity="0.38"/><circle cx="842" cy="93" r="1.3" fill="#fff" opacity="0.51"/><circle cx="463" cy="96" r="0.6" fill="#fff" opacity="0.87"/><circle cx="427" cy="88" r="1.3" fill="#fff" opacity="0.38"/><circle cx="922" cy="19" r="0.8" fill="#fff" opacity="0.57"/><circle cx="1100" cy="71" r="0.8" fill="#fff" opacity="0.60"/><circle cx="659" cy="127" r="1.3" fill="#fff" opacity="0.83"/><circle cx="334" cy="60" r="1" fill="#fff" opacity="0.73"/><circle cx="457" cy="33" r="0.6" fill="#fff" opacity="0.45"/><circle cx="278" cy="34" r="1.3" fill="#fff" opacity="0.81"/><circle cx="219" cy="41" r="0.8" fill="#fff" opacity="0.58"/><circle cx="443" cy="82" r="0.8" fill="#fff" opacity="0.73"/><circle cx="619" cy="89" r="0.6" fill="#fff" opacity="0.60"/><circle cx="1045" cy="137" r="1.3" fill="#fff" opacity="0.57"/><circle cx="473" cy="69" r="1.3" fill="#fff" opacity="0.38"/><circle cx="81" cy="30" r="0.8" fill="#fff" opacity="0.41"/><circle cx="721" cy="15" r="0.8" fill="#fff" opacity="0.65"/><circle cx="1139" cy="88" r="0.6" fill="#fff" opacity="0.83"/><circle cx="737" cy="21" r="1" fill="#fff" opacity="0.88"/><circle cx="723" cy="68" r="0.6" fill="#fff" opacity="0.82"/><circle cx="1192" cy="67" r="1.3" fill="#fff" opacity="0.52"/><circle cx="173" cy="108" r="1" fill="#fff" opacity="0.61"/><circle cx="830" cy="74" r="0.8" fill="#fff" opacity="0.87"/><circle cx="634" cy="21" r="0.6" fill="#fff" opacity="0.77"/><circle cx="358" cy="93" r="0.6" fill="#fff" opacity="0.73"/><circle cx="313" cy="53" r="0.8" fill="#fff" opacity="0.55"/><circle cx="267" cy="78" r="1" fill="#fff" opacity="0.70"/><circle cx="736" cy="114" r="0.8" fill="#fff" opacity="0.79"/><circle cx="982" cy="107" r="0.8" fill="#fff" opacity="0.46"/><circle cx="591" cy="105" r="0.6" fill="#fff" opacity="0.78"/><circle cx="567" cy="28" r="1" fill="#fff" opacity="0.60"/><circle cx="1124" cy="142" r="1" fill="#fff" opacity="0.39"/><circle cx="123" cy="68" r="1" fill="#fff" opacity="0.46"/><circle cx="749" cy="130" r="0.6" fill="#fff" opacity="0.61"/><circle cx="784" cy="115" r="0.6" fill="#fff" opacity="0.81"/><circle cx="144" cy="56" r="0.8" fill="#fff" opacity="0.61"/><circle cx="214" cy="114" r="1" fill="#fff" opacity="0.40"/><circle cx="1135" cy="104" r="1.3" fill="#fff" opacity="0.57"/><circle cx="1136" cy="104" r="0.8" fill="#fff" opacity="0.90"/><circle cx="33" cy="85" r="1.3" fill="#fff" opacity="0.79"/><circle cx="175" cy="119" r="1.3" fill="#fff" opacity="0.71"/><circle cx="420" cy="79" r="0.8" fill="#fff" opacity="0.36"/><circle cx="959" cy="105" r="0.6" fill="#fff" opacity="0.64"/><circle cx="1120" cy="62" r="0.8" fill="#fff" opacity="0.80"/><circle cx="253" cy="36" r="1" fill="#fff" opacity="0.63"/><circle cx="916" cy="47" r="1.3" fill="#fff" opacity="0.81"/><circle cx="73" cy="107" r="1.3" fill="#fff" opacity="0.71"/><circle cx="978" cy="74" r="0.8" fill="#fff" opacity="0.64"/><circle cx="628" cy="3" r="1.3" fill="#fff" opacity="0.78"/><circle cx="730" cy="112" r="0.8" fill="#fff" opacity="0.44"/><circle cx="568" cy="104" r="0.6" fill="#fff" opacity="0.53"/><circle cx="622" cy="80" r="0.6" fill="#fff" opacity="0.84"/><circle cx="68" cy="28" r="0.6" fill="#fff" opacity="0.77"/>
          <g opacity=".5" stroke="#fff" strokeWidth=".8" fill="none"><path d="M960 60 L905 78 L862 92 L820 100 L800 124 L752 118 L770 96 L820 100"/></g>
          {[[905,78],[862,92],[820,100],[800,124],[752,118],[770,96]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="1.8" fill="#fff"/>)}
          <circle cx="960" cy="60" r="34" fill="url(#polGlow)"/>
          <path d="M960 34 L963 57 L986 60 L963 63 L960 86 L957 63 L934 60 L957 57 Z" fill="#fff"/>
          <path d="M960 48 L962 58 L972 60 L962 62 L960 72 L958 62 L948 60 L958 58 Z" fill="#fff" transform="rotate(45 960 60)" opacity=".8"/>
          <text x="960" y="104" textAnchor="middle" fill="#fff" fontSize="9" letterSpacing="3" opacity=".75">POLARIS</text>
        </svg>
        <button onClick={onClose} className="absolute top-5 left-8 h-9 px-3.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium backdrop-blur">{t("← Retour")}</button>
      </div>
      <div className="polaris-content-shell relative z-10 px-8 -mt-12 pb-16">
        <div className="flex items-end gap-5 mb-10">
          <div style={{background:accent}} className="w-24 h-24 rounded-2xl ring-4 ring-white shadow-lg grid place-items-center text-[30px] font-bold text-white">SD</div>
          <div className="pb-1 pt-14"><h1 className="text-[30px] font-semibold tracking-[-0.02em] leading-[1.15] text-foreground">{t("Paramètres")}</h1><p className="text-[14px] text-muted-foreground">Gérez l’apparence et la langue de POLARIS</p></div>
        </div>
        <div className="grid grid-cols-[240px_minmax(0,1fr)] gap-10">
          <nav className="space-y-1.5">
            {SECS.map(([k,n,d])=>{const on=sec===k; return (
              <button key={k} onClick={()=>setSec(k)} className={`w-full text-left px-4 py-3 rounded-lg transition border ${on?'bg-card border-border shadow-sm':'border-transparent hover:bg-white/70'}`}>
                <div className="flex items-center gap-2.5"><span className="w-1.5 h-5 rounded-full" style={{background:on?accent:'transparent'}}/><div><div className={`text-[14px] ${on?'font-semibold text-foreground':'text-ink-2'}`}>{t(n)}</div><div className="text-[12.5px] text-subtle">{t(d)}</div></div></div>
              </button>);})}
          </nav>
          <div>
            {sec==='apparence' && <Card title={t("Couleur de l'application")} desc={t("Choisissez la couleur d'accent utilisée dans toute l'interface.")}>
              <label className="mb-4 flex w-fit items-center gap-3 text-[13px]">
                {lang==='en'?'Theme':'Thème'}
                <select value={displayMode} onChange={event=>setDisplayMode(event.target.value)} className="h-8 rounded-md border border-border bg-card px-2">
                  <option value="system">{lang==='en'?'System':'Système'}</option>
                  <option value="light">{lang==='en'?'Light':'Clair'}</option>
                  <option value="dark">{lang==='en'?'Dark':'Sombre'}</option>
                </select>
              </label>
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">{THEMES.map(([k,n,c])=>{const on=theme===k; return (
                <button key={k} onClick={()=>setTheme(k)} className={`group text-left rounded-xl border-2 overflow-hidden transition ${on?'shadow-md':'border-border hover:border-border-strong'}`} style={on?{borderColor:c}:{}}>
                  <div className="h-28 bg-surface-2 p-3 flex flex-col gap-2">
                    <div className="h-4 rounded flex items-center gap-1.5 px-1.5 bg-card border border-border"><span className="w-2.5 h-2.5 rounded-sm" style={{background:c}}/><span className="h-1 w-8 rounded bg-track"/><span className="ml-auto w-2.5 h-2.5 rounded-full" style={{background:c}}/></div>
                    <div className="flex-1 rounded bg-card border border-border p-2 space-y-1.5"><span className="block h-1.5 w-3/4 rounded bg-track"/><span className="block h-1.5 w-1/2 rounded bg-track"/><span className="block h-4 w-14 rounded mt-2" style={{background:c}}/></div>
                  </div>
                  <div className="px-4 py-3 flex items-center gap-2.5 bg-card"><span className="w-5 h-5 rounded-full" style={{background:c}}/><span className="text-[14px] font-medium">{t(n)}</span><span className="ml-auto font-mono text-[11.5px] text-subtle">{c}</span>
                    {on && <span className="w-5 h-5 rounded-full grid place-items-center text-white text-[11px]" style={{background:c}}>✓</span>}</div>
                </button>);})}</div>
            </Card>}
            {sec==='langue' && <Card title={t("Langue de l'interface")} desc={t("Choisissez la langue utilisée dans POLARIS.")}>
              <div className="grid grid-cols-2 gap-5 max-w-[520px]">{[['fr','Français','FR'],['en','English','EN']].map(([k,n,c])=>{const on=lang===k; return (
                <button key={k} onClick={()=>setLang(k)} className={`rounded-xl border-2 px-5 py-4 flex items-center gap-3 text-left transition ${on?'shadow-md':'border-border hover:border-border-strong'}`} style={on?{borderColor:accent}:{}}>
                  <span className="w-10 h-10 rounded-lg grid place-items-center text-[13px] font-bold text-white" style={{background:on?accent:'#A3A3A3'}}>{c}</span>
                  <span className="text-[15px] font-medium">{n}</span>
                  {on && <span className="ml-auto w-5 h-5 rounded-full grid place-items-center text-white text-[11px]" style={{background:accent}}>✓</span>}
                </button>);})}</div>
            </Card>}
            {sec==='apropos' && <Card title={t("À propos")} desc={t("Versions des composants installés.")}>
              <div className="grid grid-cols-2 gap-5">{versionComponents(version.data?.data,UI_VERSION).map(([n,v])=>(
                <div key={n} className="rounded-xl border border-border p-5"><div className="text-[13px] text-muted-foreground">{n}</div><div className="mt-1 text-[26px] font-semibold tracking-tight font-mono" style={{color:accent}}>{v}</div></div>))}</div>
            </Card>}
          </div>
        </div>
      </div>
    </div>);
}

/* ---------------- Traffic (flux, santé TCP, applications, congestion) — démo ---------------- */
function Traffic({setPage}){
  const { TR_CATS, TR_APPS, TR_CELLS, TR_V, TR_FLOWS, seedRand } = useTrafficDemo();
  const [sel,setSel]=useState(0); const [by,setBy]=useState('cat');
  const f=TR_FLOWS[sel]; const card="polaris-card overflow-hidden";
  const head=(n,x)=><div className="h-11 px-4 flex items-center gap-2 border-b border-border-subtle"><h3 className="text-[13px] font-semibold text-foreground">{t(n)}</h3>{x}</div>;
  const r=seedRand('flow'+sel); const W=600; const pts=k=>Array.from({length:40},()=>r()*k);
  const line=(d,mx)=>d.map((v,i)=>`${i?'L':'M'}${(i*W/39).toFixed(1)},${(70-v/mx*62).toFixed(1)}`).join(' ');
  const bars = by==='cat'?TR_CATS.map(([n,v,c])=>[n,v,c]):by==='app'?TR_APPS.map(([n,v])=>[n,v,'var(--app-accent)']):by==='cell'?TR_CELLS.map((c,i)=>['Cellule '+c,[31,24,18,12,9,6][i],'var(--app-accent)']):by==='dnn'?[['internet',84.1,'var(--app-accent)'],['ims',4.3,'var(--app-accent)'],['iot',2.1,'var(--app-accent)']]:[['5QI 9',82.4,'var(--app-accent)'],['5QI 8',9.9,'var(--app-accent)'],['5QI 1',4.1,'var(--app-accent)'],['5QI 5',0.6,'var(--app-accent)']];
  const mx=Math.max(...bars.map(b=>b[1]));
  return (
    <div className="flex-1 overflow-auto scroll-thin bg-surface-2">
      <div className="polaris-content-shell px-8 py-7 space-y-5">
        <div className="flex flex-wrap items-end gap-6">
          <div><div className="text-[12px] text-muted-foreground">POLARIS Traffic</div><h1 className="text-[28px] font-semibold tracking-[-0.02em] leading-[1.15] text-foreground mt-1">Traffic</h1><div className="text-[14px] text-muted-foreground mt-1">{t("Débit, santé TCP, applications, congestion")}</div></div>
          <div className="ml-auto flex items-center gap-3"><span className="text-[11px] font-medium text-warning bg-warning-soft border border-warning-line rounded px-1.5 py-[1px]">{t("Données de démo")}</span><span className="text-[12px] text-subtle">{t("Aucune charge utile, aucune URL complète stockée.")}</span></div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          {[['Volume','412 Go'],['Débit DL','1,84 Gb/s'],['Flux actifs','18 240'],['Établissement TCP','98,6 %'],['RTT médian','31 ms'],['Flux congestionnés','6,2 %']].map(([n,v])=><div key={n} className="polaris-card px-4 py-3"><div className="text-[12px] text-subtle">{t(n)}</div><div className="text-[20px] font-semibold tabular-nums text-foreground mt-0.5">{v}</div></div>)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4">
          <div className={card}>
            {head("Vue d'ensemble",<div className="ml-auto flex gap-1">{[['cat','Catégorie'],['app','Application'],['cell','Cellule'],['dnn','DNN'],['qi','5QI']].map(([k,n])=><button key={k} onClick={()=>setBy(k)} className={`h-7 px-2.5 rounded-md text-[12px] ${by===k?'bg-muted font-semibold text-foreground':'text-muted-foreground'}`}>{t(n)}</button>)}</div>)}
            <div className="p-4 space-y-2.5">{bars.map(([n,v,c])=><div key={n} className="flex items-center gap-3 text-[12.5px]"><span className={`w-32 truncate ${n==='Non identifié'?'text-subtle italic':'text-ink-2'}`}>{t(n)}</span><div className="flex-1 h-2.5 rounded-full bg-muted"><div className="h-2.5 rounded-full" style={{width:(v/mx*100)+'%',background:c}}/></div><span className="w-14 text-right tabular-nums">{v} %</span></div>)}
              {by==='app'&&<div className="text-[11px] text-subtle pt-1">{t("Réseau réel : agrégé uniquement, sans historique par abonné.")}</div>}</div>
          </div>
          <div className={card}>
            {head("Santé TCP")}
            <div className="p-4 grid grid-cols-3 gap-4 text-[12px]">
              {[['SYN → SYN-ACK (réseau)','14 ms'],['SYN-ACK → ACK (UE/radio)','17 ms'],['Sans réponse','0,9 %'],['RST','0,5 %'],['Retransmissions','1,1 %'],['Déséquencements','0,3 %'],['ACK dupliqués','0,7 %'],['Fenêtre nulle','0,2 %'],['ECN CE','0,04 %'],['MSS médian','1 360'],['UDP/QUIC volume','38 %'],['QUIC durée méd.','42 s']].map(([n,v])=><div key={n}><div className="text-subtle">{t(n)}</div><div className="text-[15px] font-semibold tabular-nums text-foreground">{v}</div></div>)}
              <div className="col-span-3 text-[11px] text-subtle">{t("RTT intra-capture et même interface uniquement.")}</div>
            </div>
          </div>
        </div>
        <div className={card}>
          {head("Congestion cellules × temps",<span className="ml-auto flex gap-3 text-[11px]">{Object.values(TR_V).map(([n,c])=><span key={n} className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm" style={{background:c}}/>{t(n)}</span>)}</span>)}
          <div className="p-4"><table className="w-full text-[11px]"><tbody>{TR_CELLS.map(c=>{const rr=seedRand('cg'+c);return <tr key={c}><td className="pr-3 font-mono text-ink-2 w-14">{c}</td>{Array.from({length:48},(_,i)=>{const x=rr();const k=x>0.93?'RADIO':x>0.9?'CORE':x>0.88?'QOS':x>0.87?'IND':'OK';return <td key={i} className="p-[1px]"><div title={t(TR_V[k][0])} className="h-5 rounded-[2px]" style={{background:TR_V[k][1],opacity:k==='OK'?0.15:0.9}}/></td>;})}</tr>;})}</tbody></table>
          <div className="mt-2 flex justify-between text-[11px] text-subtle"><span>−12 h</span><span>{t("maintenant")}</span></div></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-4 items-start">
          <div className={card}>
            {head("Flux")}
            <div className="overflow-x-auto"><table className="w-full text-[12px]"><thead><tr className="text-left text-[11px] text-subtle">{['UE','Proto','5-uplet','Application','Catégorie','Règle','Cellule','Débit','RTT','Retrans.','Verdict'].map(h=><th key={h} className="px-3 py-2 font-medium border-b border-border-subtle whitespace-nowrap">{t(h)}</th>)}</tr></thead>
            <tbody>{TR_FLOWS.map((x,i)=><tr key={i} onClick={()=>setSel(i)} className={`cursor-pointer whitespace-nowrap ${sel===i?'bg-surface-2 shadow-[inset_2px_0_0_var(--app-accent)]':'hover:bg-surface-2'}`}>
              <td className="px-3 py-2 font-mono">{x[0]}</td><td className="px-3">{x[1]}</td><td className="px-3 font-mono text-[11px] text-muted-foreground whitespace-nowrap">{x[2]} → {x[3]}</td><td className="px-3">{x[4]}</td><td className={`px-3 ${x[5]==='Non identifié'?'italic text-subtle':''}`}>{t(x[5])}</td><td className="px-3 font-mono text-[11px] text-subtle">{x[6]}</td><td className="px-3 font-mono">{x[8]}</td><td className="px-3 tabular-nums">{x[9]} Mb/s</td><td className="px-3 tabular-nums">{x[10]} ms</td><td className="px-3 tabular-nums">{x[11]} %</td>
              <td className="px-3"><span className="text-[11px] font-medium rounded px-1.5 py-[1px] text-white whitespace-nowrap" style={{background:TR_V[x[12]][1]}}>{t(TR_V[x[12]][0])}</span></td></tr>)}</tbody></table></div>
          </div>
          <div className={card}>
            {head("Détail du flux",<span className="ml-auto font-mono text-[11px] text-subtle">{f[0]} · {f[7]}</span>)}
            <div className="p-4 space-y-3">
              {[['Débit',f[9]*1.4,'Mb/s'],['RTT',f[10]*1.5,'ms'],['Retransmissions',Math.max(1,f[11]*2),'%']].map(([n,k,u])=><div key={n}><div className="text-[11.5px] text-subtle">{t(n)} ({u})</div><svg viewBox={`0 0 ${W} 72`} className="w-full h-[56px]"><path d={line(pts(k),k)} fill="none" stroke="var(--app-accent)" strokeWidth="1.6"/></svg></div>)}
              <div className="rounded-md border border-border-subtle p-3 text-[12px]"><div className="flex items-center gap-2"><span className="text-subtle">{t("Verdict")}</span><span className="text-[11px] font-medium rounded px-1.5 text-white" style={{background:TR_V[f[12]][1]}}>{t(TR_V[f[12]][0])}</span></div><div className="mt-1 text-ink-2">{f[13]}</div><div className="mt-1 text-[11px] text-subtle">{t("Règle appliquée")} : {f[6]} · {f[5]}</div></div>
              <button onClick={()=>setPage('sessions')} className="w-full h-9 rounded-md bg-[var(--app-accent)] hover:opacity-90 text-white text-[12.5px] font-medium">{t("Ouvrir la session dans l'Analyzer →")}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- KPI & Anomalies ---------------- */
// Fiche KPI : [id, nom, version, unité, numérateur, dénominateur, événements sources, dimensions, dédup, invariant, requête]
function MockChart({data,unit}){
  const w=640,h=240,pad=28; const mn=Math.min(...data), mx=Math.max(...data); const lo=mn-(mx-mn)*0.1, hi=mx+(mx-mn)*0.1||1;
  const X=i=>pad+i*(w-pad*2)/(data.length-1), Y=v=>h-pad-(v-lo)/(hi-lo||1)*(h-pad*2);
  const line=data.map((v,i)=>`${i?'L':'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const avg=data.reduce((a,b)=>a+b,0)/data.length;
  return <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full">
    {[0,1,2,3].map(i=>{const y=pad+i*(h-pad*2)/3; const v=hi-(i/3)*(hi-lo); return <g key={i}><line x1={pad} x2={w-pad} y1={y} y2={y} stroke="#F2F2F2"/><text x={2} y={y+3} fontSize="9" fill="#A3A3A3">{fmtV(v,unit)}</text></g>;})}
    <path d={`${line} L${X(data.length-1)},${h-pad} L${X(0)},${h-pad} Z`} fill="var(--app-accent)" opacity="0.08"/>
    <path d={line} fill="none" stroke="var(--app-accent)" strokeWidth="1.8"/>
    <line x1={pad} x2={w-pad} y1={Y(avg)} y2={Y(avg)} stroke="#A3A3A3" strokeDasharray="3 3"/>
    {data.map((v,i)=>Math.abs(v-avg)>(mx-mn)*0.35?<circle key={i} cx={X(i)} cy={Y(v)} r="3.2" fill="#B42318"><title>{fmtV(v,unit)}</title></circle>:null)}
  </svg>;
}

function App() {
  const { demo } = usePolarisMode();
  const version = useVersion(), metrics = useLiveMetrics();
  const kpis = useKpiCatalogue(); const demoLibrary = useDemoLibrary(); const sessionFilter = useSessionFilter();
  const authMe = useAuthMe(!demo);
  const [requestError,setRequestError] = useState('');

  const [lang,setLangS] = useState(()=>{ try { return localStorage.getItem('polaris-lang')||'fr'; } catch(e) { return 'fr'; } });
  const setLang = l => { try { localStorage.setItem('polaris-lang',l); } catch(e) {} setLangS(l); };
  LANG = lang;
  const [theme,setThemeS] = useState(()=>{ try { return normalizeTheme(localStorage.getItem('polaris-theme')); } catch(e) { return DEFAULT_THEME; } });
  const setTheme = t => { try { localStorage.setItem('polaris-theme',t); } catch(e) {} setThemeS(t); };
  const [hiddenMods,setHiddenMods] = useState([]);
  useEffect(()=>{ setHiddenMods(loadHidden()); },[]);
  const navHidden = hiddenMods;
  const toggleMod = k => setHiddenMods(h=>{ const n=toggleHidden(h,k); saveHidden(n); return n; });
  const accent = accentOf(theme);
  const [displayMode,setDisplayMode] = useState(()=>{
    try {
      const mode = localStorage.getItem('polaris-display-mode');
      return mode==='light'||mode==='dark'?mode:'system';
    } catch { return 'system'; }
  });
  useEffect(()=>{
    try { localStorage.setItem('polaris-display-mode',displayMode); } catch {}
    const root = document.documentElement;
    const preferred = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => root.classList.toggle('dark', displayMode==='dark'||(displayMode==='system'&&!!preferred?.matches));
    apply();
    preferred?.addEventListener?.('change',apply);
    return ()=>{
      preferred?.removeEventListener?.('change',apply);
      root.classList.remove('dark');
    };
  },[displayMode]);
  useEffect(()=>{
    const root = document.documentElement;
    root.style.setProperty('--app-accent',accent);
    root.style.setProperty('--polaris-teal',POLARIS_TEAL);
    return ()=>{
      root.style.removeProperty('--app-accent');
      root.style.removeProperty('--polaris-teal');
    };
  },[accent]);

    const readP = () => { const h=(location.hash||'').replace('#',''); if(h==='templates'){ try { localStorage.setItem('polaris-kpi-tab', JSON.stringify('dash')); location.hash = 'kpi'; } catch(e) {} return 'kpi'; } return (h!=='trafic'||TRAFFIC_ENABLED) && ['sessions','nodes','settings','kpi','live','trafic'].includes(h) ? h : 'home'; };
  const [page,setPageS] = useState(readP);
  const [liveCallflowTraceId,setLiveCallflowTraceId] = useState(null);
  const setPage = p => { if(p==='trafic'&&!TRAFFIC_ENABLED) p='home'; if(p==='templates'){ try { localStorage.setItem('polaris-kpi-tab', JSON.stringify('dash')); } catch(e) {} p='kpi'; } try { location.hash = p; } catch(e) {} setPageS(p); };
  useEffect(()=>{ const f=()=>setPageS(readP()); window.addEventListener('hashchange',f); return ()=>window.removeEventListener('hashchange',f); },[]);
  const [tabs,setTabs] = useState([]);
  const seededDemo = useRef(false);
  useEffect(()=>{
    if (demo && !seededDemo.current) {
      seededDemo.current=true;
      setTabs(ts=>ts.length ? ts : demoLibrary.tabs.map(tab=>({...tab,demoOnly:true})));
    } else if (!demo) {
      seededDemo.current=false;
      setTabs(ts=>ts.filter(tab=>!tab.demoOnly));
    }
  },[demo]);
  const [tabId,setTabId] = useState('t1');
  const [saved,setSaved] = useState(()=>loadSavedQueries());
  // 2.9.3 (partie 1, CLAUDE1 7392876127) — écriture masquée des requêtes.
  useEffect(()=>{saveSavedQueries(saved);},[saved]);
  const [savedMeta,setSavedMeta] = useState(()=>{ try { return JSON.parse(localStorage.getItem(SAVED_META_KEY))||{}; } catch(e) { return {}; } });
  // 2.9.3 (c) — écrit sans identité, clés comprises (saveSavedMeta).
  useEffect(()=>{ try { saveSavedMeta(savedMeta); } catch(e) {} },[savedMeta]);
  // 2.9.3 (cœur #13 7394347496 §3) — les comptes fictifs n'existent qu'en Démo. En mode réel,
  // l'utilisateur vient du proxy d'authentification (lecture seule) : aucune autorité locale.
  const [demoUser,setDemoUser] = useState(DEMO_USERS[0]); const [libFilter,setLibFilter] = useState('all');
  const user = demo ? demoUser : realLibraryUser(authMe.data?.data);
  const setUser = demo ? setDemoUser : undefined;
  // 2.9.3 (d) — « Résultats » et « Dernière exécution » viennent de la dernière exécution réelle.
  const savedList = savedListWithMeta([...saved,...demoLibrary.saved.filter(x=>!saved.some(y=>y.n===x.n))],savedMeta).map(x=>{ const owner=demo?(x.owner||DEMO_OWNERS[x.n]||'u1'):user.id; return {...x,owner,pub:savedMeta[x.n]?.pub ?? !!x.shared,fav:savedMeta[user.id+'|'+x.n]?.fav ?? (demo?(owner===user.id&&user.id==='u1'?!!x.fav:false):!!x.fav)}; }).filter(x=>x.owner===user.id||x.pub);
  const recordRun = (name,response) => {
    if(demo||!name) return;
    const total = response?.meta?.total;
    const r = total!=null&&total!==''&&Number.isFinite(Number(total)) ? Number(total) : records(response?.data,'sessions').length;
    const last = new Date().toISOString();
    setSavedMeta(meta=>({...meta,[name]:{...meta[name],r,last}}));
  };
  const libraryExecution = useRef(null);
  const [executing,setExecuting] = useState(null);
  const beginLibraryExecution = key => {
    if(libraryExecution.current!==null) return false;
    libraryExecution.current = key;
    setExecuting(key);
    return true;
  };
  const endLibraryExecution = () => {
    libraryExecution.current = null;
    setExecuting(null);
  };
  const toggleFav = q => setSavedMeta(m=>({...m,[user.id+'|'+q.n]:{fav:!q.fav}}));
  const togglePub = q => setSavedMeta(m=>({...m,[q.n]:{...m[q.n],pub:!q.pub}}));
  const deleteSaved = q => { setSaved(sv=>sv.filter(x=>x.n!==q.n)); setSavedMeta(m=>({...m,[q.n]:{...m[q.n],deleted:true}})); };
  const [aview,setAview] = useState('queries');
  const active = tabs.find(x=>x.id===tabId);
  const view = aview==='queries' || !active ? 'library' : (active.mode==='edit' ? 'edit' : 'results');
  const conds = active ? active.conds : [];
  const setConds = c => active && setTabs(ts=>ts.map(x=>x.id===active.id?{...x,conds:c.map(y=>y.length>2?y:[y[0],y[1],'='])}:x));
  const sessionsQuery = useSessions({ page:1, page_size:100, sort:'capture_id', order:'asc' }, page==='sessions');
  const listedSessions = records(sessionsQuery.data?.data, 'sessions');
  const adaptSession = x => toLegacySession(x);
  const sourceRows = listedSessions.map(x=>demo ? x : adaptSession(x));
  const rows = useMemo(()=>{
    if (!active) return [];
    const ue = active.ue;
    const data = demo ? sourceRows : (active.apiRows ? active.apiRows.map(adaptSession) : sourceRows);
    const draftRat = active.ran && active.draft && !active.draft.legacyColumns ? active.draft.rat : null;
    return demo ? data.filter(s=>(!ue || (Array.isArray(ue)?ue.includes(s.ue):s.ue===ue)) && (!draftRat || s.rat===draftRat) && matchQ(s,active.conds,active.join)) : data;
  },[active?.apiRows,active?.ue,active?.ran,active?.draft?.legacyColumns,active?.draft?.rat,active?.conds,active?.join,demo,sessionsQuery.data]);
  const [sel,setSel] = useState(3);
  const s = rows.find(r=>(r.key ?? r.id)===sel) || rows.find(r=>r.id!=null);
  const selectedIdentities = useSessionIdentities(page==='sessions' && view==='results' && !demo ? s?.session_id : null, true, s?.dataset_id);
  const listIdentityMap = useMemo(()=>s?.session_id && selectedIdentities.data?.data ? {[s.session_id]:selectedIdentities.data.data} : {},[s?.session_id,selectedIdentities.data]);
  const bundle = useSessionBundle(page==='sessions' && view==='results' ? s?.id : null, s?.dataset_id);
  const detailSession = bundle.session.data?.data ? toLegacySession(bundle.session.data.data) : null;
  const detailErrors = s?.id == null ? [] : [['session',bundle.session],['events',bundle.events],['procedures',bundle.procedures],['callflow',bundle.callflow],['correlations',bundle.correlations]]
    .filter(([,query])=>query.isError)
    .map(([endpoint,query])=>({endpoint:`/sessions/${encodeURIComponent(String(s.id))}${endpoint==='session'?'':`/${endpoint}`}`,message:query.error?.message ?? 'Cause inconnue'}));
  const selected = s ? (demo ? s : {...s,...Object.fromEntries(Object.entries(detailSession ?? {}).filter(([key,v])=>key!=='d' && v!=null && v!=='—' && !(Array.isArray(v)&&!v.length))),id:detailSession?.id ?? s.id,session_id:detailSession?.session_id ?? s.session_id,d:bundle.detail || s.d,detailErrors,detailLoading:(bundle.callflow.isFetching || bundle.events.isFetching) && !(bundle.detail?.msgs?.length)}) : null;
  const nameOf = c => `${c.length?c.map(x=>x[1]).join(' · '):'Toutes les sessions'}${demo ? ' · run 482' : ''}`;
  const patch = (id,o) => setTabs(ts=>ts.map(x=>x.id===id?{...x,...o}:x));
  const newTab = (draft=mkDraft(),title) => { const id='q'+Date.now(); setTabs(ts=>[...ts,{id,k:'Requête',n:title||'Nouvelle requête',conds:[],mode:'edit',draft,dirty:!!title,demoOnly:demo}]); setTabId(id); setAview('tab'); };
  const openSaved = q => { const id='q'+Date.now(); const c=q.c.map(y=>[y[0],y[1],y[2]||'=']); const draft=q.draft?mkDraft({...q.draft,conds:c,name:q.n}):mkDraft({tpl:q.g,scope:q.p,conds:c,name:q.n}); setTabs(ts=>[...ts,{id,k:'Requête',n:q.n,conds:c,join:draft.join||'ET',mode:demo?'results':'edit',draft,demoOnly:demo}]); setTabId(id); setAview('tab'); };
  const savedDraft = q => { const c=q.c.map(y=>[y[0],y[1],y[2]||'=',...y.slice(3)]); return q.draft?mkDraft({...q.draft,conds:c,name:q.n}):mkDraft({tpl:'Parcourir',scope:'',conds:c,name:q.n,rat:c.find(y=>y[0]==='RAT')?.[1]||'5G SA'}); };
  const editSaved = q => { const id='q'+Date.now(); const draft=savedDraft(q); setTabs(ts=>[...ts,{id,k:'Requête',n:q.n,conds:draft.conds,join:draft.join||'ET',mode:'edit',draft,demoOnly:demo}]); setTabId(id); setAview('tab'); };
  const runSaved = q => {
    if(libraryExecution.current!==null||sessionFilter.isPending) return;
    const id='q'+Date.now(); const draft=savedDraft(q); setRequestError('');
    // 2.9.3 (b) — ce que l'Analyzer ne sait pas faire, ou un IMSI masqué à ressaisir : l'éditeur s'ouvre avec la raison.
    const unsupported = querySupport(draft,demo); if (unsupported) { editSaved(q); setRequestError(unsupported); return; }
    if(!beginLibraryExecution(queryKey(q))) return;
    sessionFilter.mutate(draft,{onSuccess:response=>{ recordRun(q.n,response); setTabs(ts=>[...ts,{id,k:'Requête',n:q.n,conds:draft.conds,join:draft.join||'ET',mode:'results',ran:true,draft,dirty:false,demoOnly:demo,apiRows:demo?undefined:records(response.data,'sessions')}]); setTabId(id); setAview('tab'); },onError:e=>setRequestError(e.message),onSettled:endLibraryExecution}); };
  const systemQueries = [{n:'Toutes les sessions',desc:'Sans critère : toutes les sessions du périmètre et de la période',c:[],all:true},...STARTERS.map(([n,desc,c])=>({n,desc,c}))].map(x=>({...x,sys:true,owner:'system',pub:true,last:savedMeta[x.n]?.last,r:savedMeta[x.n]?.r,fav:!!savedMeta[user.id+'|'+x.n]?.fav}));
  const renameSaved = (q,n) => { setSaved(sv=>[{n,desc:q.desc,g:q.g,p:q.p,c:q.c,draft:q.draft?{...q.draft,name:n}:undefined,owner:q.owner,last:q.last,r:q.r,shared:q.pub},...sv.filter(x=>x.n!==q.n&&x.n!==n)]); setSavedMeta(m=>({...m,[q.n]:{...m[q.n],deleted:true},[n]:{...m[n],deleted:false,pub:q.pub},[user.id+'|'+n]:{fav:q.fav}})); };
  const duplicateSaved = q => editSaved({...q,n:q.n+' (copie)'});
  const editActive = () => { if (!active) return; patch(active.id,{mode:'edit',draft:active.draft||mkDraft({conds:active.conds,name:active.n,join:active.join||'ET'})}); };
  const setDraft = d => patch(active.id,{draft:d,dirty:true,n:d.name||'Nouvelle requête'});
  const runQuery = () => { const d=active.draft; const id=active.id;
    if(libraryExecution.current!==null) return;
    setRequestError('');
    sessionFilter.mutate(d,{onSuccess:response=>{ if (saved.some(x=>x.n===d.name)) recordRun(d.name,response); patch(id,{conds:d.conds,join:d.join,n:d.name||[d.rat,d.periodMode==='run'?d.scope:d.period].filter(Boolean).join(' · ')||nameOf(d.conds),mode:'results',ran:true,apiRows:demo?undefined:records(response.data,'sessions')}); },onError:e=>setRequestError(e.message)});
  };
  const displayAllSessions = () => {
    const id='q'+Date.now(); const draft=mkDraft({name:'Toutes les sessions',legacyColumns:true});
    if(sessionFilter.isPending||!beginLibraryExecution('all')) return;
    setRequestError('');
    sessionFilter.mutate(draft,{onSuccess:response=>{
      recordRun(draft.name,response);
      setTabs(ts=>[...ts,{id,k:'Requête',n:'Toutes les sessions',conds:[],join:'ET',mode:'results',ran:true,draft,dirty:false,demoOnly:demo,apiRows:demo?undefined:records(response.data,'sessions')}]);
      setTabId(id); setAview('tab');
    },onError:e=>setRequestError(e.message),onSettled:endLibraryExecution});
  };
  const saveQuery = () => { const d=active.draft; const n=d.name||nameOf(d.conds);
    setSaved(sv=>[{...sv.find(query=>query.n===n),n,g:d.tpl,p:d.scope,c:d.conds,draft:d,owner:user.id},...sv.filter(x=>x.n!==n)]);
    setSavedMeta(m=>({...m,[n]:{...m[n],deleted:false}}));
    patch(active.id,{dirty:false,n,draft:{...d,name:n}}); };
  const cancelEdit = () => {
    if (active.ran || active.conds.length) { patch(active.id,{mode:'results'}); return; }
    const i = tabs.findIndex(x=>x.id===active.id);
    const nx = tabs.filter(x=>x.id!==active.id);
    setTabs(nx);
    setTabId(nx.length ? nx[Math.max(0,i-1)].id : null);
    setAview('queries');
  };
  const pickTab = id => { setTabId(id); setAview('tab'); };
  const closeTab = id => {
    const tb = tabs.find(x=>x.id===id);
    if (tb && tb.dirty && !window.confirm('Cet onglet contient des modifications non enregistrées. Fermer quand même ?')) return;
    const i = tabs.findIndex(x=>x.id===id);
    const nx = tabs.filter(x=>x.id!==id);
    setTabs(nx);
    if (id===tabId) {
      if (!nx.length) { setTabId(null); setAview('queries'); }
      else setTabId(nx[Math.max(0,i-1)].id);
    }
  };
  const [msg,setMsg] = useState(0);
  const [lens,setLens] = useState(null);
  // 2.9.1 (W3) — tailles relues du stockage (`layout.ts`), le Ladder d'abord par défaut.
  const L0 = (()=>{ try { return loadLayout(localStorage.getItem(LAYOUT_KEY)); } catch(e) { return loadLayout(null); } })();
  const DEF = LAYOUT_DEFAULTS;
  const [gridPct,setGridPct] = useState(L0.gridPct ?? DEF.gridPct);
  const [gridHidden,setGridHidden] = useState(L0.gridHidden ?? false);
  const [insPct,setInsPct] = useState(L0.insPct ?? DEF.insPct);
  const [anaPct,setAnaPct] = useState(L0.anaPct ?? DEF.anaPct);
  const [insHidden,setInsHidden] = useState(L0.insHidden ?? false);
  const [anaHidden,setAnaHidden] = useState(L0.anaHidden ?? false);
  const [jouPct,setJouPct] = useState(L0.jouPct ?? DEF.jouPct);
  const [jouHidden,setJouHidden] = useState(L0.jouHidden ?? true);
  const [geoPct,setGeoPct] = useState(L0.geoPct ?? DEF.geoPct);
  const [geoHidden,setGeoHidden] = useState(L0.geoHidden ?? true);
  const [geoMax,setGeoMax] = useState(false);
  const [full,setFull] = useState(false);
  useEffect(()=>{ try { localStorage.setItem(LAYOUT_KEY,JSON.stringify({gridPct,gridHidden,insPct,anaPct,insHidden,anaHidden,jouPct,jouHidden,geoPct,geoHidden})); } catch(e) {} },[gridPct,gridHidden,insPct,anaPct,insHidden,anaHidden,jouPct,jouHidden,geoPct,geoHidden]);
  const mainRef = useRef(null), lowRef = useRef(null), rowRef = useRef(null);
  const resetLayout = () => { setGridPct(DEF.gridPct); setInsPct(DEF.insPct); setAnaPct(DEF.anaPct); setJouPct(DEF.jouPct); setGeoPct(DEF.geoPct); };
  const drag = (e,kind) => { e.preventDefault(); const r = (kind==='h'?mainRef:rowRef).current.getBoundingClientRect();
    const mv = ev => {
      if(kind==='h') return setGridPct(Math.min(70,Math.max(12,(ev.clientY-r.top)/r.height*100)));
      const fromRight = (r.right-ev.clientX)/r.width*100;
      if(kind==='ana') setAnaPct(Math.min(40,Math.max(14,fromRight)));
      else if(kind==='geo') setGeoPct(Math.min(55,Math.max(18,fromRight-(anaHidden?0:anaPct)-(insHidden?0:insPct)-(jouHidden?0:jouPct))));
      else if(kind==='jou') setJouPct(Math.min(45,Math.max(16,fromRight-(anaHidden?0:anaPct)-(insHidden?0:insPct))));
      else setInsPct(Math.min(45,Math.max(14,fromRight-(anaHidden?0:anaPct))));
    };
    const up = () => { window.removeEventListener('mousemove',mv); window.removeEventListener('mouseup',up); document.body.style.cursor=''; };
    document.body.style.cursor = kind==='h'?'row-resize':'col-resize'; window.addEventListener('mousemove',mv); window.addEventListener('mouseup',up); };
  const ui = {full,setFull,gridHidden,setGridHidden};
  useEffect(()=>{ setMsg(0); setLens(null); },[s?.id]);
  return (
    <div style={{"--app-accent":accent}} className="h-screen flex flex-col bg-surface-2 text-foreground text-base">
      <TopBar page={page} setPage={setPage} onAnalyzer={()=>setAview('queries')} accent={accent} onSettings={()=>setPage('settings')} metrics={metrics} version={version} demo={demo} hidden={navHidden} user={user} onSwitchUser={setUser} onMine={()=>{ setPage('sessions'); setAview('queries'); setLibFilter('my'); }}/>
      {sessionFilter.publicationRetrySeconds != null ? <div role="status" className="shrink-0 border-b border-warning-line bg-warning-soft px-4 py-2 text-[12px] text-warning">Publication en cours, nouvel essai dans {sessionFilter.publicationRetrySeconds} s</div> : requestError && <div role="alert" className="shrink-0 border-b border-warning-line bg-warning-soft px-4 py-2 text-[12px] text-warning">{requestError}</div>}
      {page==='settings' ? <Settings theme={theme} setTheme={setTheme} displayMode={displayMode} setDisplayMode={setDisplayMode} lang={lang} setLang={setLang} onClose={()=>setPage('home')}/> : page==='home' ? <Home hidden={navHidden} setPage={setPage} onNew={()=>{ setPage('sessions'); newTab(); }}/> : page==='kpi' ? <KpiModule t={t} setPage={setPage} KPIS={kpis.catalogue} mockSeries={kpis.mockSeries} MockChart={MockChart} fmtV={fmtV} user={user} userName={userName} DashboardView={<QueryLibrary saved={savedList} onNew={(d,tt)=>{setPage('sessions'); newTab(d,tt);}} onOpen={q=>{setPage('sessions'); openSaved(q);}}/>}/> : page==='live' ? (liveCallflowTraceId ? <LiveTraceCallflow traceId={liveCallflowTraceId} onClose={()=>setLiveCallflowTraceId(null)}/> : <LiveModule t={t} setPage={setPage} onOpenTraceCallflow={setLiveCallflowTraceId}/>) : page==='trafic' ? (TRAFFIC_ENABLED && demo ? <Traffic setPage={setPage}/> : <div className="p-8">Non disponible : backend à venir</div>) : page==='nodes' ? <Administration Card={Card} nodeManager={<Nodes/>} hidden={hiddenMods} onToggle={toggleMod} onSettings={()=>setPage('settings')}/> : <>
      {!full && <Tabs tabs={tabs} active={view==='library'?null:tabId} home={view==='library'} onPick={pickTab} onClose={closeTab} onHome={()=>setAview('queries')} onNew={()=>newTab()}/>}
      {view==='library' ? <QueryLibrary saved={savedList} system={systemQueries} onRename={renameSaved} onNew={newTab} onOpen={openSaved} onRun={runSaved} onEdit={editSaved} onToggleFav={toggleFav} onDelete={deleteSaved} onTogglePub={togglePub} onDuplicate={duplicateSaved} user={user} flt={libFilter} setFlt={setLibFilter} onDisplayAll={displayAllSessions} executing={executing??(sessionFilter.isPending?'editor':null)} lang={lang}/> : view==='edit' ? <SessionQueryEditor key={active.id} draft={active.draft} setDraft={setDraft} dirty={active.dirty} run={runQuery} save={saveQuery} cancel={cancelEdit} sessionRows={sourceRows}/> : <div ref={rowRef} className="flex-1 flex min-h-0 p-2 bg-surface-2">
        <main ref={mainRef} className={`flex-1 min-w-0 flex-col ${geoMax && selected && !geoHidden && !full ? 'hidden' : 'flex'}`}>
          {!full && !gridHidden && <>
            <Grid key={active?.id} rows={rows} sel={s?.key ?? s?.id} setSel={setSel} conds={conds} setConds={setConds} onEdit={editActive} height={`${gridPct}%`} identityMap={listIdentityMap} queryDraft={active?.draft} onColumnsChange={variableColumns=>active&&patch(active.id,{draft:{...active.draft,variableColumns},dirty:true})} onDraftChange={draft=>active&&patch(active.id,{draft,dirty:true})}/>
            <div role="separator" aria-label="Hauteur du tableau des sessions" aria-orientation="horizontal" aria-valuenow={Math.round(gridPct)} aria-valuemin={12} aria-valuemax={70} tabIndex={0}
              onKeyDown={event=>{
                const delta = event.key==='ArrowDown'?2:event.key==='ArrowUp'?-2:0;
                if(!delta) return;
                event.preventDefault();
                event.stopPropagation();
                setGridPct(value=>Math.min(70,Math.max(12,value+delta)));
              }}
              onMouseDown={e=>drag(e,'h')} onDoubleClick={resetLayout} title="Glisser pour redimensionner · double-clic pour restaurer" className="group h-2 shrink-0 cursor-row-resize relative"><div className="absolute left-1/2 -translate-x-1/2 top-[3px] h-[2px] w-10 rounded-full bg-track group-hover:bg-[var(--app-accent)] group-hover:w-full transition-all"/></div>
          </>}
          <div ref={lowRef} className="flex-1 min-h-0 flex">
            <div className="flex-1 min-w-[280px] flex flex-col">{selected ? <Detail s={selected} sel={msg} setSel={setMsg} lens={lens} ui={ui} onOpenSession={id=>setSel(id)}/> : <div className="p-8 text-muted-foreground polaris-card flex-1">{sessionsQuery.isError ? sessionsQuery.error.message : sessionsQuery.isPending ? "Connexion POLARIS…" : "Aucune session"}</div>}</div>
          </div>
        </main>
        {selected && !full && (geoHidden ? null : <>{!geoMax && <div onMouseDown={e=>drag(e,'geo')} onDoubleClick={resetLayout} title="Glisser pour redimensionner · double-clic pour restaurer" className="group w-2 shrink-0 cursor-col-resize relative"><div className="absolute top-1/2 -translate-y-1/2 left-[3px] w-[2px] h-10 rounded-full bg-track group-hover:bg-[var(--app-accent)] group-hover:h-full transition-all"/></div>}<aside style={geoMax?undefined:{width:`${geoPct}%`}} aria-label="Geolocating" className={`${geoMax?'flex-1':'shrink-0'} bg-card flex flex-col min-w-0 rounded-xl border border-border overflow-hidden`}><GeoPanel s={selected} msg={msg} setMsg={k=>setMsg(Math.max(0,k))} onHide={()=>{setGeoHidden(true); setGeoMax(false);}} max={geoMax} setMax={setGeoMax}/></aside></>)}
        {selected && !full && (jouHidden ? null : <><div onMouseDown={e=>drag(e,'jou')} onDoubleClick={resetLayout} title="Glisser pour redimensionner · double-clic pour restaurer" className="group w-2 shrink-0 cursor-col-resize relative"><div className="absolute top-1/2 -translate-y-1/2 left-[3px] w-[2px] h-10 rounded-full bg-track group-hover:bg-[var(--app-accent)] group-hover:h-full transition-all"/></div><aside style={{width:`${jouPct}%`}} aria-label="Parcours abonné" className="shrink-0 bg-card flex flex-col min-w-0 rounded-xl border border-border overflow-hidden"><div className="h-[42px] shrink-0 px-4 flex items-center border-b border-border"><span className="text-[13px] font-semibold text-foreground">Parcours abonné</span><button onClick={()=>setJouHidden(true)} title="Masquer Parcours abonné" className="ml-auto w-7 h-7 rounded-md grid place-items-center text-muted-foreground hover:bg-muted">×</button></div><div className="flex-1 overflow-auto scroll-thin"><SubscriberJourney s={selected} onOpen={id=>{ if(id) setSel(id); }}/></div></aside></>)}
        {selected && !full && (insHidden ? null : <><div onMouseDown={e=>drag(e,'ins')} onDoubleClick={resetLayout} title="Glisser pour redimensionner · double-clic pour restaurer" className="group w-2 shrink-0 cursor-col-resize relative"><div className="absolute top-1/2 -translate-y-1/2 left-[3px] w-[2px] h-10 rounded-full bg-track group-hover:bg-[var(--app-accent)] group-hover:h-full transition-all"/></div><Inspector key={selected.id} s={selected} sel={msg} lens={lens} setLens={setLens} width={`${insPct}%`} onHide={()=>setInsHidden(true)}/></>)}
        {selected && !full && (anaHidden ? null : <><div onMouseDown={e=>drag(e,'ana')} onDoubleClick={resetLayout} title="Glisser pour redimensionner · double-clic pour restaurer" className="group w-2 shrink-0 cursor-col-resize relative"><div className="absolute top-1/2 -translate-y-1/2 left-[3px] w-[2px] h-10 rounded-full bg-track group-hover:bg-[var(--app-accent)] group-hover:h-full transition-all"/></div><SessionAnalysis onOpenSession={id=>setSel(id)} s={selected} width={`${anaPct}%`} loading={bundle.callflow.isFetching || bundle.events.isFetching} onPick={k=>setMsg(Math.max(0,k))} onHide={()=>setAnaHidden(true)}/></>)}
        {selected && !full && <nav aria-label="Panneaux" className="ml-2 w-10 shrink-0 self-stretch bg-card rounded-xl border border-border flex flex-col items-center py-2 gap-1">
          {[['Geolocating',geoHidden,v=>{setGeoHidden(v); if(v) setGeoMax(false);},'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5'],['Parcours abonné',jouHidden,setJouHidden,'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-3.3 3.6-6 8-6s8 2.7 8 6'],['Décodage',insHidden,setInsHidden,'M8 6l-6 6 6 6M16 6l6 6-6 6'],['Analyse sessions',anaHidden,setAnaHidden,'M4 20V10M10 20V4M16 20v-7M22 20H2']].map(([l,h,set,d])=><button key={l} type="button" onClick={()=>set(!h)} aria-pressed={!h} title={`${h?'Afficher':'Masquer'} ${l}`} className={`w-8 rounded-lg flex flex-col items-center gap-2 py-2.5 transition ${!h?'bg-brand-soft text-brand':'text-muted-foreground hover:bg-muted hover:text-foreground'}`}><I d={d} c="w-4 h-4"/><span className="[writing-mode:vertical-rl] text-[11.5px] font-medium">{l}</span></button>)}
        </nav>}
      </div>}</>}
      <footer className="h-7 shrink-0 bg-card border-t border-border flex items-center gap-5 px-4 text-[11.5px] text-muted-foreground">
        <span>Capture : {available(metrics.data?.data?.capture_state)}</span><span>Segments ingérés : {available(metrics.data?.data?.segments_ingested)}</span>
        <span className="ml-auto font-mono">POLARIS {UI_VERSION}{demo ? ' · Données de démo' : ''}</span>
      </footer>
    </div>
  );
}
export default App;
