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
// Optional columns: shown in the preview only when the file fills at least one of them.
const OPTIONAL_COLUMNS=[['height','Hauteur (m)'],['azimuth','Azimut (°)'],['vendor','Constructeur'],['plaque','Plaque'],['dor','DOR'],['city','Ville'],['site_type','Type'],['arcep_category','Catégorie ARCEP']];
const filled=v=>v!=null&&v!=='';
const value=v=>v==null||v===''?'—':String(v);
// 2.10.100 — counters of Analyzer 2.59.23 (cœur OIRAN-POLARIS #14 7535847751), absent before → not shown.
const COUNTERS=[['duplicates_ignored','Doublons ignorés'],['rows_skipped','Lignes écartées'],['conflicts_excluded','Conflits exclus']];
const byCode=counts=>Object.entries(counts??{}).sort(([a],[b])=>a.localeCompare(b)).map(([code,count])=>`${code} : ${count}`).join(' · ');
const Counters=({data})=>{
  const shown=COUNTERS.filter(([key])=>data?.[key]!=null);
  if(!shown.length) return null;
  return <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">{shown.map(([key,label])=><div key={key} className="rounded-md border border-border p-3"><div className="text-muted-foreground">{label}</div><div className="text-[20px] font-semibold">{data[key]}</div></div>)}</div>;
};

export default function CellReference({Card}) {
  const catalogue=useCellReference(), validation=useCellReferenceValidation(), importer=useCellReferenceImport(), activation=useCellReferenceActivation();
  const [csv,setCsv]=useState(null); const [fileName,setFileName]=useState(''); const [localError,setLocalError]=useState(''); const [mapOpen,setMapOpen]=useState(false);
  const report=validation.data?.data; const list=catalogue.data?.data; const errors=report?.errors??[]; const preview=report?.preview??[];
  // The Analyzer lists at most 1,000 errors; error_count is the real total.
  const errorCount=report?.error_count??errors.length;
  const maxBytes=Number(list?.max_csv_bytes)>0?Number(list.max_csv_bytes):FALLBACK_MAX_BYTES;
  const optional=OPTIONAL_COLUMNS.filter(([key])=>preview.some(cell=>filled(cell[key])));
  const choose=async event=>{
    const file=event.target.files?.[0]; setLocalError(''); setCsv(null); setFileName(file?.name??''); validation.reset(); importer.reset();
    if(!file) return;
    if(file.size>maxBytes){setLocalError(`Fichier trop volumineux : maximum ${sizeLabel(maxBytes)}.`);return;}
    // 2.10.97 — the File itself is the request body: the browser streams it, it is never read into memory.
    setCsv(file); validation.mutate(file);
  };
  const failure=localError||validation.error?.message||importer.error?.message||activation.error?.message;
  // 2.10.100 — explicit partial import, offered only by an Analyzer that serves rows_skipped (≥ 2.59.23).
  const partial=!!report&&errorCount>0&&report.valid_rows>0&&report.rows_skipped!=null;
  const imported=importer.data?.data;
  return <div className="space-y-5">
    <Card title="Importer un référentiel cellules">
      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3"><label className="h-8 px-3 rounded-md border border-border bg-white text-[12.5px] grid place-items-center cursor-pointer hover:bg-surface-2">Sélectionner un CSV<input aria-label="Fichier CSV du référentiel" type="file" accept=".csv,text/csv" onChange={choose} className="sr-only"/></label><span className="text-[12px] text-muted-foreground">{fileName||'Aucun fichier sélectionné'} · maximum {sizeLabel(maxBytes)}</span></div>
        {validation.isPending&&<div className="text-[12.5px] text-muted-foreground">Validation à blanc…</div>}
        {failure&&<div role="alert" className="rounded-md border border-danger-line bg-danger-soft px-3 py-2 text-[12px] text-danger">{failure}</div>}
        {report&&<div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]"><div className="rounded-md border border-border p-3"><div className="text-muted-foreground">Cellules valides</div><div className="text-[20px] font-semibold">{report.valid_rows}</div></div><div className="rounded-md border border-border p-3"><div className="text-muted-foreground">Erreurs</div><div className={`text-[20px] font-semibold ${errorCount?'text-danger':'text-success'}`}>{errorCount}</div></div><div className="rounded-md border border-border p-3"><div className="text-muted-foreground">Technologies</div><div className="font-mono mt-1">{Object.entries(report.cells_by_technology??{}).map(([technology,count])=>`${technology}: ${count}`).join(' · ')||'—'}</div></div></div>}
        {report&&<Counters data={report}/>}
        {report&&!!byCode(report.error_counts)&&<div className="text-[12px] text-danger">Erreurs par code : <span className="font-mono">{byCode(report.error_counts)}</span></div>}
        {!!preview.length&&report.valid_rows>preview.length&&<div className="text-[12px] text-muted-foreground">Aperçu : {preview.length} premières cellules sur {report.valid_rows}. L’import enregistre toutes les cellules.</div>}
        {!!preview.length&&<div className="overflow-auto rounded-md border border-border"><table className="w-full text-[12px]"><thead><tr>{['RAT','PLMN','gNB/eNB','NCI/ECI','Cell ID','Latitude','Longitude',...optional.map(([,label])=>label)].map(label=><th key={label} className={th}>{label}</th>)}</tr></thead><tbody>{preview.map((cell,index)=><tr key={`${cell.technology}-${cell.nci??cell.eci}-${index}`}><td className={td}>{cell.technology}</td><td className={`${td} font-mono`}>{cell.mcc}-{cell.mnc}</td><td className={`${td} font-mono`}>{value(cell.gnb_id??cell.enb_id)}</td><td className={`${td} font-mono`}>{value(cell.nci??cell.eci)}</td><td className={`${td} font-mono`}>{cell.cell_id}</td><td className={`${td} font-mono`}>{cell.latitude}</td><td className={`${td} font-mono`}>{cell.longitude}</td>{optional.map(([key])=><td key={key} className={td}>{value(cell[key])}</td>)}</tr>)}</tbody></table></div>}
        {!!errors.length&&errorCount>errors.length&&<div className="text-[12px] text-danger">{errors.length} premières erreurs affichées sur {errorCount}.</div>}
        {!!errors.length&&<div className="overflow-auto rounded-md border border-danger-line"><table className="w-full text-[12px]"><thead><tr>{['Ligne','Colonne','Code','Message'].map(label=><th key={label} className={`${th} text-danger`}>{label}</th>)}</tr></thead><tbody>{errors.map((error,index)=><tr key={`${error.line}-${error.column}-${error.code}-${index}`} className="bg-danger-soft text-danger"><td className={td}>{error.line}</td><td className={td}>{error.column}</td><td className={`${td} font-mono`}>{error.code}</td><td className={td}>{error.message}</td></tr>)}</tbody></table></div>}
        <div className="flex items-center gap-3"><button type="button" disabled={!csv||!report||errorCount>0||validation.isPending||importer.isPending} onClick={()=>importer.mutate(csv)} className="h-8 px-3 rounded-md bg-[var(--app-accent)] text-white text-[12.5px] font-medium disabled:opacity-40 disabled:cursor-not-allowed">{importer.isPending?'Import en cours…':"Confirmer l'import"}</button>{partial&&<button type="button" disabled={!csv||validation.isPending||importer.isPending} onClick={()=>importer.mutate({csv,skipInvalid:true})} className="h-8 px-3 rounded-md border border-[var(--app-accent)] text-[var(--app-accent)] bg-white text-[12.5px] font-medium disabled:opacity-40 disabled:cursor-not-allowed">{`Importer les lignes valides (${report.valid_rows})`}</button>}{importer.isSuccess&&<span className="text-[12px] text-success">Snapshot importé.</span>}</div>
        {partial&&!importer.isSuccess&&<div className="text-[12px] text-muted-foreground">Les lignes en erreur et toutes les variantes des cellules en conflit sont écartées ; aucune variante n’est choisie.</div>}
        {importer.isSuccess&&imported&&<div className="space-y-2"><div className="text-[12.5px]">Cellules importées : <span className="font-semibold">{imported.cell_count}</span></div><Counters data={imported}/>{!!byCode(imported.error_counts)&&<div className="text-[12px] text-muted-foreground">Lignes écartées par code : <span className="font-mono">{byCode(imported.error_counts)}</span></div>}</div>}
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
