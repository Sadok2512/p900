import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { request, PolarisApiError } from '@/lib/polaris-api/client';
import { fetchSessionColumns } from '@/lib/polaris-api/query-contract';
import { ATTRIBUTE_NOT_DISPLAYABLE, ATTRIBUTE_SESSION_LIMIT, attributeColumnKey, attributeFieldsBySession, attributeSourceKey, attributeValuesBySession, occurrenceSupported, publicationBusy, publicationRetryDelayMs, retryPublication, type AttributeColumn, type AttributeState } from './session-attributes';

const REFUSED = [ATTRIBUTE_NOT_DISPLAYABLE, 'FIELD_NOT_EXPOSABLE'];
const options = { retry: false, refetchOnWindowFocus: false, staleTime: 60_000 } as const;

/** Valeurs des colonnes d'attribut pour la page affichée (200 sessions au plus) : une requête par
 *  attribut et par mode, jamais par cellule ni par session. Deux colonnes du même attribut
 *  partagent leur réponse ; masquer une colonne ne recalcule rien. Un 503 est rejoué après Retry-After ;
 *  pour /sessions/columns, une publication en cours est rejouée trois fois puis affichée. */
export function useSessionAttributeValues(columns: AttributeColumn[], sessionIds: string[], queryApi = false): Record<string, AttributeState> {
  const ids = sessionIds.slice(0, ATTRIBUTE_SESSION_LIMIT);
  const requestKey = (column: AttributeColumn) => `${column.occurrence === 'first' || column.occurrence === 'last' ? column.occurrence : 'values'}:${attributeSourceKey(column)}`;
  const requested = [...new Map(columns.filter(column => occurrenceSupported(column.occurrence, queryApi)).map(column => [requestKey(column), column])).entries()];
  const results = useQueries({ queries: requested.map(([key, column]) => {
    const source = { interface: column.interface, protocol: column.protocol, message: column.message, param_path: column.param_path };
    const mode = column.occurrence;
    return mode === 'first' || mode === 'last' ? {
      queryKey: ['polaris', 'api', '/sessions/columns', key, ids],
      queryFn: async ({ signal }: { signal: AbortSignal }) => ({ values: {}, fields: attributeFieldsBySession((await fetchSessionColumns({ session_ids: ids, columns: [], fields: [{ ...source, mode }] }, signal)).data) }),
      enabled: ids.length > 0, ...options, retry: retryPublication, retryDelay: publicationRetryDelayMs,
    } : {
      queryKey: ['polaris', 'api', '/sessions/attribute-values', key, ids],
      queryFn: async ({ signal }: { signal: AbortSignal }) => ({ fields: {}, values: attributeValuesBySession((await request<unknown>('/sessions/attribute-values', {
        method: 'POST', signal, retryUnavailable: true, body: { ...source, session_ids: ids },
      })).data) }),
      enabled: ids.length > 0, ...options,
    };
  }) });
  const signature = `${columns.map(column => `${attributeColumnKey(column)}=${requestKey(column)}`).join(',')}\n${results.map((result, index) => `${requested[index]?.[0] ?? ''}:${result.status}:${result.fetchStatus}:${result.dataUpdatedAt}:${result.errorUpdatedAt}`).join('\n')}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => Object.fromEntries(columns.map((column): [string, AttributeState] => {
    const key = attributeColumnKey(column);
    if (!occurrenceSupported(column.occurrence, queryApi)) return [key, { status: 'unsupported', values: {} }];
    const result = results[requested.findIndex(([name]) => name === requestKey(column))];
    if (result?.isFetching && !result.data) return [key, { status: 'loading', values: {} }];
    if (result?.data) return [key, { status: 'ready', ...result.data }];
    if (result?.isError) return [key, { status: result.error instanceof PolarisApiError && REFUSED.includes(result.error.code) ? 'not-displayable' : 'error', values: {}, ...(publicationBusy(result.error) ? { busy: true } : {}), retry: () => { void result.refetch(); } }];
    return [key, { status: 'loading', values: {} }];
  })), [signature, queryApi]);
}
