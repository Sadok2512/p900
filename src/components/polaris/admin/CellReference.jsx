import React, { Suspense, lazy, useState } from 'react';
import { useCellReference, useCellReferenceActivation, useCellReferenceImport, useCellReferenceValidation } from '@/lib/polaris-api';

// MapLibre is loaded only when the map is opened.
const CellReferenceMap=lazy(()=>import('./CellReferenceMap'));

const th='h-8 px-3 text-left font-medium text-muted-foreground bg-surface-2 border-b border-border-subtle';
const td='h-9 px-3 border-b border-border-subtle';
// 2.10.97 — ceiling served by the Analyzer (GET /cell-reference → max_csv_bytes,
// Analyzer 2.59.19); 1 GiB fallback when an older Analyzer does not serve it.
const FALLBACK_MAX_BYTES=1024*1024*1024;
const sizeLabel=bytes=>bytes>=1024*1024*1024?`${Math.round(bytes/(1024*1024*1024)*10)/10} Go`:`${Math.round(bytes/(1024*1024))} Mo`;
// 2.10.101 (demande Sadok, ANR2 OIRAN-POLARIS #14 7543702237) — un bilan au lieu des
// tableaux de lignes : cellules prêtes (puis importées), erreurs par code, doublons
// ignorés, lignes écartées, conflits exclus (Analyzer 2.59.22-2.59.23 ; absents avant).
const COUNTERS=[['duplicates_ignored','Doublons ignorés'],['rows_skipped','Lignes écartées'],['conflicts_excluded','Conflits exclus']];
const byCode=counts=>Object.entries(counts??{}).filter(([,count])=>count>0).sort(([a],[b])=>a.localeCompare(b)).map(([code,count])=>`${code} : ${count}`).join(' · ');
// Sans error_counts (Analyzer < 2.59.22), les codes des erreurs listées seulement.
const listedCodes=errors=>errors.reduce((counts,error)=>({...counts,[error.code]:(counts[error.code]??0)+1}),{});
const Tile=({label,value,tone=''})=><div className="rounded-md border border-border p-3"><div className="text-muted-foreground">{label}</div><div className={`text-[20px] font-semibold ${tone}`}>{value}</div></div>;
const percent=(sent,total)=>total>0?Math.min(100,Math.floor(sent*100/total)):0;
// Envoi mesuré (octets envoyés), puis attente du serveur sans pourcentage inventé.
function Progress({upload,waiting}) {
  if(upload&&upload.total>0&&upload.sent<upload.total) {
    const value=percent(upload.sent,upload.total);
    return <div className="space-y-1.5 text-[12.5px]"><div className="flex justify-between"><span>Envoi du CSV</span><span className="font-mono">{value} %</span></div><div role="progressbar" aria-label="Envoi du CSV" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-2 rounded bg-surface-2 overflow-hidden"><div className="h-full bg-[var(--app-accent)]" style={{width:`${value}%`}}/></div></div>;
  }
  if(!upload) return <div className="text-[12.5px] text-muted-foreground">Envoi du CSV…</div>;
  return <div role="status" className="text-[12.5px] text-muted-foreground">{waiting}</div>;
}

export default function CellReference({Card}) {
  const [upload,setUpload]=useState(null);
  const onUploadProgress=(sent,total)=>setUpload({sent,total});
  const catalogue=useCellReference(), validation=useCellReferenceValidation(onUploadProgress), importer=useCellReferenceImport(onUploadProgress), activation=useCellReferenceActivation();
  const [csv,setCsv]=useState(null); const [fileName,setFileName]=useState(''); const [localError,setLocalError]=useState(''); const [mapOpen,setMapOpen]=useState(false);
  const report=validation.data?.data; const list=catalogue.data?.data; const errors=report?.errors??[];
  // The Analyzer lists at most 1,000 errors; error_count is the real total.
  const errorCount=report?.error_count??errors.length;
  const maxBytes=Number(list?.max_csv_bytes)>0?Number(list.max_csv_bytes):FALLBACK_MAX_BYTES;
  const choose=async event=>{
    const file=event.target.files?.[0]; setLocalError(''); setCsv(null); setUpload(null); setFileName(file?.name??''); validation.reset(); importer.reset();
    if(!file) return;
    if(file.size>maxBytes){setLocalError(`Fichier trop volumineux : maximum ${sizeLabel(maxBytes)}.`);return;}
    // 2.10.97 — the File itself is the request body: the browser streams it, it is never read into memory.
    setCsv(file); validation.mutate(file);
  };
  const failure=localError||validation.error?.message||importer.error?.message||activation.error?.message;
  const imported=importer.isSuccess?importer.data?.data:null;
  const codes=report?(report.error_counts?byCode(report.error_counts):byCode(listedCodes(errors))):'';
  // Un seul bouton : import normal sans erreur ; import des seules lignes valides
  // (skip_invalid, Analyzer ≥ 2.59.23) avec erreurs et au moins une cellule importable.
  const importable=!!report&&report.valid_rows>0;
  const mode=!importable?null:errorCount===0?'all':report.rows_skipped!=null?'valid-only':null;
  const excluded=(report?.rows_skipped??0)+(report?.conflicts_excluded??0);
  const startImport=()=>{setUpload(null);importer.mutate(mode==='valid-only'?{csv,skipInvalid:true}:csv);};
  return <div className="space-y-5">
    <Card title="Importer un référentiel cellules">
      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3"><label className="h-8 px-3 rounded-md border border-border bg-white text-[12.5px] grid place-items-center cursor-pointer hover:bg-surface-2">Sélectionner un CSV<input aria-label="Fichier CSV du référentiel" type="file" accept=".csv,text/csv" onChange={choose} className="sr-only"/></label><span className="text-[12px] text-muted-foreground">{fileName||'Aucun fichier sélectionné'} · maximum {sizeLabel(maxBytes)}</span></div>
        {validation.isPending&&<Progress upload={upload} waiting="Validation en cours"/>}
        {importer.isPending&&<Progress upload={upload} waiting="Import en cours"/>}
        {failure&&<div role="alert" className="rounded-md border border-danger-line bg-danger-soft px-3 py-2 text-[12px] text-danger">{failure}</div>}
        {report&&<section aria-label="Bilan du fichier" className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">
            {imported?<Tile label="Cellules importées" value={imported.cell_count} tone="text-success"/>:<Tile label="Cellules prêtes à importer" value={report.valid_rows}/>}
            <Tile label="Erreurs" value={errorCount} tone={errorCount?'text-danger':'text-success'}/>
            <Tile label="Technologies" value={<span className="font-mono text-[12.5px] font-normal">{Object.entries((imported??report).cells_by_technology??{}).map(([technology,count])=>`${technology}: ${count}`).join(' · ')||'—'}</span>}/>
          </div>
          {COUNTERS.some(([key])=>report[key]!=null)&&<div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">{COUNTERS.filter(([key])=>report[key]!=null).map(([key,label])=><Tile key={key} label={label} value={(imported&&imported[key]!=null?imported:report)[key]}/>)}</div>}
          {!!codes&&<div className="text-[12px] text-danger">Erreurs par code : <span className="font-mono">{codes}</span>{!report.error_counts&&errorCount>errors.length?` (sur les ${errors.length} premières)`:''}</div>}
        </section>}
        {report&&!imported&&!importer.isPending&&(mode
          ?<div className="space-y-2">{mode==='valid-only'&&<div className="text-[12px] text-muted-foreground">{`${excluded} lignes écartées (erreurs et conflits) ne seront pas importées ; ${report.valid_rows} cellules seront importées.`}</div>}<button type="button" disabled={!csv||validation.isPending} onClick={startImport} className="h-8 px-3 rounded-md bg-[var(--app-accent)] text-white text-[12.5px] font-medium disabled:opacity-40 disabled:cursor-not-allowed">Valider l’import</button></div>
          :<div className="text-[12px] text-danger">{importable?'Ce fichier contient des erreurs et l’Analyzer servi ne sait pas importer les seules lignes valides : corrigez-le puis choisissez un autre fichier.':'Aucune cellule importable : choisissez un autre fichier.'}</div>)}
        {imported&&<div className="text-[12px] text-success">Snapshot importé. Activez-le dans la liste ci-dessous.</div>}
      </div>
    </Card>
    <Card title="Snapshots du référentiel">
      {catalogue.isError?<div role="alert" className="p-4 text-[12px] text-danger">{catalogue.error.message}</div>:<div className="overflow-auto"><table className="w-full text-[12.5px]"><thead><tr>{['Snapshot','Cellules','Technologies','Importé','État','Action'].map(label=><th key={label} className={th}>{label}</th>)}</tr></thead><tbody>{(list?.snapshots??[]).map(snapshot=>{const active=list?.active_snapshot_id===snapshot.snapshot_id;return <tr key={snapshot.snapshot_id}><td className={`${td} font-mono`}>{snapshot.snapshot_id}</td><td className={td}>{snapshot.cell_count}</td><td className={td}>{Object.entries(snapshot.cells_by_technology??{}).map(([technology,count])=>`${technology}: ${count}`).join(' · ')||'—'}</td><td className={td}>{snapshot.imported_epoch_ms?new Date(snapshot.imported_epoch_ms).toISOString():'—'}</td><td className={td}>{active?'Actif':'Inactif'}</td><td className={td}><button type="button" disabled={active||activation.isPending} onClick={()=>activation.mutate(snapshot.snapshot_id)} className="h-7 px-2.5 rounded border border-border bg-white hover:bg-surface-2 disabled:opacity-40">Activer</button></td></tr>})}{!catalogue.isPending&&!(list?.snapshots??[]).length&&<tr><td colSpan="6" className="p-4 text-subtle">Aucun snapshot importé.</td></tr>}</tbody></table></div>}
    </Card>
    <Card title="Carte du référentiel">
      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-[12.5px]"><button type="button" aria-expanded={mapOpen} onClick={()=>setMapOpen(open=>!open)} className="h-8 px-3 rounded-md border border-border bg-white hover:bg-surface-2">{mapOpen?'Masquer la carte':'Afficher la carte'}</button><span className="text-muted-foreground">Sites et secteurs du snapshot actif, chargés pour la zone visible seulement.</span></div>
        {mapOpen&&<Suspense fallback={<div className="text-[12.5px] text-muted-foreground">Chargement de la carte…</div>}><CellReferenceMap/></Suspense>}
      </div>
    </Card>
  </div>;
}
