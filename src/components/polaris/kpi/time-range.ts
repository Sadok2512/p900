export type TimeZone = 'UTC' | 'local';
export type TimeRange = {mode:'relative';minutes:number;zone:TimeZone} | {mode:'absolute';from:string;to:string;zone:TimeZone};
export type GraphTimeRange = {mode:'global'} | TimeRange;
export type TimeBounds = {from:number;to:number};
export type Retention = {from?:number;to?:number};

export const QUICK_RANGES = [1,5,15,30,60,180,360,720,1440,10080,43200] as const;
export const DEFAULT_TIME_RANGE:TimeRange = {mode:'relative',minutes:15,zone:'UTC'};
export const DEFAULT_GRAPH_TIME:GraphTimeRange = {mode:'global'};

export function timeBounds(range:TimeRange,now:number):TimeBounds {
  if(range.mode==='absolute') return {from:Date.parse(range.from),to:Date.parse(range.to)};
  const to=Math.floor(now/1000)*1000;
  return {from:to-range.minutes*60_000,to};
}
/** Grouped KPI series require whole-minute bounds; flooring both ends keeps the window length. */
export function minuteAlignedBounds(bounds:TimeBounds):TimeBounds {
  const minute=(value:number)=>Math.floor(value/60_000)*60_000;
  return {from:minute(bounds.from),to:minute(bounds.to)};
}
export function rangeValidation(range:TimeRange,now:number,retention?:Retention):'invalid'|'order'|'retention'|null {
  const {from,to}=timeBounds(range,now);
  if(!Number.isFinite(from)||!Number.isFinite(to)||range.mode==='relative'&&(!Number.isFinite(range.minutes)||range.minutes<=0))return 'invalid';
  if(from>=to)return 'order';
  if(retention&&(retention.from!=null&&from<retention.from||retention.to!=null&&to>retention.to))return 'retention';
  return null;
}
/** Keep explicit series requests within the Analyzer's fixed-step limits. */
export function boundedKpiStep(bounds:TimeBounds,requested:number):number {
  const minimum=Math.max(60,Math.ceil((bounds.to-bounds.from)/500_000));
  const step=Math.max(60,Math.ceil(requested));
  if(step>=minimum)return step;
  return [60,300,900,1800,3600,7200,21600,86400].find(candidate=>candidate>=minimum)
    ??Math.ceil(minimum/86400)*86400;
}

export function adjustedKpiStepLabel(step:number,english=false):string {
  const unit=step%3600===0?'h':step%60===0?'min':'s';
  const value=step/(unit==='h'?3600:unit==='min'?60:1);
  return english?`Step adjusted to ${value} ${unit}`:`Pas ajusté à ${value} ${unit}`;
}

/** Stay below the lab's bucket ceiling without changing the requested interval. */
export function rangeStep(bounds:TimeBounds):number {
  const seconds=(bounds.to-bounds.from)/1000;
  return [60,300,1800,7200,21600,86400].find(step=>seconds/step<=500)??Math.ceil(seconds/500/86400)*86400;
}
export function timeRequest(range:TimeRange,now:number,step?:number) {
  const bounds=timeBounds(range,now);
  if(rangeValidation(range,now))throw new Error('Invalid KPI time range');
  return {from:String(BigInt(Math.round(bounds.from))*1_000_000n),to:String(BigInt(Math.round(bounds.to))*1_000_000n),step:step===undefined?rangeStep(bounds):boundedKpiStep(bounds,step)};
}
export function effectiveRange(global:TimeRange,individual?:GraphTimeRange):TimeRange {
  return individual&&individual.mode!=='global'?individual:global;
}
export function shiftRange(range:TimeRange,now:number,direction:-1|1):TimeRange {
  const {from,to}=timeBounds(range,now),shift=(to-from)*direction;
  return {mode:'absolute',from:new Date(from+shift).toISOString(),to:new Date(to+shift).toISOString(),zone:range.zone};
}
export function zoomRange(from:number,to:number,zone:TimeZone):TimeRange|null {
  if(!Number.isFinite(from)||!Number.isFinite(to)||from===to)return null;
  return {mode:'absolute',from:new Date(Math.min(from,to)).toISOString(),to:new Date(Math.max(from,to)).toISOString(),zone};
}
export function canAutoRefresh(range:TimeRange):boolean {return range.mode==='relative';}
const pad=(value:number)=>String(value).padStart(2,'0');
export function wallFields(ms:number,zone:TimeZone) {
  const d=new Date(ms),utc=zone==='UTC';
  return {date:`${utc?d.getUTCFullYear():d.getFullYear()}-${pad(utc?d.getUTCMonth()+1:d.getMonth()+1)}-${pad(utc?d.getUTCDate():d.getDate())}`,
    time:`${pad(utc?d.getUTCHours():d.getHours())}:${pad(utc?d.getUTCMinutes():d.getMinutes())}:${pad(utc?d.getUTCSeconds():d.getSeconds())}`};
}
export function wallTimestamp(date:string,time:string,zone:TimeZone):string|null {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}:\d{2}$/.test(time))return null;
  const ms=Date.parse(`${date}T${time}${zone==='UTC'?'Z':''}`);
  if(!Number.isFinite(ms))return null;
  const normalized=wallFields(ms,zone);
  return normalized.date===date&&normalized.time===time?new Date(ms).toISOString():null;
}
export function zoneLabel(zone:TimeZone):string {return zone==='UTC'?'UTC':Intl.DateTimeFormat().resolvedOptions().timeZone;}
export function formatTimestamp(ms:number,zone:TimeZone,english=false):string {
  return new Intl.DateTimeFormat(english?'en-GB':'fr-FR',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',...(zone==='UTC'?{timeZone:'UTC'}:{})}).format(ms);
}
export function relativeLabel(minutes:number,english=false):string {
  const value=minutes>=1440?minutes/1440:minutes>=60?minutes/60:minutes;
  const unit=minutes>=1440?(english?'day':'jour'):minutes>=60?(english?'hour':'heure'):'minute';
  return english?`Last ${value} ${unit}${value===1?'':'s'}`:`${value===1?(minutes>=1440?'Dernier':'Dernière'):(minutes>=1440?'Derniers':'Dernières')} ${value} ${unit}${value===1?'':'s'}`;
}
export function rangeLabel(range:TimeRange,english=false):string {
  return range.mode==='relative'?relativeLabel(range.minutes,english):`${formatTimestamp(Date.parse(range.from),range.zone,english)} → ${formatTimestamp(Date.parse(range.to),range.zone,english)}`;
}
export function retentionFrom(value:unknown):Retention|undefined {
  if(!value||typeof value!=='object')return undefined;
  const record=value as Record<string,unknown>;
  const parse=(raw:unknown)=>typeof raw==='string'&&/^\d+$/.test(raw)&&Number.isFinite(Number(raw)/1e6)?Number(raw)/1e6:undefined;
  const from=parse(record['from_ns']),to=parse(record['to_ns']);
  return from==null&&to==null?undefined:{...(from==null?{}:{from}),...(to==null?{}:{to})};
}