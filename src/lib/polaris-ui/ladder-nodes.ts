// One order for the observed endpoints in Analyzer and Live. Keep split
// functions and numbered instances as separate columns.
const roles = [
  'UE|NR-?UE|SRSUE',
  'GNB|NG-?RAN|RAN',
  'ENB|SRSENB',
  'AMF','MME','SMF','UPF','HSS',
  'SGW-?C','SGW(?:-?U)?','PGW-?C','PGW(?:-?U)?','PCRF',
  'AUSF','UDM','UDR','PCF','BSF','NRF','NSSF',
  'DN|INTERNET|DATA ?NETWORK',
  'P-?CSCF','I-?CSCF','S-?CSCF','AS',
].map(role=>new RegExp(`^(?:${role})(?:$|[\\s_.:/#-]|\\d)`,'i'));
const stableNames=new Intl.Collator('en',{numeric:true});

export function ladderNodeRank(name:string):number {
  const clean=name.trim();
  if (clean==='Inconnu') return roles.length+1;
  const rank=roles.findIndex(role=>role.test(clean));
  return rank===-1?roles.length:rank;
}

export function orderLadderNodes(nodes:readonly string[]):string[] {
  return [...new Set(nodes)]
    .map(name=>({name,rank:ladderNodeRank(name)}))
    .sort((a,b)=>a.rank-b.rank||stableNames.compare(a.name,b.name)||(a.name<b.name?-1:a.name>b.name?1:0))
    .map(({name})=>name);
}
