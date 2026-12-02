// OBS 주소 시험: node 시험/OBS.mjs  (크롬만 있으면 돼요. 실제 서버에는 붙지 않아요)
// 앱(송출) → 가짜 서버(이 파일 안, 21단계 함수와 같은 규칙) → obs.html 까지 이어서 봐요. 서버 규칙 자체는 supabase/tests/church-obs.mjs
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-obs-')),z=ms=>new Promise(r=>setTimeout(r,ms));
// 가짜 서버: 교회 하나. 열쇠·지금 그림·올린 횟수
const O={tok:null,seq:0,png:null,pushes:0,pulls:0};
const fake={obs_link_info:()=>O.tok?{on:true,at:'2026-12-02'}:null,
  obs_link_new:()=>{O.tok=[...Array(32)].map(()=>'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-'[Math.random()*64|0]).join('');O.png=null;O.seq=0;return O.tok;},
  obs_link_off:()=>{O.tok=null;O.png=null;O.seq=0;return true;},
  obs_push:a=>{if(!O.tok)return null;if(a.p_png!==null&&!/^data:image\/png;base64,/.test(a.p_png))throw new Error('png');O.pushes++;O.seq++;O.png=a.p_png;return O.seq;},
  obs_pull:a=>{O.pulls++;if(!O.tok||a.p_token!==O.tok)return{ok:false};if(a.p_seq===O.seq)return{ok:true,seq:O.seq,same:true};return{ok:true,seq:O.seq,png:O.png};}};
let base0;
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);
  if(u==='/config.js'){const obs=/^localhost:/.test(q.headers.host||''); /* OBS 화면은 localhost로 열어요 (obs.html은 Referer를 안 보내요) */return r.end(`window.HOGAM_CONFIG={SUPABASE_URL:"${obs?base0:'https://example.invalid'}",SUPABASE_ANON_KEY:"x"};`);}
  const m=u.match(/^\/(?:rest\/v1\/rpc|fake)\/(obs_\w+)$/);
  if(m&&q.method==='POST'){let b='';q.on('data',d=>b+=d);q.on('end',()=>{r.setHeader('content-type','application/json');r.setHeader('access-control-allow-origin','*');try{r.end(JSON.stringify(fake[m[1]](JSON.parse(b||'{}'))));}catch(e){r.statusCode=400;r.end('{}');}});return;}
  if(q.method==='OPTIONS'){r.setHeader('access-control-allow-origin','*');r.setHeader('access-control-allow-headers','*');return r.end();}
  const f=path.join(ROOT,u);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));base0=`http://127.0.0.1:${srv.address().port}`;const base=base0+'/index.html';
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async id=>{const s=(await send('Target.attachToTarget',{targetId:id,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
const S=await attach((await pages())[0].targetId),main=(await pages())[0].targetId;
const ev=async(e,s=S)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=20000,s=S)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(150);}return false;};
let ok=0,bad=0;const is=(name,v,why)=>{v?ok++:bad++;console.log(v?'통과':'실패',name,!v&&why?'— '+why:'');};
const key=async(k,code)=>{const vk={ArrowRight:39,ArrowLeft:37}[k]||k.toUpperCase().charCodeAt(0);for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:code||k,windowsVirtualKeyCode:vk},S);await z(350);};
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
// 앱의 sb.rpc 중 obs_ 함수만 가짜 서버로
const STUB=`const r0=sb.rpc.bind(sb);sb.rpc=async(f,a)=>{if(!f.startsWith('obs_'))return r0(f,a);const r=await fetch('/fake/'+f,{method:'POST',body:JSON.stringify(a||{})});return r.ok?{data:await r.json(),error:null}:{data:null,error:{message:'거절'}};};`;
try{
  await send('Page.navigate',{url:base},S);await z(2000);await ev(`sessionStorage.setItem('cj_church','test-church')`);
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`);await z(1500);
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'관리자',church:'test-church',role:'admin'};${STUB}
    for(const [id,v] of [['outText','만복의 근원 하나님\\n온 백성 찬송 드리고\\n\\n저 천사여 찬송하세\\n찬송 성부 성자 성령'],['wordText','요한복음 3:16\\n하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}setPage('slides');return 1`);await z(1500);
  await ev(`$('dlLive').click()`);await until(`!$('lvStart').disabled`);await ev(`$('lvStart').click()`);await z(1500);
  is('송출 화면에 OBS 단추 · 주소 없으면 그냥 OBS',await ev(`return $('lvObs').getBoundingClientRect().width>0&&$('lvObsT').textContent==='OBS'`));
  is('OBS 주소가 없으면 글자 그림을 미리 안 구움 (송출 준비가 느려지지 않게)',await ev(`return LIVE.slides.every(s=>!s.text)`));
  await ev(`$('lvObs').click()`);await z(400);
  is('관리자: 주소 만들기 단추 · 끊기는 없음',await ev(`return $('obsDlg').open&&!$('obsNew').hidden&&$('obsNew').textContent==='주소 만들기'&&$('obsOff').hidden&&$('obsBox').hidden`));
  await shot('1-dlg.png',S);
  await ev(`$('obsNew').click()`);await z(600);
  const U=await ev(`return $('obsUrl').value`);
  is('만들면 주소가 보이고 단추가 OBS 연결됨',/\/obs\.html#t=[A-Za-z0-9_-]{32}$/.test(U)&&U.endsWith(O.tok)&&await ev(`return !$('obsBox').hidden&&$('lvObsT').textContent==='OBS 연결됨'&&!$('obsOff').hidden`),U);
  is('바로 지금 장의 글자 그림을 올림',await until(`1`)&&(await z(800),O.png?.startsWith('data:image/png;base64,')));
  await shot('2-made.png',S);await ev(`$('obsX').click()`);
  // OBS 화면 열기 (OBS 안처럼: window.obsstudio)
  const t=(await send('Target.createTarget',{url:'about:blank'})).result.targetId,P=await attach(t);
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.obsstudio={pluginVersion:"test"}'},P);
  await send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}},P);
  await send('Page.navigate',{url:U.replace('127.0.0.1','localhost')},P);
  const img=`const i=[...document.images].find(x=>x.classList.contains('on'));return i?i.src:null`;
  is('OBS 화면에 지금 장 글자가 뜸',await until(`(()=>{const i=[...document.images].find(x=>x.classList.contains('on'));return i&&i.src.startsWith('data:image/png')})()`,8000,P));
  is('OBS 안에서는 바둑판·안내 없이 투명',await ev(`return !document.body.classList.contains('check')&&getComputedStyle(document.body).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(document.getElementById('st')).display==='none'`,P));
  is('보낸 그림은 투명한 곳과 글자가 둘 다 있음',await ev(`const i=[...document.images].find(x=>x.classList.contains('on')),c=document.createElement('canvas');c.width=192;c.height=108;const x=c.getContext('2d');x.drawImage(i,0,0,192,108);const d=x.getImageData(0,0,192,108).data;let a=0,o=0;for(let k=3;k<d.length;k+=4)d[k]?o++:a++;return a>0&&o>0`,P));
  await shot('3-obs.png',P);
  const p1=await ev(img,P);const t0=Date.now();await key('ArrowRight');
  is('넘기면 OBS 화면도 따라옴',await until(`(()=>{const i=[...document.images].find(x=>x.classList.contains('on'));return i&&i.src!==${JSON.stringify(p1)}})()`,5000,P));
  console.log('   넘긴 뒤 OBS에 뜨기까지',Date.now()-t0,'ms (시험 안 · 가짜 서버)');
  await key('b','KeyB');is('검은 화면이면 OBS도 비움',await until(`![...document.images].some(x=>x.classList.contains('on'))`,5000,P));
  await key('b','KeyB');is('검은 화면 풀면 다시 글자',await until(`[...document.images].some(x=>x.classList.contains('on'))`,5000,P));
  await key('c','KeyC');is('자막만 지우면 OBS도 비움',await until(`![...document.images].some(x=>x.classList.contains('on'))`,5000,P));await key('c','KeyC');
  await ev(`$('lvBgGreen').click()`);is('초록 배경이어도 OBS엔 글자(투명)',await until(`[...document.images].some(x=>x.classList.contains('on'))`,5000,P));await ev(`$('lvBgGreen').click()`);
  const n0=O.pushes;await key('ArrowRight');await key('ArrowLeft');await key('ArrowRight');await z(600);
  is('OBS 주소가 있으면 송출 준비 때 모든 장의 글자 그림을 미리 구움',await ev(`const d=await liveBake();return d.slides.length>1&&d.slides.every(s=>s.text instanceof Blob)`));
  is('같은 그림은 다시 안 올림 (넘길 때만)',O.pushes-n0<=3&&O.pushes-n0>=1,String(O.pushes-n0));
  // 일반 브라우저로 열면 확인 화면
  const t2=(await send('Target.createTarget',{url:U.replace('127.0.0.1','localhost')})).result.targetId,P2=await attach(t2);
  is('보통 브라우저로 열면 바둑판 + 연결됨 안내',await until(`document.body.classList.contains('check')&&document.getElementById('st').textContent.startsWith('연결됨')`,8000,P2));
  await shot('4-check.png',P2);
  // 팀원(관리자 아님)
  await ev(`me={...me,role:'member'};$('lvObs').click();await new Promise(r=>setTimeout(r,300));return 1`);
  is('팀원: 만들기·끊기 없이 안내만',await ev(`const r=$('obsNew').hidden&&$('obsOff').hidden&&$('obsMsg').textContent.includes('관리자');$('obsX').click();return r`));
  await ev(`me={...me,role:'admin'};return 1`);
  // 새 주소 → 옛 주소 끊김
  await ev(`$('lvObs').click();await new Promise(r=>setTimeout(r,300));$('obsNew').click();await new Promise(r=>setTimeout(r,600));$('obsX').click();return 1`);
  is('새 주소를 만들면 옛 주소 OBS 화면은 끊겼다고 알림',await until(`document.getElementById('st').textContent.includes('끊겼어요')`,15000,P2)&&await until(`![...document.images].some(x=>x.classList.contains('on'))`,5000,P));
  is('새 주소로 받으면 다시 글자',(await ev(`return $('obsUrl').value`))!==U&&await until(`1`)&&(await z(600),O.png?.startsWith('data:image/png')));
  // 끊기
  await ev(`$('lvObs').click();await new Promise(r=>setTimeout(r,300));$('obsOff').click();await new Promise(r=>setTimeout(r,500));$('obsX').click();return 1`);
  const n1=O.pushes;await key('ArrowLeft');await z(500);
  is('끊으면 단추가 OBS · 더 안 올림 · 이 컴퓨터 주소도 지움',await ev(`return $('lvObsT').textContent==='OBS'&&!localStorage.getItem('hogam_obs_'+CH)`)&&O.pushes===n1);
  // 다시 만들고 송출 끝내기 → 비움
  await ev(`$('lvObs').click();await new Promise(r=>setTimeout(r,300));$('obsNew').click();await new Promise(r=>setTimeout(r,800));$('obsX').click();return 1`);
  await z(500);const had=!!O.png;await ev(`$('lvEnd').click()`);await z(900);
  is('송출을 끝내면 OBS 그림도 비움',had&&O.png===null);
  is('보통 때(송출 중 아님) OBS 화면은 1초 넘게 쉬며 물음',await (async()=>{const a=O.pulls;await z(2000);return O.pulls-a<=6;})());
  const mine=errs.filter(e=>/obs|live/i.test(e));is('코드 오류 없음',!mine.length);if(mine.length)console.log(mine.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.message);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();process.exit(bad?1:0);
