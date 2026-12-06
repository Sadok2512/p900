import { ChartNoAxesCombined, PanelsTopLeft, Activity, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { workspaceTabClass, workspaceTabsClass } from '../LibraryControls';

export default function WorkspaceTabs({value,onChange,t,demo=false,children}:{value:string;onChange:(value:string)=>void;t:(label:string)=>string;demo?:boolean;children?:ReactNode}) {
  const tabs=[['dash','Dashboards',PanelsTopLeft],['catalog','Catalogue KPI',ChartNoAxesCombined]] as const;
  const demoTabs=[['anom','Anomalies',Activity],['builder','KPI Builder',Plus]] as const;
  return <nav className={workspaceTabsClass} aria-label={t('Navigation KPI')}>
    {(demo?[...tabs,...demoTabs]:tabs).map(([key,label,Icon])=>
      <button key={key} type="button" className={workspaceTabClass(value===key)} aria-current={value===key?'page':undefined} onClick={()=>onChange(key)}>
        <Icon className="size-3.5" strokeWidth={1.6} aria-hidden="true"/>{t(label)}
      </button>)}
    {children}
  </nav>;
}
