// Dashboards (simulation de conception) : bibliothèque System / My / Shared, liste compacte,
// création, builder sur grille 12 colonnes et mode consultation. Données : mode démo uniquement.
import { useKpiDemo } from '@/lib/polaris-api';
import React, { useEffect, useMemo, useRef, useState } from 'react';

const COLS = 12, ROW = 60, GAP = 8;
const PERIODS = ['1 h', '24 h', '7 j', '30 j'];
const GRAN = { '1 h': '1 min', '24 h': '15 min', '7 j': '1 h', '30 j': '1 j' };
const REFRESH = ['Manuel', '30 s', '1 min', '5 min'];
const VIS = { private: ['Privé', 'uniquement moi'], team: ['Équipe', 'utilisateurs autorisés'], public: ['Public', 'tous les utilisateurs POLARIS'] };
const WTYPES = [['card', 'KPI Value'], ['series', 'Time Series'], ['bar', 'Bar Chart'], ['gauge', 'Gauge'], ['donut', 'Donut'], ['table', 'Table'], ['top', 'Top N'], ['anom', 'Anomaly List'], ['text', 'Text / Section']];
// 2.9.3 (cœur #13 7394347496 §3) — jetons de couleur du dépôt (`--chart-1` à `--chart-5`), jamais de couleur en dur.
const SERIES_C = ['var(--app-accent)', 'var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];
const SIZE = { card: [3, 2], series: [6, 4], bar: [4, 4], gauge: [3, 3], donut: [3, 4], table: [6, 4], top: [4, 4], anom: [6, 4], text: [12, 1] };

const useStore = (key, init) => {
  const [v, setV] = useState(() => { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : init; } catch { return init; } });
  const set = x => setV(p => { const n = typeof x === 'function' ? x(p) : x; try { localStorage.setItem(key, JSON.stringify(n)); } catch {} return n; });
  return [v, set];
};
const Ic = ({ d, c = 'w-3.5 h-3.5' }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={c}><path d={d} /></svg>;
const IC = { plus: 'M12 5v14M5 12h14', dots: 'M12 5.5v.01M12 12v.01M12 18.5v.01', chev: 'm9 6 6 6-6 6', x: 'M6 6l12 12M18 6 6 18', side: 'M4 5h16v14H4zM9 5v14', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-3.5-3.5' };
const btn = 'h-[30px] px-2.5 rounded-[5px] border border-border bg-white text-[12.5px] text-foreground inline-flex items-center gap-1.5 hover:border-[var(--app-accent)] disabled:opacity-40 disabled:hover:border-border outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]';
const btnP = 'h-[30px] px-3 rounded-[5px] bg-[var(--app-accent)] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-1';
const ibtn = 'w-[30px] h-[30px] shrink-0 grid place-items-center rounded-[5px] border border-border bg-white text-ink-2 hover:border-[var(--app-accent)] hover:text-[var(--app-accent)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]';
const sel = 'h-[30px] rounded-[5px] border border-border bg-white text-[12.5px] px-1.5 outline-none focus:border-[var(--app-accent)]';
const inp = 'w-full h-[30px] px-2 rounded-[5px] border border-border bg-white text-[12.5px] outline-none focus:border-[var(--app-accent)]';
const lab = 'block text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-1';
const stat = a => ({ last: a[a.length - 1], min: Math.min(...a), max: Math.max(...a), avg: a.reduce((x, y) => x + y, 0) / a.length });
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const settle = (ws, id) => { const m = ws.find(w => w.id === id); const placed = m ? [m] : []; for (const w0 of ws.filter(w => w.id !== id).sort((a, b) => a.y - b.y || a.x - b.x)) { const w = { ...w0 }; let c, g = 0; while ((c = placed.find(p => hit(p, w))) && g++ < 300) w.y = c.y + c.h; placed.push(w); } return ws.map(w => placed.find(p => p.id === w.id)); };
const compact = ws => { const placed = []; for (const w0 of [...ws].sort((a, b) => a.y - b.y || a.x - b.x)) { const w = { ...w0 }; while (w.y > 0 && !placed.some(p => hit(p, { ...w, y: w.y - 1 }))) w.y--; placed.push(w); } return ws.map(w => placed.find(p => p.id === w.id)); };
const freeSlot = (ws, w, h) => { for (let y = 0; y < 500; y++) for (let x = 0; x <= COLS - w; x++) if (!ws.some(p => hit(p, { x, y, w, h }))) return { x, y }; return { x: 0, y: 0 }; };
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

function Modal({ title, onClose, children, footer, w = 440 }) {
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [onClose]);
  return <div className="fixed inset-0 z-[70] bg-black/30 grid place-items-center p-4" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <div role="dialog" aria-label={title} style={{ width: w }} className="max-w-full bg-white rounded-md border border-border shadow-xl">
      <div className="h-10 px-3 flex items-center border-b border-border"><h2 className="text-[14px] font-semibold text-foreground">{title}</h2><button onClick={onClose} aria-label="Fermer" className="ml-auto w-7 h-7 grid place-items-center rounded text-muted-foreground hover:bg-surface-2"><Ic d={IC.x} /></button></div>
      <div className="p-3 space-y-3">{children}</div>
      {footer && <div className="px-3 py-2.5 flex justify-end gap-2 border-t border-border">{footer}</div>}
    </div>
  </div>;
}
function Menu({ items, onClose }) {
  // Position fixe calculée sur le bouton parent : le menu n'est jamais rogné par un tableau ou un panneau défilant.
  const ref = useRef(null); const [pos, setPos] = useState(null);
  useEffect(() => { const r = ref.current?.parentElement?.getBoundingClientRect(); if (!r) return; const h = ref.current.offsetHeight; const below = r.bottom + 4 + h <= innerHeight - 8; setPos({ top: below ? r.bottom + 4 : Math.max(8, r.top - 4 - h), right: Math.max(8, innerWidth - r.right) }); }, []);
  useEffect(() => { const c = e => { if (ref.current && !ref.current.contains(e.target)) onClose(); }; const k = e => e.key === 'Escape' && onClose(); document.addEventListener('mousedown', c); document.addEventListener('keydown', k); addEventListener('scroll', onClose, true); return () => { document.removeEventListener('mousedown', c); document.removeEventListener('keydown', k); removeEventListener('scroll', onClose, true); }; }, [onClose]);
  return <div ref={ref} role="menu" style={pos ? { top: pos.top, right: pos.right } : { visibility: 'hidden', top: 0, right: 0 }} className="fixed z-[80] w-[210px] py-1 bg-white rounded-md border border-border shadow-lg text-left whitespace-normal">
    {items.filter(Boolean).map(([l, fn, danger, why]) => <button key={l} role="menuitem" disabled={!fn} title={!fn ? why : undefined} onClick={e => { e.stopPropagation(); onClose(); fn(); }} className={`w-full h-8 px-3 text-left text-[12.5px] font-normal hover:bg-surface-2 disabled:opacity-40 disabled:hover:bg-white ${danger ? 'text-danger' : 'text-foreground'}`}>{l}</button>)}
  </div>;
}

export { Modal, Menu, Ic, IC, btn, btnP, ibtn, inp, useStore };

/* ---------- widgets ---------- */
function Lines({ sets, unit, fmtV }) {
  const w = 600, h = 200; const all = sets.flatMap(s => s.data); const mn = Math.min(...all), mx = Math.max(...all); const lo = Math.max(0, mn - (mx - mn) * 0.1); let hi = mx + (mx - mn) * 0.1 || 1; if (unit === '%') hi = Math.min(100, hi);
  const X = (i, n) => i * w / (n - 1), Y = v => h - 2 - (v - lo) / (hi - lo || 1) * (h - 4); const ticks = [0, 1, 2, 3].map(i => hi - i / 3 * (hi - lo)); const axis = fmtV(hi, unit) !== '';
  return <div className="w-full h-full flex gap-1.5 min-h-0">
    {axis && <div className="shrink-0 flex flex-col justify-between text-[10px] leading-none tabular-nums text-muted-foreground text-right py-px">{ticks.map((v, i) => <span key={i}>{fmtV(v, unit)}</span>)}</div>}
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="flex-1 min-w-0 h-full">
      {[0, 1, 2, 3].map(i => { const y = 2 + i * (h - 4) / 3; return <line key={i} x1={0} x2={w} y1={y} y2={y} stroke="currentColor" className="text-border" vectorEffect="non-scaling-stroke" />; })}
      {sets.map((s, k) => <path key={k} d={s.data.map((v, i) => `${i ? 'L' : 'M'}${X(i, s.data.length).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')} fill="none" stroke={s.c} strokeWidth="1.6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
    </svg>
  </div>;
}
const Legend = ({ sets }) => <div className="shrink-0 flex flex-wrap gap-x-3 gap-y-0.5 pt-1 text-[11px] text-muted-foreground">{sets.map(s => <span key={s.name} className="inline-flex items-center gap-1 min-w-0"><span className="w-2.5 h-[3px] rounded-full shrink-0" style={{ background: s.c }} /><span className="truncate">{s.name}</span></span>)}</div>;
const State = ({ label, sub }) => <div className="h-full grid place-items-center text-center px-3"><div><div className="text-[12.5px] font-medium text-ink-2">{label}</div>{sub && <div className="text-[11.5px] text-muted-foreground mt-0.5">{sub}</div>}</div></div>;

function WidgetBody({ w, ctx }) {
  const { byId, mockSeries, fmtV, demo, period, rat, anomalies, t } = ctx;
  if (w.type === 'text') return <div className="h-full flex items-center text-[14px] font-semibold text-foreground">{w.title || 'Section'}</div>;
  if (w.type === 'anom') { const rows = (demo ? anomalies : []).filter(a => !w.kpis.length || w.kpis.includes(a.kpi)); return rows.length ? <div className="h-full overflow-auto scroll-thin -mx-2"><table className="w-full text-[12px]"><tbody>{rows.map(a => <tr key={a.id} className="h-8 border-b border-border-subtle"><td className="px-2 font-mono text-[11.5px]">{a.id}</td><td className="px-2 truncate max-w-[160px]">{t(byId(a.kpi)?.name || a.kpi)}</td><td className="px-2 text-muted-foreground truncate max-w-[180px]">{a.rule}</td><td className={`px-2 font-medium ${a.sev === 'Critique' ? 'text-danger' : a.sev === 'Majeure' ? 'text-warning' : 'text-muted-foreground'}`}>{a.sev}</td><td className="px-2 text-muted-foreground">{a.st}</td></tr>)}</tbody></table></div> : <State label={demo ? 'Aucune anomalie' : 'Backend indisponible'} sub={demo ? 'sur la période et les KPI choisis' : 'aucune règle évaluée'} />; }
  const ks = w.kpis.map(byId).filter(Boolean);
  if (!ks.length) return <State label="Aucun KPI sélectionné" sub="Ouvrez la configuration du widget" />;
  if (!demo) return <State label="Aucune donnée" sub="backend KPI indisponible — rien n'est simulé hors démo" />;
  const units = [...new Set(ks.map(k => k.unit))];
  if (units.length > 1 && ['series', 'bar', 'table'].includes(w.type) && w.type !== 'table') return <State label="Unités incompatibles" sub={units.join(' / ') + ' — un axe par unité requis'} />;
  const g = w.gran && w.gran !== 'auto' ? w.gran : GRAN[period]; const sfx = (w.inherit === false ? '' : rat === 'Tous' ? '' : rat);
  const sets = ks.map((k, i) => ({ name: t(k.name), unit: k.unit, c: SERIES_C[i % SERIES_C.length], data: mockSeries({ ...k, id: k.id + sfx }, g) })); const k0 = ks[0], s0 = stat(sets[0].data);
  if (w.type === 'card') return <div className="h-full flex flex-col min-h-0"><div className="flex items-baseline gap-2"><span className="text-[24px] leading-none font-semibold tabular-nums text-foreground">{fmtV(s0.last, k0.unit)}</span><span className="text-[11px] text-muted-foreground truncate">moy. {fmtV(s0.avg, k0.unit)} · min {fmtV(s0.min, k0.unit)}</span></div><div className="flex-1 min-h-0 mt-1"><Lines sets={[sets[0]]} unit={k0.unit} fmtV={() => ''} /></div></div>;
  if (w.type === 'series') return <div className="h-full flex flex-col min-h-0"><div className="flex-1 min-h-0"><Lines sets={sets} unit={k0.unit} fmtV={fmtV} /></div><Legend sets={sets} /></div>;
  if (w.type === 'table') return <div className="h-full overflow-auto scroll-thin -mx-2"><table className="w-full text-[12px]"><thead><tr className="text-[11px] text-muted-foreground">{['KPI', 'Dernière', 'Min', 'Max', 'Moyenne'].map((h, i) => <th key={h} className={`h-7 px-2 font-medium border-b border-border ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead><tbody>{sets.map(s => { const x = stat(s.data); return <tr key={s.name} className="h-8 border-b border-border-subtle"><td className="px-2 truncate max-w-[220px]">{s.name}</td>{[x.last, x.min, x.max, x.avg].map((v, i) => <td key={i} className="px-2 text-right tabular-nums">{fmtV(v, s.unit)}</td>)}</tr>; })}</tbody></table></div>;
  if (w.type === 'gauge') { const pct = k0.unit === '%' ? s0.last / 100 : Math.min(1, s0.last / (s0.max * 1.2 || 1)); const a = Math.PI * (1 - pct); const x = 60 + 46 * Math.cos(a), y = 62 - 46 * Math.sin(a); return <div className="h-full flex flex-col items-center justify-center min-h-0"><svg viewBox="0 0 120 70" className="w-full max-h-full flex-1 min-h-0"><path d="M14 62A46 46 0 0 1 106 62" fill="none" stroke="var(--color-border,var(--border))" strokeWidth="9" strokeLinecap="round" /><path d={`M14 62A46 46 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} fill="none" stroke="var(--app-accent)" strokeWidth="9" strokeLinecap="round" /><text x="60" y="60" textAnchor="middle" fontSize="15" fontWeight="600" fill="currentColor">{fmtV(s0.last, k0.unit)}</text></svg></div>; }
  const bars = w.type === 'bar' && ks.length > 1 ? sets.map(s => [s.name, stat(s.data).avg, s.c]) : w.type === 'bar' ? sets[0].data.slice(-12).map((v, i) => ['t-' + (11 - i), v, SERIES_C[0]]) : ['Cellule A', 'Cellule B', 'Cellule C', 'Cellule D', 'Cellule E'].map((n, i) => [n + ' (démo)', mockSeries({ ...k0, id: k0.id + n + sfx }, g).slice(-1)[0], SERIES_C[i]]).sort((a, b) => k0.unit === '%' ? a[1] - b[1] : b[1] - a[1]);
  const bm = Math.max(...bars.map(b => b[1])) || 1;
  if (w.type === 'donut') { const tot = bars.reduce((a, b) => a + b[1], 0) || 1; let acc = 0; return <div className="h-full flex flex-col min-h-0"><svg viewBox="0 0 42 42" className="flex-1 min-h-0 -rotate-90">{bars.map((b, i) => { const p = b[1] / tot * 100; const el = <circle key={i} cx="21" cy="21" r="15.9" fill="none" stroke={SERIES_C[i % 6]} strokeWidth="6" strokeDasharray={`${p} ${100 - p}`} strokeDashoffset={-acc} />; acc += p; return el; })}</svg><Legend sets={bars.map((b, i) => ({ name: b[0], c: SERIES_C[i % 6] }))} /></div>; }
  if (w.type === 'bar' && ks.length < 2) return <div className="h-full flex items-end gap-[3px] pt-1">{bars.map((b, i) => <div key={i} title={fmtV(b[1], k0.unit)} className="flex-1 rounded-t-[2px] bg-[var(--app-accent)] opacity-80 hover:opacity-100" style={{ height: `${Math.max(4, b[1] / bm * 100)}%` }} />)}</div>;
  return <div className="h-full overflow-auto scroll-thin space-y-1.5 pt-0.5">{bars.map(b => <div key={b[0]} className="text-[12px]"><div className="flex gap-2"><span className="truncate text-ink-2">{b[0]}</span><span className="ml-auto tabular-nums font-medium">{fmtV(b[1], k0.unit)}</span></div><div className="h-1.5 rounded-full bg-surface-2 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${b[1] / bm * 100}%`, background: b[2] }} /></div></div>)}</div>;
}

function Grid({ widgets, edit, ctx, cfg, setCfg, onChange, onDup, onDel, onDrill }) {
  const box = useRef(null); const [menu, setMenu] = useState(null);
  const rows = Math.max(4, ...widgets.map(w => w.y + w.h)) + (edit ? 2 : 0);
  const start = (e, w, mode) => { if (!edit) return; e.preventDefault(); e.stopPropagation(); const r = box.current.getBoundingClientRect(); const cw = r.width / COLS; const x0 = e.clientX, y0 = e.clientY; let last = '';
    const mv = ev => { const dx = Math.round((ev.clientX - x0) / cw), dy = Math.round((ev.clientY - y0) / ROW); const n = mode === 'move' ? { ...w, x: Math.max(0, Math.min(COLS - w.w, w.x + dx)), y: Math.max(0, w.y + dy) } : { ...w, w: Math.max(2, Math.min(COLS - w.x, w.w + dx)), h: Math.max(1, w.h + dy) }; const key = [n.x, n.y, n.w, n.h].join(); if (key !== last) { last = key; onChange(n); } };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); };
  return <div ref={box} className="relative" style={{ height: rows * ROW, backgroundImage: edit ? `linear-gradient(to right, color-mix(in srgb, var(--app-accent) 7%, transparent) 1px, transparent 1px)` : undefined, backgroundSize: edit ? `${100 / COLS}% 100%` : undefined }}>
    {widgets.map(w => { const txt = w.type === 'text'; const title = w.title || (txt ? '' : w.kpis.map(id => ctx.t(ctx.byId(id)?.name || id)).join(' · ') || (WTYPES.find(x => x[0] === w.type)?.[1] || 'Widget'));
      return <div key={w.id} style={{ left: `calc(${w.x / COLS * 100}% + ${GAP / 2}px)`, width: `calc(${w.w / COLS * 100}% - ${GAP}px)`, top: w.y * ROW + GAP / 2, height: w.h * ROW - GAP }} className={`absolute flex flex-col min-h-0 rounded-[5px] ${txt && !edit ? '' : 'bg-white border'} ${cfg === w.id ? 'border-[var(--app-accent)] ring-1 ring-[var(--app-accent)]' : 'border-border'}`}>
        {!txt && <div onPointerDown={e => start(e, w, 'move')} className={`h-7 shrink-0 pl-2 pr-0.5 flex items-center gap-1.5 border-b border-border-subtle ${edit ? 'cursor-move select-none' : ''}`}><span className="truncate text-[12px] font-semibold text-foreground" title={title}>{title}</span>
          <span className="ml-auto relative shrink-0" onPointerDown={e => e.stopPropagation()}><button onClick={() => setMenu(menu === w.id ? null : w.id)} aria-label={`Actions du widget ${title}`} title="Actions" className="w-6 h-6 grid place-items-center rounded text-muted-foreground hover:bg-surface-2"><Ic d={IC.dots} /></button>
            {menu === w.id && <Menu onClose={() => setMenu(null)} items={edit ? [['Configurer', () => setCfg(w.id)], ['Dupliquer', () => onDup(w)], ['Supprimer', () => onDel(w), true]] : [['Voir les sessions concernées', () => onDrill(w)], ['Ouvrir dans le catalogue KPI', w.kpis[0] ? () => ctx.openKpi(w.kpis[0]) : null]]} />}</span></div>}
        <div onPointerDown={txt ? e => start(e, w, 'move') : undefined} onDoubleClick={edit ? () => setCfg(w.id) : undefined} className={`flex-1 min-h-0 px-2 py-1.5 ${txt && edit ? 'cursor-move' : ''}`}><WidgetBody w={w} ctx={ctx} /></div>
        {edit && txt && <button onClick={() => onDel(w)} aria-label="Supprimer la section" className="absolute right-5 top-1 w-6 h-6 grid place-items-center rounded text-muted-foreground hover:text-danger"><Ic d={IC.x} /></button>}
        {edit && <span onPointerDown={e => start(e, w, 'size')} title="Redimensionner" className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize"><svg viewBox="0 0 10 10" className="w-full h-full text-muted-foreground"><path d="M9 3 3 9M9 6.5 6.5 9" stroke="currentColor" strokeWidth="1.2" fill="none" /></svg></span>}
      </div>; })}
    {!widgets.length && <div className="absolute inset-0 grid place-items-center"><State label="Dashboard vide" sub={edit ? 'Utilisez « + Widget » pour ajouter un premier widget' : 'Passez en édition pour ajouter des widgets'} /></div>}
  </div>;
}

function WidgetConfig({ w, ctx, onChange, onClose, onDup, onDel }) {
  const [q, setQ] = useState(''); const { all, byId, t } = ctx; const unit0 = w.kpis.length ? byId(w.kpis[0])?.unit : null; const multi = ['series', 'bar', 'table', 'anom'].includes(w.type);
  const list = all.filter(k => !q || (t(k.name) + ' ' + k.id).toLowerCase().includes(q.toLowerCase()));
  const toggle = k => { const on = w.kpis.includes(k.id); onChange({ ...w, kpis: on ? w.kpis.filter(x => x !== k.id) : multi ? [...w.kpis, k.id] : [k.id] }); };
  return <aside className="w-[300px] shrink-0 border-l border-border bg-white flex flex-col min-h-0">
    <div className="h-9 shrink-0 px-2.5 flex items-center border-b border-border"><span className="text-[13px] font-semibold">Configuration du widget</span><button onClick={onClose} aria-label="Fermer la configuration" className="ml-auto w-7 h-7 grid place-items-center rounded text-muted-foreground hover:bg-surface-2"><Ic d={IC.x} /></button></div>
    <div className="flex-1 min-h-0 overflow-auto scroll-thin p-2.5 space-y-3">
      <label className="block"><span className={lab}>Titre</span><input value={w.title} onChange={e => onChange({ ...w, title: e.target.value })} placeholder="Titre automatique" className={inp} /></label>
      <div><span className={lab}>Visualisation</span><div className="grid grid-cols-3 gap-1">{WTYPES.map(([k, n]) => <button key={k} onClick={() => onChange({ ...w, type: k, kpis: ['series', 'bar', 'table', 'anom'].includes(k) ? w.kpis : w.kpis.slice(0, 1) })} className={`h-7 rounded-[5px] border text-[11.5px] truncate px-1 ${w.type === k ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white font-semibold' : 'border-border bg-white text-ink-2 hover:border-[var(--app-accent)]'}`}>{n}</button>)}</div></div>
      {w.type !== 'text' && <div><span className={lab}>KPI du catalogue {multi ? '· plusieurs possibles' : '· un seul'}</span>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher un KPI…" className={inp + ' mb-1'} />
        <div className="max-h-[220px] overflow-auto scroll-thin rounded-[5px] border border-border">{list.map(k => { const on = w.kpis.includes(k.id); const bad = !on && multi && w.type !== 'table' && w.type !== 'anom' && unit0 && k.unit !== unit0; return <label key={k.id} title={bad ? `Unité ${k.unit} incompatible avec ${unit0} sur le même axe` : k.id} className={`h-7 px-2 flex items-center gap-2 text-[12px] border-b border-border-subtle last:border-0 ${bad ? 'opacity-40' : 'cursor-pointer hover:bg-surface-2'}`}><input type="checkbox" checked={on} disabled={bad} onChange={() => toggle(k)} className="accent-[var(--app-accent)]" /><span className="truncate">{t(k.name)}</span><span className="ml-auto text-[10.5px] text-muted-foreground font-mono">{k.unit}</span></label>; })}</div></div>}
      {w.type !== 'text' && w.type !== 'anom' && <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className={lab}>Granularité</span><select value={w.gran || 'auto'} onChange={e => onChange({ ...w, gran: e.target.value })} className={sel + ' w-full'}>{['auto', '1 min', '15 min', '1 h', '1 j'].map(o => <option key={o}>{o}</option>)}</select></label>
        <label className="block"><span className={lab}>Group by</span><select value={w.groupBy || 'Aucun'} onChange={e => onChange({ ...w, groupBy: e.target.value })} className={sel + ' w-full'}>{['Aucun', 'RAT', 'Cellule', 'TAC', 'DNN / APN', 'Interface'].map(o => <option key={o}>{o}</option>)}</select></label></div>}
      {w.type !== 'text' && <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={w.inherit !== false} onChange={e => onChange({ ...w, inherit: e.target.checked })} className="accent-[var(--app-accent)]" />Hériter des filtres globaux du dashboard</label>}
      <div className="text-[11.5px] text-muted-foreground">L'aperçu est le widget lui-même, mis à jour dans la grille.</div>
    </div>
    <div className="shrink-0 p-2.5 flex gap-2 border-t border-border"><button className={btn} onClick={onDup}>Dupliquer</button><button className={btn + ' text-danger'} onClick={onDel}>Supprimer</button><button className={btnP + ' ml-auto'} onClick={onClose}>Terminé</button></div>
  </aside>;
}

/* ---------- module ---------- */
export default function Dashboards({ t, demo, all, byId, mockSeries, fmtV, setPage, openKpi, user, userName }) {
  const { dashboards: SYS, anomalies } = useKpiDemo();
  const me = user?.id || 'u1'; const who = id => id === 'system' ? 'Système' : id === me ? 'Vous' : (userName ? userName(id) : id);
  const [mine, setMine] = useStore('polaris-dashboards-v2', []);
  const [meta, setMeta] = useStore('polaris-dashboards-meta', {});
  const [side, setSide] = useStore('polaris-dash-side', true); const [sideW, setSideW] = useStore('polaris-dash-sidew', 260);
  const [open, setOpen] = useState({ system: true, my: true, shared: true }); const [q, setQ] = useState('');
  const [view, setView] = useState({ kind: 'cat', cat: 'all' }); const [draft, setDraft] = useState(null); const [cfg, setCfg] = useState(null);
  const [modal, setModal] = useState(null); const [menu, setMenu] = useState(null); const [full, setFull] = useState(false);
  const [period, setPeriod] = useState('24 h'); const [rat, setRat] = useState('Tous'); const [refresh, setRefresh] = useState('Manuel'); const [stamp, setStamp] = useState(() => new Date());
  useEffect(() => { const s = { '30 s': 30, '1 min': 60, '5 min': 300 }[refresh]; if (!s) return; const i = setInterval(() => setStamp(new Date()), s * 1000); return () => clearInterval(i); }, [refresh]);

  const system = useMemo(() => SYS.map(d => ({ id: d.id, name: d.name, desc: '', owner: 'system', vis: 'public', period: '24 h', refresh: 'Manuel', modified: null, widgets: d.widgets.map(w => ({ id: w.id, type: w.type, title: w.title || '', kpis: [w.kpi], x: w.x, y: w.y, w: w.w, h: w.h, inherit: true })) })), [SYS]);
  const seeded = useMemo(() => demo && system[0] ? [{ ...system[0], id: 'demo.shared.u2', name: 'Accessibilité 5G — partagé (démo)', owner: 'u2', vis: 'team', modified: 'hier', widgets: system[0].widgets.slice(0, 4) }] : [], [demo, system]);
  const users = [...seeded.filter(d => !mine.some(m => m.id === d.id)), ...mine];
  const cats = { system, my: users.filter(d => d.owner === me), shared: users.filter(d => d.owner !== me && d.vis !== 'private') };
  const everything = [...cats.system, ...cats.my, ...cats.shared]; const um = meta[me] || {}; const favs = um.fav || [];
  const can = d => ({ edit: d.owner === me, del: d.owner === me, share: d.owner === me, rename: d.owner === me });
  const catOf = d => d.owner === 'system' ? 'system' : d.owner === me ? 'my' : 'shared';
  const match = d => !q || d.name.toLowerCase().includes(q.toLowerCase());
  const current = view.kind === 'dash' ? (draft || everything.find(d => d.id === view.id)) : null;
  useEffect(() => { if (view.kind === 'dash' && !draft && !everything.some(d => d.id === view.id)) setView({ kind: 'cat', cat: 'all' }); }, [me, mine.length]);
  const stampNow = () => new Date().toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const save = d => setMine(l => l.some(x => x.id === d.id) ? l.map(x => x.id === d.id ? d : x) : [...l, d]);
  const openDash = d => { setDraft(null); setCfg(null); setView({ kind: 'dash', id: d.id }); setPeriod(d.period || '24 h'); setRefresh(d.refresh || 'Manuel'); };
  const editDash = d => { setView({ kind: 'dash', id: d.id }); setDraft({ ...d, widgets: d.widgets.map(w => ({ ...w })) }); setCfg(null); };
  const dupDash = d => { const n = { ...d, id: uid('d.'), name: d.name + ' (copie)', owner: me, vis: 'private', modified: stampNow(), widgets: d.widgets.map(w => ({ ...w, id: uid('w.') })) }; save(n); openDash(n); };
  const delDash = d => { setMine(l => l.filter(x => x.id !== d.id)); if (view.id === d.id) { setDraft(null); setView({ kind: 'cat', cat: 'my' }); } };
  const setUM = f => setMeta(m => ({ ...m, [me]: f(m[me] || {}) }));
  const toggleFav = d => setUM(u => ({ ...u, fav: (u.fav || []).includes(d.id) ? u.fav.filter(x => x !== d.id) : [...(u.fav || []), d.id] }));
  const dirty = draft && JSON.stringify(draft) !== JSON.stringify(everything.find(d => d.id === draft.id) || null);
  const upW = w => setDraft(d => ({ ...d, widgets: compact(settle(d.widgets.map(x => x.id === w.id ? w : x), w.id)) }));
  const addW = type => { const [w, h] = SIZE[type]; const n = { id: uid('w.'), type, title: '', kpis: [], ...freeSlot(draft.widgets, w, h), w, h, inherit: true }; setDraft(d => ({ ...d, widgets: [...d.widgets, n] })); if (type !== 'text') setCfg(n.id); else setCfg(n.id); setModal(null); };
  const dupW = w => { const n = { ...w, id: uid('w.'), ...freeSlot(draft.widgets, w.w, w.h) }; setDraft(d => ({ ...d, widgets: [...d.widgets, n] })); setCfg(n.id); };
  const delW = w => { setDraft(d => ({ ...d, widgets: compact(d.widgets.filter(x => x.id !== w.id)) })); if (cfg === w.id) setCfg(null); };
  const saveDraft = () => { const d = { ...draft, name: draft.name.trim() || 'Sans titre', period, refresh, modified: stampNow() }; save(d); setDraft(null); setCfg(null); };
  const drag = e => { const x0 = e.clientX, w0 = sideW; const mv = ev => setSideW(Math.max(200, Math.min(420, w0 + ev.clientX - x0))); const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); };
  const ctx = { t, demo, all, byId, mockSeries, fmtV, period, rat, anomalies, openKpi };
  const actions = d => { const p = can(d); const sys = d.owner === 'system'; const why = sys ? 'Réservé aux administrateurs' : 'Réservé au propriétaire'; return [
    ['Ouvrir', () => openDash(d)], ['Modifier', p.edit ? () => editDash(d) : null, false, why], ['Renommer', p.rename ? () => setModal({ k: 'rename', d, name: d.name }) : null, false, why], ['Dupliquer', () => dupDash(d)],
    ['Partager', p.share ? () => setModal({ k: 'share', d, vis: d.vis }) : null, false, why], [favs.includes(d.id) ? 'Retirer des favoris' : 'Ajouter aux favoris', () => toggleFav(d)], [um.def === d.id ? 'Ne plus ouvrir par défaut' : 'Définir par défaut', () => setUM(u => ({ ...u, def: u.def === d.id ? null : d.id }))],
    ['Exporter (JSON)', () => setModal({ k: 'export', d })], ['Supprimer', p.del ? () => setModal({ k: 'delete', d }) : null, true, why]]; };
  const visBadge = d => d.owner === 'system' ? <span className="text-[10.5px] font-semibold tracking-wide text-ink-2 border border-border rounded px-1 h-[18px] inline-flex items-center">SYSTÈME</span> : <span className={`text-[10.5px] font-semibold tracking-wide rounded px-1 h-[18px] inline-flex items-center border ${d.vis === 'private' ? 'border-border text-muted-foreground' : 'border-success/40 bg-success/10 text-success'}`}>{VIS[d.vis][0].toUpperCase()}</span>;
  const CATS = [['system', 'SYSTEM DASHBOARDS'], ['my', 'MY DASHBOARDS'], ['shared', 'SHARED DASHBOARDS']];
  const listRows = (view.cat === 'all' ? everything : view.cat === 'fav' ? everything.filter(d => favs.includes(d.id)) : cats[view.cat] || []).filter(match);

  const sidebar = side ? <>
    <aside style={{ width: sideW }} className="shrink-0 flex flex-col min-h-0 bg-white border-r border-border">
      <div className="h-9 shrink-0 px-2 flex items-center gap-1.5 border-b border-border">
        <div className="flex-1 min-w-0 h-[26px] flex items-center gap-1.5 px-1.5 rounded-[5px] border border-border focus-within:border-[var(--app-accent)]"><Ic d={IC.search} c="w-3.5 h-3.5 text-muted-foreground shrink-0" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher…" aria-label="Rechercher un dashboard" className="flex-1 min-w-0 text-[12.5px] outline-none bg-transparent" /></div>
        <button onClick={() => setModal({ k: 'new', name: '', desc: '', vis: 'private', tpl: '', period: '24 h', refresh: 'Manuel' })} title="Nouveau dashboard" aria-label="Nouveau dashboard" className="w-[26px] h-[26px] grid place-items-center rounded-[5px] bg-[var(--app-accent)] text-white hover:opacity-90"><Ic d={IC.plus} /></button>
        <button onClick={() => setSide(false)} title="Masquer la bibliothèque" aria-label="Masquer la bibliothèque" className="w-[26px] h-[26px] grid place-items-center rounded-[5px] text-muted-foreground hover:bg-surface-2"><Ic d={IC.side} /></button>
      </div>
      <div className="flex-1 min-h-0 overflow-auto scroll-thin py-1">
        {[['all', 'Tous les dashboards', everything.length], ['fav', 'Favoris', everything.filter(d => favs.includes(d.id)).length]].map(([k, n, c]) => <button key={k} onClick={() => { setDraft(null); setView({ kind: 'cat', cat: k }); }} className={`w-full h-7 pl-3 pr-2.5 flex items-center text-[12.5px] ${view.kind === 'cat' && view.cat === k ? 'bg-surface-2 font-semibold shadow-[inset_2px_0_0_var(--app-accent)]' : 'text-ink-2 hover:bg-surface-2'}`}>{n}<span className="ml-auto text-[11px] tabular-nums text-muted-foreground">{c}</span></button>)}
        {CATS.map(([k, label]) => { const items = cats[k].filter(match); return <div key={k} className="mt-1">
          <div className={`h-7 pl-1.5 pr-2.5 flex items-center gap-1 ${view.kind === 'cat' && view.cat === k ? 'bg-surface-2 shadow-[inset_2px_0_0_var(--app-accent)]' : 'hover:bg-surface-2'}`}>
            <button onClick={() => setOpen(o => ({ ...o, [k]: !o[k] }))} aria-label={open[k] ? 'Replier' : 'Déplier'} className="w-5 h-5 grid place-items-center text-muted-foreground"><Ic d={IC.chev} c={`w-3 h-3 transition-transform ${open[k] ? 'rotate-90' : ''}`} /></button>
            <button onClick={() => { setDraft(null); setView({ kind: 'cat', cat: k }); }} className="flex-1 text-left text-[10.5px] font-bold tracking-[0.07em] text-ink-2">{label}</button><span className="text-[11px] tabular-nums text-muted-foreground">{items.length}</span></div>
          {open[k] && items.map(d => <button key={d.id} onClick={() => openDash(d)} title={d.name} className={`w-full h-7 pl-8 pr-2.5 flex items-center gap-1.5 text-left text-[12.5px] ${view.kind === 'dash' && view.id === d.id ? 'bg-surface-2 font-semibold text-foreground shadow-[inset_2px_0_0_var(--app-accent)]' : 'text-ink-2 hover:bg-surface-2'}`}><span className="truncate">{d.name}</span>{favs.includes(d.id) && <span className="text-warning text-[11px]">★</span>}{um.def === d.id && <span className="text-[10px] text-muted-foreground">défaut</span>}</button>)}
          {open[k] && !items.length && <div className="pl-8 h-7 flex items-center text-[11.5px] text-muted-foreground">{q ? 'Aucun résultat' : k === 'my' ? 'Aucun dashboard personnel' : 'Vide'}</div>}
        </div>; })}
      </div>
    </aside>
    <div onPointerDown={drag} onDoubleClick={() => setSideW(260)} title="Glisser pour redimensionner" className="w-1 shrink-0 cursor-col-resize hover:bg-[var(--app-accent)]" />
  </> : null;
  const showSide = !side && <button onClick={() => setSide(true)} title="Afficher la bibliothèque" aria-label="Afficher la bibliothèque" className="w-[30px] h-[30px] shrink-0 grid place-items-center rounded-[5px] border border-border bg-white text-muted-foreground hover:border-[var(--app-accent)]"><Ic d={IC.side} /></button>;

  const list = <div className="flex-1 min-w-0 flex flex-col min-h-0">
    <div className="h-9 shrink-0 px-2 flex items-center gap-2 border-b border-border bg-white">{showSide}<span className="text-[13px] font-semibold">{view.cat === 'all' ? 'Tous les dashboards' : view.cat === 'fav' ? 'Favoris' : CATS.find(c => c[0] === view.cat)?.[1]}</span><span className="text-[12px] text-muted-foreground tabular-nums">{listRows.length}</span><button onClick={() => setModal({ k: 'new', name: '', desc: '', vis: 'private', tpl: '', period: '24 h', refresh: 'Manuel' })} className={btnP + ' ml-auto'}><Ic d={IC.plus} />Nouveau dashboard</button></div>
    <div className="flex-1 min-h-0 overflow-auto scroll-thin bg-white">
      <table className="w-full text-[12.5px]"><thead className="sticky top-0 bg-surface-2 z-10"><tr>{[['', 'w-8'], ['Dashboard', ''], ['Widgets', 'text-right w-20'], ['Propriétaire', ''], ['Visibilité', ''], ['Dernière modification', ''], ['', 'w-10']].map(([h, c], i) => <th key={i} className={`h-7 px-2.5 text-[11px] font-semibold text-muted-foreground border-b border-border whitespace-nowrap ${c || 'text-left'}`}>{h}</th>)}</tr></thead>
        <tbody>{listRows.map(d => <tr key={d.id} onClick={() => openDash(d)} className="h-8 cursor-pointer hover:bg-surface-2 border-b border-border-subtle">
          <td className="pl-2.5"><button onClick={e => { e.stopPropagation(); toggleFav(d); }} aria-pressed={favs.includes(d.id)} aria-label={favs.includes(d.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'} title={favs.includes(d.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'} className={`w-6 h-6 grid place-items-center rounded hover:bg-muted ${favs.includes(d.id) ? 'text-warning' : 'text-faint'}`}>{favs.includes(d.id) ? '★' : '☆'}</button></td>
          <td className="px-2.5"><span className="font-semibold text-foreground">{d.name}</span>{um.def === d.id && <span className="ml-2 text-[11px] text-muted-foreground">par défaut</span>}{d.desc && <span className="ml-2 text-muted-foreground">{d.desc}</span>}</td>
          <td className="px-2.5 text-right tabular-nums">{d.widgets.length}</td><td className="px-2.5 text-ink-2">{who(d.owner)}</td><td className="px-2.5">{visBadge(d)}</td><td className="px-2.5 text-muted-foreground">{d.modified || '—'}</td>
          <td className="px-1 relative" onClick={e => e.stopPropagation()}><button onClick={() => setMenu(menu === d.id ? null : d.id)} aria-label={`Actions pour ${d.name}`} title="Actions" className="w-7 h-7 grid place-items-center rounded text-muted-foreground hover:bg-muted"><Ic d={IC.dots} c="w-4 h-4" /></button>{menu === d.id && <Menu items={actions(d)} onClose={() => setMenu(null)} />}</td></tr>)}
          {!listRows.length && <tr><td colSpan={7} className="h-20 text-center text-muted-foreground">{q ? `Aucun dashboard ne correspond à « ${q} ».` : view.cat === 'my' ? 'Aucun dashboard personnel : créez-en un ou dupliquez un dashboard système.' : view.cat === 'fav' ? 'Aucun favori.' : 'Aucun dashboard.'}</td></tr>}</tbody></table>
    </div>
  </div>;

  const d = current; const edit = !!draft;
  const dash = d && <div className={full ? 'fixed inset-0 z-[60] bg-surface-2 flex flex-col' : 'flex-1 min-w-0 flex flex-col min-h-0'}>
    <div className="h-9 shrink-0 px-2 flex items-center gap-1.5 border-b border-border bg-white">
      {!full && showSide}
      {edit ? <input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} aria-label="Nom du dashboard" className="h-[30px] w-[240px] px-2 rounded-[5px] border border-border text-[13px] font-semibold outline-none focus:border-[var(--app-accent)]" /> : <><span className="text-[13.5px] font-semibold text-foreground truncate max-w-[320px]">{d.name}</span>{visBadge(d)}<span className="text-[11.5px] text-muted-foreground hidden xl:inline">{who(d.owner)}</span></>}
      {edit && dirty && <span className="text-[11.5px] text-warning inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-warning" />non enregistré</span>}
      <span className="w-px h-5 bg-border mx-1" />
      <select value={period} onChange={e => setPeriod(e.target.value)} aria-label="Période" title="Période" className={sel}>{PERIODS.map(p => <option key={p} value={p}>Dernières {p}</option>)}</select>
      <select value={refresh} onChange={e => setRefresh(e.target.value)} aria-label="Actualisation" title="Actualisation automatique" className={sel}>{REFRESH.map(p => <option key={p} value={p}>{p === 'Manuel' ? 'Actualisation : manuelle' : 'Toutes les ' + p}</option>)}</select>
      <button onClick={() => setStamp(new Date())} title={`Actualiser — dernier relevé ${stamp.toLocaleTimeString('fr-FR')}`} aria-label="Actualiser" className={ibtn}><Ic d={IC.refresh} c="w-4 h-4" /></button>
      <select value={rat} onChange={e => setRat(e.target.value)} aria-label="Filtre global : technologie" title="Filtre global appliqué aux widgets compatibles" className={sel}>{['Tous', '5G SA', 'LTE'].map(p => <option key={p} value={p}>Filtre : {p === 'Tous' ? 'aucun' : 'RAT = ' + p}</option>)}</select>
      <span className="ml-auto" />
      {edit ? <><button className={btn} onClick={() => setModal({ k: 'add' })}><Ic d={IC.plus} />Widget</button><button className={btn} onClick={() => addW('text')}>Section</button><button className={btn} onClick={() => setCfg(null)} title="Masquer la configuration pour voir le rendu">Aperçu</button><button className={btnP} onClick={saveDraft}>Enregistrer</button><button className={btn} onClick={() => dirty ? setModal({ k: 'discard' }) : (setDraft(null), setCfg(null), !everything.some(x => x.id === d.id) && setView({ kind: 'cat', cat: 'my' }))}>Annuler</button></>
        : <>{can(d).edit ? <button className={btn} onClick={() => editDash(d)}>Modifier</button> : <button className={btn} onClick={() => dupDash(d)} title={d.owner === 'system' ? 'Dashboard système protégé : dupliquez-le pour le modifier' : 'Dupliquer vers Mes dashboards'}>Dupliquer</button>}
          <button className={ibtn} onClick={() => setFull(f => !f)} title={full ? 'Quitter le plein écran' : 'Plein écran'} aria-label="Plein écran"><Ic d={full ? IC.x : IC.full} c="w-4 h-4" /></button>
          <span className="relative"><button className={ibtn} onClick={() => setMenu(menu === 'tb' ? null : 'tb')} aria-label="Autres actions" title="Autres actions"><Ic d={IC.dots} c="w-4 h-4" /></button>{menu === 'tb' && <Menu items={actions(d).slice(1)} onClose={() => setMenu(null)} />}</span></>}
    </div>
    <div className="flex-1 min-h-0 flex">
      <div className="flex-1 min-w-0 overflow-auto scroll-thin p-1"><Grid widgets={d.widgets} edit={edit} ctx={ctx} cfg={cfg} setCfg={setCfg} onChange={upW} onDup={dupW} onDel={delW} onDrill={() => setPage('sessions')} /></div>
      {edit && cfg && draft.widgets.find(w => w.id === cfg) && <WidgetConfig w={draft.widgets.find(w => w.id === cfg)} ctx={ctx} onChange={upW} onClose={() => setCfg(null)} onDup={() => dupW(draft.widgets.find(w => w.id === cfg))} onDel={() => delW(draft.widgets.find(w => w.id === cfg))} />}
    </div>
  </div>;

  const m = modal;
  return <div className="flex-1 min-h-0 flex bg-surface-2">
    {sidebar}{d ? dash : list}
    {m?.k === 'new' && <Modal title="Nouveau dashboard" onClose={() => setModal(null)} footer={<><button className={btn} onClick={() => setModal(null)}>Annuler</button><button className={btnP} disabled={!m.name.trim()} onClick={() => { const tpl = system.find(s => s.id === m.tpl); const n = { id: uid('d.'), name: m.name.trim(), desc: m.desc.trim(), owner: me, vis: m.vis, period: m.period, refresh: m.refresh, modified: null, widgets: tpl ? tpl.widgets.map(w => ({ ...w, id: uid('w.') })) : [] }; setModal(null); setPeriod(m.period); setRefresh(m.refresh); setView({ kind: 'dash', id: n.id }); setDraft(n); setCfg(null); }}>Créer et ouvrir le builder</button></>}>
      <label className="block"><span className={lab}>Nom *</span><input autoFocus value={m.name} onChange={e => setModal({ ...m, name: e.target.value })} className={inp} /></label>
      <label className="block"><span className={lab}>Description (facultative)</span><input value={m.desc} onChange={e => setModal({ ...m, desc: e.target.value })} className={inp} /></label>
      <div><span className={lab}>Visibilité</span><div className="grid grid-cols-3 gap-1.5">{Object.entries(VIS).map(([k, [n, s]]) => <button key={k} onClick={() => setModal({ ...m, vis: k })} className={`rounded-[5px] border px-2 py-1.5 text-left ${m.vis === k ? 'border-[var(--app-accent)] ring-1 ring-[var(--app-accent)]' : 'border-border hover:border-[var(--app-accent)]'}`}><span className="block text-[12.5px] font-semibold">{n}</span><span className="block text-[11px] text-muted-foreground">{s}</span></button>)}</div></div>
      <div className="grid grid-cols-3 gap-2">
        <label className="block"><span className={lab}>Modèle de départ</span><select value={m.tpl} onChange={e => setModal({ ...m, tpl: e.target.value })} className={sel + ' w-full'}><option value="">Dashboard vide</option>{system.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="block"><span className={lab}>Période par défaut</span><select value={m.period} onChange={e => setModal({ ...m, period: e.target.value })} className={sel + ' w-full'}>{PERIODS.map(p => <option key={p} value={p}>Dernières {p}</option>)}</select></label>
        <label className="block"><span className={lab}>Actualisation</span><select value={m.refresh} onChange={e => setModal({ ...m, refresh: e.target.value })} className={sel + ' w-full'}>{REFRESH.map(p => <option key={p}>{p}</option>)}</select></label></div>
    </Modal>}
    {m?.k === 'add' && <Modal title="Ajouter un widget" onClose={() => setModal(null)}><div className="grid grid-cols-3 gap-1.5">{WTYPES.map(([k, n]) => <button key={k} onClick={() => addW(k)} className="h-12 rounded-[5px] border border-border text-[12.5px] font-medium hover:border-[var(--app-accent)] hover:text-[var(--app-accent)]">{n}</button>)}</div></Modal>}
    {m?.k === 'rename' && <Modal title="Renommer le dashboard" onClose={() => setModal(null)} footer={<><button className={btn} onClick={() => setModal(null)}>Annuler</button><button className={btnP} disabled={!m.name.trim()} onClick={() => { save({ ...m.d, name: m.name.trim(), modified: stampNow() }); setModal(null); }}>Renommer</button></>}><input autoFocus value={m.name} onChange={e => setModal({ ...m, name: e.target.value })} className={inp} /></Modal>}
    {m?.k === 'share' && <Modal title={`Partager « ${m.d.name} »`} onClose={() => setModal(null)} footer={<><button className={btn} onClick={() => setModal(null)}>Annuler</button><button className={btnP} onClick={() => { save({ ...m.d, vis: m.vis, modified: stampNow() }); setModal(null); }}>Appliquer</button></>}>
      <div className="space-y-1.5">{Object.entries(VIS).map(([k, [n, s]]) => <label key={k} className={`flex items-center gap-2.5 rounded-[5px] border px-2.5 h-10 cursor-pointer ${m.vis === k ? 'border-[var(--app-accent)]' : 'border-border'}`}><input type="radio" name="vis" checked={m.vis === k} onChange={() => setModal({ ...m, vis: k })} className="accent-[var(--app-accent)]" /><span className="text-[12.5px] font-semibold">{n}</span><span className="text-[12px] text-muted-foreground">{s}</span></label>)}</div>
      <div className="text-[11.5px] text-muted-foreground">Le dashboard reste dans Mes dashboards : le partage ne crée aucune copie. Les autres utilisateurs le voient dans Shared dashboards, en lecture seule.</div></Modal>}
    {m?.k === 'export' && <Modal w={560} title={`Exporter « ${m.d.name} » (JSON)`} onClose={() => setModal(null)} footer={<button className={btnP} onClick={() => setModal(null)}>Fermer</button>}><textarea readOnly value={JSON.stringify({ name: m.d.name, desc: m.d.desc, period: m.d.period, refresh: m.d.refresh, widgets: m.d.widgets }, null, 1)} className="w-full h-[260px] rounded-[5px] border border-border p-2 font-mono text-[11.5px] outline-none" onFocus={e => e.target.select()} /></Modal>}
    {m?.k === 'delete' && <Modal title="Supprimer le dashboard" onClose={() => setModal(null)} footer={<><button className={btn} onClick={() => setModal(null)}>Annuler</button><button className="h-[30px] px-3 rounded-[5px] bg-danger text-white text-[12.5px] font-semibold" onClick={() => { delDash(m.d); setModal(null); }}>Supprimer</button></>}><div className="text-[13px]">« {m.d.name} » et ses {m.d.widgets.length} widgets seront supprimés. Cette action ne peut pas être annulée.</div></Modal>}
    {m?.k === 'discard' && <Modal title="Modifications non enregistrées" onClose={() => setModal(null)} footer={<><button className={btn} onClick={() => setModal(null)}>Continuer l'édition</button><button className="h-[30px] px-3 rounded-[5px] bg-danger text-white text-[12.5px] font-semibold" onClick={() => { const keep = everything.some(x => x.id === draft.id); setDraft(null); setCfg(null); setModal(null); if (!keep) setView({ kind: 'cat', cat: 'my' }); }}>Abandonner</button></>}><div className="text-[13px]">Les changements apportés à « {draft?.name} » seront perdus.</div></Modal>}
  </div>;
}
