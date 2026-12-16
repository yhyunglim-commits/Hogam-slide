// 스위처 송출 시험: node 시험/스위처.mjs  (30초 안팎. 크롬만 있으면 돼요, 서버에는 안 붙어요)
// 12-16 호감 7번 (파나소닉 AV-HS410): 보통 · 초록(크로마 키) · 검은 배경(밝기 키) · 채움+키 두 창(리니어 키) · 고른 방식 기억
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-sw-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
// 크롬이 답을 안 하면 끝없이 기다리지 않고 어디서 걸렸는지 알리고 멈춤
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method+' '+JSON.stringify(params).slice(0,300)));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async id=>{const s=(await send('Target.attachToTarget',{targetId:id,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable','Network.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
let S=await attach((await pages())[0].targetId);const main=(await pages())[0].targetId;
const ev=async(e,s=S)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=40000,s=S)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(150);}return false;};
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};
const key=async(k,code,s=S)=>{const vk={ArrowRight:39,ArrowLeft:37,Enter:13,' ':32}[k]||k.toUpperCase().charCodeAt(0);if(process.env.HEAD){await send('Page.bringToFront',{},s);await z(250);}for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:code||k,windowsVirtualKeyCode:vk},s);await z(350);};
const open=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`);await z(1500);await ev(`$('gate').classList.remove('on');if(document.body.classList.contains('lkhide'))$('lkTog').click()`);};  // 꾸미기 칸은 처음엔 접혀 있어요(12-05) → 펴고 시험
try{
  await send('Page.navigate',{url:base},S);await z(2500);await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));store.set('lvSw','pic');
    for(const [id,v] of [['outText','첫 곡\\n하나 둘 셋 넷//\\n다섯 여섯//']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
    LOOK.song.style='cap';setPage('slides');await W(600);
    // 송출 창·키 창 그림: 구석(배경)과 자막 상자 가운데 픽셀
    window.PX=(w,x,y)=>{const c=w.document.getElementById('c');return [...c.getContext('2d').getImageData(x,y,1,1).data.slice(0,3)].join(',');};return 1`);
  await ev(`$('dlLive').click()`);is('송출 준비 끝',await until(`!$('lvStart').disabled`));
  await ev(`$('lvStart').click()`);await z(1200);
  is('처음엔 보통 · 초록 배경 단추는 스위처 단추로 합침',await ev(`return LIVE.bg==='pic'&&$('lvSwT').textContent==='스위처'&&$('lvBgGreen').hidden&&$('lvSw').getBoundingClientRect().width>0`));
  await ev(`$('lvSw').click();await W(200);return 1`);
  is('스위처 창: 방식 4가지 · 지금 방식 표시 · 순서 안내',await ev(`return $('swDlg').open&&$('swPick').children.length===4&&$('swPick').querySelector('[aria-checked=true]').dataset.sw==='pic'&&$('swHow').children.length>=2`));
  await ev(`document.querySelector('#swPick [data-sw=luma]').click();return 1`);
  is('밝기 키: 글자만 그림을 모든 장에 받아 둠',await until(`LIVE.bg==='luma'&&LIVE.slides.every(s=>s.blank||s.text)`,20000));await z(600);
  const lu=await ev(`return {bg:PX(liveWin,20,20),cap:PX(liveWin,960,1000),t:$('lvSwT').textContent,on:$('lvSw').classList.contains('on'),how:$('swHow').textContent}`);
  is(`밝기 키: 구석은 검정, 자막 상자는 색 (${lu.bg} · ${lu.cap})`,lu.bg==='0,0,0'&&lu.cap!=='0,0,0');
  is(`단추 이름이 방식으로 (${lu.t}) · 안내에 Lum`,lu.t==='밝기 키'&&lu.on&&lu.how.includes('밝기(Lum)'));
  await ev(`document.querySelector('#swPick [data-sw=fill]').click();await W(200);return 1`);
  is('채움+키: 키 창 열기 단추가 보이고 아직 없다고 알림',await ev(`return !$('swKey').hidden&&$('swMsg').textContent.includes('키 창이 아직 없어요')&&$('swHow').textContent.includes('CG KEY')`));
  await ev(`$('swKey').click();await W(800);return 1`);
  const k=await ev(`const w=liveKeyWin;return {open:!!w&&!w.closed,title:w.document.title,bg:PX(w,20,20),cap:PX(w,960,1000),main:PX(liveWin,20,20),msg:$('swMsg').textContent}`);
  is(`키 창이 열림 (${k.title})`,k.open&&k.title.includes('CG KEY')&&k.msg.includes('열려 있어요'));
  is(`키 창: 배경 검정 · 자막 상자 자리는 흰색/회색 (${k.bg} · ${k.cap})`,k.bg==='0,0,0'&&+k.cap.split(',')[0]>150&&k.cap.split(',').every(v=>v===k.cap.split(',')[0]));
  is('채움(송출 창) 구석도 검정',k.main==='0,0,0');
  await ev(`$('swDlg').close();$('lvClear').click();await W(500);return 1`);
  is('자막 지우면 키 창도 검정',await ev(`return PX(liveKeyWin,960,1000)==='0,0,0'&&PX(liveWin,960,1000)==='0,0,0'`));
  await ev(`$('lvClear').click();$('lvLogo').click();await W(800);return 1`);
  is('로고 화면이면 키 창은 흰색 (로고가 통째로 나감)',await ev(`return PX(liveKeyWin,20,20)==='255,255,255'`));
  await ev(`$('lvLogo').click();await W(300);return 1`);
  is('초록 배경 단추를 누르면 크로마 키로 · 기억',await ev(`$('lvBgGreen').click();await W(500);return LIVE.bg==='green'&&store.get('lvSw')==='green'&&$('lvBgGreen').getAttribute('aria-pressed')==='true'&&PX(liveWin,20,20)==='0,177,64'&&$('lvSwT').textContent==='초록 배경'&&$('lvSw').classList.contains('green')`));
  await ev(`swSet('fill');await W(300);return 1`);
  await ev(`$('lvEnd').onclick&&(window.confirm=()=>true);await $('lvEnd').onclick();await W(500);return 1`);
  is('송출을 끝내면 키 창도 닫힘',await ev(`return !liveKeyWin&&!LIVE`));
  await ev(`$('dlLive').click()`);await until(`!$('lvStart').disabled`);await ev(`$('lvStart').click()`);await z(1200);
  is('다음 송출은 고른 방식(채움+키)으로 시작 · 글자만 그림도 미리',await ev(`return LIVE.bg==='fill'&&LIVE.slides.every(s=>s.blank||s.text)`));
  is('콘솔 오류 없음',!errs.length);if(errs.length)console.log(errs.join(' | '));
}catch(e){bad++;console.log('실패 (멈춤)',e.message);}
finally{console.log(`\n통과 ${ok} · 실패 ${bad}`);ws.close();ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);}
