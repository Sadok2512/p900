import React, { useEffect, useRef, useState } from 'react';
import { InterfaceBadge } from '../ui/InterfaceBadge';
import { CallFlowArrow, CallFlowEntity, CallFlowLifeline } from '../ui/CallFlowPrimitives';
import { interfaceInk } from '@/lib/polaris-ui/interfaceColors';
import { interfaceProtocolLabel } from '@/lib/polaris-ui/interfaceProtocol';
import { orderLadderNodes } from '@/lib/polaris-ui/ladder-nodes';
import { ladderLabel, ladderLabelSpace } from '@/lib/polaris-ui/ladder-label';
import { highlightLiveRow } from './live-row-highlight';
import { historicalMarker, showsUncertainLink } from './live-ladder';

const META_WIDTH=224;

export default function LiveCallFlow({msgs,source=msgs,selected,onSelect,marks,keyOf,t,boundaryIndex=null}) {
  const viewport=useRef(null);
  const [available,setAvailable]=useState(720);
  useEffect(()=>{
    const target=viewport.current;
    if(!target||typeof ResizeObserver==='undefined')return;
    const measure=()=>setAvailable(target.parentElement?.clientWidth||720);
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(target.parentElement);
    return ()=>observer.disconnect();
  },[]);
  const nodes=orderLadderNodes(source.flatMap(({from,to})=>[from,to]).filter(node=>node&&node!=='—'));
  const steps=Math.max(1,nodes.length-1);
  const width=Math.max(360,available-META_WIDTH,120+steps*105);
  const spacing=Math.min(nodes.length<=3?170:190,(width-110)/steps);
  const start=Math.max(45,(width-spacing*steps)/2);
  const x=name=>nodes.includes(name)?start+spacing*nodes.indexOf(name):null;

  return <div ref={viewport} className="live-ladder-canvas" style={{width:width+META_WIDTH}} aria-label="Call Flow">
    <div className="live-ladder-heading">
      <div className="live-ladder-meta"><span>{t('Début UTC')}</span><span>{t('Interface')}</span></div>
      <svg width={width} height="32" aria-hidden="true">{nodes.map(name=><g key={name} data-flow-node={name}><CallFlowEntity x={x(name)} name={name} compact/></g>)}</svg>
    </div>
    {!msgs.length&&<p className="live-no-data">{t('Aucun message visible.')}</p>}
    {Array.from({length:msgs.length+Number(boundaryIndex!==null)},(_,index)=>{
      if(index===boundaryIndex)return <div key="trace-start" className="live-trace-start">{t('Début de la trace')}</div>;
      const message=msgs[index-Number(boundaryIndex!==null&&index>boundaryIndex)];
      const key=keyOf(message),active=selected===key;
      const a=x(message.from),b=x(message.to);
      const full=message.name??'—';
      const label=ladderLabel(full,a==null||b==null?width-30:ladderLabelSpace(width,a,b));
      const height=label.lines.length>1?41:30;
      const y=height-7;
      const historical=historicalMarker(message.corr);
      const provenance=historical||(showsUncertainLink(message.corr)?' ·?':'');
      return <button type="button" className="live-ladder-row" key={key} ref={node=>highlightLiveRow(node,message.receivedAt)} data-live-row={key} data-selected={active}
        data-historical={message.corr==='HISTORIQUE'} data-marked={marks.includes(key)} aria-pressed={active} onClick={()=>onSelect(key)}
        aria-label={`${full} · ${interfaceProtocolLabel(message.ifc,message.proto)}`} title={`${full} · ${message.from} → ${message.to}${provenance}`}>
        <span className="live-ladder-meta"><time title={message.utc}>{message.ts}</time><span><InterfaceBadge name={message.ifc} protocol={message.proto}/>{provenance&&<small>{provenance}</small>}</span></span>
        <svg width={width} height={height} aria-hidden="true">
          {nodes.map(name=><CallFlowLifeline key={name} x={x(name)} top={0} bottom={height}/>)}
          {a!=null&&b!=null&&<CallFlowArrow x1={a} x2={b} y={y} color={interfaceInk(message.ifc)} selected={active} compact/>}
          <text x={a==null||b==null?12:Math.min(a,b)+7} y={y-5-(label.lines.length-1)*12} fontSize="11.5" fill="var(--foreground)" fontWeight={active?600:450}>
            {label.lines.map((line,i)=><tspan key={i} x={a==null||b==null?12:Math.min(a,b)+7} dy={i===0?0:12}>{line}</tspan>)}
          </text>
        </svg>
      </button>;
    })}
  </div>;
}
