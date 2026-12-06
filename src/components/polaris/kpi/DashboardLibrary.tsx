import { useAnalyzerKpis } from './user-kpi-api';
import React, { useEffect, useRef, useState } from 'react';
import { ChartNoAxesCombined, Copy, Download, Folder, FolderOpen, Layers, Maximize2, Minimize2, PanelLeftOpen, PanelsTopLeft, Eye, GripVertical, Pencil, Plus, Share2, Star, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import ActionMenu from './ActionMenu';
import { TreeBranch } from './WorkspaceTree';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthMe } from '@/lib/polaris-api';
import { LibraryDensity, LibraryResizeHandle, LibrarySearch, LibrarySidebarHeading, libraryWidth, useLibraryPreference } from '../LibraryControls';
import { PolarisApiError } from '@/lib/polaris-api/client';
import { isSystemDashboard, systemDashboard, systemSummaries, SYSTEM_OWNER } from './system-dashboards';
import { dashboardDelete, dashboardGet, dashboardList, dashboardWrite, fits, nextLayout, type Dashboard, type Metadata, type Summary, type Widget, type Layout } from './dashboard-api';
import { NETWORK_KPIS } from './network-kpis';
import { dashboardGraphTime, dashboardGraphAggregation } from './dashboard-time';
import { DEFAULT_DASHBOARD_GRAPH_RANGE, prepareDashboardEdit } from './dashboard-graphs';
import DashboardGraphEditor, { DashboardDetailsEditor } from './DashboardGraphEditor';
import { GraphResources } from './GraphSettings';
import VisualGraphView from './VisualGraphView';
import { accepts, cloneGraph, createGraph, graphKinds, graphSeries, KPI_DRAG, type Graph } from './visual-graph';
import NetworkKpiView from './NetworkKpiView';
import { DEFAULT_AGGREGATION } from './temporal-aggregation';
import './dashboard-library.css';

const categories=['Bibliothèque','Favoris','Tableaux de bord système','Mes tableaux de bord','Tableaux de bord partagés'] as const;
const columns=['Favori','Nom','Propriétaire','Visibilité','Widgets','Dernière modification','Actions'];
const blank:Metadata={name:'',description:'',visibility:'private'};
const control='kpi-control';
type DragMode='move'|'resize'|'width'|'height';
type Translate=(text:string)=>string;
type Action='create'|'rename'|'duplicate'|'share'|'delete';
const actions:Record<Action,string>={create:'Nouveau dashboard',rename:'Renommer',duplicate:'Dupliquer',share:'Partager',delete:'Supprimer'};
const layoutRow=48;
const getError=(error:unknown)=>{
  if(error instanceof PolarisApiError) {
    if(error.code==='DASHBOARD_AGGREGATION_UNSUPPORTED') return 'Agrégation globale ou calendaire non enregistrable par ce serveur. Vos réglages restent ouverts.';
    if(error.code==='DASHBOARD_TIME_RANGE_UNSUPPORTED') return 'Périodes avancées non enregistrables par ce serveur. Vos réglages restent ouverts, sans modifier le dashboard enregistré.';
    if(error.code==='DASHBOARD_FIELD_UNKNOWN')return 'Le serveur doit être mis à jour pour enregistrer les graphiques visuels. Le brouillon reste ouvert.';
    if(error.code==='DASHBOARD_STORE_WRITE_FAILED') return 'Stockage des tableaux de bord en lecture seule ou indisponible';
    if(error.status===401||error.status===403) return 'Accès aux tableaux de bord refusé';
    if(error.code==='DASHBOARD_REVISION_CONFLICT') return 'Le tableau a été modifié. Rechargez-le avant de réessayer.';
    if(error.status===404||error.status===405||error.status>=500||error.status===0) return 'Service de tableaux de bord indisponible';
  }
  return 'Échec de l’opération sur le tableau de bord';
};

export default function DashboardLibrary({t,english=false,pendingKpi,clearPendingKpi}:{t:Translate;english?:boolean;pendingKpi?:string;clearPendingKpi?:()=>void}) {
  const api=useAnalyzerKpis();
  const definitions=[...NETWORK_KPIS,...api.definitions.filter(item=>item.status==='computed'&&!!item.unit),...api.personal];
  const auth=useAuthMe();
  const role=auth.data?.data?.['role'];
  const write=auth.data?.data?.['authenticated']===true&&(role==='operator'||role==='administrator');
  const canEdit=(dashboard:Pick<Summary,'owner_role'>)=>write&&dashboard.owner_role!==SYSTEM_OWNER&&(role==='administrator'||dashboard.owner_role===role);
  const scope=String(role??'');
  const queryClient=useQueryClient();
  const listKey=['polaris','dashboard-list',scope];
  const list=useQuery({queryKey:listKey,queryFn:({signal})=>dashboardList(signal),enabled:!auth.isPending,retry:false});
  const [category,setCategory]=useState(0);
  const [collapsed,setCollapsed]=useLibraryPreference<boolean>('polaris-dashboard-library-collapsed',false);
  const [storedWidth,setSideWidth]=useLibraryPreference('polaris-dashboard-library-width',libraryWidth.initial);
  const sideWidth=Math.max(libraryWidth.min,Math.min(libraryWidth.max,storedWidth));
  const [density,setDensity]=useLibraryPreference<string>('polaris-query-density','compact');
  const [search,setSearch]=useState('');
  const [visibility,setVisibility]=useState<Metadata['visibility']|''>('');
  const [id,setId]=useState<string>();
  const [draft,setDraft]=useState<Dashboard>();
  const [preview,setPreview]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [dialog,setDialog]=useState<{action:Action;target?:Summary;fields:Metadata}>();
  const [favoriteIds,setFavorites]=useState<string[]>([]);
  useEffect(()=>{
    try {const ids:unknown=JSON.parse(localStorage.getItem('polaris-dashboard-favorites:'+scope)??'[]');setFavorites(Array.isArray(ids)?ids.filter((item):item is string=>typeof item==='string'):[]);}
    catch {setFavorites([]);}
  },[scope]);
  const toggleFavorite=(id:string)=>{
    const next=favoriteIds.includes(id)?favoriteIds.filter(value=>value!==id):[...favoriteIds,id];
    setFavorites(next);
    try {localStorage.setItem('polaris-dashboard-favorites:'+scope,JSON.stringify(next));} catch {}
  };
  const detail=useQuery({queryKey:['polaris','dashboard',scope,id],queryFn:({signal})=>{const builtIn=id&&isSystemDashboard(id)?systemDashboard(id):undefined;return builtIn?Promise.resolve(builtIn):id&&!isSystemDashboard(id)?dashboardGet(id,signal):Promise.reject(new Error('No dashboard selected'));},enabled:!!id,retry:false,refetchOnWindowFocus:false});
  const current=draft?.id===id?draft??detail.data:detail.data;
  const [selectedGraph,setSelectedGraph]=useState<string>();
  const [resources,setResources]=useState('dash');
  const [settings,setSettings]=useState<{kind:'dashboard'}|{kind:'widget';graph:Graph;title:string}>();
  const editor=settings?.kind==='widget'?settings:undefined;
  const [settingsWidth,setSettingsWidth]=useState(390);
  const closeSettings=()=>setSettings(undefined);
  const [editOnOpen,setEditOnOpen]=useState(false);
  const [fullGraph,setFullGraph]=useState<string>();
  const [dropTarget,setDropTarget]=useState<string>();
  const isEditing=!!draft&&!preview;
  const resetSelection=()=>{setSelectedGraph(undefined);setResources('dash');setFullGraph(undefined);closeSettings();};
  const [clock,setClock]=useState(()=>Math.floor(Date.now()/60_000)*60_000);
  useEffect(()=>{
    if(editOnOpen&&detail.data?.id===id&&detail.data){
      if(canEdit(detail.data)){setDraft(prepareDashboardEdit(detail.data));setSettings({kind:'dashboard'});}
      setEditOnOpen(false);
    }
  },[editOnOpen,detail.data,id,role,write]);
  // Les tableaux système s’ajoutent à la liste servie ; tant que la liste n’est pas servie, rien n’est montré (états d’erreur et de chargement inchangés).
  const dashboards=list.data?[...systemSummaries(),...list.data]:[];
  const byCategory=(index:number)=>dashboards.filter(item=>index===0||index===1&&favoriteIds.includes(item.id)||index===2&&item.owner_role===SYSTEM_OWNER||index===3&&item.owner_role===role||index===4&&item.visibility==='shared'&&item.owner_role!==role&&item.owner_role!==SYSTEM_OWNER);
  const filtered=(items:Summary[])=>items.filter(item=>(!visibility||item.visibility===visibility)&&item.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const grid=useRef<HTMLDivElement>(null);
  const workspace=useRef<HTMLElement>(null);
  const [fullscreen,setFullscreen]=useState(false);
  useEffect(()=>{
    const sync=()=>setFullscreen(document.fullscreenElement===workspace.current);
    document.addEventListener('fullscreenchange',sync);
    return ()=>document.removeEventListener('fullscreenchange',sync);
  },[]);
  const toggleFullscreen=async()=>{
    try {
      if(document.fullscreenElement===workspace.current)await document.exitFullscreen();
      else await workspace.current?.requestFullscreen();
    } catch {setError('Plein écran indisponible');}
  };
  const exportDashboard=async (item:Pick<Summary,'id'>)=>{
    try{
      const data=isSystemDashboard(item.id)?systemDashboard(item.id):await dashboardGet(item.id);
      if(!data)return;
      const {name,description,visibility,widgets,time_range,aggregation,visual}=data;
      const url=URL.createObjectURL(new Blob([JSON.stringify({name,description,visibility,widgets,time_range,aggregation,visual},null,2)],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;
      link.download=(name.replace(/[^\p{L}\p{N}-]+/gu,'-')||'dashboard')+'.json';
      link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(problem){setError(getError(problem));}
  };
  const [dragging,setDragging]=useState<{index:number;original:Layout;mode:DragMode;left:number;top:number;pointer:number}>();
  const select=(next?:string,edit=false)=>{
    if(draft&&!window.confirm(t('Abandonner les modifications non enregistrées ?')))return false;
    setId(next);setDraft(undefined);setPreview(false);setEditOnOpen(edit);resetSelection();setError('');
    setClock(Math.floor(Date.now()/60_000)*60_000);
    return true;
  };
  const commit=async(work:()=>Promise<Dashboard|{id:string;deleted:true}>,open:'edit'|'view'|'list')=>{
    if(pending)return;
    setPending(true);setError('');
    try {
      const out=await work();
      if('deleted' in out){queryClient.removeQueries({queryKey:['polaris','dashboard',scope,out.id]});if(favoriteIds.includes(out.id))toggleFavorite(out.id);}
      else queryClient.setQueryData(['polaris','dashboard',scope,out.id],out);
      await queryClient.invalidateQueries({queryKey:listKey});
      setDialog(undefined);resetSelection();setPreview(false);
      setId(open==='list'?undefined:out.id);setDraft(open==='edit'&&!('deleted' in out)?prepareDashboardEdit(out):undefined);
      if(open==='edit')setCategory(3);
    } catch (problem){setError(getError(problem));}
    finally{setPending(false);}
  };
  const ask=(action:Action,target?:Summary)=>{
    if(draft&&!window.confirm(t('Abandonner les modifications non enregistrées ?')))return;
    setError('');setDialog({action,...(target?{target}:{}),fields:target?{name:action==='duplicate'?target.name.slice(0,70)+' — copie':target.name,description:target.description,visibility:action==='duplicate'?'private':target.visibility}:blank});
  };
  const updateWidgets=(widgets:Widget[])=>setDraft(value=>value?{...value,widgets}:value);
  const place=(index:number,layout:Layout)=>{
    if(!draft||!fits(layout,draft.widgets.filter((_,i)=>i!==index)))return;
    updateWidgets(draft.widgets.map((item,i)=>i===index?{...item,layout}:item));
  };
  const focusGraph=(graph:Graph)=>setSelectedGraph(graph.id);
  const configure=(index:number)=>{
    const widget=draft?.widgets[index];
    if(!widget?.graph)return;
    focusGraph(widget.graph);
    setFullGraph(undefined);
    setSettings({kind:'widget',graph:widget.graph,title:widget.title});
  };
  const addWidget=(kpi?:string)=>{
    if(!isEditing||!draft||draft.widgets.length>=24)return;
    const graph={...createGraph(kpi?[graphSeries(kpi,0)]:[]),time:DEFAULT_DASHBOARD_GRAPH_RANGE,aggregation:DEFAULT_AGGREGATION};
    try{
      const widget:Widget={kpi:kpi??'',title:'',window_s:DEFAULT_DASHBOARD_GRAPH_RANGE.minutes*60,step_s:900,graph,layout:nextLayout(draft.widgets)};
      setError('');updateWidgets([...draft.widgets,widget]);focusGraph(graph);setResources('catalog');setCollapsed(false);
      setFullGraph(undefined);setSettings({kind:'widget',graph,title:widget.title});
    }catch{setError('Grille pleine');}
  };
  const addKpi=(kpi:string,index?:number)=>{
    if(!isEditing||!draft||!definitions.some(definition=>definition.id===kpi))return;
    const target=index??draft.widgets.findIndex(widget=>widget.graph?.id===(editor?.graph.id??selectedGraph));
    const widget=draft.widgets[target];
    if(!widget){addWidget(kpi);return;}
    const editingTarget=editor?.graph.id===widget.graph?.id?editor:undefined;
    const graph=editingTarget?.graph??widget.graph;if(!graph)return;
    if(graph.series.length>=12){setError('Limite de douze séries par graphique atteinte.');return;}
    const axis=accepts(graph,kpi,'left',undefined,definitions)?'left':accepts(graph,kpi,'right',undefined,definitions)?'right':undefined;
    if(!axis){setError('Unités incompatibles avec les axes de ce graphique.');return;}
    const updated={...graph,series:[...graph.series,graphSeries(kpi,graph.series.length,axis)]};
    if(!graphKinds(updated,definitions).includes(updated.kind))updated.kind=graphKinds(updated,definitions)[0]!;
    if(editingTarget)setSettings({...editingTarget,graph:updated});
    else updateWidgets(draft.widgets.map((item,i)=>i===target?{...item,graph:updated}:item));
    setError('');focusGraph(updated);
  };
  const duplicateWidget=(widget:Widget)=>{
    if(!draft||draft.widgets.length>=24)return;
    if(!widget.graph)return;
    const graph=cloneGraph(widget.graph);
    try{
      setError('');
      updateWidgets([...draft.widgets,{...widget,graph,layout:nextLayout(draft.widgets,widget.layout.w,widget.layout.h)}]);focusGraph(graph);
    }catch{setError('Grille pleine');}
  };
  const selectDrop=(event:React.DragEvent,target:string)=>{
    if(!isEditing||!event.dataTransfer.types.includes(KPI_DRAG))return;
    event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='copy';setDropTarget(target);
  };
  const dropKpi=(event:React.DragEvent,index?:number)=>{
    if(!isEditing)return;
    const kpi=event.dataTransfer.getData(KPI_DRAG);if(!kpi)return;
    event.preventDefault();event.stopPropagation();setDropTarget(undefined);addKpi(kpi,index??-1);
  };
  useEffect(()=>{
    if(!fullGraph)return;
    const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setFullGraph(undefined);};
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[fullGraph]);
  const choose=(index:number)=>{if(select())setCategory(index);};
  const dateFormat=new Intl.DateTimeFormat(english?'en-GB':'fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'UTC'});
  const timestamp=(value:string)=>{const date=new Date(Number(value)/1e6);return value&&Number.isFinite(date.getTime())?dateFormat.format(date):'—';};
  const renderGraph=(widget:Widget,dashboard:Dashboard,editable:boolean)=>{
    if(widget.graph){
      const range=dashboardGraphTime({...widget,time_range:widget.graph.time},dashboard.time_range);
      const aggregation=dashboardGraphAggregation({...widget,aggregation:widget.graph.aggregation},dashboard.aggregation);
      return widget.graph.series.length?<VisualGraphView definitions={definitions} graph={widget.graph} range={range} aggregation={aggregation} now={clock} refresh={0} t={t} english={english}/>
        :<div className="visual-empty-graph"><ChartNoAxesCombined size={25}/><b>{t(editable?'Glisser un KPI ici':'Aucune série configurée')}</b>{editable&&<span>{t('Ou sélectionner un KPI dans le catalogue')}</span>}</div>;
    }
    const definition=NETWORK_KPIS.find(kpi=>kpi.id===widget.kpi);
    if(widget.kpi_available===false||!definition)return <p className="p-3 text-xs text-muted-foreground">{t('KPI indisponible')}</p>;
    return <NetworkKpiView compact showSelector={false} {...(widget.visualization?{visualization:widget.visualization}:{})} id={widget.kpi} t={t} english={english}
      range={dashboardGraphTime(widget,dashboard.time_range)} aggregation={dashboardGraphAggregation(widget,dashboard.aggregation)} now={clock} refresh={0}
      {...(widget.time_range?{}:{step:widget.step_s})}/>;
  };
  return <section ref={workspace} className="kpi-workspace dashboard-workspace query-library">
    {!collapsed&&<nav className="query-sidebar kpi-panel kpi-library dashboard-sidebar" style={{width:sideWidth}} aria-label={t('Bibliothèque de dashboards')}>
      <LibrarySidebarHeading title={t(id&&resources==='catalog'?'Catalogue KPI':'Dashboards')} hide={t('Masquer la bibliothèque')} onHide={()=>setCollapsed(true)}/>
      {id&&isEditing&&<div className="query-filter-toolbar"><div className="query-technology" role="group" aria-label={t('Ressources')}>
        <Button type="button" variant="ghost" aria-pressed={resources==='dash'} onClick={()=>setResources('dash')}>{t('Bibliothèque')}</Button>
        <Button type="button" variant="ghost" aria-pressed={resources==='catalog'} onClick={()=>setResources('catalog')}>{t('KPI')}</Button>
      </div></div>}
      {id&&isEditing&&resources==='catalog'&&<GraphResources definitions={definitions} t={t} english={english} onKpi={addKpi}/>}
      {!collapsed&&(!id||!isEditing||resources==='dash')&&<div className="kpi-tree-scroll scroll-thin">{categories.map((label,index)=><TreeBranch key={label} label={t(label)} count={list.data?byCategory(index).length:'—'} icon={[PanelsTopLeft,Star,Layers,Folder,Users][index]??Folder} initialOpen={index!==0&&index===category} storageKey={'polaris-dashboard-library-category:'+index} expandOnSelect={false} forceOpen={!!search&&index===category} active={index===category} onSelect={()=>choose(index)}>
        {filtered(byCategory(index)).map(item=><Button variant="ghost" className="kpi-row kpi-leaf" key={item.id} title={item.name} aria-label={item.name} aria-current={item.id===id?'true':undefined} onClick={()=>select(item.id)}><PanelsTopLeft className="kpi-tree-icon" strokeWidth={1.6}/><span className="kpi-tree-name">{item.name}</span><span className="kpi-tree-count">{item.widget_count}</span></Button>)}
      </TreeBranch>)}</div>}
    </nav>}
    {!collapsed&&<LibraryResizeHandle label={t('Largeur de la bibliothèque')} value={sideWidth} min={libraryWidth.min} max={libraryWidth.max}
      onChange={setSideWidth} onReset={()=>setSideWidth(libraryWidth.initial)} className="query-sidebar-resize"/>}
    <div className="query-workspace dashboard-main">
      <header className="query-toolbar">
        {collapsed&&<Button variant="ghost" type="button" className="query-icon-button" aria-label={t('Afficher la bibliothèque')} title={t('Afficher la bibliothèque')} onClick={()=>setCollapsed(false)}><PanelLeftOpen size={16}/></Button>}
        <h2>{current?.name??t(categories[category]??categories[0])}</h2>
        {current&&<div className="dashboard-mode" aria-label={t('Mode du tableau de bord')}>
          <Button variant="ghost" className={control} aria-pressed={!isEditing} onClick={()=>{setPreview(!!draft);closeSettings();setFullGraph(undefined);}}><Eye size={14}/>{t('Lecture')}</Button>
          {canEdit(current)&&<Button variant="ghost" className={control} aria-pressed={isEditing} onClick={()=>{if(!draft)setDraft(prepareDashboardEdit(current));setFullGraph(undefined);setPreview(false);setSettings({kind:'dashboard'});}}><Pencil size={14}/>{t('Édition')}</Button>}
        </div>}
        {current&&!isEditing&&<div className="query-toolbar-actions">
          <Button type="button" variant="ghost" size="icon" className="query-icon-button" aria-label={t(fullscreen?'Quitter le plein écran':'Plein écran')} title={t(fullscreen?'Quitter le plein écran':'Plein écran')} onClick={()=>void toggleFullscreen()}>{fullscreen?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</Button>
          <ActionMenu label={t('Actions')+' '+current.name}>
            <DropdownMenuItem onSelect={()=>toggleFavorite(current.id)}><Star/>{t(favoriteIds.includes(current.id)?'Retirer des favoris':'Ajouter aux favoris')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={()=>void exportDashboard(current)}><Download/>{t('Exporter (JSON)')}</DropdownMenuItem>
          </ActionMenu>
        </div>}
        {draft&&<span className="text-xs text-warning">{t('Brouillon non enregistré')}</span>}
        {isEditing&&draft&&<>
          <Button variant="ghost" className={control} disabled={pending||draft.widgets.length>=24} onClick={()=>addWidget()}><Plus size={14}/>{t('Ajouter un graphique')}</Button>
          <Button variant="ghost" className={control} disabled={pending} onClick={()=>{setDraft(undefined);setPreview(false);resetSelection();}}>{t('Annuler')}</Button>
          <Button variant="ghost" className={control+' dashboard-primary'} disabled={pending||!canEdit(draft)||!!settings} onClick={()=>void commit(()=>dashboardWrite(draft,draft),'view')}>{t('Enregistrer')}</Button>
        </>}
        {!id&&list.data&&<span className="text-[12px] text-muted-foreground tabular-nums whitespace-nowrap">{filtered(byCategory(category)).length} {t(filtered(byCategory(category)).length===1?'tableau de bord':'tableaux de bord')}</span>}
        {!id&&<Button variant="ghost" className={control+' query-primary ml-auto'} disabled={!write||pending||list.isError} onClick={()=>ask('create')}>+ {t('Nouveau tableau de bord')}</Button>}
      </header>
      {!id&&<div className="query-filter-toolbar">
        <LibrarySearch value={search} onChange={setSearch} label={t('Rechercher un tableau de bord')} placeholder={t('Rechercher un tableau de bord')} clear={t('Effacer la recherche')}/>
        <div className="query-technology" role="group" aria-label={t('Visibilité')}>
          {(['','private','shared'] as const).map(value=><Button variant="ghost" type="button" key={value} aria-pressed={visibility===value} onClick={()=>setVisibility(value)}>{t(value==='private'?'Privés':value==='shared'?'Partagés':'Tous')}</Button>)}
        </div>
        <LibraryDensity compact={density!=='comfortable'} onChange={setDensity} label={t('Densité')} comfortable={t('Confortable')} compactLabel={t('Compact')}/>
      </div>}
      {pendingKpi&&<div className="flex items-center gap-2 border-b border-border px-3 py-1 text-xs">
        <span>{definitions.find(item=>item.id===pendingKpi)?.name??t('KPI utilisateur')}</span>
        {isEditing&&draft?<Button size="sm" variant="outline" disabled={!canEdit(draft)||draft.widgets.length>=24||!definitions.some(item=>item.id===pendingKpi)} onClick={()=>{addWidget(pendingKpi);clearPendingKpi?.();}}>{t('Ajouter au tableau de bord')}</Button>:<span className="text-muted-foreground">{t('Ouvrez un tableau de bord modifiable pour ajouter ce KPI.')}</span>}
        <Button size="sm" variant="ghost" onClick={clearPendingKpi}>{t('Annuler')}</Button>
      </div>}
      {error&&<p role="alert" className="px-3 py-2 text-sm text-danger">{t(error)}</p>}
      {id ? detail.isError ? <p role="alert" className="p-3 text-sm text-danger">{t(getError(detail.error))}</p>:!current?<p role="status" className="p-3 text-sm">{t('Chargement du tableau de bord…')}</p>:<>
        <div className="dashboard-widget-grid visual-canvas" data-drop={dropTarget==='canvas'} onDragOver={event=>selectDrop(event,'canvas')} onDrop={event=>dropKpi(event)} ref={grid} style={{gridAutoRows:layoutRow+'px'}}>
          {current.widgets.map((savedWidget,index)=>{
            const widget=editor&&savedWidget.graph?.id===editor.graph.id
              ? {...savedWidget,graph:editor.graph,title:editor.title}
              : savedWidget;
            const definition=NETWORK_KPIS.find(k=>k.id===widget.kpi);
            const first=widget.graph?.series[0];
            const base=first?definitions.find(item=>item.id===first.kpi.split('\0')[0]):definition;
            const title=widget.title||first?.alias||(english?base?.en??base?.name:base?.name)||first?.kpi||widget.kpi||t('Graphique');
            const graphId=widget.graph?.id??String(index);
            const editable=!!draft&&!preview;
            const start=(event:React.PointerEvent<HTMLElement>,mode:DragMode)=>{
              if(!editable||event.button!==0)return;
              event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);if(widget.graph)focusGraph(widget.graph);
              setDragging({index,original:widget.layout,mode,left:event.clientX,top:event.clientY,pointer:event.pointerId});
            };
            const move=(event:React.PointerEvent<HTMLElement>)=>{
              if(!dragging||dragging.index!==index||dragging.pointer!==event.pointerId||!grid.current)return;
              const dx=Math.round((event.clientX-dragging.left)/(grid.current.clientWidth/12));
              const dy=Math.round((event.clientY-dragging.top)/layoutRow);
              const o=dragging.original;
              place(index,dragging.mode==='move'?{...o,x:o.x+dx,y:o.y+dy}:{...o,w:o.w+(dragging.mode==='height'?0:dx),h:o.h+(dragging.mode==='width'?0:dy)});
            };
            const keyboard=(event:React.KeyboardEvent,mode:DragMode)=>{
              const delta:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
              const direction=delta[event.key];
              if(!direction)return;
              event.preventDefault();
              const [dx,dy]=direction, position=widget.layout;
              place(index,mode==='move'?{...position,x:position.x+dx,y:position.y+dy}:{...position,w:position.w+(mode==='height'?0:dx),h:position.h+(mode==='width'?0:dy)});
            };
            return <article className={`dashboard-widget ${fullGraph===graphId?'visual-fullscreen':''}`} key={graphId} data-selected={editable&&!!widget.graph&&(editor?.graph.id??selectedGraph)===graphId} data-drop={dropTarget===graphId} onDragOver={event=>selectDrop(event,graphId)}
              onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setDropTarget(undefined);}} onDrop={event=>dropKpi(event,index)} onClick={()=>{if(editable&&widget.graph)focusGraph(widget.graph);}} style={{gridColumn:(widget.layout.x+1)+' / span '+widget.layout.w,gridRow:(widget.layout.y+1)+' / span '+widget.layout.h}}>
              <header className="kpi-heading">{(editable||widget.graph?.showTitle!==false)&&<h3 title={title}>{title}</h3>}
                {!editable&&<div className="ml-auto"><ActionMenu label={t('Actions')+' '+title}>
                  <DropdownMenuItem onSelect={()=>setFullGraph(fullGraph===graphId?undefined:graphId)}><Maximize2/>{t(fullGraph===graphId?'Fermer':'Plein écran')}</DropdownMenuItem>
                </ActionMenu></div>}
                {editable&&<div className="ml-auto flex gap-1">
                  <Button variant="ghost" className={control+' dashboard-drag'} aria-label={t('Déplacer')+' '+title} onKeyDown={e=>keyboard(e,'move')} onPointerDown={e=>start(e,'move')} onPointerMove={move} onLostPointerCapture={()=>setDragging(undefined)}><GripVertical size={14}/></Button>

                  <ActionMenu label={t('Actions')+' '+title}>
                    <DropdownMenuItem disabled={!widget.graph} onSelect={()=>configure(index)}><Pencil/>{t('Modifier')}</DropdownMenuItem>
                    <DropdownMenuItem disabled={draft.widgets.length>=24} onSelect={()=>duplicateWidget(savedWidget)}><Copy/>{t('Dupliquer')}</DropdownMenuItem>
                    <DropdownMenuItem onSelect={()=>setFullGraph(fullGraph===graphId?undefined:graphId)}><Maximize2/>{t(fullGraph===graphId?'Fermer':'Plein écran')}</DropdownMenuItem>
                    <DropdownMenuSeparator/>
                    <DropdownMenuItem className="dashboard-action-danger" onSelect={()=>{updateWidgets(draft.widgets.filter((_,i)=>i!==index));if(selectedGraph===graphId)setSelectedGraph(undefined);if(editor?.graph.id===graphId)closeSettings();}}><Trash2/>{t('Supprimer')}</DropdownMenuItem>
                  </ActionMenu>
                </div>}
              </header>
              {renderGraph(widget,current,editable)}
              {editable&&(['width','height','resize'] as const).map(mode=><button key={mode} type="button" className={'dashboard-resize-'+mode} aria-label={t(mode==='width'?'Redimensionner la largeur':mode==='height'?'Redimensionner la hauteur':'Redimensionner')+' '+title}
                onKeyDown={e=>keyboard(e,mode)} onPointerDown={e=>start(e,mode)} onPointerMove={move} onLostPointerCapture={()=>setDragging(undefined)}/>) }
            </article>;
          })}
        </div>
        {!current.widgets.length&&<p className="p-3 text-sm text-muted-foreground">{t('Aucun widget')}</p>}
      </>:<div className="query-table-scroll scroll-thin">
        <table className={`query-table ${density!=='comfortable'?'query-compact':''}`} aria-label={t(categories[category]??categories[0])}>
          <colgroup><col style={{width:42}}/><col/><col style={{width:'13%'}}/><col style={{width:'13%'}}/><col style={{width:70}}/><col style={{width:165}}/><col style={{width:115}}/></colgroup>
          <thead><tr>{columns.map(column=><th key={column} scope="col" aria-label={column==='Favori'?t(column):undefined}>{column==='Favori'?<Star size={14} aria-hidden="true"/>:t(column)}</th>)}</tr></thead>
          <tbody>{filtered(byCategory(category)).map(item=><tr key={item.id}>
            <td><Button variant="ghost" size="icon" className="query-icon-button" aria-label={t('Favori')+' '+item.name} aria-pressed={favoriteIds.includes(item.id)} onClick={()=>toggleFavorite(item.id)}><Star fill={favoriteIds.includes(item.id)?'currentColor':'none'}/></Button></td>
            <td><Button variant="ghost" className="query-name min-w-0 max-w-full truncate text-left hover:underline" title={item.name} onClick={()=>select(item.id)}>{item.name}</Button></td><td>{item.owner_role===SYSTEM_OWNER?t('Système'):item.owner_role===role?t('Vous'):item.owner_role}</td><td>{t(item.visibility==='shared'?'Partagé':'Privé')}</td><td>{item.widget_count}</td><td>{item.owner_role===SYSTEM_OWNER?'—':timestamp(item.updated_at_ns)}</td>
            <td><div className="dashboard-row-actions">
              <Button variant="ghost" size="icon" aria-label={t('Ouvrir')+' '+item.name} title={t('Ouvrir')} onClick={()=>select(item.id)}><FolderOpen/></Button>
              {canEdit(item)&&<Button variant="ghost" size="icon" aria-label={t('Modifier')+' '+item.name} title={t('Modifier')} onClick={()=>select(item.id,true)}><Pencil/></Button>}
              <ActionMenu label={t('Actions')+' '+item.name}>
              <DropdownMenuItem onSelect={()=>select(item.id)}><FolderOpen/>{t('Ouvrir')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={()=>toggleFavorite(item.id)}><Star/>{t(favoriteIds.includes(item.id)?'Retirer des favoris':'Ajouter aux favoris')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={()=>void exportDashboard(item)}><Download/>{t('Exporter (JSON)')}</DropdownMenuItem>
              {canEdit(item)&&<DropdownMenuItem onSelect={()=>select(item.id,true)}><Pencil/>{t('Modifier')}</DropdownMenuItem>}
              {write&&<DropdownMenuItem onSelect={()=>ask('duplicate',item)}><Copy/>{t('Dupliquer')}</DropdownMenuItem>}
              {canEdit(item)&&<>
                <DropdownMenuItem onSelect={()=>ask('rename',item)}><Pencil/>{t('Renommer')}</DropdownMenuItem>
                <DropdownMenuItem onSelect={()=>ask('share',item)}><Share2/>{t('Partager')}</DropdownMenuItem>
                <DropdownMenuSeparator/>
                <DropdownMenuItem className="dashboard-action-danger" onSelect={()=>ask('delete',item)}><Trash2/>{t('Supprimer')}</DropdownMenuItem>
              </>}
            </ActionMenu></div></td>
          </tr>)}
          {!filtered(byCategory(category)).length&&<tr><td className="query-empty" colSpan={columns.length}><p role="status">{t(list.isError?getError(list.error):list.isPending?'Chargement des tableaux de bord…':search||visibility?'Aucun résultat':category===1?'Aucun favori':category===4?'Aucun tableau partagé':'Aucun tableau de bord')}</p>
</td></tr>}
          </tbody>
        </table>
      </div>}
    </div>
    {isEditing&&draft&&settings?.kind==='dashboard'&&<DashboardDetailsEditor metadata={draft} t={t}
      width={settingsWidth} resize={setSettingsWidth} onClose={closeSettings} onApply={metadata=>{
        setDraft(current=>current?{...current,...metadata}:current);
        closeSettings();
      }}/>}
    {isEditing&&draft&&editor&&<DashboardGraphEditor definitions={definitions} userKpis={api.users.data?.data??[]} key={editor.graph.id}
      graph={editor.graph} title={editor.title} now={clock} english={english} t={t}
      width={settingsWidth} resize={setSettingsWidth} onClose={closeSettings}
      onGraph={graph=>setSettings({...editor,graph})} onTitle={title=>setSettings({...editor,title})}
      onApply={(graph,title)=>{
        setDraft(current=>current?{...current,widgets:current.widgets.map(widget=>widget.graph?.id===graph.id?{...widget,graph,title}:widget)}:current);
        closeSettings();
      }}/>}
    {dialog&&<div className="dashboard-overlay" onMouseDown={event=>{if(event.target===event.currentTarget&&!pending){setDialog(undefined);setError('');}}}><form className="dashboard-dialog dashboard-create" role="dialog" aria-modal="true" aria-label={t(actions[dialog.action])} onSubmit={event=>{
      event.preventDefault(); const {action,target,fields}=dialog;
      void commit(async()=>{
        if(action==='create')return dashboardWrite(fields);
        if(!target)throw new Error('No dashboard selected');
        const builtIn=isSystemDashboard(target.id)?systemDashboard(target.id):undefined;
        const saved=builtIn??await dashboardGet(target.id);
        if(action==='delete')return dashboardDelete(saved.id,target.revision);
        if(action==='duplicate'){
          const migrated=prepareDashboardEdit(saved);
          const widgets=migrated.widgets.map(widget=>widget.graph?{...widget,graph:cloneGraph(widget.graph)}:widget);
          return dashboardWrite({...fields,visibility:'private',widgets});
        }
        const patched={...saved,...(action==='rename'?{name:fields.name}:action==='share'?{visibility:fields.visibility}:{})};
        return dashboardWrite(patched,saved);
      },action==='delete'?'list':'view');
    }}>
      <header className="dashboard-create-head">
        <span className="dashboard-create-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg></span>
        <h3>{t(actions[dialog.action])}</h3>
        <Button variant="ghost" type="button" className="dashboard-create-close" aria-label={t('Fermer')} disabled={pending} onClick={()=>{setDialog(undefined);setError('');}}>×</Button>
      </header>
      {dialog.action==='delete'?<p className="text-sm">{t('Supprimer')} « {dialog.target?.name} » ?</p>:<>
        {dialog.action!=='share'&&<label><span>{t('Nom')} <b className="text-danger" aria-hidden="true">*</b></span><input className="dashboard-field" required maxLength={80} autoFocus placeholder={t('Ex. 5G SA Performance')} value={dialog.fields.name} onChange={e=>setDialog({...dialog,fields:{...dialog.fields,name:e.target.value}})}/></label>}
        {dialog.action==='create'&&<label><span className="flex items-center gap-2">{t('Description')}<em className="dashboard-optional">{t('Facultatif')}</em></span><textarea className="dashboard-field" rows={3} maxLength={500} placeholder={t('Description du dashboard…')} value={dialog.fields.description} onChange={e=>setDialog({...dialog,fields:{...dialog.fields,description:e.target.value}})}/></label>}
        {['create','share'].includes(dialog.action)&&<fieldset className="dashboard-visibility"><legend>{t('Visibilité')}</legend>
          {([['private','Privé','Accessible uniquement par vous'],['shared','Partagé','Visible par les autres utilisateurs']] as const).map(([value,label,hint])=><label key={value} className={dialog.fields.visibility===value?'is-selected':''}>
            <input type="radio" name="dashboard-visibility" value={value} checked={dialog.fields.visibility===value} onChange={()=>setDialog({...dialog,fields:{...dialog.fields,visibility:value}})}/>
            <span><strong>{t(label)}</strong><small>{t(hint)}</small></span>
          </label>)}
        </fieldset>}
      </>}
      {dialog.action==='duplicate'&&isSystemDashboard(dialog.target?.id)&&<p className="text-xs text-muted-foreground">{t('La copie reprend les KPI, la disposition et les types de graphique.')}</p>}
      {error&&<p role="alert" className="text-sm text-danger">{t(error)}</p>}
      <footer className="dashboard-create-foot"><Button variant="ghost" type="button" className="dashboard-btn" disabled={pending} onClick={()=>{setDialog(undefined);setError('');}}>{t('Annuler')}</Button><Button variant="ghost" className="dashboard-btn dashboard-btn-primary" disabled={pending}>{t(dialog.action==='create'?'Créer le dashboard':dialog.action==='delete'?'Supprimer':'Confirmer')}</Button></footer>
    </form></div>}
  </section>;
}
