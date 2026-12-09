import { describe, expect, it } from 'vitest';
import { COLUMN_HELP, COLUMNS_HELP_SLUG, QUERY_HELP, QUERY_HELP_SLUG, anchorLine, docHash, docHeadings, docMarkdown, docsIndex, docsUnsupported, parseDocBody, parseDocHash, resolveDocLink, searchDocs, splitHeadingAnchor } from './docs-rules';

const pages = [
  { slug: 'intro', title: 'Introduction', markdown: '# Introduction\n\nPOLARIS observe les interfaces.\n\n```\n# pas un titre\n```\n' },
  { slug: 'requetes', title: 'Requêtes', markdown: '# Requêtes\n\n## Procédure {#procedure}\n\nUne procédure réussie ou en échec.\n\n## Résultat\n\nÉchec uniquement.\n\n## Cause\n\nDomaine et valeur.\n\n## Cause\n\nSecond titre.' },
];

describe('documentation rules', () => {
  it('reads the summary as {slug,title,order}, sorted by order, without inventing entries', () => {
    expect(docsIndex({ data: [{ slug: 'b', title: 'B', order: 2 }, { slug: 'a', title: 'A', order: 1 }, { title: 'sans slug' }, { slug: 'c' }, { slug: 'a', title: 'doublon' }] }))
      .toEqual([{ slug: 'a', title: 'A', order: 1 }, { slug: 'b', title: 'B', order: 2 }, { slug: 'c', title: 'c', order: null }]);
    expect(docsIndex([{ slug: 'x', title: 'X', order: 0 }])).toEqual([{ slug: 'x', title: 'X', order: 0 }]);
    expect(docsIndex(null)).toEqual([]);
  });
  it('reads Markdown served as text or inside a JSON object', () => {
    expect(docMarkdown(parseDocBody('# Titre\n', 'text/markdown'))).toBe('# Titre\n');
    expect(docMarkdown(parseDocBody('{"data":{"slug":"a","markdown":"# A"}}', 'application/json'))).toBe('# A');
    expect(docMarkdown(parseDocBody('{"content":"# B"}'))).toBe('# B');
    expect(docMarkdown(parseDocBody('{"data":{"slug":"a"}}', 'application/json'))).toBeNull();
  });
  it('treats only a 404 as « available with a newer Analyzer »', () => {
    expect(docsUnsupported({ status: 404 })).toBe(true);
    expect(docsUnsupported({ status: 500 })).toBe(false);
  });
  it('lists headings outside code blocks and keeps only explicit anchors, never one derived from the title', () => {
    expect(docHeadings(pages[0]!.markdown)).toEqual([{ depth: 1, text: 'Introduction', anchor: null, line: 1 }]);
    expect(docHeadings(pages[1]!.markdown).map(h => [h.text, h.anchor])).toEqual([['Requêtes', null], ['Procédure', 'procedure'], ['Résultat', null], ['Cause', null], ['Cause', null]]);
    expect(splitHeadingAnchor('Cause de fin {#release_cause}')).toEqual({ text: 'Cause de fin', anchor: 'release_cause' });
    expect(splitHeadingAnchor('Cause')).toEqual({ text: 'Cause', anchor: null });
  });
  it('searches the given pages only, ignoring case and accents', () => {
    expect(searchDocs(pages, 'echec').map(hit => [hit.slug, hit.anchor])).toEqual([['requetes', 'procedure'], ['requetes', 'line-7']]);
    expect(anchorLine('line-7')).toBe(7);
    expect(anchorLine('procedure')).toBeNull();
    expect(searchDocs(pages.slice(0, 1), 'echec')).toEqual([]);
    expect(searchDocs(pages, 'e')).toEqual([]);
    expect(searchDocs(pages, 'interfaces')[0]?.snippet).toContain('POLARIS observe les interfaces.');
  });
  it('resolves internal links and leaves the others external', () => {
    const slugs = ['intro', 'requetes'];
    expect(resolveDocLink('#cause', slugs)).toEqual({ kind: 'internal', slug: null, anchor: 'cause' });
    expect(resolveDocLink('./requetes.md#cause', slugs)).toEqual({ kind: 'internal', slug: 'requetes', anchor: 'cause' });
    expect(resolveDocLink('/api/v1/docs/intro', slugs)).toEqual({ kind: 'internal', slug: 'intro', anchor: null });
    expect(resolveDocLink('https://example.org/a', slugs)).toEqual({ kind: 'external', href: 'https://example.org/a' });
    expect(resolveDocLink('inconnue.md', slugs)).toEqual({ kind: 'external', href: 'inconnue.md' });
  });
  it('round-trips the in-app address', () => {
    expect(parseDocHash('#' + docHash({ slug: 'requetes', anchor: 'résultat' }))).toEqual({ slug: 'requetes', anchor: 'résultat' });
    expect(parseDocHash('#docs')).toEqual({ slug: null, anchor: null });
    expect(parseDocHash('#sessions')).toBeNull();
  });
  it('points the « ? » at the agreed pages and explicit anchors', () => {
    expect(docHash({ slug: QUERY_HELP_SLUG, anchor: QUERY_HELP.procedure })).toBe('docs/criteres-requete/procedure');
    expect(docHash({ slug: QUERY_HELP_SLUG, anchor: QUERY_HELP.result })).toBe('docs/criteres-requete/resultat');
    expect(docHash({ slug: QUERY_HELP_SLUG, anchor: QUERY_HELP.cause })).toBe('docs/criteres-requete/cause');
    expect(docHash({ slug: COLUMNS_HELP_SLUG, anchor: COLUMN_HELP['cause'] ?? null })).toBe('docs/colonnes-sessions/release_cause');
  });
});
