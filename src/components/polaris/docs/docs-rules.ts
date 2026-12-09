// Documentation POLARIS : règles pures. Le sommaire et le contenu viennent de l'Analyzer
// (GET /docs, GET /docs/:slug) ; rien n'est écrit ici, ni page ni texte de remplacement.
export type DocEntry = { slug: string; title: string; order: number | null };
/** `anchor` : uniquement l'ancre explicite du titre (« ## Titre {#ancre} ») ; jamais déduite du texte. */
export type DocHeading = { depth: number; text: string; anchor: string | null; line: number };
export type DocPage = { slug: string; title: string; markdown: string };
export type DocLocation = { slug: string | null; anchor: string | null };
export type DocSearchHit = { slug: string; title: string; anchor: string | null; heading: string | null; snippet: string };
export type DocLink = { kind: 'internal'; slug: string | null; anchor: string | null } | { kind: 'external'; href: string };

export const DOCS_MIN_ANALYZER = '2.63.3';
/** Cibles des « ? » : pages et ancres explicites de la documentation servie. */
export const QUERY_HELP_SLUG = 'criteres-requete';
export const COLUMNS_HELP_SLUG = 'colonnes-sessions';
export const QUERY_HELP = { procedure: 'procedure', result: 'resultat', cause: 'cause' } as const;
/** Colonnes du tableau Sessions qui portent un « ? » : clé de colonne de l'interface → ancre (clé servie). */
export const COLUMN_HELP: Record<string, string> = { proc: 'procedure', res: 'result', cause: 'release_cause' };

const record = (value: unknown): Record<string, unknown> | null => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const text = (value: unknown) => typeof value === 'string' ? value.trim() : typeof value === 'number' && Number.isFinite(value) ? String(value) : '';

/** Sommaire : tableau direct ou sous `data` / `docs` / `pages` / `items` ; trié par `order` puis titre. */
export function docsIndex(data: unknown): DocEntry[] {
  let list: unknown = data;
  for (let depth = 0; depth < 2 && !Array.isArray(list); depth += 1) {
    const object = record(list);
    if (!object) break;
    list = object['data'] ?? object['docs'] ?? object['pages'] ?? object['items'];
  }
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  return list.flatMap((item): DocEntry[] => {
    const object = record(item);
    const slug = object ? text(object['slug']) : '';
    if (!object || !slug || seen.has(slug)) return [];
    seen.add(slug);
    const order = object['order'];
    return [{ slug, title: text(object['title']) || slug, order: typeof order === 'number' && Number.isFinite(order) ? order : null }];
  }).sort((a, b) => (a.order ?? Number.POSITIVE_INFINITY) - (b.order ?? Number.POSITIVE_INFINITY) || a.title.localeCompare(b.title, 'fr'));
}

/** Contenu d'une page : texte Markdown direct, ou objet portant `markdown` / `content` / `body` (éventuellement sous `data`). */
export function docMarkdown(payload: unknown): string | null {
  if (typeof payload === 'string') return payload;
  const object = record(payload);
  if (!object) return null;
  for (const key of ['markdown', 'content', 'body', 'text']) if (typeof object[key] === 'string') return object[key] as string;
  return 'data' in object ? docMarkdown(object['data']) : null;
}
/** Corps de réponse → valeur : JSON quand c'en est, sinon le texte tel quel. */
export function parseDocBody(body: string, contentType = ''): unknown {
  const trimmed = body.trim();
  if (/json/i.test(contentType) || /^[[{"]/.test(trimmed)) { try { return JSON.parse(trimmed); } catch { if (/json/i.test(contentType)) return null; } }
  return body;
}

/** Une route absente (404) : la documentation demande un Analyzer plus récent. */
export const docsUnsupported = (error: unknown) => !!error && typeof error === 'object' && (error as { status?: unknown }).status === 404;

/** Clé de recherche : sans accent ni casse. */
export const foldText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const inline = (value: string) => value.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/[`*_~]/g, '').replace(/\\(.)/g, '$1').trim();
const EXPLICIT_ANCHOR = /\s*\{#([A-Za-z0-9_.:-]+)\}\s*$/;
/** Sépare le texte d'un titre de son ancre explicite « {#ancre} ». */
export function splitHeadingAnchor(value: string): { text: string; anchor: string | null } {
  const match = EXPLICIT_ANCHOR.exec(value);
  return match ? { text: value.slice(0, match.index).trimEnd(), anchor: match[1] ?? null } : { text: value, anchor: null };
}

/** Titres « # » d'une page, hors blocs de code, avec leur ligne et leur ancre explicite éventuelle. */
export function docHeadings(markdown: string): DocHeading[] {
  const headings: DocHeading[] = [];
  let fence: string | null = null;
  markdown.split(/\r?\n/).forEach((raw, index) => {
    const marker = /^\s{0,3}(```+|~~~+)/.exec(raw)?.[1];
    if (marker) { if (!fence) fence = marker[0] ?? null; else if (marker[0] === fence) fence = null; return; }
    if (fence) return;
    const match = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(raw);
    if (!match) return;
    const parts = splitHeadingAnchor(match[2] ?? ''), label = inline(parts.text);
    if (label) headings.push({ depth: (match[1] ?? '#').length, text: label, anchor: parts.anchor, line: index + 1 });
  });
  return headings;
}
/** Repère interne d'une section sans ancre explicite (résultats de recherche) : sa ligne dans la page. */
export const lineAnchor = (line: number) => `line-${line}`;
export const anchorLine = (anchor: string | null) => { const match = anchor ? /^line-(\d+)$/.exec(anchor) : null; return match ? Number(match[1]) : null; };

/** Recherche plein texte, sans accent ni casse, dans les seules pages fournies : un résultat par section. */
export function searchDocs(pages: DocPage[], query: string, limit = 60): DocSearchHit[] {
  const needle = foldText(query.trim());
  if (needle.length < 2) return [];
  const hits: DocSearchHit[] = [];
  for (const page of pages) {
    const lines = page.markdown.split(/\r?\n/), headings = docHeadings(page.markdown);
    const bounds = [{ heading: null as DocHeading | null, from: 0 }, ...headings.map(heading => ({ heading, from: heading.line - 1 }))];
    bounds.forEach((section, index) => {
      if (hits.length >= limit) return;
      const body = lines.slice(section.from, bounds[index + 1]?.from ?? lines.length).join(' ').replace(/\s+/g, ' ').trim();
      const title = section.heading ? '' : page.title;
      const folded = foldText(body), at = folded.indexOf(needle);
      if (at < 0 && !foldText(title).includes(needle)) return;
      // Le repli sans accent garde la longueur des lettres composées courantes ; l'extrait est pris au même rang.
      const start = at < 0 ? 0 : Math.max(0, at - 50), end = at < 0 ? 110 : at + needle.length + 70;
      const snippet = `${start > 0 ? '…' : ''}${inline(body.normalize('NFC').slice(start, end))}${end < body.length ? '…' : ''}`;
      hits.push({ slug: page.slug, title: page.title, anchor: section.heading ? section.heading.anchor ?? lineAnchor(section.heading.line) : null, heading: section.heading?.text ?? null, snippet });
    });
    if (hits.length >= limit) break;
  }
  return hits;
}

/** Lien d'une page : ancre locale, autre page servie (avec ou sans .md, chemin /docs/…) ou adresse externe. */
export function resolveDocLink(href: string, slugs: string[]): DocLink {
  if (href.startsWith('#')) return { kind: 'internal', slug: null, anchor: href.slice(1) || null };
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) return { kind: 'external', href };
  const [rawPath = '', anchor = ''] = href.split('#');
  let path = rawPath.split('?')[0] ?? '';
  try { path = decodeURIComponent(path); } catch { /* garde tel quel */ }
  path = path.replace(/^(\.\/)+/, '').replace(/^\/?(api\/v1\/)?docs\//, '').replace(/^\/+/, '').replace(/\.md$/i, '').replace(/\/+$/, '');
  const slug = slugs.includes(path) ? path : slugs.find(candidate => candidate === path.split('/').pop());
  return slug ? { kind: 'internal', slug, anchor: anchor || null } : { kind: 'external', href };
}

/** Adresse dans l'application : #docs, #docs/<slug>, #docs/<slug>/<ancre>. */
export function docHash(location: Partial<DocLocation>): string {
  if (!location.slug) return 'docs';
  return `docs/${encodeURIComponent(location.slug)}${location.anchor ? `/${encodeURIComponent(location.anchor)}` : ''}`;
}
export function parseDocHash(hash: string): DocLocation | null {
  const value = hash.replace(/^#/, '');
  if (value !== 'docs' && !value.startsWith('docs/')) return null;
  const decode = (part: string | undefined) => { if (!part) return null; try { return decodeURIComponent(part); } catch { return part; } };
  const [first, ...rest] = value.slice(5).split('/');
  return { slug: decode(first), anchor: decode(rest.join('/')) };
}
