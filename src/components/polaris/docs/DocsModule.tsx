import { useEffect, useMemo, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import ReactMarkdown, { type Components, type ExtraProps } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import { Search } from 'lucide-react';
import { useDocPages, useDocsIndex } from '@/lib/polaris-api/docs';
import { DOCS_MIN_ANALYZER, anchorLine, docHash, docHeadings, docsUnsupported, parseDocHash, resolveDocLink, searchDocs, splitHeadingAnchor, type DocLocation, type DocPage } from './docs-rules';
import './docs.css';

const currentLocation = (): DocLocation => (typeof window === 'undefined' ? null : parseDocHash(window.location.hash)) ?? { slug: null, anchor: null };
// Les identifiants écrits dans une page (<a id="…">) sont préfixés par l'assainisseur : ils ne peuvent pas masquer ceux de l'application.
const ID_PREFIX = 'user-content-';
const escape = (value: string) => typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(value) : value.replace(/["\\]/g, '\\$&');

/** Élément d'une ancre explicite dans la page rendue ; null quand elle n'y est pas (la page s'ouvre alors en haut). */
function anchorElement(root: HTMLElement, anchor: string): HTMLElement | null {
  const explicit = root.querySelector<HTMLElement>(`[data-doc-anchor="${escape(anchor)}"], [id="${escape(ID_PREFIX + anchor)}"], [name="${escape(ID_PREFIX + anchor)}"]`);
  if (explicit) return explicit;
  const line = anchorLine(anchor);
  return line === null ? null : root.querySelector<HTMLElement>(`[data-doc-line="${line}"]`);
}

function Markdown({ markdown, slugs }: { markdown: string; slugs: string[] }) {
  const components = useMemo((): Components => {
    const anchors = new Map(docHeadings(markdown).map(heading => [heading.line, heading.anchor]));
    const heading = (Tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6') => function Heading({ node, children, ...props }: ComponentPropsWithoutRef<'h1'> & ExtraProps) {
      const line = node?.position?.start.line;
      const list: ReactNode[] = Array.isArray(children) ? [...children] : [children];
      const last = list[list.length - 1];
      // « ## Titre {#ancre} » : l'ancre explicite est retirée du texte affiché.
      if (typeof last === 'string') list[list.length - 1] = splitHeadingAnchor(last).text;
      const anchor = line === undefined ? null : anchors.get(line) ?? null;
      return <Tag {...props} data-doc-line={line} data-doc-anchor={anchor ?? undefined}>{list}</Tag>;
    };
    return {
      h1: heading('h1'), h2: heading('h2'), h3: heading('h3'), h4: heading('h4'), h5: heading('h5'), h6: heading('h6'),
      a({ node: _node, href, children, ...props }) {
        if (!href) return <a {...props}>{children}</a>;
        const link = resolveDocLink(href, slugs);
        if (link.kind === 'external') return <a {...props} href={link.href} target="_blank" rel="noopener noreferrer">{children}</a>;
        return <a {...props} href={`#${docHash({ slug: link.slug ?? currentLocation().slug, anchor: link.anchor })}`} data-doc-link={link.slug ?? ''} data-doc-link-anchor={link.anchor ?? ''}>{children}</a>;
      },
      table({ node: _node, children, ...props }) { return <div className="docs-table scroll-thin"><table {...props}>{children}</table></div>; },
    };
  }, [markdown, slugs]);
  return <div className="docs-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]} components={components}>{markdown}</ReactMarkdown></div>;
}

/** Page « Documentation » : sommaire et contenu servis par l'Analyzer, recherche sur les pages déjà chargées. */
export default function DocsModule({ english = false }: { english?: boolean }) {
  const L = (fr: string, en: string) => english ? en : fr;
  const [location, setLocation] = useState<DocLocation>(currentLocation);
  const [query, setQuery] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const read = () => { const next = parseDocHash(window.location.hash); if (next) setLocation(next); };
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  const index = useDocsIndex();
  const entries = useMemo(() => index.data ?? [], [index.data]);
  const slugs = useMemo(() => entries.map(entry => entry.slug), [entries]);
  const pageQueries = useDocPages(slugs);
  const loaded = useMemo<DocPage[]>(() => entries.flatMap((entry, i) => { const markdown = pageQueries[i]?.data; return typeof markdown === 'string' ? [{ slug: entry.slug, title: entry.title, markdown }] : []; }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, pageQueries.map(item => item.dataUpdatedAt).join(',')]);
  const hits = useMemo(() => searchDocs(loaded, query), [loaded, query]);

  // Sans page demandée, la première du sommaire ; une page demandée mais non servie reste signalée.
  const activeSlug = location.slug ?? entries[0]?.slug ?? null;
  const activeIndex = activeSlug === null ? -1 : slugs.indexOf(activeSlug);
  const active = activeIndex < 0 ? null : entries[activeIndex] ?? null;
  const activeQuery = activeIndex < 0 ? null : pageQueries[activeIndex] ?? null;
  const markdown = typeof activeQuery?.data === 'string' ? activeQuery.data : null;

  useEffect(() => {
    const root = scroller.current;
    if (!root || markdown === null) return;
    root.querySelectorAll('[data-doc-target]').forEach(element => element.removeAttribute('data-doc-target'));
    const target = location.anchor ? anchorElement(root, location.anchor) : null;
    if (!target) { root.scrollTop = 0; return; }
    target.setAttribute('data-doc-target', 'true');
    target.scrollIntoView?.({ block: 'start' });
  }, [activeSlug, location.anchor, markdown]);

  const unsupported = docsUnsupported(index.error);
  const searching = query.trim().length >= 2;
  const state = (role: 'status' | 'alert', children: ReactNode) => <div role={role} className="docs-state">{children}</div>;
  const retry = (action: () => void) => <button type="button" className="ml-1 underline" onClick={action}>{L('Réessayer', 'Retry')}</button>;

  if (unsupported) return <div className="flex min-h-0 flex-1 p-2"><div className="docs-content flex-1">{state('status', L(`Documentation disponible avec l'Analyzer ${DOCS_MIN_ANALYZER}`, `Documentation available with Analyzer ${DOCS_MIN_ANALYZER}`))}</div></div>;

  return <div className="docs-workspace">
    <aside className="docs-sidebar" aria-label={L('Sommaire de la documentation', 'Documentation contents')}>
      <div className="docs-sidebar-head">
        <h2>Documentation</h2>
        <label className="docs-search">
          <Search size={14} />
          <input type="search" aria-label={L('Rechercher dans la documentation', 'Search the documentation')} placeholder={L('Rechercher…', 'Search…')} value={query} onChange={event => setQuery(event.target.value)} />
        </label>
      </div>
      {searching ? <nav className="docs-list scroll-thin" aria-label={L('Résultats de recherche', 'Search results')}>
        <p className="docs-note" role="status">{hits.length} {L(hits.length > 1 ? 'résultats' : 'résultat', hits.length === 1 ? 'result' : 'results')} · {loaded.length}/{entries.length} {L(loaded.length > 1 ? 'pages chargées' : 'page chargée', loaded.length === 1 ? 'page loaded' : 'pages loaded')}</p>
        {hits.map((hit, i) => <a key={`${hit.slug}|${hit.anchor ?? ''}|${i}`} href={`#${docHash(hit)}`}>
          <span className="docs-hit-title">{hit.heading ? `${hit.title} · ${hit.heading}` : hit.title}</span>
          <span className="docs-hit-snippet">{hit.snippet}</span>
        </a>)}
      </nav> : <nav className="docs-list scroll-thin" aria-label={L('Pages', 'Pages')}>
        {index.isLoading ? <p className="docs-note" role="status">{L('Chargement du sommaire…', 'Loading contents…')}</p>
          : index.isError ? <p className="docs-note" role="alert">{L('Sommaire indisponible.', 'Contents unavailable.')}{retry(() => void index.refetch())}</p>
          : !entries.length ? <p className="docs-note">{L('Aucune page de documentation.', 'No documentation page.')}</p>
          : entries.map(entry => <a key={entry.slug} href={`#${docHash({ slug: entry.slug })}`} aria-current={entry.slug === activeSlug ? 'page' : undefined}>{entry.title}</a>)}
      </nav>}
    </aside>
    <section className="docs-content" aria-label={active?.title ?? 'Documentation'}>
      {index.isLoading ? state('status', L('Chargement de la documentation…', 'Loading documentation…'))
        : index.isError ? state('alert', <>{L('Documentation indisponible', 'Documentation unavailable')}{index.error instanceof Error ? ` — ${index.error.message}` : ''}{retry(() => void index.refetch())}</>)
        : !entries.length ? state('status', L('Aucune page de documentation.', 'No documentation page.'))
        : !active ? state('alert', L(`La page « ${activeSlug ?? ''} » n'est pas dans la documentation servie.`, `The page “${activeSlug ?? ''}” is not in the served documentation.`))
        : activeQuery?.isError ? state('alert', <>{L('Page indisponible', 'Page unavailable')}{activeQuery.error instanceof Error ? ` — ${activeQuery.error.message}` : ''}{retry(() => void activeQuery.refetch())}</>)
        : markdown === null ? state('status', L('Chargement de la page…', 'Loading page…'))
        : <div ref={scroller} className="docs-scroll scroll-thin"><Markdown markdown={markdown} slugs={slugs} /></div>}
    </section>
  </div>;
}
