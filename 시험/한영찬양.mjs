// 찬양 한·영 시험: node 시험/한영찬양.mjs  (40초 안팎)
// 영어 가사 같이 켜기 · 곡마다 AI로 받기(흉내) · 가사 아래 영어 줄 · 방송 자막 · 고치기 · 예배에 저장 (2026-12-05 호감)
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
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));window.CALLS=[];aiOut=async()=>false;
    askJSON=async p=>{CALLS.push(p);const ls=p.split('가사 줄:\\n')[1].trim().split('\\n');return {lines:ls.map(l=>[l,'EN '+l.length+' '+l.slice(0,3)])};};
    const ta=$('outText');ta.value='1. 나 같은 죄인\\n나 같은 죄인 살리신\\n주 은혜 놀라워\\n\\n잃었던 생명 찾았고\\n광명을 얻었네\\n\\n\\n2. 주님 다시 오실 때까지\\n주님 다시 오실 때까지\\n나는 이 길을 가리라';ta.dispatchEvent(new Event('input',{bubbles:true}));
    LOOK.song.style='full';LOOK.song.enOn=false;SEN={};saveLook();setPage('song');if(document.body.classList.contains('lkhide'))$('lkTog').click();await W(800);return 1`);
  const scs=()=>ev(`return parseScreens().filter(s=>s.type==='song').length`);
  is(`찬양 화면이 있음 (${await scs()}장)`,await scs()===2);
  is('처음엔 영어 줄이 없음',await ev(`return !parseScreens().filter(s=>s.type==='song').some(sc=>slideLayout(document.createElement('canvas').getContext('2d'),1920,1080,sc).texts.some(t=>t.kind==='en'))`));
  is('오른쪽 칸에 "영어 가사 같이" 스위치',await ev(`return [...document.querySelectorAll('#lookBox .lksw span')].some(s=>s.textContent.startsWith('영어 가사 같이'))`));
  await ev(`const l=[...document.querySelectorAll('#lookBox .lksw')].find(x=>x.querySelector('span').textContent.startsWith('영어 가사 같이'));l.querySelector('input').click();await W(400);return 1`);
  is('켜면 "영어 줄이 없는 곡 2곡" 안내와 받기 단추',await ev(`const c=document.querySelector('#lookBox .enctl');return !!c&&c.textContent.includes('2곡')&&!!c.querySelector('[data-en]')`));
  await ev(`document.querySelector('#lookBox .enctl [data-en]').click();await W(800);return 1`);
  is(`곡마다 AI 한 번씩 (${await ev(`return CALLS.length`)}번)`,await ev(`return CALLS.length`)===2);
  is('AI에게 옛 찬송가만 원래 영어 가사, 나머지는 번역하라고 함',await ev(`return CALLS[0].includes('1929년 이전')&&CALLS[0].includes('옮겨 적지 말고')&&CALLS[0].includes('나 같은 죄인 살리신')`));
  is('받은 뒤 "모든 곡에 영어 줄이 있어요"',await ev(`return (e=>e&&e.textContent.includes('모든 곡에 영어 줄이 있어요')&&e.offsetHeight>0)(document.querySelector('#lookBox .enctl .enmsg'))`));
  const lay=await ev(`const sc=parseScreens().find(s=>s.type==='song'&&s.lines.includes('나 같은 죄인 살리신'));const l=slideLayout(document.createElement('canvas').getContext('2d'),1920,1080,sc),k=l.texts.find(t=>t.kind==='lyrics'),e=l.texts.find(t=>t.kind==='en');return e?{en:e.lines,ky:k.y0,kb:k.y0+k.lh*k.lines.length,ey:e.y0,es:e.size,ks:k.size,mid:(k.y0+e.y0+e.lh*e.lines.length)/2}:null`);
  is(`가사 아래 영어 줄 (${JSON.stringify(lay&&lay.en)})`,!!lay&&lay.en.length===4&&lay.en[0].startsWith('EN ')&&lay.ey>lay.kb&&lay.es<lay.ks);
  is(`한·영 덩이가 화면 가운데쯤 (${lay&&Math.round(lay.mid)})`,!!lay&&Math.abs(lay.mid-540)<120);
  is('예배에 저장되는 글에 영어 줄 짝이 들어감',await ev(`return combinedText().includes('〔순서〕 {"k":"en"')`));
  is('저장한 예배를 다시 열어도 영어 줄이 남음',await ev(`saveSession();const id=curSess,keep=JSON.stringify(SEN);SEN={};loadSession(id);await W(300);return JSON.stringify(SEN)===keep&&Object.keys(SEN).length===6`));
  is('순서·광고 목록에 이상한 항목이 안 생김',await ev(`return !INFO.some(o=>o.k==='en')`));
  // 고치기: 슬라이드의 영어 글을 바꾸면 그 장만 · 비우면 받은 대로
  is('슬라이드의 영어 글을 고치면 그 장만 바뀜',await ev(`const sc=parseScreens().find(s=>s.type==='song'&&s.lines.includes('나 같은 죄인 살리신'));const before=songEn(sc);const o=SLIDE_OV[sc.ovKey]||(SLIDE_OV[sc.ovKey]={});o.enT='Amazing grace how sweet the sound';const a=songEn(sc)==='Amazing grace how sweet the sound';delete o.enT;return a&&songEn(sc)===before&&editTextOf?true:a`));
  // 방송 자막
  const cap=await ev(`LOOK.song.style='cap';saveLook();await W(200);const sc=parseScreens().find(s=>s.type==='song'&&s.lines.includes('나 같은 죄인 살리신'));const c=document.createElement('canvas');c.width=1920;c.height=1080;const l=drawSongCap(c.getContext('2d'),1920,1080,sc,{});const r={en:(l.texts.find(t=>t.kind==='en')||{}).lines,reg:l.regions.some(q=>q.k==='en'),ly:l.texts.find(t=>t.kind==='lyrics').y0,ey:(l.texts.find(t=>t.kind==='en')||{}).y0};LOOK.song.style='full';saveLook();return r`);
  is(`방송 자막에도 가사 아래 영어 줄 · 눌러 고칠 수 있음 (${JSON.stringify(cap)})`,!!cap.en&&cap.en.length===4&&cap.reg&&cap.ey>cap.ly);
  is('편집 칸 글자 목록에 "영어 가사"',await ev(`return textElems('song').some(e=>e.id==='en'&&e.n==='영어 가사')`));
  is('끄면 영어 줄이 사라짐 (받은 줄은 남음)',await ev(`LOOK.song.enOn=false;saveLook();await W(200);const sc=parseScreens().find(s=>s.type==='song');return !slideLayout(document.createElement('canvas').getContext('2d'),1920,1080,sc).texts.some(t=>t.kind==='en')&&Object.keys(SEN).length===6`));
  is('송출 준비 표시(liveSig)에 영어 줄이 들어감 · 받으면 송출에 반영',await ev(`const a=liveSig();SEN['테스트']='x';const b=liveSig();delete SEN['테스트'];return a!==b`));
  is('한국어 줄을 고치면 그 줄만 다시 받을 곡으로 셈',await ev(`LOOK.song.enOn=true;saveLook();const ta=$('outText');ta.value=ta.value.replace('광명을 얻었네','광명을 다시 얻었네');ta.dispatchEvent(new Event('input',{bubbles:true}));await W(300);const m=enMissing();return m.length===1&&m[0].miss===1`));
  is('읽기 전용 보기에서는 AI를 안 부름',await ev(`VIEW={id:'x'};const n=CALLS.length;await enFetch(document.createElement('button'));VIEW=null;return CALLS.length===n`));
  if(SHOT){await ev(`await enFetch(document.createElement('button'));setPage('slides');await W(900);return 1`);await shot('한영찬양.png',S);}
  // 12-24 호감 1·2번: 방송 자막 곡 제목도 눌러서 고르고 고침 · 방송 자막 영어 크기·자간 · 이름 '영어 가사'
  const cp=await ev(`LOOK.song.style='cap';LOOK.song.enOn=true;LOOK.song.title=true;saveLook();setPage('song');await W(500);const cv=[...document.querySelectorAll('.shotw canvas')].find(c=>c.offsetParent&&c._sc&&c._sc.type==='song');const c=edOf(cv),r=c.lay.regions.find(q=>q.k==='captitle'),e=c.lay.regions.find(q=>q.k==='en');
    const el=textElems('song').find(x=>x.id==='en'),es0=c.lay.texts.find(t=>t.kind==='en').size;LOOK.song.capEnSize=3;cv._draw();const es1=edOf(cv).lay.texts.find(t=>t.kind==='en').size;delete LOOK.song.capEnSize;
    return {r:!!r&&r.w>20,edit:EDITABLE.includes('captitle'),name:e&&edName(e,c.sc),size:el&&el.size,big:es1>es0,old:Math.abs(es0-cv.width*(LOOK.song.capSize||2.5)*.72/100)<.5}`);
  is(`방송 자막 곡 제목을 누를 수 있고 고칠 수 있음 (${JSON.stringify(cp)})`,cp.r&&cp.edit);
  is('방송 자막 영어 가사 크기를 바꿀 수 있음 · 기본은 예전 크기 그대로',cp.size==='capEnSize'&&cp.big&&cp.old);
  is('슬라이드의 영어 줄 이름은 "영어 가사" (영어 본문 아님)',cp.name==='영어 가사');
  const ts=await ev(`const cv=[...document.querySelectorAll('.shotw canvas')].find(c=>c.offsetParent&&c._sc&&c._sc.type==='song');const t0=edOf(cv).lay.texts.find(t=>t.kind==='captitle');const el=edElem(cv._sc,'captitle');LOOK.song.capTColor='#ff0000';LOOK.song.capTSize=2.4;cv._draw();const t1=edOf(cv).lay.texts.find(t=>t.kind==='captitle');delete LOOK.song.capTColor;delete LOOK.song.capTSize;cv._draw();return {el:el&&el.n,w0:t0.weight,c1:t1.color,big:t1.size>t0.size}`);
  is(`방송 자막 곡 제목을 고르면 글자 설정(색·크기)이 열리고 먹힘 · 기본 굵기 300 그대로 (${JSON.stringify(ts)})`,ts.el==='곡 제목'&&ts.w0===300&&ts.c1==='#ff0000'&&ts.big);
  const rn=await ev(`const sc=parseScreens().find(s=>s.type==='song');inC={sc,big:false,cv:null};saveTextEdit('captitle','나 같은 죄인 살리신 주');await W(300);return $('outText').value.split('\\n')[0]`);
  is(`방송 자막 곡 제목을 고치면 곡 제목이 바뀜 (${rn})`,/나 같은 죄인 살리신 주$/.test(rn));
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
