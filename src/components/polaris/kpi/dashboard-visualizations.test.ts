import { beforeEach, describe, expect, it } from 'vitest';
import type { Dashboard, Widget } from './dashboard-api';
import { forgetVisualizations, keepVisualizations, storeVisualizations, withStoredVisualizations } from './dashboard-visualizations';

const widget = (kpi: string, visualization?: Widget['visualization']): Widget => ({ kpi, title: '', window_s: 3600, step_s: 60, layout: { x: 0, y: 0, w: 6, h: 4 }, ...(visualization ? { visualization } : {}) });
const served = (id: string, widgets: Widget[]): Dashboard => ({ id, name: 'n', description: '', visibility: 'private', owner_role: 'operator', revision: 1, archived: false, created_at_ns: '1', updated_at_ns: '1', widgets });

describe('dashboard chart types kept in this browser', () => {
  beforeEach(() => localStorage.clear());
  it('restores a stored type on the same position and KPI only', () => {
    storeVisualizations('d1', [widget('kpi.sessions.total', 'bar'), widget('kpi.causes.top', 'pie'), widget('kpi.pdu.success_ratio')]);
    const out = withStoredVisualizations(served('d1', [widget('kpi.sessions.total'), widget('kpi.sessions.failed'), widget('kpi.pdu.success_ratio')]));
    expect(out.widgets.map(item => item.visualization)).toEqual(['bar', undefined, undefined]);
  });
  it('a served type wins over the stored one', () => {
    storeVisualizations('d1', [widget('kpi.sessions.total', 'bar')]);
    expect(withStoredVisualizations(served('d1', [widget('kpi.sessions.total', 'card')])).widgets[0]?.visualization).toBe('card');
  });
  it('keeps the source types on the saved dashboard and forgets them on request', () => {
    const out = keepVisualizations(served('d2', [widget('kpi.sessions.total'), widget('kpi.causes.top')]), [widget('kpi.sessions.total', 'card'), widget('kpi.causes.top', 'pie')]);
    expect(out.widgets.map(item => item.visualization)).toEqual(['card', 'pie']);
    expect(withStoredVisualizations(served('d2', [widget('kpi.sessions.total'), widget('kpi.causes.top')])).widgets.map(item => item.visualization)).toEqual(['card', 'pie']);
    forgetVisualizations('d2');
    expect(withStoredVisualizations(served('d2', [widget('kpi.sessions.total')])).widgets[0]?.visualization).toBeUndefined();
  });
  it('stores nothing when every widget is a line chart, and survives corrupt storage', () => {
    storeVisualizations('d3', [widget('kpi.sessions.total', 'line'), widget('kpi.sessions.failed')]);
    expect(localStorage.getItem('polaris.dashboard.visualizations.v1')).toBe('{}');
    localStorage.setItem('polaris.dashboard.visualizations.v1', '[not json');
    expect(withStoredVisualizations(served('d3', [widget('kpi.sessions.total')])).widgets[0]?.visualization).toBeUndefined();
  });
});
