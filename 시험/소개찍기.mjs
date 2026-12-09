// 첫 화면 아래 소개에 쓸 앱 화면 찍기: node 시험/소개찍기.mjs  (1분 안팎 · brand/intro/ 에 2배 선명하게)
// 화면이 바뀌면 다시 돌려요. 샘플 예배로 송출 · 예배당 화면(긴급 문자 띠) · 폰 리모컨 · 무대 진행표 (2026-12-09 호감)
// 다른 크롬을 쓰려면 CHROME=크롬경로 를 앞에 붙여요
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-intro-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const socks=new Set();
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  let body=fs.readFileSync(f);
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(body);});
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
const OUT=path.join(ROOT,'brand','intro');fs.mkdirSync(OUT,{recursive:true});
const webp=async(f,s,clip)=>{const r=await send('Page.captureScreenshot',{format:'webp',quality:86,...(clip?{clip}:{}),captureBeyondViewport:false},s);fs.writeFileSync(path.join(OUT,f),Buffer.from(r.result.data,'base64'));console.log('찍음',f);};
const dpr=async(s,w,h,k,mobile=false)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:k,mobile},s);
try{
  await send('Page.navigate',{url:base},S);await z(1200);await ev(`sessionStorage.setItem('cj_church','test-church');store.set('theme','dark');return 1`);
  await dpr(S,1280,760,2);await send('Page.reload',{},S);
  await until(`document.readyState==='complete'&&typeof sampleOpen==='function'&&LOOK`);await z(1500);
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'test-church',role:'admin'};CHURCHES=[{id:'test-church',my:'김목자',name:'호감교회'}];try{renderChurch();}catch(e){}await sampleOpen();setPage('slides');const st=document.createElement('style');st.textContent='.toast,#toast{visibility:hidden!important}';document.head.append(st);return 1`);await z(2500);
  await ev(`$('dlLive').click();return 1`);await until(`!$('lvStart').disabled`);await ev(`$('lvStart').click();return 1`);await z(2000);
  // 찬양 장으로
  await ev(`LIVE.name='12월 13일 주일예배';const i=LIVE.slides.findIndex(s=>/^찬양/.test(LIVE.groups[s.g].tag||''));liveMove(i+1);liveUI();document.activeElement.blur();$('lvClk').textContent='12:04';return 1`);await z(1500);
  await webp('live.webp',S);
  // 예배당 화면 + 긴급 문자
  const pt=(await pages()).find(t=>t.targetId!==main);const P=await attach(pt.targetId);await dpr(P,1600,900,1.5);await z(400);
  await ev(`alertShow('○○ 어린이 부모님, 영아부실로 와 주세요','bottom',0);return 1`);await z(1200);
  await webp('screen-alert.webp',P);
  await ev(`alertHide();return 1`);await z(600);await webp('screen.webp',P);
  // 폰에 보낼 상태 받기
  const p=await ev(`let got=null;const o=rmLive;rmLive={send:m=>{if(m.event==='state')got=m.payload;return Promise.resolve('ok');},track(){},untrack(){},unsubscribe(){}};await rmSend();rmLive=o;return got`);
  if(!p)throw new Error('송출 상태를 못 받음');
  // 폰
  const t2=(await send('Target.createTarget',{url:'about:blank'})).result.targetId;const B=await attach(t2);await dpr(B,390,844,3,true);
  await send('Page.navigate',{url:base},B);await until(`document.readyState==='complete'&&typeof rmGot==='function'&&LOOK`,20000,B);await z(1500);
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'test-church',role:'admin'};const st=document.createElement('style');st.textContent='.toast,#toast{visibility:hidden!important}';document.head.append(st);rmOpen();await new Promise(r=>setTimeout(r,500));rmGot(${JSON.stringify({...p,seq:Date.now()*100})});setInterval(()=>document.querySelectorAll('#rmbox *').forEach(e=>{if(!e.children.length&&/연결하지 못했어요/.test(e.textContent))e.style.display='none';}),100);return 1`,B);await z(1200);
  await webp('phone-remote.webp',B);
  await ev(`stSet(true);stPlanSet(true);rmGot(${JSON.stringify({...p,seq:Date.now()*100+5})});return 1`,B);await z(1500);
  await webp('phone-plan.webp',B);
}catch(e){console.log('멈춤:',e.message);process.exitCode=1;}
ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(process.exitCode||0);
