import http from 'node:http';
import { readFileSync, readdirSync, statfsSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { createHash, timingSafeEqual } from 'node:crypto';
import { accountRequest, authPath, clientAddress, gatewaySessions, isAccount, limitedJsonBody, loginSession, readSessionCookie, requestScheme, sessionCookie, wrongOrigin } from './p900-session.mjs';

const listenHost = process.env.P900_PROXY_HOST ?? '127.0.0.1';
const listenPort = Number(process.env.P900_PROXY_PORT ?? 8091);
const captureRoot = process.env.OIRAN_CAPTURE_SOURCE_ROOT ?? '/var/lib/docker/volumes/oiran_lab_pcap/_data';

function secretFromFile(name) {
  const path = process.env[name];
  if (!path) return null;
  try { return readFileSync(path, 'utf8').trim() || null; } catch { return null; }
}
const tokens = { oiran: secretFromFile('OIRAN_OPERATOR_TOKEN_FILE'), polaris: secretFromFile('POLARIS_OPERATOR_TOKEN_FILE') };
const basicUser = process.env.P900_BASIC_USER ?? 'sadok';
const basicPassword = secretFromFile('P900_BASIC_PASSWORD_FILE');
export function openAccessEnabled(value=process.env.P900_OPEN_ACCESS ?? '1') {
  return !['0', 'false', 'no', 'off'].includes(String(value).toLowerCase());
}
const openAccessRequired = openAccessEnabled();
export function basicAuthEnabled(value=process.env.P900_BASIC_AUTH_ENABLED ?? '1') {
  return !['0', 'false', 'no', 'off'].includes(String(value).toLowerCase());
}
const basicAuthRequired = basicAuthEnabled();
const cpuSample = { at: 0, usage: 0, percent: null };
const byteSamples = new Map();

export function securityHeaders(headers = {}) {
  return {
    ...headers,
    'content-security-policy': "base-uri 'self'; frame-ancestors 'none'; object-src 'none'",
    'permissions-policy': 'camera=(), microphone=(), geolocation=()',
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
  };
}

function parsedUrl(rawUrl) {
  try { return new URL(rawUrl || '/', 'http://localhost'); } catch { return null; }
}

export function targetFor(rawUrl = '/') {
  const parsed = parsedUrl(rawUrl);
  if (!parsed) return null;
  const pathname = parsed.pathname;
  if (pathname === '/api/v1' || pathname.startsWith('/api/v1/')) return { host: '127.0.0.1', port: 49152, scope: 'oiran', path: rawUrl };
  if (pathname === '/polaris-api/v1' || pathname.startsWith('/polaris-api/v1/')) return { host: '127.0.0.1', port: 49153, scope: 'polaris', path: rawUrl.replace('/polaris-api/v1', '/api/v1') };
  return { host: '127.0.0.1', port: 8090, scope: 'ui', path: rawUrl };
}

export function csrfForToken(token) { return createHash('sha256').update(`oiran-csrf-v1:${token}`).digest('hex'); }

function sameSecret(left, right) {
  const a=Buffer.from(String(left)), b=Buffer.from(String(right));
  return a.length===b.length && timingSafeEqual(a,b);
}

export function basicAuthorized(headers, user=basicUser, password=basicPassword) {
  if (!password) return false;
  const value=headers?.authorization;
  if (typeof value!=='string' || !value.startsWith('Basic ')) return false;
  let decoded; try { decoded=Buffer.from(value.slice(6),'base64').toString('utf8'); } catch { return false; }
  const separator=decoded.indexOf(':');
  if(separator<0) return false;
  return sameSecret(decoded.slice(0,separator),user) && sameSecret(decoded.slice(separator+1),password);
}

const SAFE_METHODS = new Set(['GET','HEAD','OPTIONS']);

// 2.8.21 (relecture CLAUDE1 #13 7382311456) — la route `decoded` est réservée
// à l'opérateur ; toutes ses graphies (casse, échappement) sont reconnues.
function decodedOperatorPath(pathname) {
  let decoded=pathname;
  try { decoded=decodeURIComponent(pathname); } catch { /* malformed escape: the raw path is still checked */ }
  return [pathname,decoded].some(path => /^\/api\/v1\/packets\/[^/]+\/[^/]+\/decoded(?:\/|$)/i.test(path));
}

export function operatorOnlyPath(rawUrl = '/') {
  const pathname=parsedUrl(rawUrl)?.pathname ?? '';
  return decodedOperatorPath(pathname)
    || /^\/api\/v1\/identities(?:\/|$)/.test(pathname)
    || /^\/api\/v1\/sessions\/[^/]+\/identities(?:\/|$)/.test(pathname)
    || /^\/api\/v1\/packets\/[^/]+\/[^/]+\/dissect(?:\/|$)/.test(pathname)
    || /^\/api\/v1\/live\/traces(?:\/|$)/.test(pathname)
    || /^\/api\/v1\/audit(?:\/|$)/.test(pathname);
}

// 2.8.19 (cœur OIRAN-POLARIS #13 7360442727) — la dissection tshark brute
// exposait les vecteurs d'authentification : le proxy répond lui-même 410,
// sans relayer, même derrière un Analyzer antérieur à 2.27.2. Chemin
// normalisé par URL (`.`/`..`), décodé (`%73`), sans tenir compte de la casse.
export function dissectDisabledPath(rawUrl = '/') {
  const pathname=parsedUrl(rawUrl)?.pathname ?? '';
  let decoded=pathname;
  try { decoded=decodeURIComponent(pathname); } catch { /* malformed escape: the raw path is still checked */ }
  return [pathname,decoded].some(path => /^\/api\/v1\/packets\/[^/]+\/[^/]+\/dissect(?:\/|$)/i.test(path));
}

export function proxyAccess(rawUrl, method = 'GET', headers = {}, user=basicUser, password=basicPassword, enabled=basicAuthRequired, openAccess=openAccessRequired) {
  if (dissectDisabledPath(rawUrl)) return {authenticated:false,status:410};
  if (openAccess) return {authenticated:true,status:200};
  const authenticated=enabled && basicAuthorized(headers,user,password);
  if (authenticated) return {authenticated:true,status:200};
  if (operatorOnlyPath(rawUrl)) return {authenticated:false,status:403};
  if (!SAFE_METHODS.has(String(method).toUpperCase())) return {authenticated:false,status:403};
  return {authenticated:false,status:200};
}

export function forwardedHeaders(headers, target, method = 'GET', options = {}) {
  const forwarded = { ...headers };
  delete forwarded.authorization;
  delete forwarded['x-csrf-token'];
  delete forwarded['x-oiran-client-address'];
  delete forwarded.cookie;
  // Transformed responses are buffered and parsed as JSON below. Asking the
  // upstream for gzip/br would make JSON.parse receive compressed bytes.
  delete forwarded['accept-encoding'];
  delete forwarded.host;
  forwarded.host = `${target.host}:${target.port}`;
  const token = options.operatorAuthenticated ? (options.tokenOverride ?? tokens[target.scope]) : null;
  if (token) forwarded.authorization = `Bearer ${token}`;
  if (token && target.scope === 'oiran' && !['GET','HEAD','OPTIONS'].includes(String(method).toUpperCase())) forwarded['x-csrf-token'] = csrfForToken(token);
  return forwarded;
}

function logicalName(directory) {
  return ({ s1mme:'S1-MME', s1u:'S1-U', s5u:'S5-U', s5c:'S5-C', s11:'S11', s6a:'S6a', sxab:'Sxab', n2:'N2', n3:'N3', n4:'N4', n6:'N6', sbi:'SBI', ims:'IMS' })[directory.toLowerCase()] ?? directory.toUpperCase();
}
function argAfter(args, flag) { const index=args.indexOf(flag); return index>=0 ? args[index+1] : null; }
function startedAt(pid) {
  try {
    const stat=readFileSync(`/proc/${pid}/stat`,'utf8').trim().split(/\s+/), ticks=Number(stat[21]);
    const btime=Number(readFileSync('/proc/stat','utf8').match(/^btime\s+(\d+)$/m)?.[1]);
    return new Date((btime+ticks/100)*1000).toISOString();
  } catch { return null; }
}
function latestSegment(directory) {
  try {
    const root=join(captureRoot,directory), files=readdirSync(root).filter(name=>name.endsWith('.pcapng')).map(name=>{ const path=join(root,name), stat=statSync(path); return {name,path,size_bytes:stat.size,modified_at:stat.mtime.toISOString(),mtime:stat.mtimeMs}; }).sort((a,b)=>b.mtime-a.mtime);
    if (!files.length) return null;
    const {mtime,...segment}=files[0]; return segment;
  } catch { return null; }
}

function segmentRate(interfaceName,segment) {
  if (!segment) return null;
  const now=Date.now(), previous=byteSamples.get(interfaceName);
  byteSamples.set(interfaceName,{path:segment.path,size:segment.size_bytes,at:now});
  if (!previous || previous.path!==segment.path || now<=previous.at || segment.size_bytes<previous.size) return null;
  return Math.max(0,Math.round((segment.size_bytes-previous.size)*1000/(now-previous.at)));
}

export function dumpcapRuntime() {
  const rows=[];
  for (const entry of readdirSync('/proc')) {
    if (!/^\d+$/.test(entry)) continue;
    let args; try { args=readFileSync(`/proc/${entry}/cmdline`).toString().split('\0').filter(Boolean); } catch { continue; }
    if (basename(args[0]??'') !== 'dumpcap') continue;
    const output=argAfter(args,'-w')??'', directory=output.split('/').filter(Boolean).at(-2)??'unknown';
    const interfaceName=logicalName(directory), segment=latestSegment(directory);
    rows.push({ interface:interfaceName, pid:Number(entry), active:true, started_at:startedAt(entry), device:argAfter(args,'-i'), bpf_filter:argAfter(args,'-f'), output_template:output, current_segment:segment, last_rotation:segment?.modified_at ?? null, bytes_per_second:segmentRate(interfaceName,segment) });
  }
  return rows.sort((a,b)=>a.interface.localeCompare(b.interface));
}

function cgroupMemory() {
  try { const values=Object.fromEntries(readFileSync('/sys/fs/cgroup/system.slice/oiran-api.service/memory.stat','utf8').trim().split('\n').map(line=>line.split(/\s+/))); return { memory_usage_bytes:Number(values.anon??0)+Number(values.file??0), memory_anon_bytes:Number(values.anon??0), memory_file_bytes:Number(values.file??0) }; } catch { return {}; }
}
function cgroupCpu() {
  try {
    const values=Object.fromEntries(readFileSync('/sys/fs/cgroup/system.slice/oiran-api.service/cpu.stat','utf8').trim().split('\n').map(line=>line.split(/\s+/)));
    const now=Date.now(), usage=Number(values.usage_usec??0); let percent=cpuSample.percent;
    if(cpuSample.at && now>cpuSample.at && usage>=cpuSample.usage) percent=(usage-cpuSample.usage)/1000/(now-cpuSample.at)*100;
    Object.assign(cpuSample,{at:now,usage,percent}); return {cpu_usage_percent:percent};
  } catch { return {}; }
}
function captureDisk() {
  try { const stat=statfsSync(process.env.OIRAN_DISK_PATH??'/'), total=Number(stat.blocks)*Number(stat.bsize), free=Number(stat.bavail)*Number(stat.bsize); return {disk_usage_percent:total>0?(total-free)/total*100:null,disk_free_bytes:free}; } catch { return {}; }
}

function sendJson(response,status,payload,headers={}) { response.writeHead(status,securityHeaders({'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers})); response.end(JSON.stringify(payload)); }

// A restarted upstream may emit `aborted`/`close` without `end`. Node's
// default pipe then leaves the browser response open forever: EventSource
// cannot report COUPÉE or reconnect. Finish the downstream HTTP response
// cleanly so the UI receives EOF (never an incomplete chunk).
export function pipeEventStream(upstreamResponse,response) {
  let completed=false;
  upstreamResponse.once('end',()=>{ completed=true; });
  const finish=()=>{ if(!completed&&!response.writableEnded&&!response.destroyed) response.end(); };
  upstreamResponse.once('aborted',finish);
  upstreamResponse.once('close',finish);
  upstreamResponse.once('error',finish);
  upstreamResponse.pipe(response);
}

function proxy(request,response,target,operatorAuthenticated,{token,privateResponse=false,session}={}) {
  const upstream=http.request({host:target.host,port:target.port,method:request.method,path:target.path,headers:forwardedHeaders(request.headers,target,request.method,{operatorAuthenticated,tokenOverride:token})}, upstreamResponse=>{
    const pathname=parsedUrl(request.url)?.pathname ?? '/';
    const transform=target.scope==='polaris'||pathname==='/api/v1/probes';
    if (!transform) {
      const headers={...upstreamResponse.headers};
      if(privateResponse){delete headers['set-cookie'];headers['cache-control']='no-store';}
      if(String(headers['content-type']??'').startsWith('text/event-stream')) {
        delete headers['content-encoding']; delete headers['content-length'];
        headers['x-accel-buffering']='no'; headers['cache-control']='no-cache, no-transform';
        response.socket?.setNoDelay(true);
      }
      if(session&&!session.active){
        upstreamResponse.destroy();
        return sendJson(response,401,authenticationRequired,{'x-polaris-session-expired':'1'});
      }
      response.writeHead(upstreamResponse.statusCode??502,securityHeaders(headers));
      if(String(headers['content-type']??'').startsWith('text/event-stream')) {
        const close=()=>{upstreamResponse.destroy();response.end();};
        session?.streams.add(close);
        response.once('close',()=>{session?.streams.delete(close);upstreamResponse.destroy();});
        pipeEventStream(upstreamResponse,response);
      }
      else upstreamResponse.pipe(response);
      return;
    }
    const chunks=[]; upstreamResponse.on('data',chunk=>chunks.push(chunk)); upstreamResponse.on('end',()=>{
      let payload; try { payload=JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { sendJson(response,502,{error:{code:'INVALID_UPSTREAM_RESPONSE',message:'Invalid upstream response'}}); return; }
      if (target.scope==='polaris' && !('data' in payload)) payload={data:payload,meta:{}};
      if (pathname==='/api/v1/probes' && Array.isArray(payload.data) && payload.data[0]) payload.data[0]={...payload.data[0],role:payload.data[0].role??'Capture',last_seen:new Date().toISOString(),...cgroupMemory(),...cgroupCpu(),...captureDisk()};
      sendJson(response,upstreamResponse.statusCode??502,payload);
    });
  });
  upstream.on('error',()=>sendJson(response,502,{error:{code:'BACKEND_UNREACHABLE',message:'Backend unreachable'}}));
  request.pipe(upstream);
}

const authenticationRequired={error:{code:'AUTHENTICATION_REQUIRED',message:'Sign in to continue'}};
const authUnavailable={error:{code:'AUTH_SERVICE_UNAVAILABLE',message:'Authentication service unavailable'}};

export function createServer({
  multiUser=process.env.P900_MULTI_USER_AUTH==='1',
  trustedProxyAddress=process.env.P900_TRUSTED_PROXY_IP,
  resolveTarget=targetFor,
  allowInsecureAuth=process.env.P900_ALLOW_INSECURE_AUTH==='1',
  httpsOrigin=process.env.P900_HTTPS_ORIGIN,
  sessionPolicy,
}={}) {
  const sessions=gatewaySessions(sessionPolicy);
  const redirectBase=httpsOrigin?new URL(httpsOrigin):null;
  if(redirectBase&&redirectBase.protocol!=='https:')throw new Error('P900_HTTPS_ORIGIN must use HTTPS');
  const anonymous={data:{multi_user:true,authenticated:false,role:'viewer',user:null},meta:{}};
  const getAccount=async token=>{
    if(!token)return null;
    const result=await accountRequest(resolveTarget(authPath+'/me'),{token});
    if(result.status===401)return null;
    if(result.status!==200||!result.payload?.data)throw new Error('Account lookup failed');
    const data=result.payload.data;
    if(!isAccount(data.user))return null;
    const {user_id,login,display_name,role}=data.user;
    return {user:{user_id,login,display_name,role},role,multi_user:true,authenticated:true,
      permissions:data.permissions,capture_control:data.capture_control,capture_execution_enabled:data.capture_execution_enabled};
  };
  const server=http.createServer(async(request,response)=>{
    const parsed=parsedUrl(request.url);
    if(!parsed) return sendJson(response,400,{error:{code:'INVALID_URL',message:'Invalid request target'}});
    const pathname=parsed.pathname;
    const access=proxyAccess(request.url,request.method,request.headers);
    if(access.status===410) return sendJson(response,410,{error:{code:'DISSECT_DISABLED_SECURITY',message:'Packet dissection is disabled for security (authentication vectors)'}});
    const target=resolveTarget(request.url);
    if(!target)return sendJson(response,400,{error:{code:'INVALID_URL'}});
    let canonical=null;
    try{canonical=decodeURIComponent(pathname).replace(/\/+$/,'');}catch{}
    const accountRoute=canonical===authPath+'/login'||canonical===authPath+'/logout'||canonical===authPath+'/me/password'||canonical===authPath+'/activity'||canonical===authPath+'/sso'
      || /^\/api\/v1\/users(?:\/|$)/.test(canonical??'');
    if(accountRoute&&(!multiUser||canonical!==pathname))return sendJson(response,404,{error:{code:'ROUTE_UNAVAILABLE',message:'Route unavailable'}});
    let token, session;
    const scheme=requestScheme(request,trustedProxyAddress);
    if(multiUser&&!allowInsecureAuth&&scheme==='http') {
      if(redirectBase&&(request.method==='GET'||request.method==='HEAD')){
        const to=new URL(redirectBase.origin);
        to.pathname=pathname;
        to.search=parsed.search;
        response.writeHead(308,securityHeaders({location:to.href,'cache-control':'no-store'}));
        return response.end();
      }
      return sendJson(response,403,{error:{code:'HTTPS_REQUIRED',message:'HTTPS required'}});
    }
    if(multiUser&&target.scope!=='ui') {
      const clear={'set-cookie':sessionCookie('',0,scheme)};
      token=readSessionCookie(request.headers.cookie);
      if(!SAFE_METHODS.has(request.method)&&wrongOrigin(request,scheme))return sendJson(response,403,{error:{code:'ORIGIN_REJECTED',message:'Request origin rejected'}});
      try {
        if(pathname===authPath+'/login'){
          if(request.method!=='POST')return sendJson(response,405,{error:{code:'METHOD_NOT_ALLOWED'}});
          let body;
          try{body=await limitedJsonBody(request);}catch{return sendJson(response,400,{error:{code:'INVALID_REQUEST',message:'Invalid login request'}});}
          if(!body||typeof body.login!=='string'||typeof body.password!=='string')return sendJson(response,400,{error:{code:'INVALID_REQUEST'}});
          const remember=body.remember_me===true;
          const result=await accountRequest(resolveTarget(authPath+'/login'),{
            method:'POST',address:clientAddress(request,trustedProxyAddress),body:JSON.stringify({login:body.login,password:body.password}),
          });
          if(result.status!==200) {
            const code=result.payload?.error?.code;
            const publicCode=['INVALID_CREDENTIALS','TOO_MANY_ATTEMPTS','LOGIN_BUSY'].includes(code)?code:result.status===429?'TOO_MANY_ATTEMPTS':result.status===401?'INVALID_CREDENTIALS':'AUTH_SERVICE_UNAVAILABLE';
            return sendJson(response,result.status,{error:{code:publicCode}},
              /^\d+$/.test(result.retryAfter??'')?{'retry-after':result.retryAfter}:{});
          }
          const session=loginSession(result.payload);
          if(!session)return sendJson(response,502,authUnavailable);
          const lifetime=sessions.add(session.token,session.seconds,remember);
          if(lifetime===null){
            await accountRequest(resolveTarget(authPath+'/logout'),{method:'POST',token:session.token}).catch(()=>{});
            return sendJson(response,503,authUnavailable);
          }
          if(token&&token!==session.token){
            sessions.revoke(token);
            await accountRequest(resolveTarget(authPath+'/logout'),{method:'POST',token}).catch(()=>{});
          }
          return sendJson(response,200,{data:{user:session.user},meta:{}},{'set-cookie':sessionCookie(session.token,remember?lifetime:null,scheme)});
        }
        if(pathname===authPath+'/logout'){
          if(request.method!=='POST')return sendJson(response,405,{error:{code:'METHOD_NOT_ALLOWED'}});
          if(token){
            const result=await accountRequest(target,{method:'POST',token});
            if(result.status!==200&&result.status!==401)return sendJson(response,502,authUnavailable);
          }
          sessions.revoke(token);
          return sendJson(response,200,{data:{logged_out:true},meta:{}},clear);
        }
        if(pathname==='/api/v1/version'&&request.method==='GET')return proxy(request,response,target,false,{privateResponse:true});
        session=sessions.get(token);
        if(pathname===authPath+'/sso')return sendJson(response,501,{error:{code:'SSO_NOT_CONFIGURED'}});
        const data=session?await getAccount(token):null;
        if(!data&&token)sessions.revoke(token);
        if(!sessions.get(token))session=null;
        if(pathname===authPath+'/me'&&request.method==='GET'){
          return data&&session?sendJson(response,200,{data,meta:{}})
            :sendJson(response,200,token?{...anonymous,data:{...anonymous.data,session_expired:true}}:anonymous,token?clear:{});
        }
        if(!data||!session)return sendJson(response,401,authenticationRequired,{'x-polaris-session-expired':'1'});
        if(pathname===authPath+'/activity'){
          if(request.method!=='POST')return sendJson(response,405,{error:{code:'METHOD_NOT_ALLOWED'}});
          session.activity=(sessionPolicy?.now??Date.now)();
          return sendJson(response,200,{data:{active:true},meta:{}});
        }
        if(/^\/api\/v1\/users(?:\/|$)/.test(pathname)&&data.user.role!=='administrator')
          return sendJson(response,403,{error:{code:'ADMINISTRATOR_REQUIRED',message:'Administrator access required'}});
        if(target.scope==='polaris'&&!SAFE_METHODS.has(request.method))
          return sendJson(response,403,{error:{code:'ACCESS_RESTRICTED',message:'Account writes are available through Analyzer'}});
      } catch {
        if(pathname===authPath+'/me')return sendJson(response,200,{...anonymous,data:{...anonymous.data,service_unavailable:true}});
        return sendJson(response,502,authUnavailable);
      }
    } else if(access.status===403) {
      return sendJson(response,403,{error:{code:'ACCESS_RESTRICTED',message:'Open access is disabled for this request'}});
    }
    if (pathname==='/api/v1/interfaces/runtime') {
      if (request.method!=='GET') return sendJson(response,405,{error:{code:'METHOD_NOT_ALLOWED',message:'GET required'}});
      return sendJson(response,200,{data:dumpcapRuntime(),meta:{observed_at:new Date().toISOString()}});
    }
    return proxy(request,response,target,multiUser?Boolean(token&&target.scope==='oiran'):access.authenticated,{token,privateResponse:multiUser,session});
  });
  if(multiUser){
    const sweep=setInterval(sessions.clean,10000).unref();
    server.once('close',()=>clearInterval(sweep));
  }
  server.on('upgrade',(request,socket,head)=>{
    if(multiUser){socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;}
    const access=proxyAccess(request.url,request.method,request.headers);
    if(access.status!==200) { socket.end(`HTTP/1.1 ${access.status} ${access.status===410?'Gone':'Forbidden'}\r\nConnection: close\r\n\r\n`); return; }
    const target=targetFor(request.url);
    if(!target) { socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); return; }
    const upstream=http.request({host:target.host,port:target.port,method:request.method,path:target.path,headers:forwardedHeaders(request.headers,target,request.method,{operatorAuthenticated:access.authenticated})});
    upstream.on('upgrade',(upstreamResponse,upstreamSocket,upstreamHead)=>{
      const status=upstreamResponse.statusCode??101;
      const lines=[`HTTP/${upstreamResponse.httpVersion} ${status} ${upstreamResponse.statusMessage}`];
      for(let index=0;index<upstreamResponse.rawHeaders.length;index+=2) lines.push(`${upstreamResponse.rawHeaders[index]}: ${upstreamResponse.rawHeaders[index+1]}`);
      socket.write(`${lines.join('\r\n')}\r\n\r\n`);
      if(upstreamHead.length) socket.write(upstreamHead);
      if(head.length) upstreamSocket.write(head);
      upstreamSocket.pipe(socket).pipe(upstreamSocket);
    });
    upstream.on('response',()=>socket.destroy());
    upstream.on('error',()=>socket.destroy());
    upstream.end();
  });
  return server;
}

if (process.env.NODE_ENV !== 'test') createServer().listen(listenPort,listenHost,()=>console.log(`p900 proxy listening on ${listenHost}:${listenPort}`));
