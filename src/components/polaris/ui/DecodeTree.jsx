import React, { useEffect, useMemo, useRef, useState } from 'react';
import { isDisplayLeaf, normalizeIeTree } from '@/lib/polaris-ui/ie-tree';
import { copyDisplayedText } from '@/lib/polaris-ui/copy-text';
import { PayloadValue } from './PayloadValue';

const inspectorPath = key => String(key).replaceAll('~','~0').replaceAll('/','~1');

function DecodeNode({k,v,path,open,expanded,toggle,q,selected,onSelect,copyDisplayed,onCopy,inspector,translate,depth=0}) {
  // 2.9.0 (W1) — une feuille étiquetée (Analyzer 2.29.0) montre son étiquette, la brute en info-bulle.
  const labelled = isDisplayLeaf(v);
  const leaf = labelled || v==null || typeof v!=='object';
  const isOpen = open[path] ?? expanded;
  const text = labelled ? v.__display : leaf ? v==null?'—':String(v) : '';
  const raw = labelled ? v.__raw ?? '—' : text;
  const hit = q && (String(k).toLowerCase().includes(q) || text.toLowerCase().includes(q) || inspector&&String(raw).toLowerCase().includes(q));
  const copy = async e => {
    e.stopPropagation();
    const textToCopy=leaf?`${k}: ${raw}${labelled&&!v.__screenIdentity?` (${text})`:''}`:`${k}: ${JSON.stringify(v,(_key,value)=>value?.__screenIdentity?value.__raw:value)}`;
    if(copyDisplayed||inspector)onCopy(await copyDisplayedText(textToCopy));
    else try { await navigator.clipboard?.writeText(textToCopy); } catch {}
  };
  const hex = leaf && typeof v==='number' ? ` (0x${v.toString(16)})` : '';
  const childPath = key => inspector ? path+'/'+inspectorPath(key) : path+'.'+key;
  const children = !leaf && isOpen && <div className="polaris-decode-branch">{Object.entries(v).map(([ck,cv])=><DecodeNode key={ck} k={ck} v={cv} path={childPath(ck)} open={open} expanded={expanded} toggle={toggle} q={q} selected={selected} onSelect={onSelect} copyDisplayed={copyDisplayed} onCopy={onCopy} inspector={inspector} translate={translate} depth={depth+1}/>)}</div>;
  if(inspector) return <div>
    <div data-field-path={path} aria-current={selected===path} style={{'--depth':depth}}
      className={`polaris-decode-row group font-mono hover:bg-muted ${hit?'bg-brand-soft':''}`}>
      <button type="button" className="analyzer-tree-field w-full text-left text-ink-2" onClick={()=>{onSelect(path);if(!leaf)toggle(path);}}
        aria-expanded={leaf?undefined:isOpen} title={String(k)}>
        <span aria-hidden="true" className="w-3 shrink-0 text-muted-foreground">{leaf?'·':isOpen?'▾':'▸'}</span><span className="analyzer-tree-name">{k}</span>
      </button>
      {leaf?<button type="button" className="min-w-0 text-left" aria-expanded={selected===path} onClick={()=>onSelect(selected===path?null:path)}>
        <PayloadValue value={text} className={`analyzer-tree-value ${selected===path?'analyzer-tree-value-open':''}`} title={labelled?`${text} · ${raw}`:text}>{text}{hex}</PayloadValue>
      </button>:<span className="text-muted-foreground">{Array.isArray(v)?`[${v.length}]`:`{${Object.keys(v).length}}`}</span>}
      <button type="button" onClick={copy} title={translate('Copier nom et valeur')} aria-label={translate('Copier nom et valeur')}
        className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-muted-foreground hover:text-foreground">⧉</button>
    </div>
    {children}
  </div>;
  // La valeur se replie dans sa colonne, indépendamment du nom du champ.
  return <div>
    <div onClick={()=>{onSelect(path);if(!leaf)toggle(path);}} aria-current={selected===path} className={`polaris-decode-row group grid grid-cols-[12px_minmax(0,46%)_minmax(0,1fr)_auto] items-start gap-x-1 rounded px-1 hover:bg-muted ${leaf?'':'cursor-pointer'} ${hit?'bg-brand-soft':''}`}>
      <button type="button" aria-label={leaf?`Sélectionner ${k}`:`${isOpen?'Replier':'Déplier'} ${k}`} aria-expanded={leaf?undefined:isOpen} className="text-subtle focus-visible:text-brand">{leaf?'·':isOpen?'▾':'▸'}</button>
      <span className="text-ink-2 min-w-0 [overflow-wrap:anywhere]" title={String(k)}>{k}</span>
      {leaf ? <PayloadValue value={text} className="min-w-0" title={labelled?`brut : ${raw}`:copyDisplayed?text:v==null?'—':undefined}>{text}{hex}</PayloadValue> : <span className="text-subtle">{Array.isArray(v)?`[${v.length}]`:`{${Object.keys(v).length}}`}</span>}
      <button onClick={copy} title="Copier nom et valeur" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-[11px] text-muted-foreground hover:text-foreground">copier</button>
    </div>
    {children}
  </div>;
}
export default function DecodeTree({tree, defaultExpanded=false,filterMatches=false,copyDisplayed=false,inspector=false,translate=(label)=>label}) {
  const normalized = useMemo(()=>{
    const v = normalizeIeTree(tree, filterMatches||inspector);
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  },[tree,filterMatches,inspector]);
  const [open,setOpen] = useState({}); const [q,setQ] = useState('');
  const [selected,setSelected] = useState(null);
  const [expanded,setExpanded] = useState(defaultExpanded);
  const [copyStatus,setCopyStatus]=useState('');
  const [matchIndex,setMatchIndex]=useState(-1);
  const [fieldWidth,setFieldWidth]=useState(()=>{
    if(!inspector) return 46;
    try { return Math.min(72,Math.max(28,Number(localStorage.getItem('polaris-inspector-field-width'))||46)); } catch { return 46; }
  });
  const resizeRef=useRef(null);
  const root=useRef(null);
  const setWidth=value=>{
    const width=Math.min(72,Math.max(28,value));
    setFieldWidth(width);
    try { localStorage.setItem('polaris-inspector-field-width',String(width)); } catch {}
  };
  const qq = q.trim().toLowerCase();
  const filtered=useMemo(()=>{
    if(!(filterMatches||inspector)||!qq)return normalized;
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
  },[filterMatches,inspector,normalized,qq]);
  const matches=useMemo(()=>{
    if(!inspector||!qq)return [];
    const result=[];
    const visit=(object,parent='')=>{
      for(const [key,value] of Object.entries(object)){
        const path=parent+'/'+inspectorPath(key);
        const leaf=isDisplayLeaf(value)||!value||typeof value!=='object';
        const text=isDisplayLeaf(value)?value.__display:leaf?String(value??''):'';
        if(key.toLowerCase().includes(qq)||String(text).toLowerCase().includes(qq)||isDisplayLeaf(value)&&String(value.__raw).toLowerCase().includes(qq))result.push(path);
        if(!leaf)visit(value,path);
      }
    };
    visit(filtered);
    return result;
  },[filtered,inspector,qq]);
  useEffect(()=>{
    if(matchIndex<0||!matches[matchIndex])return;
    const row=Array.from(root.current?.querySelectorAll('[data-field-path]')??[]).find(el=>el.dataset.fieldPath===matches[matchIndex]);
    if(typeof row?.scrollIntoView==='function')row.scrollIntoView({block:'nearest'});
  },[matchIndex,matches]);
  const moveMatch=delta=>{
    if(!matches.length)return;
    const index=matchIndex<0?(delta>0?0:matches.length-1):(matchIndex+delta+matches.length)%matches.length;
    setMatchIndex(index);
    setSelected(matches[index]);
  };
  const view = qq ? {} : open;
  return <div ref={root} className={`rounded-md border border-border ${inspector?'analyzer-inspector-tree':''}`} style={inspector?{'--analyzer-field-width':fieldWidth+'%'}:undefined}>
    <div className="flex items-center gap-1 p-1.5 border-b border-border">
      <input aria-label={translate('Rechercher un champ')} value={q} onChange={e=>{setQ(e.target.value);setMatchIndex(-1);if(inspector)setSelected(null);}} onKeyDown={e=>{if(inspector&&e.key==='Enter'){e.preventDefault();moveMatch(e.shiftKey?-1:1);}}} placeholder={translate('Rechercher un champ…')} className="flex-1 min-w-0 h-6 px-1.5 rounded border border-border text-[11.5px] outline-none focus:border-[var(--app-accent)]"/>
      <button onClick={()=>{setExpanded(true);setOpen({});}} className="h-6 px-1.5 rounded border border-border text-[11px] text-ink-2">{translate('Tout déplier')}</button>
      <button onClick={()=>{setExpanded(false);setOpen({});}} className="h-6 px-1.5 rounded border border-border text-[11px] text-ink-2">{translate('Tout replier')}</button>
    </div>
    {inspector&&qq&&<div className="flex items-center justify-end gap-2 px-2 text-[11px] text-muted-foreground">
      <span role="status">{matchIndex>=0?`${matchIndex+1} / ` : ''}{matches.length}</span>
      <button type="button" disabled={!matches.length} onClick={()=>moveMatch(-1)} aria-label={translate('Correspondance précédente')}>↑</button>
      <button type="button" disabled={!matches.length} onClick={()=>moveMatch(1)} aria-label={translate('Correspondance suivante')}>↓</button>
    </div>}
    {inspector&&<div className="analyzer-tree-head">
      <span>{translate('Champ')}</span><span>{translate('Valeur')}</span>
      <div role="separator" aria-orientation="vertical" aria-label={translate('Largeur de la colonne des champs')} tabIndex={0}
        aria-valuemin={28} aria-valuemax={72} aria-valuenow={Math.round(fieldWidth)} className="analyzer-tree-divider"
        onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();resizeRef.current=[e.clientX,fieldWidth,root.current.clientWidth];e.currentTarget.setPointerCapture(e.pointerId);}}
        onPointerMove={e=>{if(!resizeRef.current)return;const [x,start,width]=resizeRef.current;setWidth(start+(e.clientX-x)*100/width);}}
        onLostPointerCapture={()=>{resizeRef.current=null;}}
        onDoubleClick={()=>setWidth(46)}
        onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();setWidth(fieldWidth+(e.key==='ArrowLeft'?-2:2));}}}/>
    </div>}
    {copyStatus&&<span role="status" className="px-2 text-xs text-muted-foreground">{copyStatus}</span>}
    <div className={`${inspector?'py-1':'p-1.5'} font-mono text-[11.5px] leading-[1.7]`}>{Object.keys(filtered).length ? Object.entries(filtered).map(([k,v])=><DecodeNode key={k} k={k} v={v} path={inspector?'/'+inspectorPath(k):k} inspector={inspector} translate={translate} open={view} expanded={!!qq||expanded} toggle={p=>setOpen(o=>({...o,[p]:!(o[p]??expanded)}))} q={qq} selected={selected} onSelect={setSelected} copyDisplayed={copyDisplayed} onCopy={ok=>setCopyStatus(translate(ok?'Copié':'Copie indisponible'))}/>) : <div className="text-muted-foreground px-1">{translate(qq&&(filterMatches||inspector)?'Aucun champ correspondant.':'Arbre de décodage vide.')}</div>}</div>
  </div>;
}
