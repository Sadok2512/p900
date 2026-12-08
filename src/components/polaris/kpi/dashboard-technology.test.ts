import { afterEach, describe, expect, it, vi } from 'vitest';
import { dashboardGet, dashboardWrite, type Dashboard } from './dashboard-api';
import { dashboardTechnology } from './dashboard-technology';

const saved:Dashboard={id:'d1',name:'Report',description:'',visibility:'private',owner_role:'operator',revision:3,archived:false,
  updated_at_ns:'1',created_at_ns:'1',widgets:[]};
const respond=(data:unknown)=>new Response(JSON.stringify({data}),{status:200,headers:{'Content-Type':'application/json'}});

describe('Dashboard technology',()=>{
  afterEach(()=>vi.unstubAllGlobals());

  it('classifies a dashboard as ALL, LTE or NR, with ALL for a missing or unknown value',()=>{
    expect(dashboardTechnology(undefined)).toBe('ALL');
    expect(dashboardTechnology('5G SA')).toBe('ALL');
    expect(dashboardTechnology('ALL')).toBe('ALL');
    expect(dashboardTechnology('LTE')).toBe('LTE');
    expect(dashboardTechnology('NR')).toBe('NR');
  });

  it('saves LTE or NR with the dashboard and never writes the default ALL',async()=>{
    const bodies:Array<Record<string,unknown>>=[];
    vi.stubGlobal('fetch',vi.fn(async(_url:string,options?:RequestInit)=>{
      const body=JSON.parse(String(options?.body)) as Record<string,unknown>;
      bodies.push(body);
      return respond({...saved,...body});
    }));
    const nr=await dashboardWrite({...saved,technology:'NR'},saved);
    expect(bodies[0]?.['visual']).toEqual({technology:'NR'});
    expect(nr.technology).toBe('NR');
    const all=await dashboardWrite({...saved,technology:'ALL'},saved);
    expect(bodies[1]).not.toHaveProperty('visual');
    expect(all.technology).toBeUndefined();
  });

  it('reads an existing dashboard without the property as ALL',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>respond(saved)));
    expect(dashboardTechnology((await dashboardGet('d1')).technology)).toBe('ALL');
  });
});
