import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, BarChart3, CircleAlert, HardDrive, Info, Layers, LayoutGrid, Network, Plus, Radar, Search } from 'lucide-react';
import { useMetrics } from '@/lib/polaris-api';
import { accentOf } from '@/lib/polaris-ui/appThemes';
import WatermarkedWorkspace from '../ui/WatermarkedWorkspace';
import { isVisible } from '../admin/modules';
import { addCaptureSample, CAPTURE_WINDOW, captureRuns, nonNegative, captureStock, captureTraffic, captureActivity } from './telemetry';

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

function CaptureActivityChart({samples,lang,L,number,bps,earlierTraffic}) {
  const activity = captureActivity(samples,bps,earlierTraffic);
  if (!activity.observedTraffic) return <p className="home-capture-summary tabular-nums">
    {bps===null?'—':`${number.format(bps)} bit/s`} · {activity.inactiveSinceOpen
      ? L('aucune activité depuis l’ouverture de la page','no activity since opening the page')
      : L('historique serveur indisponible','server history unavailable')}
  </p>;
  const runs = captureRuns(samples);
  const known = runs.flat();
  if (!known.length) return <p className="home-unavailable">{L('Historique de débit indisponible.','Throughput history is unavailable.')}</p>;
  const end = samples.at(-1).time;
  const peak = Math.max(...known.map(sample=>sample.bps));
  const unit = peak>=1e9 ? [1e9,'Gbit/s'] : peak>=1e6 ? [1e6,'Mbit/s'] : peak>=1e3 ? [1e3,'kbit/s'] : [1,'bit/s'];
  const latest = samples.at(-1).bps;
  const max = peak ? Math.ceil(peak/unit[0]*2)/2*unit[0] : 1;
  const width = 560;
  const left = 53;
  const right = 548;
  const top = 14;
  const bottom = 111;
  const x = time => right-(end-time)/CAPTURE_WINDOW*(right-left);
  const y = bps => bottom-bps/max*(bottom-top);
  return <div className="home-chart">
    <svg viewBox={`0 0 ${width} 141`} role="img" aria-label={L('Débit de capture observé sur les 60 dernières minutes','Observed capture throughput over the last 60 minutes')}>
      {[0,0.5,1].map(fraction=><g key={fraction}>
        <line x1={left} x2={right} y1={y(max*fraction)} y2={y(max*fraction)} stroke="var(--border)"/>
        <text x={left-6} y={y(max*fraction)+4} textAnchor="end">{number.format(max*fraction/unit[0])}</text>
      </g>)}
      {[0,30,60].map(minutes=><text key={minutes} x={x(end-minutes*60_000)} y="130" textAnchor={minutes===0?'end':minutes===60?'start':'middle'}>{formatTime(end-minutes*60_000,lang)}</text>)}
      {runs.map(run=>{
        const positions = run.map(sample=>`${x(sample.time)},${y(sample.bps)}`).join(' ');
        const first = run[0], last = run.at(-1);
        return <g key={first.time}>
          {run.length>1 ? <>
            <polygon points={`${x(first.time)},${bottom} ${positions} ${x(last.time)},${bottom}`} fill="var(--polaris-teal)" fillOpacity=".08"/>
            <polyline points={positions} fill="none" stroke="var(--polaris-teal)" strokeWidth="1.7" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>
          </> : <circle cx={x(first.time)} cy={y(first.bps)} r="2" fill="var(--polaris-teal)"/>}
        </g>;
      })}
    </svg>
    <p>{latest!==null&&<strong data-tone="normal">{number.format(latest/unit[0])} {unit[1]} · </strong>}{L('UTC · données relevées pendant cette visite','UTC · samples collected during this visit')}</p>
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
  const [samples,setSamples] = useState([]);
  const seenTraffic = useRef(false);
  if (captureTraffic(m,h).bps>0) seenTraffic.current=true;
  const alertPanel = useRef(null);
  useEffect(()=>{
    if(!demo&&metrics.isSuccess&&!metrics.isRefetchError) setSamples(previous=>addCaptureSample(previous,m));
  },[m,demo,metrics.isSuccess,metrics.isRefetchError]);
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
          <div className="home-panel-heading"><h2 id="home-capture">{L('Activité de capture','Capture activity')}</h2><span>{L('Depuis l’ouverture','Since opening')}</span></div>
          <CaptureActivityChart samples={demo?[]:samples} lang={lang} L={L} number={number} bps={traffic.bps} earlierTraffic={seenTraffic.current}/>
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
