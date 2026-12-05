// 로비 화면 시험: node 시험/로비.mjs  (40초 안팎)
// 광고 장들만 몇 초마다 넘김 · 새 창 / #lobby로 이 화면 가득 · 광고 없으면 안내 · 닫기 (2026-12-05 호감)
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
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:860,deviceScaleFactor:1,mobile:false},S);
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));INFO=[];const n=newInfo('notice');n.body='대표기도\\n김은혜';INFO.push(n);
    const a=newInfo('ad');a.title='교회 소식';a.body='첫 광고 · 새가족 환영회';INFO.push(a);const b=newInfo('ad');b.title='행사';b.body='여름 수련회 등록';INFO.push(b);saveInfo();setPage('slides');await W(800);return 1`);
  is('미리보기 위에 로비 화면 단추',await ev(`return !!$('lbOpen').offsetParent`));
  const N=await ev(`return lbList().length`);is(`광고 장만 고름 (안내 화면은 빠짐 · ${N}장)`,N===2&&await ev(`return lbList().every(x=>x.sc.ik==='ad')`));
  await ev(`store.set('lobbySec',5);$('lbOpen').click();return 1`);
  is('새 창이 열리고 광고가 그려짐',await until(`lbHost&&!lbHost.here&&lbCur&&(()=>{const c=lbCur.cv,d=c.getContext('2d').getImageData(0,0,1920,1080).data;let n=0;for(let i=0;i<d.length;i+=4000)if(d[i]+d[i+1]+d[i+2]>30)n++;return n>20;})()`,15000));
  is('로비 창 아래 띠: 광고 2장 · 간격 5초',await ev(`const r=lbHost.root;return r.querySelector('.lcnt').textContent==='광고 2장'&&r.querySelector('select').value==='5'`));
  const i0=await ev(`return lbCur.i`);await z(5600);
  is('5초 뒤 다음 광고로 넘어감',await ev(`return lbCur.i`)===(i0+1)%2);
  is('시간은 로비 창 쪽 시계로 잼 (편집 창이 뒤로 가도 안 느려짐)',await ev(`return lbHost.win!==window`));
  is('광고를 고치면 다음 장부터 바로 반영',await ev(`INFO[2].body='여름 수련회 등록 · 마감 12월 20일';saveInfo();lbStep(true);await W(200);return lbList()[lbCur.i].sc.lines.join(' ').includes('마감')||lbList().some(x=>x.sc.lines.join(' ').includes('마감'))`));
  is('목록에 없는 간격(3초)이 저장돼 있으면 8초로',await ev(`store.set('lobbySec',3);return lbSec()===8`));
  is('간격을 바꾸면 기억함',await ev(`const s=lbHost.root.querySelector('select');s.value='10';s.onchange();return store.get('lobbySec')===10`));
  is('광고를 다 빼면 안내가 나옴',await ev(`const keep=INFO;INFO=INFO.filter(x=>x.k!=='ad');saveInfo();await lbStep(true);const ok=lbHost.msg.textContent.includes('보여 줄 광고가 없어요')&&!lbHost.cv.some(c=>c.classList.contains('on'));INFO=keep;saveInfo();await lbStep(true);return ok`));
  is('닫기를 누르면 창이 닫힘',await ev(`const w=lbHost.win;lbHost.root.querySelector('[data-x]').click();await W(300);return !lbHost&&w.closed`));
  // 다른 기기: #lobby로 열면 이 화면 가득
  is('#lobby: 이 화면 가득 로비 화면',await ev(`lbHere();await W(1500);const r=document.querySelector('.lbroot.here');if(!r)return false;const b=r.getBoundingClientRect();return b.width===innerWidth&&b.height===innerHeight&&!!lbCur&&getComputedStyle(r).zIndex==='90'`));
  if(SHOT)await shot('로비.png',S);
  is('잠시 가만두면 아래 띠와 마우스가 숨음',await ev(`await W(2800);return document.querySelector('.lbroot.here').classList.contains('idle')`));
  await key('Escape');is('Esc로 닫힘',await ev(`await W(200);return !document.querySelector('.lbroot')&&!lbHost`));
  is('읽기 전용 보기에서는 못 엶',await ev(`VIEW={id:'x'};lbOpen();const r=!lbHost;VIEW=null;return r`));
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
