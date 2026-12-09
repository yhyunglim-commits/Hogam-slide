// 단축키 시험: node 시험/OBS검증.mjs  (크롬만 있으면 돼요. 실제 서버에는 붙지 않아요)
// 시험/OBS.mjs가 '기능이 있는지'를 본다면, 이 파일은 실제 예배에서 어긋날 수 있는 곳을 봐요.
//  1) 샘플 예배의 모든 장: OBS 그림을 예배당 배경 위에 얹으면 예배당 화면과 같은지 (글자 자리·크기·색)
//  2) 서버가 느리거나 실패해도, 빨리 넘겨도 OBS는 결국 '지금 장'을 보여 주는지
//  3) OBS 쪽: 서버 대답이 멈추거나 config.js를 못 받아도 저절로 다시 붙는지
//  4) 로고·장면·긴급 문자·검은 화면·송출 끝
//  5) 다른 컴퓨터에서 주소를 만들거나 끊었을 때 송출 컴퓨터가 따라가는지
// CHROME=크롬 경로 (없으면 맥 기본 위치)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-kb-')),z=ms=>new Promise(r=>setTimeout(r,ms));
// 가짜 서버 (schema.sql 21단계와 같은 규칙) + 느림·실패·멈춤 흉내
const O={tok:null,seq:0,png:null,at:0,pushes:0,pulls:0,lag:0,failPush:0,hangPull:0,cfgFail:0,hung:[]};
const fake={obs_link_info:()=>O.tok?{on:true,at:'2026-12-02'}:null,
  obs_link_new:()=>{O.tok=[...Array(32)].map(()=>'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-'[Math.random()*64|0]).join('');O.png=null;O.seq=0;return O.tok;},
  obs_link_off:()=>{O.tok=null;O.png=null;O.seq=0;return true;},
  obs_push:a=>{if(O.failPush>0){O.failPush--;throw new Error('fail');}if(!O.tok)return null;if(a.p_png!==null&&!/^data:image\/png;base64,/.test(a.p_png))throw new Error('png');if(a.p_png&&a.p_png.length>3e6)throw new Error('big');O.pushes++;O.seq++;O.png=a.p_png;O.at=Date.now();return O.seq;},
  obs_pull:a=>{O.pulls++;if(!O.tok||a.p_token!==O.tok)return{ok:false};if(a.p_seq===O.seq)return{ok:true,seq:O.seq,same:true};return{ok:true,seq:O.seq,png:O.png};}};
let base0;
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);
  if(u==='/config.js'){const obs=/^localhost:/.test(q.headers.host||'');if(obs&&O.cfgFail>0){O.cfgFail--;r.statusCode=503;return r.end();}return r.end(`window.HOGAM_CONFIG={SUPABASE_URL:"${obs?base0:'https://example.invalid'}",SUPABASE_ANON_KEY:"x"};`);}
  const m=u.match(/^\/(?:rest\/v1\/rpc|fake)\/(obs_\w+)$/);
  if(m&&q.method==='POST'){let b='';q.on('data',d=>b+=d);q.on('end',async()=>{
    if(m[1]==='obs_pull'&&O.hangPull>0){O.hangPull--;O.hung.push(r);return;} // 대답 없이 붙잡고 있기 (와이파이가 반쯤 끊긴 것처럼)
    if(O.lag)await z(O.lag);r.setHeader('content-type','application/json');r.setHeader('access-control-allow-origin','*');
    try{r.end(JSON.stringify(fake[m[1]](JSON.parse(b||'{}'))));}catch(e){r.statusCode=400;r.end('{}');}});return;}
  if(q.method==='OPTIONS'){r.setHeader('access-control-allow-origin','*');r.setHeader('access-control-allow-headers','*');return r.end();}
  const f=path.join(ROOT,u);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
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
const S=await attach((await pages())[0].targetId);
const ev=async(e,s=S)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=20000,s=S)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(150);}return false;};
const untilN=async(f,ms=20000)=>{const t=Date.now();while(Date.now()-t<ms){if(await f())return true;await z(150);}return false;};
let ok=0,bad=0;const is=(name,v,why)=>{v?ok++:bad++;console.log(v?'통과':'실패',name,!v&&why?'— '+why:'');};
const key=async(k,code)=>{const vk={ArrowRight:39,ArrowLeft:37}[k]||k.toUpperCase().charCodeAt(0);for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:code||k,windowsVirtualKeyCode:vk},S);await z(60);};
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
const STUB=`const r0=sb.rpc.bind(sb);sb.rpc=async(f,a)=>{if(!f.startsWith('obs_'))return r0(f,a);try{const r=await fetch('/fake/'+f,{method:'POST',body:JSON.stringify(a||{})});return r.ok?{data:await r.json(),error:null}:{data:null,error:{message:'거절'}};}catch(e){return{data:null,error:{message:String(e)}};}};`;
// 앱이 지금 장으로 보내야 할 그림 (null이면 비워야 함)
const want=()=>ev(`const m=liveMode(),s=LIVE&&LIVE.slides[LIVE.i];return s&&!s.blank&&(m==='full'||m==='green')?await obsPngOf(s):null`);
const settled=async(ms=15000)=>untilN(async()=>O.png===await want(),ms);
const obsImg=`(()=>{const i=[...document.images].find(x=>x.classList.contains('on'));return i?i.src:null})()`;

const keyX=async(o)=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,modifiers:o.mod||0,...o},S);await z(80);};
const K=(key,code,vk,mod)=>keyX({key,code,windowsVirtualKeyCode:vk,mod});
const kbVis=()=>ev(`return !$('kbSheet').hidden`);
try{
  await send('Page.navigate',{url:base},S);await z(2000);await ev(`sessionStorage.setItem('cj_church','test-church')`);
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof sampleOpen==='function'&&LOOK`);await z(1500);
  await until(`typeof sb!=="undefined"&&sb`,15000);await ev(`$('gate').classList.remove('on');me={id:'u1',name:'관리자',church:'test-church',role:'admin'};${STUB}await sampleOpen();setPage('slides');return 1`);await z(2500);
  // 편집 화면: ⌘ 길게
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Meta',code:'MetaLeft',windowsVirtualKeyCode:91,modifiers:4},S);await z(900);
  is('편집 화면: ⌘을 길게 누르면 단축키가 나옴',await kbVis());
  is('편집 화면에선 편집 단축키(저장·되돌리기)',await ev(`return /지금 바로 저장/.test($('kbCols').textContent)&&/되돌리기/.test($('kbCols').textContent)`));
  if(SHOT)await shot('kb-edit.png',S);
  {const r=await ev(`return [...document.querySelectorAll('.kbrow')].filter(x=>{const sp=x.firstElementChild;return sp.getBoundingClientRect().height>40||x.scrollWidth>x.clientWidth+1}).map(x=>x.textContent.slice(0,20))`);is('편집 단축키: 이름이 세로로 찌그러지지 않음',!r.length,r.join(' / '));}
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Meta',code:'MetaLeft',windowsVirtualKeyCode:91},S);await z(300);
  is('⌘에서 손을 떼면 사라짐',!await kbVis());
  // ⌘S처럼 빨리 같이 누르면 안 나옴
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Meta',code:'MetaLeft',windowsVirtualKeyCode:91,modifiers:4},S);await z(150);
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'s',code:'KeyS',windowsVirtualKeyCode:83,modifiers:4},S);await z(900);
  is('⌘S처럼 다른 키와 함께 누르면 안 나옴',!await kbVis());
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'s',code:'KeyS',windowsVirtualKeyCode:83,modifiers:4},S);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Meta',code:'MetaLeft',windowsVirtualKeyCode:91},S);
  // Ctrl 길게 (윈도우)
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Control',code:'ControlLeft',windowsVirtualKeyCode:17,modifiers:2},S);await z(900);
  is('Ctrl을 길게 눌러도 나옴 (윈도우)',await kbVis());
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Control',code:'ControlLeft',windowsVirtualKeyCode:17},S);await z(300);
  // 송출 시작
  await until(`!$('dlLive').disabled`,30000);await ev(`$('dlLive').click()`);await until(`!$('lvStart').disabled`,60000);await ev(`$('lvStart').click()`);await z(2000);
  await K('?','Slash',191,8);is('송출 화면: ? 를 누르면 단축키',await kbVis()&&await ev(`return /다음 순서/.test($('kbCols').textContent)`));
  if(SHOT)await shot('kb-live.png',S);
  await K('Escape','Escape',27);is('Esc로 닫힘 (송출 화면에서도)',!await kbVis()&&await ev(`return $('livebox').classList.contains('on')`));
  const N=await ev(`return LIVE.slides.length`);
  await K('End','End',35);is('End → 마지막 장',await ev(`return LIVE.i`)===N-1);
  await K('Home','Home',36);is('Home → 첫 장',await ev(`return LIVE.i`)===0);
  const g0=await ev(`return LIVE.slides[0].g`);
  await K(']','BracketRight',221);const i1=await ev(`return LIVE.i`);
  is('] → 다음 순서 첫 장',i1>0&&await ev(`const S=LIVE.slides,i=LIVE.i;return S[i].g!==S[i-1].g`));
  await K('ArrowRight','ArrowRight',39);await K('[','BracketLeft',219);is('[ → 지금 순서 처음',await ev(`return LIVE.i`)===i1);
  await K('[','BracketLeft',219);is('[ 한 번 더 → 앞 순서 처음',await ev(`return LIVE.i`)===0);
  await K('1','Digit1',49);await K('2','Digit2',50);await K('Enter','Enter',13);is('12 Enter → 12번째 장',await ev(`return LIVE.i`)===11);
  await K('Backspace','Backspace',8);is('Backspace → 이전 장',await ev(`return LIVE.i`)===10);
  const pf=await ev(`window._dp=null;addEventListener('keydown',e=>{if(e.key==='F1')window._dp=e.defaultPrevented},{once:true});return 1`);
  await K('F1','F1',112);is('F1 → 검은 화면 (ProPresenter처럼)',await ev(`return LIVE.black`)===true);await K('F1','F1',112);
  await K('F2','F2',113);is('F2 → 자막만 지우기',await ev(`return LIVE.clear`)===true);await K('F2','F2',113);
  await K('F6','F6',117);is('F6 → 로고',await ev(`return LIVE.logo`)===true);await K('F6','F6',117);
  await K('g','KeyG',71);is('G → 초록 배경',await ev(`return LIVE.bg==='green'`));await K('g','KeyG',71);
  await K('m','KeyM',77);is('M → 모든 화면',await ev(`return document.querySelector('.lvwork').classList.contains('allon')`));await K('m','KeyM',77);
  await K('t','KeyT',84);is('T → 시간 멈춤 단추가 눌림',await ev(`return /play/.test($('lvTPause').innerHTML)||$('lvTPause').getAttribute('aria-pressed')==='true'||/다시|시작/.test($('lvTPause').title)`));await K('t','KeyT',84);
  await K('@','Digit2',50,8);is('Shift+2 → 찬양 장면',await ev(`return /^찬양/.test(LIVE.groups[LIVE.slides[LIVE.i].g].tag)&&!LIVE.logo`));
  await K('!','Digit1',49,8);is('Shift+1 → 예배 전(로고)',await ev(`return LIVE.logo`)===true);
  // 크기별: 안내 칸이 화면 안, 글자 안 넘침
  for(const [w,h] of [[1440,900],[1280,720],[1024,700],[390,844]]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<600},S);await z(300);await K('?','Slash',191,8);await z(400);
    const r=await ev(`const p=document.querySelector('.kbpanel').getBoundingClientRect(),bad=[...document.querySelectorAll('.kbrow')].filter(x=>x.scrollWidth>x.clientWidth+1||[...x.children].some(c=>c.getBoundingClientRect().right>x.getBoundingClientRect().right+1)).length;return {in:p.left>=0&&p.right<=innerWidth&&p.top>=0&&p.bottom<=innerHeight,bad}`);
    is(`${w}×${h}: 단축키 칸이 화면 안 · 글자 안 넘침`,r.in&&!r.bad,JSON.stringify(r));if(SHOT&&w===390)await shot('kb-390.png',S);await K('?','Slash',191,8);}
  const mine=errs;is('코드 오류 없음',!mine.length,mine.slice(0,3).join(' | '));
}catch(e){bad++;console.log('멈춤',e.stack||e.message);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();process.exit(bad?1:0);
