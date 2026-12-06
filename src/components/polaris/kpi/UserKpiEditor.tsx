import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { request } from '@/lib/polaris-api/client';
import { interfaceProtocolLabel } from '@/lib/polaris-ui/interfaceProtocol';
import { deleteUserKpi, saveUserKpi, userKey, type Dimensions, type UserKpi, type UserKpiDraft } from './user-kpi-api';
import { type NetworkSeries } from './network-kpis';
import { KpiSection, KpiCheck, SearchChoice } from './KpiControls';
import TimeRangeSelector from './TimeRangeSelector';
import { DEFAULT_TIME_RANGE, timeBounds, timeRequest, type TimeRange } from './time-range';
import { fixedAggregationStep, type TemporalAggregation } from './temporal-aggregation';
import { ChartNoAxesCombined, FlaskConical, Table2 } from 'lucide-react';
import VisualGraphView from './VisualGraphView';
import { createGraph, graphSeries } from './visual-graph';

const empty: UserKpiDraft = {name:'',description:'',interface:'',message:'',attribute:null,values:null,group_by:'none',count:'messages',divided_by:null,visibility:'private'};
const toDraft = (kpi: UserKpi): UserKpiDraft => ({
  name:kpi.name, description:kpi.description, interface:kpi.interface,message:kpi.message,
  attribute:kpi.attribute, values:kpi.values, group_by:kpi.group_by,count:kpi.count,divided_by:kpi.divided_by,visibility:kpi.visibility,
});

export function UserKpiEditor({initial,users,role,t,close,add,english=false}:{english?:boolean;initial?:UserKpi | undefined;users:UserKpi[];role?:string | undefined;t:(s:string)=>string;close:()=>void;add:(id:string)=>void}) {
  const [record,setRecord] = useState(initial);
  const [draft,setDraft] = useState(()=>initial?toDraft(initial):empty);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [deleting,setDeleting] = useState(false);
  const [range,setRange]=useState<TimeRange>({mode:'relative',minutes:60,zone:DEFAULT_TIME_RANGE.zone});
  const [aggregation,setAggregation]=useState<TemporalAggregation>('15m');
  const [previewMode,setPreviewMode]=useState<'chart'|'table'>('chart');
  const [tested,setTested]=useState<{definition:UserKpiDraft;now:number;range:TimeRange;aggregation:TemporalAggregation}>();
  const client=useQueryClient();
  const writable=!record||record.owner_role===role||role==='administrator';
  const dirty=!record||JSON.stringify(toDraft(record))!==JSON.stringify(draft);
  const dimensions=useQuery({queryKey:['polaris','user-kpi-dimensions',role],queryFn:({signal})=>request<Dimensions>('/kpi/dimensions',{signal}),retry:false});
  const messages=dimensions.data?.data.interfaces.find(item=>item.name===draft.interface)?.messages??[];
  const attributes=messages.find(item=>item.name===draft.message)?.attributes??[];
  const params={interface:draft.interface,message:draft.message,attribute:draft.attribute??''};
  const values=useQuery({queryKey:['polaris','user-kpi-values',role,params],queryFn:({signal})=>request<{value:string;count:number}[]>('/kpi/dimensions/values',{params,signal}),enabled:!!draft.attribute,retry:false});
  const localValid=!!draft.name.trim()&&!!draft.interface&&!!draft.message&&(draft.values==null||draft.values.length>0&&draft.values.length<=50);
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
  const patch=(fields:Partial<UserKpiDraft>)=>{setTested(undefined);setError('');setDraft(old=>({...old,...fields}));};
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
  const sourceChoice=(label:string,value:string,values:readonly string[],onChange:(value:string)=>void,disabled=false)=>{
    return <div className="kpi-form-row"><span>{label}</span><SearchChoice label={label} value={value}
      onChange={onChange} options={values.map(value=>({value,label:value}))} disabled={disabled} english={english}/></div>;
  };
  return <section className="kpi-module kpi-builder">
    <header className="kpi-heading"><h2>{t(record?'Définition KPI':'Nouveau KPI')}</h2>
      <Button size="sm" variant="ghost" onClick={close}>{t('Fermer')}</Button>
      {record&&<Button size="sm" variant="outline" disabled={dirty||busy} onClick={()=>add('user:'+record.id)}>{t('Ajouter à un dashboard')}</Button>}
      {record&&<Button size="sm" variant="outline" disabled={dirty||busy} onClick={()=>void save(true)}>{t('Dupliquer')}</Button>}
      {record&&writable&&<Button size="sm" variant="ghost" className="text-danger" disabled={busy} onClick={()=>setDeleting(true)}>{t('Supprimer')}</Button>}
      {writable&&<Button size="sm" className="dashboard-primary" disabled={busy||!dirty||!localValid||!preview.isSuccess||preview.isFetching} onClick={()=>void save()}>{t('Enregistrer')}</Button>}
    </header>
    {error&&<p role="alert" className="px-3 py-1 text-sm text-danger">{error}</p>}
    {deleting&&record&&<div className="flex items-center gap-2 px-3 py-1 text-sm"><span>{t('Supprimer ce KPI ?')}</span><Button size="sm" variant="outline" onClick={()=>setDeleting(false)}>{t('Annuler')}</Button><Button size="sm" variant="destructive" disabled={busy} onClick={()=>void run(async()=>{await deleteUserKpi(record);await client.invalidateQueries({queryKey:userKey(role)});close();})}>{t('Confirmer la suppression')}</Button></div>}
    <div className="kpi-builder-body">
      <fieldset disabled={!writable||busy} className="kpi-builder-definition">
        <KpiSection title={t('Général')} initialOpen>
          <label className="kpi-form-row">{t('Nom du KPI')}<input className="kpi-field" maxLength={80} value={draft.name} onChange={event=>patch({name:event.target.value})}/></label>
          <label className="kpi-form-row">{t('Description')}<textarea className="kpi-field" rows={2} maxLength={300} value={draft.description} onChange={event=>patch({description:event.target.value})}/></label>
          <div className="kpi-form-row"><span>{t('Visibilité')}</span><div className="kpi-segment">
            {(['private','shared'] as const).map(value=><Button size="sm" variant="ghost" key={value} aria-pressed={draft.visibility===value} onClick={()=>patch({visibility:value})}>{t(value==='private'?'Privé':'Partagé')}</Button>)}
          </div></div>
          <div className="kpi-form-row"><span>{t('Catégorie')}</span><span>{t('KPI utilisateur')}</span></div>
          <div className="kpi-form-row"><span>{t('Unité')}</span><span>{draft.divided_by?'%':t(draft.count==='sessions'?'Sessions':'Messages')}</span></div>
        </KpiSection>
        <KpiSection title={t('Source')} initialOpen>
          {dimensions.isError&&<p role="alert" className="text-xs text-danger">{dimensions.error.message}</p>}
          <div className="kpi-form-row"><span>Interface</span><SearchChoice label="Interface" value={draft.interface} english={english}
            options={[...new Set([...(dimensions.data?.data.interfaces??[]).map(item=>item.name),draft.interface])].filter(Boolean).map(value=>({value,label:interfaceProtocolLabel(value)}))}
            onChange={value=>patch({interface:value,message:'',attribute:null,values:null,group_by:'none'})}/></div>
          {sourceChoice('Message',draft.message,[...new Set([...messages.map(item=>item.name),draft.message])].filter(Boolean),value=>patch({message:value,attribute:null,values:null,group_by:'none'}),!draft.interface)}
          <div className="kpi-form-row"><span>{t('Attribut')}</span><SearchChoice label={t('Attribut')} value={draft.attribute??''} english={english} disabled={!draft.message}
            options={[{value:'',label:t('Aucun')},...[...new Set([...attributes.map(item=>item.name),draft.attribute??''])].filter(Boolean).map(value=>({value,label:value}))]}
            onChange={value=>patch({attribute:value||null,values:null,group_by:'none'})}/></div>
        </KpiSection>
        <KpiSection title={t('Calcul')} initialOpen>
          <div className="kpi-form-row"><span>{t(draft.divided_by?'Numérateur':'Comptage')}</span><div className="kpi-segment">
            {(['messages','sessions'] as const).map(value=><Button size="sm" variant="ghost" key={value} aria-pressed={draft.count===value} onClick={()=>patch({count:value})}>{t(value==='messages'?'Messages':'Sessions distinctes')}</Button>)}
          </div></div>
          <div className="kpi-form-row"><span>{t('Divisé par')}</span><SearchChoice label={t('Divisé par')} value={draft.divided_by??''} english={english}
            options={[{value:'',label:t('Aucun')},...users.filter(item=>item.id!==record?.id&&item.group_by==='none'&&!item.divided_by).map(item=>({value:item.id,label:item.name}))]} onChange={value=>patch({divided_by:value||null})}/></div>
        </KpiSection>
        <KpiSection title={t('Dimensions et filtres')}>
          <KpiCheck checked={draft.group_by==='value'} disabled={!draft.attribute} onChange={checked=>patch({group_by:checked?'value':'none'})}>{t('Grouper par valeur')}</KpiCheck>
          {draft.attribute&&<><KpiCheck checked={draft.values!==null} onChange={checked=>patch({values:checked?[]:null})}>{t('Limiter aux valeurs sélectionnées')}</KpiCheck>
            {draft.values&&<div className="kpi-value-list" role="group" aria-label={t('Valeurs observées')}>{[...new Set([...(values.data?.data??[]).map(item=>item.value),...draft.values])].map(value=><KpiCheck key={value} checked={draft.values!.includes(value)} onChange={checked=>patch({values:checked?[...draft.values!,value]:draft.values!.filter(item=>item!==value)})}>{value}</KpiCheck>)}</div>}
            {values.isError&&<p role="alert" className="text-xs text-danger">{values.error.message}</p>}
            {draft.values&&<span className="text-xs text-muted-foreground">{draft.values.length} / 50</span>}
          </>}
        </KpiSection>
      </fieldset>
      <section className="kpi-builder-preview kpi-panel" aria-label={t('Aperçu Analyzer')}>
        <header className="kpi-heading"><h3>{t('Aperçu Analyzer')}</h3>
          <TimeRangeSelector value={range} aggregation={aggregation} now={Date.now()} english={english} onChange={(value,interval)=>{setTested(undefined);setRange(value);setAggregation(interval);}}/>
          <Button size="sm" variant="outline" disabled={!localValid||preview.isFetching} onClick={()=>setTested({definition:draft,now:Date.now(),range,aggregation})}><FlaskConical/>{t('Tester le KPI')}</Button>
        </header>
        <div className="kpi-formula"><span>{t('Formule')}</span><strong>{t(draft.count==='messages'?'Nombre de messages':'Nombre de sessions distinctes')}{draft.message?' · '+draft.message:''}{draft.group_by==='value'?' · '+t('par valeur'):''}{draft.divided_by?' / '+(users.find(item=>item.id===draft.divided_by)?.name??t('KPI'))+' × 100':''}</strong></div>
        {preview.isFetching?<p role="status" className="kpi-chart-empty">{t('Calcul en cours…')}</p>:preview.isError?<p role="alert" className="kpi-chart-empty text-danger">{preview.error.message}</p>:!tested?<p className="kpi-chart-empty">{t('Testez la définition pour afficher les résultats.')}</p>:
          <><div className="kpi-segment kpi-preview-modes"><Button size="sm" variant="ghost" aria-pressed={previewMode==='chart'} onClick={()=>setPreviewMode('chart')}><ChartNoAxesCombined/>{t('Graphique')}</Button><Button size="sm" variant="ghost" aria-pressed={previewMode==='table'} onClick={()=>setPreviewMode('table')}><Table2/>{t('Tableau')}</Button></div>
          {previewMode==='chart'&&preview.data?<VisualGraphView graph={chart} range={tested.range} aggregation={tested.aggregation} now={tested.now} refresh={0} t={t} english={english}
            definitions={[{id:'user:preview',name:draft.name,group:'',unit:draft.divided_by?'%':draft.count==='sessions'?'sessions':'messages'}]} previewData={preview.data.data}/>
          :!series.length?<p className="kpi-chart-empty">{t('Aucune observation')}</p>:
            <div className="kpi-builder-results"><table className="w-full text-left tabular-nums"><thead><tr><th>UTC</th><th>{t('Série')}</th><th>{t('Valeur')}</th></tr></thead><tbody>{series.flatMap(item=>item.points.map(point=><tr key={JSON.stringify([item.value,point.t_ns])}><td>{new Date(Number(point.t_ns)/1e6).toISOString().slice(11,19)}</td><td>{item.value}</td><td>{point.value==null?'—':draft.divided_by?(point.value*100).toLocaleString(undefined,{maximumFractionDigits:2})+' %':point.value}</td></tr>))}</tbody></table></div>}
          </>}
      </section>
    </div>
  </section>;
}
