import { describe, expect, it } from 'vitest';
import {
  CELL_LEVEL_ZOOM, FRANCE_BOUNDS, MIXED_COLOR, SITE_COLOR, SITE_LEVEL_ZOOM, TECHNOLOGY_COLORS, franceOpening, shouldLoadCells, sitesOverlay, sitesStatus, sitesUnavailable, technologyLabel,
  bboxParam, beamRadiusMeters, cellMapOverlays, cellMapSheet, cellMapStatus, requestZoom, sectorCoords, technologyParam,
  type CellMapResponse,
} from './cell-map-model';

const response = (patch: Partial<CellMapResponse>): CellMapResponse => ({
  type: 'FeatureCollection', features: [], aggregation: 'cluster', bbox: [-5.5, 41, 10, 51.5], snapshot_id: 'snapshot-test',
  n_total_in_bbox: 0, n_returned: 0, reason: null, ...patch,
});
const point = (lng: number, lat: number, properties: Record<string, unknown>) =>
  ({ type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [lng, lat] }, properties });

describe('cell-reference map model', () => {
  it('asks the Analyzer for clusters, then sites, then cells as the map zooms in', () => {
    expect(requestZoom(5.7)).toBe(5);
    expect(requestZoom(SITE_LEVEL_ZOOM - 0.01)).toBe(10);
    expect(requestZoom(SITE_LEVEL_ZOOM)).toBe(12);
    expect(requestZoom(CELL_LEVEL_ZOOM - 0.01)).toBe(12);
    expect(requestZoom(CELL_LEVEL_ZOOM)).toBe(15);
    expect(requestZoom(19)).toBe(15);
    expect(requestZoom(-3)).toBe(0);
  });

  it('builds the bbox of the visible extent and refuses a degenerate one', () => {
    expect(bboxParam(-5.5, 41, 10, 51.5)).toBe('-5.500000,41.000000,10.000000,51.500000');
    expect(bboxParam(-200, -95, 200, 95)).toBe('-180.000000,-90.000000,180.000000,90.000000');
    expect(bboxParam(2, 48, 2, 49)).toBeNull();
    expect(bboxParam(2, 49, 3, 48)).toBeNull();
    expect(bboxParam(Number.NaN, 48, 3, 49)).toBeNull();
  });

  it('sends a technology filter only when it narrows the result', () => {
    expect(technologyParam(['5G', 'LTE'])).toBeUndefined();
    expect(technologyParam([])).toBeUndefined();
    expect(technologyParam(['LTE'])).toBe('LTE');
    expect(technologyParam(['5G'])).toBe('5G');
  });

  it('draws a sector along its telecom azimuth: 0° north, 90° east', () => {
    const north = sectorCoords([2, 48], 0, 100);
    expect(north).toHaveLength(23);
    expect(north[0]).toEqual([2, 48]);
    expect(north.at(-1)).toEqual([2, 48]);
    const tip = north[11]!;
    expect(tip[0]).toBeCloseTo(2, 9);
    expect(tip[1]).toBeGreaterThan(48);
    expect((tip[1] - 48) * 111320).toBeCloseTo(100, 3);
    const east = sectorCoords([2, 48], 90, 100)[11]!;
    expect(east[0]).toBeGreaterThan(2);
    expect(east[1]).toBeCloseTo(48, 9);
    expect(sectorCoords([2, 48], Number.NaN, 100)).toEqual([]);
    expect(sectorCoords([2, 48], 0, 0)).toEqual([]);
    expect(sectorCoords([2, 48], 0, 100, 2, 2)).toEqual([]);
  });

  it('splits a sector between cells sharing a position and an azimuth, without gap or overlap', () => {
    const first = sectorCoords([2, 48], 120, 100, 0, 2), second = sectorCoords([2, 48], 120, 100, 1, 2);
    expect(first.at(-2)![0]).toBeCloseTo(second[1]![0], 12);
    expect(first.at(-2)![1]).toBeCloseTo(second[1]![1], 12);
    const whole = sectorCoords([2, 48], 120, 100);
    expect(first[1]![0]).toBeCloseTo(whole[1]![0], 12);
    expect(second.at(-2)![0]).toBeCloseTo(whole.at(-2)![0], 12);
  });

  it('keeps the sector radius positive and shrinking in metres as the map zooms in past 13', () => {
    expect(beamRadiusMeters(14)).toBeGreaterThan(beamRadiusMeters(16));
    for (const zoom of [4, 9, 11, 13, 15, 19]) expect(beamRadiusMeters(zoom)).toBeGreaterThan(0);
  });

  it('draws one point per cell and a sector only for a cell that has an azimuth', () => {
    const overlays = cellMapOverlays(response({ aggregation: 'cell', n_total_in_bbox: 3, n_returned: 3, features: [
      point(2, 48, { kind: 'cell', id: '208-01-nci-1', technology: '5G', azimuth: 120 }),
      point(2, 48, { kind: 'cell', id: '208-01-eci-2', technology: 'LTE', azimuth: 120 }),
      point(2.1, 48.1, { kind: 'cell', id: '208-01-eci-3', technology: 'LTE', azimuth: null }),
    ] }), 15);
    expect(overlays.points.features).toHaveLength(3);
    expect(overlays.sectors.features).toHaveLength(2);
    expect(overlays.sectors.features.map(feature => feature.properties['color'])).toEqual([TECHNOLOGY_COLORS['5G'], TECHNOLOGY_COLORS.LTE]);
    expect(overlays.sectors.features[0]!.geometry.coordinates[0]).not.toEqual(overlays.sectors.features[1]!.geometry.coordinates[0]);
    expect(overlays.details.get('cell-2')).toMatchObject({ id: '208-01-eci-3', kind: 'cell' });
  });

  it('colours a cluster or a site apart from cells (2.10.102) and draws no sector for them', () => {
    const overlays = cellMapOverlays(response({ aggregation: 'cluster', n_total_in_bbox: 30, n_returned: 3, features: [
      point(2, 48, { kind: 'cluster', n_cells: 10, n_sites: 3, n_5g: 10, n_lte: 0 }),
      point(3, 48, { kind: 'cluster', n_cells: 10, n_sites: 3, n_5g: 0, n_lte: 10 }),
      point(4, 48, { kind: 'cluster', n_cells: 10, n_sites: 3, n_5g: 4, n_lte: 6 }),
    ] }), 6);
    expect(overlays.points.features.map(feature => feature.properties['color'])).toEqual([SITE_COLOR, SITE_COLOR, SITE_COLOR]);
    expect(overlays.sectors.features).toHaveLength(0);
    expect(cellMapOverlays(null, 6).points.features).toHaveLength(0);
  });

  it('says what is shown, and what to do when the view is partial, empty or without a snapshot', () => {
    expect(cellMapStatus(null)).toBe('');
    expect(cellMapStatus(response({ reason: 'no_active_snapshot', snapshot_id: null }))).toMatch(/Aucun référentiel actif/);
    expect(cellMapStatus(response({ reason: 'empty_bbox' }))).toBe('Aucune cellule dans cette zone.');
    expect(cellMapStatus(response({ aggregation: 'site', n_total_in_bbox: 9000, n_returned: 2000, reason: 'truncated_at_limit_2000_of_3100_in_bbox' }))).toMatch(/^Affichage partiel : .*sites sur .*Zoomez pour tout voir\.$/);
    expect(cellMapStatus(response({ aggregation: 'cell', n_total_in_bbox: 12, n_returned: 12 }))).toMatch(/^12 cellules dans la zone · 12 cellules à l’écran$/);
  });

  it('lists in the sheet only the fields the reference fills', () => {
    expect(cellMapSheet({ kind: 'cell', technology: '5G', mcc: '208', mnc: '01', gnb_id: 100, nci: 1638407, cell_id: 7, azimuth: 0, height: null, vendor: 'VendorA', plaque: '', city: 'VilleA' })).toEqual([
      ['Technologie', '5G'], ['PLMN', '208-01'], ['gNB / eNB', '100'], ['NCI / ECI', '1638407'], ['Cell ID', '7'], ['Azimut (°)', '0'], ['Constructeur', 'VendorA'], ['Ville', 'VilleA'],
    ]);
    expect(cellMapSheet({ kind: 'cluster', n_cells: 10, n_sites: 3, n_5g: 4, n_lte: 6 })).toEqual([['Sites', '3'], ['Cellules', '10'], ['NR', '4'], ['LTE', '6']]);
    expect(cellMapSheet({ kind: 'site', n_cells: 6, n_5g: 0, n_lte: 6 })).toEqual([['Cellules', '6'], ['NR', '0'], ['LTE', '6']]);
  });

  // 2.10.102 (demande Sadok, ANR2 OIRAN-POLARIS #14 7543780880)
  it('opens on metropolitan France, Corsica included and overseas excluded, fitted to the screen size', () => {
    const [[west, south], [east, north]] = FRANCE_BOUNDS;
    const inside = ([lng, lat]: [number, number]) => lng >= west && lng <= east && lat >= south && lat <= north;
    for (const town of [[-4.49, 48.39], [7.26, 43.7], [7.75, 48.58], [2.9, 42.7], [2.38, 51.03], [9.16, 41.39], [9.45, 42.7]] as [number, number][]) expect(inside(town)).toBe(true);
    for (const away of [[-61.5, 16.2], [55.5, -21.1], [-52.3, 4.9], [12.5, 41.9]] as [number, number][]) expect(inside(away)).toBe(false);
    expect(franceOpening(1200, 560)).toEqual({ bounds: FRANCE_BOUNDS, fitBoundsOptions: { padding: 24 } });
    expect(franceOpening(320, 160).fitBoundsOptions.padding).toBe(16);
    expect(franceOpening(320, 160)).not.toHaveProperty('center');
    expect(franceOpening(320, 160)).not.toHaveProperty('zoom');
  });
  it('draws LTE in amber and NR in blue, cells and sectors alike, sites in their own colour', () => {
    expect(TECHNOLOGY_COLORS.LTE).toBe('#F59E0B');
    expect(TECHNOLOGY_COLORS['5G']).toBe('#2563EB');
    expect(technologyLabel('5G')).toBe('NR');
    expect(technologyLabel('LTE')).toBe('LTE');
    expect(new Set([SITE_COLOR, MIXED_COLOR, TECHNOLOGY_COLORS.LTE, TECHNOLOGY_COLORS['5G']]).size).toBe(4);
  });

  // 2.10.103 (demande Sadok, ANR2 OIRAN-POLARIS #14 7544008020)
  it('draws one marker per site served by /sites, never merged, with its LTE / NR counts', () => {
    const overlays = sitesOverlay({ sites: [[2.1, 48.1, 2, 1], [2.1001, 48.1001, 1, 0], [9.16, 41.39, 0, 3]], n_total: 3, n_returned: 3, truncated: false, reason: null, snapshot_id: 's' });
    expect(overlays.points.features).toHaveLength(3);
    expect(overlays.points.features.map(feature => feature.properties['color'])).toEqual([SITE_COLOR, SITE_COLOR, SITE_COLOR]);
    expect(overlays.details.get('site-0')).toEqual({ kind: 'site', n_cells: 3, n_lte: 2, n_5g: 1 });
    expect(sitesOverlay(null).points.features).toHaveLength(0);
  });
  it('says how many sites are shown and when the list is partial', () => {
    const base = { n_returned: 3, truncated: false, reason: null, snapshot_id: 's', sites: [] as Array<[number, number, number, number]> };
    expect(sitesStatus({ ...base, n_total: 3 })).toBe('3 sites dans la zone');
    expect(sitesStatus({ ...base, n_total: 0, reason: 'empty_bbox' })).toBe('Aucun site dans cette zone.');
    expect(sitesStatus({ ...base, n_total: 300000, n_returned: 250000, truncated: true })).toMatch(/^Affichage partiel : 250\s000 sites sur 300\s000\./);
    expect(sitesStatus({ ...base, n_total: 0, reason: 'no_active_snapshot' })).toMatch(/Aucun référentiel actif/);
  });
  it('asks for cells and sectors from the cell zoom only, sites at every zoom', () => {
    expect(shouldLoadCells(CELL_LEVEL_ZOOM - 0.01)).toBe(false);
    expect(shouldLoadCells(CELL_LEVEL_ZOOM)).toBe(true);
    expect(shouldLoadCells(5)).toBe(false);
  });
  it('falls back to /cells only when the Analyzer has no /sites (404)', () => {
    expect(sitesUnavailable({ status: 404, code: 'NOT_FOUND' })).toBe(true);
    expect(sitesUnavailable({ status: 500 })).toBe(false);
    expect(sitesUnavailable(new Error('network'))).toBe(false);
  });
});
