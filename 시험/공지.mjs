// 공지 화면 시험: node 시험/공지.mjs  (크롬만 있으면 돼요. 실제 서버에는 붙지 않아요. SHOT=폴더 를 주면 화면을 찍어요)
// 마스터 공지(전체·고른 교회, 예약·끝나는 날·중요, 내리기·지우기) · 교회 화면 공지 띠·중요 창 · 읽기 전용 보기 12-30 잠금
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-notice-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
const vis=id=>`(()=>{const e=$('${id}');return !!e&&e.getClientRects().length>0})()`;
const load=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof afterLogin==='function'`);await z(800);};
const day=n=>new Date(Date.now()-n*864e5).toISOString();
// 가짜 서버: 부른 함수를 CALLS에 적고, window.R[함수 이름]의 답을 돌려줘요 (함수면 불러서)
const fake=(role='member')=>ev(`window.CALLS=[];window.R={};
  sb.rpc=async(f,a)=>{CALLS.push([f,a]);const r=R[f];const v=typeof r==='function'?r(a):r;return v===undefined?{data:null,error:null}:{data:v,error:null};};
  Object.defineProperty(sb,'functions',{configurable:true,value:{invoke:async()=>({data:R.__ai,error:null})}}); // sb.functions는 부를 때마다 새로 만들어져서 통째로 바꿔요
  window.daum={Postcode:function(o){this.embed=el=>{el.innerHTML='<button type="button" id="fakePick">고르기</button>';el.querySelector('button').onclick=()=>o.oncomplete({roadAddress:'서울 성동구 무학로 1',zonecode:'04701'});};}};
  me={id:'u1',name:'김목자',church:'c1',role:'${role}'};CHURCHES=[{id:'c1',name:'호감교회',my:'김목자'}];RU=null;hideGate();hideAdm();`);
// 가짜 공지 표: sb.from('notices')의 select·insert·update·delete를 NT에 해요
const fakeNT=()=>ev(`window.NT=[];sb.from=t=>{const q={op:'select',v:null,k:null,select(){return q;},order(){return q;},limit(){return q;},insert(v){q.op='insert';q.v=v;return q;},update(v){q.op='update';q.v=v;return q;},delete(){q.op='delete';return q;},eq(a,b){q.k=b;return q;},
  then(ok,no){let r={data:null,error:null};CALLS.push(['from:'+q.op,q.v]);if(R.ntErr)r={data:null,error:R.ntErr};else if(q.op==='select')r.data=JSON.parse(JSON.stringify(NT));else if(q.op==='insert')NT.unshift({id:'n'+(NT.length+1),created_at:new Date().toISOString(),body:'',important:false,ends_at:null,churches:null,...q.v});else if(q.op==='update')Object.assign(NT.find(x=>x.id===q.k),q.v);else NT=NT.filter(x=>x.id!==q.k);return Promise.resolve(r).then(ok,no);}};return q;};return 1`);
try{
  await load();await ev(`localStorage.clear()`);await load();
  const CS=[{id:'c1',name:'옥수교회',created_at:day(40),is_new:false,suspended_at:null,ai_month:0,ai_limit:0,ai_left:50,members:3,admins:1,member_limit:5,mb_limit:20,bytes:0,last_used:day(1)},
    {id:'c2',name:'새빛교회',created_at:day(10),is_new:false,suspended_at:null,ai_month:0,ai_limit:0,ai_left:50,members:2,admins:1,member_limit:5,mb_limit:20,bytes:0,last_used:day(1)},
    {id:'c3',name:'소망교회',created_at:day(30),is_new:false,suspended_at:day(2),ai_month:0,ai_limit:0,ai_left:50,members:2,admins:1,member_limit:5,mb_limit:20,bytes:0,last_used:day(9)}];
  const HOME={ai_month:0,ai_service:3000,ai_days:Array(14).fill(0),tokens:{},people:7,agreed:7,terms_ver:1,log:[],pay_new:0,pay_pending:0,db_bytes:1};
  await fake('admin');await fakeNT();await ev(`R.super_home=${JSON.stringify(HOME)};R.super_churches=${JSON.stringify(CS)};window.confirm=()=>true;me=null;await showAdm();await new Promise(r=>setTimeout(r,200));return 1`);
  // 1) 마스터 공지 화면
  is('왼쪽 메뉴에 공지 · 관리 홈에 공지 카드',await ev(`return !!document.querySelector('#admSide [data-p=notice]')&&!!document.querySelector('#admGrid [data-k=notice]')`));
  await ev(`admGo('notice');await new Promise(r=>setTimeout(r,300));return 1`);
  is('공지 화면: 쓰기 칸 · 받는 교회 전체 3곳 · 아직 없음',await ev(`return $('admT').textContent==='공지'&&!!$('antT')&&document.querySelector('[data-to=all]').textContent.includes('3곳')&&$('admOther').textContent.includes('아직 올린 공지가 없어요')`));
  await shot('1-notice.png');
  await ev(`$('antF').requestSubmit();await new Promise(r=>setTimeout(r,100));return 1`);
  is('제목이 없으면 안 올라감',await ev(`return $('antErr').textContent.includes('제목')&&!NT.length`));
  await ev(`$('antT').value='12월 31일 밤 점검';$('antB').value='밤 10시부터 11시까지\\n잠시 저장이 안 돼요';$('antF').requestSubmit();await new Promise(r=>setTimeout(r,300));return 1`);
  is('전체 공지 올림: 대상 전체 · 지금부터 · 끝 없음',await ev(`const n=NT[0];return NT.length===1&&n.title==='12월 31일 밤 점검'&&n.churches===null&&!n.important&&Math.abs(new Date(n.starts_at)-Date.now())<6e4&&n.ends_at===null`));
  is('목록에 보이는 중 · 전체 교회 · 쓰던 칸은 비워짐',await ev(`const li=document.querySelector('.antl li');return !!li&&li.textContent.includes('보이는 중')&&li.textContent.includes('전체 교회')&&$('antT').value===''`));
  // 고른 교회: 찾기 · 둘 고르기 · 중요 · 예약 · 끝나는 날
  await ev(`document.querySelector('[data-to=pick]').click();await new Promise(r=>setTimeout(r,100));$('antF').querySelector('#antT').value='새 기능 안내';$('antF').requestSubmit();await new Promise(r=>setTimeout(r,100));return 1`);
  is('고른 교회로 바꾸고 아무 교회도 안 고르면 안 올라감',await ev(`return $('antErr').textContent.includes('교회를 하나 이상')&&NT.length===1`));
  await ev(`const q=$('antQ');q.value='새빛';q.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,100));return 1`);
  is('교회 찾기: 새빛만 보이고 쓰던 제목은 그대로',await ev(`const l=[...document.querySelectorAll('.antcl label')].map(x=>x.textContent.trim());return l.length===1&&l[0]==='새빛교회'&&$('antT').value==='새 기능 안내'`));
  await ev(`document.querySelector('.antcl input').click();const q=$('antQ');q.value='';q.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,100));[...document.querySelectorAll('.antcl input')].find(i=>i.value==='c1').click();return 1`);
  is('쉬는 교회도 고를 수 있게 표시',await ev(`return [...document.querySelectorAll('.antcl label')].some(l=>l.textContent.includes('소망교회')&&l.textContent.includes('쉬는 중'))&&document.querySelector('[data-to=pick]').textContent.includes('2곳')`));
  const tmr=await ev(`const d=new Date(Date.now()+9*36e5+2*864e5).toISOString().slice(0,10),e=new Date(Date.now()+9*36e5+9*864e5).toISOString().slice(0,10);$('antS').value=d;$('antE').value=new Date(Date.now()+9*36e5+864e5).toISOString().slice(0,10);$('antF').requestSubmit();await new Promise(r=>setTimeout(r,100));const bad=$('antErr').textContent;$('antE').value=e;$('antImp').checked=true;$('antF').requestSubmit();await new Promise(r=>setTimeout(r,300));return [bad,d,e]`);
  is('끝나는 날이 시작보다 앞이면 안 올라감',tmr[0].includes('끝나는 날'));
  is('고른 교회 2곳 · 중요 · 모레부터(0시) · 끝나는 날 밤까지',await ev(`const n=NT[0];return NT.length===2&&n.title==='새 기능 안내'&&JSON.stringify(n.churches.slice().sort())==='["c1","c2"]'&&n.important&&n.starts_at===new Date('${tmr[1]}T00:00:00+09:00').toISOString()&&n.ends_at===new Date('${tmr[2]}T23:59:59+09:00').toISOString()`));
  is('목록: 예약 · 중요 · 2곳 교회 이름',await ev(`const li=document.querySelector('.antl li');return li.textContent.includes('예약')&&li.textContent.includes('중요')&&li.textContent.includes('2곳')&&li.textContent.includes('옥수교회')&&li.textContent.includes('새빛교회')&&!li.querySelector('[data-off]')`));
  await shot('2-notice-list.png');
  await ev(`document.querySelector('.antl [data-off]').click();await new Promise(r=>setTimeout(r,300));return 1`);
  is('내리기는 시작보다 앞으로 안 감 (시계가 늦은 컴퓨터)',await ev(`return NT.every(n=>!n.ends_at||n.ends_at>=n.starts_at)`));
  is('내리기: 끝나는 때가 지금 · 목록에 끝남',await ev(`const n=NT.find(x=>x.title==='12월 31일 밤 점검');return !!n.ends_at&&Math.abs(new Date(n.ends_at)-Date.now())<6e4&&[...document.querySelectorAll('.antl li')].some(l=>l.textContent.includes('끝남')&&l.textContent.includes('점검'))`));
  await ev(`window.confirm=()=>false;document.querySelector('.antl [data-del]').click();await new Promise(r=>setTimeout(r,200));return 1`);
  is('지우기에서 취소하면 그대로',await ev(`return NT.length===2`));
  await ev(`window.confirm=()=>true;document.querySelector('.antl [data-del]').click();await new Promise(r=>setTimeout(r,300));return 1`);
  is('지우기',await ev(`return NT.length===1&&document.querySelectorAll('.antl li').length===1`));
  await ev(`R.ntErr={code:'PGRST205',message:'Could not find the table public.notices in the schema cache'};await admNotice();return 1`);
  is('서버에 공지 표가 없으면 19단계 안내',await ev(`return $('admOther').textContent.includes('19단계')`));
  await ev(`R.ntErr=null;return 1`);
  // 2) 읽기 전용 보기: 12월 30일 전에는 잠김
  is('읽기 전용 보기는 12월 30일부터 (지금은 잠김)',await ev(`return VIEW_FROM===Date.parse('2026-12-30T00:00:00+09:00')&&(Date.now()>=VIEW_FROM||(viewStart({id:'c1',name:'옥수교회'}),true))&&!CALLS.some(c=>c[0]==='super_view_open')`));
  // 3) 교회 화면: 공지 띠 · 중요 창
  await fake('member');await ev(`R.my_notices=[{id:'a1',title:'점검 안내',body:'밤 10시\\n잠시 멈춰요',important:false,starts_at:new Date().toISOString()}];await startNotices();return 1`);
  is('교회 화면 아래에 공지 띠 · 제목 · 내용 첫 줄',await ev(`const b=$('noticeBar');return !b.hidden&&b.textContent.includes('점검 안내')&&b.textContent.includes('밤 10시')&&!b.textContent.includes('잠시 멈춰요')`));
  await ev(`$('termsBar').hidden=false;return 1`);
  is('약관 예고 띠와 겹치지 않게 위로 올림',await ev(`const a=$('noticeBar').getBoundingClientRect(),b=$('termsBar').getBoundingClientRect();return b.bottom<=a.top+1`));
  // 띠 위에 알림이 겹치고 띠가 단추를 가리던 것 (2026-12-02): 알림은 띠 위로, 페이지 끝까지 내리면 내용이 띠 위에서 끝나요
  //   화면 폭마다 띠 높이가 달라서(두 줄로 접힘) 여러 폭 · 띠 하나/둘 다 재요
  {const bad=[];for(const w of [1440,1280,1000,760,390])for(const both of [1,0]){
    await send('Emulation.setDeviceMetricsOverride',{width:w,height:w<500?844:800,deviceScaleFactor:1,mobile:w<500},S);await z(250);
    const r=await ev(`$('noticeBar').hidden=!${both};await new Promise(r=>setTimeout(r,150));toast('시험 알림',4000);await new Promise(r=>setTimeout(r,300));
      const bars=[$('noticeBar'),$('termsBar')].filter(b=>!b.hidden).map(b=>b.getBoundingClientRect()),top=()=>Math.min(...[$('noticeBar'),$('termsBar')].filter(b=>!b.hidden).map(b=>b.getBoundingClientRect().top));
      const t=$('toast').getBoundingClientRect(),t0=top();scrollTo(0,1e6);await new Promise(r=>setTimeout(r,100));const end=document.querySelector('.shell').getBoundingClientRect().bottom,t1=top();scrollTo(0,0);
      const over=bars.length===2&&bars[1].bottom>bars[0].top+1,out=bars.some(b=>b.left<0||b.right>innerWidth+1),tall=innerWidth>=1000&&bars.some(b=>b.height>70);
      return {ok:t.bottom<=t0-4&&end<=t1+1&&!over&&!out&&!tall,t:Math.round(t.bottom),t0:Math.round(t0),end:Math.round(end),t1:Math.round(t1),over,out,tall}`);
    if(!r.ok)bad.push(w+(both?'둘':'하나')+':'+JSON.stringify(r));}
   await send('Emulation.clearDeviceMetricsOverride',{},S);await ev(`$('noticeBar').hidden=false;return 1`);await z(300);
   is('띠가 떠 있으면 알림은 띠 위 · 맨 아래 내용도 띠에 안 가려짐 · 띠끼리 안 겹침 (폭 5가지)',!bad.length);if(bad.length)console.log('  ',bad.join('\n   '));}
  await shot('3-church-bar.png');
  await ev(`$('nbMore').click();await new Promise(r=>setTimeout(r,100));return 1`);
  is('자세히 → 가운데 창에 내용 전체',await ev(`return $('ntDlg').open&&$('ntB').textContent==='밤 10시\\n잠시 멈춰요'`));
  await ev(`$('ntOk').click();await new Promise(r=>setTimeout(r,100));$('termsBar').hidden=true;return 1`);
  is('확인하면 닫히고 이 브라우저에선 다시 안 뜸',await ev(`await startNotices();return !$('ntDlg').open&&$('noticeBar').hidden&&JSON.parse(localStorage.getItem('hogam_ntSeen')).includes('a1')`));
  await ev(`R.my_notices=[{id:'b1',title:'중요한 소식',body:'꼭 읽어 주세요',important:true,starts_at:new Date().toISOString()},{id:'b2',title:'두 번째',body:'',important:false,starts_at:new Date().toISOString()}];await startNotices();return 1`);
  is('중요 공지는 가운데 창으로 바로',await ev(`return $('ntDlg').open&&$('ntT').textContent==='중요한 소식'&&$('noticeBar').hidden`));
  await shot('4-church-important.png');
  await ev(`$('ntOk').click();await new Promise(r=>setTimeout(r,100));return 1`);
  is('확인하면 다음 공지가 띠로 · 내용 없으면 자세히 없음',await ev(`return !$('ntDlg').open&&!$('noticeBar').hidden&&$('nbT').textContent==='두 번째'&&$('nbMore').hidden`));
  await ev(`$('nbX').click();return 1`);
  is('닫기로 닫음',await ev(`return $('noticeBar').hidden&&JSON.parse(localStorage.getItem('hogam_ntSeen')).includes('b2')`));
  await ev(`R.my_notices=[{id:'c9',title:'다른 창이 열려 있을 때',body:'',important:true,starts_at:new Date().toISOString()}];$('newsDlg').showModal();await startNotices();return 1`);
  is('다른 창이 열려 있으면 중요 공지도 띠로 [중요]',await ev(`const r=!$('ntDlg').open&&!$('noticeBar').hidden&&$('nbT').textContent.startsWith('[중요]');$('newsDlg').close();return r`));
  await ev(`R.my_notices=[{id:'x1',title:'<img src=x onerror=window.XSS=1>',body:'<b>굵게</b>',important:true,starts_at:new Date().toISOString()}];await startNotices();await new Promise(r=>setTimeout(r,100));return 1`);
  is('공지 글은 글자로만 (HTML로 안 바뀜)',await ev(`const r=!window.XSS&&$('ntT').textContent.startsWith('<img')&&!$('ntB').querySelector('b');$('ntOk').click();return r`));
  await ev(`R.my_notices=null;CALLS.length=0;VIEW={id:'c1',name:'x',until:Date.now()+1e6};await startNotices();VIEW=null;return 1`);
  is('읽기 전용으로 보는 중에는 공지를 안 부름',await ev(`return !CALLS.some(c=>c[0]==='my_notices')`));
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
