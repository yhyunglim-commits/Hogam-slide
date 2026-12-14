// 로그인 전 AI 체험 시험: node 시험/체험.mjs  (30초 안팎. 크롬만 있으면 돼요, 서버에는 안 붙어요)
// 첫 화면 '로그인 없이 AI 체험하기' → ?demo: 로그인 화면 없이 체험 창 · AI로 읽기 → 슬라이드마다 가사 아래 악보 띠 ·
// 이 브라우저 저장소(localStorage·IndexedDB)는 그대로 · 콘솔 오류 없음 (2026-12-14 호감)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-score-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')errs.push(d.params.args.map(a=>a.value??a.description).join(' '));
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
const S=(await send('Target.attachToTarget',{targetId:(await pages())[0].targetId,flatten:true})).result.sessionId;
for(const m of ['Runtime.enable','Page.enable'])await send(m,{},S);await send('Emulation.setFocusEmulationEnabled',{enabled:true},S);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},S);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=40000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`).catch(()=>0))return true;await z(150);}return false;};
const mouse=(type,x,y,c=1)=>send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:c},S);
const drag=async(x,y,dx,dy)=>{await mouse('mousePressed',x,y);for(let i=1;i<=8;i++){await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+dx*i/8,y:y+dy*i/8,button:'left',buttons:1},S);await z(25);}await mouse('mouseReleased',x+dx,y+dy);await z(200);};
const click=async(x,y)=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);await z(150);};
const shot=async f=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},S)).result.data,'base64'));};
let ok=0,bad=0;const is=(name,v,why='')=>{v?ok++:bad++;console.log(v?'통과':'실패',name,!v&&why?'— '+why:'');};
const snap=`return JSON.stringify([Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]),(await indexedDB.databases()).map(d=>d.name).sort()])`;
const rect=async sel=>ev(`const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width,r.height]`);
try{
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);
  // 0. 이 컴퓨터에 전에 로그인한 교회 자료가 있다고 쳐요
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'`);
  await ev(`localStorage.setItem('cj_lastChurch','real-church');localStorage.setItem('cj_c:real-church:results',JSON.stringify([{title:'우리 교회 곡',sections:[{label:'1절',slides:[['우리 교회 가사']]}]}]));return 1`);
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&$('gate').classList.contains('on')`);await z(1200);
  const before=await ev(snap);
  // 1. 첫 화면: 카카오 단추 바로 아래 '로그인 없이 AI 체험하기'
  const k=await rect('#gKakao'),t=await rect('#gTry');
  is(`첫 화면에 체험 단추가 카카오 단추 바로 아래 (${Math.round(k[1])} → ${Math.round(t[1])})`,t[2]>200&&t[1]>k[1]&&t[1]-k[1]<120);
  await shot('demo-0-gate.png');
  await click(t[0],t[1]);await until(`location.search==='?demo'&&document.readyState==='complete'&&typeof DMO==='object'&&!$('demo').hidden`,15000);await z(800);
  // 2. 체험 창: 로그인 화면 없음 · 전에 쓰던 교회 자료를 안 읽음
  is('체험 창이 뜨고 로그인 화면은 없음',await ev(`return DEMO&&!$('demo').hidden&&!$('gate').classList.contains('on')`));
  is('전에 쓰던 교회 곡을 안 읽음',await ev(`return !results.length&&CH==='demo'`));
  await shot('demo-1-start.png');
  // 3. AI로 읽기 → 읽는 중 단계 → 슬라이드
  const g=await rect('#tyGo');await click(g[0],g[1]);await z(700);
  is('읽는 중: 악보 위 훑는 빛 · 단계 표시',await ev(`return $('demo').classList.contains('reading')&&!$('tySteps').hidden&&$('tySteps').querySelector('li.on')!=null`));
  await shot('demo-2-reading.png');
  const done=await until(`DMO.list.length&&!$('tyStage').hidden`,20000);is('슬라이드가 만들어짐',done);
  const sl=await ev(`return DMO.list.map(x=>({l:x.it.lines.join('/'),p:scoreRowsOf(x.it).map(e=>e.s+':'+e.j0+'-'+e.j1).join(',')}))`);
  is('음절 자리를 찾음 (띠 가사를 슬라이드 글꼴로 다시 씀)',await ev(`return results[0].score.st.every(S=>S.rows.every(R=>R.a!=null&&R.cells&&R.cells.length===R.syl.length))`));
  is(`장마다 가사와 악보 띠 (${sl.map(x=>x.l+' ['+x.p+']').join(' | ')})`,sl.length===2&&sl[0].l==='만복의 근원 하나님/온 백성 찬송드리고'&&sl[1].l==='저 천사여 찬송하세/찬송 성부 성자 성령'&&sl.every(x=>x.p));
  is('제목·숫자 · 앞뒤 단추',await ev(`return /슬라이드 \\d+장을 만들었어요/.test($('tyT').textContent)&&$('tyNo').textContent==='1 / '+DMO.list.length&&$('tyPrev').disabled&&!$('tyNext').disabled&&$('tyThumbs').children.length===DMO.list.length`));
  await shot('demo-3-done.png');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39},S);await z(200);
  is('→ 키로 다음 장',await ev(`return DMO.i===1&&$('tyThumbs').children[1].getAttribute('aria-current')==='true'`));
  await shot('demo-4-next.png');
  // 4. 저장소는 그대로
  is('localStorage·IndexedDB 그대로',(await ev(snap))===before,'');
  // 5. 휴대폰 폭
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},S);await z(400);
  is('휴대폰 폭에서 옆으로 안 넘침',await ev(`return $('demo').scrollWidth<=$('demo').clientWidth+1`));
  await shot('demo-5-phone.png');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);await z(300);
  // 6. 처음 화면으로
  const x=await rect('#tyX');await click(x[0],x[1]);await until(`!location.search&&document.readyState==='complete'&&$('gate').classList.contains('on')`,15000);
  is('처음 화면으로 돌아감',await ev(`return !DEMO&&$('gate').classList.contains('on')`));
  // 7. 로그인 뒤 시작 창: 찬양 보관함이 빈 교회에만 '예시 악보로 해 보기' → 넣으면 악보로 들어감 (읽기는 평소처럼 진짜 AI)
  await ev(`hideGate();LIB={};openStart();await new Promise(r=>setTimeout(r,1500));return 1`);
  is('보관함이 비면 예시 악보 단추가 보임',await ev(`return !$('hpTry').hidden&&$('hpTry').offsetParent!=null`));
  let hb=await rect('#hpTry');for(let i=0;i<20;i++){await z(200);const r2=await rect('#hpTry');if(Math.abs(r2[1]-hb[1])<.5){hb=r2;break;}hb=r2;}  // 시작 창이 열리며 움직이는 동안은 기다려요
await click(hb[0],hb[1]);await until(`HP.items.length`,5000);
  is('누르면 예시 악보가 악보로 들어감',await ev(`return HP.items.length===1&&HP.items[0].kind==='score'&&HP.items[0].pages.length===1&&!$('hpGo').disabled`));
  await shot('demo-6-start.png');
  await ev(`HP.items=[];hpTray();closeConti();LIB={x:{}};openStart();return 1`);
  is('곡이 있는 교회는 안 보임',await ev(`return $('hpTry').hidden`));
  is('콘솔 오류 없음',!errs.length,errs.join(' | '));
}catch(e){bad++;console.log('실패 (멈춤)',e.message);}
finally{console.log(`\n통과 ${ok} · 실패 ${bad}`);ws.close();ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);}
