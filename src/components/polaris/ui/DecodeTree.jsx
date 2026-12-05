import React, { useMemo, useState } from 'react';
import { isDisplayLeaf, normalizeIeTree } from '@/lib/polaris-ui/ie-tree';
import { copyDisplayedText } from '@/lib/polaris-ui/copy-text';
import { PayloadValue } from './PayloadValue';

function DecodeNode({k,v,path,open,expanded,toggle,q,selected,onSelect,copyDisplayed,onCopy}) {
  // 2.9.0 (W1) — une feuille étiquetée (Analyzer 2.29.0) montre son étiquette, la brute en info-bulle.
  const labelled = isDisplayLeaf(v);
  const leaf = labelled || v==null || typeof v!=='object';
  const isOpen = open[path] ?? expanded;
  const text = labelled ? v.__display : leaf ? v==null?'—':String(v) : '';
  const raw = labelled ? v.__raw ?? '—' : text;
  const hit = q && (String(k).toLowerCase().includes(q) || text.toLowerCase().includes(q));
  const copy = async e => {
    e.stopPropagation();
    const textToCopy=leaf?`${k}: ${raw}${labelled?` (${text})`:''}`:`${k}: ${JSON.stringify(v)}`;
    if(copyDisplayed)onCopy(await copyDisplayedText(textToCopy));
    else try { await navigator.clipboard?.writeText(textToCopy); } catch {}
  };
  const hex = leaf && typeof v==='number' ? ` (0x${v.toString(16)})` : '';
  // La valeur se replie dans sa colonne, indépendamment du nom du champ.
  return <div>
    <div onClick={()=>{onSelect(path);if(!leaf)toggle(path);}} aria-current={selected===path} className={`polaris-decode-row group grid grid-cols-[12px_minmax(0,46%)_minmax(0,1fr)_auto] items-start gap-x-1 rounded px-1 hover:bg-muted ${leaf?'':'cursor-pointer'} ${hit?'bg-brand-soft':''}`}>
      <button type="button" aria-label={leaf?`Sélectionner ${k}`:`${isOpen?'Replier':'Déplier'} ${k}`} aria-expanded={leaf?undefined:isOpen} className="text-subtle focus-visible:text-brand">{leaf?'·':isOpen?'▾':'▸'}</button>
      <span className="text-ink-2 min-w-0 [overflow-wrap:anywhere]" title={String(k)}>{k}</span>
      {leaf ? <PayloadValue value={text} className="min-w-0" title={labelled?`brut : ${raw}`:copyDisplayed?text:v==null?'—':undefined}>{text}{hex}</PayloadValue> : <span className="text-subtle">{Array.isArray(v)?`[${v.length}]`:`{${Object.keys(v).length}}`}</span>}
      <button onClick={copy} title="Copier nom et valeur" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-[11px] text-muted-foreground hover:text-foreground">copier</button>
    </div>
    {!leaf && isOpen && <div className="polaris-decode-branch">{Object.entries(v).map(([ck,cv])=><DecodeNode key={ck} k={ck} v={cv} path={`${path}.${ck}`} open={open} expanded={expanded} toggle={toggle} q={q} selected={selected} onSelect={onSelect} copyDisplayed={copyDisplayed} onCopy={onCopy}/>)}</div>}
  </div>;
}
export default function DecodeTree({tree, defaultExpanded=false,filterMatches=false,copyDisplayed=false}) {
  const normalized = useMemo(()=>{
    const v = normalizeIeTree(tree, filterMatches);
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  },[tree,filterMatches]);
  const [open,setOpen] = useState({}); const [q,setQ] = useState('');
  const [selected,setSelected] = useState(null);
  const [expanded,setExpanded] = useState(defaultExpanded);
  const [copyStatus,setCopyStatus]=useState('');
  const qq = q.trim().toLowerCase();
  const filtered=useMemo(()=>{
    if(!filterMatches||!qq)return normalized;
    const search=(object)=>Object.fromEntries(Object.entries(object).flatMap(([key,value])=>{
      const labelled=isDisplayLeaf(value);
      if(key.toLowerCase().includes(qq)||labelled&&[value.__display,value.__raw].some(text=>String(text??'').toLowerCase().includes(qq)))return [[key,value]];
      if(value&&typeof value==='object'&&!labelled){
        const children=search(value);
        return Object.keys(children).length?[[key,children]]:[];
      }
      return String(value??'').toLowerCase().includes(qq)?[[key,value]]:[];
    }));
    return search(normalized);
  },[filterMatches,normalized,qq]);
  const view = qq ? {} : open;
  return <div className="rounded-md border border-border">
    <div className="flex items-center gap-1 p-1.5 border-b border-border">
      <input aria-label="Rechercher un champ" value={q} onChange={e=>setQ(e.target.value)} placeholder="Rechercher un champ…" className="flex-1 min-w-0 h-6 px-1.5 rounded border border-border text-[11.5px] outline-none focus:border-[var(--app-accent)]"/>
      <button onClick={()=>{setExpanded(true);setOpen({});}} className="h-6 px-1.5 rounded border border-border text-[11px] text-ink-2">Tout déplier</button>
      <button onClick={()=>{setExpanded(false);setOpen({});}} className="h-6 px-1.5 rounded border border-border text-[11px] text-ink-2">Tout replier</button>
    </div>
    {copyStatus&&<span role="status" className="px-2 text-xs text-muted-foreground">{copyStatus}</span>}
    <div className="p-1.5 font-mono text-[11.5px] leading-[1.7]">{Object.keys(filtered).length ? Object.entries(filtered).map(([k,v])=><DecodeNode key={k} k={k} v={v} path={k} open={view} expanded={!!qq||expanded} toggle={p=>setOpen(o=>({...o,[p]:!(o[p]??expanded)}))} q={qq} selected={selected} onSelect={setSelected} copyDisplayed={copyDisplayed} onCopy={ok=>setCopyStatus(ok?'Copié':'Copie indisponible')}/>) : <div className="text-muted-foreground px-1">{qq&&filterMatches?'Aucun champ correspondant.':'Arbre de décodage vide.'}</div>}</div>
  </div>;
}
