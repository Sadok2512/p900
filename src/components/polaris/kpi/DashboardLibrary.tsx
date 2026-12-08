import { useAnalyzerKpis } from './user-kpi-api';
import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Download, Folder, FolderOpen, Maximize2, Minimize2, PanelLeftOpen, PanelLeftClose, PanelsTopLeft, Eye, FileJson, Server, UserRound, UsersRound, Settings2, Pencil, Plus, Share2, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import ActionMenu from './ActionMenu';
import { TreeBranch, TreeLeaf } from './WorkspaceTree';
import { queryOptions, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthMe } from '@/lib/polaris-api';
import { LibraryResizeHandle, LibrarySearch, LibrarySidebarHeading, libraryWidth, useLibraryPreference } from '../LibraryControls';
import { LibraryDataTable, LibraryFavorite, LibraryOwner } from '../LibraryDataTable';
import { DASHBOARD_TECHNOLOGIES, dashboardTechnology, type DashboardTechnology } from './dashboard-technology';
import { DashboardTechnologyBadge } from './DashboardTechnologyBadge';
import { PolarisApiError } from '@/lib/polaris-api/client';
import { isSystemDashboard, systemDashboard, systemSummaries, SYSTEM_OWNER } from './system-dashboards';
import { dashboardDelete, dashboardGet, dashboardList, dashboardWrite, fits, type Dashboard, type Metadata, type Summary, type Widget, type Layout } from './dashboard-api';
import { NETWORK_KPIS } from './network-kpis';
import { DEFAULT_DASHBOARD_GRAPH_RANGE, prepareDashboardEdit, validateGraphDraft } from './dashboard-graphs';
import WidgetInsertion from './WidgetInsertion';
import DashboardGraphEditor, { DashboardDetailsEditor } from './DashboardGraphEditor';
import { GraphResources } from './GraphSettings';
import DashboardGrid from './DashboardGrid';
import DashboardContentEditor from './DashboardContentEditor';
import { newContent, type DashboardContent, type WidgetType } from './dashboard-content';
import { newGraphId } from './visual-graph';
import { alignWidgets, clampSize, GridColumns, reorderWidgets, withDefaultSize, type ColumnCount, type WidgetSize } from './GridColumns';
import { accepts, cloneGraph, createGraph, graphKinds, graphSeries, numericXOptions, type Graph } from './visual-graph';
import { DEFAULT_AGGREGATION } from './temporal-aggregation';
import './dashboard-library.css';

const categories=['Bibliothèque','Favoris','Tableaux de bord système','Mes tableaux de bord','Tableaux de bord partagés'] as const;
const tableColumns=[
  {key:'fav',fr:'Favori',en:'Favorite',width:44,min:44},
  {key:'name',fr:'Nom',en:'Name',width:290,min:170,sort:true},
  {key:'owner',fr:'Propriétaire',en:'Owner',width:146,min:115,sort:true},
  {key:'technology',fr:'Technologie',en:'Technology',width:170,min:88,sort:true},
  {key:'visibility',fr:'Visibilité',en:'Visibility',width:105,min:74,sort:true},
  {key:'widgets',fr:'Widgets',en:'Widgets',width:76,min:64,numeric:true,sort:true},
  {key:'modified',fr:'Dernière modification',en:'Last modified',width:172,min:125,sort:true},
  {key:'actions',fr:'Actions',en:'Actions',width:150,min:121},
];
const blank:Metadata={name:'',description:'',visibility:'private'};
const control='kpi-control';
type Translate=(text:string)=>string;
type Action='create'|'rename'|'duplicate'|'share'|'delete';
const actions:Record<Action,string>={create:'Nouveau dashboard',rename:'Renommer',duplicate:'Dupliquer',share:'Partager',delete:'Supprimer'};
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

export default function DashboardLibrary({t,english=false,pendingKpi,clearPendingKpi,initialId,initialEdit=false,active=true,onOpenTab,onLibrary,onTabState}:{
  t:Translate;english?:boolean;pendingKpi?:string;clearPendingKpi?:()=>void;initialId?:string;initialEdit?:boolean;active?:boolean;
  onOpenTab?:(id:string,name:string,edit:boolean)=>void;onLibrary?:()=>void;onTabState?:(name:string,dirty:boolean)=>void;
}) {
  const api=useAnalyzerKpis();
  const definitions=[...NETWORK_KPIS,...api.definitions.filter(item=>item.status==='computed'&&!!item.unit),...api.personal];
  const auth=useAuthMe();
  const role=auth.data?.data?.['role'];
  const write=auth.data?.data?.['authenticated']===true&&(role==='operator'||role==='administrator');
  const canEdit=(dashboard:Pick<Summary,'owner_role'|'owner_user_id'>)=>write&&dashboard.owner_role!==SYSTEM_OWNER&&
    (role==='administrator'||(dashboard.owner_user_id?dashboard.owner_user_id===api.accountId:dashboard.owner_role===role));
  const scope=String(api.accountId??role??'');
  const queryClient=useQueryClient();
  const listKey=['polaris','dashboard-list',scope];
  const list=useQuery({queryKey:listKey,queryFn:({signal})=>dashboardList(signal),enabled:!auth.isPending,retry:false});
  const [category,setCategory]=useState(0);
  const [collapsed,setCollapsed]=useLibraryPreference<boolean>('polaris-dashboard-library-collapsed',false);
  const [storedWidth,setSideWidth]=useLibraryPreference('polaris-dashboard-library-width',libraryWidth.initial);
  const sideWidth=Math.max(libraryWidth.min,Math.min(libraryWidth.max,storedWidth));
  const [widths,setWidths]=useState<Record<string,number>>({});
  const widthKey='polaris-dashboard-library-columns:'+scope;
  useEffect(()=>{
    try {
      const stored:unknown=JSON.parse(localStorage.getItem(widthKey)??'null');
      setWidths(stored&&typeof stored==='object'&&!Array.isArray(stored)?stored as Record<string,number>:{});
    } catch {setWidths({});}
  },[widthKey]);
  const saveWidths=(next:Record<string,number>)=>{
    setWidths(next);
    try {localStorage.setItem(widthKey,JSON.stringify(next));} catch {}
  };
  const [search,setSearch]=useState('');
  const [technology,setTechnology]=useState<DashboardTechnology|''>('');
  const [visibility,setVisibility]=useState<Metadata['visibility']|''>('');
  const [selectedRow,setSelectedRow]=useState<string>();
  const [id,setId]=useState<string|undefined>(initialId);
  const [sort,setSort]=useState<[string,1|-1]>(['name',1]);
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
  // View and Fullscreen show the unsaved draft read-only, so switching modes never resets sizes, positions or properties.
  const current=draft?.id===id?draft:detail.data;
  const columns=current?.columns;
  // Saved configuration (detail.data), dashboard draft (draft) and widget editing state (settings) stay distinct.
  const baseline=useMemo(()=>detail.data?JSON.stringify(prepareDashboardEdit(detail.data)):'',[detail.data]);
  const dirty=!!draft&&JSON.stringify(draft)!==baseline;
  useEffect(()=>{if(current)onTabState?.(current.name,dirty);},[current?.name,dirty,onTabState]);
  const [selectedGraph,setSelectedGraph]=useState<string>();
  const [resources,setResources]=useState('dash');
  const [settings,setSettings]=useState<{kind:'dashboard'}|{kind:'widget';graph:Graph;title:string}|{kind:'content';id:string}>();
  const editor=settings?.kind==='widget'?settings:undefined;
  const [settingsWidth,setSettingsWidth]=useState(360);
  const closeSettings=()=>setSettings(undefined);
  const [editOnOpen,setEditOnOpen]=useState(initialEdit);
  const [fullGraph,setFullGraph]=useState<string>();
  /** Fullscreen mode: the whole dashboard fills the workspace, in normal flow, without sidebars or editing controls. */
  const [wide,setWide]=useState(false);
  const [reveal,setReveal]=useState<string>();
  useEffect(()=>{
    if(!reveal)return;
    // Scroll only the dashboard canvas: scrollIntoView also moves outer frames, which makes an embedded page jump.
    const target=document.querySelector<HTMLElement>('.dashboard-workspace [data-widget-id="'+reveal+'"]');
    const canvas=target?.closest<HTMLElement>('.dashboard-widget-grid');
    if(target&&canvas){
      const box=target.getBoundingClientRect(),view=canvas.getBoundingClientRect();
      if(box.bottom>view.bottom-68)canvas.scrollTop+=box.bottom-view.bottom+68;
      else if(box.top<view.top)canvas.scrollTop+=box.top-view.top;
    }
    setReveal(undefined);
  },[reveal]);
  const isEditing=!!draft&&!preview&&!wide;
  const resetSelection=()=>{setSelectedGraph(undefined);setResources('dash');setFullGraph(undefined);setWide(false);closeSettings();};
  /** Leaves Edit mode without losing anything: an untouched draft is dropped, a modified one stays and is shown read-only. */
  const view=()=>{
    if(draft&&!dirty)setDraft(undefined);
    setPreview(!!draft&&dirty);closeSettings();setFullGraph(undefined);
  };
  useEffect(()=>{
    if(!wide||!active)return;
    // A maximised graph handles its own Escape first; the next one leaves Fullscreen for View mode.
    const close=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!fullGraph)setWide(false);};
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[wide,active,fullGraph]);
  const [clock,setClock]=useState(()=>Math.floor(Date.now()/60_000)*60_000);
  useEffect(()=>{
    if(editOnOpen&&detail.data?.id===id&&detail.data){
      if(canEdit(detail.data)){setDraft(prepareDashboardEdit(detail.data));setSettings({kind:'dashboard'});}
      setEditOnOpen(false);
    }
  },[editOnOpen,detail.data,id,role,write]);
  // Les tableaux système s’ajoutent à la liste servie ; tant que la liste n’est pas servie, rien n’est montré (états d’erreur et de chargement inchangés).
  const dashboards=list.data?[...systemSummaries(),...list.data]:[];
  const byCategory=(index:number)=>dashboards.filter(item=>index===0||index===1&&favoriteIds.includes(item.id)||index===2&&item.owner_role===SYSTEM_OWNER||index===3&&(item.owner_user_id?item.owner_user_id===api.accountId:item.owner_role===role)||index===4&&item.visibility==='shared'&&(item.owner_user_id?item.owner_user_id!==api.accountId:item.owner_role!==role)&&item.owner_role!==SYSTEM_OWNER);
  const matchesMetadata=(item:Summary)=>(!visibility||item.visibility===visibility)
    && [item.name,item.description].some(text=>text?.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const candidates=id?[]:byCategory(category).filter(matchesMetadata);
  // The list does not serve the classification: it is read from each dashboard, cached per revision.
  const remote=candidates.filter(item=>!isSystemDashboard(item.id));
  const sources=useQueries({queries:remote.map(item=>queryOptions({
    queryKey:['polaris','dashboard-technology',scope,item.id,item.revision],
    queryFn:({signal})=>dashboardGet(item.id,signal),
    initialData:()=>{
      const cached=queryClient.getQueryData<Dashboard>(['polaris','dashboard',scope,item.id]);
      return cached?.revision===item.revision?cached:undefined;
    },
    staleTime:Infinity,retry:false,
  }))});
  const byId=new Map(remote.map((item,index)=>[item.id,sources[index]] as const));
  const technologies=new Map(candidates.map(item=>{
    const source=systemDashboard(item.id)??byId.get(item.id)?.data;
    return [item.id,source?dashboardTechnology(source.technology):undefined] as const;
  }));
  const filtered=(items:Summary[])=>items.filter(matchesMetadata).filter(item=>!technology||technologies.get(item.id)===technology);
  const rows=filtered(candidates).sort((a,b)=>{
    const key=sort[0];
    const value=(item:Summary)=>key==='widgets'?item.widget_count:key==='owner'?item.owner_role:key==='visibility'?item.visibility:
      key==='technology'?technologies.get(item.id)??'':key==='modified'?item.updated_at_ns:item.name;
    return sort[1]*String(value(a)).localeCompare(String(value(b)),english?'en':'fr',{numeric:true});
  });
  const pendingTechnology=sources.some(source=>source.isPending);
  const failedTechnology=sources.some(source=>source.isError);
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
  const select=(next?:string,edit=false)=>{
    if(next&&onOpenTab){
      if(next===id&&edit&&current&&!draft&&canEdit(current)){setDraft(prepareDashboardEdit(current));setSettings({kind:'dashboard'});}
      else onOpenTab(next,dashboards.find(item=>item.id===next)?.name??current?.name??t('Tableau de bord'),edit);
      return true;
    }
    if(!next&&initialId&&onLibrary){onLibrary();return true;}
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
      if(!initialId&&onOpenTab&&open!=='list'&&!('deleted' in out)){
        onOpenTab(out.id,out.name,open==='edit');
        return;
      }
      setId(open==='list'?initialId:out.id);setDraft(open==='edit'&&!('deleted' in out)?prepareDashboardEdit(out):undefined);
      if(open==='edit')setCategory(3);
    } catch (problem){setError(getError(problem));}
    finally{setPending(false);}
  };
  const ask=(action:Action,target?:Summary)=>{
    if(draft&&!window.confirm(t('Abandonner les modifications non enregistrées ?')))return;
    setError('');setDialog({action,...(target?{target}:{}),fields:target?{name:action==='duplicate'?target.name.slice(0,70)+' — copie':target.name,description:target.description,visibility:action==='duplicate'?'private':target.visibility}:blank});
  };
  const updateWidgets=(widgets:Widget[])=>setDraft(value=>value?{...value,widgets:columns?alignWidgets(widgets,columns):widgets}:value);
  const resizeWidget=(index:number,size:WidgetSize)=>setDraft(value=>{
    const widget=value?.widgets[index];
    if(!value||!widget)return value;
    const next=clampSize(widget,size);
    if(next.w===widget.layout.w&&next.h===widget.layout.h)return value;
    const count=value.columns??2;
    return {...value,columns:count,widgets:alignWidgets(value.widgets.map((item,i)=>i===index?{...item,layout:{...item.layout,...next}}:item),count)};
  });
  // Live editing: a valid graph change reaches the draft at once; an incomplete one stays in the panel only.
  const liveGraph=(graph:Graph,title:string)=>{
    setSettings({kind:'widget',graph,title});
    if(validateGraphDraft(graph,clock,definitions))return;
    setDraft(value=>{
      if(!value)return value;
      const count=value.columns??2;
      const previous=value.widgets.find(widget=>widget.graph?.id===graph.id);
      const widgets=value.widgets.map(widget=>{
        if(widget.graph?.id!==graph.id)return widget;
        const updated={...widget,graph,title};
        return previous?.graph?.rowColumns===graph.rowColumns?updated:withDefaultSize(updated,count);
      });
      return previous?.graph?.rowColumns===graph.rowColumns?{...value,widgets}:{...value,columns:count,widgets:alignWidgets(widgets,count)};
    });
  };
  const place=(index:number,layout:Layout)=>{
    if(!draft||!fits(layout,draft.widgets.filter((_,i)=>i!==index)))return;
    updateWidgets(draft.widgets.map((item,i)=>i===index?{...item,layout}:item));
  };
  const focusGraph=(graph:Graph)=>setSelectedGraph(graph.id);
  const configure=(index:number)=>{
    const widget=draft?.widgets[index];
    if(widget?.content){
      setSelectedGraph(widget.content.id);
      if(settings?.kind!=='content'||settings.id!==widget.content.id)setSettings({kind:'content',id:widget.content.id});
      return;
    }
    if(!widget?.graph)return;
    focusGraph(widget.graph);
    if(editor?.graph.id===widget.graph.id)return;
    setFullGraph(undefined);
    setSettings({kind:'widget',graph:widget.graph,title:widget.title});
  };
  const insertWidget=(type:WidgetType,index:number,kpi?:string)=>{
    if(!isEditing||!draft||draft.widgets.length>=24)return;
    const count=draft.columns??2;
    const base={kpi:kpi??'',title:'',window_s:3600,step_s:900,layout:{x:0,y:0,w:12,h:6}};
    const widget:Widget=withDefaultSize(type==='graph'?{...base,graph:{...createGraph(kpi?[graphSeries(kpi,0)]:[]),time:DEFAULT_DASHBOARD_GRAPH_RANGE,aggregation:DEFAULT_AGGREGATION}}
      :{...base,content:newContent(type)},count);
    const next=draft.widgets.slice();
    next.splice(index,0,widget);
    setError('');
    setDraft({...draft,columns:count,widgets:alignWidgets(next,count)});
    setSelectedGraph(widget.graph?.id??widget.content?.id);
    setReveal(widget.graph?.id??widget.content?.id);
    setFullGraph(undefined);
    if(widget.graph){
      setResources('catalog');setCollapsed(false);
      setSettings({kind:'widget',graph:widget.graph,title:widget.title});
    }else if(widget.content)setSettings({kind:'content',id:widget.content.id});
  };
  const addWidget=(kpi?:string)=>insertWidget('graph',draft?.widgets.length??0,kpi);
  const addKpi=(kpi:string,index?:number)=>{
    if(!isEditing||!draft||!definitions.some(definition=>definition.id===kpi))return;
    const target=index??draft.widgets.findIndex(widget=>widget.graph?.id===(editor?.graph.id??selectedGraph));
    const widget=draft.widgets[target];
    if(!widget){addWidget(kpi);return;}
    const editingTarget=editor?.graph.id===widget.graph?.id?editor:undefined;
    if(widget.content?.type==='value'){
      updateWidgets(draft.widgets.map((item,i)=>i===target?{...item,kpi,content:{...widget.content!,reduction:'latest'} as DashboardContent}:item));
      setSelectedGraph(widget.content.id);
      setSettings({kind:'content',id:widget.content.id});
      return;
    }
    const graph=editingTarget?.graph??widget.graph;if(!graph)return;
    if(graph.series.length>=12){setError('Limite de douze séries par graphique atteinte.');return;}
    const axis=accepts(graph,kpi,'left',undefined,definitions)?'left':accepts(graph,kpi,'right',undefined,definitions)?'right':undefined;
    if(!axis){setError('Unités incompatibles avec les axes de ce graphique.');return;}
    const series=graphSeries(kpi,graph.series.length,axis);
    if(graph.xSeries)series.kind='points';
    const updated={...graph,series:[...graph.series,series]};
    if(graph.xSeries&&!numericXOptions(updated).some(item=>item.id===graph.xSeries)){setError('Le KPI doit utiliser les mêmes tranches pour l’axe X numérique.');return;}
    if(!graphKinds(updated,definitions).includes(updated.kind))updated.kind=graphKinds(updated,definitions)[0]!;
    if(editingTarget)liveGraph(updated,editingTarget.title);
    else updateWidgets(draft.widgets.map((item,i)=>i===target?{...item,graph:updated}:item));
    setError('');focusGraph(updated);
  };
  const duplicateWidget=(widget:Widget,index:number)=>{
    if(!draft||draft.widgets.length>=24)return;
    const count=draft.columns??2;
    const graph=widget.graph?cloneGraph(widget.graph):undefined;
    const content=widget.content?{...widget.content,id:newGraphId()}:undefined;
    const copy={...widget,...(graph?{graph}:{}),...(content?{content}:{})};
    const next=draft.widgets.slice();
    next.splice(index+1,0,copy);
    setDraft({...draft,columns:count,widgets:alignWidgets(next,count)});
    setSelectedGraph(graph?.id??content?.id);
    setReveal(graph?.id??content?.id);
    if(graph)setSettings({kind:'widget',graph,title:widget.title});
    else if(content)setSettings({kind:'content',id:content.id});
  };
  const backToDashboard=()=>{setSelectedGraph(undefined);setSettings({kind:'dashboard'});};
  const contentTarget=settings?.kind==='content'?draft?.widgets.find(item=>item.content?.id===settings.id):undefined;
  const choose=(index:number)=>{if(select())setCategory(index);};
  const dateFormat=new Intl.DateTimeFormat(english?'en-GB':'fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'UTC'});
  const timestamp=(value:string)=>{const date=new Date(Number(value)/1e6);return value&&Number.isFinite(date.getTime())?dateFormat.format(date)+' UTC':'—';};
  return <section className="kpi-workspace dashboard-workspace query-library" data-mode={wide?'fullscreen':isEditing?'edit':'view'}>
    {!collapsed&&!wide&&<nav className="query-sidebar kpi-panel kpi-library dashboard-sidebar" style={{width:sideWidth}} aria-label={t('Bibliothèque de dashboards')}>
      {!id&&<LibrarySidebarHeading title={t('Dashboards')} hide={t('Masquer la bibliothèque')} onHide={()=>setCollapsed(true)}/>}
      {id&&<div className="query-filter-toolbar kpi-dashboard-resources"><div className="query-technology" role="group" aria-label={t('Ressources')}>
        <Button type="button" variant="ghost" aria-pressed={resources==='dash'} onClick={()=>setResources('dash')}>{t('Bibliothèque')}</Button>
        {isEditing&&<Button type="button" variant="ghost" aria-pressed={resources==='catalog'} onClick={()=>setResources('catalog')}>{t('KPI')}</Button>}
      </div><Button type="button" variant="ghost" size="icon" aria-label={t('Masquer la bibliothèque')} onClick={()=>setCollapsed(true)}><PanelLeftClose size={14}/></Button></div>}
      {id&&isEditing&&resources==='catalog'&&<GraphResources definitions={definitions} t={t} english={english} onKpi={addKpi}/>}
      {(!id||!isEditing||resources==='dash')&&<div className="query-filter-toolbar kpi-sidebar-filters-shared">
        <LibrarySearch value={search} onChange={setSearch} label={t('Rechercher un tableau de bord')} placeholder={t('Rechercher un tableau de bord')} clear={t('Effacer la recherche')}/>
      </div>}
      {!collapsed&&(!id||!isEditing||resources==='dash')&&<div className="kpi-tree-scroll scroll-thin">{categories.map((label,index)=><TreeBranch key={label} label={t(label)} count={list.data?byCategory(index).length:'—'} icon={[Folder,Star,Server,UserRound,UsersRound][index]??Folder} initialOpen={index!==0&&index===category} storageKey={'polaris-dashboard-library-category:'+index} expandOnSelect={false} forceOpen={!!search&&index===category} active={index===category} onSelect={()=>choose(index)}>
        {(id?byCategory(index).filter(matchesMetadata):index===category?rows:byCategory(index).filter(matchesMetadata)).map(item=><TreeLeaf key={item.id} label={item.name} accessibleLabel={item.name} icon={PanelsTopLeft}
          active={item.id===id} onSelect={()=>select(item.id)}/>)}
      </TreeBranch>)}</div>}
    </nav>}
    {!collapsed&&!wide&&<LibraryResizeHandle label={t('Largeur de la bibliothèque')} value={sideWidth} min={libraryWidth.min} max={libraryWidth.max}
      onChange={setSideWidth} onReset={()=>setSideWidth(libraryWidth.initial)} className="query-sidebar-resize"/>}
    <div className="query-workspace dashboard-main">
      <header className={'query-toolbar'+(current?' dashboard-toolbar':'')}>
        {collapsed&&!wide&&<Button variant="ghost" type="button" className="query-icon-button" aria-label={t('Afficher la bibliothèque')} title={t('Afficher la bibliothèque')} onClick={()=>setCollapsed(false)}><PanelLeftOpen size={16}/></Button>}
        <h2 title={current?.name}>{current?current.name.trim()||t('Tableau de bord'):t(categories[category]??categories[0])}</h2>
        {current&&<DashboardTechnologyBadge value={dashboardTechnology(current.technology)} english={english}/>}
        {current&&dirty&&<span className="dashboard-unsaved" role="status" aria-label={t('Brouillon non enregistré')} title={t('Brouillon non enregistré')}/>}
        {current&&!wide&&<div className="query-toolbar-actions">
          {isEditing&&draft&&<>
            <GridColumns value={columns??2} english={english} onChange={value=>{
              setDraft(data=>data?{...data,columns:value,widgets:alignWidgets(data.widgets,value,data.columns??2)}:data);
            }}/>
            <Button variant="ghost" className={control} disabled={pending} onClick={()=>{
              if(dirty&&!window.confirm(t('Abandonner les modifications non enregistrées ?')))return;
              setDraft(undefined);setPreview(false);resetSelection();
            }}>{t('Annuler')}</Button>
            <Button variant="ghost" className={control+' dashboard-primary'} disabled={pending||!canEdit(draft)||!draft.name.trim()} onClick={()=>void commit(()=>dashboardWrite(draft,draft),'view')}>{t('Enregistrer')}</Button>
          </>}
          {!isEditing&&<ActionMenu label={t('Actions')+' '+current.name}>
            <DropdownMenuItem onSelect={()=>toggleFavorite(current.id)}><Star/>{t(favoriteIds.includes(current.id)?'Retirer des favoris':'Ajouter aux favoris')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={()=>void exportDashboard(current)}><Download/>{t('Exporter (JSON)')}</DropdownMenuItem>
          </ActionMenu>}
          <div className="dashboard-mode" role="group" aria-label={t('Mode du tableau de bord')}>
            <Button variant="ghost" className={control} aria-pressed={!isEditing} aria-label={t('Lecture')} title={t('Lecture')} onClick={view}><Eye size={14}/><span className="kpi-toolbar-label">{t('Lecture')}</span></Button>
            {canEdit(current)&&<Button variant="ghost" className={control} aria-pressed={isEditing} aria-label={t('Édition')} title={t('Édition')} onClick={()=>{if(!draft)setDraft(prepareDashboardEdit(current));setFullGraph(undefined);setPreview(false);setSelectedGraph(undefined);setSettings({kind:'dashboard'});}}><Pencil size={14}/><span className="kpi-toolbar-label">{t('Édition')}</span></Button>}
            <Button variant="ghost" className={control} aria-pressed={false} aria-label={t('Plein écran')} title={t('Plein écran')} onClick={()=>{view();setWide(true);}}><Maximize2 size={14}/><span className="kpi-toolbar-label">{t('Plein écran')}</span></Button>
          </div>
        </div>}
        {current&&wide&&<Button type="button" variant="ghost" size="icon" className="query-icon-button ml-auto" aria-label={t('Restaurer')} title={t('Restaurer')} onClick={()=>setWide(false)}><Minimize2 size={16}/></Button>}
        {!id&&list.data&&<span className="text-[12px] text-muted-foreground tabular-nums whitespace-nowrap">{rows.length} {t(rows.length===1?'tableau de bord':'tableaux de bord')}</span>}
        {!id&&<div className="query-toolbar-actions"><Button variant="ghost" className={control+' query-primary'} disabled={!write||pending||list.isError} onClick={()=>ask('create')}><Plus className="size-3.5" aria-hidden="true"/>{t('Nouveau tableau de bord')}</Button></div>}
      </header>
      {!id&&<div className="query-filter-toolbar">
        <div className="query-technology" role="group" aria-label={english?'Dashboard technology':'Technologie des tableaux de bord'}>
          {(['',...DASHBOARD_TECHNOLOGIES] as const).map(value=><Button variant="ghost" type="button" key={value} aria-pressed={technology===value} onClick={()=>setTechnology(value)}>{value||(english?'Any':'Toutes')}</Button>)}
        </div>
        <div className="query-technology" role="group" aria-label={t('Visibilité')}>
          {(['','private','shared'] as const).map(value=><Button variant="ghost" type="button" key={value} aria-pressed={visibility===value} onClick={()=>setVisibility(value)}>{t(value==='private'?'Privés':value==='shared'?'Partagés':'Tous')}</Button>)}
        </div>
        <ActionMenu label={english?'Table settings':'Paramètres du tableau'}>
          <DropdownMenuItem onSelect={()=>saveWidths({})}><Settings2/>{english?'Reset columns':'Réinitialiser les colonnes'}</DropdownMenuItem>
        </ActionMenu>
      </div>}
      {pendingKpi&&<div className="flex items-center gap-2 border-b border-border px-3 py-1 text-xs">
        <span>{definitions.find(item=>item.id===pendingKpi)?.name??t('KPI utilisateur')}</span>
        {isEditing&&draft?<Button size="sm" variant="outline" disabled={!canEdit(draft)||draft.widgets.length>=24||!definitions.some(item=>item.id===pendingKpi)} onClick={()=>{addWidget(pendingKpi);clearPendingKpi?.();}}>{t('Ajouter au tableau de bord')}</Button>:<span className="text-muted-foreground">{t('Ouvrez un tableau de bord modifiable pour ajouter ce KPI.')}</span>}
        <Button size="sm" variant="ghost" onClick={clearPendingKpi}>{t('Annuler')}</Button>
      </div>}
      {error&&<p role="alert" className="px-3 py-2 text-sm text-danger">{t(error)}</p>}
      {id ? detail.isError ? <p role="alert" className="p-3 text-sm text-danger">{t(getError(detail.error))}</p>:!current?<p role="status" className="p-3 text-sm">{t('Chargement du tableau de bord…')}</p>:<>
        <DashboardGrid widgets={current.widgets}
          active={active} columns={columns??(isEditing?2:undefined)} onOrder={(from,to)=>{
            if(draft){const count=draft.columns??2;setDraft({...draft,columns:count,widgets:alignWidgets(reorderWidgets(draft.widgets,from,to),count)});}
          }} onResize={resizeWidget}
          editable={isEditing} selected={editor?.graph.id??selectedGraph} fullscreen={fullGraph}
          onFocus={focused=>{
            const index=isEditing&&draft?draft.widgets.findIndex(widget=>(widget.graph?.id??widget.content?.id)===focused):-1;
            if(index>=0)configure(index);else setSelectedGraph(focused);
          }} onFullscreen={setFullGraph} onPlace={place} onKpi={addKpi} onEdit={configure}
          onDuplicate={index=>{const widget=draft?.widgets[index];if(widget)duplicateWidget(widget,index);}}
          onRemove={index=>{
            if(!draft)return;
            const graphId=draft.widgets[index]?.graph?.id??draft.widgets[index]?.content?.id;
            updateWidgets(draft.widgets.filter((_,i)=>i!==index));
            if(selectedGraph===graphId)setSelectedGraph(undefined);
            if(fullGraph===graphId)setFullGraph(undefined);
            if(editor?.graph.id===graphId||settings?.kind==='content'&&settings.id===graphId)closeSettings();
          }}
          canDuplicate={!!draft&&draft.widgets.length<24} definitions={definitions} time={current.time_range} aggregation={current.aggregation}
          now={clock} english={english} t={t}/>
        {!isEditing&&!current.widgets.length&&<p className="p-3 text-sm text-muted-foreground">{t('Aucun widget')}</p>}
        {isEditing&&draft&&<WidgetInsertion english={english} disabled={draft.widgets.length>=24} onAdd={type=>insertWidget(type,draft.widgets.length)}/>}
      </>:<LibraryDataTable columns={tableColumns} compact english={english} label={t(categories[category]??categories[0])} widths={widths}
        onWidth={(key,width)=>saveWidths({...widths,[key]:width})} sort={sort} onSort={key=>setSort([key,sort[0]===key&&sort[1]===1?-1:1])}>
        {rows.map(item=>{
          const favorite=favoriteIds.includes(item.id);
          const owner=item.owner_role===SYSTEM_OWNER?'system':(item.owner_user_id?item.owner_user_id===api.accountId:item.owner_role===role)?'mine':'shared';
          const tech=technologies.get(item.id);
          const source=byId.get(item.id);
          const unknown=source?.isError?(english?'Technology unavailable':'Technologie indisponible')
            :(english?'Loading technology':'Technologie en cours de chargement');
          return <tr key={item.id} aria-selected={selectedRow===item.id} onClick={()=>setSelectedRow(item.id)} onDoubleClick={()=>select(item.id)}>
            <td><LibraryFavorite active={favorite} label={t('Favori')+' '+item.name}
              title={t(favorite?'Retirer des favoris':'Ajouter aux favoris')} onToggle={()=>toggleFavorite(item.id)}/></td>
            <td><button type="button" className="query-name w-full text-left hover:underline" title={item.name} onClick={()=>select(item.id)}>{item.name}</button></td>
            <td><LibraryOwner kind={owner} label={owner==='system'?t('Système'):owner==='mine'?t('Vous'):item.owner_role}/></td>
            <td>{tech?<DashboardTechnologyBadge value={tech} english={english}/>:<span className="text-muted-foreground" title={unknown}>—</span>}</td>
            <td className="query-secondary"><span className="block truncate" title={t(item.visibility==='shared'?'Partagé':'Privé')}>{t(item.visibility==='shared'?'Partagé':'Privé')}</span></td>
            <td className="text-right tabular-nums">{item.widget_count}</td>
            <td className="query-secondary tabular-nums"><span className="block truncate" title={timestamp(item.updated_at_ns)}>{item.owner_role===SYSTEM_OWNER?'—':timestamp(item.updated_at_ns)}</span></td>
            <td onClick={event=>event.stopPropagation()} onDoubleClick={event=>event.stopPropagation()}><div className="flex items-center justify-end gap-1 relative whitespace-nowrap">
              <Button variant="ghost" size="icon" className="query-icon-button" aria-label={t('Ouvrir')+' '+item.name} title={t('Ouvrir')} onClick={()=>select(item.id)}><FolderOpen className="size-3.5"/></Button>
              {canEdit(item)&&<Button variant="ghost" size="icon" className="query-icon-button" aria-label={t('Modifier')+' '+item.name} title={t('Modifier')} onClick={()=>select(item.id,true)}><Pencil className="size-3.5"/></Button>}
              <ActionMenu label={t('Actions')+' '+item.name}>
              <DropdownMenuItem onSelect={()=>select(item.id)}><FolderOpen/>{t('Ouvrir')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={()=>toggleFavorite(item.id)}><Star/>{t(favoriteIds.includes(item.id)?'Retirer des favoris':'Ajouter aux favoris')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={()=>void exportDashboard(item)}><FileJson/>{t('Exporter (JSON)')}</DropdownMenuItem>
              {canEdit(item)&&<DropdownMenuItem onSelect={()=>select(item.id,true)}><Pencil/>{t('Modifier')}</DropdownMenuItem>}
              {write&&<DropdownMenuItem onSelect={()=>ask('duplicate',item)}><Copy/>{t('Dupliquer')}</DropdownMenuItem>}
              {canEdit(item)&&<>
                <DropdownMenuItem onSelect={()=>ask('rename',item)}><Pencil/>{t('Renommer')}</DropdownMenuItem>
                <DropdownMenuItem onSelect={()=>ask('share',item)}><Share2/>{t('Partager')}</DropdownMenuItem>
                <DropdownMenuSeparator/>
                <DropdownMenuItem className="dashboard-action-danger" onSelect={()=>ask('delete',item)}><Trash2/>{t('Supprimer')}</DropdownMenuItem>
              </>}
            </ActionMenu></div></td>
          </tr>;
        })}
        {!rows.length&&<tr><td className="query-empty" colSpan={tableColumns.length}><p role="status">{technology&&pendingTechnology
          ?(english?'Loading dashboard technology…':'Chargement des technologies…')
          :technology&&failedTechnology?(english?'Some technologies could not be loaded':'Certaines technologies sont indisponibles')
          :t(list.isError?getError(list.error):list.isPending?'Chargement des tableaux de bord…':search||visibility||technology?'Aucun résultat':category===1?'Aucun favori':category===4?'Aucun tableau partagé':'Aucun tableau de bord')}</p></td></tr>}
      </LibraryDataTable>}
    </div>
    {isEditing&&draft&&settings?.kind==='dashboard'&&<DashboardDetailsEditor metadata={draft} english={english} t={t}
      width={settingsWidth} resize={setSettingsWidth} onClose={closeSettings} onChange={metadata=>setDraft(current=>{
        if(!current)return current;
        const {technology:_technology,...kept}=current;
        const count=metadata.columns??current.columns;
        const technology=dashboardTechnology(metadata.technology);
        return {...kept,name:metadata.name,description:metadata.description,visibility:metadata.visibility,
          ...(count?{columns:count}:{}),...(technology!=='ALL'?{technology}:{}),
          widgets:count&&count!==current.columns?alignWidgets(current.widgets,count,current.columns??2):current.widgets};
      })}/>}
    {isEditing&&contentTarget?.content&&<DashboardContentEditor key={contentTarget.content.id} widget={{...contentTarget,content:contentTarget.content}}
      columns={draft?.columns??2} definitions={definitions} width={settingsWidth} resize={setSettingsWidth} onClose={closeSettings} onBack={backToDashboard} now={clock} english={english} t={t}
      onChange={widget=>setDraft(current=>{
        if(!current)return current;
        const widgets=current.widgets.map(item=>item.content?.id===widget.content?.id?widget:item);
        return {...current,widgets:alignWidgets(widgets,current.columns??2)};
      })}/>}
    {isEditing&&draft&&editor&&<DashboardGraphEditor live definitions={definitions} userKpis={api.users.data?.data??[]} key={editor.graph.id}
      graph={editor.graph} title={editor.title} now={clock} english={english} t={t}
      width={settingsWidth} resize={setSettingsWidth} onClose={closeSettings} onBack={backToDashboard}
      onGraph={(graph,title)=>liveGraph(graph,title??editor.title)} onTitle={title=>liveGraph(editor.graph,title)}
      onApply={liveGraph}/>}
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
          return dashboardWrite({...fields,visibility:'private',widgets,...(migrated.columns?{columns:migrated.columns}:{}),...(migrated.technology?{technology:migrated.technology}:{})});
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
