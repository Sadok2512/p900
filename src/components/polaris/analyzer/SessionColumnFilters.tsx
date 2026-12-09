import { useMemo, useState, type ReactNode } from 'react';
import { Filter, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DATE_OPS, DURATION_UNITS, NUMBER_OPS, TEXT_OPS, opLabel, opNeedsValue, parseUtcInput, unitFactor, utcInputValue, validFilter, type ColumnFilter, type FilterType, type Scalar } from './column-filters';

/** `server` : colonne d'attribut, filtrée par le lab ; seul « égal à » y est servi. */
export type FilterColumn = { key: string; label: string; type: FilterType; duration?: boolean; server?: boolean };
export type FilterSuggestion = { value: string; label: string; count: number };
/** Valeurs réellement présentes dans le résultat ; `loading` tant qu'elles ne sont pas toutes lues. */
export type FilterOptions = { values: { value: Scalar; count: number }[]; missing: number; loading?: boolean; note?: string };
type EditorProps = {
  column: FilterColumn; filter: ColumnFilter | undefined; options: FilterOptions; english?: boolean;
  format: (value: Scalar) => string; render?: (value: Scalar) => ReactNode;
  /** Valeurs proposées pour une colonne `server`, lues sur la page affichée. */
  suggestions?: FilterSuggestion[];
  onApply: (filter: ColumnFilter | null) => void;
};
const LIST_LIMIT = 200;
const field = 'h-7 w-full min-w-0 rounded-md border border-border bg-card px-2 text-[12.5px] text-foreground outline-none focus:border-[var(--app-accent)]';
const keyOf = (value: Scalar | null) => value === null ? 'null' : `${typeof value}:${String(value)}`;

function OperatorSelect({ value, ops, english, onChange }: { value: string; ops: readonly string[]; english: boolean; onChange: (op: string) => void }) {
  return <Select value={value} onValueChange={onChange}>
    <SelectTrigger aria-label={english ? 'Condition' : 'Condition'} className="h-7 px-2 text-[12.5px] shadow-none"><SelectValue /></SelectTrigger>
    <SelectContent>{ops.map(op => <SelectItem key={op} value={op} className="text-[12.5px]">{opLabel(op, english)}</SelectItem>)}</SelectContent>
  </Select>;
}

/** Contenu de la popup de filtre d'une colonne, adapté à son type. Rien n'est appliqué avant « Appliquer ». */
export function ColumnFilterEditor({ column, filter, options, english = false, format, render, suggestions = [], onApply }: EditorProps) {
  const L = (fr: string, en: string) => english ? en : fr;
  const listed = column.type === 'category' || column.type === 'boolean';
  const current = filter && filter.type === column.type ? filter : undefined;
  // Sélection multiple.
  const [search, setSearch] = useState('');
  const [exclude, setExclude] = useState(current && 'values' in current ? current.op === 'not_in' : false);
  const [picked, setPicked] = useState<Map<string, Scalar | null>>(() => new Map(current && 'values' in current ? current.values.map(value => [keyOf(value), value]) : []));
  const entries = useMemo(() => {
    const base: { value: Scalar | null; count: number | null }[] = column.type === 'boolean'
      ? [true, false].map(value => ({ value, count: options.values.find(item => item.value === value || String(item.value) === String(value))?.count ?? 0 }))
      : options.values.map(item => ({ value: item.value, count: item.count }));
    if (options.missing > 0 || column.type === 'boolean') base.push({ value: null, count: options.missing });
    // Une valeur déjà choisie reste visible même si elle n'est plus dans le résultat.
    for (const [key, value] of picked) if (!base.some(item => keyOf(item.value) === key)) base.push({ value, count: null });
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options, column.type]);
  const empty = column.type === 'boolean' ? L('Non disponible', 'Not available') : L('(vide)', '(empty)');
  const name = (value: Scalar | null) => value === null ? empty : column.type === 'boolean' ? (String(value) === 'true' ? L('Vrai', 'True') : L('Faux', 'False')) : format(value);
  const needle = search.trim().toLowerCase();
  const matching = entries.filter(item => !needle || name(item.value).toLowerCase().includes(needle) || String(item.value ?? '').toLowerCase().includes(needle));
  const shown = matching.slice(0, LIST_LIMIT);
  const allPicked = matching.length > 0 && matching.every(item => picked.has(keyOf(item.value)));
  const toggle = (value: Scalar | null) => setPicked(previous => { const next = new Map(previous); const key = keyOf(value); if (next.has(key)) next.delete(key); else next.set(key, value); return next; });
  const toggleAll = () => setPicked(previous => { const next = new Map(previous); for (const item of matching) { if (allPicked) next.delete(keyOf(item.value)); else next.set(keyOf(item.value), item.value); } return next; });
  // Condition sur une valeur.
  const ops = column.type === 'text' ? TEXT_OPS : column.type === 'number' ? NUMBER_OPS : DATE_OPS;
  const [op, setOp] = useState<string>(column.server ? 'eq' : current && !('values' in current) ? current.op : column.type === 'text' ? 'contains' : column.type === 'number' ? 'gt' : 'after');
  const startUnit = current?.type === 'number' && current.unit ? current.unit : column.duration ? 'ms' : '';
  const [unit, setUnit] = useState(startUnit);
  const initial = (value: number | undefined) => value === undefined || !Number.isFinite(value) ? '' : column.type === 'date' ? utcInputValue(value) : String(value / unitFactor(startUnit));
  const [first, setFirst] = useState(current?.type === 'text' ? current.value : current && !('values' in current) && opNeedsValue(current.op) ? initial(current.value) : '');
  const [second, setSecond] = useState(current && (current.type === 'number' || current.type === 'date') && current.op === 'between' ? initial(current.value2) : '');
  const parse = (value: string) => column.type === 'date' ? parseUtcInput(value) : value.trim() === '' ? Number.NaN : Number(value.replace(',', '.')) * unitFactor(unit);

  const draft = (): ColumnFilter | null => {
    if (column.type === 'category' || column.type === 'boolean') return picked.size ? { type: column.type, op: exclude ? 'not_in' : 'in', values: [...picked.values()] } : null;
    if (column.type === 'text') return { type: 'text', op: op as (typeof TEXT_OPS)[number], value: opNeedsValue(op) ? first : '' };
    const value = opNeedsValue(op) ? parse(first) : 0, value2 = op === 'between' ? { value2: parse(second) } : {};
    return column.type === 'number'
      ? { type: 'number', op: op as (typeof NUMBER_OPS)[number], value, ...value2, ...(unit ? { unit } : {}) }
      : { type: 'date', op: op as (typeof DATE_OPS)[number], value, ...value2 };
  };
  const next = draft();
  const ready = listed ? true : next !== null && validFilter(next);
  const apply = () => { if (ready) onApply(next); };
  const input = (value: string, change: (value: string) => void, label: string) => <input aria-label={label} value={value} onChange={event => change(event.target.value)}
    onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); apply(); } }}
    {...(column.type === 'date' ? { type: 'datetime-local', step: '0.001' } : column.type === 'number' ? { inputMode: 'decimal' as const } : {})} className={`${field} ${column.type === 'text' ? 'font-mono text-[12px]' : 'tabular-nums'}`} />;

  return <div className="flex min-h-0 flex-col text-[12.5px]">
    <header className="flex h-8 shrink-0 items-center gap-1.5 border-b border-border px-3">
      <Filter className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="min-w-0 truncate font-semibold text-foreground" title={column.label}>{column.label}</span>
    </header>
    {listed ? <>
      <div className="shrink-0 space-y-1.5 border-b border-border p-2">
        {column.type === 'category' && <input aria-label={L('Rechercher une valeur', 'Search values')} placeholder={L('Rechercher…', 'Search…')} value={search} onChange={event => setSearch(event.target.value)} className={field} />}
        <div className="flex items-center gap-2">
          {column.type === 'category' && <label className="flex cursor-pointer items-center gap-2 text-ink-2"><input type="checkbox" className="accent-[var(--app-accent)]" checked={allPicked} onChange={toggleAll} disabled={!matching.length} />{L('Tout sélectionner', 'Select all')}</label>}
          <div role="radiogroup" aria-label={L('Mode du filtre', 'Filter mode')} className="ml-auto flex overflow-hidden rounded-md border border-border text-[11.5px]">
            {([[false, L('Inclure', 'Include')], [true, L('Exclure', 'Exclude')]] as const).map(([mode, label]) => <button key={label} type="button" role="radio" aria-checked={exclude === mode} onClick={() => setExclude(mode)} className={`h-6 px-2 ${exclude === mode ? 'bg-brand-soft font-semibold text-brand' : 'text-muted-foreground hover:bg-surface-2'}`}>{label}</button>)}
          </div>
        </div>
      </div>
      <div className="max-h-56 min-h-0 flex-1 overflow-y-auto scroll-thin p-1.5" role="group" aria-label={L('Valeurs', 'Values')}>
        {options.loading && <p role="status" className="px-1.5 py-1 text-muted-foreground">{options.note ?? L('Lecture des valeurs…', 'Reading values…')}</p>}
        {shown.map(item => <label key={keyOf(item.value)} className="flex h-6 cursor-pointer items-center gap-2 rounded px-1.5 hover:bg-surface-2">
          <input type="checkbox" className="accent-[var(--app-accent)]" checked={picked.has(keyOf(item.value))} onChange={() => toggle(item.value)} />
          <span className={`min-w-0 flex-1 truncate ${item.value === null ? 'text-muted-foreground' : 'text-foreground'}`} title={name(item.value)}>{item.value !== null && render ? render(item.value) : name(item.value)}</span>
          {item.count !== null && <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{item.count}</span>}
        </label>)}
        {!options.loading && !shown.length && <p className="px-1.5 py-1 text-muted-foreground">{needle ? L('Aucune valeur ne correspond.', 'No value matches.') : L('Aucune valeur dans ce résultat.', 'No value in this result.')}</p>}
        {matching.length > shown.length && <p className="px-1.5 py-1 text-[11.5px] text-muted-foreground">{matching.length - shown.length} {L('autres valeurs : affinez la recherche.', 'more values: refine the search.')}</p>}
      </div>
    </> : <div className="space-y-1.5 p-2">
      {column.server ? <div role="radiogroup" aria-label="Condition" className="grid grid-cols-2 gap-1">
        {TEXT_OPS.map(item => { const served = item === 'eq'; return <button key={item} type="button" role="radio" aria-checked={served} aria-disabled={!served} disabled={!served} title={served ? undefined : L('bientôt', 'coming soon')}
          className={`flex h-6 items-center justify-between gap-1 rounded-md border px-2 text-left text-[11.5px] ${served ? 'border-brand bg-brand-soft font-semibold text-brand' : 'cursor-not-allowed border-border text-subtle'}`}>
          <span className="truncate">{opLabel(item, english)}</span>{!served && <span className="shrink-0 text-[10px]">{L('bientôt', 'soon')}</span>}</button>; })}
      </div> : <OperatorSelect value={op} ops={ops} english={english} onChange={setOp} />}
      {opNeedsValue(op) && <div className="flex items-center gap-1.5">
        {input(first, setFirst, op === 'between' ? L('Valeur minimale', 'Minimum value') : L('Valeur', 'Value'))}
        {op === 'between' && <><span className="text-muted-foreground">–</span>{input(second, setSecond, L('Valeur maximale', 'Maximum value'))}</>}
        {column.type === 'number' && column.duration && <Select value={unit} onValueChange={setUnit}>
          <SelectTrigger aria-label={L('Unité', 'Unit')} className="h-7 w-[68px] shrink-0 px-2 text-[12.5px] shadow-none"><SelectValue /></SelectTrigger>
          <SelectContent>{DURATION_UNITS.map(([name]) => <SelectItem key={name} value={name} className="text-[12.5px]">{name}</SelectItem>)}</SelectContent>
        </Select>}
      </div>}
      {column.server && <div className="max-h-44 overflow-y-auto scroll-thin" role="group" aria-label={L('Valeurs de la page affichée', 'Values on the displayed page')}>
        <p className="px-1 pb-0.5 text-[11px] text-muted-foreground">{options.loading ? L('Lecture des valeurs…', 'Reading values…') : suggestions.length ? L('Valeurs de la page affichée', 'Values on the displayed page') : L('Aucune valeur sur la page affichée.', 'No value on the displayed page.')}</p>
        {suggestions.map(item => <button key={item.value} type="button" aria-pressed={first === item.value} onClick={() => setFirst(item.value)} title={item.label === item.value ? item.value : `${item.label} (${item.value})`}
          className={`flex h-6 w-full items-center gap-2 rounded px-1.5 text-left ${first === item.value ? 'bg-brand-soft font-semibold text-brand' : 'text-foreground hover:bg-surface-2'}`}>
          <span className="min-w-0 flex-1 truncate">{item.label}</span><span className="shrink-0 text-[11px] font-normal tabular-nums text-muted-foreground">{item.count}</span></button>)}
      </div>}
      {column.type === 'date' && opNeedsValue(op) && <p className="text-[11px] text-muted-foreground">{L('Heure UTC, à la milliseconde.', 'UTC time, to the millisecond.')}</p>}
    </div>}
    <footer className="flex shrink-0 justify-end gap-1.5 border-t border-border p-2">
      <Button type="button" variant="outline" size="sm" className="h-7 px-2.5 text-[12px] font-normal" disabled={!filter} onClick={() => onApply(null)}>{L('Effacer', 'Clear')}</Button>
      <Button type="button" size="sm" className="h-7 px-3 text-[12px]" disabled={!ready} onClick={apply}>{L('Appliquer', 'Apply')}</Button>
    </footer>
  </div>;
}

const popup = 'flex max-h-(--radix-popover-content-available-height) w-[300px] max-w-[calc(100vw-24px)] flex-col gap-0 p-0';

/** Icône de filtre d'un en-tête : discrète, à la couleur de marque quand un filtre est actif. Le contenu n'est construit qu'à l'ouverture. */
export function ColumnFilterButton({ label, active, english = false, open: controlled, onOpenChange, children }: { label: string; active: boolean; english?: boolean; open?: boolean; onOpenChange?: (open: boolean) => void; children: (close: () => void) => ReactNode }) {
  const [own, setOwn] = useState(false);
  const open = controlled ?? own;
  const setOpen = (next: boolean) => { setOwn(next); onOpenChange?.(next); };
  const title = `${english ? 'Column filter:' : 'Filtre de colonne :'} ${label}`;
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button type="button" aria-label={title} title={title} aria-pressed={active} data-active={active || undefined} onClick={event => event.stopPropagation()} onMouseDown={event => event.stopPropagation()}
        className={`session-head-filter float-right ml-1 grid h-4 w-4 place-items-center ${active ? 'text-brand' : 'text-subtle hover:text-foreground'} focus-visible:outline-2 focus-visible:outline-[var(--app-accent)]`}>
        <Filter className="h-3 w-3" fill={active ? 'currentColor' : 'none'} />
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" collisionPadding={12} aria-label={title} className={popup} onClick={event => event.stopPropagation()}>{open && children(() => setOpen(false))}</PopoverContent>
  </Popover>;
}

/** Bandeau compact des filtres actifs : un jeton par colonne (clic = modifier, × = retirer) et « Tout effacer ». */
export function ActiveFilterStrip({ items, english = false, onRemove, onClear, editor }: {
  items: { key: string; summary: string; pending?: boolean }[]; english?: boolean;
  onRemove: (key: string) => void; onClear: () => void; editor: (key: string, close: () => void) => ReactNode;
}) {
  const L = (fr: string, en: string) => english ? en : fr;
  const [open, setOpen] = useState<string | null>(null);
  if (!items.length) return null;
  return <div role="group" aria-label={L('Filtres actifs', 'Active filters')} className="session-filter-strip">
    <Filter className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
    {items.map(item => <span key={item.key} className="session-filter-chip">
      <Popover open={open === item.key} onOpenChange={next => setOpen(next ? item.key : null)}>
        <PopoverTrigger asChild><button type="button" title={`${item.summary} — ${L('modifier', 'edit')}`} className="min-w-0 truncate hover:text-brand">{item.summary}{item.pending ? ' …' : ''}</button></PopoverTrigger>
        <PopoverContent align="start" collisionPadding={12} className={popup}>{open === item.key && editor(item.key, () => setOpen(null))}</PopoverContent>
      </Popover>
      <button type="button" aria-label={`${L('Retirer le filtre', 'Remove filter')} ${item.summary}`} onClick={() => onRemove(item.key)} className="grid h-4 w-4 shrink-0 place-items-center rounded text-muted-foreground hover:bg-surface-2 hover:text-foreground"><X className="h-3 w-3" /></button>
    </span>)}
    <button type="button" onClick={onClear} className="ml-1 shrink-0 text-[12px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">{L('Tout effacer', 'Clear all')}</button>
  </div>;
}

/** Icône « Appliquer comme filtre » d'une cellule : en surcouche, elle ne change pas la taille de la cellule. */
export function CellFilterAction({ english = false, onApply }: { english?: boolean; onApply: () => void }) {
  const label = english ? 'Apply as filter' : 'Appliquer comme filtre';
  return <button type="button" aria-label={label} title={label} className="session-cell-filter" onClick={event => { event.stopPropagation(); onApply(); }}><Filter className="h-3 w-3" /></button>;
}
