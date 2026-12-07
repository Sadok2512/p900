import { isIP } from 'node:net';
import { createHash } from 'node:crypto';

const cookieName = 'polaris_session';
export const authPath = '/api/v1/auth';
const validToken = value => typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);

export function readSessionCookie(header) {
  const values = String(header??'').split(';').map(part=>part.trim())
    .filter(part=>part.startsWith(cookieName+'=')).map(part=>part.slice(cookieName.length+1));
  return values.length===1&&validToken(values[0])?values[0]:null;
}

export function requestScheme(request, trustedProxyAddress) {
  if(request.socket.encrypted)return 'https';
  const peer=request.socket.remoteAddress?.replace(/^::ffff:/,'');
  if(trustedProxyAddress&&peer===trustedProxyAddress&&request.headers['x-forwarded-proto']==='https')return 'https';
  return 'http';
}

export function wrongOrigin(request,scheme) {
  if(['cross-site','same-site'].includes(request.headers['sec-fetch-site']))return true;
  const origin=request.headers.origin;
  if(origin==null)return false;
  try {return origin!==new URL(scheme+'://'+request.headers.host).origin;} catch {return true;}
}

export function sessionCookie(token,seconds,scheme) {
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict${seconds==null?'':'; Max-Age='+seconds}${scheme==='https'?'; Secure':''}`;
}

export function clientAddress(request, trustedProxyAddress) {
  const peer=request.socket.remoteAddress?.replace(/^::ffff:/,'');
  const forwarded=request.headers['x-forwarded-for'];
  const last=typeof forwarded==='string'?forwarded.split(',').at(-1)?.trim():undefined;
  return trustedProxyAddress&&peer===trustedProxyAddress&&last&&isIP(last)?last:peer;
}

export function isAccount(data) {
  return data&&typeof data.user_id==='string'&&typeof data.login==='string'
    && ['viewer','operator','administrator'].includes(data.role);
}

export async function accountRequest(target,{method='GET',token,proof,address,body}={}) {
  const headers={accept:'application/json'};
  if(token)headers.authorization='Bearer '+token;
  if(proof)headers['x-csrf-token']=proof;
  if(address)headers['x-oiran-client-address']=address;
  if(body)headers['content-type']='application/json';
  const response=await fetch(`http://${target.host}:${target.port}${target.path}`,{
    method,headers,body,redirect:'error',signal:AbortSignal.timeout(15000),
  });
  return {status:response.status,payload:await response.json(),retryAfter:response.headers.get('retry-after')};
}

export async function limitedJsonBody(request) {
  const chunks=[];
  let size=0;
  for await (const chunk of request.iterator({destroyOnReturn:false})) {
    size+=chunk.length;
    if(size>8192)throw new Error('Body too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function loginSession(payload,now=Math.floor(Date.now()/1000)) {
  const data=payload?.data;
  if(!validToken(data?.token)||!isAccount(data.user)||!Number.isSafeInteger(data.expires_at_s)||data.expires_at_s<=now)return null;
  const {user_id,login,display_name,role}=data.user;
  return {token:data.token,user:{user_id,login,display_name,role},seconds:data.expires_at_s-now};
}

const duration = (value,fallback) => {
  const seconds=Number(value);
  return Number.isSafeInteger(seconds)&&seconds>0?seconds:fallback;
};
export function gatewaySessions({
  idleSeconds=process.env.P900_SESSION_IDLE_SECONDS,
  absoluteSeconds=process.env.P900_SESSION_MAX_SECONDS,
  rememberSeconds=process.env.P900_REMEMBER_MAX_SECONDS,
  now=Date.now,
}={}) {
  const idle=duration(idleSeconds,1800)*1000;
  const standard=duration(absoluteSeconds,43200);
  const remembered=duration(rememberSeconds,604800);
  const entries=new Map();
  const keyOf=token=>createHash('sha256').update(token).digest('hex');
  const expired=entry=>now()>=entry.deadline||now()-entry.activity>=idle;
  const remove=key=>{
    const entry=entries.get(key);
    if(!entry)return;
    entries.delete(key);
    entry.active=false;
    for(const cancel of entry.streams)cancel();
  };
  const clean=()=>{
    for(const [key,entry] of entries)if(expired(entry))remove(key);
  };
  return {
    add(token,seconds,remember){
      clean();
      if(entries.size>=10000)return null;
      const lifetime=Math.min(seconds,remember?remembered:standard);
      const time=now();
      entries.set(keyOf(token),{active:true,deadline:time+lifetime*1000,activity:time,streams:new Set()});
      return lifetime;
    },
    get(token){
      if(!token)return null;
      const key=keyOf(token);
      const entry=entries.get(key);
      if(entry&&expired(entry)){remove(key);return null;}
      return entry??null;
    },
    revoke(token){if(token)remove(keyOf(token));},
    clean,
  };
}
