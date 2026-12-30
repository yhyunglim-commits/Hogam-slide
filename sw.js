/* 호감슬라이드 오프라인 가방 (2026-12-08)
   인터넷이 될 때 앱 파일·글꼴·기본 배경을 이 컴퓨터에 받아 두고, 끊기면 받아 둔 것으로 열어요.
   - 화면(index.html)·config.js·obs.html·약관·개인정보: 먼저 인터넷에서 새것을 받고(4초), 안 되면 받아 둔 것
     늦게라도 새것이 오면 담아 두고, 받아 둔 옛 화면과 다르면 그 화면에 알려요 (12-31)
   - 송출 중이면 화면은 받아 둔 것만 써요. 예배 도중 새 버전이 섞이지 않게 (송출이 끝나면 다시 새것)
   - 그 밖의 우리 파일(brand/…)·글꼴·supabase 도구: 받아 둔 것을 먼저 쓰고, 뒤에서 새것으로 바꿔 둬요
   - 서버(로그인·저장·AI·실시간)는 건드리지 않아요 */
'use strict';
const SHELL='hogam-shell-v1',FILES='hogam-files-v1',FLAGS='hogam-flags';
const KEEP=[SHELL,FILES,FLAGS,'hogam-bg'];
const BASE=new URL('./',self.location).href;
const FIRST=['./','index.html','config.js','obs.html','brand/icon.svg','brand/logo.svg','brand/mark.svg','brand/favicon-32.png','brand/favicon-64.png','brand/apple-touch-icon.png','brand/krv.json','brand/bg/list.json'];
const CDN=['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js'];
const FRESH=/\/(index\.html|config\.js|obs\.html|terms\.html|privacy\.html)?$/; // 먼저 새것을 받는 파일 (약관은 바뀌면 바로 보여야 해요)
const OTHER_HOSTS=['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];
const LIVE_MAX=6*3600e3; // 송출 표시는 6시간이 지나면 잊어요 (끝내기를 못 누르고 닫았을 때)

self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(SHELL);
    // 하나가 실패해도 나머지는 받아 둬요
    await Promise.all(FIRST.map(u=>c.add(new Request(new URL(u,BASE),{cache:'reload'})).catch(()=>{})));
    const f=await caches.open(FILES);
    await Promise.all(CDN.map(u=>f.add(new Request(u,{mode:'cors'})).catch(()=>{})));
    self.skipWaiting();
  })());
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys())if(k.startsWith('hogam-')&&!KEEP.includes(k))await caches.delete(k);
    await self.clients.claim();
  })());
});

// 화면이 송출을 켜고 끌 때 알려 줘요
self.addEventListener('message',e=>{
  const d=e.data||{};
  if(d.t==='live')e.waitUntil(caches.open(FLAGS).then(c=>d.on?c.put(new URL('__live',BASE),new Response(String(Date.now()))):c.delete(new URL('__live',BASE))));
});
async function liveOn(){
  const r=await (await caches.open(FLAGS)).match(new URL('__live',BASE));
  return !!r&&Date.now()-Number(await r.text())<LIVE_MAX;
}

function timeout(p,ms){return new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),ms);p.then(v=>{clearTimeout(t);res(v);},e=>{clearTimeout(t);rej(e);});});}
const keyOf=u=>{const x=new URL(u);x.hash='';if(x.href.startsWith(BASE)&&FRESH.test(x.pathname))x.search='';return x.href;};

// 4초를 넘겨 옛것을 보여 준 뒤 새것이 오면: 담아 두고(다음엔 새것), 화면이 옛것이면 '새 화면' 띠를 띄우게 알려요
async function late(got,key,old,id){
  const r=await got;if(!r.ok||r.type!=='basic')return;
  const [was,now]=await Promise.all([old.text(),r.clone().text()]);
  await (await caches.open(SHELL)).put(key,r);
  if(!id||was===now)return;
  for(let i=0;i<20;i++){const w=await self.clients.get(id);if(w){w.postMessage({t:'newApp'});return;}await new Promise(z=>setTimeout(z,250));}
}
async function fresh(e,req,key){
  const c=await caches.open(SHELL);
  if(req.mode==='navigate'&&await liveOn()){const hit=await c.match(key);if(hit)return hit;}
  const got=fetch(req);
  try{
    const r=await timeout(got,4000);
    if(r.ok&&r.type==='basic')await c.put(key,r.clone());
    return r;
  }catch(err){
    const hit=await c.match(key)||(req.mode==='navigate'&&await c.match(new URL('index.html',BASE).href));
    if(hit){e.waitUntil(late(got,key,hit.clone(),req.mode==='navigate'&&e.resultingClientId).catch(()=>{}));return hit;}
    throw err;
  }
}
async function kept(e,req){
  const c=await caches.open(FILES),hit=await c.match(req);
  const get=fetch(req).then(r=>{if(r.ok||r.type==='opaque')c.put(req,r.clone()).catch(()=>{});return r;});
  if(hit){e.waitUntil(get.catch(()=>{}));return hit;}
  return get;
}

self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const u=new URL(req.url);
  if(u.href.startsWith(BASE)){
    if(u.pathname.endsWith('/sw.js'))return;
    if(req.mode==='navigate'||FRESH.test(u.pathname)){e.respondWith(fresh(e,req,req.mode==='navigate'?new URL('index.html',BASE).href:keyOf(req.url)));return;}
    e.respondWith(kept(e,req));return;
  }
  if(OTHER_HOSTS.includes(u.hostname)){e.respondWith(kept(e,req));return;}
  // 서버·카카오·갓피아 등은 그대로 보내요
});
