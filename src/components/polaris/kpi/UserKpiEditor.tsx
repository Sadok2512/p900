import { useVersion } from '@/lib/polaris-api';
import { analyzerAtLeast } from '@/lib/saved-query-api';
import { criteriaValues, type CriteriaValue } from '../query/criteria-values';
import { chartRequestError } from './PolarisChart';
import { ApplyCriteria, BuilderFooter, BuilderName, Card, CriteriaBar, NetworkScope, ProtocolExplorer, catalogMessages, type ProtocolMessage } from '../query/SessionQueryEditor';
import { InterfaceBadge } from '../ui/InterfaceBadge';
import { LibraryResizeHandle } from '../LibraryControls';
import { useQueryCatalog } from '@/lib/polaris-api';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { request } from '@/lib/polaris-api/client';
import { INTERFACE_PROTOCOL } from '@/lib/polaris-ui/interfaceProtocol';
import { deleteUserKpi, saveUserKpi, userKey, type Dimensions, type UserKpi, type UserKpiDraft } from './user-kpi-api';
import { type NetworkSeries } from './network-kpis';
import { KpiSection, KpiCheck, SearchChoice } from './KpiControls';
import TimeRangeSelector from './TimeRangeSelector';
import { adjustedKpiStepLabel, boundedKpiStep, DEFAULT_TIME_RANGE, timeBounds, timeRequest, type TimeRange } from './time-range';
import { fixedAggregationStep, type TemporalAggregation } from './temporal-aggregation';
import { ChartNoAxesCombined, FlaskConical, Table2, X } from 'lucide-react';
import VisualGraphView from './VisualGraphView';
import { createGraph, graphSeries } from './visual-graph';

const empty: UserKpiDraft = {name:'',description:'',interface:'',message:'',attribute:null,values:null,group_by:'none',count:'messages',divided_by:null,visibility:'private'};
const toDraft = (kpi: UserKpi): UserKpiDraft => ({
  name:kpi.name, description:kpi.description, interface:kpi.interface,message:kpi.message,
  attribute:kpi.attribute, values:kpi.values, group_by:kpi.group_by,count:kpi.count,divided_by:kpi.divided_by,visibility:kpi.visibility,
});

export function UserKpiEditor({initial,prefill,openTest=false,users,role,t,close,add,onTabState,english=false}:{english?:boolean;initial?:UserKpi | undefined;
  /** Définition proposée depuis un autre module (colonne ou valeur du tableau Sessions) : déjà appliquée, jamais enregistrée d'office. */
  prefill?:UserKpiDraft | undefined;openTest?:boolean | undefined;users:UserKpi[];role?:string | undefined;t:(s:string)=>string;close:()=>void;add:(id:string)=>void;onTabState?:(name:string,dirty:boolean)=>void}) {
  const [record,setRecord] = useState(initial);
  const [draft,setDraft] = useState(()=>initial?toDraft(initial):prefill?structuredClone(prefill):empty);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [deleting,setDeleting] = useState(false);
  const [range,setRange]=useState<TimeRange>({mode:'relative',minutes:60,zone:DEFAULT_TIME_RANGE.zone});
  const [aggregation,setAggregation]=useState<TemporalAggregation>('15m');
  const [previewMode,setPreviewMode]=useState<'chart'|'table'>('chart');
  const [tested,setTested]=useState<{definition:UserKpiDraft;now:number;range:TimeRange;aggregation:TemporalAggregation}>();
  const client=useQueryClient();
  const writable=!record||record.owner_role===role||role==='administrator';
  const dirty=JSON.stringify(record?toDraft(record):empty)!==JSON.stringify(draft);
  const dimensions=useQuery({queryKey:['polaris','user-kpi-dimensions',role],queryFn:({signal})=>request<Dimensions>('/kpi/dimensions',{signal}),retry:false});
  const catalogue=useQueryCatalog(true);
  const messages=useMemo(()=>{
    const protocolsBySource=new Map<string,Set<string>>();
    for(const row of catalogMessages(catalogue.data?.data)){
      const key=JSON.stringify([row.interface,row.name]);
      const protocols=protocolsBySource.get(key)??new Set<string>();
      protocols.add(row.protocol);
      protocolsBySource.set(key,protocols);
    }
    // The KPI API keys sources by interface and message, independent of sub-protocol.
    return (dimensions.data?.data?.interfaces??[]).flatMap(iface=>iface.messages.map(message=>{
      const protocols=protocolsBySource.get(JSON.stringify([iface.name,message.name]));
      const observed=protocols?.size===1?[...protocols][0]:undefined;
      return {interface:iface.name,name:message.name,observed:message.observed,protocol:observed??INTERFACE_PROTOCOL[iface.name]??'—',
        params:message.attributes.map(attribute=>({param_path:attribute.name,observed:attribute.observed}))};
    }));
  },[catalogue.data,dimensions.data]);
  const observedNodes=[...new Set((catalogue.data?.data?.network_elements??[]).map(node=>node.role).filter((value):value is string=>typeof value==='string'))].sort();
  const [applied,setApplied]=useState<UserKpiDraft | undefined>(()=>!initial&&prefill?structuredClone(prefill):undefined);
  const [testOpen,setTestOpen]=useState(openTest);
  const [panelWidth,setPanelWidth]=useState(390);
  const appliedNow=applied!==undefined&&JSON.stringify(applied)===JSON.stringify(draft);
  useEffect(()=>{onTabState?.(draft.name,dirty);},[draft.name,dirty,onTabState]);
  const cancel=()=>{if(!dirty||window.confirm(t('Abandonner les modifications non enregistrées ?')))close();};
  const version=useVersion();
  const maxValues=analyzerAtLeast(version.data?.data?.backend_api,58,3)?256:50;
  const localValid=!!draft.name.trim()&&!!draft.interface&&!!draft.message&&(draft.values==null||draft.values.length>0&&draft.values.length<=maxValues);
  const preview=useQuery({
    queryKey:['polaris','user-kpi-preview',role,tested],
    queryFn:({signal})=>{
      const snapshot=tested!;
      const step=fixedAggregationStep(snapshot.aggregation);
      const bounds=timeBounds(snapshot.range,snapshot.now);
      const params=step?timeRequest(snapshot.range,snapshot.now,step):{
        from:String(BigInt(Math.trunc(bounds.from))*1_000_000n),to:String(BigInt(Math.trunc(bounds.to))*1_000_000n),granularity:snapshot.aggregation,
      };
      return request<NetworkSeries>('/kpi/user/preview',{method:'POST',body:snapshot.definition,params,signal});
    },
    enabled:!!tested,retry:false,
  });
  const requestedTestStep=tested&&fixedAggregationStep(tested.aggregation);
  const appliedTestStep=tested&&requestedTestStep!==undefined
    ?boundedKpiStep(timeBounds(tested.range,tested.now),requestedTestStep):undefined;
  const patch=(fields:Partial<UserKpiDraft>)=>{setTested(undefined);setApplied(undefined);setError('');setDraft(old=>({...old,...fields}));};
  const chart=useMemo(()=>createGraph([graphSeries('user:preview',0)]),[]);
  const run=async(action:()=>Promise<void>)=>{
    setBusy(true);setError('');
    try{await action();}catch(cause){setError(cause instanceof Error?cause.message:String(cause));}finally{setBusy(false);}
  };
  const save=(duplicate=false)=>run(async()=>{
    const saved=await saveUserKpi(duplicate?{...draft,name:draft.name.slice(0,65)+' '+t('(copie)'),visibility:'private'}:draft,duplicate?undefined:record);
    setRecord(saved);setDraft(toDraft(saved));
    await client.invalidateQueries({queryKey:userKey(role)});
  });
  const series=preview.data?.data.series??(preview.data?.data.points?[{value:record?.name??'',points:preview.data.data.points}]:[]);
  const formula=t(draft.count==='messages'?'Nombre de messages':'Nombre de sessions distinctes')
    +(draft.message?' · '+draft.message:'')+(draft.group_by==='value'?' · '+t('par valeur'):'')
    +(draft.divided_by?' / '+(users.find(item=>item.id===draft.divided_by)?.name??t('KPI'))+' × 100':'');
  const current=messages.find(item=>item.interface===draft.interface&&item.name===draft.message);
  const protocol=current?.protocol??INTERFACE_PROTOCOL[draft.interface]??'—';
  const criterion=draft.message?[draft.values?.length?'Paramètre':'Message',draft.message,'=',draft.interface,'',draft.attribute??'',protocol,draft.values?.join(' | ')??'']:[];
  const setSource=(item:ProtocolMessage,whole=false)=>{
    if(!whole&&draft.message===item.name&&draft.interface===item.interface)return;
    patch({interface:item.interface,message:item.name,attribute:null,values:null,group_by:'none'});
  };
  return <section className="query-builder kpi-module flex flex-1 min-h-0 bg-surface-2">
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="query-builder-workspace flex-1 min-h-0 overflow-auto scroll-thin">
        <fieldset disabled={!writable||busy} className="min-w-0 w-full px-3 py-2 space-y-2">
          <header className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <BuilderName label={t('Nom du KPI')} placeholder={t('Nouveau KPI')} value={draft.name} onChange={name=>patch({name})}/>
            <div className="kpi-segment" role="group" aria-label={t('Visibilité')}>
              {(['private','shared'] as const).map(value=><Button size="sm" variant="outline" key={value} aria-pressed={draft.visibility===value} onClick={()=>patch({visibility:value})}>{t(value==='private'?'Privé':'Partagé')}</Button>)}
            </div>
            <label className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">{t('Description')}</span><input className="kpi-field w-full" maxLength={300} value={draft.description} onChange={event=>patch({description:event.target.value})}/></label>
            {dirty&&<span className="ml-auto pb-2.5 text-[11.5px] text-warning">● {t('Modifications non enregistrées')}</span>}
          </header>
          <NetworkScope rat="" nodes={[]} observedNodes={observedNodes} disabled
            note={t('La définition KPI accepte une interface et un message. L’API ne permet pas de mémoriser un RAT ou un nœud réseau.')}/>
          <Card title={t('Source du KPI')}>
            {dimensions.isError?<p role="alert" className="text-xs text-danger">{dimensions.error.message}</p>:dimensions.isPending?<p role="status" className="text-xs">{t('Chargement du catalogue…')}</p>:
              <ProtocolExplorer d={{rat:'',conds:criterion.length?[criterion]:[]}} up={()=>{}} messages={messages} reserveHeight={170} appliedCriteria={appliedNow&&criterion.length?[criterion]:[]}
                source={{maxValues,...(initial?.message?{initial:{interface:initial.interface,protocol,message:initial.message}}:{}),
                  onMessage:setSource,
                  valuesOf:(item,path)=>draft.message===item.name&&draft.interface===item.interface&&draft.attribute===path?draft.values??[]:[],
                  onValues:(item,path,values)=>patch({interface:item.interface,message:item.name,attribute:path,values:values.length?values:null,group_by:draft.attribute===path?draft.group_by:'none'}),
                  renderAttribute:(item,path,render)=><KpiAttributeValues item={item} path={path} role={role} render={render}
                    selected={draft.interface===item.interface&&draft.message===item.name&&draft.attribute===path} t={t}
                    onSelect={checked=>patch({interface:item.interface,message:item.name,attribute:checked?path:null,values:null,group_by:'none'})}/>,
                }}/>}
          </Card>
          <Card title={t('Calcul du KPI')}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="kpi-segment" role="group" aria-label={t(draft.divided_by?'Numérateur':'Comptage')}>
                {(['messages','sessions'] as const).map(value=><Button size="sm" variant="outline" key={value} aria-pressed={draft.count===value} onClick={()=>patch({count:value})}>{t(value==='messages'?'Messages':'Sessions distinctes')}</Button>)}
              </div>
              <div className="flex items-center gap-2"><span>{t('Divisé par')}</span><SearchChoice label={t('Divisé par')} value={draft.divided_by??''} english={english}
                options={[{value:'',label:t('Aucun')},...users.filter(item=>item.id!==record?.id&&item.group_by==='none'&&!item.divided_by).map(item=>({value:item.id,label:item.name}))]} onChange={value=>patch({divided_by:value||null})}/></div>
              <span className="text-xs text-muted-foreground">{t('Unité')} · {draft.divided_by?'%':t(draft.count==='sessions'?'Sessions':'Messages')}</span>
              <strong className="text-sm font-medium">{formula}</strong>
            </div>
          </Card>
          <Card title={t('Dimensions et filtres')}><details><summary className="cursor-pointer text-xs">{t('Groupement par attribut')}</summary>
            <KpiCheck checked={draft.group_by==='value'} disabled={!draft.attribute} onChange={checked=>patch({group_by:checked?'value':'none'})}>{t('Grouper par valeur')}</KpiCheck>
          </details></Card>
        </fieldset>
      </div>
      <CriteriaBar label={t('Critères sélectionnés')} count={(draft.message?1:0)+' '+t('critère')} actions={<ApplyCriteria disabled={!localValid||appliedNow||busy} onClick={()=>setApplied(structuredClone(draft))} label={t('Appliquer')}/>}>
        {draft.message&&<span className="query-builder-chip"><InterfaceBadge name={draft.interface} protocol={protocol}/><span className="truncate">{draft.message}{draft.attribute?' · '+draft.attribute:''}{draft.values?.length?' = '+draft.values.join(' · '):''}</span><button type="button" aria-label={t('Retirer ce critère')} disabled={!writable||busy} onClick={()=>patch({interface:'',message:'',attribute:null,values:null,group_by:'none'})}>×</button></span>}
      </CriteriaBar>
      {(error||draft.values&&draft.values.length>maxValues)&&<p role="alert" className="px-3 py-1 text-sm text-danger">{error||(english?`Select up to ${maxValues} values.`:`Sélectionnez au maximum ${maxValues} valeurs.`)}</p>}
      {deleting&&record&&<div className="flex items-center gap-2 px-3 py-1 text-sm"><span>{t('Supprimer ce KPI ?')}</span><Button size="sm" variant="outline" onClick={()=>setDeleting(false)}>{t('Annuler')}</Button><Button size="sm" variant="destructive" disabled={busy} onClick={()=>void run(async()=>{await deleteUserKpi(record);await client.invalidateQueries({queryKey:userKey(role)});close();})}>{t('Confirmer la suppression')}</Button></div>}
      <BuilderFooter label={t('Résumé du KPI')} summary={<>
        <span role="status" className={preview.isSuccess?'text-success':appliedNow?'text-foreground':'text-muted-foreground'}>{t(preview.isSuccess?'Définition validée':appliedNow?'Critères appliqués':'Brouillon')}</span>
        {record&&<><Button size="sm" variant="ghost" disabled={dirty||busy} onClick={()=>add('user:'+record.id)}>{t('Ajouter à un dashboard')}</Button><Button size="sm" variant="ghost" disabled={dirty||busy} onClick={()=>void save(true)}>{t('Dupliquer')}</Button>
          {writable&&<Button size="sm" variant="ghost" className="text-danger" disabled={busy} onClick={()=>setDeleting(true)}>{t('Supprimer')}</Button>}</>}
      </>}>
        <Button type="button" variant="outline" disabled={busy} onClick={cancel}>{t('Annuler')}</Button>
        <Button type="button" variant="outline" disabled={!appliedNow||busy} onClick={()=>setTestOpen(true)}><FlaskConical/>{t('Tester le KPI')}</Button>
        {writable&&<Button type="button" className="query-builder-primary" disabled={busy||!dirty||!appliedNow||!preview.isSuccess||preview.isFetching} onClick={()=>void save()}>{t('Enregistrer')}</Button>}
      </BuilderFooter>
    </div>
    {testOpen&&<>
      <LibraryResizeHandle label={t('Largeur du panneau de test')} value={panelWidth} min={320} max={640} direction={-1} onChange={setPanelWidth} className="query-sidebar-resize"/>
      <aside className="dashboard-settings kpi-test-panel" style={{width:panelWidth}} aria-label={t('Test du KPI')}>
        <header className="dashboard-settings-heading"><h3>{t('Test du KPI')}</h3><Button variant="ghost" size="icon" aria-label={t('Fermer')} onClick={()=>setTestOpen(false)}><X/></Button></header>
        <div className="visual-settings-scroll">
          <TimeRangeSelector value={range} aggregation={aggregation} now={Date.now()} english={english} onChange={(value,interval)=>{setTested(undefined);setRange(value);setAggregation(interval);}}/>
          <p className="my-2">{formula}</p>
          {appliedTestStep!==undefined&&appliedTestStep!==requestedTestStep&&<p className="text-xs text-muted-foreground">{adjustedKpiStepLabel(appliedTestStep,english)}</p>}
          <Button size="sm" variant="outline" disabled={!appliedNow||preview.isFetching} onClick={()=>{if(applied)setTested({definition:applied,now:Date.now(),range,aggregation});}}><FlaskConical/>{t('Exécuter le test')}</Button>
        {!tested?<p className="kpi-chart-empty">{t('Testez la définition pour afficher les résultats.')}</p>:
          <><div className="kpi-segment kpi-preview-modes"><Button size="sm" variant="ghost" aria-pressed={previewMode==='chart'} onClick={()=>setPreviewMode('chart')}><ChartNoAxesCombined/>{t('Graphique')}</Button><Button size="sm" variant="ghost" aria-pressed={previewMode==='table'} onClick={()=>setPreviewMode('table')}><Table2/>{t('Tableau')}</Button></div>
          {previewMode==='chart'?<VisualGraphView graph={chart} range={tested.range} aggregation={tested.aggregation} now={tested.now} refresh={0} t={t} english={english}
            definitions={[{id:'user:preview',name:draft.name,group:'',unit:draft.divided_by?'%':draft.count==='sessions'?'sessions':'messages'}]} previewData={preview.data?.data} previewStatus={preview.isError?chartRequestError(preview.error,english):preview.isFetching?{text:t('Calcul en cours…')}:undefined}/>
          :preview.isError?<p role="alert" className="kpi-chart-empty text-danger">{chartRequestError(preview.error,english).text}</p>
          :preview.isFetching?<p role="status" className="kpi-chart-empty">{t('Calcul en cours…')}</p>
          :!series.length?<p className="kpi-chart-empty">{t('Aucune observation')}</p>:
            <div className="kpi-builder-results"><table className="w-full text-left tabular-nums"><thead><tr><th>UTC</th><th>{t('Série')}</th><th>{t('Valeur')}</th></tr></thead><tbody>{series.flatMap(item=>item.points.map(point=><tr key={JSON.stringify([item.value,point.t_ns])}><td>{new Date(Number(point.t_ns)/1e6).toISOString().slice(11,19)}</td><td>{item.value}</td><td>{point.value==null?'—':draft.divided_by?(point.value*100).toLocaleString(undefined,{maximumFractionDigits:2})+' %':point.value}</td></tr>))}</tbody></table></div>}
          </>}
        </div>
      </aside>
    </>}
  </section>;
}

function KpiAttributeValues({item,path,role,selected,onSelect,t,render}:{
  item:ProtocolMessage;path:string;role:string|undefined;selected:boolean;onSelect:(selected:boolean)=>void;
  t:(value:string)=>string;render:(values:CriteriaValue[],loading:boolean,truncated?:boolean)=>ReactNode;
}) {
  const params={interface:item.interface,message:item.name,attribute:path};
  const query=useQuery({queryKey:['polaris','user-kpi-values',role,params],
    queryFn:({signal})=>request<{value:string;count:number;label?:string|null;observed?:boolean}[]>('/kpi/dimensions/values',{params,signal}),retry:false});
  return <>
    <KpiCheck checked={selected} onChange={onSelect}>{t('Utiliser cet attribut')}</KpiCheck>
    {query.isError?<p role="alert" className="text-xs text-danger">{query.error.message}</p>:
      render(criteriaValues(query.data?.data),query.isFetching,query.data?.meta?.['index_truncated']===true&&!query.data?.data?.some(row=>typeof row.observed==='boolean'))}
  </>;
}
