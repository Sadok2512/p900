import type { StyleSpecification } from 'maplibre-gl';

export type BasemapId = 'street' | 'light' | 'dark' | 'satellite' | 'hybrid';
type Basemap = { id: BasemapId; label: string; style: string | StyleSpecification };
const openFreeMap = (style: string) => `https://tiles.openfreemap.org/styles/${style}`;

const osm: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
};

export const LOCAL_REFERENCE_MAP = {
  id: 'local-reference',
  style: { version: 8, sources: {}, layers: [] } satisfies StyleSpecification,
};

export function geoBasemaps(mapTilerKey?: string): Basemap[] {
  const basemaps: Basemap[] = [{ id: 'street', label: 'OpenStreetMap', style: osm }];
  const key = mapTilerKey?.trim();
  if (key) {
    for (const [id,label,style] of [['satellite','Satellite','satellite'],['hybrid','Hybride','hybrid']] as const) {
      const url = new URL(`https://api.maptiler.com/maps/${style}/style.json`);
      url.searchParams.set('key',key);
      basemaps.push({ id, label, style:url.toString() });
    }
  }
  return basemaps.concat([
    { id: 'light', label: 'Clair', style: openFreeMap('positron') },
    { id: 'dark', label: 'Sombre', style: openFreeMap('dark') },
  ]);
}

export const GEO_BASEMAPS = geoBasemaps(import.meta.env['VITE_POLARIS_MAPTILER_KEY']);
export function geoBasemap(value: unknown): Basemap {
  return GEO_BASEMAPS.find(map => map.id === value) ?? GEO_BASEMAPS[0]!;
}
