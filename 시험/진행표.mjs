// 진행표 시험: node 시험/진행표.mjs  (30초 안팎 · 실제 서버에는 붙지 않아요)
// 무대 화면 → 진행표: 예배 순서 전체 · 같은 순서 여러 장은 한 줄 · 지금 순서에 불 · 다음 표시 · 저절로 따라 내려감 · 새로고침해도 진행표로 (2026-12-08 호감)
// 다른 크롬을 쓰려면 CHROME=크롬경로 를 앞에 붙여요
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-plan-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
// 가짜 송출 상태: 12개 순서, 찬양은 여러 장
const G=['주일 2부 예배','예배로 부름','나 같은 죄인 살리신','은혜','사도신경','대표기도','요한복음 3:16-18','이처럼 사랑하사','주님 다시 오실 때까지','교회 소식','봉헌','축도'];
const T=['표지','순서','찬양 1','찬양 2','고백문','순서','설교 본문','설교 제목','찬양 3','광고','순서','순서'];
const N=[1,1,4,3,2,1,2,1,4,2,1,1];
const list=[];N.forEach((n,g)=>{for(let k=0;k<n;k++)list.push(['g'+g+':'+k,'h'+g+k,g]);});
const state=i=>JSON.stringify({src:'pc1',on:true,seq:Date.now()*100+i,off:false,open:true,name:'12월 13일 주일예배',i,n:list.length,black:false,clear:false,list,groups:G,tags:T,alib:[],alert:null,cur:{t:G[list[i][2]],img:'',h:list[i][1],say:'온 백성 찬송 드리고\n저 천사여 찬송하세'},next:{t:G[list[i+1]?.[2]]||'',img:'',h:'x',say:''}});
try{
  await send('Page.navigate',{url:base},S);await z(1500);await ev(`sessionStorage.setItem('cj_church','test-church')`);await send('Page.reload',{},S);
  await until(`document.readyState==='complete'&&typeof stPlanSet==='function'&&LOOK`);await z(1200);
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'test-church',role:'admin'};rmOpen();await new Promise(r=>setTimeout(r,400));stSet(true);rmGot(${state(3)});return 1`);await z(300);
  is('무대 화면에 진행표 단추',await ev(`return stOn()&&!$('stPlanB').hidden&&$('stPlanB').getAttribute('aria-pressed')==='false'`));
  await ev(`$('stPlanB').click();return 1`);await z(500);
  const rows=await ev(`return [...$('stPlan').children].map(li=>li.className+'|'+li.textContent)`);
  is('예배 순서 12줄 (같은 곡 여러 장은 한 줄)',rows.length===12);
  is('지금 순서(나 같은 죄인 · 2/4장)에 불',rows[2].startsWith('now|')&&rows[2].includes('나 같은 죄인')&&rows[2].includes('2 / 4장'));
  is('지나간 순서는 흐리게 · 다음 순서에 "다음"',rows[0].startsWith('done')&&rows[1].startsWith('done')&&rows[3].startsWith('next')&&rows[3].includes('다음'));
  is('지금 글·다음 글 대신 진행표만',await ev(`return getComputedStyle(document.querySelector('.stnow')).display==='none'&&!$('stPlan').hidden`));
  await shot('pl-1-1440.png');
  await ev(`rmGot(${state(16)});return 1`);await z(900);
  is('넘기면 따라감 (찬양 3)',await ev(`const n=$('stPlan').querySelector('.now');return n&&n.textContent.includes('주님 다시 오실 때까지')&&n.textContent.includes('2 / 4장')`));
  is('지금 순서가 보이게 저절로 내려감',await ev(`const n=$('stPlan').querySelector('.now').getBoundingClientRect(),b=$('stPlan').getBoundingClientRect();return n.top>=b.top&&n.bottom<=b.bottom`));
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true},S);await z(600);await ev(`stPlanSig='';stDraw();return 1`);await z(700);
  is('폰에서도 글자가 칸 밖으로 안 넘침',await ev(`for(const li of $('stPlan').children){const r=li.getBoundingClientRect();for(const c of li.children){const q=c.getBoundingClientRect();if(q.width&&(q.right>r.right+1||q.left<r.left-1))return false;}}return document.documentElement.scrollWidth<=innerWidth`));
  await shot('pl-2-390.png');
  await send('Page.reload',{},S);await until(`document.readyState==='complete'&&typeof stPlanSet==='function'`);await z(1200);
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'test-church',role:'admin'};rmOpen();await new Promise(r=>setTimeout(r,400));stSet(true);rmGot(${state(0)});return 1`);await z(400);
  is('새로고침해도 진행표로 열림',await ev(`return stPlanOn()&&$('stPlan').children.length===12`));
  await ev(`$('stPlanB').click();return 1`);is('다시 누르면 지금 글 화면으로',await ev(`return !stPlanOn()&&getComputedStyle(document.querySelector('.stnow')).display!=='none'`));
  is('화면 오류 없음',!errs.filter(e=>!/Failed to fetch|NetworkError|example\.invalid|ERR_|WebSocket/.test(e)).length);if(errs.length)console.log('  오류:',errs.slice(0,4));
}catch(e){bad++;console.log('멈춤:',e.message);}
console.log(`\n통과 ${ok} · 실패 ${bad}`);
ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);
