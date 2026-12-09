import { useState } from 'react';
import { Columns3, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuCheckboxItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { useQueryCatalog } from '@/lib/polaris-api/hooks';
import { SESSION_COLUMN_GROUPS, columnIsVisible, type ColumnVisibility } from './session-columns';
import { attributeColumnKey, attributeColumnTitle, attributeOptions, type AttributeColumn, type AttributeSelection } from './session-attributes';

type Column = { k: string; l: string };
const LEVELS = [['interface', 'Interface'], ['protocol', 'Protocole'], ['message', 'Message'], ['param_path', 'Attribut']] as const;

function AttributePicker({ onAdd, onClose }: { onAdd: (column: AttributeColumn) => void; onClose: () => void }) {
  const catalog = useQueryCatalog(true);
  const [selection, setSelection] = useState<AttributeSelection>({});
  const options = attributeOptions(catalog.data?.data, selection);
  const lists = [options.interfaces, options.protocols, options.messages, options.attributes];
  // Changer un niveau vide les niveaux suivants : la cascade reste cohérente.
  const choose = (level: number, value: string) => setSelection(current => {
    const next: AttributeSelection = {};
    LEVELS.forEach(([key], index) => { const kept = index < level ? current[key] : index === level ? value : ''; if (kept) next[key] = kept; });
    return next;
  });
  const { interface: iface, protocol, message, param_path } = selection;
  const complete = iface && protocol && message && param_path ? { interface: iface, protocol, message, param_path } : null;
  return <div role="group" aria-label="Colonne d'attribut" className="grid gap-1.5 p-2" onKeyDown={event => event.stopPropagation()}>
    {catalog.isFetching || catalog.isPending ? <div role="status" className="text-[12px] text-muted-foreground">Chargement du catalogue…</div>
      : catalog.isError ? <div role="alert" className="text-[12px] text-warning">Catalogue indisponible. <button type="button" className="underline" onClick={() => void catalog.refetch()}>Réessayer</button></div>
      : !options.interfaces.length ? <div className="text-[12px] text-muted-foreground">Aucun attribut observé dans le catalogue.</div>
      : LEVELS.map(([key, label], index) => <label key={key} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-[12px] text-muted-foreground">{label}
        <select aria-label={label} value={selection[key] ?? ''} disabled={!lists[index]?.length} onChange={event => choose(index, event.target.value)} className="h-7 min-w-0 rounded-md border border-border bg-card px-1.5 text-[12px] text-foreground disabled:opacity-50">
          <option value="">—</option>{(lists[index] ?? []).map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>)}
    <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="outline" size="sm" onClick={onClose}>Annuler</Button><Button type="button" variant="outline" size="sm" className="border-brand text-brand hover:bg-brand-soft hover:text-brand" disabled={!complete} onClick={() => { if (complete) { onAdd(complete); onClose(); } }}>Ajouter</Button></div>
  </div>;
}

export default function SessionColumnSelector({ columns, defaults, choices, onChange, attributes = [], onAddAttribute, onRemoveAttribute }: {
  columns: Column[]; defaults: string[]; choices: ColumnVisibility; onChange: (choices: ColumnVisibility) => void;
  attributes?: AttributeColumn[]; onAddAttribute?: (column: AttributeColumn) => void; onRemoveAttribute?: (key: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const grouped = new Set<string>(SESSION_COLUMN_GROUPS.flatMap(group => [...group.keys]));
  const groups = [{ label: 'Colonnes existantes', keys: columns.filter(column => !grouped.has(column.k)).map(column => column.k) }, ...SESSION_COLUMN_GROUPS];
  return <DropdownMenu onOpenChange={open => { if (!open) setAdding(false); }}>
    <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 px-2.5 text-[12px]"><Columns3 className="size-3.5"/>Colonnes</Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-72">
      <div className="flex gap-2 p-1"><Button type="button" variant="outline" size="sm" onClick={() => onChange(Object.fromEntries(columns.map(column => [column.k, true])))}>Tout afficher</Button><Button type="button" variant="outline" size="sm" onClick={() => onChange({})}>Par défaut</Button></div>
      {onAddAttribute && <><DropdownMenuSeparator/>
        <DropdownMenuLabel className="text-[12px] text-muted-foreground">Colonnes d'attribut</DropdownMenuLabel>
        {attributes.map(column => { const key = attributeColumnKey(column), title = attributeColumnTitle(column); return <div key={key} className="flex h-7 items-center gap-2 px-2 text-[12px]"><span className="min-w-0 flex-1 truncate" title={`${column.interface} · ${column.protocol} · ${title}`}>{title}</span><button type="button" aria-label={`Retirer ${title}`} onClick={() => onRemoveAttribute?.(key)} className="text-muted-foreground hover:text-foreground"><X className="size-3.5"/></button></div>; })}
        {adding ? <AttributePicker onAdd={onAddAttribute} onClose={() => setAdding(false)}/> : <div className="p-1"><Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setAdding(true)}><Plus className="size-3.5"/>Colonne d'attribut</Button></div>}
      </>}
      {groups.map(group => <div key={group.label}><DropdownMenuSeparator/><DropdownMenuLabel className="text-[12px] text-muted-foreground">{group.label}</DropdownMenuLabel>{group.keys.map(key => {
        const column = columns.find(item => item.k === key);
        if (!column) return null;
        const label = key === 'core_type' ? 'core_type (EPC/5GC)' : key === 'qos' ? 'qos (5QI/QCI)' : grouped.has(key) ? key : column.l;
        return <DropdownMenuCheckboxItem key={key} className="text-[12px]" checked={columnIsVisible(key, defaults, choices)} onSelect={event => event.preventDefault()} onCheckedChange={checked => onChange({ ...choices, [key]: checked === true })}>{label}</DropdownMenuCheckboxItem>;
      })}</div>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}
