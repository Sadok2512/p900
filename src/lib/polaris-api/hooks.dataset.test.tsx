import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEvent, useProvenance, useSessionBundle, useSessionIdentities } from "./hooks";
import * as adapters from "./adapters";

// 2.8.14 (lot 28, ordre cœur OIRAN-POLARIS #10 7263693618 §2) — une session
// dont l'identifiant existe dans deux jeux rend HTTP 409 SESSION_AMBIGUOUS
// sans `dataset_id` (Analyzer lot 24). L'interface transmet le jeu de la
// ligne à TOUTES les routes de détail.
describe("dataset-scoped session detail", () => {
  afterEach(() => vi.unstubAllGlobals());
  const wrapper = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
  const stubFetch = () => {
    const fetcher = vi.fn(
      async (_url: string, _options?: RequestInit) =>
        new Response(JSON.stringify({ data: {}, meta: {} }), {
          headers: { "Content-Type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetcher);
    return fetcher;
  };

  it("passes the row dataset to every session detail route", async () => {
    const fetcher = stubFetch();
    renderHook(() => (useSessionBundle as (id: string, dataset?: string) => unknown)("s-shared", "dataset-b"), { wrapper: wrapper() });
    const routes = ["", "/events", "/procedures", "/callflow", "/correlations"];
    await waitFor(() => {
      for (const route of routes) {
        expect(fetcher.mock.calls.some(([url]) => new URL(String(url), "http://x").pathname === `/api/v1/sessions/s-shared${route}`)).toBe(true);
      }
    });
    for (const [url] of fetcher.mock.calls) {
      const parsed = new URL(String(url), "http://x");
      if (parsed.pathname.startsWith("/api/v1/sessions/s-shared")) {
        expect(parsed.searchParams.get("dataset_id"), parsed.pathname).toBe("dataset-b");
      }
    }
  });

  it("passes the row dataset to the identities route", async () => {
    const fetcher = stubFetch();
    renderHook(() => (useSessionIdentities as (id: string, enabled: boolean, dataset?: string) => unknown)("s-shared", true, "dataset-b"), { wrapper: wrapper() });
    await waitFor(() => expect(fetcher).toHaveBeenCalled());
    const parsed = new URL(String(fetcher.mock.calls[0]?.[0]), "http://x");
    expect(parsed.pathname).toBe("/api/v1/sessions/s-shared/identities");
    expect(parsed.searchParams.get("dataset_id")).toBe("dataset-b");
  });

  // 2.8.17 (ordre cœur OIRAN-POLARIS #10 7280724785 §2c) — le détail d'un
  // événement et sa provenance sont, eux aussi, demandés dans le jeu de la
  // ligne : `/events/:id` rend 409 SESSION_AMBIGUOUS sans lui quand
  // l'événement existe dans deux jeux.
  it("passes the row dataset to the event detail and provenance routes", async () => {
    const fetcher = stubFetch();
    renderHook(() => {
      (useEvent as (id: string, clear: boolean, dataset?: string) => unknown)("evt-shared", true, "dataset-b");
      (useProvenance as (id: string, dataset?: string) => unknown)("evt-shared", "dataset-b");
    }, { wrapper: wrapper() });
    const routes = ["/api/v1/events/evt-shared", "/api/v1/events/evt-shared/provenance"];
    await waitFor(() => {
      for (const route of routes) {
        expect(fetcher.mock.calls.some(([url]) => new URL(String(url), "http://x").pathname === route), route).toBe(true);
      }
    });
    for (const [url] of fetcher.mock.calls) {
      const parsed = new URL(String(url), "http://x");
      if (routes.includes(parsed.pathname)) {
        expect(parsed.searchParams.get("dataset_id"), parsed.pathname).toBe("dataset-b");
      }
    }
  });

  it("keeps event routes unscoped when the row has no dataset", async () => {
    const fetcher = stubFetch();
    renderHook(() => {
      (useEvent as (id: string, clear: boolean, dataset?: string) => unknown)("evt-solo", true);
      (useProvenance as (id: string, dataset?: string) => unknown)("evt-solo");
    }, { wrapper: wrapper() });
    await waitFor(() => expect(fetcher.mock.calls.length).toBeGreaterThanOrEqual(2));
    for (const [url] of fetcher.mock.calls) {
      expect(new URL(String(url), "http://x").searchParams.has("dataset_id")).toBe(false);
    }
  });

  it("keys list rows by (dataset, session) and scopes the export link", () => {
    const a = adapters.toLegacySession({ session_id: "s-shared", dataset_id: "dataset-a" });
    const b = adapters.toLegacySession({ session_id: "s-shared", dataset_id: "dataset-b" });
    expect(a.id).toBe("s-shared");
    expect((a as { key?: string }).key).not.toBe((b as { key?: string }).key);
    const exportPath = (adapters as unknown as { callflowExportPath?: (id: string, dataset?: string) => string }).callflowExportPath;
    expect(exportPath?.("s-shared", "dataset-b")).toBe("/exports/callflow/s-shared?dataset_id=dataset-b");
    expect(exportPath?.("s-solo")).toBe("/exports/callflow/s-solo");
  });
});
