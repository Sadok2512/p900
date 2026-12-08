import { LibraryRatBadge } from '../LibraryDataTable';
import type { DashboardTechnology } from './dashboard-technology';

// Same badge as the Queries list: ALL grey, LTE green, NR blue.
export function DashboardTechnologyBadge({value,english=false}:{value:DashboardTechnology;english?:boolean}) {
  return <LibraryRatBadge rat={value} className="dashboard-technology" title={(english?'Technology: ':'Technologie : ')+value}/>;
}
