import { describe, expect, it } from 'vitest';
import { analyzerAtLeast, equalSavedFilter, savedQueryFilter, serverQueryDraft } from './saved-query-api';
import { redact, redactScreenTree } from './polaris-api/client';
import { screenIdentityValue } from './polaris-api/identities';
import { normalizeIeTree } from './polaris-ui/ie-tree';

describe('Analyzer 2.59 Web contract', () => {
  it('gates saved queries and KPI value limits independently', () => {
    expect(analyzerAtLeast('2.58.2',58,3)).toBe(false);
    expect(analyzerAtLeast('2.58.3-r1',58,3)).toBe(true);
    expect(analyzerAtLeast('2.58.3',59,0)).toBe(false);
    expect(analyzerAtLeast('2.59.2',59,0)).toBe(true);
  });

  it('preserves filter semantics across server save and reopen', () => {
    const filter={criteria:[{message:'TestMessage',protocol:'NGAP',interface:'N2',param_path:'cause',op:'in',values:['one','two']}],
      combinator:'or',technologies:['LTE','5G SA'],network_elements:['AMF'],dataset_kinds:['replay'],
      time_window:{from:'1796558400000000000',to:'1796559300000000000'}};
    expect(equalSavedFilter(savedQueryFilter(serverQueryDraft(filter),filter),filter)).toBe(true);
    expect(()=>savedQueryFilter({conds:[['IMSI','masqué']]})).toThrow();
  });

  it('accepts explicit identity annotations only in the screen pipeline', () => {
    const pseudonym='psn-'+'a'.repeat(32);
    const cleartext='001010000000201';
    const nodes=[{name:'IMSI',value:pseudonym,cleartext},{name:'Unknown',value:'non-identity',cleartext}];
    const screen=normalizeIeTree(redactScreenTree(nodes));
    expect(screen).toMatchObject({IMSI:{__display:cleartext,__raw:pseudonym},Unknown:'non-identity'});
    expect(JSON.stringify(redact(nodes)).includes(cleartext)).toBe(false);
    expect(screenIdentityValue({imsi:pseudonym,imsi_cleartext:cleartext},'subscriber')).toBe(cleartext);
    expect(screenIdentityValue({imsi:cleartext},'subscriber')).toBeNull();
  });
});
