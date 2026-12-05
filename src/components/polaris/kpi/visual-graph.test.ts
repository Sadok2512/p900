import { describe, expect, it } from 'vitest';
import { graphColor, graphSeries } from './visual-graph';

describe('Dashboard graph palette', () => {
  it('stores theme tokens and resolves them at render time', () => {
    const colors = [0, 1, 2, 3, 4, 5].map(index => graphSeries('kpi.sessions.total', index).color);
    expect(colors).toEqual(['kpi-accent', 'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5']);
    expect(colors.map(graphColor)).toEqual(colors.map(token => `var(--${token})`));
  });

  it('preserves a user-selected custom color', () => {
    expect(graphColor('#123456')).toBe('#123456');
  });
});
