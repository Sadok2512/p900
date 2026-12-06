import rows from './reference-catalogue.json';
import type {CatalogueKpi} from './catalogue-charts';

export type ReferenceKpi=CatalogueKpi&{source:'reference';catalogueId:string;code:string;definition:string;documentState:string;status:'not_connected'|'not_decoded';value:null;num?:string;den?:string;refs:string};
export const REFERENCE_GROUPS=['Santé sonde','Global','LTE','5G SA','Voix & IMS','Services & Usages','Qualité de transport','Causes de libération'];
const references='TS 36.413 §9.2.1.3 · TS 38.413 §9.3.1.2 · TS 24.301 · TS 24.501 · TS 32.425 · TS 28.552 · TS 28.554 · RFC 3261 · Q.850';
const units:Record<string,string>={PLT_PROBES_ONLINE:'%',PLT_CAPTURE_THROUGHPUT:'bit/s',PLT_CAPTURE_PPS:'paquets/s',PLT_IMPORT_LAG:'s',PLT_IMPORT_STOCK:'Gio',PLT_DISK_HEADROOM:'%',PLT_LAST_UE_EVENT:'UTC',PLT_API_LATENCY_P95:'ms',VOX_RTP_LOSS:'%',VOX_RTP_JITTER:'ms',TRP_TCP_ZERO_WIN:'count',TRP_USER_TPUT_DL:'Mbit/s',TRP_USER_TPUT_UL:'Mbit/s'};
function unit(code:string,description:string):string {
  if(units[code])return units[code];
  if(/_SR$|_DR$|_RATE$|_SHARE$|_RETRANS_RATE$|_OOO_RATE$/.test(code))return '%';
  if(/\(ms\)/.test(description)||/_T$/.test(code))return 'ms';
  if(/\(s\)/.test(description))return 's';
  if(/Nombre de|Nombre d’|Libérations|Fins d'appel|Appels sans réponse|Segments exclus/.test(description))return 'count';
  return '—';
}
export const REFERENCE_ROWS=rows;
export const REFERENCE_KPIS:ReferenceKpi[]=rows.flatMap(row=>{
  const base:ReferenceKpi={...row,id:row.code,source:'reference',status:row.status==='not_decoded'?'not_decoded':'not_connected',value:null,unit:unit(row.code,row.definition),refs:references};
  const pieces=row.definition.split(' / ');
  base.num='—';base.den='—';
  if(pieces.length===2&&pieces[0]&&pieces[1]){base.num=pieces[0];base.den=pieces[1];}
  if(!row.code.startsWith('APP_'))return [base];
  // The document declares four measures per service category, not one numeric category KPI.
  return (['VOL_DL','VOL_UL','SESSIONS','TPUT_AVG'] as const).map(measure=>({...base,id:row.code+'_'+measure,code:row.code+'_'+measure,name:row.name+' · '+{VOL_DL:'Volume DL',VOL_UL:'Volume UL',SESSIONS:'Sessions',TPUT_AVG:'Débit moyen'}[measure],definition:row.definition+' · '+{VOL_DL:'Volume DL',VOL_UL:'Volume UL',SESSIONS:'Nombre de sessions',TPUT_AVG:'Débit moyen'}[measure],unit:measure==='SESSIONS'?'sessions':'—'}));
});
/** Reference definitions are never used to call a lab endpoint, even after refresh. */
export function canQueryCatalogueKpi(kpi:CatalogueKpi|undefined):boolean {
  return !!kpi&&kpi.source!=='reference'&&(!kpi.status||kpi.status==='computed')&&!kpi.id.startsWith('kpi.probe.');
}