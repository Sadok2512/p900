import { useEffect, useState, type ReactNode } from 'react';
import { ChevronRight, Folder, FolderOpen, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function TreeBranch({label,count,initialOpen=false,forceOpen=false,active=false,icon:Icon,children,onSelect,storageKey,expandOnSelect=true}:{label:string;count:number|string;initialOpen?:boolean;forceOpen?:boolean;active?:boolean;icon?:LucideIcon;children:ReactNode;onSelect?:()=>void;storageKey?:string;expandOnSelect?:boolean}) {
  const [open,setOpen]=useState(initialOpen);
  useEffect(()=>{
    if(!storageKey)return;
    try {
      const value=localStorage.getItem(storageKey);
      if(value!==null)setOpen(value==='true');
    } catch {}
  },[storageKey]);
  useEffect(()=>{if(active&&expandOnSelect)setOpen(true);},[active,expandOnSelect]);
  const expanded=forceOpen||open;
  const FolderIcon=Icon??(expanded?FolderOpen:Folder);
  return <div className="kpi-tree-branch">
    <Button variant="ghost" className="kpi-tree-category" aria-expanded={expanded} aria-current={active?'true':undefined} onClick={()=>{setOpen(!expanded);
      if(storageKey){try {localStorage.setItem(storageKey,String(!expanded));} catch {}}
      onSelect?.();}}>
      <ChevronRight className={expanded?'kpi-chevron is-open':'kpi-chevron'} aria-hidden="true"/>
      <FolderIcon className="kpi-tree-icon" strokeWidth={1.6} aria-hidden="true"/>
      <span className="kpi-tree-name">{label}</span><span className="kpi-tree-count">{count}</span>
    </Button>
    {expanded&&<div className="kpi-tree-children">{children}</div>}
  </div>;
}