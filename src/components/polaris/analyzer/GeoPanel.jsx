import React, { Suspense, lazy, useMemo, useRef, useState, useEffect } from 'react';
import { ChevronDown, Crosshair, Focus, House, Layers, LocateFixed, Maximize, Minimize, Minus, Plus, X } from 'lucide-react';
import { GEO_BASEMAPS, LOCAL_REFERENCE_MAP, geoBasemap } from './geo-basemaps';
import { extractGeo, localCellReference, radioContext } from './geo';
import './GeoPanel.css';

const GeoMap = lazy(() => import('./GeoMap'));
const EMPTY = [];
const EMPTY_LAYERS = {};
const STORAGE = 'polaris-geolocating';
const LAYERS = {
  site: 'Sites', otherCell: 'Autres cellules', sectors: 'Secteurs', LTE: 'Cellules LTE', NR: 'Cellules NR', serving: 'Cellule servante',
  neighbor: 'Cellules voisines', labels: 'Libellés des cellules', 'ue-actual': 'UE réelle', 'ue-estimated': 'UE estimée', track: 'Points de trajectoire', accuracy: 'Zone d’incertitude',
};
const LAYER_GROUPS = [
  ['Réseau radio',['site','LTE','NR','otherCell','sectors','serving','neighbor','labels']],
  ['Géolocalisation UE',['ue-actual','ue-estimated','track','accuracy']],
];
const NO_LAYER_DATA = {
  site:'Aucun site avec coordonnées.',
  LTE:'Aucune cellule LTE avec coordonnées.',
  NR:'Aucune cellule NR avec coordonnées.',
  otherCell:'Aucune autre cellule avec coordonnées.',
  sectors:'Aucun secteur avec azimut, ouverture et rayon renseignés.',
  serving:'Aucune cellule servante géolocalisée.',
  neighbor:'Aucune cellule voisine géolocalisée.',
  labels:'Aucun nom ou identifiant de cellule géolocalisée.',
  'ue-actual':'Aucune position réelle fournie.',
  'ue-estimated':'Aucune position estimée fournie.',
  track:'Moins de deux positions horodatées ou liées à un événement.',
  accuracy:'Aucun rayon d’incertitude fourni.',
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

export default function GeoPanel({ s, msg, setMsg, onHide, focus, onFocus, fullscreen, onFullscreen }) {
  const [prefs, setPrefs] = useState(readPreferences);
  const basemap = geoBasemap(prefs.theme);
  const detailZoom = Math.min(20, Math.max(8, Number(prefs.detailZoom) || 13));
  const layers = prefs.layers ?? EMPTY_LAYERS;
  const height = clampHeight(Number(prefs.height) || 18);
  const [expanded, setExpanded] = useState(false);
  const sessionKey = s?.key ?? s?.id;
  const [failure, setFailure] = useState(false);
  const [picked, setPicked] = useState(null);
  const [local, setLocal] = useState(null);
  // 2.10.99 — status of the cell reference layers (GET /cell-reference/cells).
  const [referenceStatus, setReferenceStatus] = useState({ text: '', empty: false });
  const locationRequest = useRef(0);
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
  const cellId = messageRadio.cellId ?? sessionRadio.cellId ?? s?.serving_cell_id ?? null;
  const needsReference = Boolean(cellId && !cells.some(point => point.cellId === cellId || point.cellId == null && point.serving && point.eventIndex === msg));
  const localKey = needsReference ? JSON.stringify([sessionKey, cellId]) : null;
  const localState = localKey && local?.key === localKey ? local : null;
  const localPoints = useMemo(() => localState?.point ? [localState.point] : EMPTY, [localState]);
  useEffect(() => {
    setLocal(null);
    return () => { locationRequest.current++; };
  }, [localKey]);
  const toggleReference = () => {
    const requestId = ++locationRequest.current;
    if (localState?.point || localState?.loading) {
      setLocal(null);
      return;
    }
    const finish = result => {
      if (requestId === locationRequest.current) setLocal({ key: localKey, ...result });
    };
    if (!localKey || !globalThis.isSecureContext || !navigator.geolocation) {
      finish({ error: 'La position du poste nécessite un navigateur compatible et un accès HTTPS.' });
      return;
    }
    finish({ loading: true });
    navigator.geolocation.getCurrentPosition(({coords}) => {
      const point = localCellReference(cellId, coords);
      finish(point ? {point} : {error:'Position du poste indisponible.'});
    }, error => finish({error: error.code === 1 ? 'Autorisation de localisation refusée.' : 'Position du poste indisponible.'}),
    {enableHighAccuracy:false,maximumAge:0,timeout:10_000});
  };
  const current = (picked?.session === sessionKey && picked.msg === msg ? picked.point : null)
    ?? points.find(p => p.eventIndex === msg) ?? serving;
  const shown = useMemo(() => points.filter(p => layers[p.kind === 'cell' ? p.site ? 'site' : p.rat ?? 'otherCell' : p.kind] !== false
    && (!p.serving || layers.serving !== false) && (!p.neighbor || layers.neighbor !== false)), [points, layers]);
  const available = {
    site: points.some(p => p.site), otherCell: cells.some(p => !p.rat), sectors: cells.some(p => p.sector), LTE: cells.some(p => p.rat === 'LTE'), NR: cells.some(p => p.rat === 'NR'),
    serving: cells.some(p => p.serving), neighbor: cells.some(p => p.neighbor), labels: cells.some(p => p.cellId || p.details.Cellule),
    'ue-actual': points.some(p => p.kind === 'ue-actual'), 'ue-estimated': points.some(p => p.kind === 'ue-estimated'),
    track: trajectory.length, accuracy: points.some(p => p.kind === 'ue-estimated' && p.accuracy_m > 0),
  };
  // 2.10.99 — the radio network layers also show the active cell reference, so they are always available.
  for (const key of ['site', 'LTE', 'NR', 'sectors']) available[key] = true;
  const reference = useMemo(() => ({
    sites: layers.site !== false,
    sectors: layers.sectors !== false,
    technologies: [...(layers.LTE !== false ? ['LTE'] : []), ...(layers.NR !== false ? ['5G'] : [])],
  }), [layers.site, layers.sectors, layers.LTE, layers.NR]);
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
    {LAYER_GROUPS.map(([title,keys])=><fieldset key={title}>
      <legend>{title}</legend>
      {keys.map(key=><label key={key} title={available[key]?undefined:NO_LAYER_DATA[key]} tabIndex={available[key]?undefined:0} data-empty={!available[key]}>
        <input type="checkbox" aria-label={LAYERS[key]} checked={layers[key] !== false} disabled={!available[key]}
          aria-describedby={!available[key]?`geo-layer-reason-${key}`:undefined} onChange={e=>{
            const checked=e.target.checked;
            setPrefs(prev=>({...prev,layers:{...prev.layers,[key]:checked}}));
          }}/>
        <span>{LAYERS[key]}</span>
        {!available[key]&&<span className="sr-only" id={`geo-layer-reason-${key}`}>{NO_LAYER_DATA[key]}</span>}
      </label>)}
    </fieldset>)}
    <label className="geo-detail-zoom"><span>Zoom de détail radio</span><select className="geo-control geo-theme" value={detailZoom} onChange={e=>{
      const value=Number(e.target.value);
      setPrefs(prev=>({...prev,detailZoom:value}));
    }}>{Array.from({length:13},(_,i)=><option key={i+8} value={i+8}>{i+8}</option>)}</select></label>
  </div></details>;
  return <section ref={panel} className="geo-panel" aria-label="Espace cartographique" onKeyDown={e => { if (e.key === 'Escape' && fullscreen) onFullscreen(); }}>
    <header className="geo-toolbar">
      <span className="geo-title">Geolocating</span>
      <select className="geo-control geo-theme" aria-label="Fond cartographique" value={basemap.id} disabled={!!localState?.point} onChange={e => {
        const theme=e.target.value;
        setFailure(false);
        setPrefs(prev=>({...prev,theme}));
      }}>
        {GEO_BASEMAPS.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      {layerControl}
      {needsReference&&<Icon label={localState?.point||localState?.loading?'Retirer le repère du poste':'Placer un repère de cellule à la position du poste'}
        glyph={LocateFixed} aria-pressed={!!localState?.point} onClick={toggleReference}/>}
      <Icon label="Ajuster aux données" glyph={Crosshair} disabled={!shown.length&&!localPoints.length} onClick={() => api.current?.fit(localPoints.length?localPoints:shown)}/>
      <Icon label={fullscreen ? 'Quitter le plein écran' : 'Plein écran'} glyph={fullscreen ? Minimize : Maximize} onClick={onFullscreen}/>
      <Icon label="Masquer Geolocating" glyph={X} onClick={onHide}/>
    </header>
    <div className="geo-canvas">
      <MapBoundary key={localState?.point?'local':'network'}><Suspense fallback={<div className="geo-notice" role="status">Chargement de la carte…</div>}>{localState?.point?<GeoMap points={localPoints} allPoints={localPoints} trajectory={EMPTY} showSectors={false} showAccuracy={false}
        basemap={LOCAL_REFERENCE_MAP} detailZoom={detailZoom} showLabels={false} sessionKey={localKey} activeCell={null} selectedEvent={-1}
        onPick={()=>{}} apiRef={api} onFailure={setFailure}/>:<GeoMap reference={reference} onReferenceStatus={setReferenceStatus} points={shown} allPoints={points} trajectory={layers.track === false ? EMPTY : trajectory} showSectors={layers.sectors !== false} showAccuracy={layers.accuracy !== false} basemap={basemap} detailZoom={detailZoom} showLabels={layers.labels!==false} sessionKey={sessionKey} activeCell={activeCell} selectedEvent={msg} onPick={pick} apiRef={api} onFailure={setFailure}/>}</Suspense></MapBoundary>
      {localState?.point?<div className="geo-notice" role="status">Repère local · position du poste, coordonnées de la cellule inconnues · fond distant suspendu.</div>
        :localState?.loading?<div className="geo-notice" role="status">Autorisation de localisation du poste en attente…</div>
        :localState?.error?<div className="geo-notice" role="status">{localState.error}</div>
        :referenceStatus.empty?<div className="geo-notice" role="status">Aucun référentiel cellules actif : importez et activez un snapshot (Administration → Référentiel cellules).</div>
        :(failure || !points.length) && !referenceStatus.text && <div className="geo-notice" role="status">{failure ? 'Fond cartographique indisponible.' : messageRadio.cellId || sessionRadio.cellId ? 'Cellule observée sans coordonnées disponibles.' : 'Coordonnées indisponibles pour cette session.'}</div>}
      <div className="geo-map-actions">
        <Icon label="Zoom avant" glyph={Plus} onClick={() => api.current?.zoom(1)}/>
        <Icon label="Zoom arrière" glyph={Minus} onClick={() => api.current?.zoom(-1)}/>
        {/* 2.10.103 (demande Sadok, ANR2 OIRAN-POLARIS #14 7544008020) — Zoom et Plein écran existent déjà ; on ajoute le recentrage. */}
        <Icon label="Recentrer sur la France" glyph={House} onClick={() => api.current?.france?.()}/>
      </div>
    </div>
    {/* 2.10.102 — la légende LTE / NR / Sites suit aussi les couches du référentiel, même sans point de session. */}
    {!localState?.point&&(shown.length > 0 || reference.sites || reference.technologies.length > 0) && <div className="geo-legend" aria-label="Légende cartographique">
      {Object.entries(LAYERS).filter(([key]) => available[key] && key!=='labels' && layers[key] !== false).map(([key, label]) => <span key={key}><i data-layer={key}/>{label}</span>)}
    </div>}
    {expanded && <div role="separator" aria-label="Hauteur du contexte session" aria-orientation="horizontal"
      aria-valuemin={12} aria-valuemax={42} aria-valuenow={Math.round(height)} tabIndex={0} className="geo-context-resize"
      onPointerDown={e => { resize.current = [e.clientY, height, panel.current.clientHeight]; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId) && resize.current) { const [start, size, total] = resize.current; setHeight(size + (start - e.clientY) / total * 100); } }}
      onLostPointerCapture={() => { resize.current = null; }}
      onDoubleClick={() => setHeight(18)}
      onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setHeight(height + (e.key === 'ArrowUp' ? 2 : -2)); } }}/>}
    <div className="geo-context-bar"><button className="geo-context-toggle" type="button" aria-expanded={expanded} aria-label="Contexte session" onClick={() => setExpanded(!expanded)}>
      <ChevronDown size={15} className={expanded ? 'rotate-180' : ''}/><span>Contexte session</span>
      {!expanded && baseFields.filter(([, value]) => value != null).map(([name, value]) => <span className="geo-summary" key={name} title={`${name} ${value}`}>{name} <b>{value}</b></span>)}
    </button><Icon label={focus ? 'Disposition standard' : 'Mode Map Focus'} glyph={Focus} aria-pressed={focus} disabled={fullscreen} onClick={onFocus}/></div>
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
