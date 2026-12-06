import type { StyleSpecification } from 'maplibre-gl';

export type BasemapId = 'street' | 'light' | 'dark' | 'terrain' | 'satellite' | 'hybrid';
type Basemap = { id: BasemapId; label: string; style: string | StyleSpecification };
const openFreeMap = (style: string) => `https://tiles.openfreemap.org/styles/${style}`;

const terrain: StyleSpecification = {
  version: 8,
  sources: {
    opentopomap: {
      type: 'raster',
      tiles: ['https://a.tile.opentopomap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 17,
      attribution: 'Données © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, SRTM · Carte © <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA</a>)',
    },
  },
  layers: [{ id: 'terrain', type: 'raster', source: 'opentopomap' }],
};

export function geoBasemaps(mapTilerKey?: string): Basemap[] {
  const basemaps: Basemap[] = [{ id: 'street', label: 'Rue', style: openFreeMap('liberty') }];
  const key = mapTilerKey?.trim();
  if (key) {
    for (const [id,label,style] of [['satellite','Satellite','satellite'],['hybrid','Hybride','hybrid']] as const) {
      const url = new URL(`https://api.maptiler.com/maps/${style}/style.json`);
      url.searchParams.set('key',key);
      basemaps.push({ id, label, style:url.toString() });
    }
  }
  return basemaps.concat([
    { id: 'terrain', label: 'Terrain', style: terrain },
    { id: 'light', label: 'Clair', style: openFreeMap('positron') },
    { id: 'dark', label: 'Sombre', style: openFreeMap('dark') },
  ]);
}

export const GEO_BASEMAPS = geoBasemaps(import.meta.env['VITE_POLARIS_MAPTILER_KEY']);
export function geoBasemap(value: unknown): Basemap {
  return GEO_BASEMAPS.find(map => map.id === value) ?? GEO_BASEMAPS[0]!;
}
