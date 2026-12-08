import { ChartLine, Hash, Heading, Minus, Plus, TextAlignStart } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { WidgetType } from './dashboard-content';

export const WIDGET_TYPES = [
  ['graph','Graphique','Graph',ChartLine],['header','En-tête','Header',Heading],
  ['text','Texte','Text',TextAlignStart],['separator','Séparateur','Separator',Minus],
  ['value','Valeur KPI','Single Value KPI',Hash],
] as const;

/** Single floating "add widget" button of the dashboard workspace; its menu opens above it. */
export default function WidgetInsertion({onAdd,english,disabled=false}:{onAdd:(type:WidgetType)=>void;english:boolean;disabled?:boolean}) {
  const title=english?'Add widget':'Ajouter un widget';
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><button type="button" className="dashboard-add" aria-label={title} title={title} disabled={disabled}><Plus aria-hidden="true"/></button></DropdownMenuTrigger>
    <DropdownMenuContent side="top" align="end" sideOffset={8} collisionPadding={12} className="kpi-module dashboard-actions-list">
      {WIDGET_TYPES.map(([type,fr,en,Icon])=><DropdownMenuItem key={type} onSelect={()=>onAdd(type)}><Icon/>{english?en:fr}</DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}
