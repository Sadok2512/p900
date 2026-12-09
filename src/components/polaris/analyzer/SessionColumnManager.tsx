import { useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Braces, Columns3, Copy, GripVertical, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import ActionMenu from '../kpi/ActionMenu';
import { attributeSourceLabel, type AttributeColumn } from './session-attributes';
import DocHelp from '../docs/DocHelp';
import { COLUMN_HELP, COLUMNS_HELP_SLUG } from '../docs/docs-rules';

export type ManagedColumn = { k: string; l: string; visible: boolean; mandatory: boolean; pinned: boolean; group?: 'xdr'; note?: string; attribute?: AttributeColumn };
type Props = {
  columns: ManagedColumn[]; english?: boolean;
  onToggle: (key: string, visible: boolean) => void; onShowAll: () => void; onHideAll: () => void; onDefault: () => void;
  onReorder: (moved: string, target: string) => void; onPin: (key: string) => void;
  onAdd: () => void; onEdit: (column: AttributeColumn) => void; onDuplicate: (column: AttributeColumn) => void; onDelete: (column: AttributeColumn) => void;
};

/** Gestion des colonnes du tableau Sessions : visibilité et ordre appliqués tout de suite.
 *  La configuration d'une colonne d'attribut se fait dans un dialogue séparé. */
export default function SessionColumnManager({ columns, english = false, onToggle, onShowAll, onHideAll, onDefault, onReorder, onPin, onAdd, onEdit, onDuplicate, onDelete }: Props) {
  const L = (fr: string, en: string) => english ? en : fr;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const needle = query.trim().toLowerCase();
  const matches = (column: ManagedColumn) => !needle || `${column.l} ${column.attribute ? `${attributeSourceLabel(column.attribute)} ${column.attribute.param_path}` : ''}`.toLowerCase().includes(needle);
  const standard = columns.filter(column => !column.attribute && column.group !== 'xdr' && matches(column));
  const xdr = columns.filter(column => !column.attribute && column.group === 'xdr' && matches(column));
  const custom = columns.filter(column => column.attribute && matches(column));
  const visible = columns.filter(column => column.visible).length;
  const leave = (action: () => void) => { setOpen(false); action(); };
  const drag = (key: string) => ({
    draggable: true,
    'data-over': over === key && dragged !== key ? 'true' : undefined,
    onDragStart: (event: DragEvent) => { setDragged(key); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', key); },
    onDragOver: (event: DragEvent) => { if (dragged) { event.preventDefault(); setOver(key); } },
    onDrop: (event: DragEvent) => { event.preventDefault(); if (dragged && dragged !== key) onReorder(dragged, key); setDragged(null); setOver(null); },
    onDragEnd: () => { setDragged(null); setOver(null); },
  });
  // Clavier : les flèches déplacent la colonne d'un rang dans sa liste.
  const handle = (column: ManagedColumn, group: ManagedColumn[]) => <button type="button" aria-label={`${L('Déplacer', 'Move')} ${column.l}`} title={L('Glisser pour réordonner (ou flèches haut/bas)', 'Drag to reorder (or up/down arrows)')}
    onKeyDown={(event: KeyboardEvent) => {
      const neighbour = group[group.indexOf(column) + (event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0)];
      if (neighbour && neighbour !== column) { event.preventDefault(); onReorder(column.k, neighbour.k); }
    }} className="grid h-5 w-4 shrink-0 cursor-grab place-items-center rounded text-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-[var(--app-accent)]"><GripVertical size={13} /></button>;
  const box = (column: ManagedColumn) => <input type="checkbox" className="accent-[var(--app-accent)]" aria-label={column.l} checked={column.visible} disabled={column.mandatory} onChange={event => onToggle(column.k, event.target.checked)} />;
  const row = 'flex items-center gap-1.5 rounded px-1 hover:bg-surface-2 data-[over=true]:shadow-[inset_0_2px_0_var(--app-accent)]';
  // Figer : la colonne reste à gauche du tableau pendant le défilement horizontal.
  const pin = (column: ManagedColumn) => <button type="button" aria-pressed={column.pinned} aria-label={`${column.pinned ? L('Libérer', 'Unpin') : L('Figer', 'Pin')} ${column.l}`} title={column.pinned ? L('Figée à gauche — cliquer pour libérer', 'Pinned left — click to unpin') : L('Figer à gauche', 'Pin to the left')}
    onClick={() => onPin(column.k)} className={`grid h-6 w-6 shrink-0 place-items-center rounded hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-[var(--app-accent)] ${column.pinned ? 'text-brand' : 'text-subtle hover:text-foreground'}`}><Pin size={13} fill={column.pinned ? 'currentColor' : 'none'} /></button>;
  const plain = (column: ManagedColumn, group: ManagedColumn[]) => <div key={column.k} {...drag(column.k)} className={`${row} h-7`}>
    {handle(column, group)}
    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">{box(column)}<span className="truncate" title={column.l}>{column.l}</span></label>
    {COLUMN_HELP[column.k] && <DocHelp slug={COLUMNS_HELP_SLUG} anchor={COLUMN_HELP[column.k] ?? ''} label={column.l} english={english} />}
    {(column.mandatory || column.note) && <span className="shrink-0 text-[11px] text-subtle">{column.mandatory ? L('obligatoire', 'required') : column.note}</span>}
    {pin(column)}
  </div>;
  const heading = (label: string, count: number, children?: ReactNode) => <div className="flex items-center px-1 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground"><span>{label}</span><span className="ml-1.5 font-normal tabular-nums">{count}</span>{children}</div>;
  return <Popover open={open} onOpenChange={next => { setOpen(next); if (!next) setQuery(''); }}>
    <PopoverTrigger asChild>
      <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 px-2.5 text-[12px]" aria-label={L('Colonnes', 'Columns')}><Columns3 className="h-3.5 w-3.5" />{L('Colonnes', 'Columns')}</Button>
    </PopoverTrigger>
    <PopoverContent align="end" collisionPadding={12} aria-label={L('Gestion des colonnes', 'Column management')} className="flex max-h-(--radix-popover-content-available-height) w-[380px] max-w-[calc(100vw-24px)] flex-col gap-0 p-0 text-[12.5px]">
      <header className="flex h-9 shrink-0 items-center gap-2 border-b border-border px-3">
        <Columns3 className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="font-semibold text-foreground">{L('Colonnes', 'Columns')}</span>
        <span className="text-[11.5px] tabular-nums text-muted-foreground" aria-label={L('Colonnes visibles', 'Visible columns')}>{visible} {L(visible > 1 ? 'visibles' : 'visible', 'visible')}</span>
        <button type="button" aria-label={L('Fermer', 'Close')} onClick={() => setOpen(false)} className="ml-auto grid h-6 w-6 place-items-center rounded text-muted-foreground hover:bg-surface-2 hover:text-foreground"><X size={14} /></button>
      </header>
      <div className="shrink-0 space-y-1.5 border-b border-border p-2">
        <label className="flex h-7 items-center gap-1.5 rounded-md border border-border px-2 focus-within:border-[var(--app-accent)]">
          <Search size={13} className="text-muted-foreground" />
          <input aria-label={L('Rechercher une colonne', 'Search columns')} value={query} onChange={event => setQuery(event.target.value)} placeholder={L('Rechercher une colonne...', 'Search columns...')} className="min-w-0 flex-1 bg-transparent text-[12.5px] outline-none placeholder:text-subtle" />
        </label>
        <div className="flex gap-1.5">
          {([[L('Tout afficher', 'Show all'), onShowAll], [L('Tout masquer', 'Hide all'), onHideAll], [L('Par défaut', 'Default'), onDefault]] as const).map(([label, action]) =>
            <Button key={label} type="button" variant="outline" size="sm" className="h-6 flex-1 px-2 text-[11.5px] font-normal" onClick={action}>{label}</Button>)}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin px-2 pb-2">
        <section aria-label={L('Colonnes standard', 'Standard columns')}>
          {heading(L('Colonnes standard', 'Standard columns'), standard.length)}
          {standard.map(column => plain(column, standard))}
          {!standard.length && <p className="px-1 py-1 text-[12px] text-muted-foreground">{L('Aucune colonne ne correspond.', 'No column matches.')}</p>}
        </section>
        {xdr.length > 0 && <section aria-label="xDR">
          {heading('xDR', xdr.length)}
          {xdr.map(column => plain(column, xdr))}
        </section>}
        <section aria-label={L('Colonnes personnalisées', 'Custom columns')}>
          {heading(L('Colonnes personnalisées', 'Custom columns'), custom.length)}
          {custom.map(column => column.attribute && <div key={column.k} {...drag(column.k)} className={`${row} min-h-9 py-0.5`}>
            {handle(column, custom)}
            <Braces size={13} className="shrink-0 text-brand" />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-foreground" title={column.l}>{column.l}</div>
              <div className="truncate text-[11px] text-muted-foreground" title={`${attributeSourceLabel(column.attribute)} · ${column.attribute.param_path}`}>{attributeSourceLabel(column.attribute)}</div>
            </div>
            {box(column)}
            {pin(column)}
            <ActionMenu label={`${L('Actions pour', 'Actions for')} ${column.l}`} className="h-6 w-6">
              <DropdownMenuItem onSelect={() => { const target = column.attribute; if (target) leave(() => onEdit(target)); }}><Pencil />{L('Modifier', 'Edit')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => { if (column.attribute) onDuplicate(column.attribute); }}><Copy />{L('Dupliquer', 'Duplicate')}</DropdownMenuItem>
              <DropdownMenuItem className="dashboard-action-danger" onSelect={() => { if (column.attribute) onDelete(column.attribute); }}><Trash2 />{L('Supprimer', 'Delete')}</DropdownMenuItem>
            </ActionMenu>
          </div>)}
          {!custom.length && <p className="px-1 py-1 text-[12px] text-muted-foreground">{needle ? L('Aucune colonne ne correspond.', 'No column matches.') : L('Aucune colonne personnalisée.', 'No custom column yet.')}</p>}
        </section>
      </div>
      <footer className="shrink-0 border-t border-border p-2">
        <Button type="button" variant="outline" size="sm" className="h-7 w-full gap-1.5 border-brand text-[12px] text-brand hover:bg-brand-soft hover:text-brand" onClick={() => leave(onAdd)}><Plus className="h-3.5 w-3.5" />{L("Ajouter une colonne d'attribut", 'Add Attribute Column')}</Button>
      </footer>
    </PopoverContent>
  </Popover>;
}
