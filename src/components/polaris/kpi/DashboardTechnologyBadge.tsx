import type { DashboardTechnology } from './dashboard-technology';

// Existing condition tones: neutral grey, LTE green, NR blue.
const tones={ALL:'other',LTE:'lte',NR:'nr'} as const;

export function DashboardTechnologyBadge({value,english=false}:{value:DashboardTechnology;english?:boolean}) {
  return <span className="polaris-cond query-technology dashboard-technology" data-cond={tones[value]}
    title={(english?'Technology: ':'Technologie : ')+value}>{value}</span>;
}
