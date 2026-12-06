import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { request } from '@/lib/polaris-api/client';
import { interfaceProtocolLabel } from '@/lib/polaris-ui/interfaceProtocol';
import { deleteUserKpi, saveUserKpi, userKey, type Dimensions, type UserKpi, type UserKpiDraft } from './user-kpi-api';
import { kpiWindow, type NetworkSeries } from './network-kpis';

const empty: UserKpiDraft = {name:'',description:'',interface:'',message:'',attribute:null,values:null,group_by:'none',count:'messages',divided_by:null,visibility:'private'};
const toDraft = (kpi: UserKpi): UserKpiDraft => ({
  name:kpi.name, description:kpi.description, interface:kpi.interface,message:kpi.message,
  attribute:kpi.attribute, values:kpi.values, group_by:kpi.group_by,count:kpi.count,divided_by:kpi.divided_by,visibility:kpi.visibility,
});

export function UserKpiEditor({initial,users,role,t,close,add}:{initial?:UserKpi | undefined;users:UserKpi[];role?:string | undefined;t:(s:string)=>string;close:()=>void;add:(id:string)=>void}) {
  const [record,setRecord] = useState(initial);
  const [draft,setDraft] = useState(()=>initial?toDraft(initial):empty);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [deleting,setDeleting] = useState(false);
  const [now,setNow] = useState(Date.now);
  const client=useQueryClient();
  const writable=!record||record.owner_role===role||role==='administrator';
  const dirty=!record||JSON.stringify(toDraft(record))!==JSON.stringify(draft);
  const dimensions=useQuery({queryKey:['polaris','user-kpi-dimensions',role],queryFn:({signal})=>request<Dimensions>('/kpi/dimensions',{signal}),retry:false});
  const messages=dimensions.data?.data.interfaces.find(item=>item.name===draft.interface)?.messages??[];
  const attributes=messages.find(item=>item.name===draft.message)?.attributes??[];
  const params={interface:draft.interface,message:draft.message,attribute:draft.attribute??''};
  const values=useQuery({queryKey:['polaris','user-kpi-values',role,params],queryFn:({signal})=>request<{value:string;count:number}[]>('/kpi/dimensions/values',{params,signal}),enabled:!!draft.attribute,retry:false});
  const preview=useQuery({queryKey:['polaris','user-kpi-preview',role,record?.id,record?.revision,now],queryFn:({signal})=>request<NetworkSeries>('/kpi/series',{params:{kpi:'user:'+record!.id,...kpiWindow(60,900,now)},signal}),enabled:!!record&&!dirty,retry:false});
  const patch=(fields:Partial<UserKpiDraft>)=>setDraft(old=>({...old,...fields}));
  const run=async(action:()=>Promise<void>)=>{
    setBusy(true);setError('');
    try{await action();}catch(cause){setError(cause instanceof Error?cause.message:String(cause));}finally{setBusy(false);}
  };
  const save=(duplicate=false)=>run(async()=>{
    const saved=await saveUserKpi(duplicate?{...draft,name:draft.name.slice(0,65)+' '+t('(copie)'),visibility:'private'}:draft,duplicate?undefined:record);
    setRecord(saved);setDraft(toDraft(saved));setNow(Date.now());
    await client.invalidateQueries({queryKey:userKey(role)});
  });
  const series=preview.data?.data.series??(preview.data?.data.points?[{value:record?.name??'',points:preview.data.data.points}]:[]);
  return <section className="flex-1 min-w-0 overflow-auto bg-surface-2 p-3">
    <div className="mx-auto max-w-5xl">
      <header className="mb-3 flex flex-wrap items-center gap-2"><h2 className="mr-auto text-sm font-semibold">{t(record?'Définition KPI':'Nouveau KPI')}</h2>
        <Button size="sm" variant="outline" onClick={close}>{t('Fermer')}</Button>
        {record&&<Button size="sm" variant="outline" disabled={dirty||busy} onClick={()=>add('user:'+record.id)}>{t('Ajouter à un dashboard')}</Button>}
        {record&&<Button size="sm" variant="outline" disabled={dirty||busy} onClick={()=>void save(true)}>{t('Dupliquer')}</Button>}
        {record&&writable&&<Button size="sm" variant="ghost" className="text-danger" disabled={busy} onClick={()=>setDeleting(true)}>{t('Supprimer')}</Button>}
        {writable&&<Button size="sm" disabled={busy||!dirty||!draft.name.trim()||!draft.interface||!draft.message||(draft.values?.length===0||(draft.values?.length??0)>50)} onClick={()=>void save()}>{t('Enregistrer')}</Button>}
      </header>
      {error&&<p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
      {deleting&&record&&<div className="mb-3 flex items-center gap-2 text-sm"><span>{t('Supprimer ce KPI ?')}</span><Button size="sm" variant="outline" onClick={()=>setDeleting(false)}>{t('Annuler')}</Button><Button size="sm" variant="destructive" disabled={busy} onClick={()=>void run(async()=>{await deleteUserKpi(record);await client.invalidateQueries({queryKey:userKey(role)});close();})}>{t('Confirmer la suppression')}</Button></div>}
      <div className="grid gap-3 lg:grid-cols-2">
        <fieldset disabled={!writable||busy} className="grid content-start gap-3 rounded-md border border-border bg-card p-3 text-sm [&_label]:grid [&_label]:gap-1 [&_input:not([type=checkbox])]:rounded [&_input:not([type=checkbox])]:border [&_input:not([type=checkbox])]:px-2 [&_select]:rounded [&_select]:border [&_select]:bg-card [&_select]:px-2">
          <label>{t('Nom du KPI')}<input maxLength={80} value={draft.name} onChange={event=>patch({name:event.target.value})}/></label>
          <label>{t('Visibilité')}<select value={draft.visibility} onChange={event=>patch({visibility:event.target.value==='shared'?'shared':'private'})}><option value="private">{t('Privé')}</option><option value="shared">{t('Partagé')}</option></select></label>
          {dimensions.isError&&<p role="alert" className="text-danger">{dimensions.error.message}</p>}
          <label>Interface<select value={draft.interface} onChange={event=>patch({interface:event.target.value,message:'',attribute:null,values:null,group_by:'none'})}><option value="">{t('Sélectionner')}</option>{[...new Set([...(dimensions.data?.data.interfaces??[]).map(item=>item.name),draft.interface])].filter(Boolean).map(name=><option key={name} value={name}>{interfaceProtocolLabel(name)}</option>)}</select></label>
          <label>Message<select value={draft.message} disabled={!draft.interface} onChange={event=>patch({message:event.target.value,attribute:null,values:null,group_by:'none'})}><option value="">{t('Sélectionner')}</option>{[...new Set([...messages.map(item=>item.name),draft.message])].filter(Boolean).map(name=><option key={name}>{name}</option>)}</select></label>
          <label>{t('Attribut')}<select value={draft.attribute??''} disabled={!draft.message} onChange={event=>patch({attribute:event.target.value||null,values:null,group_by:'none'})}><option value="">{t('Aucun')}</option>{[...new Set([...attributes.map(item=>item.name),draft.attribute].filter(Boolean))].map(name=><option key={name}>{name}</option>)}</select></label>
          {draft.attribute&&<><label>{t('Valeurs')}<select value={draft.values?'selected':'all'} onChange={event=>patch({values:event.target.value==='all'?null:[]})}><option value="all">{t('Toutes')}</option><option value="selected">{t('Sélection de valeurs')}</option></select></label>
            {draft.values&&<><label>{t('Valeurs observées')}<select multiple size={5} value={draft.values} onChange={event=>patch({values:Array.from(event.target.selectedOptions,option=>option.value)})}>{[...new Set([...(values.data?.data??[]).map(item=>item.value),...draft.values])].map(value=><option key={value} value={value}>{value}</option>)}</select></label>{values.isError&&<p role="alert" className="text-danger">{values.error.message}</p>}</>}
          </>}
          <label>{t('Grouper par')}<select value={draft.group_by} onChange={event=>patch({group_by:event.target.value==='value'?'value':'none'})}><option value="none">{t('Aucun')}</option><option value="value" disabled={!draft.attribute}>{t('Par valeur')}</option></select></label>
          <label className="flex! items-center"><input type="checkbox" checked={draft.count==='sessions'} onChange={event=>patch({count:event.target.checked?'sessions':'messages'})}/>{t('Compter les sessions au lieu des messages')}</label>
          <label>{t('Divisé par')}<select value={draft.divided_by??''} onChange={event=>patch({divided_by:event.target.value||null})}><option value="">{t('Aucun')}</option>{users.filter(item=>item.id!==record?.id&&item.group_by==='none'&&!item.divided_by).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        </fieldset>
        <section className="rounded-md border border-border bg-card p-3 text-sm" aria-label={t('Aperçu Analyzer')}>
          <h3 className="mb-2 font-semibold">{t('Aperçu Analyzer')} · {t('Dernière heure')}</h3>
          {dirty?<p className="text-muted-foreground">{t('Enregistrez la définition pour calculer son aperçu.')}</p>:preview.isError?<p role="alert" className="text-danger">{preview.error.message}</p>:preview.isFetching?<p role="status">{t('Calcul en cours…')}</p>:!series.length?<p>{t('Aucune observation')}</p>:
            <div className="overflow-auto"><table className="w-full text-left tabular-nums"><thead><tr><th>UTC</th><th>{t('Série')}</th><th>{t('Valeur')}</th></tr></thead><tbody>{series.flatMap(item=>item.points.map(point=><tr key={JSON.stringify([item.value,point.t_ns])} className="border-t border-border"><td>{new Date(Number(point.t_ns)/1e6).toISOString().slice(11,19)}</td><td>{item.value}</td><td>{point.value==null?'—':record?.divided_by?(point.value*100).toLocaleString(undefined,{maximumFractionDigits:2})+' %':point.value}</td></tr>))}</tbody></table></div>}
        </section>
      </div>
    </div>
  </section>;
}
