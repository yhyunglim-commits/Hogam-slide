// 성경 약어 한 줄 시험: node 시험/성경약어.mjs  (30초 안팎 · 실제 서버에는 붙지 않아요)
// 본문 이름 칸에 「요3:16-18」 쓰고 Enter → 이름이 풀리고 개역한글 본문이 바로 · 쉼표로 여럿이면 참고 구절로 · 다 쓴 이름은 예전처럼 (2026-12-08 호감)
// 다른 크롬을 쓰려면 CHROME=크롬경로 를 앞에 붙여요
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-ref-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};
const SHOT=process.env.SHOT,shot=async(f,s=S)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
const type=async v=>{await ev(`$('wRef').focus();$('wRef').value=${JSON.stringify(v)};$('wRef').dispatchEvent(new Event('input'));return 1`);for(const t of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type:t,key:'Enter',code:'Enter',windowsVirtualKeyCode:13},S);await z(900);};
const W=()=>ev(`return $('wordText').value`),Q=()=>ev(`return $('quoteText').value`);
try{
  await send('Page.navigate',{url:base},S);await z(1500);await ev(`sessionStorage.setItem('cj_church','test-church')`);await send('Page.reload',{},S);
  await until(`document.readyState==='complete'&&typeof refsOf==='function'&&LOOK`);await z(1200);
  await ev(`$('gate').classList.remove('on');setPage('word');return 1`);await z(500);
  // 0. 읽기
  is('줄임말을 읽음 (요3:16-18 · 시23:1 · 롬 8:28 · 고전13:4)',await ev(`const a=refsOf('요3:16-18, 시23:1, 롬 8:28, 고전13:4');return a.length===4&&a[0].book==='요한복음'&&a[0].v2===18&&a[1].book==='시편'&&a[2].book==='로마서'&&a[3].book==='고린도전서'&&a.every(r=>r.short)`));
  is('앞 책·장을 이어 씀 (요3:16, 18)',await ev(`const a=refsOf('요3:16, 18');return a[1].book==='요한복음'&&a[1].ch===3&&a[1].v1===18`));
  is('다 쓴 이름은 줄임말이 아님',await ev(`return refsOf('요한복음 3:16')[0].short===false`));
  // 1. 빈 칸에 줄여 쓰고 Enter
  await type('요3:16-18');
  is('이름이 「요한복음 3장 16-18절」로 풀림',await ev(`return $('wRef').value==='요한복음 3장 16-18절'`));
  let w=await W();is('개역한글 본문이 바로 들어감 (16~18절)',w.includes('하나님이 세상을 이처럼 사랑하사')&&/(^|\n)18 /.test(w)&&!/(^|\n)19 /.test(w));
  await shot('rf-1.png');
  // 2. 쉼표로 여럿 → 둘째부터 참고 구절
  await ev(`wNewTab('w');return 1`);await z(300);await type('시23:1, 롬 8:28');
  let q=await Q();w=await W();
  is('첫째는 설교 본문(시편 23편 1절)',w.includes('여호와는 나의 목자시니'));
  is('둘째는 참고 구절(로마서 8장 28절)',q.includes('로마서 8장 28절')&&q.includes('합력하여'));
  is('다 넣은 뒤 첫째 칸을 보여 줌',await ev(`return $('wRef').value==='시편 23장 1절'`));
  await shot('rf-2.png');
  // 3. 글이 있는 칸 → 물어봄
  await type('요1:1');
  is('글이 있으면 바꿀지 물어봄',await ev(`return !$('wAsk').hidden&&$('wAskT').textContent.includes('개역한글 본문으로 바꿀까요')`));
  await ev(`$('wAskY').click();return 1`);await z(800);
  is('예를 누르면 바뀜 (요한복음 1장 1절)',(await W()).includes('태초에 말씀이 계시니라')&&await ev(`return $('wRef').value==='요한복음 1장 1절'`));
  // 4. 다 쓴 이름은 예전처럼 이름만
  const before=await W();await ev(`wNewTab('w');return 1`);await z(300);await type('에베소서 2:10');
  is('다 쓴 이름 + Enter는 이름만 (본문을 넣지 않음)',(await W())===before);
  // 5. 없는 장
  await ev(`wNewTab('w');return 1`);await z(300);await type('요99:1');
  is('없는 장이면 못 찾았다고 알림',await ev(`return [...document.querySelectorAll('.toast')].some(t=>t.textContent.includes('찾지 못했어요'))`));
  is('화면 오류 없음',!errs.filter(e=>!/Failed to fetch|NetworkError|example\.invalid|ERR_|WebSocket/.test(e)).length);if(errs.length)console.log('  오류:',errs.slice(0,4));
}catch(e){bad++;console.log('멈춤:',e.message);}
console.log(`\n통과 ${ok} · 실패 ${bad}`);
ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);
