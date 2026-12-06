// 찬양 구분 · 광고 항목 머리 · 곡 끝 엔터 시험: node 시험/구분과머리.mjs  (30초 안팎)
// 곡 끝에서 엔터를 쳐도 다음 곡이 안 보임 · 곡 단추 구분(헌금찬양…)이 미리보기·저장까지 · 광고 항목 앞 1. ① • ▶ 직접 쓰기 (2026-12-06 호감)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-direct-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}if(d.method==='Debugger.paused'){console.log('[멈춘 순간]',d.params.callFrames.slice(0,12).map(f=>(f.functionName||'(익명)')+':'+(f.location.lineNumber+1)).join(' < '));}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
// 크롬이 답을 안 하면 끝없이 기다리지 않고 어디서 걸렸는지 알리고 멈춤
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{if(globalThis.S0)ws.send(JSON.stringify({id:++n,method:'Debugger.pause',params:{},sessionId:globalThis.S0})); /* 멈추면 그 순간 도는 코드를 찍어요 */delete wait[id];j(new Error('60초 동안 답 없음: '+method+' '+JSON.stringify(params).slice(0,300)));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async id=>{const s=(await send('Target.attachToTarget',{targetId:id,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable','Network.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
let S=await attach((await pages())[0].targetId);globalThis.S0=S;await send('Debugger.enable',{},S);const main=(await pages())[0].targetId;
const ev=async(e,s=S)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=40000,s=S)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(150);}return false;};
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};
const key=async(k,code,s=S)=>{const vk={ArrowRight:39,ArrowLeft:37,Enter:13,' ':32}[k]||k.toUpperCase().charCodeAt(0);if(process.env.HEAD){await send('Page.bringToFront',{},s);await z(250);}for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:code||k,windowsVirtualKeyCode:vk},s);await z(350);};
const open=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`);await z(1500);await ev(`$('gate').classList.remove('on')`);};
// 송출 창 그림의 지문 (실제로 보이는 픽셀)
const pix=s=>ev(`const c=document.getElementById('c'),d=c.getContext('2d').getImageData(0,0,1920,1080).data;let h=0;for(let i=0;i<d.length;i+=404)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h+':'+[...d.slice(0,3)]`,s);
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
try{
  await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));closeConti&&closeConti();setPage('song');
    const ta=$('outText');ta.value='나 같은 죄인 살리신\\n나 같은 죄인 살리신 그 은혜 놀라워\\n잃었던 생명 찾았고\\n\\n\\n주 하나님 지으신 모든 세계\\n내 마음 속에 그리어 볼 때\\n\\n\\n은혜 아니면\\n어둠 속 헤매이던 내 영혼';ta.dispatchEvent(new Event('input',{bubbles:true}));await W(400);selectSongTab(0);await W(300);
    const i=ta.value.indexOf('잃었던 생명 찾았고')+'잃었던 생명 찾았고'.length;ta.focus();ta.setSelectionRange(i,i);return 1`);
  // 3번: 곡 끝 엔터
  for(let k=0;k<3;k++){await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'},S);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13},S);await z(300);}
  const win=`const sc=$('edScroll'),ms=$('hlBack').querySelectorAll('.lm'),r=songRanges(),ta=$('outText'),cl=ta.value.slice(0,ta.selectionStart).split('\\n').length-1,b=sc.getBoundingClientRect(),y=n=>ms[n].getBoundingClientRect().top;`;
  is('곡 끝에서 엔터 3번: 고른 곡 그대로',await ev(`return songTab===0&&songChunks().length===3`));
  is('곡 끝에서 엔터 3번: 커서는 칸 안 · 다음 곡은 안 보임 · 첫 줄도 그대로',await ev(win+`return y(cl)>=b.top&&y(cl)<b.bottom&&y(r[1].cs)>=b.bottom&&y(r[0].cs)>=b.top-2&&sc.scrollTop===0`));
  if(SHOT)await shot('구분-1-엔터.png',S);
  await ev(`const ta=$('outText');ta.value=ta.value.replace(/찾았고\\n{3,}/,'찾았고\\n\\n\\n');ta.dispatchEvent(new Event('input',{bubbles:true}));ta.blur();await W(300);return 1`);
  // 4번: 찬양 구분
  is('곡 단추에 말씀처럼 구분 표시 (기본은 찬양 1·2·3)',await ev(`return [...document.querySelectorAll('#songCopy .chipr')].map(x=>x.textContent).join(',')==='찬양 1,찬양 2,찬양 3'`));
  await ev(`document.querySelectorAll('#songCopy .chipr')[1].click();await W(200);return 1`);
  is('구분을 누르면 고르는 칸 (찬양·헌금찬양·결단찬양·특송·직접 쓰기)',await ev(`const m=document.querySelector('.rolemenu');return !!m&&[...m.querySelectorAll('[data-v]')].map(b=>b.dataset.v).join(',')==='찬양,헌금찬양,결단찬양,특송'&&!!m.querySelector('input')`));
  if(SHOT)await shot('구분-2-고르기.png',S);
  await ev(`[...document.querySelectorAll('.rolemenu [data-v]')].find(b=>b.dataset.v==='헌금찬양').click();await W(300);return 1`);
  is('헌금찬양을 고르면 곡 단추에 · 고르는 칸은 닫힘',await ev(`return [...document.querySelectorAll('#songCopy .chipr')].map(x=>x.textContent).join(',')==='찬양 1,헌금찬양,찬양 3'&&!document.querySelector('.rolemenu')`));
  await ev(`document.querySelectorAll('#songCopy .chipr')[2].click();await W(200);const i=document.querySelector('.rolemenu input');i.value='결단 찬양';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await W(300);return 1`);
  is('직접 쓴 구분도 들어감',await ev(`return document.querySelectorAll('#songCopy .chipr')[2].textContent==='결단 찬양'`));
  await ev(`setPage('slides');await W(500);return 1`);
  is('슬라이드 미리보기 묶음 머리에도 구분',await ev(`return [...document.querySelectorAll('.gtab .stag')].map(x=>x.textContent).join(',')==='찬양 1,헌금찬양,결단 찬양'&&[...document.querySelectorAll('#shots .sgroup .stag')].map(x=>x.textContent).join(',')==='찬양 1,헌금찬양,결단 찬양'`));
  if(SHOT)await shot('구분-3-미리보기.png',S);
  is('예배 글에 저장 · 다시 열어도 그대로',await ev(`saveSession();const id=curSess,t=combinedText();SROLE={};loadSession(id);return t.includes('"k":"role"')&&songRole(1)==='헌금찬양'&&songRole(2)==='결단 찬양'`));
  is('곡 앞 번호(1.)가 붙어도 같은 곡',await ev(`return roleK('2. 주 하나님 지으신 모든 세계')===roleK('주 하나님 지으신 모든 세계')`));
  is('복사해서 새 예배로(찬양 빼고)에서는 구분 줄도 빠짐',await ev(`return !svStrip(combinedText()).includes('"k":"role"')`));
  await ev(`setPage('song');await W(200);document.querySelectorAll('#songCopy .chipr')[1].click();await W(150);[...document.querySelectorAll('.rolemenu [data-v]')].find(b=>b.dataset.v==='찬양').click();await W(200);return 1`);
  is('찬양(번호만)을 고르면 다시 번호로',await ev(`return document.querySelectorAll('#songCopy .chipr')[1].textContent==='찬양 2'&&!songRole(1)`));
  is('주보 읽기: AI가 곡 구분을 같이 읽음',await ev(`return contiPrompt('x').includes('"role"')&&(()=>{const n=songs.length;contiPut([{t:'song',title:'예수 사랑하심은',role:'특송',on:true}]);return SROLE[roleK('예수 사랑하심은')]==='특송';})()`));
  // 5번: 광고 항목 머리
  await ev(`setPage('info');addInfo('ad');await W(200);const o=INFO[INFO.length-1];o.body='성탄 감사 예배\\n12월 25일 오전 11시 본당\\n\\n새가족 환영회\\n예배 후 친교실\\n\\n구역 모임\\n이번 주 금요일';o.fb=[1,1,1];infoSel=INFO.length-1;saveInfo();renderInfoEd();await W(300);return 1`);
  const heads=`return infoScreens().filter(x=>x.item.k==='ad').map(x=>x.lines[0]).join('|')`;
  is('광고 편집에 항목 머리 고르기 (없음 · 1. · ① · • · ▶ · 직접 쓰기)',await ev(`return [...document.querySelectorAll('[data-amk]')].map(b=>b.dataset.amk).join(',')===',num,circ,dot,arrow,own'&&document.querySelector('[data-amk=""]').getAttribute('aria-checked')==='true'`));
  await ev(`document.querySelector('[data-amk=num]').click();await W(300);return 1`);
  is('1. 2. 3.: 항목 첫 줄 앞에',await ev(heads)==='1. 성탄 감사 예배|2. 새가족 환영회|3. 구역 모임');
  is('저장 글은 그대로 (그릴 때만 붙임)',await ev(`return INFO[INFO.length-1].body.startsWith('성탄 감사 예배')&&LOOK.info.k_ad_mark==='num'`));
  if(SHOT)await shot('구분-4-광고번호.png',S);
  await ev(`document.querySelector('[data-amk=circ]').click();await W(200);return 1`);
  is('① ② ③',await ev(heads)==='① 성탄 감사 예배|② 새가족 환영회|③ 구역 모임');
  await ev(`document.querySelector('[data-amk=arrow]').click();await W(200);return 1`);
  is('▶',await ev(heads)==='▶ 성탄 감사 예배|▶ 새가족 환영회|▶ 구역 모임');
  await ev(`document.querySelector('[data-amk=own]').click();await W(200);const i=document.querySelector('[data-amt]');i.value='[알림#]';i.dispatchEvent(new Event('input'));await W(400);return 1`);
  is('직접 쓰기: #은 번호로',await ev(heads)==='[알림1] 성탄 감사 예배|[알림2] 새가족 환영회|[알림3] 구역 모임');
  is('머리까지 첫 줄 굵게',await ev(`const s=infoScreens().find(x=>x.item.k==='ad');return s.hn===1`));
  // 슬라이드에서 바로 고쳐도 머리가 글에 들어가지 않음 (여러 장으로 넘어간 항목)
  await ev(`document.querySelector('[data-amk=num]').click();await W(200);const o=INFO[INFO.length-1];o.body='긴 광고\\n'+Array.from({length:14},(_,i)=>'줄 '+(i+1)).join('\\n');o.fb=[1];saveInfo();await W(200);return 1`);
  is('여러 장 항목: 첫 장 편집 글에는 머리가 안 보임',await ev(`const ps=infoScreens().filter(x=>x.iid===INFO[INFO.length-1].id);return ps.length>1&&ps[0].lines[0]==='1. 긴 광고'&&editTextOf('ibody',ps[0]).startsWith('긴 광고')`));
  await ev(`const ps=infoScreens().filter(x=>x.iid===INFO[INFO.length-1].id);inC={sc:ps[1]};try{saveTextEdit('ibody',editTextOf('ibody',ps[1])+'\\n덧붙인 줄');}catch(e){}inC=null;await W(200);return 1`);
  is('여러 장 항목: 둘째 장을 고쳐도 글에 1. 이 안 들어감',await ev(`const b=INFO[INFO.length-1].body;return b.startsWith('긴 광고')&&!b.includes('1. 긴')&&b.includes('덧붙인 줄')`));
  await ev(`document.querySelector('[data-amk=""]')?.click();LOOK.info.k_ad_mark='';saveLook();return 1`);
  is('없음: 머리 없이',await ev(`return infoScreens().filter(x=>x.item.k==='ad')[0].lines[0]==='긴 광고'`));
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
