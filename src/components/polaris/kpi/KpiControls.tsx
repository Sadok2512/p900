import { useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

type Choice = {value:string;label:string;disabled?:boolean;icon?:ReactNode};

export function SearchChoice({value,onChange,label,options,disabled,placeholder,english=false}:{
  value:string;onChange:(value:string)=>void;label:string;options:readonly Choice[];disabled?:boolean;placeholder?:string;english?:boolean;
}) {
  const [open,setOpen]=useState(false);
  const selected=options.find(item=>item.value===value);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button type="button" variant="outline" aria-label={label} aria-expanded={open} disabled={disabled} className="kpi-choice">
      <span className="flex items-center gap-2">{selected?.icon}{selected?.label||placeholder||(english?'Select':'Sélectionner')}</span><ChevronDown aria-hidden="true"/>
    </Button></PopoverTrigger>
    <PopoverContent align="start" className="kpi-choice-popover" aria-label={label}>
      <Command><CommandInput aria-label={english?'Search options':'Rechercher une option'} placeholder={english?'Search…':'Rechercher…'}/>
        <CommandList><CommandEmpty>{english?'No matches':'Aucun résultat'}</CommandEmpty>
          {options.map(item=><CommandItem key={item.value} value={item.label+' '+item.value} disabled={item.disabled??false} onSelect={()=>{onChange(item.value);setOpen(false);}}>
            <Check aria-hidden="true" className={value===item.value?'text-brand':'opacity-0'}/>{item.icon}{item.label}
          </CommandItem>)}
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>;
}

export function KpiCheck({checked,onChange,disabled,children}:{
  checked:boolean;onChange:(checked:boolean)=>void;disabled?:boolean;children:ReactNode;
}) {
  return <label className="kpi-check"><Checkbox checked={checked} disabled={disabled} onCheckedChange={value=>onChange(value===true)}/>{children}</label>;
}

export function KpiSection({title,children,initialOpen=false}:{
  title:string;children:ReactNode;initialOpen?:boolean;
}) {
  return <details className="kpi-section" open={initialOpen||undefined}><summary><ChevronDown aria-hidden="true"/>{title}</summary><div>{children}</div></details>;
}
