import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DataStatus } from "./status";
import { PolarisDataProvider, controlApiBase, resetControlApiBase } from "./hooks";
import { isHtmlOnlyRejection, request, PolarisApiError } from "./client";

const HTML_ONLY = { error: "Only HTML requests are supported here" };

describe("bannière de connexion — 2.10.17 (relais API de l'aperçu)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetControlApiBase();
  });

  it("reconnaît la rejection 406 « Only HTML » et rien d'autre", () => {
    expect(isHtmlOnlyRejection(new PolarisApiError('HTTP_ERROR', 'GET /health · HTTP 406', 406, undefined, HTML_ONLY.error))).toBe(true);
    expect(isHtmlOnlyRejection(new PolarisApiError('HTTP_ERROR', 'GET /health · HTTP 406', 406))).toBe(false);
    expect(isHtmlOnlyRejection(new PolarisApiError('HTTP_ERROR', 'GET /health · HTTP 500', 500, undefined, HTML_ONLY.error))).toBe(false);
    expect(isHtmlOnlyRejection(new Error('boom'))).toBe(false);
  });

  it("bascule la santé sur le relais après un 406 et affiche POLARIS connecté", async () => {
    const fetcher = vi.fn(async (url: string) =>
      String(url).startsWith("/polaris-api/v1/")
        ? new Response(JSON.stringify(HTML_ONLY), { status: 406 })
        : new Response(JSON.stringify({ data: { status: "ok" }, meta: {} }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetcher);

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>
        <PolarisDataProvider>{children}</PolarisDataProvider>
      </QueryClientProvider>
    );

    render(<DataStatus />, { wrapper });

    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("POLARIS connecté"),
    );

    expect(fetcher.mock.calls.map((call) => String(call[0]))).toEqual([
      "/polaris-api/v1/health",
      "/api/v1/health",
    ]);
    expect(screen.getByRole("status").textContent).not.toContain("406");
    expect(controlApiBase()).toBe("/api/v1");
  });

  it("garde le chemin du laboratoire quand il répond", async () => {
    const fetcher = vi.fn(async (_url: string) =>
      new Response(JSON.stringify({ data: { status: "ok" }, meta: {} }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetcher);

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>
        <PolarisDataProvider>{children}</PolarisDataProvider>
      </QueryClientProvider>
    );

    render(<DataStatus />, { wrapper });

    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("POLARIS connecté"),
    );

    expect(fetcher.mock.calls.map((call) => String(call[0]))).toEqual(["/polaris-api/v1/health"]);
    expect(controlApiBase()).toBe("/polaris-api/v1");
  });

  it("conserve l'erreur réelle quand le relais échoue aussi", async () => {
    const fetcher = vi.fn(async (_url: string) =>
      new Response(JSON.stringify(HTML_ONLY), { status: 406 }),
    );
    vi.stubGlobal("fetch", fetcher);

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>
        <PolarisDataProvider>{children}</PolarisDataProvider>
      </QueryClientProvider>
    );

    render(<DataStatus />, { wrapper });

    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("nouvelle tentative automatique"),
    );

    expect(fetcher.mock.calls.map((call) => String(call[0]))).toEqual([
      "/polaris-api/v1/health",
      "/api/v1/health",
    ]);
  });

  it("ne bascule pas sur une autre erreur HTTP", async () => {
    const fetcher = vi.fn(async (_url: string) =>
      new Response(JSON.stringify({ error: { code: "FORBIDDEN" } }), { status: 403 }),
    );
    vi.stubGlobal("fetch", fetcher);

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>
        <PolarisDataProvider>{children}</PolarisDataProvider>
      </QueryClientProvider>
    );

    render(<DataStatus />, { wrapper });

    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("nouvelle tentative automatique"),
    );

    expect(fetcher.mock.calls.map((call) => String(call[0]))).toEqual(["/polaris-api/v1/health"]);
    expect(controlApiBase()).toBe("/polaris-api/v1");
  });
});

describe("client POLARIS — 2.10.17 (conservation du texte serveur du 406)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("conserve le texte serveur brut sans changer le message affiché", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(HTML_ONLY), { status: 406 })));
    await expect(request("/health")).rejects.toMatchObject({
      status: 406,
      message: "GET /health · HTTP 406",
      serverError: HTML_ONLY.error,
    });
  });
});
