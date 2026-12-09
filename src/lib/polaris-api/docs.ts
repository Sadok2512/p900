// 2.13.0 — documentation servie par l'Analyzer : sommaire GET /docs, page Markdown GET /docs/:slug.
import { useQueries, useQuery } from '@tanstack/react-query';
import { PolarisApiError, redact, requestText } from './client';
import { docMarkdown, docsIndex, parseDocBody, type DocEntry } from '@/components/polaris/docs/docs-rules';

const noRetryOnMissing = (count: number, error: unknown) => !(error instanceof PolarisApiError && error.status >= 400 && error.status < 500) && count < 1;
const shared = { staleTime: 5 * 60_000, refetchOnWindowFocus: false, retry: noRetryOnMissing } as const;

export const useDocsIndex = (enabled = true) => useQuery({
  queryKey: ['polaris', 'api', '/docs'],
  queryFn: async ({ signal }): Promise<DocEntry[]> => { const { text, contentType } = await requestText('/docs', { signal }); return docsIndex(parseDocBody(text, contentType)); },
  enabled, ...shared,
});
/** Une requête par page ; le client limite déjà le nombre d'appels simultanés. */
export const useDocPages = (slugs: string[]) => useQueries({
  queries: slugs.map(slug => ({
    queryKey: ['polaris', 'api', '/docs', slug],
    queryFn: async ({ signal }: { signal: AbortSignal }): Promise<string> => {
      const path = `/docs/${encodeURIComponent(slug)}`;
      const { text, contentType } = await requestText(path, { signal });
      const markdown = docMarkdown(parseDocBody(text, contentType));
      if (markdown === null) throw new PolarisApiError('INVALID_RESPONSE', `Réponse invalide pour GET ${path}`, 200);
      return redact(markdown);
    },
    ...shared,
  })),
});
