import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ChartNoAxesCombined, Copy, GripVertical, Maximize2, Minimize2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LibraryResizeHandle } from '../LibraryControls';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import ActionMenu from '../kpi/ActionMenu';
import { TreeBranch } from '../kpi/WorkspaceTree';
import { newGraphId } from '../kpi/visual-graph';
import { LIVE_KPIS } from './live-kpi-catalogue';
import { LiveKpiChart, type LiveGraph, type LiveSeries } from './LiveKpiChart';
import type { LiveThroughputPoint } from './live-throughput';

type Translate=(text:string)=>string;
const windows=[1,5,15,30];
const defaultGraph:LiveGraph={id:'throughput',series:[{id:'dl',type:'line',axis:'left'},{id:'ul',type:'line',axis:'left'}],minutes:5,view:'chart'};
const storageKey='polaris-live-kpi-display';
const titleOf=(graph:LiveGraph)=>graph.series.length>1?'Throughput':LIVE_KPIS.find(k=>k.id===graph.series[0]?.id)?.name??'Throughput';
const seriesId = (value:unknown):value is LiveSeries['id'] => LIVE_KPIS.some(kpi=>kpi.id===value);
const seriesTypes=['line','bar','area','points'] as const;
const views=['chart','value','table'] as const;
const kpiDrag='application/polaris-live-kpi';
const graphDrag='application/polaris-live-widget';

function loadGraphs():LiveGraph[] {
  try {
    const saved:unknown=JSON.parse(localStorage.getItem(storageKey)??'null');
    if(!Array.isArray(saved))return [defaultGraph];
    return saved.filter(item=>item&&typeof item.id==='string'&&Array.isArray(item.series)).slice(0,12).flatMap(item=>{
      const series:LiveSeries[]=item.series.flatMap((entry:unknown)=>{
        if(seriesId(entry))return [{id:entry,type:seriesTypes.find(type=>type===item.type)??'line',axis:'left'}];
        if(!entry||typeof entry!=='object'||!('id' in entry)||!seriesId(entry.id))return [];
        const type='type' in entry?seriesTypes.find(value=>value===entry.type):undefined;
        return [{...entry,id:entry.id,type:type??'line',axis:'axis' in entry&&entry.axis==='right'?'right':'left'}];
      });
      if(!series.length)return [];
      return [{...item,series,minutes:windows.includes(item.minutes)?item.minutes:5,view:views.find(view=>view===item.view||view===item.type)??'chart'}];
    });
  } catch { return [defaultGraph]; }
}

export default function LiveKpiPanel({data,tracking,running,visible,t}:{data:LiveThroughputPoint[];tracking:boolean;running:boolean;visible:boolean;t:Translate}) {
  const [widgets,setWidgets]=useState(loadGraphs);
  const [selector,setSelector]=useState(false);
  const [search,setSearch]=useState('');
  const [expanded,setExpanded]=useState<string>();
  const [selected,setSelected]=useState('throughput');
  const [editor,setEditor]=useState<LiveGraph>();
  const [editorWidth,setEditorWidth]=useState(330);
  useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify(widgets));}catch{}},[widgets]);
  const change=(id:string,patch:Partial<LiveGraph>)=>setWidgets(old=>old.map(widget=>widget.id===id?{...widget,...patch}:widget));
  const move=(from:number,to:number)=>setWidgets(old=>{
    if(from<0||to<0||from>=old.length||to>=old.length||from===to)return old;
    const next=[...old];
    const [item]=next.splice(from,1);
    if(item)next.splice(to,0,item);
    return next;
  });
  const add=(id:LiveSeries['id'],target?:string)=>{
    const series:LiveSeries={id,type:'line',axis:'left'};
    const destination=widgets.find(widget=>widget.id===target);
    if(destination){
      if(!destination.series.some(item=>item.id===id))change(destination.id,{series:[...destination.series,series]});
      setSelected(destination.id);
    }else if(widgets.length<12){
      const graph={...defaultGraph,id:newGraphId(),series:[series]};
      setWidgets(old=>[...old,graph]);setSelected(graph.id);
    }
  };
  const matching=LIVE_KPIS.filter(kpi=>kpi.name.toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="live-kpi-panel">
    <div className="live-kpi-toolbar"><Button variant="outline" size="sm" aria-expanded={selector} onClick={()=>setSelector(!selector)}><Plus/>{t('Sélectionner KPI')}</Button>
      <span className="live-kpi-status">{t(!tracking?'Aucun UE suivi':!running?'En pause':data.length?'En direct':'En attente de mesures')}</span>
    </div>
    {selector&&<div className="live-kpi-selector"><label className="live-search"><Search/><input aria-label={t('Rechercher un KPI Live')} placeholder={t('Rechercher un KPI…')} value={search} onChange={event=>setSearch(event.target.value)}/></label>
      <TreeBranch label="User Plane" count={matching.length} initialOpen forceOpen={!!search}><TreeBranch label="Throughput" count={matching.length} initialOpen forceOpen={!!search}>
        {matching.map(kpi=><Button variant="ghost" className="live-kpi-leaf" key={kpi.id} title={kpi.name} draggable onDragStart={event=>event.dataTransfer.setData(kpiDrag,kpi.id)} onClick={()=>add(kpi.id,selected)}><ChartNoAxesCombined/><span>{kpi.name}</span><small>{kpi.unit}</small><Plus/></Button>)}
      </TreeBranch></TreeBranch></div>}
    <div className="live-kpi-chart-workspace">
    <div className="live-kpi-widgets" data-expanded={!!expanded} onDragOver={event=>{if(event.dataTransfer.types.includes(kpiDrag))event.preventDefault();}} onDrop={event=>{const id=event.dataTransfer.getData(kpiDrag);if(seriesId(id)){event.preventDefault();add(id);}}}>
      {widgets.filter(widget=>!expanded||expanded===widget.id).map(widget=>{
        const index=widgets.indexOf(widget);
        return <article key={widget.id} className="live-kpi-widget" style={widget.height&&!expanded?{height:widget.height}:undefined}
          data-selected={selected===widget.id} onFocus={()=>setSelected(widget.id)} onClick={()=>setSelected(widget.id)}
          onPointerUp={event=>{const height=Math.round(event.currentTarget.getBoundingClientRect().height);if(!expanded&&Math.abs(height-(widget.height??230))>6)change(widget.id,{height});}}
          onDragOver={event=>{if(event.dataTransfer.types.some(type=>type===graphDrag||type===kpiDrag))event.preventDefault();}}
          onDrop={event=>{
            event.stopPropagation();event.preventDefault();
            const id=event.dataTransfer.getData(kpiDrag);
            if(seriesId(id)){add(id,widget.id);return;}
            move(widgets.findIndex(item=>item.id===event.dataTransfer.getData(graphDrag)),index);
          }}>
          <header><Button variant="ghost" size="icon" draggable title={t('Déplacer')} aria-label={t('Déplacer')+' '+widget.id} onDragStart={event=>event.dataTransfer.setData(graphDrag,widget.id)} onKeyDown={event=>{
            if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();move(index,index+(event.key==='ArrowUp'?-1:1));}
          }}><GripVertical/></Button>
            <h3>{titleOf(widget)}</h3><span>{widget.minutes} min</span>
            <ActionMenu label={t('Actions')+' '+titleOf(widget)}>
              <DropdownMenuItem onSelect={()=>{setSelected(widget.id);setEditor(structuredClone(widget));}}><Pencil/>{t('Modifier')}</DropdownMenuItem>
              <DropdownMenuItem disabled={widgets.length>=12} onSelect={()=>{const copy={...structuredClone(widget),id:newGraphId()};setWidgets(old=>[...old,copy]);setSelected(copy.id);}}><Copy/>{t('Dupliquer')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={()=>setExpanded(expanded?undefined:widget.id)}>{expanded?<Minimize2/>:<Maximize2/>}{t(expanded?'Réduire':'Plein écran')}</DropdownMenuItem>
              <DropdownMenuItem disabled={index===0} onSelect={()=>move(index,index-1)}><ArrowUp/>{t('Monter')}</DropdownMenuItem>
              <DropdownMenuItem disabled={index===widgets.length-1} onSelect={()=>move(index,index+1)}><ArrowDown/>{t('Descendre')}</DropdownMenuItem>
              <DropdownMenuSeparator/><DropdownMenuItem className="text-danger" onSelect={()=>{setWidgets(old=>old.filter(item=>item.id!==widget.id));setExpanded(undefined);if(editor?.id===widget.id)setEditor(undefined);}}><Trash2/>{t('Supprimer')}</DropdownMenuItem>
            </ActionMenu>
          </header>
          {visible&&<LiveKpiChart graph={editor?.id===widget.id?editor:widget} data={data} tracking={tracking} t={t}/>}
        </article>;
      })}
    </div>
    {!widgets.length&&<p className="live-no-data">{t('Sélectionnez un KPI pour créer un graphique.')}</p>}
    {visible&&editor&&<>
      <LibraryResizeHandle label={t('Largeur des réglages')} value={editorWidth} min={240} max={490} direction={-1} onChange={setEditorWidth} className="kpi-resize"/>
      <LiveGraphEditor key={editor.id} draft={editor} onDraft={setEditor} width={editorWidth} t={t} close={()=>setEditor(undefined)} apply={draft=>{change(draft.id,draft);setEditor(undefined);}}/>
    </>}
    </div>
  </div>;
}

function LiveGraphEditor({draft,onDraft,width,t,close,apply}:{
  draft:LiveGraph;onDraft:(draft:LiveGraph)=>void;width:number;t:Translate;close:()=>void;apply:(draft:LiveGraph)=>void;
}) {
  const [tab,setTab]=useState('Données');
  const [error,setError]=useState('');
  const update=(patch:Partial<LiveGraph>)=>onDraft({...draft,...patch});
  return <aside className="dashboard-settings live-kpi-editor" style={{width}} aria-label={t('Réglages du graphique')}>
      <header className="dashboard-settings-heading"><h3>{titleOf(draft)}</h3><Button variant="ghost" size="icon" aria-label={t('Fermer')} onClick={close}><X/></Button></header>
      <div className="visual-settings-tabs">{['Données','Affichage','Axes','Séries'].map(name=><Button key={name} variant="ghost" size="sm" aria-pressed={tab===name} onClick={()=>setTab(name)}>{t(name)}</Button>)}</div>
      <div className="visual-settings-scroll live-kpi-editor-body">
      {tab==='Séries'&&<><label>{t('Ajouter une série')}<select value="" onChange={event=>{const id=event.target.value;if(seriesId(id))update({series:[...draft.series,{id,type:'line',axis:'left'}]});}}><option value="" disabled>{t('Sélectionner KPI')}</option>{LIVE_KPIS.filter(kpi=>!draft.series.some(series=>series.id===kpi.id)).map(kpi=><option key={kpi.id} value={kpi.id}>{kpi.name}</option>)}</select></label>
        {draft.series.map(series=>{
          const kpi=LIVE_KPIS.find(item=>item.id===series.id)!;
          const set=(patch:Partial<LiveSeries>)=>update({series:draft.series.map(item=>item.id===series.id?{...item,...patch}:item)});
          return <div className="live-kpi-editor-series" key={series.id}><strong>{kpi.name}</strong>
            <label>{t('Type')}<select value={series.type} onChange={event=>set({type:event.target.value as LiveSeries['type']})}>{seriesTypes.map(type=><option key={type}>{type}</option>)}</select></label>
            <label>{t('Axe')}<select value={series.axis} onChange={event=>set({axis:event.target.value as LiveSeries['axis']})}><option value="left">{t('Y gauche')}</option><option value="right">{t('Y droit')}</option></select></label>
            <label>{t('Couleur')}<span className="live-kpi-swatch" style={{background:series.color??kpi.color}}/><input type="color" aria-label={t('Couleur')+' '+kpi.name} value={series.color} onChange={event=>set({color:event.target.value})}/></label>
            {series.type!=='bar'&&series.type!=='points'&&<label>{t('Trait')}<select value={series.style??'solid'} onChange={event=>set({style:event.target.value as NonNullable<LiveSeries['style']>})}>{['solid','dashed','dotted'].map(name=><option key={name}>{name}</option>)}</select></label>}
            {series.type!=='bar'&&<label>{t('Taille')}<input type="number" min={1} max={8} step=".1" value={series.size??(series.type==='points'?2:1.6)} onChange={event=>{const size=event.target.valueAsNumber;if(size>=1&&size<=8)set({size});}}/></label>}
            <Button size="icon" variant="ghost" aria-label={t('Retirer')+' '+kpi.name} disabled={draft.series.length===1} onClick={()=>update({series:draft.series.filter(item=>item!==series)})}><Trash2/></Button>
          </div>;
        })}</>}
      {tab==='Axes'&&(['left','right'] as const).map(axis=><fieldset key={axis}><legend>{t(axis==='left'?'Y gauche':'Y droit')} · Mb/s</legend>
        {([0,1] as const).map(index=><label key={index}>{t(index===0?'Minimum':'Maximum')}<input type="number" value={draft[axis]?.[index]??''} placeholder={t('Automatique')} onChange={event=>{
          const limits:[number|null,number|null]=[...(draft[axis]??[null,null])];limits[index]=event.target.value===''?null:event.target.valueAsNumber;update({[axis]:limits});
        }}/></label>)}</fieldset>)}
      {tab==='Données'&&<label>{t('Période KPI')}<select value={draft.minutes} onChange={event=>update({minutes:Number(event.target.value)})}>{windows.map(minutes=><option key={minutes} value={minutes}>{minutes} min</option>)}</select></label>}
      {tab==='Affichage'&&<><label>{t('Visualisation')}<select value={draft.view} onChange={event=>update({view:event.target.value as LiveGraph['view']})}><option value="chart">{t('Cartésien')}</option><option value="value">{t('Valeur')}</option><option value="table">{t('Tableau')}</option></select></label>
        <label><input type="checkbox" checked={draft.legend!==false} onChange={event=>update({legend:event.target.checked})}/>{t('Légende')}</label>
        <label><input type="checkbox" checked={(draft.xGrid??draft.grid)!==false} onChange={event=>update({xGrid:event.target.checked})}/>{t('Grille X')}</label>
        <label><input type="checkbox" checked={draft.grid!==false} onChange={event=>update({grid:event.target.checked})}/>{t('Grille Y')}</label>
        <label><input type="checkbox" checked={draft.crosshair!==false} onChange={event=>update({crosshair:event.target.checked})}/>{t('Réticule')}</label>
        <label><input type="checkbox" checked={draft.tooltip!==false} onChange={event=>update({tooltip:event.target.checked})}/>{t('Infobulle')}</label></>}
      </div>
      <footer className="dashboard-settings-footer">{error&&<span role="alert" className="text-danger">{error}</span>}
        <Button type="button" variant="outline" size="sm" onClick={close}>{t('Annuler')}</Button>
        <Button type="button" size="sm" className="live-primary" onClick={()=>{
          const invalid=[draft.left,draft.right].some(limits=>limits&&(limits.some(value=>value!=null&&!Number.isFinite(value))||limits[0]!=null&&limits[1]!=null&&limits[0]>=limits[1]));
          if(invalid){setError(t('Le minimum doit être inférieur au maximum.'));return;}
          apply(draft);
        }}>{t('Appliquer')}</Button>
      </footer>
  </aside>;
}
