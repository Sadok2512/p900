import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { PolarisApiError, request } from '@/lib/polaris-api/client';

const roles=['viewer','operator','administrator'] as const;
type Role=typeof roles[number];
export type Account={user_id:string;login:string;display_name?:string|null;role:Role;disabled?:boolean};
const field='w-full min-w-0 h-9 rounded-md border border-border bg-card px-2.5 text-[13px] focus-visible:outline-2 focus-visible:outline-brand';
const card='rounded-lg border border-border bg-card p-4';
const tr=(english:boolean,fr:string,en:string)=>english?en:fr;
export function roleLabel(role:Role,english:boolean) {
  return english?{viewer:'Viewer',operator:'Operator',administrator:'Administrator'}[role]
    : {viewer:'Lecteur',operator:'Opérateur',administrator:'Administrateur'}[role];
}
function errorLabel(error:unknown,english:boolean) {
  const code=error instanceof PolarisApiError?error.code:'';
  const labels:Record<string,[string,string]>={
    INVALID_CREDENTIALS:['Identifiant ou mot de passe incorrect.','Invalid login or password.'],
    TOO_MANY_ATTEMPTS:['Trop de tentatives. Réessayez dans une minute.','Too many attempts. Try again in one minute.'],
    LOGIN_BUSY:['Service de connexion occupé. Réessayez dans un instant.','Sign-in is busy. Try again shortly.'],
    AUTHENTICATION_REQUIRED:['Votre session a expiré. Reconnectez-vous.','Your session expired. Sign in again.'],
    ADMINISTRATOR_REQUIRED:['Accès réservé aux administrateurs.','Administrator access is required.'],
    AUTH_SERVICE_UNAVAILABLE:['Service de connexion indisponible.','Sign-in service unavailable.'],
  };
  if(error instanceof PolarisApiError&&error.status===429&&!labels[code])return tr(english,'Limite de tentatives atteinte. Réessayez dans un instant.','Attempt limit reached. Try again shortly.');
  const label=labels[code];
  return label?label[english?1:0]:error instanceof PolarisApiError?error.message:tr(english,'Action impossible. Réessayez.','Action failed. Try again.');
}

export function LoginScreen({english,unavailable=false}:{english:boolean;unavailable?:boolean}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if(busy)return;
    const form=event.currentTarget;
    const values=new FormData(form);
    const login=String(values.get('login')??'').trim();
    const password=String(values.get('password')??'');
    (form.elements.namedItem('password') as HTMLInputElement).value='';
    setBusy(true);setError('');
    try {
      await request('/auth/login',{method:'POST',body:{login,password}});
      location.reload();
    } catch (failure) {setError(errorLabel(failure,english));setBusy(false);}
  };
  return <main className="grid min-h-dvh place-items-center bg-surface-2 p-4">
    <form className={card+' grid w-full max-w-sm gap-3'} onSubmit={submit}>
      <div className="text-sm font-semibold text-brand">POLARIS</div>
      <h1 className="text-base font-semibold">{tr(english,'Connexion','Sign in')}</h1>
      <label className="grid gap-1 text-xs">{tr(english,'Identifiant','Login')}<input className={field} name="login" autoComplete="username" required maxLength={64}/></label>
      <label className="grid gap-1 text-xs">{tr(english,'Mot de passe','Password')}<input className={field} name="password" type="password" autoComplete="current-password" required maxLength={256}/></label>
      {(error||unavailable)&&<p role="alert" className="text-xs text-danger">{error||tr(english,'Service de connexion indisponible.','Sign-in service unavailable.')}</p>}
      <Button type="submit" className="query-primary" disabled={busy}>{busy?tr(english,'Connexion…','Signing in…'):tr(english,'Se connecter','Sign in')}</Button>
    </form>
  </main>;
}

export function PasswordPanel({english}:{english:boolean}) {
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if(busy)return;
    const form=event.currentTarget;
    const values=new FormData(form);
    const current_password=String(values.get('current')??'');
    const new_password=String(values.get('next')??'');
    if(new_password!==values.get('confirmation')){
      setError(tr(english,'Les mots de passe ne correspondent pas.','Passwords do not match.'));
      return;
    }
    form.reset();setError('');setBusy(true);
    try {
      await request('/auth/me/password',{method:'PATCH',body:{current_password,new_password}});
      location.reload();
    } catch (failure) {setError(errorLabel(failure,english));setBusy(false);}
  };
  return <form className={card+' grid max-w-md gap-3'} onSubmit={submit}>
    {([['current','Mot de passe actuel','Current password'],['next','Nouveau mot de passe','New password'],['confirmation','Confirmer le mot de passe','Confirm password']] as const).map(([name,fr,en])=>
      <label key={name} className="grid gap-1 text-xs">{tr(english,fr,en)}<input name={name} className={field} type="password" required minLength={name==='current'?1:12} maxLength={256} autoComplete={name==='current'?'current-password':'new-password'}/></label>)}
    {error&&<p role="alert" className="text-xs text-danger">{error}</p>}
    <Button className="query-primary justify-self-start" disabled={busy} type="submit">{tr(english,'Mettre à jour le mot de passe','Update password')}</Button>
  </form>;
}

export function UserAdministration({english,account}:{english:boolean;account:Account}) {
  const users=useQuery({queryKey:['polaris','user-administration',account.user_id],queryFn:({signal})=>request<Account[]>('/users',{signal}),retry:false,enabled:account.role==='administrator'});
  const [creating,setCreating]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [edited,setEdited]=useState<Record<string,Role>>({});
  const write=async(operation:()=>Promise<unknown>,onSuccess?:()=>void)=>{
    if(busy)return;
    setBusy(true);setError('');
    try {await operation();onSuccess?.();await users.refetch();}
    catch(failure){setError(errorLabel(failure,english));}
    finally{setBusy(false);}
  };
  if(account.role!=='administrator')return null;
  const create=(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    const form=event.currentTarget;
    const values=new FormData(form);
    const body={login:String(values.get('login')??'').trim(),display_name:String(values.get('name')??'').trim()||undefined,
      password:String(values.get('password')??''),role:values.get('role')};
    (form.elements.namedItem('password') as HTMLInputElement).value='';
    void write(()=>request('/users',{method:'POST',body}),()=>{form.reset();setCreating(false);});
  };
  const change=(user:Account,body:Partial<Pick<Account,'role'|'disabled'>>)=>{
    void write(()=>request('/users/'+encodeURIComponent(user.user_id),{method:'PATCH',body}),()=>{
      setEdited(current=>Object.fromEntries(Object.entries(current).filter(([id])=>id!==user.user_id)));
      if(user.user_id===account.user_id)location.reload();
    });
  };
  return <section className={card+' grid gap-3'} aria-label={tr(english,'Utilisateurs','Users')}>
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{tr(english,'Utilisateurs','Users')}</h2>
      {!creating&&<Button size="sm" className="query-primary" onClick={()=>setCreating(true)}>{tr(english,'Nouvel utilisateur','New user')}</Button>}</div>
    {creating&&<form onSubmit={create} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-2">
      <label className="grid gap-1 text-xs">{tr(english,'Identifiant','Login')}<input name="login" className={field} required maxLength={64} autoComplete="off"/></label>
      <label className="grid gap-1 text-xs">{tr(english,'Nom affiché','Display name')}<input name="name" className={field} maxLength={80}/></label>
      <label className="grid gap-1 text-xs">{tr(english,'Mot de passe initial','Initial password')}<input name="password" type="password" className={field} required minLength={12} maxLength={256} autoComplete="new-password"/></label>
      <label className="grid gap-1 text-xs">{tr(english,'Rôle','Role')}<select name="role" aria-label={tr(english,'Rôle','Role')} className={field} defaultValue="viewer">{roles.map(role=><option key={role} value={role}>{roleLabel(role,english)}</option>)}</select></label>
      <div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>setCreating(false)}>{tr(english,'Annuler','Cancel')}</Button><Button type="submit" size="sm" className="query-primary" disabled={busy}>{tr(english,'Créer','Create')}</Button></div>
    </form>}
    {error&&<p role="alert" className="text-xs text-danger">{error}</p>}
    {users.isPending&&<p role="status">{tr(english,'Chargement…','Loading…')}</p>}
    {users.isError&&<div role="alert" className="text-xs text-danger">{errorLabel(users.error,english)} <Button size="sm" variant="ghost" onClick={()=>void users.refetch()}>{tr(english,'Réessayer','Retry')}</Button></div>}
    {users.isSuccess&&<div className="min-w-0 overflow-auto"><table className="query-table w-full">
      <thead><tr>{([['Identifiant','Login'],['Nom affiché','Display name'],['Rôle','Role'],['État','Status'],['Actions','Actions']]).map(([fr,en])=><th key={fr}>{tr(english,fr!,en!)}</th>)}</tr></thead>
      <tbody>{(Array.isArray(users.data.data)?users.data.data:[]).map(user=>{
        const role=edited[user.user_id]??user.role;
        return <tr key={user.user_id}>
          <td>{user.login}</td><td>{user.display_name||'—'}</td>
          <td><select className={field} aria-label={tr(english,'Rôle','Role')+' · '+user.login} value={role} disabled={busy}
            onChange={event=>setEdited(current=>({...current,[user.user_id]:event.target.value as Role}))}>{roles.map(option=><option key={option} value={option}>{roleLabel(option,english)}</option>)}</select></td>
          <td>{user.disabled?tr(english,'Désactivé','Disabled'):tr(english,'Actif','Active')}</td>
          <td><div className="flex gap-1">
            <Button size="sm" variant="ghost" disabled={busy||role===user.role} onClick={()=>change(user,{role})}>{tr(english,'Enregistrer','Save')}</Button>
            {!user.disabled&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>{if(window.confirm(tr(english,'Désactiver ce compte ?','Disable this account?')))change(user,{disabled:true});}}>{tr(english,'Désactiver','Disable')}</Button>}
          </div></td>
        </tr>;
      })}</tbody>
    </table></div>}
  </section>;
}
