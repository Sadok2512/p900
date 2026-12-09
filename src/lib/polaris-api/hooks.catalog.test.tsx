import type { PropsWithChildren } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useQueryCatalog } from './hooks';
import { fetchQueryCatalog } from './query-contract';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('allows 120000 ms for a catalogue request', async () => {
  const timer = vi.spyOn(globalThis, 'setTimeout');
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: {}, meta: {} }))));
  await fetchQueryCatalog();
  expect(timer.mock.calls.some(call => call[1] === 120000)).toBe(true);
});

it('retries catalogue failures twice before reporting an error', async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'UNAVAILABLE', message: 'Unavailable' } }), { status: 503 }));
  vi.stubGlobal('fetch', fetcher);
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result, unmount } = renderHook(() => useQueryCatalog(true), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(fetcher).toHaveBeenCalledTimes(3);
  unmount();
  client.clear();
});