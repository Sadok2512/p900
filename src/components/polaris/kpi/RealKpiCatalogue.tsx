import { LibraryResizeHandle, LibrarySearch, LibrarySidebarHeading, libraryWidth, useLibraryPreference } from '../LibraryControls';
import React, { useEffect, useRef, useState } from 'react';
import { ChartLine, ChartNoAxesCombined, CircleDashed, Filter, Info, Layers, PanelLeftOpen, Plus, Star } from 'lucide-react';
import ActionMenu from './ActionMenu';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import {KpiSection, SearchChoice} from './KpiControls';
import { Button } from '@/components/ui/button';
import { TreeBranch, TreeLeaf } from './WorkspaceTree';
import DashboardGrid from './DashboardGrid';
import DashboardGraphEditor, { GraphContextPanel } from './DashboardGraphEditor';
import { cancelEditor, catalogueWidget, displayKpiWidget, useCatalogueWorkspace, withVisualChanges, type CatalogueEditor } from './catalogue-workspace';
import type { Graph } from './visual-graph';
import { GridColumns, reorderWidgets } from './GridColumns';
import { GraphHeightControl } from './GraphHeightControl';
import { accepts, cloneGraph, graphKinds, graphSeries, numericXOptions, KPI_DRAG } from './visual-graph';
import './dashboard-library.css';
import { NETWORK_KPIS, NETWORK_KPI_FAVORITES_KEY as favoriteKey } from './network-kpis';
import {REFERENCE_GROUPS,REFERENCE_KPIS,canQueryCatalogueKpi} from './reference-catalogue';
import {useAnalyzerKpis,type UserKpi} from './user-kpi-api';

type Definition = { id: string; name: string; group: string; unit: string; definition?: string; definitionEn?: string; en?: string; num?: string; den?: string; dedup?: string; inv?: string; ver?: string; src?: string; dims?: string; source?:'reference';catalogueId?:string;code?:string;status?:string;refs?:string };
type Props = { t: (text:string) => string; english: boolean; admin: boolean; definitions: Definition[]; visible?:boolean; openEditor?:(record?:UserKpi)=>void };
const systemGroups = ['Réseau', 'LTE', '5G NSA', '5G SA', 'User Plane'];

export default function RealKpiCatalogue(props:Props) {
  const api=useAnalyzerKpis();
  if(api.authPending)return <p role="status" className="p-3 text-xs text-muted-foreground">{props.english?'Loading…':'Chargement…'}</p>;
  return <CatalogueLibrary key={api.accountId??api.role??'public'} {...props} api={api}/>;
}

function CatalogueLibrary({t,english,admin,definitions,openEditor,api,visible=true}:Props & {api:ReturnType<typeof useAnalyzerKpis>}) {
  const [search, setSearch] = useState('');
  const {workspace,patch}=useCatalogueWorkspace(api.accountId??api.role??'public');
  const {widgets,selected:activeGraph,editor,sheet:rightOpen,panelWidth}=workspace;
  const [fullGraph,setFullGraph]=useState<string>();
  const [clock]=useState(()=>Math.floor(Date.now()/60_000)*60_000);
  const [chartError,setChartError]=useState('');
  const [technology, setTechnology] = useState('');
  const [owner, setOwner] = useState('');
  const [category, setCategory] = useState('');
  const selected=workspace.kpi??NETWORK_KPIS[0].id;
  const setSelected=(id:string)=>patch({kpi:id});
  const [leftOpen, setLeftOpen] = useLibraryPreference<boolean>('polaris-kpi-library-open',true);
  const [storedLeftWidth, setLeftWidth] = useLibraryPreference('polaris-kpi-library-width',libraryWidth.initial);
  const leftWidth=Math.max(libraryWidth.min,Math.min(libraryWidth.max,storedLeftWidth));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(favoriteKey) ?? '[]');
      setFavorites(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []);
    } catch { setFavorites([]); }
  }, []);
  const userServiceReady=api.users.isSuccess&&Array.isArray(api.users.data?.data);
  const userServiceStatus=api.users.isPending
    ? (english?'Checking availability…':'Vérification de la disponibilité…')
    : (english?'The Analyzer in service does not provide user KPI creation.':'La création de KPI utilisateur nécessite une API disponible sur l’Analyzer en service.');
  const userRecords=Array.isArray(api.users.data?.data)?api.users.data.data:[];
  const groups = [...new Set([...systemGroups,...REFERENCE_GROUPS,...api.definitions.map(kpi=>kpi.group),...(admin?['Probe Health']:[])])];
  const health = admin ? definitions.filter(item => item.id.startsWith('kpi.probe.')).map(item => ({ ...item, group: 'Probe Health' })) : [];
  const all: readonly Definition[] = [...NETWORK_KPIS, ...(api.definitions.length?api.definitions:REFERENCE_KPIS), ...health, ...api.personal];
  const userRecord=userRecords.find(item=>'user:'+item.id===selected);
  const ownerGroup=(item:Definition)=>item.group==='mine'||item.group==='shared'?item.group:'system';
  const kpi: Definition = all.find(item => item.id === selected) ?? NETWORK_KPIS[0];
  const graphError=(fr:string,en:string)=>setChartError(english?en:fr);
  const name = (item: Definition) => english && item.en ? item.en : t(item.name);
  const addGraph=(id?:string)=>{
    const widget=catalogueWidget({x:0,y:0,w:12,h:6},id);
    patch({widgets:[...widgets,widget],selected:widget.graph?.id});
    setChartError('');
  };
  const root=useRef<HTMLElement>(null);
  const [reveal,setReveal]=useState<string>();
  useEffect(()=>{
    if(!reveal)return;
    // Scroll only the graph area: scrollIntoView also moves the frames around an embedded page.
    const target=root.current?.querySelector<HTMLElement>('[data-widget-id="'+reveal+'"]');
    const canvas=target?.closest<HTMLElement>('.dashboard-widget-grid');
    if(target&&canvas){
      const box=target.getBoundingClientRect(),view=canvas.getBoundingClientRect();
      if(box.bottom>view.bottom)canvas.scrollTop+=box.bottom-view.bottom+8;
      else if(box.top<view.top)canvas.scrollTop+=box.top-view.top;
    }
    setReveal(undefined);
  },[reveal]);
  const pending=editor?.pending?editor.graph.id:undefined;
  /** Writes a settings draft: an unconfigured graph mirrors it, a configured one takes only its display changes. */
  const draftFields=(current:CatalogueEditor,graph:Graph,title=current.title)=>({
    editor:{...current,graph,title},
    widgets:widgets.map(widget=>widget.graph?.id!==graph.id?widget
      :{...widget,title,graph:current.pending?graph:withVisualChanges(widget.graph,graph,all)}),
  });
  const closeEditor=()=>{
    const remaining=cancelEditor(widgets,editor);
    if(pending&&pending===fullGraph)setFullGraph(undefined);
    patch({widgets:remaining,editor:undefined,selected:pending&&activeGraph===pending?remaining.at(-1)?.graph?.id:activeGraph});
  };
  /** Display KPI: always a new graph, selected and opened in its settings; no measurement before OK. */
  const displayKpi=(id:string)=>{
    const item=all.find(entry=>entry.id===id);
    const widget=item&&displayKpiWidget(id,name(item));
    const graph=widget?.graph;
    if(!widget||!graph)return;
    setFullGraph(undefined);
    patch({kpi:id,widgets:[...cancelEditor(widgets,editor),widget],selected:graph.id,sheet:false,
      editor:{graph,title:widget.title,pending:true}});
    setChartError('');
    setReveal(graph.id);
  };
  const selectGraph=(id:string)=>{
    const first=widgets.find(widget=>widget.graph?.id===id)?.graph?.series[0];
    if(first)setSelected(first.kpi);
    patch({selected:id});
  };
  const addKpi=(id:string,index=widgets.findIndex(widget=>widget.graph?.id===(editor?.graph.id??activeGraph)))=>{
    if(!all.some(item=>item.id===id))return;
    setSelected(id);
    const widget=widgets[index];
    if(!widget?.graph){addGraph(id);return;}
    const editing=editor?.graph.id===widget.graph.id?editor:undefined;
    const graph=editing?.graph??widget.graph;
    if(graph.series.some(series=>series.kpi===id)){patch({selected:graph.id});return;}
    if(graph.series.length>=12){graphError('Limite de douze séries par graphique atteinte.','Limit of twelve series per graph reached.');return;}
    const axis=accepts(graph,id,'left',undefined,all)?'left':accepts(graph,id,'right',undefined,all)?'right':undefined;
    if(!axis){graphError('Unités incompatibles avec les axes de ce graphique.','Units are incompatible with this graph’s axes.');return;}
    const series=graphSeries(id,graph.series.length,axis);
    if(graph.xSeries)series.kind='points';
    const updated={...graph,series:[...graph.series,series]};
    if(graph.xSeries&&!numericXOptions(updated).some(item=>item.id===graph.xSeries)){graphError('Le KPI doit utiliser les mêmes tranches pour l’axe X numérique.','The KPI must use the same buckets for the numeric X-axis.');return;}
    const compatible=graphKinds(updated,all);
    if(!compatible.includes(updated.kind))updated.kind=compatible[0]!;
    if(editing)patch({...draftFields(editing,updated),selected:graph.id});
    else patch({widgets:widgets.map((item,i)=>i===index?{...item,graph:updated}:item),selected:graph.id});
    setChartError('');
  };
  const duplicate=(index:number)=>{
    const widget=widgets[index];
    if(!widget?.graph||widget.graph.id===pending)return;
    const graph=cloneGraph(widget.graph);
    const next=widgets.slice();
    next.splice(index+1,0,{...widget,graph});
    patch({widgets:next,selected:graph.id});
    setChartError('');
  };
  const showSheet=rightOpen;
  const favorite = favorites.includes(kpi.id);
  const filtered = all.filter(item => [name(item),item.code,item.catalogueId].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
    && (!technology || item.group === technology) && (!owner || owner === ownerGroup(item)) && (!category || item.group === category));
  const rows = (items: readonly Definition[]) => items.map(item => <TreeLeaf key={item.id} label={name(item)}
    icon={ChartNoAxesCombined} active={item.id===kpi.id} detail={item.unit} onSelect={()=>addKpi(item.id)}
    onDragStart={event=>{event.dataTransfer.setData(KPI_DRAG,item.id);event.dataTransfer.effectAllowed='copy';}}
    action={<ActionMenu label={t('Actions')+' '+name(item)} className="kpi-tree-action">
      <DropdownMenuItem onSelect={()=>displayKpi(item.id)}><ChartLine/>{t('Afficher le KPI')}</DropdownMenuItem>
      <DropdownMenuItem onSelect={()=>patch({kpi:item.id,sheet:true})}><Info/>{t('Information')}</DropdownMenuItem>
    </ActionMenu>}
    indicators={<>
      {!canQueryCatalogueKpi(item)&&<CircleDashed className="size-3 shrink-0 text-muted-foreground" aria-label={english?'Not connected':'Non raccordé'}><title>{item.status==='not_decoded'?(english?'Not decoded':'Non décodé'):(item.status??(english?'Not connected':'Non raccordé'))}</title></CircleDashed>}
      {favorites.includes(item.id)&&<Star className="kpi-tree-icon size-4" aria-hidden="true"/>}
    </>}/>);
  const toggleFavorite = () => {
    const next = favorite ? favorites.filter(id => id !== kpi.id) : [...favorites, kpi.id];
    setFavorites(next);
    try { localStorage.setItem(favoriteKey, JSON.stringify(next)); } catch {}
  };
  const fields: [string, string | undefined][] = [
    ['KPI ID',kpi.catalogueId],['KPI code',kpi.code],
    [english?'Connection':'Raccordement',kpi.source==='reference'?(english?'Not connected to the server':'Non raccordé au serveur'):undefined],
    [english?'Calculation status':'État de calcul',kpi.status&&kpi.source!=='reference'?kpi.status:kpi.source==='reference'?(kpi.status==='not_decoded'?(english?'Not decoded (document)':'Non décodé (document)'):(english?'Not calculated here':'Non calculé ici')):undefined],
    [english?'Measurement':'Mesure',kpi.source==='reference'||kpi.status&&kpi.status!=='computed'?'—':undefined],
    ['Description', english ? kpi.definitionEn ?? kpi.definition : kpi.definition], ['Numérateur', kpi.num], ['Dénominateur', kpi.den],
    ['Événements sources', kpi.src], ['Technologie', ['LTE', '5G SA'].includes(kpi.group) ? kpi.group : undefined],
    ['Dimensions', kpi.dims], ['Unité', kpi.unit], ['Règle de déduplication', kpi.dedup], ['Invariant', kpi.inv],
    ['Propriétaire', userRecord?.owner_role??t('Système')], ['Bibliothèque',t(userRecord?(kpi.group==='mine'?'Mes KPI':'KPI partagés'):'KPI système')], ['Identifiant', kpi.id], ['Version', kpi.ver],
    [english?'Document references':'Références du document',kpi.refs],
  ];
  const filters = <div className="query-filter-toolbar kpi-sidebar-filters-shared">
        <div className="kpi-filter-line"><LibrarySearch value={search} onChange={setSearch} label={t('Rechercher un KPI')} placeholder={t('Rechercher un KPI…')} clear={t('Effacer la recherche')}/></div>
        <div className="kpi-filter-line"><SearchChoice label={t('Technologie')} value={technology} onChange={setTechnology} english={english}
          options={[{value:'',label:t('Toutes technologies')},...groups.filter(group=>['LTE','5G NSA','5G SA'].includes(group)).map(value=>({value,label:value}))]}/>
        <Button variant="ghost" size="icon" title={t('Filtres')} aria-label={t('Filtres')} aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(!filtersOpen)}><Filter/></Button></div>
        {filtersOpen&&<div className="kpi-extra-filters"><select aria-label={t('Propriétaire')} value={owner} onChange={event => setOwner(event.target.value)}>
          <option value="">{t('Tous propriétaires')}</option><option value="system">{t('Système')}</option><option value="mine">{t('Personnel')}</option><option value="shared">{t('Partagé')}</option>
        </select><select aria-label={t('Catégorie')} value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">{t('Toutes catégories')}</option>{groups.filter(group=>all.some(item=>item.group===group)).map(group => <option value={group} key={group}>{t(group)}</option>)}
        </select></div>}
      </div>;
  return <section ref={root} className="kpi-workspace query-library">
    {leftOpen && <aside className="query-sidebar kpi-panel kpi-side" style={{ width: leftWidth }} aria-label={t('Catalogue KPI')}>
      <LibrarySidebarHeading title={t('Catalogue KPI')} hide={t('Masquer le catalogue')} onHide={()=>setLeftOpen(false)}/>
      {filters}
      {api.enabled&&!userServiceReady&&<p id="user-kpi-availability" role="status" className="px-3 py-1 text-xs text-muted-foreground">{userServiceStatus}</p>}
      <div className="kpi-tree-scroll scroll-thin">
        <TreeBranch label={t('KPI système')} count={filtered.filter(item=>ownerGroup(item)==='system').length} initialOpen storageKey="polaris-kpi-library-system" forceOpen={!!search} icon={Layers}>
          {groups.filter(group=>all.some(item=>item.group===group)).map(group => {
            const items = filtered.filter(item => item.group === group);
            if(!items.length&&(search||technology||category||owner)) return null;
            return <TreeBranch key={group} label={t(group)} count={items.length} storageKey={'polaris-kpi-library-group:'+group} initialOpen={group==='Réseau'||group==='5G SA'} forceOpen={!!search}>{rows(items)}</TreeBranch>;
          })}
        </TreeBranch>
        {api.enabled&&userServiceReady&&<>{(['mine','shared'] as const).map(group=>{const items=filtered.filter(item=>item.group===group);return <TreeBranch key={group} label={t(group==='mine'?'Mes KPI':'KPI partagés')} count={items.length} storageKey={'polaris-kpi-library-owner:'+group} initialOpen forceOpen={!!search}>{rows(items)}</TreeBranch>;})}</>}
        <TreeBranch label={t('Favoris')} storageKey="polaris-kpi-library-favorites" icon={Star} count={filtered.filter(item => favorites.includes(item.id)).length} forceOpen={!!search}>{rows(filtered.filter(item => favorites.includes(item.id)))}</TreeBranch>
        {!filtered.length&&<p className="kpi-empty">{t('Aucun résultat')}</p>}
      </div>
    </aside>}
    {leftOpen&&<LibraryResizeHandle label={t('Largeur du catalogue')} value={leftWidth} min={libraryWidth.min} max={libraryWidth.max}
      onChange={setLeftWidth} onReset={()=>setLeftWidth(libraryWidth.initial)} className="query-sidebar-resize"/>}
    <div className="query-workspace">
      <header className="query-toolbar kpi-catalogue-toolbar">
        {!leftOpen&&<Button variant="ghost" title={t('Afficher le catalogue')} aria-label={t('Afficher le catalogue')} className="query-icon-button" onClick={()=>setLeftOpen(true)}><PanelLeftOpen size={16}/></Button>}
        <span className="text-[12px] text-muted-foreground tabular-nums">{widgets.length} {t(widgets.length===1?'graphique':'graphiques')}</span>
        <Button variant="ghost" className="kpi-control ml-auto" title={t('Ajouter un graphique')} aria-label={t('Ajouter un graphique')} onClick={()=>addGraph()}><Plus/><span className="kpi-toolbar-label">{t('Ajouter un graphique')}</span></Button>
        <GraphHeightControl value={workspace.graphHeight} english={english} onChange={graphHeight=>patch({graphHeight})}/>
        <GridColumns value={workspace.columns} english={english} onChange={columns=>patch({columns})}/>
        {api.enabled&&<Button variant="ghost" className="kpi-control query-primary" disabled={!userServiceReady} aria-describedby={userServiceReady?undefined:'user-kpi-availability'} title={t('Nouveau KPI')} aria-label={t('Nouveau KPI')} onClick={()=>openEditor?.()}><Plus className="size-3.5" aria-hidden="true"/><span className="kpi-toolbar-label">{t('Nouveau KPI')}</span></Button>}
      </header>
      {chartError&&<p role="alert" className="px-3 py-1 text-xs text-warning">{chartError}</p>}
      <DashboardGrid widgets={widgets} editable catalogue active={visible} pending={pending} now={clock} english={english} t={t} definitions={all}
        selected={activeGraph} fullscreen={fullGraph} onFullscreen={setFullGraph} onFocus={selectGraph} onKpi={addKpi}
        columns={workspace.columns} graphHeight={workspace.graphHeight} onOrder={(from,to)=>patch({widgets:reorderWidgets(widgets,from,to)})}
        onDuplicate={duplicate} onEdit={index=>{
          const widget=widgets[index];if(!widget?.graph)return;
          setFullGraph(undefined);
          if(editor?.graph.id===widget.graph.id){patch({sheet:false,selected:widget.graph.id});return;}
          patch({widgets:cancelEditor(widgets,editor),editor:{graph:widget.graph,title:widget.title,base:{graph:widget.graph,title:widget.title}},sheet:false,selected:widget.graph.id});
        }} onRemove={index=>{
          const id=widgets[index]?.graph?.id;
          const remaining=widgets.filter((_,i)=>i!==index);
          if(id===fullGraph)setFullGraph(undefined);
          patch({widgets:remaining,selected:id===activeGraph?remaining[0]?.graph?.id:activeGraph,editor:editor?.graph.id===id?undefined:editor});
        }}/>
    </div>
    {editor&&!showSheet&&<DashboardGraphEditor localWorkspace initial={Boolean(editor.pending)} key={editor.graph.id} definitions={all} userKpis={userRecords}
      graph={editor.graph} title={editor.title} now={clock} english={english} t={t} width={panelWidth}
      resize={value=>patch({panelWidth:value})} onClose={closeEditor}
      onGraph={(graph,title)=>patch(draftFields(editor,graph,title??editor.title))} onTitle={title=>patch(draftFields(editor,editor.graph,title))}
      onApply={(graph,title)=>patch({widgets:widgets.map(widget=>widget.graph?.id===graph.id?{...widget,graph,title}:widget),editor:{graph,title,base:{graph,title}}})}/>}
    {showSheet&&<GraphContextPanel title={t('Fiche KPI')} label={t('Fiche KPI')} width={panelWidth} resize={value=>patch({panelWidth:value})}
      t={t} onClose={()=>patch({sheet:false})}>
        <div className="visual-settings-scroll">
        <div className="flex items-center justify-between gap-2"><strong className="text-sm font-medium">{name(kpi)}</strong>
          <Button size="sm" variant="ghost" aria-pressed={favorite} onClick={toggleFavorite}><Star fill={favorite?'currentColor':'none'}/>{t('Favori')}</Button></div>
        {userRecord&&<Button variant="outline" size="sm" className="m-2" onClick={()=>openEditor?.(userRecord)}>{t(userRecord.owner_role===api.role||admin?'Modifier':'Ouvrir la définition')}</Button>}
        <dl className="kpi-definition"><dt>{t('Nom')}</dt><dd>{name(kpi)}</dd>
          {fields.filter(([label,field])=>field!=null&&field!==''&&!['KPI ID','KPI code','Identifiant','Version','Références du document','Document references'].includes(label)).map(([label,field])=><React.Fragment key={label}><dt>{t(label)}</dt><dd>{field}</dd></React.Fragment>)}
        </dl>
        <KpiSection title={t('Métadonnées techniques')}><dl className="kpi-definition">
          {fields.filter(([label,field])=>field!=null&&field!==''&&['KPI ID','KPI code','Identifiant','Version','Références du document','Document references'].includes(label)).map(([label,field])=><React.Fragment key={label}><dt>{t(label)}</dt><dd>{field}</dd></React.Fragment>)}
        </dl></KpiSection>
        </div>
    </GraphContextPanel>}
  </section>;
}
