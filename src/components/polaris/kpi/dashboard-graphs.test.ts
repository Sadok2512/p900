import { expect, it } from 'vitest';
import { prepareDashboardEdit, validateGraphDraft } from './dashboard-graphs';
import type { Dashboard } from './dashboard-api';
import { createGraph, graphSeries } from './visual-graph';

it('resolves inherited time and aggregation without losing graph overrides or legacy steps', () => {
  const prior=createGraph([graphSeries('kpi.sessions.total',0)]);
  const day={mode:'relative',minutes:1440,zone:'UTC'} as const;
  const widget={kpi:'kpi.sessions.total',title:'',window_s:3600,step_s:300,layout:{x:0,y:0,w:6,h:4}};
  const dashboard:Dashboard={id:'dashboard',name:'Network',description:'',owner_role:'operator',visibility:'private',
    created_at_ns:'0',updated_at_ns:'0',revision:1,archived:false,time_range:day,aggregation:'1d',
    widgets:[{...widget,graph:prior},{...widget,graph:{...prior,time:{mode:'relative',minutes:5,zone:'local'},aggregation:'1h',legacyStep:300}},{...widget,visualization:'bar'}]};
  const edited=prepareDashboardEdit(dashboard);
  expect(edited.time_range).toBeUndefined();
  expect(edited.aggregation).toBeUndefined();
  expect(edited.widgets[0]?.graph).toMatchObject({time:day,aggregation:'1d'});
  expect(edited.widgets[1]?.graph).toMatchObject({time:{mode:'relative',minutes:5,zone:'local'},aggregation:'1h',legacyStep:300});
  expect(edited.widgets[2]?.graph).toMatchObject({time:{mode:'relative',minutes:60,zone:'UTC'},series:[{kind:'bar'}]});
  expect(dashboard.widgets[0]?.graph?.time).toEqual({mode:'global'});
});

it('rejects invalid limits before committing graph changes',()=>{
  const graph=createGraph();
  graph.time={mode:'relative',minutes:60,zone:'UTC'};
  graph.aggregation='15m';
  graph.axes.left.min=100;
  graph.axes.left.max=10;
  expect(validateGraphDraft(graph,Date.now())).toMatch(/limites/);
});

it('rejects sub-minute bounds for a dimensioned chart',()=>{
  const graph=createGraph();
  graph.dimensions=['cause','cell_id'];
  graph.time={mode:'absolute',from:'2026-01-01T10:00:15.000Z',to:'2026-01-01T11:00:00.000Z',zone:'UTC'};
  graph.aggregation='15m';
  expect(validateGraphDraft(graph,Date.parse('2026-01-02T00:00:00Z'))).toMatch(/minute entière/);
});
