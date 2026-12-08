import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ setWorkerUrl: () => undefined }));
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({ default: '' }));
vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}));

describe('Geolocating cell reference zoom (2.10.99)', () => {
  it('follows the radio detail zoom: cells from it, sites up to 3 levels below, clusters below', async () => {
    const { referenceRequestZoom } = await import('./GeoMap');
    expect(referenceRequestZoom(13, 13)).toBe(15);
    expect(referenceRequestZoom(16, 13)).toBe(15);
    expect(referenceRequestZoom(12.5, 13)).toBe(12);
    expect(referenceRequestZoom(10, 13)).toBe(12);
    expect(referenceRequestZoom(9.9, 13)).toBe(9);
    expect(referenceRequestZoom(5, 13)).toBe(5);
    expect(referenceRequestZoom(14, 18)).toBe(11);
  });
});
