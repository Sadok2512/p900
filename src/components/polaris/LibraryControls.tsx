import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PanelLeftClose, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const workspaceTabsClass = 'query-tabs h-9 shrink-0 bg-card border-b border-border flex items-end px-3 gap-px overflow-x-auto scroll-thin font-sans';
export const workspaceTabClass = (active:boolean) => 'shrink-0 h-8 px-3 flex items-center gap-1.5 text-[12.5px] rounded-t-md border border-b-0 '+(active?'bg-card border-border text-foreground font-medium shadow-[inset_0_2px_0_var(--polaris-turquoise)]':'border-transparent text-muted-foreground hover:text-foreground hover:bg-white/60');
export const libraryWidth = { min:200, initial:320, max:420 };

export function useLibraryPreference<T extends string|number|boolean>(key:string, fallback:T) {
  const [value,setValue]=useState<T>(fallback);
  useEffect(()=>{
    try {
      const stored:unknown=JSON.parse(localStorage.getItem(key)??'null');
      if(typeof stored===typeof fallback)setValue(stored as T);
    } catch {}
  },[key,fallback]);
  return [value,(next:T)=>{
    setValue(next);
    try { localStorage.setItem(key,JSON.stringify(next)); } catch {}
  }] as const;
}

export function LibrarySearch({value,onChange,label,placeholder,clear}:{value:string;onChange:(value:string)=>void;label:string;placeholder:string;clear:string}) {
  return <div className="query-library-search kpi-search">
    <Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true"/>
    <input value={value} onChange={event=>onChange(event.target.value)} placeholder={placeholder}
      aria-label={label} className="w-full min-w-0 bg-transparent outline-none"/>
    {value&&<Button variant="ghost" type="button" onClick={()=>onChange('')} aria-label={clear} className="query-icon-button"><X className="size-3.5"/></Button>}
  </div>;
}

export function LibraryDensity({compact,onChange,label,comfortable,compactLabel}:{compact:boolean;onChange:(value:'compact'|'comfortable')=>void;label:string;comfortable:ReactNode;compactLabel:ReactNode}) {
  return <div role="group" aria-label={label} className="query-density">
    <Button variant="ghost" type="button" aria-pressed={!compact} onClick={()=>onChange('comfortable')}>{comfortable}</Button>
    <Button variant="ghost" type="button" aria-pressed={compact} onClick={()=>onChange('compact')}>{compactLabel}</Button>
  </div>;
}

export function LibraryResizeHandle({label,value,min,max,onChange,onReset,className='',direction=1,step=12}:{
  label:string;value:number;min:number;max:number;onChange:(value:number)=>void;onReset?:()=>void;className?:string;direction?:1|-1;step?:number;
}) {
  const pointer = useRef<{x:number;width:number}|null>(null);
  const resize = (next:number) => onChange(Math.min(max,Math.max(min,next)));
  return <div role="separator" aria-orientation="vertical" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={min} aria-valuemax={max}
    tabIndex={0} className={`query-resize-handle ${className}`}
    onPointerDown={event=>{
      if(event.button!==0) return;
      event.preventDefault();
      pointer.current = {x:event.clientX,width:value};
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event=>{if(pointer.current) resize(pointer.current.width+direction*(event.clientX-pointer.current.x));}}
    onLostPointerCapture={()=>{pointer.current=null;}}
    onDoubleClick={onReset}
    onKeyDown={event=>{
      if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight') return;
      event.preventDefault();
      resize(value+direction*(event.key==='ArrowRight'?step:-step));
    }}/>
}

export function LibrarySidebarHeading({title,hide,onHide}:{title:string;hide:string;onHide:()=>void}) {
  return <header className="kpi-sidebar-heading"><h2>{title}</h2>
    <Button variant="ghost" size="icon" onClick={onHide} title={hide} aria-label={hide}><PanelLeftClose className="size-4"/></Button>
  </header>;
}
