import { describe, expect, it, vi } from 'vitest';
import { cloneGraph, createGraph, graphColor, graphSeries } from './visual-graph';

describe('Dashboard graph palette', () => {
  it('keeps the serialized keys while using the official palette in both themes', () => {
    const colors = [0, 1, 2, 3, 4, 5].map(index => graphSeries('kpi.sessions.total', index).color);
    expect(colors).toEqual(['kpi-accent', 'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5']);
    expect(colors.map(graphColor)).toEqual([
      'var(--polaris-turquoise)', 'var(--polaris-amber)', 'var(--polaris-violet)',
      'var(--polaris-blue)', 'var(--polaris-green)', 'var(--polaris-slate)',
    ]);
  });

  it('preserves a user-selected custom color', () => {
    expect(graphColor('#123456')).toBe('#123456');
  });
});

it('creates and duplicates graph and series UUIDs without the secure-origin UUID API', () => {
  const original=globalThis.crypto;
  vi.stubGlobal('crypto',{getRandomValues:original.getRandomValues.bind(original)});
  try {
    const graph=createGraph([graphSeries('kpi.sessions.total',0)]);
    const copy=cloneGraph(graph);
    const ids=[graph.id,copy.id,graph.series[0]!.id,copy.series[0]!.id];
    expect(new Set(ids).size).toBe(4);
    for(const id of ids)expect(id).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  } finally { vi.unstubAllGlobals(); }
});
