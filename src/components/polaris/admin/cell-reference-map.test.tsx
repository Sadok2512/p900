import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// 2.10.102 (demande Sadok, ANR2 OIRAN-POLARIS #14 7543780880) — la carte du référentiel
// s'ouvre sur l'emprise France (aucun centre ni zoom fixes) et légende LTE / NR / Sites.
const opened: Array<Record<string, unknown>> = [];
const controls: unknown[] = [];
const fitted: unknown[][] = [];
vi.mock('maplibre-gl', () => {
  class FakeMap {
    constructor(options: Record<string, unknown>) { opened.push(options); }
    addControl(control: unknown) { controls.push(control); return this; }
    getContainer() { return { clientWidth: 1200, clientHeight: 560 }; }
    fitBounds(...args: unknown[]) { fitted.push(args); return this; }
    on() { return this; }
    once() { return this; }
    off() { return this; }
    remove() {}
  }
  class NavigationControl {}
  class ScaleControl {}
  class FullscreenControl {}
  class Popup {}
  return { setWorkerUrl: () => undefined, Map: FakeMap, NavigationControl, ScaleControl, FullscreenControl, Popup };
});
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({ default: '' }));
vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}));
vi.mock('../analyzer/GeoPanel.css', () => ({}));

afterEach(() => { cleanup(); opened.length = 0; controls.length = 0; fitted.length = 0; });

describe('cell reference map opening (2.10.102)', () => {
  it('opens on metropolitan France fitted to the screen, with an LTE / NR / Sites legend', async () => {
    const { FRANCE_BOUNDS } = await import('./cell-map-model');
    const { default: CellReferenceMap } = await import('./CellReferenceMap');
    render(<CellReferenceMap/>);
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatchObject({ bounds: FRANCE_BOUNDS });
    expect(opened[0]).not.toHaveProperty('center');
    expect(opened[0]).not.toHaveProperty('zoom');
    for (const label of ['LTE', 'NR', 'Sites']) expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByText('5G')).toBeNull();
  });
  // 2.10.103 (demande Sadok, ANR2 OIRAN-POLARIS #14 7544008020)
  it('offers Zoom + / −, full screen and « Recentrer sur la France » (2.10.103)', async () => {
    const { FRANCE_BOUNDS } = await import('./cell-map-model');
    const maplibre = await import('maplibre-gl');
    const { default: CellReferenceMap, FranceControl } = await import('./CellReferenceMap');
    render(<CellReferenceMap/>);
    const kinds = controls.map(control => (control as object).constructor);
    expect(kinds).toContain(maplibre.NavigationControl);
    expect(kinds).toContain(maplibre.FullscreenControl);
    const france = controls.find(control => control instanceof FranceControl) as InstanceType<typeof FranceControl>;
    expect(france).toBeDefined();
    const box = france.onAdd(new (maplibre.Map as unknown as new (options: object) => import('maplibre-gl').Map)({}));
    const button = box.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Recentrer sur la France');
    button.click();
    expect(fitted.at(-1)?.[0]).toEqual(FRANCE_BOUNDS);
  });
});
