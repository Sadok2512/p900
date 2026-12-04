import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DataStatus } from './status';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('uses the working health route after an HTML-only 406 and keeps it on refresh', async () => {
  const fetcher = vi.fn(async (url: string, _options: RequestInit) => {
    if (url === '/polaris-api/v1/health') {
      return Response.json({ error: 'Only HTML requests are supported here' }, { status: 406 });
    }
    expect(url).toBe('/api/v1/health');
    return Response.json({ data: { status: 'healthy' } });
  });
  vi.stubGlobal('fetch', fetcher);
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><DataStatus inline /></QueryClientProvider>);

  expect(await screen.findByRole('img', { name: 'POLARIS connecté' })).toBeVisible();
  expect(screen.queryByText(/HTTP 406/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));
  await waitFor(() => expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    '/polaris-api/v1/health', '/api/v1/health', '/api/v1/health',
  ]));
  for (const [, options] of fetcher.mock.calls) {
    expect(options).toMatchObject({ credentials: 'same-origin', headers: { Accept: 'application/json' } });
  }
});
