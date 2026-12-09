import type { Feature, FeatureCollection, Point, Polygon } from 'geojson';

/**
 * Cell-reference map: lazy loading by visible extent, as BC4 does it
 * (bc4 app/routes/sites.py, franco-focus-forge features/kpi/SitesLayer.tsx and
 * georef-cell-geometry.ts). The Analyzer serves three levels from
 * GET /cell-reference/cells: clusters, sites (cells sharing one position), cells.
 */
export const FRANCE_CENTER: [number, number] = [2.4, 46.6];
export const MAP_INITIAL_ZOOM = 5;
export const MAP_MIN_ZOOM = 3;
/**
 * 2.10.102 (demande Sadok, ANR2 OIRAN-POLARIS #14 7543780880) — France
 * métropolitaine, Corse comprise ([ouest, sud], [est, nord]). Les deux cartes
 * s'ouvrent sur cette emprise, ajustée à la taille de l'écran (`fitBounds`).
 */
export const FRANCE_BOUNDS: [[number, number], [number, number]] = [[-5.3, 41.3], [9.7, 51.2]];
/** Options d'ouverture d'une carte MapLibre : l'emprise France, sans centre ni zoom fixes. */
export function franceOpening(width: number, height: number) {
  const padding = Math.max(0, Math.min(24, width / 10, height / 10));
  return { bounds: FRANCE_BOUNDS, fitBoundsOptions: { padding } };
}
/** Map zoom from which one point per site is requested. */
export const SITE_LEVEL_ZOOM = 11;
/** Map zoom from which cells and their sectors are requested. */
export const CELL_LEVEL_ZOOM = 14;
export const MAX_FEATURES = 2000;
export const FETCH_DEBOUNCE_MS = 250;
export const MOVING_RETRY_MS = 100;
export const SECTOR_APERTURE_DEG = 60;
export const TECHNOLOGIES = ['5G', 'LTE'] as const;
export type CellTechnology = (typeof TECHNOLOGIES)[number];
// 2.10.102 — LTE en ambre, NR en bleu (cellules et secteurs) ; les sites et
// regroupements gardent un style à part, neutre ; une cellule sans technologie
// connue est grise.
export const TECHNOLOGY_COLORS: Record<CellTechnology, string> = { '5G': '#2563EB', LTE: '#F59E0B' };
export const SITE_COLOR = '#334155';
export const MIXED_COLOR = '#6B7280';
export const technologyLabel = (technology: CellTechnology) => technology === '5G' ? 'NR' : technology;

export type CellMapAggregation = 'cluster' | 'site' | 'cell';
export type CellMapProperties = Record<string, unknown>;
export type CellMapFeature = Feature<Point, CellMapProperties>;
export type CellMapResponse = {
  type: 'FeatureCollection'; features: CellMapFeature[]; aggregation: CellMapAggregation;
  bbox: [number, number, number, number]; snapshot_id: string | null;
  n_total_in_bbox: number; n_returned: number; reason: string | null;
};
export type CellMapOverlays = {
  points: FeatureCollection<Point, CellMapProperties>;
  sectors: FeatureCollection<Polygon, CellMapProperties>;
  /** Properties of every drawn object, by the `key` carried on its features. */
  details: Map<string, CellMapProperties>;
};

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const count = (value: unknown) => (finite(value) ? value : 0);

/** Zoom sent to the Analyzer: it picks the level (cluster < 12, site 12–14, cell ≥ 15). */
export function requestZoom(mapZoom: number): number {
  if (mapZoom >= CELL_LEVEL_ZOOM) return 15;
  if (mapZoom >= SITE_LEVEL_ZOOM) return 12;
  return Math.max(0, Math.min(11, Math.floor(mapZoom)));
}

/** `bbox` query value for the visible extent, or null when the extent is degenerate. */
export function bboxParam(west: number, south: number, east: number, north: number): string | null {
  if (![west, south, east, north].every(Number.isFinite)) return null;
  const lngMin = Math.max(-180, west), lngMax = Math.min(180, east);
  const latMin = Math.max(-90, south), latMax = Math.min(90, north);
  if (lngMin >= lngMax || latMin >= latMax) return null;
  return [lngMin, latMin, lngMax, latMax].map(value => value.toFixed(6)).join(',');
}

/** `technology` query value; undefined means every technology (no filter sent). */
export function technologyParam(selected: readonly CellTechnology[]): string | undefined {
  const kept = TECHNOLOGIES.filter(technology => selected.includes(technology));
  return kept.length === 0 || kept.length === TECHNOLOGIES.length ? undefined : kept.join(',');
}

const compactCellScale = (zoom: number) => (zoom >= 15 ? 0.68 : zoom >= 14 ? 0.58 : zoom >= 13 ? 0.62 : zoom >= 12 ? 0.72 : 1);

/** BC4 getGeorefBeamRadiusMeters: sector radius in metres at a map zoom. */
export function beamRadiusMeters(zoom: number): number {
  const effective = Math.min(zoom, 13);
  let base = effective <= 9 ? 150 : effective <= 10 ? 200 : effective <= 11 ? 240 : effective <= 12 ? 260 : 280;
  if (zoom > 13) base = (base * (zoom === 14 ? 1.1 : 1.2)) / 2 ** (zoom - 13);
  const sectorScale = zoom < 13 ? 0.4 : zoom < 15 ? 0.55 : 0.65;
  return Math.max(1, base) * compactCellScale(zoom) * sectorScale;
}

/**
 * BC4 getGeorefSectorSliceCoords: ring of slice `sliceIndex` of `sliceCount` equal parts of a
 * sector. Telecom azimuth: 0° north, 90° east. Coordinates are [lng, lat]; [] when not drawable.
 */
export function sectorCoords(
  center: [number, number], azimuth: number, radiusMeters: number,
  sliceIndex = 0, sliceCount = 1, aperture = SECTOR_APERTURE_DEG,
): Array<[number, number]> {
  if (![...center, azimuth, radiusMeters, sliceIndex, sliceCount, aperture].every(Number.isFinite)) return [];
  if (radiusMeters <= 0 || aperture <= 0 || sliceCount < 1 || sliceIndex < 0 || sliceIndex >= sliceCount) return [];
  const [lng, lat] = center;
  const width = aperture / sliceCount;
  const start = azimuth - aperture / 2 + width * sliceIndex;
  const steps = 20;
  const ring: Array<[number, number]> = [[lng, lat]];
  for (let index = 0; index <= steps; index += 1) {
    const radians = (start + (width * index) / steps) * (Math.PI / 180);
    const dlat = (radiusMeters / 111320) * Math.cos(radians);
    const dlng = (radiusMeters / (111320 * Math.cos((lat * Math.PI) / 180))) * Math.sin(radians);
    ring.push([lng + dlng, lat + dlat]);
  }
  ring.push([lng, lat]);
  return ring;
}

export function technologyColor(technology: unknown): string {
  const value = String(technology ?? '').toUpperCase();
  if (value === '5G' || value === 'NR') return TECHNOLOGY_COLORS['5G'];
  if (value === 'LTE' || value === '4G') return TECHNOLOGY_COLORS.LTE;
  return MIXED_COLOR;
}

// 2.10.102 — un site ou un regroupement n'est pas une cellule : couleur neutre, à part.
function groupColor(_properties: CellMapProperties): string {
  return SITE_COLOR;
}

/** Sources drawn on the map for one Analyzer response at the current map zoom. */
export function cellMapOverlays(response: CellMapResponse | null, mapZoom: number): CellMapOverlays {
  const points: CellMapOverlays['points'] = { type: 'FeatureCollection', features: [] };
  const sectors: CellMapOverlays['sectors'] = { type: 'FeatureCollection', features: [] };
  const details = new Map<string, CellMapProperties>();
  if (!response) return { points, sectors, details };
  const radius = beamRadiusMeters(mapZoom);
  // Cells sharing a position and an azimuth split one sector into equal slices.
  const slices = new Map<string, number>();
  const sliceKey = (feature: CellMapFeature) => `${feature.geometry.coordinates[0]},${feature.geometry.coordinates[1]},${String(feature.properties['azimuth'])}`;
  if (response.aggregation === 'cell') {
    for (const feature of response.features) {
      if (finite(feature.properties['azimuth'])) slices.set(sliceKey(feature), (slices.get(sliceKey(feature)) ?? 0) + 1);
    }
  }
  const drawn = new Map<string, number>();
  response.features.forEach((feature, index) => {
    const [lng, lat] = feature.geometry.coordinates;
    if (!finite(lng) || !finite(lat)) return;
    const kind = response.aggregation;
    const key = `${kind}-${index}`;
    details.set(key, { ...feature.properties, kind });
    const cells = count(feature.properties['n_cells']);
    const color = kind === 'cell' ? technologyColor(feature.properties['technology']) : groupColor(feature.properties);
    const size = kind === 'cluster' ? 6 + Math.min(14, Math.log2(Math.max(1, cells)) * 1.4) : kind === 'site' ? 6 : 4;
    points.features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { key, kind, color, size } });
    const azimuth = feature.properties['azimuth'];
    if (kind !== 'cell' || !finite(azimuth)) return;
    const group = sliceKey(feature);
    const sliceIndex = drawn.get(group) ?? 0;
    drawn.set(group, sliceIndex + 1);
    const ring = sectorCoords([lng, lat], azimuth, radius, sliceIndex, slices.get(group) ?? 1);
    if (ring.length) sectors.features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: { key, kind, color } });
  });
  return { points, sectors, details };
}

const UNITS: Record<CellMapAggregation, string> = { cluster: 'grappes', site: 'sites', cell: 'cellules' };

/** One line under the map: what is shown, and what to do when it is partial or empty. */
// ---- 2.10.103 (demande Sadok, ANR2 OIRAN-POLARIS #14 7544008020) — un marqueur par site
// distinct à tous les zooms : GET /cell-reference/sites (Analyzer 2.59.25), jamais de
// grappe ; les cellules et leurs secteurs restent servis par /cells au zoom cellule.
export type SiteRow = [number, number, number, number];
export type SitesResponse = {
  sites: SiteRow[]; n_total: number; n_returned: number; truncated: boolean;
  reason: string | null; snapshot_id: string | null; bbox?: [number, number, number, number];
};
export const SITE_POINT_SIZE = 3.5;
/** Cells and sectors are requested from the cell zoom only; sites at every zoom. */
export const shouldLoadCells = (mapZoom: number) => mapZoom >= CELL_LEVEL_ZOOM;
/**
 * An Analyzer before 2.59.25 has no /sites (404): the map then keeps the 2.10.102
 * behaviour (/cells at every zoom, clusters below the site zoom) instead of going blank.
 */
export const sitesUnavailable = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { status?: unknown }).status === 404;

/** One point per site row, never merged; details carry the site's LTE / NR counts. */
export function sitesOverlay(response: SitesResponse | null): Pick<CellMapOverlays, 'points' | 'details'> {
  const points: CellMapOverlays['points'] = { type: 'FeatureCollection', features: [] };
  const details = new Map<string, CellMapProperties>();
  const seen = new Set<string>();
  (response?.sites ?? []).forEach(([lng, lat, nLte, nNr], index) => {
    if (!finite(lng) || !finite(lat)) return;
    const cell = `${Math.round(lng * 100)},${Math.round(lat * 100)}`; // MUTATION : sites proches fusionnés
    if (seen.has(cell)) return;
    seen.add(cell);
    const key = `site-${index}`;
    details.set(key, { kind: 'site', n_cells: count(nLte) + count(nNr), n_lte: count(nLte), n_5g: count(nNr) });
    points.features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { key, kind: 'site', color: SITE_COLOR, size: SITE_POINT_SIZE } });
  });
  return { points, details };
}

export function sitesStatus(response: SitesResponse | null): string {
  if (!response) return '';
  if (response.reason === 'no_active_snapshot') return 'Aucun référentiel actif : importez un CSV puis activez un snapshot.';
  if (response.reason === 'empty_bbox' || response.n_total === 0) return 'Aucun site dans cette zone.';
  if (response.truncated) return `Affichage partiel : ${response.n_returned.toLocaleString('fr-FR')} sites sur ${response.n_total.toLocaleString('fr-FR')}. Zoomez pour tout voir.`;
  return `${response.n_total.toLocaleString('fr-FR')} sites dans la zone`;
}

export function cellMapStatus(response: CellMapResponse | null): string {
  if (!response) return '';
  if (response.reason === 'no_active_snapshot') return 'Aucun référentiel actif : importez un CSV puis activez un snapshot.';
  if (response.reason === 'empty_bbox') return 'Aucune cellule dans cette zone.';
  const total = response.n_total_in_bbox.toLocaleString('fr-FR');
  const unit = UNITS[response.aggregation];
  const truncated = /^truncated_at_limit_\d+_of_(\d+)_in_bbox$/.exec(response.reason ?? '');
  if (truncated) return `Affichage partiel : ${response.n_returned.toLocaleString('fr-FR')} ${unit} sur ${Number(truncated[1]).toLocaleString('fr-FR')}. Zoomez pour tout voir.`;
  return `${total} cellules dans la zone · ${response.n_returned.toLocaleString('fr-FR')} ${unit} à l’écran`;
}

const filled = (value: unknown) => value !== null && value !== undefined && value !== '';
const CELL_ROWS: Array<[string, string]> = [
  ['cell_id', 'Cell ID'], ['azimuth', 'Azimut (°)'], ['height', 'Hauteur (m)'], ['vendor', 'Constructeur'],
  ['plaque', 'Plaque'], ['dor', 'DOR'], ['city', 'Ville'], ['site_type', 'Type'], ['arcep_category', 'Catégorie ARCEP'],
];

/** Label and value pairs of the sheet opened by a click; empty fields are left out. */
export function cellMapSheet(properties: CellMapProperties): Array<[string, string]> {
  const rows: Array<[string, string]> = [];
  const add = (label: string, value: unknown) => { if (filled(value)) rows.push([label, String(value)]); };
  if (properties['kind'] === 'cell') {
    add('Technologie', properties['technology']);
    if (filled(properties['mcc']) && filled(properties['mnc'])) add('PLMN', `${String(properties['mcc'])}-${String(properties['mnc'])}`);
    add('gNB / eNB', properties['gnb_id'] ?? properties['enb_id']);
    add('NCI / ECI', properties['nci'] ?? properties['eci']);
    for (const [field, label] of CELL_ROWS) add(label, properties[field]);
    return rows;
  }
  if (properties['kind'] === 'cluster') add('Sites', properties['n_sites']);
  add('Cellules', properties['n_cells']);
  add('NR', properties['n_5g']);
  add('LTE', properties['n_lte']);
  return rows;
}
