// Geolocation extraction: reads only coordinates and radio identifiers present in POLARIS data.
// Never derives positions (no Timing Advance → coordinates), never treats a cell site as the UE position.
export type GeoKind = 'ue-actual' | 'ue-estimated' | 'cell' | 'local-reference';
export type GeoPoint = { kind: GeoKind; lat: number; lon: number; rat: 'LTE' | 'NR' | null; label: string; source: string; accuracy_m: number | null; timestamp: string | null; eventIndex: number | null; cellId: string | null; serving: boolean; neighbor: boolean; site: boolean; details: Record<string, string>; trackId: string | null; sector: { azimuth: number; aperture: number; radius: number } | null };
export type RadioContext = { cellId: string | null; pci: string | null; arfcn: string | null; tac: string | null; node: string | null; timingAdvance: string | null };
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown) => { const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; return typeof n === 'number' && Number.isFinite(n) ? n : null; };
const LAT = ['latitude', 'lat'], LON = ['longitude', 'lon', 'lng'];
const pick = (o: Obj, keys: string[]) => { for (const k of Object.keys(o)) if (keys.includes(k.toLowerCase())) return o[k]; return undefined; };
export function coords(o: Obj): { lat: number; lon: number } | null {
  const lat = num(pick(o, LAT)), lon = num(pick(o, LON));
  if (lat == null || lon == null || lat < -90 || lat > 90 || lon < -180 || lon > 180 || (lat === 0 && lon === 0)) return null;
  return { lat, lon };
}
const text = (v: unknown) => (v == null || v === '' ? null : typeof v === 'object' ? null : String(v));
const ratOf = (v: unknown): 'LTE' | 'NR' | null => { const s = String(v ?? '').toUpperCase(); return /NR|5G/.test(s) ? 'NR' : /LTE|4G|EUTRA/.test(s) ? 'LTE' : null; };
const RADIO: Record<keyof RadioContext, RegExp> = { cellId: /^(cell_?id|nci|eci|ecgi|ncgi|cgi|serving_cell(_id)?)$/i, pci: /^(pci|phys_?cell_?id)$/i, arfcn: /^(earfcn|nr_?arfcn|arfcn|dl_?earfcn)$/i, tac: /^(tac|tracking_area_code)$/i, node: /^(enb(_id)?|gnb(_id)?|enodeb(_id)?|gnodeb(_id)?|global_ran_node_id)$/i, timingAdvance: /^(timing_?advance|ta)$/i };
export function radioContext(value: unknown, depth = 0, out: RadioContext = { cellId: null, pci: null, arfcn: null, tac: null, node: null, timingAdvance: null }): RadioContext {
  if (depth > 6) return out;
  if (Array.isArray(value)) { value.forEach(v => radioContext(v, depth + 1, out)); return out; }
  if (!isObj(value)) return out;
  // IE trees often carry {name, value} pairs.
  const n = typeof value['name'] === 'string' ? value['name'] : typeof value['field'] === 'string' ? value['field'] : null;
  for (const [field, re] of Object.entries(RADIO) as [keyof RadioContext, RegExp][]) {
    if (out[field] == null && n && re.test(n)) out[field] = text(value['value'] ?? value['decoded']);
    for (const [k, v] of Object.entries(value)) if (out[field] == null && re.test(k)) out[field] = text(v);
  }
  Object.values(value).forEach(v => { if (typeof v === 'object') radioContext(v, depth + 1, out); });
  return out;
}
function scan(value: unknown, ctx: { path: string; rat: 'LTE' | 'NR' | null; ts: string | null; eventIndex: number | null }, out: GeoPoint[], depth = 0) {
  if (depth > 6 || value == null || typeof value !== 'object') return;
  if (Array.isArray(value)) { value.forEach(v => scan(v, ctx, out, depth + 1)); return; }
  const o = value as Obj; const c = coords(o);
  const path = ctx.path.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
  const rat = ratOf(o['rat'] ?? o['technology']) ?? ctx.rat;
  if (c) {
    const source = text(o['source'] ?? o['location_source'] ?? o['method']) ?? '';
    const subject = path.split('.').filter(key => /(?:^|[_-])(?:cell|cells|site|sites|enb|gnb|antenna|sector|ue|device|gnss|gps)(?:$|[_-])/.test(key)).at(-1) ?? '';
    const cellSubject = /(?:^|[_-])(?:cell|cells|site|sites|enb|gnb|antenna|sector)(?:$|[_-])/.test(subject);
    const ueSubject = /(?:^|[_-])(?:ue|device|gnss|gps)(?:$|[_-])/.test(subject);
    const isCell = o['kind'] === 'cell' || o['kind'] === 'site' || cellSubject || (o['cell_id'] != null && !ueSubject);
    const isUe = ueSubject || /gnss|gps/i.test(source);
    if (isCell || isUe) {
      const role = text(o['role'])?.toLowerCase();
      const neighbor = isCell && (o['neighbor'] === true || role === 'neighbor' || /neighbo/.test(path));
      const serving = isCell && !neighbor && (o['serving'] === true || role === 'serving' || /serving/.test(path));
      const estimated = o['estimated'] === true || /estim|\bta\b|timing|e-?cid|otdoa/i.test(source);
      const kind: GeoKind = isCell && !/gnss|gps/i.test(source) ? 'cell' : estimated || !/gnss|gps/i.test(source) ? 'ue-estimated' : 'ue-actual';
      const site = kind === 'cell' && (o['kind'] === 'site' || /(?:^|\.)sites?$/.test(path));
      const cellId = text(o['cell_id'] ?? o['eci'] ?? o['nci'] ?? (site ? null : o['id']));
      const details: Record<string, string> = {};
      const fields = { Site: ['site_name'], Cellule: ['cell_name'], 'ECGI / NCGI': ['ecgi', 'ncgi'], 'eNB / gNB': ['enb_id', 'gnb_id'], PCI: ['pci'], ARFCN: ['earfcn', 'nr_arfcn', 'arfcn'], Bande: ['band'], TAC: ['tac'], PLMN: ['plmn'], Azimut: ['azimuth'], Confiance: ['confidence'] };
      for (const [label, keys] of Object.entries(fields)) {
        const value = text(pick(o, keys));
        if (value != null) details[label] = value;
      }
      const accuracy = num(o['accuracy_m'] ?? o['accuracy'] ?? o['uncertainty_m']);
      const azimuth = num(o['azimuth'] ?? o['azimuth_deg']);
      const aperture = num(o['beamwidth_deg'] ?? o['sector_aperture_deg']);
      const radius = num(o['coverage_radius_m']);
      const sector = kind === 'cell' && azimuth != null && azimuth >= 0 && azimuth < 360
        && aperture != null && aperture > 0 && aperture < 360 && radius != null && radius > 0
        ? { azimuth, aperture, radius } : null;
      out.push({
        kind, ...c, rat, label: text(o['cell_name'] ?? o['site_name'] ?? o['name'] ?? o['label']) ?? (site ? 'Site' : kind === 'cell' ? `Cellule ${cellId ?? '—'}` : 'UE'),
        source: source || (kind === 'cell' ? 'coordonnées de cellule' : 'non précisée'),
        accuracy_m: accuracy != null && accuracy > 0 ? accuracy : null, timestamp: text(o['timestamp'] ?? o['time']) ?? ctx.ts,
        eventIndex: ctx.eventIndex ?? num(o['event_index'] ?? o['eventIndex']), cellId,
        serving: kind === 'cell' && serving, neighbor: kind === 'cell' && neighbor, site, details,
        sector, trackId: o['continuous'] === true ? text(o['track_id']) : null,
      });
    }
  }
  for (const [k, v] of Object.entries(o)) if (typeof v === 'object') scan(v, { ...ctx, path: `${ctx.path}.${k}`, rat }, out, depth + 1);
}
export function extractGeo(session: Obj | null | undefined, events: unknown[] = []) {
  const points: GeoPoint[] = [];
  if (session) { const { d: _d, ...rest } = session; scan(rest, { path: 'session', rat: ratOf(session['technology'] ?? session['rat']), ts: null, eventIndex: null }, points); }
  events.forEach((e, i) => { if (isObj(e)) scan(e, { path: 'event', rat: ratOf(e['technology']), ts: text(e['timestamp'] ?? e['time']), eventIndex: i }, points); });
  const seen = new Set<string>();
  const unique = points.filter(p => { const k = `${p.kind}|${p.site}|${p.lat}|${p.lon}|${p.cellId ?? ''}|${p.eventIndex ?? ''}`; if (seen.has(k)) return false; seen.add(k); return true; });
  const trajectory = unique.filter(p => p.kind !== 'cell' && (p.eventIndex != null || p.timestamp != null)).sort((a, b) => {
    const time = Date.parse(a.timestamp ?? '') - Date.parse(b.timestamp ?? '');
    return Number.isFinite(time) && time !== 0 ? time : (a.eventIndex ?? 0) - (b.eventIndex ?? 0);
  });
  return { points: unique, trajectory: trajectory.length > 1 ? trajectory : [] };
}

/** A user-chosen view anchor, separate from decoded cell and UE locations. */
export function localCellReference(cellId: string, browser: GeolocationCoordinates): GeoPoint | null {
  const {latitude:lat,longitude:lon,accuracy}=browser;
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
  return {kind:'local-reference',lat,lon,cellId,rat:null,label:'Repère local de la cellule',
    source:'Position du navigateur · repère manuel',accuracy_m:Number.isFinite(accuracy)&&accuracy>0?accuracy:null,
    timestamp:null,eventIndex:null,serving:false,neighbor:false,site:false,details:{},trackId:null,sector:null};
}
