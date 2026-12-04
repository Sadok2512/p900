import React, { useEffect, useRef } from 'react';
import { AlertTriangle, ArrowRight, BarChart3, CircleAlert, HardDrive, Info, Layers, LayoutGrid, Network, Plus, Radar, Search } from 'lucide-react';
import { useMetrics } from '@/lib/polaris-api';
import { accentOf } from '@/lib/polaris-ui/appThemes';
import WatermarkedWorkspace from '../ui/WatermarkedWorkspace';
import { isVisible } from '../admin/modules';
import { nonNegative, captureStock, captureTraffic, dailyCaptureActivity } from './telemetry';

const MODULES = [
  ['sessions','POLARIS Analyzer',Search,'Sessions 4G/5G, signalisation et Call Flow, décodage protocolaire et corrélation des événements.','4G/5G sessions, signaling and Call Flow, protocol decoding and event correlation.'],
  ['kpi','POLARIS Monitor',BarChart3,'Performances réseau, KPI, statistiques et détection des anomalies.','Network performance, KPIs, statistics and anomaly detection.'],
  ['live','POLARIS Live',Radar,'Sessions et trafic en temps réel, suivi de l’activité réseau.','Real-time sessions and traffic, with live network activity.'],
  ['nodes','POLARIS Nodes',Network,'Topologie réseau et administration des nœuds.','Network topology and node administration.'],
];

const SEVERITY = {
  critical: {icon:CircleAlert,fr:'Critique',en:'Critical'},
  warning: {icon:AlertTriangle,fr:'Vigilance',en:'Warning'},
  information: {icon:Info,fr:'Information',en:'Information'},
};
const ALERT_TEXT = {
  'health-unavailable':['Contrôle de santé indisponible','L’état de la plateforme ne peut pas être vérifié.','Health check unavailable','The platform status cannot be verified.'],
  'import-blocked':['Import en continu bloqué','Les nouvelles captures ne sont pas publiées.','Continuous import blocked','New captures are not being published.'],
  'capture-stopped':['Capture interrompue','La plateforme signale un blocage ou un échec de la capture.','Capture interrupted','The platform reports a blocked or failed capture.'],
  'capture-quota':['Quota de capture dépassé','Le stock de capture dépasse son plafond configuré.','Capture quota exceeded','Capture-owned storage exceeds its configured cap.'],
  'quarantine':['Segments en quarantaine','Des segments restent exclus de l’ingestion.','Segments in quarantine','Segments remain excluded from ingestion.'],
  'disk':['Espace disque sous surveillance','La consommation a atteint un seuil de la politique de stockage.','Disk usage threshold reached','Usage has reached a configured storage policy threshold.'],
};
const CAPTURE_STATE = {
  CAPTURING:['En cours','Running','normal'],
  RUNNING:['En cours','Running','normal'],
  ACTIVE:['En cours','Running','normal'],
  STARTING:['Démarrage','Starting','warning'],
  STOPPING:['Arrêt en cours','Stopping','warning'],
  PROCESSING:['Traitement','Processing','neutral'],
  COMPLETED:['Terminée','Completed','neutral'],
  COMPLETED_EMPTY:['Terminée sans capture','Completed without capture','neutral'],
  IDLE:['Inactive','Idle','neutral'],
  READY:['Prête','Ready','neutral'],
  BLOCKED:['Bloquée','Blocked','critical'],
  FAILED:['En échec','Failed','critical'],
};
const formatTime = (time,lang) => new Intl.DateTimeFormat(lang==='en'?'en-GB':'fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'UTC'}).format(time);

function CaptureActivityChart({metrics,lang,L,number}) {
  const days = dailyCaptureActivity(metrics);
  const known = days.filter(day=>day.value!==null);
  const max = Math.max(1,...known.map(day=>day.value));
  const dateFormat = new Intl.DateTimeFormat(lang==='en'?'en-GB':'fr-FR',{day:'2-digit',month:'2-digit',timeZone:'UTC'});
  const fullDate = new Intl.DateTimeFormat(lang==='en'?'en-GB':'fr-FR',{dateStyle:'full',timeZone:'UTC'});
  return <div className="px-3 pb-3 pt-2">
    <p className="mb-2 text-[11px] text-muted-foreground">{L('Événements UE par jour','UE events per day')} · UTC</p>
    <svg viewBox="0 0 560 160" className="block w-full text-muted-foreground tabular-nums" role="img" aria-label={L('Événements UE quotidiens sur sept jours','Daily UE events over seven days')}>
      {[30,70,110].map(y=><line key={y} x1="12" x2="548" y1={y} y2={y} stroke="var(--border-subtle)" strokeDasharray="3 4"/>)}
      <line x1="12" x2="548" y1="126" y2="126" stroke="var(--border)"/>
      {days.map((day,index)=>{
        const x=50+index*76;
        const height=day.value===null?0:day.value/max*92;
        return <g key={day.date}>
          <title>{fullDate.format(day.time)} : {day.value===null?L('donnée indisponible','data unavailable'):`${number.format(day.value)} ${L('événements UE','UE events')}`}</title>
          {day.value===null ? <><rect x={x-18} y="32" width="36" height="94" rx="3" fill="none" stroke="var(--border)" strokeDasharray="3 4"/><text x={x} y="82" textAnchor="middle" fill="currentColor" fontSize="14">—</text></> : <><rect x={x-18} y={126-height} width="36" height={height} rx="3" fill="var(--polaris-teal)"/><text x={x} y={118-height} textAnchor="middle" fill="currentColor" fontSize="11">{number.format(day.value)}</text></>}
          <text x={x} y="148" textAnchor="middle" fill="currentColor" fontSize="11">{dateFormat.format(day.time)}</text>
        </g>;
      })}
    </svg>
    <p className="mt-1 text-[11px] text-muted-foreground">{known.length===0?L('Historique quotidien des événements UE indisponible','Daily UE event history unavailable'):L('— : donnée non servie · journée en cours incluse','—: data not provided · includes current day')}</p>
  </div>;
}

export default function Home({setPage,onNew,hidden,admin,demo,metrics,health,safety,alerts,lang,alertFocus}) {
  const L = (fr,en) => lang==='en'?en:fr;
  const number = new Intl.NumberFormat(lang==='en'?'en-GB':'fr-FR',{maximumFractionDigits:1});
  const percent = new Intl.NumberFormat(lang==='en'?'en-GB':'fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
  const fmt = value => nonNegative(value)===null?'—':number.format(value);
  const pct = value => nonNegative(value)===null?'—':`${percent.format(value)} %`;
  const demoMetrics = useMetrics();
  const m = (demo ? demoMetrics : metrics).data?.data;
  const h = health.data?.data;
  const storage = safety.data?.data;
  const alertPanel = useRef(null);
  useEffect(()=>{
    if (!alertFocus) return;
    alertPanel.current?.focus({preventScroll:true});
    alertPanel.current?.scrollIntoView?.({block:'nearest'});
  },[alertFocus]);

  const capture = CAPTURE_STATE[String(m?.capture_state??'').toUpperCase()] ?? ['—','—','neutral'];
  const traffic = captureTraffic(m,h);
  const quarantine = h?.quarantined_segments?.count;
  const diskBytes = nonNegative(storage?.filesystem?.available_bytes);
  const disk = diskBytes!==null ? `${number.format(diskBytes/1024**3)} ${L('Gio','GiB')}` : pct(storage?.free_percent);
  const stock = captureStock(m,h);
  const gib = bytes => bytes===null?'—':number.format(bytes/1024**3);
  const stockValue = stock.exceeded ? `${gib(stock.usedBytes)} ${L('Gio','GiB')} / ${L('plafond','limit')} ${gib(stock.limitBytes)} ${L('Gio','GiB')}` : pct(stock.percent);
  const lastUe = traffic.lastUeEventAt===null ? undefined : `${L('Dernier événement UE','Last UE event')} : ${formatTime(traffic.lastUeEventAt,lang)} UTC`;
  const kpis = [
    ['capture',L('État de capture','Capture state'),traffic.noUeTraffic?L('En direct · aucun trafic UE','Live · no UE traffic'):L(capture[0],capture[1]),traffic.noUeTraffic?'warning':capture[2],lastUe],
    ['probes',L('Sondes','Probes'),nonNegative(m?.probes_online)!==null&&nonNegative(m?.probes_total)!==null?`${fmt(m.probes_online)} / ${fmt(m.probes_total)}`:'—','muted',L('Sondes disponibles / total','Available probes / total')],
    ['ingested',L('Segments ingérés','Ingested segments'),fmt(m?.segments_ingested),'normal'],
    ['failures',L('Échecs d’ingestion','Ingestion failures'),fmt(m?.ingestion_failures),m?.ingestion_failures>0?'warning':'normal'],
    ['quarantine-count',L('Segments quarantinés','Quarantined segments'),fmt(quarantine),quarantine>0?'warning':'normal'],
    ['capture-stock-percent',L('Stock capture','Capture storage'),stockValue,stock.exceeded?'critical':'normal',stock.exceeded?L('Quota dépassé','Quota exceeded'):L('Du quota de capture','Of capture quota')],
  ];
  const platformRows = [
    [L('Segments en attente','Pending segments'),fmt(m?.pending_segments)],
    [L('Segments ouverts','Open segments'),fmt(m?.open_segments)],
    [L('Segments sans événement','Segments without events'),fmt(m?.zero_event_segments)],
    [L('Disque disponible','Available disk space'),disk,alerts.find(alert=>alert.id==='disk')?.severity],
  ];
  const actions = [
    ['templates','kpi',LayoutGrid,L('Ouvrir un template','Open a template')],
    ['sessions','sessions',Layers,L('Explorer un run','Explore a run')],
    ['live','live',Radar,L('Trace live','Live trace')],
  ];
  return <WatermarkedWorkspace as="main" className="home-shell" watermark={false}>
    <div className="home-content">
      <header className="home-heading">
        <h1>{L('Vue d’ensemble','Overview')}</h1>
        <div className="home-actions">
          {actions.filter(([,module])=>isVisible(hidden,module)).map(([target,,Icon,label])=><button type="button" className="home-action" key={target} onClick={()=>setPage(target)}><Icon aria-hidden="true"/>{label}</button>)}
          {isVisible(hidden,'sessions')&&<button type="button" className="home-action home-primary" onClick={onNew}><Plus aria-hidden="true"/>{L('Nouvelle analyse','New analysis')}</button>}
        </div>
      </header>

      <section aria-labelledby="home-modules">
        <h2 className="home-section-title" id="home-modules">{L('Modules POLARIS','POLARIS modules')}</h2>
        <div className="home-modules scroll-thin" style={{'--home-module-teal':accentOf('cyan')}}>
          {MODULES.map(([key,name,Icon,fr,en])=>{
            const restricted = key==='nodes'&&!admin;
            return <button type="button" className="home-module" disabled={restricted} onClick={()=>setPage(key)} key={key}>
              <span className="home-module-heading">
                <span className="home-module-icon"><Icon aria-hidden="true" strokeWidth={1.6}/></span>
                <span>
                  <span className="home-module-name">{name}</span>
                  {restricted&&<span className="home-module-role">{L('ADMINISTRATEUR','ADMINISTRATOR')}</span>}
                </span>
              </span>
              <span className="home-module-description">{L(fr,en)}</span>
              <span className="home-module-open">{L('Ouvrir','Open')} <ArrowRight aria-hidden="true"/></span>
            </button>;
          })}
        </div>
      </section>

      <section aria-labelledby="home-supervision">
        <h2 className="home-section-title" id="home-supervision">{L('Supervision de la plateforme','Platform supervision')}</h2>
        <dl className="home-kpis">{kpis.map(([key,label,value,tone,note])=><div key={key} className="home-kpi">
          <dt>{label}</dt>
          <dd data-tone={value==='—'?'muted':tone} data-testid={key}>{value}</dd>
          {note&&<span className="home-kpi-note">{note}</span>}
        </div>)}</dl>
      </section>

      <div className="home-secondary">
        <section className="home-panel" aria-labelledby="home-capture">
          <div className="home-panel-heading"><h2 id="home-capture">{L('Activité de capture','Capture activity')}</h2><span>{L('7 derniers jours','Last 7 days')}</span></div>
          <CaptureActivityChart metrics={m} lang={lang} L={L} number={number}/>
        </section>

        <section className="home-panel" aria-labelledby="home-platform">
          <div className="home-panel-heading"><h2 id="home-platform">{L('État de la plateforme','Platform status')}</h2><HardDrive size={15} aria-hidden="true"/></div>
          <dl className="home-platform-list">{platformRows.map(([label,value,tone])=><div key={label}>
            <dt>{tone&&<span aria-hidden="true" className="home-status-dot" data-tone={tone}/>} {label}</dt>
            <dd data-tone={value==='—'?'muted':tone||'normal'}>{value}</dd>
          </div>)}</dl>
        </section>

        <section className="home-panel" ref={alertPanel} tabIndex={-1} aria-labelledby="home-alerts">
          <div className="home-panel-heading"><h2 id="home-alerts">{L('Alertes','Alerts')}</h2>{alerts.length>0&&<span>{alerts.length}</span>}</div>
          {alerts.length?<ul className="home-alert-list">{alerts.map(alert=>{
            const [titleFr,detailFr,titleEn,detailEn] = ALERT_TEXT[alert.id];
            const severity = SEVERITY[alert.severity];
            const Icon = severity.icon;
            return <li key={alert.id} className="home-alert" data-tone={alert.severity}>
              <Icon size={16} aria-hidden="true"/>
              <div><p>{L(titleFr,titleEn)}{alert.count!=null?` · ${fmt(alert.count)}`:''}</p><small>{L(detailFr,detailEn)}</small></div>
              <span className="sr-only">{L(severity.fr,severity.en)}</span>
            </li>;
          })}</ul> : <p className="home-unavailable">{L('Aucune alerte active','No active alerts')}</p>}
        </section>
      </div>
    </div>
  </WatermarkedWorkspace>;
}
