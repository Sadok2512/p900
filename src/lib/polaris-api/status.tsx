import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePolarisControlHealth, usePolarisMode } from './hooks';
export function DataStatus({ t = (v: string) => v, inline = false }: { t?: (v: string) => string; inline?: boolean }) {
  const { demo, setDemo } = usePolarisMode(); const health = usePolarisControlHealth(); const client = useQueryClient();
  const label = demo ? 'Données de démo' : health.isPending ? 'Connexion POLARIS…' : health.isError ? `${health.error.message} · nouvelle tentative automatique` : 'POLARIS connecté';
  // Variante intégrée à la navigation principale : plus de barre intermédiaire ; le libellé n'apparaît que s'il porte une information (connexion en cours ou en erreur).
  // 2.9.3 (cœur #13 7394347496 §3) — jamais de bascule silencieuse : en Démo, « Données de démo » reste affiché.
  if (inline) return <div role="status" className="flex items-center gap-2 text-xs text-muted-foreground">{demo && <span className="rounded border border-warning px-1.5 text-warning font-medium">{t('Données de démo')}</span>}{!demo && (health.isPending || health.isError) && <span className={`max-w-[280px] truncate ${health.isError ? 'text-warning' : ''}`} title={t(label)}>{t(label)}</span>}<label className="flex items-center gap-1.5 cursor-pointer" title={t(label)}><input type="checkbox" aria-label={t('Démo')} checked={demo} onChange={e => setDemo(e.target.checked)} />{t('Démo')}</label><Button variant="ghost" size="icon" className="h-7 w-7" aria-label={t('Actualiser')} title={t('Actualiser')} onClick={() => client.invalidateQueries({ queryKey: ['polaris'] })}><RefreshCw /></Button></div>;
  return <div role="status" className="shrink-0 min-h-8 px-4 py-1 border-b border-border bg-muted flex flex-wrap items-center gap-3 text-xs text-muted-foreground"><span>{t(label)}</span><div className="ml-auto flex items-center gap-3"><label className="flex items-center gap-1.5"><input type="checkbox" aria-label={t('Démo')} checked={demo} onChange={e => setDemo(e.target.checked)} />{t('Démo')}</label><Button variant="ghost" size="icon" className="h-6 w-6" aria-label={t('Actualiser')} title={t('Actualiser')} onClick={() => client.invalidateQueries({ queryKey: ['polaris'] })}><RefreshCw /></Button></div></div>;
}
