import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, BarChart3, CircleAlert, HardDrive, Info, Network, Plus, Radar, Search } from 'lucide-react';
import { useMetrics } from '@/lib/polaris-api';
import { Button } from '@/components/ui/button';
import PolarisCartesian from '../kpi/PolarisCartesian';
import { ChartLegend } from '../kpi/PolarisChart';
import StatusIndicator from '../ui/StatusIndicator';
import { captureStatus, captureTone } from '../ui/StatusBar';
import WatermarkedWorkspace from '../ui/WatermarkedWorkspace';
import { isVisible } from '../admin/modules';
import { nonNegative, captureStock, captureTraffic, dailyCaptureActivity } from './telemetry';

const MODULES = [
  ['sessions','Analyzer',Search,['Sessions et signalisation','Call Flow et décodage'],['Sessions and signaling','Call flow and decoding']],
  ['kpi','KPI',BarChart3,['Performances réseau','Catalogue et dashboards'],['Network performance','Catalogue and dashboards']],
  ['live','Live',Radar,['Sessions en temps réel','Suivi du trafic réseau'],['Real-time sessions','Network traffic monitoring']],
  ['nodes','Nodes',Network,['Topologie du réseau','Gestion des sondes'],['Network topology','Probe management']],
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
const formatTime = (time,lang) => new Intl.DateTimeFormat(lang==='en'?'en-GB':'fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'UTC'}).format(time);

const DAY_MS=86_400_000;

function CaptureActivityChart({metrics,error,pending,lang,L,number}) {
  const days=dailyCaptureActivity(metrics);
  const known=days.filter(day=>day.value!==null);
  const today=days.at(-1);
  const dateFormat=new Intl.DateTimeFormat(lang==='en'?'en-GB':'fr-FR',{day:'2-digit',month:'2-digit',timeZone:'UTC'});
  const fullDate=new Intl.DateTimeFormat(lang==='en'?'en-GB':'fr-FR',{dateStyle:'full',timeZone:'UTC'});
  const name=L('Événements UE par jour','UE events per day');
  const label=L('Événements UE quotidiens sur sept jours','Daily UE events over seven days');
  const color='var(--polaris-teal)';
  const [visible,setVisible]=useState(true);
  const status=error?{text:L('Mesures de capture indisponibles','Capture measurements unavailable'),error:true,partial:known.length>0}
    :pending?{text:L('Chargement des mesures…','Loading measurements…')}
    :!known.length?{text:L('— · Aucune mesure disponible','— · No measurements available')}:undefined;
  const describe=(time)=>{
    const day=days.find(item=>item.time===time);
    const detail=day?.value==null?L('Donnée manquante','Missing measurement'):
      `${number.format(day.value)} ${L('événements UE','UE events')}`;
    const partial=time===today?.time?` · ${L('Journée en cours, partielle','Current day, partial')}`:'';
    return `${fullDate.format(time)} · UTC${partial} · ${detail}`;
  };
  return <div className="home-capture-chart">
    <div className="home-capture-plot">
      <PolarisCartesian label={label} english={lang==='en'} zone="UTC" status={status}
        bounds={{from:days[0].time-DAY_MS/2,to:today.time+DAY_MS/2}}
        xValues={days.map(day=>day.time)} timeLabel={time=>dateFormat.format(time)+(time===today.time?'*':'')}
        tooltipLabel={describe} barSpan={DAY_MS} axes={{left:{title:L('Événements UE','UE events'),min:0}}}
        data={visible?[{id:'capture-daily',name,unit:L('événements','events'),color,kind:'bar',axis:'left',barWidth:.45,points:days}]:[]}/>
    </div>
    <ChartLegend items={[{id:'capture-daily',name:name+' · UTC',color,kind:'bar',visible}]} onToggle={()=>setVisible(value=>!value)}/>
    <p className="home-chart-note">{L('* Journée en cours partielle · Jours sans mesure : —','* Current day is partial · Missing measurements: —')}</p>
    <ul className="sr-only" aria-label={label}>{days.map(day=><li key={day.date}>{describe(day.time)}</li>)}</ul>
  </div>;
}

export default function Home({setPage,onNew,hidden,admin,demo,metrics,health,safety,alerts,lang,alertFocus}) {
  const L = (fr,en) => lang==='en'?en:fr;
  const number = new Intl.NumberFormat(lang==='en'?'en-GB':'fr-FR',{maximumFractionDigits:1});
  const percent = new Intl.NumberFormat(lang==='en'?'en-GB':'fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
  const fmt = value => nonNegative(value)===null?'—':number.format(value);
  const pct = value => nonNegative(value)===null?'—':`${percent.format(value)} %`;
  const demoMetrics = useMetrics();
  const captureMetrics = demo ? demoMetrics : metrics;
  const m = captureMetrics.data?.data;
  const metricsError=captureMetrics.error;
  const h = health.data?.data;
  const storage = safety.data?.data;
  const alertPanel = useRef(null);
  const [showAllAlerts,setShowAllAlerts]=useState(false);
  useEffect(()=>{
    if (!alertFocus) return;
    alertPanel.current?.focus({preventScroll:true});
    alertPanel.current?.scrollIntoView?.({block:'nearest'});
  },[alertFocus]);

  const capture = captureStatus(m?.capture_state,captureMetrics.isPending,metricsError);
  const traffic = captureTraffic(m,h);
  const quarantine = h?.quarantined_segments?.count;
  const diskBytes = nonNegative(storage?.filesystem?.available_bytes);
  const disk = diskBytes!==null ? `${number.format(diskBytes/1024**3)} ${L('Gio','GiB')}` : pct(storage?.free_percent);
  const stock = captureStock(m,h);
  const gib = bytes => `${number.format(bytes/1024**3)} ${L('Gio','GiB')}`;
  const stockValue = stock.usedBytes===null?'—':gib(stock.usedBytes);
  const stockLimit = stock.limitBytes===null?undefined:`${L('Plafond','Limit')} ${gib(stock.limitBytes)}`;
  const captureNote = !metricsError&&traffic.noUeTraffic?L('Aucun trafic UE','No UE traffic'):undefined;
  const lastUe = traffic.lastUeEventAt===null ? undefined : `${L('Dernier événement UE','Last UE event')} : ${formatTime(traffic.lastUeEventAt,lang)} UTC`;
  const kpis = [
    ['capture',L('État de capture','Capture status'),<StatusIndicator tone={captureTone(capture)}>{capture}</StatusIndicator>,'neutral',captureNote??lastUe],
    ['probes',L('Sondes','Probes'),nonNegative(m?.probes_online)!==null&&nonNegative(m?.probes_total)!==null?`${fmt(m.probes_online)} / ${fmt(m.probes_total)}`:'—','muted',L('Sondes disponibles / total','Available probes / total')],
    ['ingested',L('Segments ingérés','Ingested segments'),fmt(m?.segments_ingested),'normal'],
    ['failures',L('Échecs d’ingestion','Ingestion failures'),fmt(m?.ingestion_failures),m?.ingestion_failures>0?'warning':'normal'],
    ['quarantine-count',L('Segments quarantinés','Quarantined segments'),fmt(quarantine),quarantine>0?'warning':'normal'],
    ['capture-stock-percent',L('Stockage capture','Capture storage'),stockValue,stock.exceeded?'critical':'normal',stockLimit],
  ];
  const platformRows = [
    [L('Segments en attente','Pending segments'),fmt(m?.pending_segments)],
    [L('Segments ouverts','Open segments'),fmt(m?.open_segments)],
    [L('Segments sans événement','Segments without events'),fmt(m?.zero_event_segments)],
    [L('Disque disponible','Available disk space'),disk,alerts.find(alert=>alert.id==='disk')?.severity],
  ];
  return <WatermarkedWorkspace as="main" className="home-shell" watermark={false}>
    <div className="home-content">
      <header className="home-heading">
        <div>
          <h1>{L('Bienvenue sur POLARIS','Welcome to POLARIS')}</h1>
          <p>{L('Analyse, diagnostic et supervision des réseaux mobiles 4G et 5G.','Analysis, troubleshooting and monitoring of 4G and 5G mobile networks.')}</p>
        </div>
        {isVisible(hidden,'sessions')&&<Button type="button" className="home-primary" onClick={onNew}><Plus aria-hidden="true"/>{L('Nouvelle analyse','New Analysis')}</Button>}
      </header>

      <section aria-label={L('Modules principaux','Main modules')}>
        <div className="home-modules">
          {MODULES.map(([key,name,Icon,fr,en])=>{
            const restricted = key==='nodes'&&!admin;
            return <button type="button" className="home-module" disabled={restricted||!isVisible(hidden,key)} onClick={()=>setPage(key)} key={key}>
              <span className="home-module-heading">
                <span className="home-module-icon"><Icon aria-hidden="true" strokeWidth={1.6}/></span>
                <span>
                  <span className="home-module-name">{name}</span>
                  {restricted&&<span className="home-module-role">{L('ADMINISTRATEUR','ADMINISTRATOR')}</span>}
                </span>
              </span>
              <span className="home-module-description">{L(fr,en).map(line=><span key={line}>{line}</span>)}</span>
              <span className="home-module-open"><ArrowRight aria-hidden="true"/></span>
            </button>;
          })}
        </div>
      </section>

      <section className="home-supervision" aria-labelledby="home-supervision">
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
          <CaptureActivityChart metrics={m} error={metricsError} pending={captureMetrics.isPending} lang={lang} L={L} number={number}/>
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
          {alerts.length?<ul className="home-alert-list">{alerts.slice(0,showAllAlerts?alerts.length:2).map(alert=>{
            const [titleFr,detailFr,titleEn,detailEn] = ALERT_TEXT[alert.id];
            const severity = SEVERITY[alert.severity];
            const Icon = severity.icon;
            return <li key={alert.id} className="home-alert" data-tone={alert.severity}>
              <Icon size={16} aria-hidden="true"/>
              <div><p>{L(titleFr,titleEn)}{alert.count!=null?` · ${fmt(alert.count)}`:''}</p><small>{L(detailFr,detailEn)}</small></div>
              <span className="sr-only">{L(severity.fr,severity.en)}</span>
            </li>;
          })}</ul> : <p className="home-unavailable">{L('Aucune alerte active','No active alerts')}</p>}
          {alerts.length>2&&<Button type="button" variant="ghost" size="sm" className="home-alerts-action" aria-expanded={showAllAlerts} onClick={()=>setShowAllAlerts(value=>!value)}>
            {showAllAlerts?L('Réduire les alertes','Show fewer alerts'):L('Voir les alertes','View Alerts')}
          </Button>}
        </section>
      </div>
    </div>
  </WatermarkedWorkspace>;
}
