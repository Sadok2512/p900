import { useEffect, useState, type ReactNode } from 'react';
import { ChevronRight, Folder, FolderOpen, GripVertical, type LucideIcon } from 'lucide-react';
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
export function TreeLeaf({label,icon:Icon,active,detail,indicators,action,onDragStart,onSelect,onDoubleClick,accessibleLabel}:{
  label:string;icon:LucideIcon;active?:boolean;detail?:string|number;indicators?:ReactNode;action?:ReactNode;
  onDragStart?:React.DragEventHandler<HTMLButtonElement>|undefined;onSelect?:(()=>void)|undefined;onDoubleClick?:()=>void;accessibleLabel?:string;
}) {
  const button = <Button type="button" variant="ghost" className="kpi-row kpi-leaf" title={label}
    aria-label={accessibleLabel} aria-current={active?'true':undefined}
    draggable={onDragStart?true:undefined} onDragStart={onDragStart} onClick={onSelect} onDoubleClick={onDoubleClick}>
    <span className="kpi-tree-leaf-icon" aria-hidden="true">
      <Icon className="kpi-tree-icon size-4" strokeWidth={1.6}/>
      {onDragStart&&<GripVertical className="kpi-tree-grip size-4" strokeWidth={1.6}/>}
    </span>
    <span className="kpi-tree-name">{label}</span>
    {indicators}
    {detail!=null&&<span className="kpi-tree-count">{detail}</span>}
  </Button>;
  return action?<div className="kpi-tree-leaf-actions">{button}{action}</div>:button;
}
