// Per-UE definitions only. Never substitute platform-wide network series.
export const LIVE_KPIS = [
  {id:'dl',name:'DL Throughput',group:'Throughput',unit:'Mb/s',color:'var(--polaris-turquoise)'},
  {id:'ul',name:'UL Throughput',group:'Throughput',unit:'Mb/s',color:'var(--ifc-amber-fg)'},
  {id:'total',name:'Total Throughput',group:'Throughput',unit:'Mb/s',color:'var(--ifc-blue-fg)'},
] as const;