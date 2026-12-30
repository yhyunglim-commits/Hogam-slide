// 오프라인 준비 시험: node 시험/오프라인.mjs  (1분 안팎 · 실제 서버에는 붙지 않아요)
// 인터넷이 될 때 가방(sw.js)에 받아 두기 → 송출 중엔 새 버전 미루기 → 서버를 다 끄고 새로고침해도 들어가서 송출 이어가기 (2026-12-08)
// 다른 크롬을 쓰려면 CHROME=크롬경로 를 앞에 붙여요
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-off-')),z=ms=>new Promise(r=>setTimeout(r,ms));
let NEW=false,SLOW=0; // NEW: '새 버전' 화면을 보내요 · SLOW: 앱 화면을 이만큼 늦게(ms) 보내요
const socks=new Set();
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  let body=fs.readFileSync(f);if(NEW&&/(index|terms|privacy)\.html$/.test(f))body=Buffer.from(String(body).replace('<title>','<meta name="hogam-test" content="new"><title>'));
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');if(SLOW&&/index\.html$/.test(f))setTimeout(()=>r.end(body),SLOW);else r.end(body);});
srv.on('connection',s=>{socks.add(s);s.on('close',()=>socks.delete(s));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async id=>{const s=(await send('Target.attachToTarget',{targetId:id,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
let S=await attach((await pages())[0].targetId);const main=(await pages())[0].targetId;
const ev=async(e,s=S)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=30000,s=S)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(200);}return false;};
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};
const loaded=()=>until(`document.readyState==='complete'&&typeof liveRestore==='function'&&typeof offBoot==='function'`);
const go=async()=>{await send('Page.navigate',{url:base},S);await loaded();await z(1500);};
const reload=async()=>{await send('Page.reload',{ignoreCache:false},S);await z(800);await loaded();await z(2500);};
const pix=s=>ev(`const c=document.getElementById('c'),d=c.getContext('2d').getImageData(0,0,1920,1080).data;let h=0;for(let i=0;i<d.length;i+=404)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h+':'+[...d.slice(0,3)]`,s);
// 예전에 이 브라우저로 들어온 적이 있는 사람처럼: 이름표와 (만료된) 로그인 열쇠
const PAST=`sessionStorage.setItem('cj_church','test-church');
  localStorage.setItem('cj_off',JSON.stringify({uid:'u1',name:'김목자',church:'test-church',role:'admin',churches:[{id:'test-church',my:'김목자',name:'시험교회'}],at:Date.now()}));
  localStorage.setItem('sb-example-auth-token',JSON.stringify({access_token:'x',refresh_token:'y',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)-7200,user:{id:'u1'}}));`;
try{
  // 1. 인터넷이 될 때: 가방이 생기고 앱 파일을 받아 둠
  await go();
  is('오프라인 가방(sw.js)이 이 화면을 맡음',await until(`navigator.serviceWorker.controller`,15000));
  is('앱 화면·config·로그인 도구를 받아 둠',await until(`(await caches.match(new URL('index.html',location.href).href))&&(await caches.match(new URL('config.js',location.href).href))&&(await caches.match(document.querySelector('script[src*="supabase-js"]').src))`,15000));
  is('기본 배경 목록·개역한글도 받아 둠',await until(`(await caches.match(new URL('brand/bg/list.json',location.href).href))&&(await caches.match(new URL('brand/krv.json',location.href).href))`,15000));

  await ev(`await fetch('terms.html')`);NEW=true;
  is('약관은 새것을 먼저 받음 (전에 본 사람도 바뀐 약관을 바로 봄)',await ev(`return (await (await fetch('terms.html')).text()).includes('hogam-test')`));
  NEW=false;

  // 2. 서버에 못 닿을 때 이름표로 들어감 (로그인 열쇠가 만료돼도)
  await ev(PAST);await reload();
  is('서버에 못 닿아도 마지막 이름표로 들어감',await until(`me&&me.name==='김목자'&&!$('gate').classList.contains('on')`,15000));
  is('아래에 "인터넷 없이 열었어요" 띠',await ev(`const o=$('offBar').getBoundingClientRect();return OFFLINE&&!$('offBar').hidden&&$('offBarT').textContent.includes('인터넷 없이')&&innerHeight-o.bottom<20`));
  await ev(`localStorage.setItem('cj_off',JSON.stringify({...JSON.parse(localStorage.getItem('cj_off')),uid:'someone-else'}))`);await reload();
  is('다른 사람 이름표로는 안 들어감',await ev(`return !me&&$('gate').classList.contains('on')`));
  await ev(`const o=JSON.parse(localStorage.getItem('cj_off'));o.uid='u1';o.at=Date.now()-16*864e5;localStorage.setItem('cj_off',JSON.stringify(o))`);await reload();
  is('15일 넘은 이름표로는 안 들어감',await ev(`return !me&&$('gate').classList.contains('on')`));
  await ev(PAST);await reload();await until(`me`,10000);

  // 2-1. 인터넷이 느려 옛 화면으로 열렸을 때: 새 화면이 늦게 오면 띠로 알림 (12-31)
  const isNew=()=>ev(`return !!document.querySelector('meta[name=hogam-test]')`),bar=()=>ev(`return !$('newBar').hidden&&$('newBar').checkVisibility({visibilityProperty:true})`);
  SLOW=6000;await reload();await z(3500);
  is('느려도 내용이 같으면 띠가 안 뜸',!await isNew()&&!await bar());
  NEW=true;await reload();
  is('4초 안에 안 오면 받아 둔 옛 화면으로 열림',!await isNew());
  is('새 화면이 늦게 오면 "새 화면이 나왔어요" 띠',await until(`!$('newBar').hidden`,8000)&&await bar());
  is('"인터넷 없이" 띠와 안 겹침',await ev(`await new Promise(r=>setTimeout(r,300));const a=$('newBar').getBoundingClientRect(),b=$('offBar').getBoundingClientRect();return $('offBar').hidden||a.bottom<=b.top`));
  is('저절로 새로고침하지 않음',!await isNew());
  await ev(`window.__fa=flushAll;flushAll=async()=>'못 올림';$('nwGo').click()`);await z(800);
  is('저장 못 한 글이 있으면 새로고침을 막고 알림',!await isNew()&&await bar()&&await ev(`return !$('nwGo').disabled`));
  is('송출 중에는 띠를 숨기고, 끝나면 다시 보임',await ev(`flushAll=window.__fa;const k=LIVE;LIVE={slides:[]};newBarUI();const a=$('newBar').hidden;LIVE=k;newBarUI();return a&&!$('newBar').hidden`));
  await ev(`flushAll=async()=>'';$('nwGo').click()`).catch(()=>{});await z(800);await loaded();await z(2500);
  is('새로고침을 누르면 (여전히 느려도) 새 화면',await isNew());
  await z(3000);is('새 화면에서는 띠가 다시 안 뜸',!await bar());
  // 제자리로: 다음 시험은 옛 화면에서 시작
  SLOW=0;NEW=false;await reload();await until(`me`,10000);is('제자리로 돌아옴',!await isNew());

  // 3. 송출 시작: 준비 표시
  await ev(`for(const [id,v] of [['outText','만복의 근원 하나님\\n온 백성 찬송 드리고\\n\\n저 천사여 찬송하세\\n찬송 성부 성자 성령\\n\\n아멘 아멘\\n아멘'],['wordText','요한복음 3:16\\n하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}setPage('slides')`);await z(1200);
  await ev(`$('dlLive').click()`);await until(`!$('lvStart').disabled`);await ev(`$('lvStart').click()`);await z(1500);
  let pt=(await pages()).find(t=>t.targetId!==main);is('송출 창이 열림',!!pt);
  is('송출 화면에 초록불 (지금은 서버에 못 닿아 "인터넷 없이 송출 중")',await until(`!$('lvOff').hidden&&$('lvOff').classList.contains('ok')&&$('lvOff').textContent.includes('인터넷 없이 송출 중')`,20000));
  is('송출 화면에서는 아래 띠를 숨기고 위 표시로 알림',await ev(`return getComputedStyle($('offBar')).visibility==='hidden'`));
  if(await ev(`return !$('lvOff').classList.contains('ok')`))console.log('  빠진 것:',await ev(`return $('lvOff').dataset.miss`));
  is('가방에 "송출 중" 표시',await until(`(await caches.open('hogam-flags')).match(new URL('__live',location.href).href)`,5000));

  // 4. 송출 중에 새 버전을 올려도 화면은 그대로
  NEW=true;await reload();
  is('송출 중 새로고침: 새 버전 대신 받아 둔 화면',await ev(`return !document.querySelector('meta[name=hogam-test]')`));
  is('새로고침 뒤에도 송출이 이어짐',await until(`LIVE&&LIVE.slides.length>0`,10000));
  NEW=false;

  // 5. 서버를 다 끔 (진짜로 인터넷이 끊긴 것처럼) → 새로고침
  for(const s of socks)s.destroy();await new Promise(r=>srv.close(r));
  await reload();
  is('인터넷이 끊겨도 앱이 열림',await ev(`return typeof afterLogin==='function'&&!!window.supabase`));
  is('인터넷이 끊겨도 들어감 (첫 화면 없음)',await until(`me&&me.name==='김목자'&&!$('gate').classList.contains('on')`,15000));
  is('송출이 같은 자리에서 이어짐',await until(`LIVE&&LIVE.slides.length>0`,10000));
  await ev(`$('dlLive').click()`);await z(500);
  if(await ev(`return !$('lvGone').classList.contains('hidden')`))await ev(`$('lvReopen').click()`);await z(1500);
  pt=(await pages()).find(t=>t.targetId!==main);is('송출 창을 다시 열 수 있음',!!pt);
  if(pt){const P=await attach(pt.targetId);await z(800);const a=await pix(P);is('송출 창에 그림이 나옴 (검정 아님)',!a.endsWith(':0,0,0'));
    for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39},S);await z(700);is('인터넷 없이 다음 장으로 넘어감',await pix(P)!==a);}

  // 6. 송출을 끝내면 '송출 중' 표시가 지워짐 (다음엔 새 버전)
  await ev(`$('lvEnd').click()`).catch(()=>{});await z(1200);
  is('송출을 끝내면 "송출 중" 표시가 지워짐',await until(`!LIVE&&!(await (await caches.open('hogam-flags')).match(new URL('__live',location.href).href))`,8000));
  is('화면 오류 없음',!errs.filter(e=>!/Failed to fetch|NetworkError|example\.invalid|ERR_/.test(e)).length);
  if(errs.length)console.log('  오류:',errs.slice(0,5));
}catch(e){bad++;console.log('멈춤:',e.message);}
console.log(`\n통과 ${ok} · 실패 ${bad}`);
ch.kill();srv.close();fs.rmSync(tmp,{recursive:true,force:true,maxRetries:10,retryDelay:300});process.exit(bad?1:0);
