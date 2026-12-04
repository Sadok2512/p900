import { describe, expect, it } from 'vitest';
import { observedProcedures } from './live-procedures';
describe('Observed Live procedure states',()=>{
  it('does not call a request successful',()=>{
    expect(observedProcedures([{proc:'Registration',kind:'start',name:'Registration Request'}])[0]?.status).toBe('En cours');
  });
  it('does not call missing outcome a failure',()=>{
    expect(observedProcedures([{proc:'Registration',kind:'end',name:'Registration Response'}])[0]?.status).toBe('Incomplète');
  });
  it('requires an explicit successful end',()=>{
    expect(observedProcedures([{proc:'Registration',kind:'end',res:'Success'}])[0]?.status).toBe('Succès');
  });
  it('retains a confirmed failure and served cause',()=>{
    const p=observedProcedures([{proc:'PDU',kind:'start'},{proc:'PDU',res:'Failure',cause:'27'},{proc:'PDU',kind:'end'}])[0];
    expect(p?.status).toBe('Échec');expect(p?.cause).toBe('27');
  });
  it('preserves concurrent procedures and message order',()=>{
    const result=observedProcedures([{proc:'Registration',kind:'start',seq:1},{proc:'PDU',kind:'start',seq:2},{proc:'Registration',seq:3}]);
    expect(result.map(p=>p.messages.map(m=>m.seq))).toEqual([[1,3],[2]]);
  });
});