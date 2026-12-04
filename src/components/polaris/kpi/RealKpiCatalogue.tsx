import React, { useState, type PointerEvent } from 'react';
import { healthKpi, useResource } from '@/lib/polaris-api';
import type { Metrics, Safety } from '@/lib/polaris-api/types';
import NetworkKpiView from './NetworkKpiView';
import { NETWORK_KPIS } from './network-kpis';

type Definition = { id: string; name: string; group: string; unit: string; definition?: string; definitionEn?: string; en?: string; num?: string; den?: string; dedup?: string; inv?: string; ver?: string; src?: string; dims?: string };
type Props = { t: (text:string) => string; english: boolean; admin: boolean; definitions: Definition[] };
const systemGroups = ['Réseau', 'LTE', '5G NSA', '5G SA', 'User Plane'];
const favoriteKey = 'polaris-kpi-real-favorites';

function resize(event: PointerEvent<HTMLDivElement>, width: number, direction: number, setWidth: (value: number) => void) {
  event.preventDefault();
  const start = event.clientX;
  const handle = event.currentTarget;
  handle.setPointerCapture(event.pointerId);
  const move = (next: globalThis.PointerEvent) => setWidth(Math.min(460, Math.max(220, width + direction * (next.clientX - start))));
  handle.addEventListener('pointermove', move);
  handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', move), { once: true });
}

export default function RealKpiCatalogue({ t, english, admin, definitions }: Props) {
  const [search, setSearch] = useState('');
  const [technology, setTechnology] = useState('');
  const [owner, setOwner] = useState('');
  const [category, setCategory] = useState('');
  const [selected, setSelected] = useState(NETWORK_KPIS[0].id as string);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [leftWidth, setLeftWidth] = useState(280);
  const [rightWidth, setRightWidth] = useState(300);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(favoriteKey) ?? '[]');
      return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
    } catch { return []; }
  });
  const groups = admin ? [...systemGroups, 'Probe Health'] : systemGroups;
  const health = admin ? definitions.filter(item => item.id.startsWith('kpi.probe.')).map(item => ({ ...item, group: 'Probe Health' })) : [];
  const all: readonly Definition[] = [...NETWORK_KPIS, ...health];
  const kpi: Definition = all.find(item => item.id === selected) ?? NETWORK_KPIS[0];
  const probe = kpi.group === 'Probe Health';
  const metrics = useResource<Metrics>('/metrics', {}, probe && kpi.id !== 'kpi.probe.disk', false);
  const storage = useResource<Safety>('/storage/safety', {}, probe && kpi.id === 'kpi.probe.disk', false);
  const metric = kpi.id === 'kpi.probe.disk' ? storage : metrics;
  const value = probe ? healthKpi(kpi.id, metrics.data?.data, storage.data?.data) : null;
  const name = (item: Definition) => english && item.en ? item.en : t(item.name);
  const favorite = favorites.includes(kpi.id);
  const filtered = all.filter(item => name(item).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
    && (!technology || item.group === technology) && (!owner || owner === 'system') && (!category || item.group === category));
  const rows = (items: readonly Definition[]) => items.map(item => <button type="button" className="kpi-row" key={item.id}
    aria-current={item.id === kpi.id ? 'true' : undefined} title={name(item)} onClick={() => setSelected(item.id)}>
    <span>{name(item)}</span>{favorites.includes(item.id) && <span className="kpi-technical" aria-hidden="true">★</span>}
  </button>);
  const toggleFavorite = () => {
    const next = favorite ? favorites.filter(id => id !== kpi.id) : [...favorites, kpi.id];
    setFavorites(next);
    try { localStorage.setItem(favoriteKey, JSON.stringify(next)); } catch {}
  };
  const fields: [string, string | undefined][] = [
    ['Description', english ? kpi.definitionEn ?? kpi.definition : kpi.definition], ['Numérateur', kpi.num], ['Dénominateur', kpi.den],
    ['Événements sources', kpi.src], ['Technologie', ['LTE', '5G SA'].includes(kpi.group) ? kpi.group : undefined],
    ['Dimensions', kpi.dims], ['Unité', kpi.unit], ['Règle de déduplication', kpi.dedup], ['Invariant', kpi.inv],
    ['Propriétaire', t('Système')], ['Bibliothèque', t('KPI système')], ['Identifiant', kpi.id], ['Version', kpi.ver],
  ];
  return <section className="kpi-workspace">
    {leftOpen ? <aside className="kpi-panel kpi-side" style={{ width: leftWidth }} aria-label={t('Catalogue KPI')}>
      <div className="kpi-filter-grid">
        <input aria-label={t('Rechercher un KPI')} placeholder={t('Rechercher un KPI…')} value={search} onChange={event => setSearch(event.target.value)} />
        <button type="button" className="kpi-control" aria-label={t('Masquer le catalogue')} onClick={() => setLeftOpen(false)}>‹</button>
        <select aria-label={t('Technologie')} value={technology} onChange={event => setTechnology(event.target.value)}>
          <option value="">{t('Toutes technologies')}</option>{['LTE', '5G NSA', '5G SA'].map(group => <option key={group}>{group}</option>)}
        </select>
        <select aria-label={t('Propriétaire')} value={owner} onChange={event => setOwner(event.target.value)}>
          <option value="">{t('Tous propriétaires')}</option><option value="system">{t('Système')}</option><option value="mine">{t('Personnel')}</option><option value="shared">{t('Partagé')}</option>
        </select>
        <select aria-label={t('Catégorie')} value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">{t('Toutes catégories')}</option>{groups.map(group => <option value={group} key={group}>{t(group)}</option>)}
        </select>
      </div>
      <details open><summary>{t('KPI système')} <span>{filtered.length}</span></summary>
        {groups.map(group => {
          const items = filtered.filter(item => item.group === group);
          return <details key={group} open={group === 'Réseau' || group === '5G SA'}><summary>{t(group)} <span>{items.length}</span></summary>{rows(items)}</details>;
        })}
      </details>
      <details><summary>{t('Mes KPI')} <span>0</span></summary><details><summary>{t('KPI personnels')} <span>0</span></summary></details><details><summary>{t('Brouillons')} <span>0</span></summary></details></details>
      <details><summary>{t('KPI partagés')} <span>0</span></summary><details><summary>{t('KPI en partage')} <span>0</span></summary></details><details><summary>{t('KPI d’équipe')} <span>0</span></summary></details></details>
      <details><summary>{t('Favoris')} <span>{filtered.filter(item => favorites.includes(item.id)).length}</span></summary>{rows(filtered.filter(item => favorites.includes(item.id)))}</details>
    </aside> : <button type="button" className="kpi-control" aria-label={t('Afficher le catalogue')} onClick={() => setLeftOpen(true)}>›</button>}
    {leftOpen && <div className="kpi-resize" onPointerDown={event => resize(event, leftWidth, 1, setLeftWidth)} />}
    <div className="kpi-panel kpi-content">
      <header className="kpi-heading"><h2>{name(kpi)}</h2><span className="text-xs text-muted-foreground">{t('Système')}</span>
        <button type="button" className="kpi-control ml-auto" aria-pressed={favorite} onClick={toggleFavorite}>{favorite ? '★' : '☆'} {t('Favori')}</button>
        <button type="button" className="kpi-control" aria-expanded={rightOpen} onClick={() => setRightOpen(!rightOpen)}>{t('Fiche KPI')}</button>
      </header>
      {probe ? <div className="px-4 py-3" role="status">{value != null
        ? <p className="kpi-technical text-2xl font-semibold tabular-nums">{Number(value).toFixed(kpi.unit === '%' ? 1 : 0)} {kpi.unit === 'count' ? '' : kpi.unit}</p>
        : metric.isPending ? t('Chargement du KPI…') : metric.isError ? t('Source de supervision indisponible') : t('Mesure indisponible')}</div>
        : <NetworkKpiView key={kpi.id} id={kpi.id} t={t} english={english} />}
    </div>
    {rightOpen && <><div className="kpi-resize" onPointerDown={event => resize(event, rightWidth, -1, setRightWidth)} />
      <aside className="kpi-panel kpi-side" style={{ width: rightWidth }} aria-label={t('Fiche KPI')}>
        <h3 className="kpi-heading font-semibold">{t('Fiche KPI')}</h3>
        <dl className="kpi-definition"><dt>{t('Nom')}</dt><dd>{name(kpi)}</dd>
          {fields.filter(([, field]) => field != null && field !== '').map(([label, field]) => <React.Fragment key={label}><dt>{t(label)}</dt><dd>{field}</dd></React.Fragment>)}
        </dl>
      </aside></>}
  </section>;
}
