import DashboardContentView from './DashboardContentView';
import { fixedHeight, type ColumnCount, type WidgetSize } from './GridColumns';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu';
import type { CSSProperties } from 'react';
import { healthKpi, useResource } from '@/lib/polaris-api';
import type { Metrics, Safety } from '@/lib/polaris-api/types';
import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { Copy, GripVertical, Maximize2, Minimize2, Pencil, RefreshCw, Table2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import ActionMenu from './ActionMenu';
import type { CatalogueKpi } from './catalogue-charts';
import type { ChartStatus } from './PolarisChart';
import type { Layout, Widget } from './dashboard-api';
import { dashboardGraphAggregation, dashboardGraphTime } from './dashboard-time';
import { NETWORK_KPIS } from './network-kpis';
import NetworkKpiView from './NetworkKpiView';
import VisualGraphView from './VisualGraphView';
import { KPI_DRAG } from './visual-graph';
import type { TimeRange } from './time-range';
import type { TemporalAggregation } from './temporal-aggregation';

const rowHeight=48;
const directions:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
const resizeModes=['width','height','resize'] as const;
type Mode='move'|typeof resizeModes[number];
type Translate=(text:string)=>string;
type DataProps={
  definitions:readonly CatalogueKpi[]; time?:TimeRange|undefined; aggregation?:TemporalAggregation|undefined;
  now:number; english:boolean; t:Translate;
};

export function widgetTitle(widget:Widget,definitions:readonly CatalogueKpi[],english:boolean,t:Translate) {
  if(widget.content){
    const definition=definitions.find(item=>item.id===widget.kpi);
    switch(widget.content.type){
      case 'header':return widget.content.text||(english?'Header':'En-tête');
      case 'text':return widget.content.title||(english?'Text':'Texte');
      case 'separator':return english?'Separator':'Séparateur';
      case 'value':return widget.title||(english?definition?.en:undefined)||definition?.name||(english?'Single Value KPI':'Valeur KPI');
    }
  }
  const {graph,title,kpi}=widget;
  if(!graph){
    const definition=NETWORK_KPIS.find(item=>item.id===kpi);
    return title||(english?definition?.en:definition?.name)||kpi;
  }
  if(title&&!/^(?:Graphique|Graph)(?: \d+)?$/i.test(title.trim()))return title;
  const first=graph.series[0];
  const definition=definitions.find(item=>item.id===first?.kpi.split('\0')[0]);
  return first?.alias||(english?definition?.en:undefined)||definition?.name||first?.kpi||t('Graphique');
}

type GridProps=DataProps & {
  widgets:readonly Widget[]; editable:boolean; selected?:string|undefined; fullscreen?:string|undefined;
  onFocus:(id:string)=>void; onFullscreen:(id:string|undefined)=>void;
  onPlace?:(index:number,layout:Layout)=>void; columns?:ColumnCount|undefined; onOrder?:(from:number,to:number)=>void; onKpi:(kpi:string,index:number)=>void;
  onEdit:(index:number)=>void; onDuplicate:(index:number)=>void; onRemove:(index:number)=>void;
  onResize?:(index:number,size:WidgetSize)=>void;
  canDuplicate?:boolean; catalogue?:boolean; active?:boolean;
  /** Height in pixels of every graph of a structured grid; the stylesheet default applies without it. */
  graphHeight?:number|undefined;
  /** Graph awaiting its first validation: shown empty, never queried. */
  pending?:string|undefined;
};

export default function DashboardGrid({widgets,editable,selected,fullscreen,onFocus,onFullscreen,onPlace,columns,onOrder,onKpi,onEdit,onDuplicate,onRemove,onResize,canDuplicate=true,catalogue=false,active=true,pending,graphHeight,...data}:GridProps) {
  const grid=useRef<HTMLDivElement>(null);
  const dragging=useRef<{index:number;original:Layout;mode:Mode;left:number;top:number;pointer:number}|null>(null);
  const [dropTarget,setDropTarget]=useState<string>();
  const {t}=data;
  const mixed=columns!==undefined&&!catalogue;
  const structured=columns!==undefined;
  const rowStarts=[...new Set(widgets.map(widget=>widget.layout.y))].sort((a,b)=>a-b);
  const ordering=useRef<number|undefined>(undefined);
  const scroll=useRef(0);
  const maximize=(id:string|undefined)=>{
    if(id&&!fullscreen&&grid.current)scroll.current=grid.current.scrollTop;
    onFullscreen(id);
  };
  useLayoutEffect(()=>{
    if(fullscreen||!grid.current||!scroll.current)return;
    grid.current.scrollTop=scroll.current;scroll.current=0;
  },[fullscreen]);
  useEffect(()=>{
    if(!fullscreen||!active)return;
    const close=(event:globalThis.KeyboardEvent)=>{if(event.key==='Escape')onFullscreen(undefined);};
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[fullscreen,active,onFullscreen]);
  const dragOver=(event:DragEvent,target:string)=>{
    if(!editable||!event.dataTransfer.types.includes(KPI_DRAG))return;
    event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='copy';setDropTarget(target);
  };
  const drop=(event:DragEvent,index=-1)=>{
    if(!editable)return;
    const kpi=event.dataTransfer.getData(KPI_DRAG);
    if(!kpi)return;
    event.preventDefault();event.stopPropagation();setDropTarget(undefined);onKpi(kpi,index);
  };
  const clearDrop=(event:DragEvent)=>{
    if(!event.currentTarget.contains(event.relatedTarget as Node|null))setDropTarget(undefined);
  };
  const place=(index:number,original:Layout,mode:Mode,dx:number,dy:number)=>{
    const next=mode==='move'?{...original,x:original.x+dx,y:original.y+dy}
      :{...original,w:original.w+(mode==='height'?0:dx),h:original.h+(mode==='width'?0:dy)};
    if(mode!=='move'&&onResize)onResize(index,{w:next.w,h:next.h});
    else onPlace?.(index,next);
  };
  return <div ref={grid} className="dashboard-widget-grid visual-canvas" data-structured={structured} data-mixed={mixed} style={{gridAutoRows:structured?undefined:rowHeight+'px','--dashboard-columns':columns,...(graphHeight?{'--graph-height':graphHeight+'px'}:{})} as CSSProperties}
    data-drop={dropTarget==='canvas'} onDragOver={event=>dragOver(event,'canvas')} onDragLeave={clearDrop} onDrop={event=>drop(event)}>
    {mixed&&editable&&!widgets.length&&<p className="dashboard-empty">{data.english?'Use the + button to add your first widget.':'Utilisez le bouton + pour ajouter votre premier widget.'}</p>}
    {widgets.map((widget,index)=>{
      const graphId=widget.graph?.id??widget.content?.id??String(index);
      const full=fullscreen===graphId;
      const title=widgetTitle(widget,data.definitions,data.english,t);
      const start=(event:PointerEvent<HTMLElement>,mode:Mode)=>{
        if(event.button!==0)return;
        event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);
        if(widget.graph)onFocus(graphId);
        dragging.current={index,original:widget.layout,mode,left:event.clientX,top:event.clientY,pointer:event.pointerId};
      };
      const move=(event:PointerEvent<HTMLElement>)=>{
        const current=dragging.current;
        if(!current||current.index!==index||current.pointer!==event.pointerId||!grid.current)return;
        const style=getComputedStyle(grid.current);
        const width=grid.current.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
        if(width<=0)return;
        place(index,current.original,current.mode,Math.round((event.clientX-current.left)/(width/12)),Math.round((event.clientY-current.top)/rowHeight));
      };
      const keyboard=(event:KeyboardEvent,mode:Mode)=>{
        const delta=directions[event.key];
        if(!delta)return;
        event.preventDefault();place(index,widget.layout,mode,...delta);
      };
      const controls=(mode:Mode)=>({
        onKeyDown:(event:KeyboardEvent)=>keyboard(event,mode),
        onPointerDown:(event:PointerEvent<HTMLElement>)=>start(event,mode),onPointerMove:move,
        onLostPointerCapture:()=>{dragging.current=null;},
      });
      const row=rowStarts.indexOf(widget.layout.y);
      return <GraphWidget key={graphId} overlay={mixed} height={mixed&&columns?fixedHeight(widget,columns):undefined} {...data} widget={widget} title={title} editable={editable} catalogue={catalogue} active={active}
        full={full} selected={editable&&selected===graphId} dropTarget={dropTarget===graphId} canDuplicate={canDuplicate&&pending!==graphId} pending={pending===graphId}
        onFocus={()=>{if(editable&&(widget.graph||widget.content))onFocus(graphId);}} onFullscreen={()=>maximize(full?undefined:graphId)}
        onEdit={()=>onEdit(index)} onDuplicate={()=>onDuplicate(index)} onRemove={()=>onRemove(index)}
        onDragOver={event=>dragOver(event,graphId)} onDragLeave={clearDrop} onDrop={event=>drop(event,index)}
        controls={controls} structured={structured} mixedRow={mixed?row*2+1:undefined}
        orderHandle={structured&&editable?{
          draggable:true,
          onDragStart:event=>{ordering.current=index;event.dataTransfer.setData('application/x-polaris-widget-order',String(index));event.dataTransfer.effectAllowed='move';},
          onDragEnd:()=>{ordering.current=undefined;setDropTarget(undefined);},
          onKeyDown:event=>{
            const delta=directions[event.key];
            if(!delta)return;
            event.preventDefault();
            onOrder?.(index,index+delta[0]+delta[1]*(columns??1));
          },
        }:undefined}
        onOrderOver={event=>{
          if(ordering.current==null)return;
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect='move';
          setDropTarget(graphId);
        }}
        onOrderDrop={event=>{
          if(ordering.current==null)return;
          event.preventDefault();
          event.stopPropagation();
          onOrder?.(ordering.current,index);
          ordering.current=undefined;
          setDropTarget(undefined);
        }}/>;
    })}
  </div>;
}

function GraphWidget({overlay,height,widget,title,editable,catalogue,active,full,selected,dropTarget,canDuplicate,pending,controls,onFocus,onFullscreen,onEdit,onDuplicate,onRemove,onDragOver,onDragLeave,onDrop,structured,mixedRow,orderHandle,onOrderOver,onOrderDrop,...data}:DataProps & {
  overlay:boolean;height:number|undefined;structured:boolean;mixedRow:number|undefined;orderHandle?:React.ButtonHTMLAttributes<HTMLButtonElement>|undefined;onOrderOver:(event:DragEvent)=>void;onOrderDrop:(event:DragEvent)=>void;
  widget:Widget;title:string;editable:boolean;catalogue:boolean;active:boolean;full:boolean;selected:boolean;dropTarget:boolean;canDuplicate:boolean;pending:boolean;
  controls:(mode:Mode)=>{onKeyDown:(event:KeyboardEvent)=>void;onPointerDown:(event:PointerEvent<HTMLElement>)=>void;onPointerMove:(event:PointerEvent<HTMLElement>)=>void;onLostPointerCapture:()=>void};
  onFocus:()=>void;onFullscreen:()=>void;onEdit:()=>void;onDuplicate:()=>void;onRemove:()=>void;
  onDragOver:(event:DragEvent)=>void;onDragLeave:(event:DragEvent)=>void;onDrop:(event:DragEvent)=>void;
}) {
  const {t}=data;
  const element=useRef<HTMLElement>(null);
  const lazy=catalogue||structured;
  const [visible,setVisible]=useState(!lazy||typeof IntersectionObserver==='undefined');
  const [hasViewed,setHasViewed]=useState(visible);
  const [table,setTable]=useState(false);
  const [clock,setClock]=useState<number>();
  const [refresh,setRefresh]=useState(0);
  const interval=widget.graph?.refreshSeconds;
  const range=widget.graph?dashboardGraphTime({...widget,time_range:widget.graph.time},data.time):dashboardGraphTime(widget,data.time);
  useEffect(()=>{
    if(!lazy||!element.current||typeof IntersectionObserver==='undefined')return;
    const observer=new IntersectionObserver(([entry])=>{
      const onScreen=entry?.isIntersecting===true;
      setVisible(onScreen);
      if(onScreen)setHasViewed(true);
    },{rootMargin:'128px'});
    observer.observe(element.current);
    return ()=>observer.disconnect();
  },[lazy]);
  const enabled=active&&(!lazy||visible||full);
  useEffect(()=>{
    if(!interval||!enabled)return;
    const tick=()=>{
      if(document.hidden)return;
      const now=Date.now();
      setRefresh(Math.floor(now/(interval*1000))*interval*1000);
      setClock(Math.floor(now/60_000)*60_000);
    };
    const timer=setInterval(tick,interval*1000);
    return ()=>clearInterval(timer);
  },[enabled,interval]);
  const refreshGraph=()=>{setClock(Math.floor(Date.now()/60_000)*60_000);setRefresh(Date.now());};
  const {w,h,x,y}=widget.layout;
  const graphOnly=!widget.content;
  const tools=overlay&&(editable||graphOnly)&&<div className="dashboard-widget-tools" role="toolbar" aria-label={t('Actions')+' '+title} onClick={event=>event.stopPropagation()}>
    {editable&&<Button variant="ghost" size="icon" className="dashboard-drag" aria-label={t('Déplacer')+' '+title} title={t('Déplacer')} {...(orderHandle??controls('move'))}><GripVertical/></Button>}
    {editable&&<Button variant="ghost" size="icon" aria-label={t('Modifier')+' '+title} title={t('Modifier')} onClick={onEdit}><Pencil/></Button>}
    {editable&&<Button variant="ghost" size="icon" disabled={!canDuplicate} aria-label={t('Dupliquer')+' '+title} title={t('Dupliquer')} onClick={onDuplicate}><Copy/></Button>}
    {graphOnly&&<Button variant="ghost" size="icon" aria-label={t(full?'Restaurer':'Plein écran')+' '+title} title={t(full?'Restaurer':'Plein écran')} onClick={onFullscreen}>{full?<Minimize2/>:<Maximize2/>}</Button>}
    {editable&&<Button variant="ghost" size="icon" className="dashboard-tool-danger" aria-label={t('Supprimer')+' '+title} title={t('Supprimer')} onClick={onRemove}><Trash2/></Button>}
  </div>;
  const sizeHandles=overlay&&editable&&selected&&!full&&(widget.content?.type==='separator'?['width'] as const:resizeModes).map(mode=><button key={mode} type="button" className={'dashboard-size-handle dashboard-size-'+mode}
    aria-label={t(mode==='width'?'Redimensionner la largeur':mode==='height'?'Redimensionner la hauteur':'Redimensionner')+' '+title} onClick={event=>event.stopPropagation()} {...controls(mode)}/>);
  const article=<article ref={element} className={`dashboard-widget ${full?'visual-fullscreen':''}`} data-widget-type={widget.content?.type??'graph'} data-widget-id={widget.graph?.id??widget.content?.id} data-overlay={overlay} data-sized={height!=null} data-selected={selected} data-drop={dropTarget}
    onDragOver={event=>{onOrderOver(event);if(!event.defaultPrevented&&(!widget.content||widget.content.type==='value'))onDragOver(event);}} onDragLeave={onDragLeave} onDrop={event=>{onOrderDrop(event);if(!event.defaultPrevented&&(!widget.content||widget.content.type==='value'))onDrop(event);}} onClick={onFocus}
    style={mixedRow?{gridColumn:(x+1)+' / span '+w,gridRow:mixedRow,...(height!=null&&!full?{height}:{})}:structured?undefined:{gridColumn:(x+1)+' / span '+w,gridRow:(y+1)+' / span '+h}}>
    {overlay?graphOnly&&widget.graph?.showTitle!==false&&<header className="kpi-heading"><h3 title={title}>{title}</h3></header>
    :(editable||!widget.content||widget.content.type==='value')&&<header className="kpi-heading">
      {(widget.content?widget.content.type==='value':editable||widget.graph?.showTitle!==false)&&<h3 title={title}>{title}</h3>}
      <div className="ml-auto flex shrink-0 gap-1">
        {editable&&!catalogue&&<Button variant="ghost" className="kpi-control dashboard-drag" aria-label={t('Déplacer')+' '+title} {...(orderHandle??controls('move'))}><GripVertical size={14}/></Button>}
        {full&&<Button variant="ghost" className="kpi-control" aria-label={t('Restaurer')+' '+title} title={t('Restaurer')} onClick={event=>{event.stopPropagation();onFullscreen();}}><Minimize2 size={14}/></Button>}
        {(!widget.content||editable)&&<ActionMenu label={t('Actions')+' '+title}>
          {editable&&<>
            <DropdownMenuItem disabled={!widget.graph&&!widget.content} onSelect={onEdit}><Pencil/>{t('Modifier')}</DropdownMenuItem>
            <DropdownMenuItem disabled={(!widget.graph&&!widget.content)||!canDuplicate} onSelect={onDuplicate}><Copy/>{t('Dupliquer')}</DropdownMenuItem>
          </>}
          {!structured&&widget.graph&&<DropdownMenuItem onSelect={()=>setTable(value=>!value)}><Table2/>{t(table?'Graphique':'Tableau')}</DropdownMenuItem>}
          {!structured&&widget.graph&&<DropdownMenuItem onSelect={refreshGraph}><RefreshCw/>{t('Actualiser')}</DropdownMenuItem>}
          {!widget.content&&<DropdownMenuItem onSelect={onFullscreen}>{full?<Minimize2/>:<Maximize2/>}{t(full?'Restaurer':'Plein écran')}</DropdownMenuItem>}
          {editable&&<><DropdownMenuSeparator/><DropdownMenuItem className="dashboard-action-danger" onSelect={onRemove}><Trash2/>{t('Supprimer')}</DropdownMenuItem></>}
        </ActionMenu>}
      </div>
    </header>}
    {widget.content?<DashboardContentView widget={widget} definitions={data.definitions} now={clock??data.now} english={data.english} enabled={enabled}
      title={overlay&&widget.content.type==='value'?title:undefined}/>:null}
    {!widget.content&&(hasViewed||full)&&<WidgetPlot {...data} widget={widget} range={range} now={clock??data.now} refresh={refresh} enabled={enabled}
      emptyLabel={t(editable?'Glisser un KPI ici':'Aucun KPI associé')} table={table&&!pending}
      {...(pending?{status:{text:t('Configurez les paramètres du KPI.')}}:{})}/>}
    {editable&&!structured&&!widget.content&&resizeModes.map(mode=><button key={mode} type="button" className={'dashboard-resize-'+mode}
      aria-label={t(mode==='width'?'Redimensionner la largeur':mode==='height'?'Redimensionner la hauteur':'Redimensionner')+' '+title} {...controls(mode)}/>)}
    {tools}
    {sizeHandles}
  </article>;
  if(!overlay||!editable)return article;
  return <ContextMenu>
    <ContextMenuTrigger asChild>{article}</ContextMenuTrigger>
    <ContextMenuContent className="kpi-module dashboard-actions-list">
      <ContextMenuItem onSelect={onEdit}><Pencil/>{t('Modifier')}</ContextMenuItem>
      <ContextMenuItem disabled={!canDuplicate} onSelect={onDuplicate}><Copy/>{t('Dupliquer')}</ContextMenuItem>
      {graphOnly&&<ContextMenuItem onSelect={onFullscreen}>{full?<Minimize2/>:<Maximize2/>}{t(full?'Restaurer':'Plein écran')}</ContextMenuItem>}
      <ContextMenuSeparator/>
      <ContextMenuItem className="dashboard-action-danger" onSelect={onRemove}><Trash2/>{t('Supprimer')}</ContextMenuItem>
    </ContextMenuContent>
  </ContextMenu>;
}

export function WidgetPlot({widget,range,definitions,aggregation,now,refresh,enabled,emptyLabel,table,status,english,t}:DataProps & {
  widget:Widget;range:TimeRange;refresh:number;enabled:boolean;emptyLabel:string;table:boolean;status?:ChartStatus;
}) {
  const probe=widget.graph?.series[0]?.kpi;
  const probeDefinition=probe?.startsWith('kpi.probe.')?definitions.find(item=>item.id===probe):undefined;
  if(probe&&probeDefinition&&status)return <p role="status" className="m-auto text-xs text-muted-foreground">{status.text}</p>;
  if(probe&&probeDefinition)return <ProbeValue id={probe} unit={probeDefinition.unit??''} enabled={enabled} english={english}/>;
  if(widget.graph)return <VisualGraphView definitions={definitions} graph={table?{...widget.graph,kind:'table'}:widget.graph} range={range}
    aggregation={dashboardGraphAggregation({...widget,aggregation:widget.graph.aggregation},aggregation)}
    now={now} refresh={refresh} queryEnabled={enabled} t={t} english={english} emptyLabel={emptyLabel} {...(status?{previewStatus:status}:{})}/>;
  return <NetworkKpiView compact available={widget.kpi_available!==false&&NETWORK_KPIS.some(kpi=>kpi.id===widget.kpi)}
    showSelector={false} {...(widget.visualization?{visualization:widget.visualization}:{})} id={widget.kpi} t={t} english={english}
    range={range} aggregation={dashboardGraphAggregation(widget,aggregation)} now={now} refresh={refresh}
    {...(widget.time_range?{}:{step:widget.step_s})}/>;
}

function ProbeValue({id,unit,enabled,english}:{id:string;unit:string;enabled:boolean;english:boolean}) {
  const metrics=useResource<Metrics>('/metrics',{},enabled&&id!=='kpi.probe.disk',false);
  const storage=useResource<Safety>('/storage/safety',{},enabled&&id==='kpi.probe.disk',false);
  const query=id==='kpi.probe.disk'?storage:metrics;
  const value=healthKpi(id,metrics.data?.data,storage.data?.data);
  return <p role="status" className="m-auto text-xs text-muted-foreground">{value!=null
    ?<strong className="text-2xl kpi-technical">{Number(value).toFixed(unit==='%'?1:0)} {unit==='count'?'':unit}</strong>
    :query.isFetching?(english?'Loading…':'Chargement…'):query.isError?(english?'Monitoring service unavailable':'Service de supervision indisponible'):'—'}</p>;
}
