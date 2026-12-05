import { afterEach, describe,expect,it,vi } from 'vitest';
import { dashboardGraphTime, legacyWidgetTime, requiresAdvancedTime, widgetTime } from './dashboard-time';
import { dashboardWrite, type Widget } from './dashboard-api';
import type { TimeRange } from './time-range';

const global:TimeRange={mode:'relative',minutes:15,zone:'UTC'};
const custom:TimeRange={mode:'absolute',from:'2026-12-04T10:00:00.000Z',to:'2026-12-04T11:00:00.000Z',zone:'UTC'};
const widget:Widget={kpi:'kpi.sessions.total',title:'',window_s:3600,step_s:60,layout:{x:0,y:0,w:6,h:4}};
afterEach(()=>vi.unstubAllGlobals());
describe('dashboard temporal compatibility',()=>{
  it('preserves legacy saved per-graph windows',()=>{expect(widgetTime(widget)).toEqual({mode:'relative',minutes:60,zone:'UTC'});expect(dashboardGraphTime(widget,global)).toEqual({mode:'relative',minutes:60,zone:'UTC'});});
  it('global changes affect inherited graphs but never custom overrides',()=>{const changed:TimeRange={mode:'relative',minutes:30,zone:'UTC'};expect(dashboardGraphTime({...widget,time_range:{mode:'global'}},changed)).toEqual(changed);expect(dashboardGraphTime({...widget,time_range:custom},changed)).toEqual(custom);});
  it('duplicating a graph preserves its exact time configuration',()=>{const original={...widget,time_range:custom};const duplicate={...original,layout:{x:6,y:0,w:6,h:4}};expect(duplicate.time_range).toEqual(custom);expect(dashboardGraphTime(duplicate,global)).toEqual(custom);});
  it('saves custom relative UTC periods using the existing server fields',()=>{
    const relative:TimeRange={mode:'relative',minutes:30,zone:'UTC'};
    const configured={...widget,time_range:relative};
    expect(requiresAdvancedTime({widgets:[configured]})).toBe(false);
    expect(legacyWidgetTime(configured)).toEqual({window_s:1800,step_s:60});
    expect(widgetTime({...widget,...legacyWidgetTime(configured)})).toEqual(relative);
  });
  it('does not silently discard unsupported advanced settings on save',()=>{
    const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
    expect(()=>dashboardWrite({name:'Test',description:'',visibility:'private',time_range:global,widgets:[{...widget,time_range:custom}]})).toThrow('Le serveur ne permet pas encore');
    expect(fetcher).not.toHaveBeenCalled();
    expect(requiresAdvancedTime({widgets:[widget]})).toBe(false);
    expect(requiresAdvancedTime({widgets:[{...widget,time_range:{mode:'global'}}]})).toBe(true);
  });
  it('preserves existing graph granularity when the chosen period remains compatible',()=>{
    expect(legacyWidgetTime({...widget,step_s:300,time_range:{mode:'relative',minutes:30,zone:'UTC'}})).toEqual({window_s:1800,step_s:300});
  });
  it('adapts granularity for thirty days without changing the requested period',()=>{
    expect(legacyWidgetTime({...widget,time_range:{mode:'relative',minutes:43200,zone:'UTC'}})).toEqual({window_s:2592000,step_s:7200});
  });
});