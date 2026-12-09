import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { PolarisApiError, request } from '@/lib/polaris-api/client';
import { UI_VERSION } from '@/lib/polaris-api';
import { readLoginPreference, saveLoginPreference } from './login-preference';
import './login.css';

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

const icon={viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.6,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true} as const;
const languages=[['fr','Français'],['en','English']] as const;
type LoginField='login'|'password';

export function LoginScreen({unavailable=false,expired=false}:{unavailable?:boolean;expired?:boolean}) {
  const [english,setEnglish]=useState(()=>{try{return localStorage.getItem('polaris-lang')==='en';}catch{return false;}});
  const [visible,setVisible]=useState(false);
  const [remember,setRemember]=useState(false);
  const [loginName,setLoginName]=useState('');
  const [busy,setBusy]=useState(false);
  const [menu,setMenu]=useState(false);
  const [missing,setMissing]=useState<LoginField[]>([]);
  const pending=useRef(false);
  const passwordRef=useRef<HTMLInputElement>(null);
  const langRef=useRef<HTMLDivElement>(null);
  const [error,setError]=useState<unknown>();
  const label=(fr:string,en:string)=>tr(english,fr,en);
  useEffect(()=>{
    try {
      const preference=readLoginPreference(localStorage);
      setRemember(preference.remember);setLoginName(preference.login);
    } catch { /* Access to browser storage can itself be denied. */ }
  },[]);
  const rememberLogin=(selected:boolean,login:string)=>{
    try { saveLoginPreference(localStorage,selected,login); } catch {}
  };
  useEffect(()=>{
    const lang=english?'en':'fr';
    try{localStorage.setItem('polaris-lang',lang);}catch{}
    document.documentElement.lang=lang;
  },[english]);
  useEffect(()=>{
    if(!menu)return;
    const close=(event:Event)=>{
      if(event instanceof KeyboardEvent?event.key==='Escape':!langRef.current?.contains(event.target as Node))setMenu(false);
    };
    document.addEventListener('click',close);document.addEventListener('keydown',close);
    return ()=>{document.removeEventListener('click',close);document.removeEventListener('keydown',close);};
  },[menu]);
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if(pending.current)return;
    const form=event.currentTarget;
    const values=new FormData(form);
    const login=String(values.get('login')??'').trim();
    const password=String(values.get('password')??'');
    const empty:LoginField[]=[...(login?[]:['login'] as const),...(password?[]:['password'] as const)];
    setMissing(empty);setError(undefined);
    const first=empty[0];
    if(first){(form.elements.namedItem(first) as HTMLInputElement).focus();return;}
    setVisible(false);pending.current=true;setBusy(true);
    try {
      await request('/auth/login',{method:'POST',body:{login,password,remember_me:remember}});
      // Every sign-in lands on Home, whatever page the address still names.
      location.hash='home';
      location.reload();
    } catch (failure) {
      if(passwordRef.current)passwordRef.current.value='';
      setError(failure);pending.current=false;setBusy(false);
      passwordRef.current?.focus();
    }
  };
  const problem=error
    ? error instanceof PolarisApiError&&['INVALID_CREDENTIALS','TOO_MANY_ATTEMPTS','LOGIN_BUSY'].includes(error.code)
      ? errorLabel(error,english)
      : label('Service de connexion indisponible.','Sign-in service unavailable.')
    : unavailable?label('Service de connexion indisponible.','Sign-in service unavailable.'):'';
  const notice=!problem&&expired?label('Votre session a expiré. Veuillez vous reconnecter.','Your session has expired. Please sign in again.'):'';
  const required=label('Ce champ est obligatoire.','This field is required.');
  const clear=(name:LoginField)=>()=>setMissing(list=>list.filter(item=>item!==name));
  return <div className="pl pl-login" style={{'--pl-sky':'url("/polaris-login-background.webp")'} as CSSProperties}>
    <section className="pl-login__brand" aria-label="POLARIS">
      <div className="pl-brand">
        <h1 className="pl-brand__name">POLARIS</h1>
        <p className="pl-brand__tagline">{label('Analyse, diagnostic et supervision des réseaux mobiles 4G et 5G.','Analysis, diagnostics and monitoring of 4G and 5G mobile networks.')}</p>
      </div>
    </section>
    <main className="pl-login__auth">
      <div className="pl-login__topbar">
        <div className="pl-lang" ref={langRef}>
          <button type="button" className="pl-lang__btn" aria-haspopup="menu" aria-expanded={menu} aria-label={label('Langue','Language')} onClick={()=>setMenu(open=>!open)}>
            <svg {...icon}><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>
            <span>{english?'EN':'FR'}</span>
            <svg {...icon} className="chev" strokeWidth={2}><path d="m6 9 6 6 6-6"/></svg>
          </button>
          {menu&&<ul className="pl-lang__menu" role="menu">
            {languages.map(([code,name])=><li key={code} role="none">
              <button type="button" className="pl-lang__item" role="menuitemradio" aria-checked={english===(code==='en')}
                onClick={()=>{setEnglish(code==='en');setMenu(false);}}>{name} <span>{code.toUpperCase()}</span></button>
            </li>)}
          </ul>}
        </div>
      </div>
      <form className="pl-form" onSubmit={submit} noValidate autoComplete="on">
        <h2 className="pl-form__title">{label('Connexion','Sign in')}</h2>
        {problem&&<div className="pl-alert pl-alert--error" role="alert">
          <svg {...icon} strokeWidth={1.8}><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg><span>{problem}</span>
        </div>}
        {notice&&<div className="pl-alert" role="status">
          <svg {...icon} strokeWidth={1.8}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>{notice}</span>
        </div>}
        <div className="pl-form__fields">
          <div className="pl-field">
            <label className="pl-label" htmlFor="polaris-login">{label('Identifiant','Username')}</label>
            <div className="pl-control">
              <input className="pl-input" id="polaris-login" name="login" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false}
                value={loginName} onChange={event=>{setLoginName(event.target.value);rememberLogin(remember,event.target.value);}}
                maxLength={64} aria-invalid={missing.includes('login')||undefined} aria-describedby={missing.includes('login')?'polaris-login-error':undefined} onInput={clear('login')}/>
            </div>
            {missing.includes('login')&&<span className="pl-error" id="polaris-login-error">{required}</span>}
          </div>
          <div className="pl-field">
            <label className="pl-label" htmlFor="polaris-password">{label('Mot de passe','Password')}</label>
            <div className="pl-control">
              <input className="pl-input pl-input--with-icon" id="polaris-password" name="password" ref={passwordRef} type={visible?'text':'password'} autoComplete="current-password"
                maxLength={256} aria-invalid={missing.includes('password')||undefined} aria-describedby={missing.includes('password')?'polaris-password-error':undefined} onInput={clear('password')}/>
              <button type="button" className="pl-iconbtn" aria-controls="polaris-password" aria-pressed={visible}
                aria-label={visible?label('Masquer le mot de passe','Hide password'):label('Afficher le mot de passe','Show password')}
                onClick={()=>{setVisible(value=>!value);passwordRef.current?.focus();}}>
                {visible
                  ? <svg {...icon}><path d="M3 3l18 18M10.6 5.6A9.7 9.7 0 0 1 12 5.5C18 5.5 21.5 12 21.5 12a17 17 0 0 1-3 3.8M6.6 6.6C3.9 8.4 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>
                  : <svg {...icon}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>}
              </button>
            </div>
            {missing.includes('password')&&<span className="pl-error" id="polaris-password-error">{required}</span>}
          </div>
        </div>
        <div className="pl-form__row">
          <label className="pl-check"><input type="checkbox" checked={remember} onChange={event=>{setRemember(event.target.checked);rememberLogin(event.target.checked,loginName);}}/> <span>{label('Se souvenir de moi','Remember me')}</span></label>
        </div>
        <button type="submit" className="pl-btn pl-btn--primary" disabled={busy} aria-busy={busy}>
          {busy&&<span className="pl-spin" aria-hidden="true"/>}
          <span>{busy?label('Connexion…','Signing in…'):label('Se connecter','Sign in')}</span>
        </button>
        <div className="pl-divider" role="separator"><span>{label('ou','or')}</span></div>
        <button type="button" className="pl-btn pl-btn--secondary" disabled aria-describedby="polaris-sso-note">
          <svg {...icon}><rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M8 7h2M14 7h2M8 11h2M14 11h2M10 21v-4h4v4"/></svg>
          <span>{label('Connexion avec SSO (Entreprise)','Sign in with SSO (Enterprise)')}</span>
        </button>
        <span id="polaris-sso-note" className="pl-help pl-form__sso-note">{label('Bientôt disponible','Coming soon')}</span>
      </form>
      <p className="pl-login__version">POLARIS · version {UI_VERSION}</p>
    </main>
  </div>;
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
