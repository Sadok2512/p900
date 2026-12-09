import { useEffect, useRef, type MutableRefObject } from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoPoint } from './geo';
import type { Feature, FeatureCollection, LineString, Polygon } from 'geojson';
import { request } from '@/lib/polaris-api';
import {
  FETCH_DEBOUNCE_MS, FRANCE_BOUNDS, MAX_FEATURES, MOVING_RETRY_MS, TECHNOLOGY_COLORS, bboxParam, cellMapOverlays, cellMapStatus, franceOpening, sitesOverlay, sitesStatus, sitesUnavailable, technologyParam,
  type CellMapResponse, type CellTechnology, type SitesResponse,
} from '../admin/cell-map-model';

maplibregl.setWorkerUrl(workerUrl);
// 2.10.102 — mêmes couleurs que le référentiel : LTE en ambre, NR en bleu.
const RAT_COLORS = { NR: TECHNOLOGY_COLORS['5G'], LTE: TECHNOLOGY_COLORS.LTE };
const SOURCE = 'polaris-geo-overlays';
const location = (p: GeoPoint): [number, number] => [p.lon, p.lat];
type Options = {
  points: GeoPoint[]; allPoints: GeoPoint[]; trajectory: GeoPoint[]; showAccuracy: boolean; showSectors: boolean;
  basemap: {id:string;style:string|maplibregl.StyleSpecification}; detailZoom:number; showLabels:boolean; sessionKey: string; selectedEvent: number; activeCell: string | null;
  onPick: (point: GeoPoint) => void; onFailure: (failed: boolean) => void;
  apiRef: MutableRefObject<{ zoom: (direction: number) => void; fit: (points: GeoPoint[]) => void; france: () => void } | null>;
  /** 2.10.99 — the cell reference layers (GET /cell-reference/cells), loaded by viewport. */
  reference?: { sites: boolean; sectors: boolean; technologies: CellTechnology[] };
  onReferenceStatus?: (status: { text: string; empty: boolean }) => void;
};

const REF_POINTS = 'polaris-reference-points';
const REF_SECTORS = 'polaris-reference-sectors';
const REF_SITES = 'polaris-reference-sites';
/**
 * 2.10.99 — zoom sent to the Analyzer, driven by the panel's « Zoom de détail radio »:
 * cells (15, with oriented sectors) from the detail zoom, sites (12) up to 3 levels
 * below it, clusters below that.
 */
export function referenceRequestZoom(mapZoom: number, detailZoom: number): number {
  if (mapZoom >= detailZoom) return 15;
  if (mapZoom >= detailZoom - 3) return 12;
  return Math.max(0, Math.min(11, Math.floor(mapZoom)));
}
type Overlay = Feature<LineString | Polygon>;

function arc(point: GeoPoint, radius: number, start: number, sweep: number) {
  const rad = Math.PI / 180;
  const distance = radius / 6371008.8;
  const lat = point.lat * rad;
  return Array.from({ length: 49 }, (_, i) => {
    const bearing = (start + (sweep === 360 ? i % 48 : i) * sweep / 48) * rad;
    const dest = Math.asin(Math.sin(lat) * Math.cos(distance) + Math.cos(lat) * Math.sin(distance) * Math.cos(bearing));
    return [point.lon + Math.atan2(Math.sin(bearing) * Math.sin(distance) * Math.cos(lat), Math.cos(distance) - Math.sin(lat) * Math.sin(dest)) / rad, dest / rad];
  });
}
function overlays(options: Options, zoom: number): FeatureCollection {
  const { points, trajectory, showAccuracy, selectedEvent } = options;
  const visible = new Set(points);
  const features: Overlay[] = [];
  for (let i = 1; i < trajectory.length; i++) {
    const from = trajectory[i - 1], to = trajectory[i];
    if (from && to && from.trackId && from.trackId === to.trackId && from.kind === to.kind && visible.has(from) && visible.has(to)
      && Date.parse(from.timestamp ?? '') < Date.parse(to.timestamp ?? '') && Math.abs(from.lon - to.lon) < 180) {
      features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [location(from), location(to)] } });
    }
  }
  if (showAccuracy) for (const point of points) {
    if (point.kind !== 'ue-estimated' || !point.accuracy_m || point.eventIndex !== selectedEvent) continue;
    features.push({ type: 'Feature', properties: { color: '#0E7490' }, geometry: { type: 'Polygon', coordinates: [arc(point, point.accuracy_m, 0, 360)] } });
  }
  if (options.showSectors && zoom >= options.detailZoom) for (const point of points) {
    if (!point.sector) continue;
    const { radius, azimuth, aperture } = point.sector;
    const wedge = [location(point), ...arc(point, radius, azimuth - aperture / 2, aperture), location(point)];
    const color = point.rat ? RAT_COLORS[point.rat] : '#64748B';
    features.push({ type: 'Feature', properties: { color }, geometry: { type: 'Polygon', coordinates: [wedge] } });
  }
  return { type: 'FeatureCollection', features };
}

function popupContent(p: GeoPoint) {
  const content = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = p.kind === 'ue-actual' ? 'UE réelle' : p.kind === 'ue-estimated' ? 'UE estimée' : p.label;
  content.append(title);
  const fields = document.createElement('dl');
  const details = {
    ...p.details, RAT: p.rat, 'Cell ID': p.cellId, Rôle: p.serving ? 'Servante' : p.neighbor ? 'Voisine' : null,
    Coordonnées: `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`, Source: p.source, Horodatage: p.timestamp,
    Incertitude: p.accuracy_m ? `± ${p.accuracy_m} m` : null,
  };
  for (const [label, value] of Object.entries(details)) {
    if (value == null) continue;
    const row = document.createElement('div'), key = document.createElement('dt'), val = document.createElement('dd');
    key.textContent = label;
    val.textContent = value;
    row.append(key, val);
    fields.append(row);
  }
  content.append(fields);
  return content;
}

export default function GeoMap(options: Options) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const current = useRef(options);
  current.current = options;
  const refresh = useRef<(() => void) | null>(null);
  const initialBasemap = useRef(options.basemap);
  const fitted = useRef<string | null>(null);
  const { apiRef, basemap, detailZoom, showLabels, points, allPoints, trajectory, activeCell, selectedEvent, showAccuracy, showSectors, sessionKey, reference } = options;
  const referenceKey = reference ? `${reference.sites}|${reference.sectors}|${reference.technologies.join(',')}` : 'off';
  useEffect(() => {
    if (!box.current) return;
    const element = box.current;
    const m = new maplibregl.Map({
      // 2.10.102 (demande Sadok, ANR2 OIRAN-POLARIS #14 7543780880) — ouverture sur la
      // France métropolitaine ; la localisation explicite d'une session, quand elle
      // existe, est cadrée une fois par session (effet `fitted`), jamais ensuite.
      container: element, style: initialBasemap.current.style, ...franceOpening(element.clientWidth, element.clientHeight),
      attributionControl: { compact: false },
      ...(initialBasemap.current.id==='local-reference'?{renderWorldCopies:false}: {}),
      // OSM requires a referrer. Send only the origin, scoped to its tile endpoint.
      transformRequest: url => url.startsWith('https://tile.openstreetmap.org/')
        ? {url,referrerPolicy:'strict-origin'} : {url},
    });
    map.current = m;
    m.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    fitted.current = null;
    const markers = new Map<string, maplibregl.Marker>();
    let popup: maplibregl.Popup | null = null;
    let popupSession = current.current.sessionKey;
    const fit = (entries: GeoPoint[]) => {
      if (!entries.length) return;
      const bounds = new maplibregl.LngLatBounds();
      entries.forEach(p => bounds.extend(location(p)));
      m.fitBounds(bounds, { padding: Math.min(42, element.clientWidth / 5, element.clientHeight / 5), maxZoom: 15, duration: 0 });
    };
    // 2.10.103 — « Recentrer sur la France » (demande Sadok, ANR2 OIRAN-POLARIS #14 7544008020).
    const france = () => m.fitBounds(FRANCE_BOUNDS, { ...franceOpening(element.clientWidth, element.clientHeight).fitBoundsOptions, duration: 300 });
    apiRef.current = { fit, france, zoom: direction => m.zoomTo(m.getZoom() + direction) };
    const markersInView = () => {
      const data = current.current;
      if (popupSession !== data.sessionKey) { popup?.remove(); popupSession = data.sessionKey; }
      const visible = new Map<string, GeoPoint[]>();
      const bounds = m.getBounds(), zoom = m.getZoom();
      for (const p of data.points) {
        if (!bounds.contains(location(p))) continue;
        const pixel = m.project(location(p));
        const active = p.kind === 'cell' && p.cellId != null && p.cellId === data.activeCell;
        const key = zoom < data.detailZoom && p.kind === 'cell' && !active && !p.serving
          ? `group:${Math.floor(pixel.x / 44)}:${Math.floor(pixel.y / 44)}:${p.rat}`
          : `${p.kind}:${p.lat}:${p.lon}:${p.cellId ?? ''}:${p.eventIndex ?? ''}`;
        const group = visible.get(key);
        if (group) group.push(p); else visible.set(key, [p]);
      }
      const retained = new Set<string>();
      for (const [baseKey, group] of visible) {
        const p = group[0];
        if (!p) continue;
        const active = p.kind === 'cell' ? p.cellId != null && p.cellId === data.activeCell : p.eventIndex === data.selectedEvent;
        const endpoint = p === data.trajectory[0] ? 'Premier point' : p === data.trajectory.at(-1) ? 'Dernier point' : '';
        const name = data.showLabels && zoom >= data.detailZoom && p.kind==='cell' && !p.site && group.length===1
          ? p.details['Cellule'] ?? p.cellId
          : null;
        const key = [data.sessionKey, baseKey, active, endpoint, p.serving, name, ...group.map(point => JSON.stringify(point))].join('|');
        retained.add(key);
        if (markers.has(key)) continue;
        const el = document.createElement('button');
        const dot = document.createElement('span');
        el.type = 'button';
        el.className = 'geo-marker';
        dot.className = 'geo-marker-symbol';
        dot.dataset['kind'] = p.kind;
        if (p.serving || active) dot.dataset['active'] = 'true';
        if (group.length > 1) dot.textContent = String(group.length);
        if (p.rat && p.kind === 'cell') dot.style.setProperty('--geo-marker-color', RAT_COLORS[p.rat]);
        el.title = group.length > 1 ? `${group.length} observations de cellules` : [endpoint, p.label, p.cellId, p.timestamp].filter(Boolean).join(' · ');
        el.setAttribute('aria-label', el.title);
        el.append(dot);
        if(name){
          const label=document.createElement('span');
          label.className='geo-marker-name';
          label.textContent=name;
          el.append(label);
        }
        el.onclick = e => {
          e.stopPropagation();
          if (group.length > 1) { fit(group); return; }
          current.current.onPick(p);
          popup?.remove();
          popup = new maplibregl.Popup({ className: 'geo-map-popup', offset: 13, focusAfterOpen: false }).setLngLat(location(p)).setDOMContent(popupContent(p)).addTo(m);
        };
        markers.set(key, new maplibregl.Marker({ element: el }).setLngLat(location(p)).addTo(m));
      }
      for (const [key, marker] of markers) if (!retained.has(key)) { marker.remove(); markers.delete(key); }
    };
    const draw = () => {
      const data = overlays(current.current, m.getZoom());
      const source = m.getSource(SOURCE) as maplibregl.GeoJSONSource | undefined;
      if (source) { source.setData(data); return; }
      m.addSource(SOURCE, { type: 'geojson', data });
      m.addLayer({ id: SOURCE + '-fill', type: 'fill', source: SOURCE, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['coalesce', ['get', 'color'], '#0E7490'], 'fill-opacity': .12 } });
      m.addLayer({ id: SOURCE + '-line', type: 'line', source: SOURCE, paint: { 'line-color': ['coalesce', ['get', 'color'], '#0E7490'], 'line-width': 1.5, 'line-dasharray': [3, 2] } });
    };
    // 2.10.99 — cell reference layers: same sequence as the reference map (wait 250 ms
    // after a move, wait again while the map moves, cancel the previous request).
    let referenceTimer: ReturnType<typeof setTimeout> | null = null;
    let referenceController: AbortController | null = null;
    let referenceLatest: CellMapResponse | null = null;
    let referenceSites: SitesResponse | null = null;
    let disposed = false;
    const empty = { type: 'FeatureCollection' as const, features: [] };
    const drawReference = () => {
      if (!m.isStyleLoaded() && !m.getSource(REF_POINTS)) return;
      const settings = current.current.reference;
      // 2.10.103 — sites (one marker per site, every zoom) apart from cells and sectors (detail zoom).
      const overlaysRef = cellMapOverlays(settings ? referenceLatest : null, m.getZoom());
      // Before 2.59.25 (no /sites) the /cells points are clusters and sites: the Sites toggle governs them.
      const points = (referenceSites === null && referenceLatest !== null ? settings?.sites : settings?.technologies.length) ? overlaysRef.points : empty;
      const sectors = settings?.sectors ? overlaysRef.sectors : empty;
      const sites = settings?.sites ? sitesOverlay(referenceSites).points : empty;
      const pointsSource = m.getSource(REF_POINTS) as maplibregl.GeoJSONSource | undefined;
      if (pointsSource) {
        pointsSource.setData(points);
        (m.getSource(REF_SECTORS) as maplibregl.GeoJSONSource | undefined)?.setData(sectors);
        (m.getSource(REF_SITES) as maplibregl.GeoJSONSource | undefined)?.setData(sites);
        return;
      }
      m.addSource(REF_SECTORS, { type: 'geojson', data: sectors });
      m.addSource(REF_SITES, { type: 'geojson', data: sites });
      m.addSource(REF_POINTS, { type: 'geojson', data: points });
      m.addLayer({ id: REF_SECTORS + '-fill', type: 'fill', source: REF_SECTORS, paint: { 'fill-color': ['get', 'color'], 'fill-opacity': .22 } });
      m.addLayer({ id: REF_SECTORS + '-line', type: 'line', source: REF_SECTORS, paint: { 'line-color': ['get', 'color'], 'line-width': 1 } });
      m.addLayer({ id: REF_SITES, type: 'circle', source: REF_SITES, paint: {
        'circle-color': ['get', 'color'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 2.5, 10, 4, 14, 6],
        'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1,
      } });
      m.addLayer({ id: REF_POINTS, type: 'circle', source: REF_POINTS, paint: {
        'circle-color': ['get', 'color'], 'circle-radius': ['get', 'size'], 'circle-opacity': .85,
        'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1,
      } });
    };
    const loadReference = () => {
      const settings = current.current.reference;
      referenceController?.abort();
      if (!settings || !settings.technologies.length || (!settings.sites && !settings.sectors)) {
        referenceLatest = null;
        referenceSites = null;
        drawReference();
        current.current.onReferenceStatus?.({ text: '', empty: false });
        return;
      }
      const bounds = m.getBounds();
      const bbox = bboxParam(bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth());
      if (!bbox) return;
      const controller = new AbortController();
      referenceController = controller;
      const technology = technologyParam(settings.technologies);
      // 2.10.103 — /sites at every zoom (never clustered); /cells (cells and sectors) from the detail zoom only.
      const filter = technology ? { technology } : {};
      const loadCells = () => request<CellMapResponse>('/cell-reference/cells', {
        params: { bbox, zoom: referenceRequestZoom(m.getZoom(), current.current.detailZoom), limit: MAX_FEATURES, ...filter },
        signal: controller.signal,
      }).then(envelope => envelope.data);
      const sites = request<SitesResponse>('/cell-reference/sites', { params: { bbox, ...filter }, signal: controller.signal })
        .then(envelope => envelope.data, (error: unknown) => { if (sitesUnavailable(error)) return null; throw error; });
      sites.then(async siteResponse => [siteResponse, siteResponse === null || m.getZoom() >= current.current.detailZoom ? await loadCells() : null] as const).then(([siteResponse, cellResponse]) => {
        if (disposed || controller.signal.aborted) return;
        referenceSites = siteResponse;
        referenceLatest = cellResponse;
        drawReference();
        const status = siteResponse
          ? { text: sitesStatus(siteResponse), empty: siteResponse.reason === 'no_active_snapshot' }
          : { text: cellMapStatus(cellResponse), empty: cellResponse?.reason === 'no_active_snapshot' };
        current.current.onReferenceStatus?.(status);
      }).catch((error: unknown) => {
        if (disposed || controller.signal.aborted) return;
        current.current.onReferenceStatus?.({ text: error instanceof Error ? error.message : 'Référentiel cellules indisponible.', empty: false });
      });
    };
    const scheduleReference = () => {
      if (referenceTimer) clearTimeout(referenceTimer);
      const whenIdle = () => {
        if (disposed) return;
        if (m.isMoving()) { referenceTimer = setTimeout(whenIdle, MOVING_RETRY_MS); return; }
        loadReference();
      };
      referenceTimer = setTimeout(whenIdle, FETCH_DEBOUNCE_MS);
    };
    refresh.current = () => {
      if (m.getSource(SOURCE) || m.isStyleLoaded()) draw();
      markersInView();
      scheduleReference();
    };
    const ready = () => { current.current.onFailure(false); draw(); drawReference(); scheduleReference(); };
    const failure = () => current.current.onFailure(true);
    m.on('style.load', ready);
    m.on('error', failure);
    let detailed = m.getZoom() >= current.current.detailZoom;
    m.on('moveend', () => {
      markersInView();
      scheduleReference();
      const next = m.getZoom() >= current.current.detailZoom;
      if (next !== detailed && m.getSource(SOURCE)) draw();
      detailed = next;
    });
    m.on('resize', markersInView);
    const resize = new ResizeObserver(() => m.resize());
    resize.observe(element);
    return () => {
      disposed = true;
      if (referenceTimer) clearTimeout(referenceTimer);
      referenceController?.abort();
      resize.disconnect();
      popup?.remove();
      markers.forEach(marker => marker.remove());
      m.remove();
      map.current = null;
      apiRef.current = null;
      refresh.current = null;
    };
  }, [apiRef]);
  useEffect(() => {
    if (initialBasemap.current.id === basemap.id) return;
    initialBasemap.current = basemap;
    map.current?.setStyle(basemap.style,{diff:false});
  }, [basemap]);
  useEffect(() => {
    if (fitted.current !== sessionKey && allPoints.length && apiRef.current) {
      fitted.current = sessionKey;
      apiRef.current.fit(allPoints);
    }
  }, [allPoints, apiRef, sessionKey]);
  useEffect(() => { refresh.current?.(); }, [points, trajectory, activeCell, selectedEvent, showAccuracy, showSectors, showLabels, detailZoom, sessionKey, referenceKey]);
  return <div ref={box} style={{ position: "absolute", inset: 0 }} aria-label="Carte de la session"/>;
}
