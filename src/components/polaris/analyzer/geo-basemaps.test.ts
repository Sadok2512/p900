import { describe, expect, it } from 'vitest';
import { geoBasemap, geoBasemaps } from './geo-basemaps';

describe('Geolocating basemaps', () => {
  it('defaults to Street and keeps unconfigured imagery off the menu', () => {
    expect(geoBasemaps(' ').map(item => item.id)).toEqual(['street','terrain','light','dark']);
    expect(geoBasemap('osm').id).toBe('street');
  });
  it('uses separate imagery and labeled hybrid styles when configured', () => {
    const basemaps = geoBasemaps('public-test-key');
    expect(basemaps.find(item => item.id==='satellite')?.style).toBe('https://api.maptiler.com/maps/satellite/style.json?key=public-test-key');
    expect(basemaps.find(item => item.id==='hybrid')?.style).toBe('https://api.maptiler.com/maps/hybrid/style.json?key=public-test-key');
  });
});
