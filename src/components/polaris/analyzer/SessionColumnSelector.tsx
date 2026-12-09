import { Columns3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuCheckboxItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { SESSION_COLUMN_GROUPS, columnIsVisible, type ColumnVisibility } from './session-columns';

type Column = { k: string; l: string };
export default function SessionColumnSelector({ columns, defaults, choices, onChange }: {
  columns: Column[]; defaults: string[]; choices: ColumnVisibility; onChange: (choices: ColumnVisibility) => void;
}) {
  const grouped = new Set<string>(SESSION_COLUMN_GROUPS.flatMap(group => [...group.keys]));
  const groups = [{ label: 'Colonnes existantes', keys: columns.filter(column => !grouped.has(column.k)).map(column => column.k) }, ...SESSION_COLUMN_GROUPS];
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 px-2.5 text-[12px]"><Columns3 className="size-3.5"/>Colonnes</Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-72">
      <div className="flex gap-2 p-1"><Button type="button" variant="outline" size="sm" onClick={() => onChange(Object.fromEntries(columns.map(column => [column.k, true])))}>Tout afficher</Button><Button type="button" variant="outline" size="sm" onClick={() => onChange({})}>Par défaut</Button></div>
      {groups.map(group => <div key={group.label}><DropdownMenuSeparator/><DropdownMenuLabel className="text-[12px] text-muted-foreground">{group.label}</DropdownMenuLabel>{group.keys.map(key => {
        const column = columns.find(item => item.k === key);
        if (!column) return null;
        const label = key === 'core_type' ? 'core_type (EPC/5GC)' : key === 'qos' ? 'qos (5QI/QCI)' : grouped.has(key) ? key : column.l;
        return <DropdownMenuCheckboxItem key={key} className="text-[12px]" checked={columnIsVisible(key, defaults, choices)} onSelect={event => event.preventDefault()} onCheckedChange={checked => onChange({ ...choices, [key]: checked === true })}>{label}</DropdownMenuCheckboxItem>;
      })}</div>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}
