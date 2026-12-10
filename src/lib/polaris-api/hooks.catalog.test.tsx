import type { PropsWithChildren } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useQueryCatalog } from './hooks';
import { fetchQueryCatalog } from './query-contract';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('allows 30000 ms for a catalogue request', async () => {
  const timer = vi.spyOn(globalThis, 'setTimeout');
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: {}, meta: {} }))));
  await fetchQueryCatalog();
  expect(timer.mock.calls.some(call => call[1] === 30000)).toBe(true);
});

it('makes at most two attempts for a failed catalogue load', async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'UNAVAILABLE', message: 'Unavailable' } }), { status: 503 }));
  vi.stubGlobal('fetch', fetcher);
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result, unmount } = renderHook(() => useQueryCatalog(true), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(fetcher).toHaveBeenCalledTimes(2);
  unmount();
  client.clear();
});

it('uses a 30 second timeout for every catalogue hook attempt', async () => {
  const timer = vi.spyOn(globalThis, 'setTimeout');
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: { protocol_tree: [] } }))));
  const client = new QueryClient();
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result, unmount } = renderHook(() => useQueryCatalog(true), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(timer.mock.calls.filter(call => call[1] === 30000)).toHaveLength(1);
  expect(timer.mock.calls.some(call => call[1] === 120000)).toBe(false);
  unmount();
  client.clear();
});

it('exposes the first failure during retry and keeps cached data through the final failure', async () => {
  const previous = { data: { protocol_tree: [{ interface: 'N2', protocols: [] }] } };
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'UNAVAILABLE', message: 'Catalogue temporarily unavailable' } }), { status: 503 }));
  vi.stubGlobal('fetch', fetcher);
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 250 } } });
  client.setQueryData(['polaris', 'api', '/sessions/catalog', {}], previous);
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result, unmount } = renderHook(() => useQueryCatalog(true), { wrapper });
  act(() => { void result.current.refetch(); });
  await waitFor(() => expect(result.current.failureCount).toBe(1));
  expect(result.current.error).toMatchObject({ code: 'UNAVAILABLE' });
  expect(result.current.isFetching).toBe(true);
  expect(result.current.isLoading).toBe(false);
  expect(result.current.data).toEqual(previous);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(result.current.isFetching).toBe(false));
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(result.current.data).toEqual(previous);
  unmount();
  client.clear();
});

it('keeps a successful empty tree as data rather than an initial loading state', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: { protocol_tree: [] } }))));
  const client = new QueryClient();
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result, unmount } = renderHook(() => useQueryCatalog(true), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.data.protocol_tree).toEqual([]);
  expect(result.current.isLoading).toBe(false);
  expect(result.current.error).toBeNull();
  unmount();
  client.clear();
});