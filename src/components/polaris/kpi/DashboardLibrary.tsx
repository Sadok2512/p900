import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Archive, ChartNoAxesCombined, Copy, Folder, FolderOpen, Layers, Maximize2, PanelRightClose, PanelRightOpen, PanelLeftClose, PanelLeftOpen, PanelsTopLeft, Pencil, Plus, Search, Settings2, Share2, Star, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import ActionMenu from './ActionMenu';
import { TreeBranch } from './WorkspaceTree';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthMe } from '@/lib/polaris-api';
import { accentOf } from '@/lib/polaris-ui/appThemes';
import { PolarisApiError } from '@/lib/polaris-api/client';
import { isSystemDashboard, systemDashboard, systemSummaries, SYSTEM_OWNER } from './system-dashboards';
import { dashboardGet, dashboardList, dashboardWrite, fits, nextLayout, type Dashboard, type Metadata, type Summary, type Widget, type Layout } from './dashboard-api';
import { NETWORK_KPIS } from './network-kpis';
import TimeRangeSelector, { TimeNavigation } from './TimeRangeSelector';
import { DEFAULT_TIME_RANGE, canAutoRefresh, rangeStep, timeBounds, type GraphTimeRange, type TimeRange } from './time-range';
import { dashboardGraphTime, requiresAdvancedTime, widgetTime, widgetAggregation, dashboardGraphAggregation } from './dashboard-time';
import WorkspaceTabs from './WorkspaceTabs';
import GraphSettings, { GraphResources } from './GraphSettings';
import VisualGraphView from './VisualGraphView';
import { accepts, cloneGraph, createGraph, graphKinds, graphSeries, KPI_DRAG, type Graph } from './visual-graph';
import NetworkKpiView from './NetworkKpiView';
import { DEFAULT_AGGREGATION, fixedAggregationStep, type GraphAggregation, type TemporalAggregation } from './temporal-aggregation';
import './dashboard-library.css';

const categories=['Tous les tableaux de bord','Favoris','Tableaux de bord système','Mes tableaux de bord','Tableaux de bord partagés'] as const;
const columns=['Favori','Nom','Propriétaire','Catégorie','Technologie','Widgets','Dernière modification','Actions'];
const blank:Metadata={name:'',description:'',visibility:'private'};
const control='kpi-control';
type Translate=(text:string)=>string;
type Action='create'|'rename'|'duplicate'|'share'|'archive';
const actions:Record<Action,string>={create:'Nouveau dashboard',rename:'Renommer',duplicate:'Dupliquer',share:'Partager',archive:'Archiver'};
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

export default function DashboardLibrary({t,english=false,sidebarTabs}:{t:Translate;english?:boolean;sidebarTabs:ReactNode}) {
  const auth=useAuthMe();
  const role=auth.data?.data?.['role'];
  const write=auth.data?.data?.['authenticated']===true&&(role==='operator'||role==='administrator');
  const canEdit=(dashboard:Pick<Summary,'owner_role'>)=>write&&dashboard.owner_role!==SYSTEM_OWNER&&(role==='administrator'||dashboard.owner_role===role);
  const scope=String(role??'');
  const queryClient=useQueryClient();
  const listKey=['polaris','dashboard-list',scope];
  const list=useQuery({queryKey:listKey,queryFn:({signal})=>dashboardList(signal),enabled:!auth.isPending,retry:false});
  const [category,setCategory]=useState(0);
  const [collapsed,setCollapsed]=useState(false);
  const [sideWidth,setSideWidth]=useState(320);
  const [search,setSearch]=useState('');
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
  const [rightOpen,setRightOpen]=useState(true);
  const [rightWidth,setRightWidth]=useState(310);
  const [fullGraph,setFullGraph]=useState<string>();
  const [dropTarget,setDropTarget]=useState<string>();
  const isEditing=!!draft&&!preview;
  const resetSelection=()=>{setSelectedGraph(undefined);setResources('dash');setFullGraph(undefined);};
  const [globalTime,setGlobalTime]=useState<TimeRange>(DEFAULT_TIME_RANGE);
  const [globalAggregation,setGlobalAggregation]=useState<TemporalAggregation>(DEFAULT_AGGREGATION);
  const [viewAggregations,setViewAggregations]=useState<Record<number,GraphAggregation>>({});
  const activeAggregation=current?.aggregation??globalAggregation;
  const [globalBase,setGlobalBase]=useState<TimeRange>();
  const [viewTimes,setViewTimes]=useState<Record<number,GraphTimeRange>>({});
  const [clock,setClock]=useState(Date.now);
  const [refresh,setRefresh]=useState(0);
  const [auto,setAuto]=useState(false);
  const activeGlobal=current?.time_range??globalTime;
  const relativeActive=canAutoRefresh(activeGlobal)||!!current?.widgets.some((widget,index)=>canAutoRefresh(dashboardGraphTime({...widget,...(widget.graph?{time_range:widget.graph.time}:viewTimes[index]?{time_range:viewTimes[index]}:{})},activeGlobal)));
  const changeGlobal=(range:TimeRange)=>{setGlobalTime(range);if(draft)setDraft({...draft,time_range:range});setClock(Date.now());};
  const navigateGlobal=(range:TimeRange)=>{if(!globalBase)setGlobalBase(activeGlobal);changeGlobal(range);};
  const changeGraphTime=(index:number,range:TimeRange)=>{
    const widget=current?.widgets[index];
    if(widget&&widgetTime({...widget,...(viewTimes[index]?{time_range:viewTimes[index]}:{})}).mode==='global'){navigateGlobal(range);return;}
    if(draft)updateWidgets(draft.widgets.map((widget,i)=>i===index?{...widget,time_range:range}:widget));
    else setViewTimes(value=>({...value,[index]:range}));
  };
  const changeGlobalAggregation=(aggregation:TemporalAggregation)=>{setGlobalAggregation(aggregation);setDraft(value=>value?{...value,aggregation}:value);};
  const changeGraphAggregation=(index:number,aggregation:TemporalAggregation)=>{
    if(draft)setDraft(value=>value?{...value,widgets:value.widgets.map((widget,i)=>i===index?{...widget,aggregation}:widget)}:value);
    else setViewAggregations(value=>({...value,[index]:aggregation}));
  };
  const advancedAggregation=!!draft&&!draft.widgets.some(widget=>widget.graph)&&(!!draft.aggregation||draft.widgets.some(widget=>widget.aggregation&&(widget.aggregation==='global'||fixedAggregationStep(widget.aggregation)==null)));
  const graphAggregation=(widget:Widget,index?:number)=>dashboardGraphAggregation({...widget,...(index!=null&&viewAggregations[index]?{aggregation:viewAggregations[index]}:{})},activeAggregation);
  const advancedTime=!!draft&&!draft.widgets.some(widget=>widget.graph)&&requiresAdvancedTime(draft);
  const refreshWidgets=()=>{setClock(Date.now());setRefresh(value=>value+1);};
  useEffect(()=>{
    if(!auto||!id||!relativeActive) return;
    const timer=setInterval(()=>{if(!document.hidden)setClock(Date.now());},60000);
    return ()=>clearInterval(timer);
  },[auto,id,relativeActive]);
  // Les tableaux système s’ajoutent à la liste servie ; tant que la liste n’est pas servie, rien n’est montré (états d’erreur et de chargement inchangés).
  const dashboards=list.data?[...systemSummaries(),...list.data]:[];
  const byCategory=(index:number)=>dashboards.filter(item=>index===0||index===1&&favoriteIds.includes(item.id)||index===2&&item.owner_role===SYSTEM_OWNER||index===3&&item.owner_role===role||index===4&&item.visibility==='shared'&&item.owner_role!==role&&item.owner_role!==SYSTEM_OWNER);
  const filtered=(items:Summary[])=>items.filter(item=>item.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const grid=useRef<HTMLDivElement>(null);
  const [dragging,setDragging]=useState<{index:number;original:Layout;mode:'move'|'resize';left:number;top:number;pointer:number}>();
  const select=(next?:string)=>{
    if(draft&&!window.confirm(t('Abandonner les modifications non enregistrées ?')))return;
    setId(next);setDraft(undefined);setPreview(false);setGlobalTime(DEFAULT_TIME_RANGE);setGlobalAggregation(DEFAULT_AGGREGATION);setViewAggregations({});setGlobalBase(undefined);setViewTimes({});resetSelection();setError('');setClock(Date.now());
  };
  const commit=async(work:()=>Promise<Dashboard>,open:'edit'|'view'|'list')=>{
    if(pending)return;
    setPending(true);setError('');
    try {
      const out=await work();
      queryClient.setQueryData(['polaris','dashboard',scope,out.id],out);
      await queryClient.invalidateQueries({queryKey:listKey});
      setDialog(undefined);resetSelection();setPreview(false);setGlobalTime(DEFAULT_TIME_RANGE);setGlobalAggregation(DEFAULT_AGGREGATION);setViewAggregations({});setViewTimes({});
      setId(open==='list'?undefined:out.id);setDraft(open==='edit'?out:undefined);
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
  const graphOf=(widget:Widget):Graph=>widget.graph??{
    ...createGraph(widget.kpi_available===false?[]:[graphSeries(widget.kpi,0)]),
    time:widgetTime(widget),aggregation:widgetAggregation(widget),
    legacyStep:widget.step_s,
    kind:widget.visualization==='pie'?'pie':widget.visualization==='card'?'card':widget.kpi==='kpi.causes.top'?'pie':'cartesian',
    ...(widget.visualization==='bar'?{series:[{...graphSeries(widget.kpi,0),kind:'bar' as const}]}:{}),
  };
  const focusGraph=(graph:Graph)=>{setSelectedGraph(graph.id);setRightOpen(true);};
  const configure=(index:number)=>{
    const widget=draft?.widgets[index];if(!widget||!draft)return;
    const graph=graphOf(widget);
    if(!widget.graph)updateWidgets(draft.widgets.map((item,i)=>i===index?{...item,graph}:item));
    focusGraph(graph);
  };
  const addWidget=(kpi?:string)=>{
    if(!isEditing||!draft||draft.widgets.length>=24)return;
    const graph=createGraph(kpi?[graphSeries(kpi,0)]:[]);
    try{
      const widget:Widget={kpi:kpi??'',title:'',window_s:activeGlobal.mode==='relative'?activeGlobal.minutes*60:900,step_s:rangeStep(timeBounds(activeGlobal,clock)),graph,layout:nextLayout(draft.widgets)};
      setError('');updateWidgets([...draft.widgets,widget]);focusGraph(graph);setResources('catalog');setCollapsed(false);
    }catch{setError('Grille pleine');}
  };
  const addKpi=(kpi:string,index?:number)=>{
    if(!isEditing||!draft||!NETWORK_KPIS.some(definition=>definition.id===kpi))return;
    const target=index??draft.widgets.findIndex(widget=>widget.graph?.id===selectedGraph);
    const widget=draft.widgets[target];
    if(!widget){addWidget(kpi);return;}
    const graph=graphOf(widget);
    if(graph.series.length>=12){setError('Limite de douze séries par graphique atteinte.');return;}
    const axis=accepts(graph,kpi,'left')?'left':accepts(graph,kpi,'right')?'right':undefined;
    if(!axis){setError('Unités incompatibles avec les axes de ce graphique.');return;}
    const updated={...graph,series:[...graph.series,graphSeries(kpi,graph.series.length,axis)]};
    if(!graphKinds(updated).includes(updated.kind))updated.kind=graphKinds(updated)[0]!;
    updateWidgets(draft.widgets.map((item,i)=>i===target?{...item,graph:updated}:item));
    setError('');focusGraph(updated);
  };
  const duplicateWidget=(widget:Widget)=>{
    if(!draft||draft.widgets.length>=24)return;
    const graph=cloneGraph(graphOf(widget));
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
  const selectedWidget=current?.widgets.find(widget=>widget.graph?.id===selectedGraph);
  const resizeRight=(event:React.PointerEvent<HTMLDivElement>)=>{
    const target=event.currentTarget,x=event.clientX;
    target.setPointerCapture(event.pointerId);
    const move=(next:PointerEvent)=>setRightWidth(Math.max(240,Math.min(520,rightWidth+x-next.clientX)));
    target.addEventListener('pointermove',move);target.addEventListener('lostpointercapture',()=>target.removeEventListener('pointermove',move),{once:true});
  };
  const choose=(index:number)=>{select();setCategory(index);};
  const timestamp=(value:string)=>new Date(Number(value)/1e6).toLocaleString(english?'en-GB':'fr-FR');
  const series=(widget:Widget,index?:number)=>dashboardGraphTime({...widget,...(index!=null&&viewTimes[index]?{time_range:viewTimes[index]}:{})},activeGlobal);
  return <section className="kpi-workspace dashboard-workspace" style={{'--dashboard-visual-teal':accentOf('cyan')} as React.CSSProperties}>
    <nav className={collapsed?'kpi-rail':'kpi-panel kpi-library dashboard-sidebar'} style={{width:collapsed?undefined:sideWidth}} aria-label={t('Bibliothèque de dashboards')}>
      {isEditing?<WorkspaceTabs value={resources} onChange={setResources} t={t}/>:sidebarTabs}
      <header className="kpi-sidebar-heading">{!collapsed&&<h2>{t(isEditing&&resources==='catalog'?'Catalogue KPI':'Dashboards')}</h2>}<Button variant="ghost" size="icon" title={t(collapsed?'Afficher la bibliothèque':'Masquer la bibliothèque')} aria-expanded={!collapsed} aria-label={t(collapsed?'Afficher la bibliothèque':'Masquer la bibliothèque')} onClick={()=>setCollapsed(!collapsed)}>{collapsed?<PanelLeftOpen/>:<PanelLeftClose/>}</Button></header>
      {!collapsed&&isEditing&&resources==='catalog'&&<GraphResources t={t} english={english} onKpi={addKpi}/> }
      {!collapsed&&(!isEditing||resources==='dash')&&<div className="kpi-sidebar-filters"><label className="kpi-search"><Search size={16} aria-hidden="true"/><input aria-label={t('Rechercher un tableau de bord')} placeholder={t('Rechercher un tableau de bord')} value={search} onChange={event=>setSearch(event.target.value)}/></label>
        <Button variant="ghost" className="kpi-control" disabled={!write||pending||list.isError} onClick={()=>ask('create')}><Plus/>{t('Nouveau tableau de bord')}</Button>
      </div>}
      {!collapsed&&(!isEditing||resources==='dash')&&<div className="kpi-tree-scroll">{categories.map((label,index)=><TreeBranch key={label} label={t(label)} count={list.data?byCategory(index).length:'—'} icon={[PanelsTopLeft,Star,Layers,Folder,Users][index]??Folder} initialOpen={index===category} forceOpen={!!search} active={index===category} onSelect={()=>choose(index)}>
        {filtered(byCategory(index)).map(item=><Button variant="ghost" className="kpi-row kpi-leaf" key={item.id} title={item.name} aria-label={item.name} aria-current={item.id===id?'true':undefined} onClick={()=>select(item.id)}><PanelsTopLeft className="kpi-tree-icon" strokeWidth={1.6}/><span className="kpi-tree-name">{item.name}</span><span className="kpi-tree-count">{item.widget_count}</span></Button>)}
      </TreeBranch>)}</div>}
    </nav>
    {!collapsed&&<div className="kpi-resize" role="separator" aria-label={t('Largeur de la bibliothèque')} aria-orientation="vertical" aria-valuenow={sideWidth} tabIndex={0}
      onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')setSideWidth(Math.max(200,Math.min(460,sideWidth+(e.key==='ArrowLeft'?-16:16))));}}
      onPointerDown={e=>{const target=e.currentTarget;target.setPointerCapture(e.pointerId);const x=e.clientX;const move=(event:PointerEvent)=>setSideWidth(Math.max(200,Math.min(460,sideWidth+event.clientX-x)));target.addEventListener('pointermove',move);target.addEventListener('lostpointercapture',()=>target.removeEventListener('pointermove',move),{once:true});}}/>}
    <div className="kpi-panel kpi-content dashboard-main">
      <header className="kpi-heading">
        <h2>{current?.name??t(categories[category]??categories[0])}</h2>
        {current&&<span className="text-xs text-muted-foreground">{t(draft?(preview?'Aperçu':'Édition'):'Lecture')}</span>}
        {current&&!draft&&canEdit(current)&&<Button variant="ghost" className={control} onClick={()=>setDraft(current)}>{t('Modifier')}</Button>}
        {draft&&<>{!preview&&<Button variant="ghost" className={control} disabled={pending||draft.widgets.length>=24} onClick={()=>addWidget()}>{t('Ajouter un widget')}</Button>}
          <Button variant="ghost" className={control} onClick={()=>setPreview(!preview)}>{t(preview?'Reprendre l’édition':'Aperçu')}</Button>
          <Button variant="ghost" className={control} disabled={pending} onClick={()=>{setDraft(undefined);setPreview(false);resetSelection();}}>{t('Annuler')}</Button>
          <Button variant="ghost" className={control+' dashboard-primary'} disabled={pending||!canEdit(draft)} onClick={()=>void commit(()=>dashboardWrite(draft,draft),'view')}>{t('Enregistrer')}</Button></>}
        <Button variant="ghost" className={control+' dashboard-primary ml-auto'} disabled={!write||pending||list.isError} onClick={()=>ask('create')}>+ {t('Nouveau tableau de bord')}</Button>
      </header>
      {error&&<p role="alert" className="px-3 py-2 text-sm text-danger">{t(error)}</p>}
      {id ? detail.isError ? <p role="alert" className="p-3 text-sm text-danger">{t(getError(detail.error))}</p>:!current?<p role="status" className="p-3 text-sm">{t('Chargement du tableau de bord…')}</p>:<>
        <div className="kpi-heading">
          <TimeRangeSelector value={activeGlobal} aggregation={activeAggregation} onChange={(range,interval)=>{setGlobalBase(undefined);changeGlobal(range);if(interval!==activeAggregation)changeGlobalAggregation(interval);}} english={english} now={clock} label={t('Période globale')}/>
          <TimeNavigation range={activeGlobal} now={clock} onChange={navigateGlobal} onReset={()=>{changeGlobal(globalBase??DEFAULT_TIME_RANGE);setGlobalBase(undefined);}} english={english}/>
          <Button variant="ghost" className={control} onClick={refreshWidgets}>{t('Actualiser')}</Button>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={auto&&relativeActive} disabled={!relativeActive} onChange={event=>setAuto(event.target.checked)}/>{t('Actualisation automatique · 60 s')}</label>
        </div>
        {advancedAggregation&&<p role="status" className="px-4 py-2 text-xs text-warning">{t('Agrégation globale ou calendaire non enregistrable par ce serveur. Vos réglages restent ouverts.')}</p>}
        {advancedTime&&<p role="status" className="px-4 py-2 text-xs text-warning">{t('Périodes avancées non enregistrables par ce serveur. Vos réglages restent ouverts, sans modifier le dashboard enregistré.')}</p>}
        <div className="dashboard-widget-grid visual-canvas" data-drop={dropTarget==='canvas'} onDragOver={event=>selectDrop(event,'canvas')} onDrop={event=>dropKpi(event)} ref={grid} style={{gridAutoRows:layoutRow+'px'}}>
          {current.widgets.map((widget,index)=>{
            const definition=NETWORK_KPIS.find(k=>k.id===widget.kpi);
            const title=widget.title||(widget.graph?t('Graphique'):(english?definition?.en:definition?.name)||widget.kpi);
            const graphId=widget.graph?.id??String(index);
            const editable=!!draft&&!preview;
            const start=(event:React.PointerEvent<HTMLElement>,mode:'move'|'resize')=>{
              if(!editable||event.button!==0)return;
              event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);configure(index);
              setDragging({index,original:widget.layout,mode,left:event.clientX,top:event.clientY,pointer:event.pointerId});
            };
            const move=(event:React.PointerEvent<HTMLElement>)=>{
              if(!dragging||dragging.index!==index||dragging.pointer!==event.pointerId||!grid.current)return;
              const dx=Math.round((event.clientX-dragging.left)/(grid.current.clientWidth/12));
              const dy=Math.round((event.clientY-dragging.top)/layoutRow);
              const o=dragging.original;
              place(index,dragging.mode==='move'?{...o,x:o.x+dx,y:o.y+dy}:{...o,w:o.w+dx,h:o.h+dy});
            };
            const keyboard=(event:React.KeyboardEvent,mode:'move'|'resize')=>{
              const delta:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
              const direction=delta[event.key];
              if(!direction)return;
              event.preventDefault();
              const [dx,dy]=direction, position=widget.layout;
              place(index,mode==='move'?{...position,x:position.x+dx,y:position.y+dy}:{...position,w:position.w+dx,h:position.h+dy});
            };
            return <article className={`dashboard-widget ${fullGraph===graphId?'visual-fullscreen':''}`} key={index} data-selected={editable&&!!widget.graph&&selectedGraph===graphId} data-drop={dropTarget===graphId} onDragOver={event=>selectDrop(event,graphId)}
              onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setDropTarget(undefined);}} onDrop={event=>dropKpi(event,index)} onClick={()=>{if(editable&&widget.graph?.id!==selectedGraph)configure(index);}} style={{gridColumn:(widget.layout.x+1)+' / span '+widget.layout.w,gridRow:(widget.layout.y+1)+' / span '+widget.layout.h}}>
              <header className="kpi-heading">{(editable||widget.graph?.showTitle!==false)&&<h3 title={title}>{title}</h3>}
                {!editable&&<Button variant="ghost" size="icon" className="ml-auto" aria-label={t(fullGraph===graphId?'Fermer':'Plein écran')} onClick={()=>setFullGraph(fullGraph===graphId?undefined:graphId)}><Maximize2 size={14}/></Button>}
                {editable&&<div className="ml-auto flex gap-1">
                  <Button variant="ghost" className={control+' dashboard-drag'} aria-label={t('Déplacer')+' '+title} onKeyDown={e=>keyboard(e,'move')} onPointerDown={e=>start(e,'move')} onPointerMove={move} onLostPointerCapture={()=>setDragging(undefined)}>↔</Button>
                  <Button variant="ghost" className={control+' dashboard-drag'} aria-label={t('Redimensionner')+' '+title} onKeyDown={e=>keyboard(e,'resize')} onPointerDown={e=>start(e,'resize')} onPointerMove={move} onLostPointerCapture={()=>setDragging(undefined)}>⤢</Button>
                  <ActionMenu label={t('Actions')+' '+title}>
                    <DropdownMenuItem onSelect={()=>configure(index)}><Settings2/>{t('Configurer')}</DropdownMenuItem>
                    <DropdownMenuItem disabled={draft.widgets.length>=24} onSelect={()=>duplicateWidget(widget)}><Copy/>{t('Dupliquer')}</DropdownMenuItem>
                    <DropdownMenuItem onSelect={()=>setFullGraph(fullGraph===graphId?undefined:graphId)}><Maximize2/>{t(fullGraph===graphId?'Fermer':'Plein écran')}</DropdownMenuItem>
                    <DropdownMenuSeparator/>
                    <DropdownMenuItem className="dashboard-action-danger" onSelect={()=>{updateWidgets(draft.widgets.filter((_,i)=>i!==index));if(selectedGraph===graphId)setSelectedGraph(undefined);}}><Trash2/>{t('Retirer')}</DropdownMenuItem>
                  </ActionMenu>
                </div>}
              </header>
              {widget.graph?widget.graph.series.length?<VisualGraphView graph={widget.graph} range={dashboardGraphTime({...widget,time_range:widget.graph.time},activeGlobal)} aggregation={dashboardGraphAggregation({...widget,aggregation:widget.graph.aggregation},activeAggregation)} now={clock} refresh={refresh} t={t} english={english}/>:<div className="visual-empty-graph"><ChartNoAxesCombined size={25}/><b>{t(editable?'Glisser un KPI ici':'Aucune série configurée')}</b>{editable&&<span>{t('Ou sélectionner un KPI dans le catalogue')}</span>}</div>:widget.kpi_available===false||!definition?<p className="p-3 text-xs text-muted-foreground">{t('KPI indisponible')}</p>:<NetworkKpiView compact {...(widget.visualization?{visualization:widget.visualization}:{})} id={widget.kpi} t={t} english={english} range={series(widget,index)} aggregation={graphAggregation(widget,index)} onAggregationChange={interval=>changeGraphAggregation(index,interval)} now={clock} refresh={refresh} {...(widget.time_range||viewTimes[index]?{}:{step:widget.step_s})} onRangeChange={range=>changeGraphTime(index,range)}/>}
            </article>;
          })}
        </div>
        {!current.widgets.length&&<p className="p-3 text-sm text-muted-foreground">{t('Aucun widget')}</p>}
      </>:<div className="overflow-auto">
        <table className="dashboard-table w-full whitespace-nowrap text-left text-xs" aria-label={t(categories[category]??categories[0])}>
          <thead className="sticky top-0 bg-surface-2"><tr>{columns.map(column=><th className="px-3 py-2" key={column} scope="col">{t(column)}</th>)}</tr></thead>
          <tbody>{filtered(byCategory(category)).map(item=><tr key={item.id}>
            <td><Button variant="ghost" className={control} aria-label={t('Favori')+' '+item.name} aria-pressed={favoriteIds.includes(item.id)} onClick={()=>toggleFavorite(item.id)}>{favoriteIds.includes(item.id)?'★':'☆'}</Button></td>
            <td><Button variant="ghost" className="font-semibold hover:underline" onClick={()=>select(item.id)}>{item.name}</Button></td><td>{item.owner_role===SYSTEM_OWNER?t('Système'):item.owner_role}</td><td>{t(item.visibility==='shared'?'Partagé':'Privé')}</td><td>—</td><td>{item.widget_count}</td><td>{item.owner_role===SYSTEM_OWNER?'—':timestamp(item.updated_at_ns)}</td>
            <td><ActionMenu label={t('Actions')+' '+item.name}>
              <DropdownMenuItem onSelect={()=>select(item.id)}><FolderOpen/>{t('Ouvrir')}</DropdownMenuItem>
              {write&&<DropdownMenuItem onSelect={()=>ask('duplicate',item)}><Copy/>{t('Dupliquer')}</DropdownMenuItem>}
              {canEdit(item)&&<>
                <DropdownMenuItem onSelect={()=>ask('rename',item)}><Pencil/>{t('Renommer')}</DropdownMenuItem>
                <DropdownMenuItem onSelect={()=>ask('share',item)}><Share2/>{t('Partager')}</DropdownMenuItem>
                <DropdownMenuSeparator/>
                <DropdownMenuItem className="dashboard-action-danger" onSelect={()=>ask('archive',item)}><Archive/>{t('Archiver')}</DropdownMenuItem>
              </>}
            </ActionMenu></td>
          </tr>)}
          {!filtered(byCategory(category)).length&&<tr><td className="px-3 py-4 text-muted-foreground" colSpan={columns.length}><p role="status">{t(list.isError?getError(list.error):list.isPending?'Chargement des tableaux de bord…':search?'Aucun résultat':category===1?'Aucun favori':category===4?'Aucun tableau partagé':'Aucun tableau de bord')}</p>
            {category===3&&write&&!list.isError&&!list.isPending&&!search&&<Button variant="ghost" className={control+' mt-2'} onClick={()=>ask('create')}>{t('Créer votre premier tableau de bord')}</Button>}</td></tr>}
          </tbody>
        </table>
      </div>}
    </div>
    {isEditing&&<>
      {rightOpen&&<div role="separator" aria-label={t('Largeur des réglages')} aria-orientation="vertical" aria-valuenow={rightWidth} tabIndex={0} className="kpi-resize" onPointerDown={resizeRight} onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();setRightWidth(Math.max(240,Math.min(520,rightWidth+(event.key==='ArrowLeft'?16:-16))));}}}/>}
      <aside className={rightOpen?'kpi-panel visual-settings':'kpi-rail'} style={rightOpen?{width:rightWidth}:undefined} aria-label={t('Graph Settings')}>
        <header className="kpi-sidebar-heading">{rightOpen&&<h2>{t('Graph Settings')}</h2>}<Button variant="ghost" size="icon" aria-label={t(rightOpen?'Masquer les réglages':'Afficher les réglages')} onClick={()=>setRightOpen(!rightOpen)}>{rightOpen?<PanelRightClose/>:<PanelRightOpen/>}</Button></header>
        {rightOpen&&(selectedWidget?.graph&&draft?<GraphSettings key={selectedWidget.graph.id} graph={selectedWidget.graph} title={selectedWidget.title}
          range={dashboardGraphTime({...selectedWidget,time_range:selectedWidget.graph.time},activeGlobal)} aggregation={dashboardGraphAggregation({...selectedWidget,aggregation:selectedWidget.graph.aggregation},activeAggregation)}
          now={clock} english={english} t={t} onCatalogue={()=>{setResources('catalog');setCollapsed(false);}}
          onGraph={graph=>updateWidgets(draft.widgets.map(widget=>widget.graph?.id===graph.id?{...widget,graph}:widget))}
          onTitle={title=>updateWidgets(draft.widgets.map(widget=>widget.graph?.id===selectedGraph?{...widget,title}:widget))}/>:<p className="p-3 text-xs text-muted-foreground">{t('Sélectionner un graphique')}</p>)}
      </aside>
    </>}
    {dialog&&<div className="dashboard-overlay" onMouseDown={event=>{if(event.target===event.currentTarget&&!pending){setDialog(undefined);setError('');}}}><form className="dashboard-dialog dashboard-create" role="dialog" aria-modal="true" aria-label={t(actions[dialog.action])} onSubmit={event=>{
      event.preventDefault(); const {action,target,fields}=dialog;
      void commit(async()=>{
        if(action==='create')return dashboardWrite(fields);
        if(!target)throw new Error('No dashboard selected');
        const builtIn=isSystemDashboard(target.id)?systemDashboard(target.id):undefined;
        const saved=builtIn??await dashboardGet(target.id);
        if(action==='duplicate'){
          const widgets=saved.widgets.map(widget=>{
            if(widget.graph)return {...widget,graph:cloneGraph(widget.graph)};
            if(widget.visualization)return {...widget,graph:graphOf(widget)};
            return widget;
          });
          return dashboardWrite({...fields,visibility:'private',widgets,...(saved.time_range?{time_range:saved.time_range}:{}),...(saved.aggregation?{aggregation:saved.aggregation}:{})});
        }
        const patched={...saved,...(action==='rename'?{name:fields.name}:action==='share'?{visibility:fields.visibility}:{})};
        return dashboardWrite(patched,saved,action==='archive');
      },action==='create'||action==='duplicate'?'edit':action==='archive'?'list':'view');
    }}>
      <header className="dashboard-create-head">
        <span className="dashboard-create-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg></span>
        <h3>{t(actions[dialog.action])}</h3>
        <Button variant="ghost" type="button" className="dashboard-create-close" aria-label={t('Fermer')} disabled={pending} onClick={()=>{setDialog(undefined);setError('');}}>×</Button>
      </header>
      {dialog.action==='archive'?<p className="text-sm">{t('Archiver')} « {dialog.target?.name} » ?</p>:<>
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
      <footer className="dashboard-create-foot"><Button variant="ghost" type="button" className="dashboard-btn" disabled={pending} onClick={()=>{setDialog(undefined);setError('');}}>{t('Annuler')}</Button><Button variant="ghost" className="dashboard-btn dashboard-btn-primary" disabled={pending}>{t(dialog.action==='create'?'Créer le dashboard':dialog.action==='archive'?'Archiver':'Confirmer')}</Button></footer>
    </form></div>}
  </section>;
}
