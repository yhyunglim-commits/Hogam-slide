// 추천 이벤트 시험: node 시험/추천.mjs  (1분 안팎 · 크롬만 있으면 돼요. 실제 서버에는 붙지 않아요. SHOT=폴더 면 찍어요)
// ?ref=코드 기억 · 새 교회 만들 때 추천 코드 보냄 · 설정 '교회 추천 이벤트' 타일과 창 · 관리 홈 추천 카드 (2026-12-10 호감)
// 서버 쪽(보상 기준·빠지는 교회·두 번 안 줌)은 supabase/tests/church-ref.sql
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-ref-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const host=`http://127.0.0.1:${srv.address().port}`,base=host+'/index.html';
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
// 크롬이 답을 안 하면 끝없이 기다리지 않고 어디서 걸렸는지 알리고 멈춤
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method+' '+JSON.stringify(params).slice(0,300)));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
const S=(await send('Target.attachToTarget',{targetId:(await pages())[0].targetId,flatten:true})).result.sessionId;
for(const m of ['Runtime.enable','Page.enable'])await send(m,{},S);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},S);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=20000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`).catch(()=>0))return true;await z(150);}return false;};
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};
const shot=async f=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},S)).result.data,'base64'));};
const OPEN=Date.now()<Date.parse('2027-01-01T00:00:00+09:00');
const fake=()=>ev(`window.CALLS=[];window.REFD={ok:true,open:true,code:'AB12CD34',n:3,done:1};window.REFS=[{from:'광명교회',to:'새빛교회',at:new Date().toISOString(),done:null},{from:'광명교회',to:'한빛교회',at:new Date().toISOString(),done:new Date().toISOString()}];
  const q=d=>{const x={select:()=>x,eq:()=>x,order:()=>x,then:r=>r({data:d,error:null})};return x;};sb.from=()=>q([]);
  sb.rpc=async(f,a)=>{CALLS.push([f,a]);if(f==='is_super')return {data:false,error:null};if(f==='agreed')return {data:true,error:null};if(f==='agree_terms')return {data:{ok:true},error:null};
    if(f==='my_ref')return REFD==='missing'?{data:null,error:{code:'PGRST202'}}:{data:REFD,error:null};
    if(f==='super_referrals')return REFS==='missing'?{data:null,error:{code:'PGRST202'}}:{data:REFS,error:null};
    if(f==='super_home')return {data:{ai_month:1,ai_service:3000,ai_days:Array(14).fill(0),tokens:{},people:3,agreed:3,terms_ver:1,log:[]},error:null};
    if(f==='super_churches')return {data:[],error:null};
    if(f==='create_church')return {data:{ok:false,error:'(시험) 멈춤'},error:null};return {data:null,error:null};};
  window.daum={Postcode:function(o){this.embed=el=>{el.innerHTML='<button type="button" id="fakePick">고르기</button>';el.querySelector('button').onclick=()=>o.oncomplete({roadAddress:'서울 성동구 한림말5길 33-9',zonecode:'04700'});};}};
  window.U={id:'u1',user_metadata:{nickname:'카카오닉'},identities:[{provider:'kakao'}]};`);
const W=ms=>`await new Promise(r=>setTimeout(r,${ms}));`;
try{
  // 1) 추천 링크로 들어옴 → 기억하고 주소창에서 지움
  await send('Page.navigate',{url:base+'?ref=ab12cd34'},S);await until(`document.readyState==='complete'&&typeof afterLogin==='function'`);await z(1200);
  is('추천 링크 코드를 대문자로 기억하고 주소창에서 지움',await ev(`return store.get('refCode',null)==='AB12CD34'&&!location.search.includes('ref')`));
  await fake();await ev(`await afterLogin(U);$('pkFree').click();${W(200)}`);
  is(OPEN?'무료 시작 화면에 추천 코드 칸 · 미리 채워짐':'이벤트가 끝나면 추천 코드 칸 숨김',await ev(`const l=$('gfRefL');return ${OPEN}?(!l.hidden&&l.getClientRects().length>0&&$('gfRef').value==='AB12CD34'):l.hidden`));
  await shot('1-free.png');
  await ev(`$('gfChurch').value='새빛교회';$('gfAddr').querySelector('[data-find]').click();${W(200)}$('fakePick').click();${W(200)}$('gfAgree').querySelector('[data-all]').click();$('gfRef').value='ab1';CALLS=[];$('gfGo').click();${W(300)}`);
  if(OPEN)is('추천 코드 모양이 틀리면 막고 서버를 안 부름',await ev(`return $('gfErr').textContent.includes('추천 코드')&&!CALLS.some(c=>c[0]==='create_church')`));
  await ev(`$('gfRef').value='ab12cd34';CALLS=[];$('gfGo').click();${W(400)}`);
  is(OPEN?'교회를 만들 때 추천 코드를 같이 보냄':'끝나면 추천 코드 안 보냄',await ev(`const c=CALLS.find(c=>c[0]==='create_church');return !!c&&(${OPEN}?c[1].p_info.ref==='AB12CD34':!('ref' in c[1].p_info))&&c[1].p_info.road==='서울 성동구 한림말5길 33-9'`));
  await ev(`$('gfRef').value='';CALLS=[];$('gfGo').click();${W(400)}`);
  is('코드 칸을 비우면 추천 없이 만듦',await ev(`const c=CALLS.find(c=>c[0]==='create_church');return !!c&&!('ref' in c[1].p_info)`));
  // 2) 설정: 교회 추천 이벤트
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof openSet==='function'`);await z(1200);await fake();
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'c1',role:'admin'};CHURCHES=[{id:'c1',name:'광명교회',my:'김목자'}];REFD='missing';openSet();${W(300)}`);
  is('서버에 아직 없으면 추천 타일 안 보임',await ev(`return $('openRef').hidden`));
  await ev(`$('setClose').click();REFD={ok:false};openSet();${W(300)}`);
  is('빠지는 교회(서버가 ok:false)면 안 보임',await ev(`return $('openRef').hidden`));
  await ev(`$('setClose').click();REFD={ok:true,open:true,code:'AB12CD34',n:3,done:1};openSet();${W(300)}`);
  is(OPEN?'이벤트 중이면 설정에 추천 타일':'끝나면 타일 안 보임',await ev(`return $('openRef').hidden===!${OPEN}`));
  if(OPEN){await ev(`$('openRef').click();${W(300)}`);
    is('추천 창: 링크 · 3곳 · 받은 AI 10번 · 기다리는 곳 2곳',await ev(`return $('refDlg').open&&$('refLink').value.endsWith('/index.html?ref=AB12CD34')&&$('refNum').textContent.replace(/\\s+/g,' ').includes('3곳')&&$('refNum').textContent.includes('10번')&&$('refNum').textContent.includes('기다리는 곳 2곳')`));
    is('창에 이벤트 조건(12월 31일 · AI 10번 · 실제로 쓰기)',await ev(`const t=$('refDlg').textContent;return t.includes('12월 31일')&&t.includes('AI 10번')&&t.includes('실제로 쓰기')`));
    await shot('2-ref.png');
    await ev(`$('refX').click()`);is('닫기',await ev(`return !$('refDlg').open`));
    await ev(`me={...me,role:'viewer'};$('setClose').click();CALLS=[];openSet();${W(300)}`);
    is('읽기 전용(호감이 보는 중)에는 서버를 안 부르고 타일 숨김',await ev(`return $('openRef').hidden&&!CALLS.some(c=>c[0]==='my_ref')`));}
  // 3) 관리 홈 카드
  await ev(`$('setClose').click();me=null;await showAdm();${W(300)}`);
  is('관리 홈에 추천 이벤트 카드: 지급 1 / 2곳',await ev(`const c=document.querySelector('#admGrid [data-k=ref]');return !!c&&c.textContent.includes('지급 1 / 2곳')`));
  await ev(`document.querySelector('#admGrid [data-k=ref] .aopen').click();${W(200)}`);
  is('카드를 열면 누가 누구를 추천했는지 목록',await ev(`const t=$('admOther').textContent;return t.includes('광명교회 → 새빛교회')&&t.includes('기다리는 중')&&t.includes('지급')`));
  await shot('3-adm.png');
  await ev(`REFS='missing';document.querySelector('#admSide [data-p=home]').click();await showAdm();${W(200)}`);
  is('서버에 아직 없으면 카드 없음 (다른 카드는 그대로)',await ev(`return !document.querySelector('#admGrid [data-k=ref]')&&!!document.querySelector('#admGrid [data-k=pay]')`));
  is('코드 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);
