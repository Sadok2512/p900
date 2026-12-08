import type { ReactNode } from 'react';
import { LockKeyhole, Server, Star, UserRound, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { conditionTone } from '@/lib/polaris-ui/conditionTone';
import { LibraryResizeHandle } from './LibraryControls';

type Column = {key:string; fr:string; en:string; width?:number; min?:number; sort?:boolean; numeric?:boolean};
type Sort = [string,number];

export function LibraryDataTable({columns,widths,onWidth,compact,english=false,label,sort,onSort,children}:{
  columns:readonly Column[]; widths:Record<string,number>; onWidth:(key:string,width:number)=>void;
  compact:boolean; english?:boolean; label?:string; sort?:Sort; onSort?:(key:string)=>void; children:ReactNode;
}) {
  const widthOf=(column:Column)=>column.min&&Number.isFinite(widths?.[column.key])
    ? Math.min(640,Math.max(column.min,widths[column.key]!)) : column.width;
  const minWidth=columns.reduce((sum,column)=>sum+(widthOf(column)??200),0);
  return <div className="query-table-scroll scroll-thin">
    <table className={`query-table ${compact?'query-compact':''}`} aria-label={label} style={{minWidth}}>
      <colgroup>{columns.map(column=><col key={column.key} style={{width:widthOf(column)}}/>)}</colgroup>
      <thead><tr>{columns.map(column=>{
        const title=english?column.en:column.fr;
        const sorted=sort?.[0]===column.key;
        const ascending=(sort?.[1]??1)>0;
        return <th scope="col" key={column.key} aria-sort={column.sort?(sorted?(ascending?'ascending':'descending'):'none'):undefined}
          className={column.numeric?'text-right':column.key==='fav'?'text-center':''}>
          {column.key==='fav'?<><Star className="mx-auto size-3.5 text-muted-foreground" aria-hidden="true"/><span className="sr-only">{title}</span></>:
            column.sort?<Button variant="ghost" type="button" className="query-header-button" onClick={()=>onSort?.(column.key)}>{title}{sorted&&(ascending?' ↑':' ↓')}</Button>:<span className="block truncate" title={title}>{title}</span>}
          {column.min&&<LibraryResizeHandle label={english?`${title} column width`:`Largeur de la colonne ${title}`}
            value={widthOf(column)??200} min={column.min} max={640} onChange={value=>onWidth(column.key,value)}
            onReset={()=>onWidth(column.key,column.width??200)} className="query-column-resize"/>}
        </th>;
      })}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>;
}

export function LibraryRatBadge({rat,title,className=''}:{rat:string; title?:string; className?:string}) {
  return <span className={`polaris-cond query-technology ${className}`} data-cond={conditionTone('RAT',rat)} title={title}>{rat}</span>;
}

/** Private (grey, lock) or shared (green, users); same shape as the technology badge. */
export function LibraryVisibility({shared,label}:{shared:boolean; label:string}) {
  const Icon=shared?UsersRound:LockKeyhole;
  return <span className="polaris-cond query-technology query-visibility-badge" data-cond={shared?'success':'other'} title={label}>
    <Icon className="size-3 shrink-0" aria-hidden="true"/><span>{label}</span>
  </span>;
}

export const LIBRARY_RATS = ['LTE','5G NSA','5G SA'] as const;
export type LibraryRat = typeof LIBRARY_RATS[number];

export function LibraryTechnologyFilter({value,onChange,label,all}:{
  value:LibraryRat|''; onChange:(value:LibraryRat|'')=>void; label:string; all:string;
}) {
  return <div role="group" aria-label={label} className="query-technology">
    {(['',...LIBRARY_RATS] as const).map(rat=><Button variant="ghost" key={rat} type="button" aria-pressed={value===rat} onClick={()=>onChange(rat)}>{rat||all}</Button>)}
  </div>;
}

export function LibraryOwner({kind,label}:{kind:'system'|'mine'|'shared'; label:string}) {
  const Icon=kind==='system'?Server:kind==='mine'?UserRound:UsersRound;
  return <span className="query-owner" title={label}><Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true"/><span className="truncate">{label}</span></span>;
}

export function LibraryFavorite({active,label,title,onToggle,disabled}:{
  active:boolean; label:string; title:string; onToggle:()=>void; disabled?:boolean;
}) {
  return <Button variant="ghost" type="button" disabled={disabled} onClick={event=>{event.stopPropagation();onToggle();}}
    aria-pressed={active} aria-label={label} title={title} className={`query-icon-button mx-auto ${active?'text-brand':'text-muted-foreground'}`}>
    <Star className={`size-4 ${active?'fill-current':''}`} aria-hidden="true"/>
  </Button>;
}
