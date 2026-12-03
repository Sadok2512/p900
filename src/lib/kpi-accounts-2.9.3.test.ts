// 2.9.3 (cœur OIRAN-POLARIS #13 7394347496 §3 et §4) — second commit de Sadok :
// comptes fictifs limités au mode Démo, tableaux de bord sans API désactivés en
// mode réel, couleurs des séries en jetons du dépôt.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { realLibraryUser } from './library-user';
import { dashboardsUnavailable } from './kpi-availability';

describe('2.9.3 — utilisateur réel de la bibliothèque', () => {
  it('takes the role from /auth/me, read-only, with no demo account and no invented identity', () => {
    expect(realLibraryUser({ role: 'operator' })).toEqual({ id: 'me', name: 'Utilisateur connecté', role: 'Rôle : operator', initials: 'OP' });
    expect(realLibraryUser(undefined)).toMatchObject({ id: 'me', role: 'Rôle : inconnu' });
    expect(['u1', 'u2', 'u3']).not.toContain(realLibraryUser({ role: 'viewer' }).id);
  });
});

describe('2.9.3 — tableaux de bord sans API réelle', () => {
  it('disables the dashboards in real mode with a clear reason, keeps them in Demo', () => {
    expect(dashboardsUnavailable(false)).toBe('Non disponible : l’Analyzer n’a pas encore d’API de tableaux de bord');
    expect(dashboardsUnavailable(true)).toBeNull();
  });
  it('draws dashboard series with the repository colour tokens, never a hard-coded colour', () => {
    const source = readFileSync('src/components/polaris/kpi/Dashboards.jsx', 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{6}\b/);
    expect(source).toContain('var(--chart-1)');
  });
});
