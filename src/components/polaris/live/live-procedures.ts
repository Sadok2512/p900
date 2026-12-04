export type ProcedureMessage = { proc?: string; kind?: string; res?: string; cause?: string; name?: string; ifc?: string; utc?: string; cap?: string; seq?: number; liveKey?: string; renderKey?: string; eventId?: string };
export type ProcedureState = 'En cours' | 'Succès' | 'Échec' | 'Incomplète' | 'Inconnu';
export function observedProcedures(messages: ProcedureMessage[]) {
  const out: {name:string;start:ProcedureMessage;last:ProcedureMessage;status:ProcedureState;cause:string;messages:ProcedureMessage[]}[]=[];
  const open=new Map<string,typeof out[number]>();
  for(const message of messages) {
    if(!message.proc)continue;
    let procedure=open.get(message.proc);
    if(!procedure||message.kind==='start') {
      procedure={name:message.proc,start:message,last:message,status:message.kind==='start'?'En cours':'Inconnu',cause:'',messages:[]};
      open.set(message.proc,procedure);out.push(procedure);
    }
    procedure.messages.push(message);procedure.last=message;
    if(/^(?:Échec|Failure|Failed|Rejected)$/i.test(message.res??'')) {procedure.status='Échec';procedure.cause=message.cause??'';}
    else if(procedure.status!=='Échec'&&message.kind==='end'&&/^(?:Succès|Success|Accepted)$/i.test(message.res??''))procedure.status='Succès';
    else if(message.kind==='end'&&procedure.status!=='Échec')procedure.status='Incomplète';
  }
  return out;
}