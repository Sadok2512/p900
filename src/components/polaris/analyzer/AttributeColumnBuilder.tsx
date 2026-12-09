import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useQueryCatalog } from '@/lib/polaris-api/hooks';
import { catalogErrorText, fieldLabel } from '@/lib/polaris-ui/protocol-columns';
import { InterfaceBadge } from '../ui/InterfaceBadge';
import { ProtocolExplorer, catalogMessages, type ProtocolMessage } from '../query/SessionQueryEditor';
import { ATTRIBUTE_OCCURRENCES, formatsFor, occurrenceSupported, type AttributeColumn, type AttributeFormat, type AttributeOccurrence, type AttributeSource } from './session-attributes';

export type AttributeColumnDraft = Omit<AttributeColumn, 'id'> & { id?: string };
/** `undefined` : garder la place actuelle ; `null` : fin du tableau ; sinon après cette colonne. */
export type ColumnPosition = string | null | undefined;
type Props = {
  initial: AttributeColumn | null; positions: { k: string; l: string }[]; queryApi: boolean; english?: boolean;
  onCancel: () => void; onSubmit: (column: AttributeColumnDraft, after: ColumnPosition) => void;
};
type Context = { interface: string | null; protocol: string | null; message: string | null };
const OCCURRENCE_LABELS: Record<AttributeOccurrence, [string, string]> = {
  first: ['Première occurrence', 'First occurrence'], last: ['Dernière occurrence', 'Last occurrence'],
  distinct: ['Toutes les valeurs distinctes', 'All distinct values'], count: ["Nombre d'occurrences", 'Number of occurrences'],
};
const FORMAT_LABELS: Record<AttributeFormat, [string, string]> = {
  decoded: ['Valeur décodée', 'Decoded value'], raw: ['Valeur brute', 'Raw value'], both: ['Valeur et libellé', 'Value and decoded label'],
};
export const occurrenceLabel = (occurrence: AttributeOccurrence, english: boolean): string => OCCURRENCE_LABELS[occurrence][english ? 1 : 0];
const field = 'h-8 w-full min-w-0 rounded-md border border-border bg-card px-2 text-[12.5px] text-foreground outline-none focus:border-[var(--app-accent)] disabled:opacity-50';
const NONE: string[][] = [];

/** Dialogue de configuration d'une colonne d'attribut. Le sélecteur Interface → Protocole →
 *  Message → Attribut est celui du Query Builder, sur le même catalogue. */
export default function AttributeColumnBuilder({ initial, positions, queryApi, english = false, onCancel, onSubmit }: Props) {
  const L = (fr: string, en: string) => english ? en : fr;
  const catalog = useQueryCatalog(true);
  const messages = useMemo(() => catalogMessages(catalog.data?.data), [catalog.data]);
  const [selection, setSelection] = useState<AttributeSource | null>(initial ? { interface: initial.interface, protocol: initial.protocol, message: initial.message, param_path: initial.param_path } : null);
  const [context, setContext] = useState<Context | null>(null);
  const [name, setName] = useState(initial?.name ?? '');
  const [named, setNamed] = useState(!!initial);
  const [occurrence, setOccurrence] = useState<AttributeOccurrence>(initial?.occurrence ?? (queryApi ? 'last' : 'distinct'));
  const [format, setFormat] = useState<AttributeFormat>(initial?.format ?? 'decoded');
  const [position, setPosition] = useState(initial ? '@keep' : '@end');
  // Parcourir un autre message suspend la sélection ; y revenir la retrouve.
  const chosen = selection && context && selection.interface === context.interface && selection.protocol === context.protocol && selection.message === context.message ? selection : null;
  const formats = formatsFor(occurrence);
  const usedFormat = formats.includes(format) ? format : 'decoded';
  const valid = !!chosen && !!name.trim() && occurrenceSupported(occurrence, queryApi);
  const pick = (item: ProtocolMessage, path: string) => {
    setSelection({ interface: item.interface, protocol: item.protocol, message: item.name, param_path: path });
    if (!named) setName(fieldLabel(path));
  };
  const submit = () => {
    if (!chosen || !valid) return;
    onSubmit({ ...(initial ? { id: initial.id } : {}), ...chosen, name: name.trim(), occurrence, format: usedFormat }, position === '@keep' ? undefined : position === '@end' ? null : position);
  };
  const title = initial ? L("Modifier la colonne d'attribut", 'Edit Attribute Column') : L("Ajouter une colonne d'attribut", 'Add Attribute Column');
  const label = 'grid min-w-0 gap-1 text-[11.5px] font-medium text-muted-foreground';
  return <Dialog open onOpenChange={next => { if (!next) onCancel(); }}>
    <DialogContent className="attribute-column-builder flex max-h-[90dvh] w-[min(88vw,1400px)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none">
      <header className="shrink-0 border-b border-border px-4 py-3 pr-12">
        <DialogTitle className="text-[14px] font-semibold text-foreground">{title}</DialogTitle>
        <DialogDescription className="sr-only">{L('Choisissez une interface, un protocole, un message puis un attribut.', 'Pick an interface, a protocol, a message, then an attribute.')}</DialogDescription>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin px-4 py-3">
        {messages.length ? <ProtocolExplorer d={{ rat: '', conds: NONE }} up={() => {}} messages={messages} appliedCriteria={NONE} english={english}
            {...(initial ? { initial: { interface: initial.interface, protocol: initial.protocol, message: initial.message, attribute: initial.param_path } } : {})}
            attributePick={{ selected: chosen?.param_path ?? null, onPick: pick, onContext: setContext }} />
          : catalog.isFetching || catalog.isPending ? <div role="status" className="py-8 text-center text-[12.5px] text-muted-foreground">{L('Chargement du catalogue…', 'Loading catalogue…')}</div>
          : catalog.isError ? <div role="alert" className="py-8 text-center text-[12.5px] text-warning">{catalogErrorText(catalog.error)} <button type="button" className="underline" onClick={() => void catalog.refetch()}>{L('Réessayer', 'Retry')}</button></div>
          : <div className="py-8 text-center text-[12.5px] text-muted-foreground">{L('Aucun attribut dans le catalogue.', 'No attribute in the catalogue.')}</div>}
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <label className={label}>{L('Nom de la colonne', 'Column name')}
            <input aria-label={L('Nom de la colonne', 'Column name')} value={name} maxLength={80} onChange={event => { setName(event.target.value); setNamed(true); }} className={field} />
          </label>
          <label className={label}>{L('Occurrence', 'Occurrence')}
            <select aria-label={L('Occurrence', 'Occurrence')} value={occurrence} onChange={event => setOccurrence(event.target.value as AttributeOccurrence)} className={field}>
              {ATTRIBUTE_OCCURRENCES.map(item => { const supported = occurrenceSupported(item, queryApi); return <option key={item} value={item} disabled={!supported}>{occurrenceLabel(item, english)}{supported ? '' : L(' — non servie par ce lab', ' — not served by this lab')}</option>; })}
            </select>
          </label>
          <label className={label}>{L('Format de la valeur', 'Value format')}
            <select aria-label={L('Format de la valeur', 'Value format')} value={formats.length ? usedFormat : ''} disabled={!formats.length} onChange={event => setFormat(event.target.value as AttributeFormat)} title={formats.length ? undefined : L('Pour ce mode, le lab sert un seul format.', 'For this mode, the lab serves a single format.')} className={field}>
              {formats.length ? formats.map(item => <option key={item} value={item}>{FORMAT_LABELS[item][english ? 1 : 0]}</option>) : <option value="">{L('Format servi par le lab', 'Format served by the lab')}</option>}
            </select>
          </label>
          <label className={label}>{L('Position de la colonne', 'Column position')}
            <select aria-label={L('Position de la colonne', 'Column position')} value={position} onChange={event => setPosition(event.target.value)} className={field}>
              {initial && <option value="@keep">{L('Position actuelle', 'Current position')}</option>}
              <option value="@end">{L('Fin du tableau', 'End of table')}</option>
              {positions.map(item => <option key={item.k} value={item.k}>{L('Après', 'After')} {item.l}</option>)}
            </select>
          </label>
        </div>
      </div>
      <footer className="flex shrink-0 items-center gap-3 border-t border-border px-4 py-2.5">
        <div aria-label={L('Résumé de la configuration', 'Configuration summary')} className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden whitespace-nowrap text-[12px] text-muted-foreground">
          {chosen ? <><InterfaceBadge name={chosen.interface} protocol={chosen.protocol} /><span>›</span><span className="truncate text-foreground">{chosen.message}</span><span>›</span><span className="truncate font-mono text-[11.5px] text-foreground" title={chosen.param_path}>{chosen.param_path}</span><span className="shrink-0">· {occurrenceLabel(occurrence, english)}</span></>
            : <span>{L('Aucun attribut sélectionné.', 'No attribute selected.')}</span>}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>{L('Annuler', 'Cancel')}</Button>
        <Button type="button" size="sm" disabled={!valid} onClick={submit} className="query-builder-primary">{initial ? L('Appliquer', 'Apply') : L('Ajouter la colonne', 'Add Column')}</Button>
      </footer>
    </DialogContent>
  </Dialog>;
}
