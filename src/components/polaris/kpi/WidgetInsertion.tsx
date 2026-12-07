import { ChartLine, Heading, Minus, Plus, Type, Hash } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { WidgetType } from './dashboard-content';

const choices = [
  ['graph','Graphique','Graph',ChartLine],['header','En-tête','Header',Heading],
  ['text','Texte','Text',Type],['separator','Séparateur','Separator',Minus],
  ['value','Valeur KPI','Single Value KPI',Hash],
] as const;

export default function WidgetInsertion({onAdd,english,empty=false,disabled=false}:{onAdd:(type:WidgetType)=>void;english:boolean;empty?:boolean;disabled?:boolean}) {
  const title=english?'Add widget':'Ajouter un widget';
  return <div className={empty?'dashboard-insertion dashboard-insertion-empty':'dashboard-insertion'}>
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button type="button" size="icon" variant="outline" aria-label={title} title={title} disabled={disabled}><Plus size={14}/></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="center">{choices.map(([type,fr,en,Icon])=><DropdownMenuItem key={type} onSelect={()=>onAdd(type)}><Icon/>{english?en:fr}</DropdownMenuItem>)}</DropdownMenuContent>
    </DropdownMenu>
    {empty&&<span>{english?'Add your first widget.':'Ajouter votre premier widget.'}</span>}
  </div>;
}
