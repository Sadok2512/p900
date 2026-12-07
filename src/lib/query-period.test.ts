import { describe, expect, it } from 'vitest';
import { filterBody, querySupport } from './polaris-api/adapters';

describe('query periods and criteria', () => {
  const ms = Date.parse('2026-08-31T12:15:00Z');
  const ns = (value: string) => String(BigInt(Date.parse(value)) * 1_000_000n);

  it('evaluates a six-month period at execution and clamps to the shorter month', () => {
    expect(filterBody({conds:[], period:'6 mois',timeAnchorMs:ms})['time_window']).toEqual({
      from:ns('2026-02-28T12:15:00Z'),to:ns('2026-08-31T12:15:00Z'),
    });
  });
  it('preserves the stored scenario scope and does not apply the relative period', () => {
    expect(filterBody({conds:[],periodMode:'run',scope:'scenario-test',period:'30 j',timeAnchorMs:ms})).toEqual({run_id:'scenario-test'});
  });
  it('keeps message existence and an explicit all-values selection distinct on the wire', () => {
    const message = ['Message','InitialUEMessage','=','N2','Message','','NGAP',''];
    const values = ['Paramètre','InitialUEMessage','dans','N2','Paramètre','Cause','NGAP','0 | 1','all'];
    expect(filterBody({conds:[message]})['criteria']).toEqual([{message:'InitialUEMessage',interface:'N2',protocol:'NGAP',op:'eq'}]);
    expect(filterBody({conds:[values]})['criteria']).toEqual([{message:'InitialUEMessage',interface:'N2',protocol:'NGAP',param_path:'Cause',op:'in',values:['0','1']}]);
    expect(querySupport({conds:[['Paramètre','InitialUEMessage','=','N2','Paramètre','Cause','NGAP','','pending']]},false)).toBeTruthy();
  });
});
