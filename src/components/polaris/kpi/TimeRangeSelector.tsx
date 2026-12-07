import { QUERY_PERIODS, queryPeriodStart } from '@/lib/query-period';
import { useEffect, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock3, RotateCcw } from 'lucide-react';
import { enGB, fr } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DEFAULT_TIME_RANGE, QUICK_RANGES, formatTimestamp, rangeLabel, rangeValidation, relativeLabel, zoneLabel, shiftRange, timeBounds, wallFields, wallTimestamp, type Retention, type TimeRange } from './time-range';
import { AGGREGATIONS, DEFAULT_AGGREGATION, aggregationLabel, type TemporalAggregation } from './temporal-aggregation';
import './time-range.css';

type Props={onDraftValidity?:(valid:boolean)=>void;sessionSearch?:boolean;inline?:boolean;value:TimeRange;onChange:(range:TimeRange,aggregation:TemporalAggregation)=>void;aggregation?:TemporalAggregation;english?:boolean;now:number;retention?:Retention;label?:string;triggerText?:string|undefined};
type Fields={date:string;time:string};

function DateField({label,value,onChange,english}:{label:string;value:string;onChange:(value:string)=>void;english:boolean}) {
  const [open,setOpen]=useState(false);
  const parsed=wallTimestamp(value,'12:00:00','local');
  const selected=parsed?new Date(parsed):undefined;
  return <div className="kpi-time-date-line"><input type="text" inputMode="numeric" autoComplete="off" placeholder="YYYY-MM-DD" className="kpi-time-input" aria-label={label} value={value} onChange={event=>onChange(event.target.value)}/>
    <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><Button variant="ghost" type="button" size="icon" aria-label={`${english?'Calendar':'Calendrier'} · ${label}`} title={`${english?'Calendar':'Calendrier'} · ${label}`}><CalendarDays/></Button></PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} className="kpi-module kpi-time-calendar pointer-events-auto"><Calendar mode="single" locale={english?enGB:fr} {...(selected?{selected,defaultMonth:selected}:{})} onSelect={date=>{if(date){onChange(wallFields(date.getTime(),'local').date);setOpen(false);}}} className="p-3 pointer-events-auto"/></PopoverContent>
    </Popover>
  </div>;
}

export default function TimeRangeSelector({value,onChange,english=false,now,retention,label,triggerText,aggregation=DEFAULT_AGGREGATION,inline=false,sessionSearch=false,onDraftValidity}:Props) {
  const L=(fr:string,en:string)=>english?en:fr;
  const [open,setOpen]=useState(false);
  const [draft,setDraft]=useState<TimeRange>(value);
  const [start,setStart]=useState<Fields>(()=>wallFields(timeBounds(value,now).from,value.zone));
  const [end,setEnd]=useState<Fields>(()=>wallFields(timeBounds(value,now).to,value.zone));
  const [draftAggregation,setDraftAggregation]=useState(aggregation);
  const [custom,setCustom]=useState(value.mode==='absolute');
  const zone=draft.zone;
  const snapshot=(range:TimeRange)=>{
    const bounds=timeBounds(range,now);
    if(sessionSearch&&range.mode==='relative'&&range.minutes===QUERY_PERIODS['6 mois'][0])bounds.from=queryPeriodStart('6 mois',bounds.to)??bounds.from;
    setDraft(range);setStart(wallFields(bounds.from,range.zone));setEnd(wallFields(bounds.to,range.zone));setCustom(range.mode==='absolute');
  };
  const from=wallTimestamp(start.date,start.time,zone),to=wallTimestamp(end.date,end.time,zone);
  const candidate:TimeRange|null=custom?(from&&to?{mode:'absolute',from,to,zone}:null):draft;
  const validation=candidate?rangeValidation(candidate,now,retention):'invalid';
  const message=validation==='order'?L('Le début doit précéder la fin.','Start must precede end.'):validation==='retention'?L('Période hors de l’historique disponible.','Range outside available history.'):validation==='invalid'?L('Date ou heure invalide (HH:mm:ss).','Invalid date or time (HH:mm:ss).'):'';
  const draftKey=JSON.stringify(candidate);
  useEffect(()=>{
    if(!onDraftValidity)return;
    onDraftValidity(!validation);
    if(candidate&&!validation&&(draftKey!==JSON.stringify(value)||draftAggregation!==aggregation))onChange(candidate,draftAggregation);
  },[draftKey,draftAggregation,validation]);
  const queryOptions=Object.values(QUERY_PERIODS);
  const selectedLabel=sessionSearch&&value.mode==='relative'
    ? queryOptions.find(option=>option[0]===value.minutes)?.[english?2:1]??rangeLabel(value,english)
    : rangeLabel(value,english);
  const choices=sessionSearch?queryOptions.map(option=>[option[0],option[english?2:1]] as const)
    : QUICK_RANGES.map(minutes=>[minutes,relativeLabel(minutes,english)] as const);
  const quick=<div className="kpi-time-quick" aria-label={L('Périodes rapides','Quick ranges')}>{choices.map(([minutes,text])=><Button variant="ghost" type="button" key={minutes} aria-pressed={!custom&&draft.mode==='relative'&&draft.minutes===minutes} onClick={()=>snapshot({mode:'relative',minutes,zone})}>{text}</Button>)}</div>;
  const fields=<> <div className={sessionSearch?"kpi-time-body kpi-time-body-session":"kpi-time-body"}>
        {!sessionSearch&&quick}
        <div className="kpi-time-custom">
          <div className="kpi-time-modes" role="group" aria-label={L('Mode de période','Time range mode')}><Button variant="ghost" type="button" aria-pressed={!custom} onClick={()=>{setCustom(false);if(draft.mode==='absolute')setDraft({...DEFAULT_TIME_RANGE,zone});}}><Clock3/>{L('Relative','Relative')}</Button><Button variant="ghost" type="button" aria-pressed={custom} onClick={()=>setCustom(true)}><CalendarDays/>{L('Absolue','Absolute')}</Button></div>
          {sessionSearch&&!custom&&quick}
          {sessionSearch&&custom&&<p className="text-xs text-muted-foreground">{L("Fuseau horaire","Time zone")} · {zoneLabel(zone)}</p>}
          {custom&&<div className="kpi-time-fields">
            <label><span>{L('Date de début','Start date')}</span><DateField label={L('Date de début','Start date')} value={start.date} english={english} onChange={date=>{setStart({...start,date});setCustom(true);}}/></label>
            <label><span>{L('Heure de début','Start time')}</span><div className="kpi-time-date-line"><input type="text" inputMode="numeric" autoComplete="off" placeholder="HH:mm:ss" className="kpi-time-input" aria-label={L('Heure de début','Start time')} value={start.time} onChange={event=>{setStart({...start,time:event.target.value});setCustom(true);}}/><Clock3 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/></div></label>
            <label><span>{L('Date de fin','End date')}</span><DateField label={L('Date de fin','End date')} value={end.date} english={english} onChange={date=>{setEnd({...end,date});setCustom(true);}}/></label>
            <label><span>{L('Heure de fin','End time')}</span><div className="kpi-time-date-line"><input type="text" inputMode="numeric" autoComplete="off" placeholder="HH:mm:ss" className="kpi-time-input" aria-label={L('Heure de fin','End time')} value={end.time} onChange={event=>{setEnd({...end,time:event.target.value});setCustom(true);}}/><Clock3 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/></div></label>
          </div>}
          {!sessionSearch&&<AggregationControl value={draftAggregation} onChange={setDraftAggregation} english={english}/>}
          {message&&<p role="alert" className="text-xs text-danger">{message}</p>}
        </div>
      </div>
      {!onDraftValidity&&<footer className="kpi-time-footer"><Button variant="ghost" type="button" className="kpi-control" onClick={()=>{snapshot({...DEFAULT_TIME_RANGE,zone});setDraftAggregation(DEFAULT_AGGREGATION);}}><RotateCcw/>{L('Réinitialiser','Reset')}</Button>{!inline&&<Button variant="ghost" type="button" className="kpi-control" onClick={()=>setOpen(false)}>{L('Annuler','Cancel')}</Button>}<Button variant="ghost" type="button" className="kpi-control kpi-time-apply" disabled={!!validation} onClick={()=>{if(candidate&&!validation){onChange(candidate,draftAggregation);setOpen(false);}}}>{sessionSearch?L('Choisir la période','Select range'):L('Appliquer','Apply')}</Button></footer>}
  </>;
  if(inline)return <div className="visual-time-fields">{fields}</div>;
  return <Popover open={open} onOpenChange={next=>{if(next){snapshot(value);setDraftAggregation(aggregation);}setOpen(next);}}>
    <PopoverTrigger asChild><Button variant="ghost" type="button" className="kpi-control kpi-time-trigger" aria-label={label??L('Période','Time range')} title={selectedLabel}>{value.mode==='absolute'?<CalendarDays/>:<Clock3/>}<span>{triggerText??selectedLabel}{!sessionSearch&&` · ${aggregationLabel(aggregation)}`}</span><ChevronDown className="size-3.5"/></Button></PopoverTrigger>
    <PopoverContent align="start" side="bottom" collisionPadding={12} className="kpi-module kpi-time-popover pointer-events-auto" aria-label={L('Sélection de période','Time range selection')}>
      {fields}
    </PopoverContent>
  </Popover>;
}

export function TimeNavigation({range,now,onChange,onReset,english=false}:{range:TimeRange;now:number;onChange:(value:TimeRange)=>void;onReset:()=>void;english?:boolean}) {
  const L=(fr:string,en:string)=>english?en:fr;
  return <div className="kpi-time-navigation"><Button variant="ghost" type="button" className="kpi-control" title={L('Période précédente','Previous interval')} aria-label={L('Période précédente','Previous interval')} onClick={()=>onChange(shiftRange(range,now,-1))}><ChevronLeft/></Button><Button variant="ghost" type="button" className="kpi-control" title={L('Période suivante','Next interval')} aria-label={L('Période suivante','Next interval')} onClick={()=>onChange(shiftRange(range,now,1))}><ChevronRight/></Button><Button variant="ghost" type="button" className="kpi-control" title={L('Réinitialiser le zoom','Reset zoom')} aria-label={L('Réinitialiser le zoom','Reset zoom')} onClick={onReset}><RotateCcw/></Button></div>;
}
export function AggregationControl({value,onChange,english=false}:{value:TemporalAggregation;onChange:(value:TemporalAggregation)=>void;english?:boolean}) {
  return <div className="kpi-time-aggregation"><span>{english?'Temporal aggregation':'Agrégation temporelle'}</span><div role="group" aria-label={english?'Temporal aggregation':'Agrégation temporelle'} className="kpi-aggregation-options">{AGGREGATIONS.map(option=><Button key={option.value} type="button" variant="ghost" aria-pressed={option.value===value} onClick={()=>onChange(option.value)}>{option.label}</Button>)}</div></div>;
}
