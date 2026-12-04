import React, { useState } from 'react';
import { dashboardsUnavailable } from '@/lib/kpi-availability';

const categories = [
  'Tous les tableaux de bord', 'Favoris', 'Tableaux de bord système', 'Mes tableaux de bord', 'Tableaux de bord partagés',
] as const;
const columns = ['Favori', 'Nom', 'Propriétaire', 'Catégorie', 'Technologie', 'Widgets', 'Dernière modification', 'Actions'];
type Props = { t: (text: string) => string };

export default function DashboardLibrary({ t }: Props) {
  const [selected, setSelected] = useState<(typeof categories)[number]>(categories[0]);
  const [collapsed, setCollapsed] = useState(false);
  return <section className="kpi-workspace">
    <nav className={collapsed ? 'kpi-rail' : 'kpi-panel kpi-library'} aria-label={t('Bibliothèque de dashboards')}>
      <button type="button" className="kpi-control" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}
        aria-label={t(collapsed ? 'Afficher la bibliothèque' : 'Masquer la bibliothèque')}>{collapsed ? '›' : '‹'}</button>
      {!collapsed && categories.map(category => <button key={category} type="button" className="kpi-row"
        aria-current={selected === category ? 'true' : undefined} onClick={() => setSelected(category)}>
        <span>{t(category)}</span><span className="text-muted-foreground" aria-label={t('Nombre indisponible')}>—</span>
      </button>)}
    </nav>
    <div className="kpi-panel kpi-content">
      <h2 className="px-3 py-2 text-sm font-semibold">{t(selected)}</h2>
      <div className="overflow-auto">
        <table className="w-full whitespace-nowrap text-left text-xs" aria-label={t(selected)}>
          <thead className="sticky top-0 bg-surface-2"><tr>{columns.map(column => <th className="px-3 py-2" key={column} scope="col">{t(column)}</th>)}</tr></thead>
          <tbody><tr><td className="px-3 py-4 text-muted-foreground" colSpan={columns.length}><p role="status">{t(dashboardsUnavailable(false) ?? '')}</p></td></tr></tbody>
        </table>
      </div>
    </div>
  </section>;
}
