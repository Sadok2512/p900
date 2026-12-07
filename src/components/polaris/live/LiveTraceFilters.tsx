import { useMemo, useState } from 'react';
import { Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { INTERFACE_PROTOCOL, interfaceProtocolLabel } from '@/lib/polaris-ui/interfaceProtocol';
import { InterfaceBadge } from '../ui/InterfaceBadge';

type Translate = (label: string) => string;
type Selection = string[] | null;
export type LiveFilters = { interfaces: Selection; protocols: Selection };
type Message = { ifc?: string; proto?: string };
export const noLiveFilters: LiveFilters = { interfaces: null, protocols: null };

export function liveProtocol({ ifc, proto }: Message) {
  if (!proto) return INTERFACE_PROTOCOL[ifc ?? ''] ?? '';
  return interfaceProtocolLabel(ifc, proto).split(/: | · /).at(-1) ?? '';
}

function FilterGroup({ title, options, selection, search, onChange, t, byInterface }: {
  title: string; options: string[]; selection: Selection; search: string;
  onChange: (selection: Selection) => void; t: Translate; byInterface?: boolean;
}) {
  const selected = selection ?? options;
  const visible = options.filter(name => (byInterface ? interfaceProtocolLabel(name) : name).toLowerCase().includes(search));
  return <fieldset className="live-filter-group">
    <legend>{title}</legend>
    <div className="live-filter-actions">
      <Button variant="ghost" size="sm" onClick={() => onChange(null)}>{t('Tout sélectionner')}</Button>
      <Button variant="ghost" size="sm" onClick={() => onChange([])}>{t('Tout désélectionner')}</Button>
    </div>
    <div className="live-filter-options">
      {visible.map(name =>
        <label key={name}>
          <Checkbox checked={selected.includes(name)} onCheckedChange={checked => {
            const next = checked ? [...selected, name] : selected.filter(item => item !== name);
            onChange(next);
          }}/>
          {byInterface ? <InterfaceBadge name={name}/> : name}
        </label>
      )}
      {!visible.length && <span className="live-filter-empty">{t('Aucun résultat')}</span>}
    </div>
  </fieldset>;
}

export default function LiveTraceFilters({ messages, value, onApply, t }: {
  messages: Message[]; value: LiveFilters; onApply: (value: LiveFilters) => void; t: Translate;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [search, setSearch] = useState('');
  const catalogue = useMemo(() => {
    const byInterface = new Map(Object.entries(INTERFACE_PROTOCOL).map(([name, protocol]) => [name, new Set([protocol])]));
    for (const message of messages) {
      const name = message.ifc ?? '';
      if (!byInterface.has(name)) byInterface.set(name, new Set());
      const protocol = liveProtocol(message);
      if (protocol) byInterface.get(name)?.add(protocol);
    }
    return byInterface;
  }, [messages]);
  const interfaces = [...catalogue.keys()].filter(Boolean).sort();
  const protocolsFor = (selection: Selection) => [...new Set(
    (selection ?? [...catalogue.keys()]).flatMap(name => [...(catalogue.get(name) ?? [])]),
  )].sort();
  const count = [value.interfaces, value.protocols].filter(selection => selection !== null)
    .reduce((sum, selection) => sum + Math.max(1, selection?.length ?? 0), 0);
  return <Popover open={open} onOpenChange={next => {
    setOpen(next);
    if (next) { setDraft(value); setSearch(''); }
  }}>
    <PopoverTrigger asChild>
      <Button variant="outline" size="sm" className="live-control"><Filter/>{t('Filtrer')}{count > 0 && <span className="tabular-nums">{count}</span>}</Button>
    </PopoverTrigger>
    <PopoverContent align="start" className="live-filter-popover">
      <input className="live-flow-search" type="search" aria-label={t('Rechercher dans les filtres')} placeholder={t('Rechercher dans les filtres')} value={search} onChange={event => setSearch(event.target.value)}/>
      <div className="live-filter-sections">
        <FilterGroup title={t('Interfaces')} options={interfaces} selection={draft.interfaces} search={search.trim().toLowerCase()} t={t} byInterface onChange={selection => {
          const allowed = protocolsFor(selection);
          const retained = draft.protocols?.filter(protocol => allowed.includes(protocol));
          const protocols = retained?.length === 0 && draft.protocols?.length ? null : retained ?? null;
          setDraft({ interfaces: selection, protocols });
        }}/>
        <FilterGroup title={t('Protocoles')} options={protocolsFor(draft.interfaces)} selection={draft.protocols} search={search.trim().toLowerCase()} t={t} onChange={protocols => setDraft({ ...draft, protocols })}/>
      </div>
      <div className="live-filter-actions">
        <Button variant="ghost" size="sm" onClick={() => { setDraft(noLiveFilters); setSearch(''); }}>{t('Réinitialiser')}</Button>
        <Button size="sm" className="live-filter-apply" onClick={() => { onApply(draft); setOpen(false); }}>{t('Appliquer')}</Button>
      </div>
    </PopoverContent>
  </Popover>;
}
