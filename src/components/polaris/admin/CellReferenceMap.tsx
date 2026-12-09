import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import '../analyzer/GeoPanel.css';
import { request } from '@/lib/polaris-api';
import { geoBasemap } from '../analyzer/geo-basemaps';
import {
  FETCH_DEBOUNCE_MS, FRANCE_BOUNDS, MAP_MIN_ZOOM, MAX_FEATURES, MOVING_RETRY_MS, SITE_COLOR, TECHNOLOGIES, TECHNOLOGY_COLORS, franceOpening, technologyLabel,
  bboxParam, cellMapOverlays, cellMapSheet, cellMapStatus, requestZoom, shouldLoadCells, sitesOverlay, sitesStatus, sitesUnavailable, technologyParam,
  type CellMapProperties, type CellMapResponse, type CellTechnology, type SitesResponse,
} from './cell-map-model';

maplibregl.setWorkerUrl(workerUrl);
const POINTS = 'polaris-cell-points';
const SECTORS = 'polaris-cell-sectors';
const SECTOR_FILL = 'polaris-cell-sector-fill';
const SECTOR_LINE = 'polaris-cell-sector-line';
const POINT_LAYER = 'polaris-cell-point';
const SITES = 'polaris-cell-sites';
const SITE_LAYER = 'polaris-cell-site';

/** 2.10.103 (demande Sadok, ANR2 OIRAN-POLARIS #14 7544008020) — « Recentrer sur la France ». */
export class FranceControl implements maplibregl.IControl {
  private box: HTMLDivElement | null = null;
  onAdd(map: maplibregl.Map): HTMLElement {
    const box = document.createElement('div');
    box.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    const button = document.createElement('button');
    button.type = 'button';
    button.title = 'Recentrer sur la France';
    button.setAttribute('aria-label', 'Recentrer sur la France');
    button.textContent = 'FR';
    button.style.fontSize = '11px';
    button.style.fontWeight = '600';
    button.addEventListener('click', () => {
      const canvas = map.getContainer();
      map.fitBounds(FRANCE_BOUNDS, { ...franceOpening(canvas.clientWidth, canvas.clientHeight).fitBoundsOptions, duration: 300 });
    });
    box.append(button);
    this.box = box;
    return box;
  }
  onRemove(): void { this.box?.remove(); this.box = null; }
}

function sheet(properties: CellMapProperties): HTMLElement {
  const list = document.createElement('dl');
  for (const [label, value] of cellMapSheet(properties)) {
    const row = document.createElement('div'), term = document.createElement('dt'), text = document.createElement('dd');
    term.textContent = label;
    text.textContent = value;
    row.append(term, text);
    list.append(row);
  }
  return list;
}

/** Sites and sectors of the active cell reference, loaded for the visible extent only. */
export default function CellReferenceMap() {
  const box = useRef<HTMLDivElement>(null);
  const [technologies, setTechnologies] = useState<CellTechnology[]>([...TECHNOLOGIES]);
  const selected = useRef(technologies);
  selected.current = technologies;
  const reload = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<{ loading: boolean; error: string | null; sites: SitesResponse | null; cells: CellMapResponse | null }>({ loading: false, error: null, sites: null, cells: null });

  useEffect(() => {
    if (!box.current) return;
    const basemap = geoBasemap('street');
    const map = new maplibregl.Map({
      container: box.current, style: basemap.style, ...franceOpening(box.current.clientWidth, box.current.clientHeight), minZoom: MAP_MIN_ZOOM,
      attributionControl: { compact: false },
      // OSM requires a referrer. Send only the origin, scoped to its tile endpoint.
      transformRequest: url => url.startsWith('https://tile.openstreetmap.org/') ? { url, referrerPolicy: 'strict-origin' } : { url },
    });
    // 2.10.103 — Zoom + / −, Plein écran, Recentrer sur la France.
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.FullscreenControl(), 'top-right');
    map.addControl(new FranceControl(), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;
    let popup: maplibregl.Popup | null = null;
    let details = new Map<string, CellMapProperties>();
    let latest: CellMapResponse | null = null;
    let latestSites: SitesResponse | null = null;

    const draw = () => {
      const overlays = cellMapOverlays(latest, map.getZoom());
      const sites = sitesOverlay(latestSites);
      details = new Map([...sites.details, ...overlays.details]);
      (map.getSource(SITES) as maplibregl.GeoJSONSource | undefined)?.setData(sites.points);
      (map.getSource(POINTS) as maplibregl.GeoJSONSource | undefined)?.setData(overlays.points);
      (map.getSource(SECTORS) as maplibregl.GeoJSONSource | undefined)?.setData(overlays.sectors);
    };
    const load = () => {
      if (disposed || !map.getSource(POINTS)) return;
      controller?.abort();
      if (!selected.current.length) {
        latest = null;
        latestSites = null;
        draw();
        setStatus({ loading: false, error: null, sites: null, cells: null });
        return;
      }
      const bounds = map.getBounds();
      const bbox = bboxParam(bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth());
      if (!bbox) return;
      const current = new AbortController();
      controller = current;
      const technology = technologyParam(selected.current);
      setStatus(previous => ({ ...previous, loading: true, error: null }));
      // 2.10.103 — sites at every zoom (never clustered); cells and sectors from the cell zoom only.
      const filter = technology ? { technology } : {};
      const loadCells = () => request<CellMapResponse>('/cell-reference/cells', { params: { bbox, zoom: requestZoom(map.getZoom()), limit: MAX_FEATURES, ...filter }, signal: current.signal }).then(envelope => envelope.data);
      const sites = request<SitesResponse>('/cell-reference/sites', { params: { bbox, ...filter }, signal: current.signal })
        .then(envelope => envelope.data, (error: unknown) => { if (sitesUnavailable(error)) return null; throw error; });
      sites.then(async siteResponse => [siteResponse, siteResponse === null || shouldLoadCells(map.getZoom()) ? await loadCells() : null] as const).then(([siteResponse, cellResponse]) => {
        if (disposed || current.signal.aborted) return;
        latestSites = siteResponse;
        latest = cellResponse;
        draw();
        setStatus({ loading: false, error: null, sites: siteResponse, cells: siteResponse ? null : cellResponse });
      }).catch((error: unknown) => {
        if (disposed || current.signal.aborted) return;
        setStatus(previous => ({ ...previous, loading: false, error: error instanceof Error ? error.message : 'Chargement de la carte impossible.' }));
      });
    };
    // BC4 sequence: wait 250 ms after a move, wait again while the map still moves, cancel the previous request.
    const schedule = () => {
      if (timer) clearTimeout(timer);
      const whenIdle = () => {
        if (disposed) return;
        if (map.isMoving()) { timer = setTimeout(whenIdle, MOVING_RETRY_MS); return; }
        load();
      };
      timer = setTimeout(whenIdle, FETCH_DEBOUNCE_MS);
    };
    reload.current = schedule;
    const open = (event: { lngLat: maplibregl.LngLat; features?: Array<{ properties: Record<string, unknown> | null }> }) => {
      const key = event.features?.[0]?.properties?.['key'];
      const properties = typeof key === 'string' ? details.get(key) : undefined;
      if (!properties) return;
      if (properties['kind'] === 'cluster') { map.easeTo({ center: event.lngLat, zoom: map.getZoom() + 2 }); return; }
      if (properties['kind'] === 'site' && !shouldLoadCells(map.getZoom())) { map.easeTo({ center: event.lngLat, zoom: Math.max(map.getZoom() + 3, 14) }); return; }
      popup?.remove();
      popup = new maplibregl.Popup({ className: 'geo-map-popup', offset: 10, focusAfterOpen: false }).setLngLat(event.lngLat).setDOMContent(sheet(properties)).addTo(map);
    };
    const pointer = () => { map.getCanvas().style.cursor = 'pointer'; };
    const arrow = () => { map.getCanvas().style.cursor = ''; };
    map.on('load', () => {
      if (disposed) return;
      map.addSource(SECTORS, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource(SITES, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource(POINTS, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: SECTOR_FILL, type: 'fill', source: SECTORS, paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.45 } });
      map.addLayer({ id: SECTOR_LINE, type: 'line', source: SECTORS, paint: { 'line-color': ['get', 'color'], 'line-width': 1 } });
      map.addLayer({ id: SITE_LAYER, type: 'circle', source: SITES, paint: { 'circle-color': ['get', 'color'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 2.5, 10, 4, 14, 6], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1 } });
      map.addLayer({ id: POINT_LAYER, type: 'circle', source: POINTS, paint: { 'circle-color': ['get', 'color'], 'circle-radius': ['get', 'size'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.5, 'circle-opacity': 0.9 } });
      for (const layer of [POINT_LAYER, SITE_LAYER, SECTOR_FILL]) {
        map.on('click', layer, open);
        map.on('mouseenter', layer, pointer);
        map.on('mouseleave', layer, arrow);
      }
      map.on('moveend', schedule);
      schedule();
    });
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      controller?.abort();
      popup?.remove();
      reload.current = null;
      map.remove();
    };
  }, []);
  useEffect(() => { reload.current?.(); }, [technologies]);

  const toggle = (technology: CellTechnology) => setTechnologies(current => current.includes(technology) ? current.filter(value => value !== technology) : [...current, technology]);
  const message = status.error ?? (technologies.length ? (status.sites ? sitesStatus(status.sites) : cellMapStatus(status.cells)) : 'Aucune technologie sélectionnée.');
  return <div className="grid gap-2">
    <div className="flex flex-wrap items-center gap-4 text-[13px]">
      {TECHNOLOGIES.map(technology => <label key={technology} className="inline-flex items-center gap-1.5">
        <input type="checkbox" checked={technologies.includes(technology)} onChange={() => toggle(technology)}/>
        <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: TECHNOLOGY_COLORS[technology] }}/>
        {technologyLabel(technology)}
      </label>)}
      <span className="inline-flex items-center gap-1.5 text-muted-foreground"><span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border-2 border-white" style={{ background: SITE_COLOR }}/>Sites</span>
      <span role="status" className={status.error ? 'text-danger' : 'text-muted-foreground'}>{status.loading ? 'Chargement…' : message}</span>
    </div>
    <div className="relative h-[560px] overflow-hidden rounded-md border border-border">
      <div ref={box} style={{ position: 'absolute', inset: 0 }} aria-label="Carte du référentiel cellules"/>
    </div>
  </div>;
}
