import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { request, PolarisApiError } from '@/lib/polaris-api/client';
import { ATTRIBUTE_NOT_DISPLAYABLE, ATTRIBUTE_SESSION_LIMIT, attributeColumnKey, attributeValuesBySession, type AttributeColumn, type AttributeState } from './session-attributes';

/** Valeurs des colonnes d'attribut pour la page affichée (200 sessions au plus).
 *  Un 503 est rejoué après le délai Retry-After par le client. */
export function useSessionAttributeValues(columns: AttributeColumn[], sessionIds: string[]): Record<string, AttributeState> {
  const ids = sessionIds.slice(0, ATTRIBUTE_SESSION_LIMIT);
  const results = useQueries({ queries: columns.map(column => ({
    queryKey: ['polaris', 'api', '/sessions/attribute-values', attributeColumnKey(column), ids],
    queryFn: async ({ signal }: { signal: AbortSignal }) => attributeValuesBySession((await request<unknown>('/sessions/attribute-values', {
      method: 'POST', signal, retryUnavailable: true,
      body: { interface: column.interface, protocol: column.protocol, message: column.message, param_path: column.param_path, session_ids: ids },
    })).data),
    enabled: ids.length > 0, retry: false, refetchOnWindowFocus: false, staleTime: 60_000,
  })) });
  const signature = results.map((result, index) => `${columns[index] ? attributeColumnKey(columns[index]) : ''}:${result.status}:${result.dataUpdatedAt}:${result.errorUpdatedAt}`).join('\n');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => Object.fromEntries(columns.map((column, index): [string, AttributeState] => {
    const result = results[index];
    if (result?.data) return [attributeColumnKey(column), { status: 'ready', values: result.data }];
    if (result?.isError) return [attributeColumnKey(column), { status: result.error instanceof PolarisApiError && result.error.code === ATTRIBUTE_NOT_DISPLAYABLE ? 'not-displayable' : 'error', values: {} }];
    return [attributeColumnKey(column), { status: 'loading', values: {} }];
  })), [signature]);
}
