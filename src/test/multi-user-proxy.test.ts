import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, it } from 'vitest';
import { createServer, csrfForToken } from '../../ops/p900-proxy.mjs';

it('keeps bearer credentials in the gateway and authorizes account requests against Analyzer', async()=>{
  const token='a'.repeat(64);
  let role='viewer';
  let revoked=false;
  let receivedAddress:unknown;
  let writes=0;
  let throttle=false;
  let time=Date.now();
  const backend=http.createServer((request,response)=>{
    const user={user_id:'fixture-user',login:'fixture',role,display_name:'Fixture'};
    const reply=(status:number,data:unknown)=>{response.writeHead(status,{'content-type':'application/json'});response.end(JSON.stringify(data));};
    request.resume();
    if(request.url==='/api/v1/auth/login'){
      receivedAddress=request.headers['x-oiran-client-address'];
      if(throttle)return reply(429,{error:{code:'TOO_MANY_ATTEMPTS',message:'private upstream details'}});
      revoked=false;
      return reply(200,{data:{token,user:{...user,extra:token},expires_at_s:Math.floor(Date.now()/1000)+3600}});
    }
    const authorized=request.headers.authorization==='Bearer '+token&&!revoked;
    if(request.url==='/api/v1/auth/me')return reply(200,{data:{authenticated:false,user:authorized?user:null}});
    if(!authorized)return reply(401,{});
    if(request.url==='/api/v1/auth/logout'){revoked=true;return reply(200,{data:{logged_out:true}});}
    if(request.url?.startsWith('/api/v1/users')&&request.method!=='GET'){
      expect(request.headers['x-csrf-token']).toBe(csrfForToken(token));
      expect(request.headers.cookie).toBeUndefined();
      writes++;
    }
    return reply(200,{data:[]});
  });
  const start=(server:http.Server)=>new Promise<number>(resolve=>server.listen(0,'127.0.0.1',()=>resolve((server.address() as AddressInfo).port)));
  const backendPort=await start(backend);
  const target=(path='/')=>({host:'127.0.0.1',port:backendPort,scope:'oiran' as const,path});
  const proxy=createServer({multiUser:true,allowInsecureAuth:true,sessionPolicy:{idleSeconds:30,now:()=>time},resolveTarget:target});
  const secureProxy=createServer({multiUser:true,trustedProxyAddress:'127.0.0.1',httpsOrigin:'https://polaris.example',resolveTarget:target});
  const legacyProxy=createServer({multiUser:false,resolveTarget:target});
  const [port,securePort,legacyPort]=await Promise.all([start(proxy),start(secureProxy),start(legacyProxy)]);
  const send=(path:string,init?:RequestInit,dest=port)=>fetch(`http://127.0.0.1:${dest}/api/v1${path}`,init);
  const credentials=JSON.stringify({login:'fixture',password:'fixture-only'});
  try{
    expect((await send('/sessions')).status).toBe(401);
    expect((await send('/auth/login',{method:'POST',body:credentials},legacyPort)).status).toBe(404);
    expect((await send('/auth/login',{method:'POST',headers:{origin:'https://other.invalid'},body:credentials})).status).toBe(403);
    const login=await send('/auth/login',{method:'POST',body:credentials,headers:{'x-forwarded-proto':'https','x-oiran-client-address':'spoofed'}});
    expect(login.status).toBe(200);
    const setCookie=login.headers.get('set-cookie')!;
    const cookie=setCookie.split(';')[0]!;
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');
    expect(setCookie).not.toContain('Secure');
    expect(setCookie).not.toContain('Max-Age');
    expect(receivedAddress).toBe('127.0.0.1');
    expect(await login.text()).not.toContain(token);
    const redirect=await send('/auth/me',{redirect:'manual'},securePort);
    expect(redirect.status).toBe(308);
    expect(redirect.headers.get('location')).toBe('https://polaris.example/api/v1/auth/me');
    expect((await send('/auth/login',{method:'POST',body:credentials},securePort)).status).toBe(403);
    const secure=await send('/auth/login',{method:'POST',body:JSON.stringify({login:'fixture',password:'fixture-only',remember_me:true}),headers:{'x-forwarded-proto':'https'}},securePort);
    expect(secure.headers.get('set-cookie')).toContain('Secure');
    expect(secure.headers.get('set-cookie')).toMatch(/Max-Age=3[56]\d{2}/);
    const me=await send('/auth/me',{headers:{cookie}});
    expect(await me.json()).toMatchObject({data:{authenticated:true,multi_user:true,role:'viewer'}});
    expect((await send('/sessions',{headers:{cookie}})).status).toBe(200);
    expect((await send('/users',{headers:{cookie}})).status).toBe(403);
    role='administrator';
    expect((await send('/users/fixture-user',{method:'PATCH',headers:{cookie,authorization:'forged','x-csrf-token':'forged'},body:'{}'})).status).toBe(200);
    expect(writes).toBe(1);
    time+=20000;
    expect((await send('/auth/activity',{method:'POST',headers:{cookie}})).status).toBe(200);
    time+=20000;
    expect((await send('/sessions',{headers:{cookie}})).status).toBe(200);
    time+=11000;
    expect((await send('/sessions',{headers:{cookie}})).headers.get('x-polaris-session-expired')).toBe('1');
    expect(await (await send('/auth/me',{headers:{cookie}})).json()).toMatchObject({data:{session_expired:true}});
    const logout=await send('/auth/logout',{method:'POST',headers:{cookie}});
    expect(logout.headers.get('set-cookie')).toContain('Max-Age=0');
    expect((await send('/sessions',{headers:{cookie}})).status).toBe(401);
    throttle=true;
    const rejected=await send('/auth/login',{method:'POST',body:credentials});
    expect(rejected.status).toBe(429);
    expect(await rejected.json()).toEqual({error:{code:'TOO_MANY_ATTEMPTS'}});
  }finally{
    await Promise.all([proxy,secureProxy,legacyProxy,backend].map(server=>new Promise<void>(resolve=>server.close(()=>resolve()))));
  }
});
