import { LibraryDensity, LibraryResizeHandle, LibrarySearch, LibrarySidebarHeading, libraryWidth, useLibraryPreference } from '../LibraryControls';
import React, { useEffect, useState, type PointerEvent } from 'react';
import { ChartNoAxesCombined, CircleDashed, Filter, GripVertical, Layers, PanelLeftOpen, Plus, Star } from 'lucide-react';
import {KpiSection, SearchChoice} from './KpiControls';
import { Button } from '@/components/ui/button';
import { TreeBranch } from './WorkspaceTree';
import CatalogueWorkspace from './CatalogueWorkspace';
import { addCatalogueSeries, initialGraph, type CatalogueGraph } from './catalogue-charts';
import { NETWORK_KPIS, NETWORK_KPI_FAVORITES_KEY as favoriteKey } from './network-kpis';
import {REFERENCE_GROUPS,REFERENCE_KPIS,canQueryCatalogueKpi} from './reference-catalogue';
import {useAnalyzerKpis,type UserKpi} from './user-kpi-api';
import {UserKpiEditor} from './UserKpiEditor';

type Definition = { id: string; name: string; group: string; unit: string; definition?: string; definitionEn?: string; en?: string; num?: string; den?: string; dedup?: string; inv?: string; ver?: string; src?: string; dims?: string; source?:'reference';catalogueId?:string;code?:string;status?:string;refs?:string };
type Props = { t: (text:string) => string; english: boolean; admin: boolean; definitions: Definition[]; addToDashboard?:(id:string)=>void };
const systemGroups = ['Réseau', 'LTE', '5G NSA', '5G SA', 'User Plane'];

function resize(event: PointerEvent<HTMLDivElement>, width: number, direction: number, setWidth: (value: number) => void, min=220, max=460) {
  event.preventDefault();
  const start = event.clientX;
  const handle = event.currentTarget;
  handle.setPointerCapture(event.pointerId);
  const move = (next: globalThis.PointerEvent) => setWidth(Math.min(max, Math.max(min, width + direction * (next.clientX - start))));
  handle.addEventListener('pointermove', move);
  handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', move), { once: true });
}

export default function RealKpiCatalogue({ t, english, admin, definitions, addToDashboard }: Props) {
  const [search, setSearch] = useState('');
  const [density,setDensity]=useLibraryPreference<string>('polaris-query-density','compact');
  const [graphs,setGraphs]=useState<CatalogueGraph[]>(()=>[initialGraph()]);
  const [activeGraph,setActiveGraph]=useState(1);
  const [chartError,setChartError]=useState('');
  const [technology, setTechnology] = useState('');
  const [owner, setOwner] = useState('');
  const [category, setCategory] = useState('');
  const [selected, setSelected] = useState(NETWORK_KPIS[0].id as string);
  const [leftOpen, setLeftOpen] = useLibraryPreference<boolean>('polaris-kpi-library-open',true);
  const [rightOpen, setRightOpen] = useState(true);
  const [storedLeftWidth, setLeftWidth] = useLibraryPreference('polaris-kpi-library-width',libraryWidth.initial);
  const leftWidth=Math.max(libraryWidth.min,Math.min(libraryWidth.max,storedLeftWidth));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [rightWidth, setRightWidth] = useState(300);
  const [favorites, setFavorites] = useState<string[]>([]);
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(favoriteKey) ?? '[]');
      setFavorites(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []);
    } catch { setFavorites([]); }
  }, []);
  const api=useAnalyzerKpis();
  const userServiceReady=api.users.isSuccess&&Array.isArray(api.users.data?.data);
  const userServiceStatus=api.users.isPending
    ? (english?'Checking availability…':'Vérification de la disponibilité…')
    : (english?'The Analyzer in service does not provide user KPI creation.':'La création de KPI utilisateur nécessite une API disponible sur l’Analyzer en service.');
  const [editor,setEditor]=useState<UserKpi|'new'>();
  const userRecords=Array.isArray(api.users.data?.data)?api.users.data.data:[];
  const groups = [...new Set([...systemGroups,...REFERENCE_GROUPS,...api.definitions.map(kpi=>kpi.group),...(admin?['Probe Health']:[])])];
  const health = admin ? definitions.filter(item => item.id.startsWith('kpi.probe.')).map(item => ({ ...item, group: 'Probe Health' })) : [];
  const all: readonly Definition[] = [...NETWORK_KPIS, ...(api.definitions.length?api.definitions:REFERENCE_KPIS), ...health, ...api.personal];
  const userRecord=userRecords.find(item=>'user:'+item.id===selected);
  const ownerGroup=(item:Definition)=>item.group==='mine'||item.group==='shared'?item.group:'system';
  const kpi: Definition = all.find(item => item.id === selected) ?? NETWORK_KPIS[0];
  const addKpi=(id:string,graphId=activeGraph)=>{
    const item=all.find(k=>k.id===id),graph=graphs.find(g=>g.id===graphId);
    if(!item)return;
    setSelected(id);
    if(!graph){setChartError(english?'No graph selected':'Aucun graphique sélectionné');return;}
    const out=addCatalogueSeries(graph,item,all);
    setChartError(out.error?(english?'Incompatible series: use a separate graph.':'Séries incompatibles : utilisez un graphique distinct.'):'');
    setGraphs(graphs.map(g=>g.id===graphId?out.graph:g));setActiveGraph(graphId);
  };
  const name = (item: Definition) => english && item.en ? item.en : t(item.name);
  const favorite = favorites.includes(kpi.id);
  const filtered = all.filter(item => [name(item),item.code,item.catalogueId].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
    && (!technology || item.group === technology) && (!owner || owner === ownerGroup(item)) && (!category || item.group === category));
  const rows = (items: readonly Definition[]) => items.map(item => <Button variant="ghost" type="button" className="kpi-row kpi-leaf" key={item.id}
    aria-current={item.id === kpi.id ? 'true' : undefined} title={name(item)} draggable onDragStart={event=>{event.dataTransfer.setData('application/polaris-kpi',item.id);event.dataTransfer.effectAllowed='copy';}} onClick={() => addKpi(item.id)}>
    <GripVertical className="kpi-grip" aria-hidden="true"/><ChartNoAxesCombined className="kpi-tree-icon" strokeWidth={1.6} aria-hidden="true"/>
    <span className="kpi-tree-name">{name(item)}</span><span className="kpi-unit">{item.unit}</span>
    {!canQueryCatalogueKpi(item)&&<CircleDashed className="size-3 shrink-0 text-muted-foreground" aria-label={english?'Not connected':'Non raccordé'}><title>{item.status==='not_decoded'?(english?'Not decoded':'Non décodé'):(item.status??(english?'Not connected':'Non raccordé'))}</title></CircleDashed>}
    {favorites.includes(item.id) && <Star className="kpi-tree-icon" aria-hidden="true"/>}
  </Button>);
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
  if(editor&&userServiceReady)return <UserKpiEditor key={editor==='new'?'new':editor.id} initial={editor==='new'?undefined:editor} users={userRecords} role={api.role} t={t} english={english} close={()=>setEditor(undefined)} add={id=>addToDashboard?.(id)}/>;
  return <section className="kpi-workspace query-library">
    {leftOpen && <aside className="query-sidebar kpi-panel kpi-side" style={{ width: leftWidth }} aria-label={t('Catalogue KPI')}>
      <LibrarySidebarHeading title={t('Catalogue KPI')} hide={t('Masquer le catalogue')} onHide={()=>setLeftOpen(false)}/>
      {api.enabled&&!userServiceReady&&<p id="user-kpi-availability" role="status" className="px-3 py-1 text-xs text-muted-foreground">{userServiceStatus}</p>}
      <div className={`kpi-tree-scroll scroll-thin ${density==='comfortable'?'is-comfortable':''}`}>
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
      <header className="query-toolbar">
        {!leftOpen&&<Button variant="ghost" title={t('Afficher le catalogue')} aria-label={t('Afficher le catalogue')} className="query-icon-button" onClick={()=>setLeftOpen(true)}><PanelLeftOpen size={16}/></Button>}
        <h2>{t('Bibliothèque')}</h2><span className="text-[12px] text-muted-foreground tabular-nums">{filtered.length} KPI</span>
        {api.enabled&&<Button variant="ghost" className="kpi-control query-primary ml-auto" disabled={!userServiceReady} aria-describedby={userServiceReady?undefined:'user-kpi-availability'} onClick={()=>setEditor('new')}><Plus className="size-3.5" aria-hidden="true"/>{t('Nouveau KPI')}</Button>}
      </header>
      <div className="query-filter-toolbar">
        <LibrarySearch value={search} onChange={setSearch} label={t('Rechercher un KPI')} placeholder={t('Rechercher un KPI…')} clear={t('Effacer la recherche')}/>
        <div className="kpi-filter-line"><SearchChoice label={t('Technologie')} value={technology} onChange={setTechnology} english={english}
          options={[{value:'',label:t('Toutes technologies')},...groups.filter(group=>['LTE','5G NSA','5G SA'].includes(group)).map(value=>({value,label:value}))]}/>
        <Button variant="ghost" size="icon" title={t('Filtres')} aria-label={t('Filtres')} aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(!filtersOpen)}><Filter/></Button></div>
        {filtersOpen&&<div className="kpi-extra-filters"><select aria-label={t('Propriétaire')} value={owner} onChange={event => setOwner(event.target.value)}>
          <option value="">{t('Tous propriétaires')}</option><option value="system">{t('Système')}</option><option value="mine">{t('Personnel')}</option><option value="shared">{t('Partagé')}</option>
        </select><select aria-label={t('Catégorie')} value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">{t('Toutes catégories')}</option>{groups.filter(group=>all.some(item=>item.group===group)).map(group => <option value={group} key={group}>{t(group)}</option>)}
        </select></div>}
        <LibraryDensity compact={density!=='comfortable'} onChange={setDensity} label={t('Densité')} comfortable={t('Confortable')} compactLabel={t('Compact')}/>
      </div>
    <CatalogueWorkspace graphs={graphs} active={activeGraph} definitions={all} english={english} onGraphs={setGraphs} onActive={id=>{if(id===activeGraph)return;setActiveGraph(id);const series=graphs.find(g=>g.id===id)?.series[0];if(series)setSelected(series.id);}} onKpi={setSelected} onDrop={addKpi} error={chartError} sheet={<Button variant="ghost" className="kpi-control" aria-expanded={rightOpen} onClick={()=>setRightOpen(!rightOpen)}>{t('Fiche KPI')}</Button>}/>
    </div>
    {rightOpen && <><div className="kpi-resize" role="separator" aria-label={english?'KPI sheet width':'Largeur de la fiche KPI'} aria-orientation="vertical" aria-valuenow={rightWidth} aria-valuemin={220} aria-valuemax={460} tabIndex={0} onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();setRightWidth(Math.max(220,Math.min(460,rightWidth+(event.key==='ArrowLeft'?16:-16))));}}} onPointerDown={event => resize(event, rightWidth, -1, setRightWidth)} />
      <aside className="kpi-panel kpi-side" style={{ width: rightWidth }} aria-label={t('Fiche KPI')}>
        <div className="kpi-heading"><h3 className="font-semibold">{t('Fiche KPI')}</h3><Button variant="ghost" className="kpi-control ml-auto" aria-pressed={favorite} onClick={toggleFavorite}><Star fill={favorite?'currentColor':'none'}/>{t('Favori')}</Button></div>
        {userRecord&&<Button variant="outline" size="sm" className="m-2" onClick={()=>setEditor(userRecord)}>{t(userRecord.owner_role===api.role||admin?'Modifier':'Ouvrir la définition')}</Button>}
        <dl className="kpi-definition"><dt>{t('Nom')}</dt><dd>{name(kpi)}</dd>
          {fields.filter(([label,field])=>field!=null&&field!==''&&!['KPI ID','KPI code','Identifiant','Version','Références du document','Document references'].includes(label)).map(([label,field])=><React.Fragment key={label}><dt>{t(label)}</dt><dd>{field}</dd></React.Fragment>)}
        </dl>
        <KpiSection title={t('Métadonnées techniques')}><dl className="kpi-definition">
          {fields.filter(([label,field])=>field!=null&&field!==''&&['KPI ID','KPI code','Identifiant','Version','Références du document','Document references'].includes(label)).map(([label,field])=><React.Fragment key={label}><dt>{t(label)}</dt><dd>{field}</dd></React.Fragment>)}
        </dl></KpiSection>
      </aside></>}
  </section>;
}
