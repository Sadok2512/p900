export const NETWORK_KPI_FAVORITES_KEY = 'polaris-kpi-real-favorites';

export const NETWORK_KPIS = [
  { id:'kpi.sessions.total', name:'Sessions observées', en:'Observed sessions', group:'Réseau', unit:'sessions', definition:'Sessions dont le premier horodatage appartient à la tranche.', definitionEn:'Sessions whose first timestamp falls within the bucket.' },
  { id:'kpi.sessions.failed', name:'Sessions en échec', en:'Failed sessions', group:'Réseau', unit:'sessions', definition:'Sessions en échec dont le premier horodatage appartient à la tranche.', definitionEn:'Failed sessions whose first timestamp falls within the bucket.' },
  { id:'kpi.sessions.failure_ratio', name:'Taux d’échec des sessions', en:'Session failure rate', group:'Réseau', unit:'%', definition:'Sessions en échec / sessions observées, par tranche.', definitionEn:'Failed sessions divided by observed sessions in each bucket.' },
  { id:'kpi.registration.success_ratio', name:'Taux de réussite Registration', en:'Registration success rate', group:'5G SA', unit:'%', definition:'Parmi les sessions portant Registration Request, présence de Registration Accept ou InitialContextSetupResponse.', definitionEn:'Among sessions with Registration Request, presence of Registration Accept or InitialContextSetupResponse.' },
  { id:'kpi.pdu.success_ratio', name:'Taux de réussite PDU', en:'PDU setup success rate', group:'5G SA', unit:'%', definition:'Parmi les sessions portant PDUSessionResourceSetupRequest, présence de PDUSessionResourceSetupResponse.', definitionEn:'Among sessions with PDUSessionResourceSetupRequest, presence of PDUSessionResourceSetupResponse.' },
  { id:'kpi.causes.top', name:'Principales causes d’échec', en:'Top failure causes', group:'Réseau', unit:'sessions', definition:'Dix causes d’échec les plus fréquentes sur la période.', definitionEn:'Ten most frequent failure causes over the selected period.' },
] as const;

export const KPI_RANGES = [
  {label:'15 min',minutes:15,step:60}, {label:'1 h',minutes:60,step:60},
  {label:'6 h',minutes:360,step:300}, {label:'24 h',minutes:1440,step:300},
  {label:'7 j',minutes:10080,step:1800},
] as const;

export type NetworkSeries = {
  source?: string;
  ratio?: boolean;
  retention?: {from_ns?:string;to_ns?:string};
  points?: {t_ns:string;value:number|null;numerator?:number;denominator?:number}[];
  causes?: {domain:string;value:string;sessions:number}[];
  dimensions?:string[];
  additive?:boolean;
  partial?:boolean;
  series?: {id?:string;value:string;points:NonNullable<NetworkSeries['points']>}[];
};

export function kpiWindow(minutes:number,step:number,now:number) {
  const end = BigInt(Math.floor(now / (step*1000))*step) * 1_000_000_000n;
  return {from:String(end-BigInt(Math.round(minutes*60))*1_000_000_000n),to:String(end),step};
}
