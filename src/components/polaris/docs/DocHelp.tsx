import { docHash } from './docs-rules';

/** Petit « ? » : ouvre la page de documentation à l'ancre explicite donnée. */
export default function DocHelp({ slug, anchor, label, english = false, className = '' }: { slug: string; anchor: string; label: string; english?: boolean; className?: string }) {
  const title = `${english ? 'Documentation:' : 'Documentation :'} ${label}`;
  return <a href={`#${docHash({ slug, anchor })}`} aria-label={title} title={title} onClick={event => event.stopPropagation()}
    className={`doc-help inline-grid h-4 w-4 shrink-0 place-items-center rounded-full border border-border text-[10px] font-semibold leading-none text-muted-foreground no-underline hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-[var(--app-accent)] ${className}`}>?</a>;
}
