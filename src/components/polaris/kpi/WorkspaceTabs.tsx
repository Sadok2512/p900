import { ChartNoAxesCombined, PanelsTopLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function WorkspaceTabs({value,onChange,t}:{value:string;onChange:(value:string)=>void;t:(label:string)=>string}) {
  return <nav className="kpi-workspace-tabs" aria-label={t('Navigation KPI')}>
    {([['dash','Dashboards',PanelsTopLeft],['catalog','Catalogue KPI',ChartNoAxesCombined]] as const).map(([key,label,Icon])=>
      <Button key={key} type="button" variant="ghost" size="sm" aria-label={t(label)} title={t(label)} aria-current={value===key?'page':undefined} onClick={()=>onChange(key)}>
        <Icon size={16} strokeWidth={1.6} aria-hidden="true"/><span>{t(label)}</span>
      </Button>)}
  </nav>;
}