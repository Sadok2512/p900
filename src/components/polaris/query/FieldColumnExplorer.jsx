import { interfaceProtocolLabel } from '@/lib/polaris-ui/interfaceProtocol';
import React, { useMemo, useState } from 'react';
import { catalogErrorText, catalogFields, fieldLabel, protocolColumnHeader } from '@/lib/polaris-ui/protocol-columns';
import { InterfaceBadge } from '../ui/InterfaceBadge';

// 2.9.10 (cœur OIRAN-POLARIS #13 7406299982 §1) — l'explorateur en 4 niveaux
// Interface → Protocole → Message → Champ, alimenté par les champs réellement
// observés (catalogue de l'Analyzer, sans liste écrite à la main).
const unique = list => [...new Set(list)];
const Level = ({title,children}) => <div className="flex min-h-0 min-w-0 flex-col border-r border-border last:border-r-0"><div className="h-7 shrink-0 px-2 flex items-center border-b border-border bg-surface-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{title}</div><div className="flex-1 min-h-0 overflow-auto scroll-thin p-1">{children}</div></div>;
const Choice = ({active,children,...props}) => <button type="button" {...props} className={`w-full min-h-7 px-2 py-0.5 rounded flex items-center gap-1.5 text-left text-[11.5px] ${active?'bg-brand-soft text-brand font-semibold':'text-ink-2 hover:bg-surface-2'}`}>{children}</button>;

export default function FieldColumnExplorer({catalog,loading=false,error=null,onRetry,onPick}) {
  const fields = useMemo(()=>catalogFields(catalog),[catalog]);
  const [iface,setIface] = useState(null);
  const [proto,setProto] = useState(null);
  const [message,setMessage] = useState(null);
  const interfaces = unique(fields.map(field=>field.interface)).sort();
  const currentIface = interfaces.includes(iface) ? iface : interfaces[0] ?? null;
  const protocolsFor = name => unique(fields.filter(field=>field.interface===name).map(field=>field.protocol));
  const protocols = protocolsFor(currentIface).sort();
  const currentProto = protocols.includes(proto) ? proto : protocols[0] ?? null;
  const messages = unique(fields.filter(field=>field.interface===currentIface&&field.protocol===currentProto).map(field=>field.message)).sort();
  const currentMessage = messages.includes(message) ? message : messages[0] ?? null;
  // Un IE dont un sous-champ porte le même nom (`RRC-Establishment-Cause` et
  // `…/rrc_establishment_cause`) n'est proposé qu'une fois : par son sous-champ, étiqueté.
  const inMessage = fields.filter(field=>field.interface===currentIface&&field.protocol===currentProto&&field.message===currentMessage);
  const leaves = inMessage.filter(field=>!inMessage.some(other=>other.param_path.startsWith(`${field.param_path}/`)&&fieldLabel(other.param_path)===fieldLabel(field.param_path)));
  return <div role="group" aria-label="Interface → Protocole → Message → Champ" className="mt-2 overflow-hidden rounded border border-border">
    {error ? <div role="alert" className="p-2 text-[12px] text-warning">{catalogErrorText(error)} {onRetry&&<button type="button" onClick={onRetry} className="underline">Réessayer</button>}</div>
    : !fields.length ? <div className="p-2 text-[12px] text-muted-foreground">{loading?'Chargement des champs observés…':'Aucun champ observé dans le catalogue.'}</div>
    : <div className="grid h-56" style={{gridTemplateColumns:'0.8fr 0.8fr 1.2fr 1.6fr'}}>
      <Level title="Interface">{interfaces.map(name=>{const observed=protocolsFor(name);const protocol=observed.length===1?observed[0]:undefined;return <Choice key={name} aria-label={`Interface ${interfaceProtocolLabel(name,protocol)}`} active={name===currentIface} onClick={()=>{setIface(name);setProto(null);setMessage(null);}}><InterfaceBadge name={name} protocol={protocol}/></Choice>;})}</Level>
      <Level title="Protocole">{protocols.map(name=><Choice key={name} aria-label={`Protocole ${interfaceProtocolLabel(currentIface,name)}`} active={name===currentProto} onClick={()=>{setProto(name);setMessage(null);}}><InterfaceBadge name={currentIface} protocol={name}/></Choice>)}</Level>
      <Level title="Message">{messages.map(name=><Choice key={name} aria-label={`Message ${name}`} active={name===currentMessage} onClick={()=>setMessage(name)}><span className="truncate">{name}</span></Choice>)}</Level>
      <Level title="Champ">{leaves.map(field=>{ const header=protocolColumnHeader(field); return <Choice key={field.param_path} aria-label={`Ajouter ${header}`} title={field.param_path} onClick={()=>onPick(field)}><span className="min-w-0 flex-1 truncate">{fieldLabel(field.param_path)}</span>{field.occurrences!=null&&<span className="font-mono text-[10.5px] text-muted-foreground tabular-nums">{field.occurrences}</span>}<span className="text-brand">+</span></Choice>; })}</Level>
    </div>}
  </div>;
}
