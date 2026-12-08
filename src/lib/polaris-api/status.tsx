import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Maximize, Minimize, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePolarisControlHealth, usePolarisMode } from './hooks';
export function DataStatus({ t = (v: string) => v, inline = false }: { t?: (v: string) => string; inline?: boolean }) {
  const { demo } = usePolarisMode(); const health = usePolarisControlHealth(); const client = useQueryClient();
  const label = demo ? 'Données de démo' : health.isPending ? 'Connexion POLARIS…' : health.isError ? `${health.error.message} · nouvelle tentative automatique` : 'POLARIS connecté';
  // Variante intégrée à la navigation principale : plus de barre intermédiaire ; le libellé n'apparaît que s'il porte une information (connexion en cours ou en erreur).
  // 2.9.3 (cœur #13 7394347496 §3) — jamais de bascule silencieuse : en Démo, « Données de démo » reste affiché.
  // 2.9.3 (cœur #13 7395522501 §2) — pastille d'état, sans texte : verte connectée, orange en connexion, rouge en erreur.
  if (inline) return <div role="status" title={t(label)} aria-label={t(label)} className="polaris-topbar-api">
    {demo && <span className="polaris-topbar-api-notice text-warning">{t('Données de démo')}</span>}
    {!demo && (health.isPending || health.isError) && <span className={`polaris-topbar-api-notice ${health.isError?'text-warning':''}`} title={t(label)}>{t(label)}</span>}
    <FullScreenButton t={t}/>
  </div>;
  return <div role="status" className="shrink-0 min-h-8 px-4 py-1 border-b border-border bg-muted flex flex-wrap items-center gap-3 text-xs text-muted-foreground"><span>{t(label)}</span><div className="ml-auto flex items-center gap-3"><Button variant="ghost" size="icon" className="h-6 w-6" aria-label={t('Actualiser')} title={t('Actualiser')} onClick={() => client.invalidateQueries({ queryKey: ['polaris'] })}><RefreshCw /></Button></div></div>;
}

/** Shows the whole application full screen; the label and icon follow the real browser state (Esc included). */
function FullScreenButton({ t }: { t: (v: string) => string }) {
  const [full, setFull] = useState(false);
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const label = t(refused ? 'Plein écran indisponible' : full ? 'Quitter le plein écran' : 'Plein écran');
  const toggle = () => {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.then(() => setRefused(false), () => setRefused(true));
  };
  return <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={label} title={label} aria-pressed={full} onClick={toggle}>{full ? <Minimize /> : <Maximize />}</Button>;
}
