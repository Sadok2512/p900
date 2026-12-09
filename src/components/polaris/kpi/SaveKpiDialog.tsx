import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InterfaceBadge } from '../ui/InterfaceBadge';
import type { QueryKpi } from './query-kpi';
import { saveUserKpi, useAnalyzerKpis, userKey, type UserKpi, type UserKpiDraft } from './user-kpi-api';

/**
 * « Enregistrer comme KPI » : n'envoie que ce que l'Analyzer stocke (nom, description, visibilité, définition message/attribut).
 * La technologie est déduite de l'interface et seulement affichée. Une requête qui ne tient pas dans cette définition
 * n'est ni enregistrée ni affichée : le dialogue dit ce qui l'en empêche.
 */
export default function SaveKpiDialog({ source, mode, english = false, onClose, onOpen, onDisplay }: {
  source: QueryKpi; mode: 'save' | 'display'; english?: boolean; onClose: () => void;
  onOpen: (kpi: UserKpi) => void; onDisplay: (draft: UserKpiDraft, kpi?: UserKpi) => void;
}) {
  const l = (fr: string, en: string) => english ? en : fr;
  const access = useAnalyzerKpis();
  const client = useQueryClient();
  const [draft, setDraft] = useState<UserKpiDraft | undefined>(() => source.draft && structuredClone(source.draft));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<UserKpi>();
  const blocked = !draft || source.blockers.length > 0;
  const forbidden = !access.authPending && !access.enabled;
  const save = async () => {
    if (!draft) return;
    setBusy(true); setError('');
    try {
      const kpi = await saveUserKpi({ ...draft, name: draft.name.trim() });
      await client.invalidateQueries({ queryKey: userKey(access.role) });
      setSaved(kpi);
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); } finally { setBusy(false); }
  };
  const title = mode === 'display' ? l('Afficher le KPI', 'Display KPI') : l('Enregistrer comme KPI', 'Save as KPI');
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent className="max-w-[520px] gap-3 text-[13px]">
      <DialogHeader>
        <DialogTitle className="text-base">{title}</DialogTitle>
        <DialogDescription className="text-xs">{saved ? l('Le KPI est enregistré sur le lab et figure dans le catalogue KPI.', 'The KPI is saved on the lab and listed in the KPI catalogue.')
          : blocked ? l('Cette requête ne tient pas dans une définition KPI du lab : rien n’est écarté en silence.', 'This request does not fit a lab KPI definition: nothing is dropped silently.')
          : l('Le lab conserve le nom, la description, la visibilité et la définition ci-dessous.', 'The lab keeps the name, description, visibility and the definition below.')}</DialogDescription>
      </DialogHeader>
      {blocked ? <div role="alert" className="rounded border border-warning-line bg-warning-soft px-3 py-2 text-warning">
        <p className="font-medium">{l('Ce qui l’empêche', 'What is in the way')}</p>
        <ul className="mt-1 list-disc pl-4">{source.blockers.map(item => <li key={item.fr}>{english ? item.en : item.fr}</li>)}</ul>
        <p className="mt-2 text-foreground">{l('Un KPI du lab garde une interface, un message, un attribut et ses valeurs. Retirez ces critères ou créez le KPI depuis le KPI Builder.', 'A lab KPI keeps one interface, one message, one attribute and its values. Remove these criteria or create the KPI from the KPI Builder.')}</p>
      </div> : saved ? <p role="status" className="rounded border border-success-line bg-success-soft px-3 py-2 text-success">« {saved.name} » · {l('enregistré', 'saved')}</p> : <>
        <label className="grid gap-1"><span className="text-xs text-muted-foreground">{l('Nom du KPI', 'KPI name')}</span>
          <Input autoFocus maxLength={80} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })}/></label>
        <label className="grid gap-1"><span className="text-xs text-muted-foreground">Description</span>
          <textarea rows={2} maxLength={300} className="w-full rounded-md border border-border bg-card px-2 py-1 text-[13px] outline-hidden focus-visible:ring-3 focus-visible:ring-ring" value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })}/></label>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1"><span className="text-xs text-muted-foreground">{l('Visibilité', 'Visibility')}</span>
            <div role="group" aria-label={l('Visibilité', 'Visibility')} className="flex gap-1">
              {(['private', 'shared'] as const).map(value => <Button key={value} type="button" size="sm" variant={draft.visibility === value ? 'default' : 'outline'} className={draft.visibility === value ? 'bg-brand text-primary-foreground hover:bg-brand/90' : ''} aria-pressed={draft.visibility === value}
                onClick={() => setDraft({ ...draft, visibility: value })}>{value === 'private' ? l('Privé', 'Private') : l('Partagé', 'Shared')}</Button>)}
            </div></div>
          <div className="grid gap-1"><span className="text-xs text-muted-foreground">{l('Technologie (déduite de l’interface)', 'Technology (from the interface)')}</span>
            <span className="flex h-8 items-center font-medium" title={l('Lecture seule : le lab n’enregistre pas ce champ.', 'Read-only: the lab does not store this field.')}>{source.technology ?? '—'}</span></div>
        </div>
        <div className="grid gap-1"><span className="text-xs text-muted-foreground">{l('Définition conservée', 'Definition kept')}</span>
          <p className="flex flex-wrap items-center gap-2 rounded border border-border-subtle bg-surface-2 px-2 py-1.5"><InterfaceBadge name={draft.interface}/>
            <span className="min-w-0 break-words">{draft.message}{draft.attribute ? ' · ' + draft.attribute : ''}{draft.values?.length ? ' = ' + draft.values.join(' | ') : ''}</span>
            <span className="text-muted-foreground">· {l('nombre de messages', 'message count')}</span></p></div>
        {forbidden && <p role="alert" className="text-xs text-danger">{l('L’enregistrement d’un KPI est réservé aux rôles opérateur et administrateur.', 'Saving a KPI is reserved to operator and administrator roles.')}</p>}
        {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      </>}
      <DialogFooter className="gap-2">
        {saved ? <>
          <Button type="button" variant="outline" onClick={onClose}>{l('Fermer', 'Close')}</Button>
          <Button type="button" variant="outline" onClick={() => onOpen(saved)}>{l('Ouvrir dans le KPI Builder', 'Open in KPI Builder')}</Button>
          <Button type="button" className="bg-brand text-primary-foreground hover:bg-brand/90" onClick={() => onDisplay(saved, saved)}>{l('Afficher le KPI', 'Display KPI')}</Button>
        </> : <>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{blocked ? l('Fermer', 'Close') : l('Annuler', 'Cancel')}</Button>
          {!blocked && <Button type="button" className="bg-brand text-primary-foreground hover:bg-brand/90" disabled={busy || forbidden || !draft.name.trim()} onClick={() => void save()}>{busy ? l('Enregistrement…', 'Saving…') : l('Enregistrer', 'Save')}</Button>}
        </>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
