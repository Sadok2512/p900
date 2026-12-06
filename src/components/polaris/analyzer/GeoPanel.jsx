import React, { Suspense, lazy, useMemo, useRef, useState, useEffect } from 'react';
import { ChevronDown, Crosshair, Focus, Layers, Maximize, Minimize, Minus, Plus, X } from 'lucide-react';
import { extractGeo, radioContext } from './geo';
import './GeoPanel.css';

const GeoMap = lazy(() => import('./GeoMap'));
const EMPTY = [];
const EMPTY_LAYERS = {};
const STORAGE = 'polaris-geolocating';
const LAYERS = {
  site: 'Sites', otherCell: 'Autres cellules', sectors: 'Secteurs', LTE: 'Cellules LTE', NR: 'Cellules NR', serving: 'Cellule servante',
  neighbor: 'Cellules voisines', 'ue-actual': 'UE réelle', 'ue-estimated': 'UE estimée', track: 'Points de trajectoire', accuracy: 'Zone d’incertitude',
};
const KINDS = { 'ue-actual': 'Position UE réelle', 'ue-estimated': 'Position UE estimée', cell: 'Site de la cellule' };
const Icon = ({ label, glyph: Glyph, ...props }) => <button type="button" className="geo-control" aria-label={label} title={label} {...props}><Glyph size={15} strokeWidth={1.6}/></button>;
class MapBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <div className="geo-notice" role="alert">Carte indisponible.</div> : this.props.children; }
}
function readPreferences() {
  try { return JSON.parse(localStorage.getItem(STORAGE)) ?? {}; } catch { return {}; }
}
const clampHeight = value => Math.max(12, Math.min(42, value));
const Field = ({ name, value }) => value == null ? null : <div><dt>{name}</dt><dd title={String(value)}>{value}</dd></div>;

export default function GeoPanel({ s, msg, setMsg, onHide, focus, onFocus, fullscreen, onFullscreen, displayMode }) {
  const [prefs, setPrefs] = useState(readPreferences);
  const theme = ['light', 'dark', 'osm'].includes(prefs.theme) ? prefs.theme : displayMode === 'dark' ? 'dark' : 'light';
  const layers = prefs.layers ?? EMPTY_LAYERS;
  const height = clampHeight(Number(prefs.height) || 18);
  const [expanded, setExpanded] = useState(false);
  const sessionKey = s?.key ?? s?.id;
  const [failure, setFailure] = useState(false);
  const [picked, setPicked] = useState(null);
  const panel = useRef(null);
  const resize = useRef(null);
  const api = useRef(null);
  const layerMenu = useRef(null);
  useEffect(() => { try { localStorage.setItem(STORAGE, JSON.stringify(prefs)); } catch {} }, [prefs]);
  useEffect(() => {
    const close = event => {
      if (layerMenu.current && !layerMenu.current.contains(event.target)) layerMenu.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  const events = s?.d?.evidence ?? EMPTY;
  const { points, trajectory } = useMemo(() => extractGeo(s, events), [s, events]);
  const event = events[msg];
  const sessionRadio = useMemo(() => radioContext(s ? { ...s, d: undefined } : null), [s]);
  const messageRadio = useMemo(() => radioContext(event), [event]);
  const cells = points.filter(p => p.kind === 'cell' && !p.site);
  const serving = cells.find(p => p.serving && p.eventIndex === msg) ?? cells.find(p => p.serving && p.eventIndex == null);
  const activeCell = messageRadio.cellId ?? serving?.cellId ?? null;
  const current = (picked?.session === sessionKey && picked.msg === msg ? picked.point : null)
    ?? points.find(p => p.eventIndex === msg) ?? serving;
  const shown = useMemo(() => points.filter(p => layers[p.kind === 'cell' ? p.site ? 'site' : p.rat ?? 'otherCell' : p.kind] !== false
    && (!p.serving || layers.serving !== false) && (!p.neighbor || layers.neighbor !== false)), [points, layers]);
  const available = {
    site: points.some(p => p.site), otherCell: cells.some(p => !p.rat), sectors: cells.some(p => p.sector), LTE: cells.some(p => p.rat === 'LTE'), NR: cells.some(p => p.rat === 'NR'),
    serving: cells.some(p => p.serving), neighbor: cells.some(p => p.neighbor),
    'ue-actual': points.some(p => p.kind === 'ue-actual'), 'ue-estimated': points.some(p => p.kind === 'ue-estimated'),
    track: trajectory.length, accuracy: points.some(p => p.kind === 'ue-estimated' && p.accuracy_m > 0),
  };
  const setHeight = value => setPrefs(prev => ({ ...prev, height: clampHeight(value) }));
  const pick = point => {
    const index = Number.isInteger(point.eventIndex) && events[point.eventIndex] ? point.eventIndex : msg;
    setPicked({ session: sessionKey, msg: index, point });
    if (index !== msg) setMsg(index);
  };
  const baseFields = [
    ['UE', s?.ue], ['RAT', s?.rat], ['Servante', serving?.cellId ?? s?.serving_cell_id],
    ['PCI', messageRadio.pci ?? sessionRadio.pci], ['ARFCN', messageRadio.arfcn ?? sessionRadio.arfcn], ['TAC', messageRadio.tac ?? sessionRadio.tac],
  ];
  const layerControl = <details className="geo-layers" ref={layerMenu} onKeyDown={e => {
    if (e.key === 'Escape' && e.currentTarget.open) { e.stopPropagation(); e.currentTarget.open = false; e.currentTarget.querySelector('summary').focus(); }
  }}><summary className="geo-control" title="Couches" aria-label="Couches"><Layers size={15} strokeWidth={1.6}/></summary><div className="geo-layer-menu">
    {Object.entries(LAYERS).filter(([key]) => available[key]).map(([key, label]) => <label key={key}><input type="checkbox" checked={layers[key] !== false} onChange={e => {
      const checked = e.target.checked;
      setPrefs(prev => ({ ...prev, layers: { ...prev.layers, [key]: checked } }));
    }}/>{label}</label>)}
    {!points.length && <span>Aucune couche disponible</span>}
  </div></details>;
  return <section ref={panel} className="geo-panel" aria-label="Espace cartographique" onKeyDown={e => { if (e.key === 'Escape' && fullscreen) onFullscreen(); }}>
    <header className="geo-toolbar">
      <span className="geo-title">Geolocating</span>
      <select className="geo-control geo-theme" aria-label="Fond cartographique" value={theme} onChange={e => { setFailure(false); setPrefs({ ...prefs, theme: e.target.value }); }}>
        <option value="light">Clair</option><option value="dark">Sombre</option><option value="osm">OpenStreetMap</option>
      </select>
      {layerControl}
      <Icon label="Centrer sur la session" glyph={Crosshair} disabled={!points.length} onClick={() => api.current?.fit(points)}/>
      <Icon label={focus ? 'Disposition standard' : 'Mode Map Focus'} glyph={Focus} aria-pressed={focus} disabled={fullscreen} onClick={onFocus}/>
      <Icon label={fullscreen ? 'Quitter le plein écran' : 'Plein écran'} glyph={fullscreen ? Minimize : Maximize} onClick={onFullscreen}/>
      <Icon label="Masquer Geolocating" glyph={X} onClick={onHide}/>
    </header>
    <div className="geo-canvas">
      <MapBoundary><Suspense fallback={<div className="geo-notice" role="status">Chargement de la carte…</div>}><GeoMap points={shown} allPoints={points} trajectory={layers.track === false ? EMPTY : trajectory} showSectors={layers.sectors !== false} showAccuracy={layers.accuracy !== false} theme={theme} sessionKey={sessionKey} activeCell={activeCell} selectedEvent={msg} onPick={pick} apiRef={api} onFailure={setFailure}/></Suspense></MapBoundary>
      {(failure || !points.length) && <div className="geo-notice" role="status">{failure ? 'Fond cartographique indisponible.' : messageRadio.cellId || sessionRadio.cellId ? 'Cellule observée sans coordonnées disponibles.' : 'Coordonnées indisponibles pour cette session.'}</div>}
      <div className="geo-map-actions">
        <Icon label="Zoom avant" glyph={Plus} onClick={() => api.current?.zoom(1)}/>
        <Icon label="Zoom arrière" glyph={Minus} onClick={() => api.current?.zoom(-1)}/>
        <Icon label="Ajuster aux cellules observées" glyph={Focus} disabled={!cells.length} onClick={() => api.current?.fit(cells)}/>
        <Icon label="Ajuster aux points de trajectoire" glyph={Crosshair} disabled={!trajectory.length} onClick={() => api.current?.fit(trajectory)}/>
        <Icon label="Options des couches sur la carte" glyph={Layers} onClick={() => {
          layerMenu.current.open = !layerMenu.current.open;
          layerMenu.current.querySelector('summary').focus();
        }}/>
        <Icon label={fullscreen ? 'Restaurer la disposition de la carte' : 'Agrandir la carte en plein écran'} glyph={fullscreen ? Minimize : Maximize} onClick={onFullscreen}/>
      </div>
    </div>
    {shown.length > 0 && <div className="geo-legend" aria-label="Légende cartographique">
      {Object.entries(LAYERS).filter(([key]) => available[key] && layers[key] !== false).map(([key, label]) => <span key={key}><i data-layer={key}/>{label}</span>)}
    </div>}
    {expanded && <div role="separator" aria-label="Hauteur du contexte session" aria-orientation="horizontal"
      aria-valuemin={12} aria-valuemax={42} aria-valuenow={Math.round(height)} tabIndex={0} className="geo-context-resize"
      onPointerDown={e => { resize.current = [e.clientY, height, panel.current.clientHeight]; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId) && resize.current) { const [start, size, total] = resize.current; setHeight(size + (start - e.clientY) / total * 100); } }}
      onLostPointerCapture={() => { resize.current = null; }}
      onDoubleClick={() => setHeight(18)}
      onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setHeight(height + (e.key === 'ArrowUp' ? 2 : -2)); } }}/>}
    <button className="geo-context-toggle" type="button" aria-expanded={expanded} aria-label="Contexte session" onClick={() => setExpanded(!expanded)}>
      <ChevronDown size={15} className={expanded ? 'rotate-180' : ''}/><span>Contexte session</span>
      {!expanded && baseFields.filter(([, value]) => value != null).map(([name, value]) => <span className="geo-summary" key={name} title={`${name} ${value}`}>{name} <b>{value}</b></span>)}
    </button>
    {expanded && <dl className="geo-context" style={{ height: `${height}%` }}>
      {baseFields.map(([name, value]) => <Field key={name} name={name} value={value}/>)}
      <Field name="eNB / gNB" value={messageRadio.node ?? sessionRadio.node}/>
      <Field name="Timing Advance" value={messageRadio.timingAdvance ?? sessionRadio.timingAdvance}/>
      <Field name="Message" value={event?.message_name}/>
      <Field name="Horodatage" value={current?.timestamp ?? event?.timestamp}/>
      <Field name="Position" value={current?.site ? 'Site radio' : KINDS[current?.kind] ?? 'Position indisponible'}/>
      <Field name="Coordonnées" value={current && `${current.lat.toFixed(5)}, ${current.lon.toFixed(5)}`}/>
      <Field name="Source" value={current?.source}/>
      <Field name="Incertitude" value={current?.accuracy_m > 0 ? `± ${current.accuracy_m} m` : null}/>
    </dl>}
  </section>;
}
