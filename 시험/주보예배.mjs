// 주보 예배 나누기 시험: node 시험/주보예배.mjs  (30초 안팎)
// 주보에 예배가 둘 이상이면 고르기(하나 · 모두) · 모두면 예배마다 새 예배 · 하나뿐이면 예전 그대로 (2026-12-05 호감)import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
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
  // AI 답을 흉내 내요 (실제 AI는 안 불러요)
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));window.FAKE=null;aiOut=async()=>false;askJSON=async()=>JSON.parse(JSON.stringify(FAKE));
    window.READ=async v=>{FAKE=v;closeConti();openConti();setContiMode('paste');$('contiIn').value='주보 글';contiReady();document.querySelector('#contiPasteP [data-read],[data-read]:not([disabled])')?.click();await W(400);return 1;};
    window.CH2={services:[{name:'1부 예배',items:[{t:'notice',text:'일부 기도\\n김일부'},{t:'song',title:'첫째 곡'}]},{name:'2부 예배',items:[{t:'notice',text:'이부 기도\\n박이부'},{t:'song',title:'둘째 곡'},{t:'notice',text:'이부 축도'}]}]};
    SESS=[];curSess=null;saveSession();return 1`);
  await ev(`await READ(CH2);return 1`);
  const a=await ev(`const b=[...document.querySelectorAll('#contiSvc [data-sv]')];return [!$('contiSvc').hidden,b.map(x=>x.getAttribute('aria-pressed')).join(','),$('contiList').querySelectorAll('li:not(.csh)').length,$('contiStep2').hidden]`);
  is(`예배 2개 찾으면 고르는 줄이 보이고 1부가 먼저 (${JSON.stringify(a)})`,a[0]&&a[1]==='true,false,false'&&a[2]===2&&!a[3]);
  is('2부를 누르면 2부 항목 3개',await ev(`document.querySelector('#contiSvc [data-sv="1"]').click();return $('contiList').querySelectorAll('li:not(.csh)').length===3`));
  is('모두를 누르면 예배 이름 머리 2개 · 항목 5개 · "새 예배로 시작" 숨김',await ev(`document.querySelector('#contiSvc [data-sv="-1"]').click();return $('contiList').querySelectorAll('li.csh').length===2&&$('contiList').querySelectorAll('li:not(.csh)').length===5&&!$('contiNewL').offsetParent&&$('contiApply').textContent==='예배 2개 만들기'`));
  is('모두에서 고친 글이 그 예배에 남음',await ev(`const el=$('contiList').querySelectorAll('[data-ce]')[2];el.value='이부 기도 · 최이부';el.onchange();document.querySelector('#contiSvc [data-sv="1"]').click();const ok=$('contiList').querySelectorAll('[data-ce]')[0].value.includes('최이부');document.querySelector('#contiSvc [data-sv="-1"]').click();return ok`));
  const n0=await ev(`return SESS.length`);
  await ev(`$('contiApply').click();await W(800);return 1`);
  const r=await ev(`const ss=SESS.filter(x=>/1부|2부/.test(x.name));return [SESS.length,ss.map(x=>x.name),ss.map(x=>/일부 기도/.test(x.text)+'/'+/이부 기도/.test(x.text)+'/'+/최이부/.test(x.text)),curS()?.name,new Set(SESS.map(x=>x.id)).size===SESS.length,$('contibox').classList.contains('on')]`);
  is(`모두 넣기: 예배 2개가 따로 생기고 이름 뒤에 1부·2부 (${JSON.stringify(r[1])})`,r[1].length===2&&r[1].some(x=>/ 1부$/.test(x))&&r[1].some(x=>/ 2부$/.test(x)));
  is(`각 예배에 그 예배 순서만 들어감 (${JSON.stringify(r[2])})`,r[1].every((x,i)=>/1부$/.test(x)?r[2][i]==='true/false/false':r[2][i]==='false/true/true'));
  is(`넣은 뒤 1부 예배가 열려 있고 예배 번호가 겹치지 않음 (지금 ${r[3]})`,/1부$/.test(r[3]||'')&&r[4]&&!r[5]);
  // 하나만 고르면 지금 예배에 넣어요 (예전과 같음)
  const one=await ev(`const before=SESS.length,id=curSess;await READ(CH2);document.querySelector('#contiSvc [data-sv="1"]').click();$('contiNew').checked=false;$('contiApply').click();await W(500);return [SESS.length-before,curSess===id,/이부 축도/.test(combinedText()+JSON.stringify(INFO))]`);
  is(`2부만 고르고 "새 예배로 시작"을 끄면 지금 예배에 넣음 (${JSON.stringify(one)})`,one[0]===0&&one[1]&&one[2]);
  const nw=await ev(`await READ(CH2);document.querySelector('#contiSvc [data-sv="1"]').click();$('contiNew').checked=true;$('contiApply').click();await W(500);return curS()?.name`);
  is(`2부만 + "새 예배로 시작"이면 이름 뒤에 2부 (${nw})`,/ 2부$/.test(nw||''));
  // 예배가 하나뿐인 주보·services 하나짜리 답은 고르는 줄 없이 예전 그대로
  is('예배 하나(items)면 고르는 줄 없음 · 단추는 넣기',await ev(`await READ({items:[{t:'notice',text:'환영'}]});return $('contiSvc').hidden&&$('contiApply').textContent==='넣기'&&$('contiList').querySelectorAll('li').length===1`));
  is('services가 하나뿐이어도 고르는 줄 없음',await ev(`await READ({services:[{name:'주일 예배',items:[{t:'notice',text:'환영'},{t:'notice',text:'축도'}]}]});return $('contiSvc').hidden&&$('contiList').querySelectorAll('li').length===2`));
  is('양식에 적기로 가면 앞에서 찾은 예배 줄이 남지 않음',await ev(`await READ(CH2);$('contiBack').click();setContiMode('form');await W(200);const i=document.querySelector('#contiFormP input[type=text], #contiFormP input');if(i){i.value='표지 이름';i.dispatchEvent(new Event('input',{bubbles:true}));}$('cfNext').click();await W(200);return $('contiSvc').hidden||$('contiStep2').hidden`));
  is('AI에게 예배마다 나눠 달라고 함',await ev(`return contiPrompt('x').includes('"services"')&&!contiPrompt('x').includes('주일 낮 예배 하나만')`));
  if(SHOT){await ev(`await READ(CH2);document.querySelector('#contiSvc [data-sv="-1"]').click();return 1`);await shot('주보예배.png',S);}
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
