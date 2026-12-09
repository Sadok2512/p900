import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// 2.10.102 (demande Sadok, ANR2 OIRAN-POLARIS #14 7543780880) — la carte du référentiel
// s'ouvre sur l'emprise France (aucun centre ni zoom fixes) et légende LTE / NR / Sites.
const opened: Array<Record<string, unknown>> = [];
vi.mock('maplibre-gl', () => {
  class FakeMap {
    constructor(options: Record<string, unknown>) { opened.push(options); }
    addControl() { return this; }
    on() { return this; }
    once() { return this; }
    off() { return this; }
    remove() {}
  }
  class Control {}
  return { setWorkerUrl: () => undefined, Map: FakeMap, NavigationControl: Control, ScaleControl: Control, Popup: Control };
});
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({ default: '' }));
vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}));
vi.mock('../analyzer/GeoPanel.css', () => ({}));

afterEach(() => { cleanup(); opened.length = 0; });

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
});
