// 가입 시험: node 시험/가입.mjs  (크롬만 있으면 돼요. 실제 서버에는 붙지 않아요. SHOT=폴더 를 주면 화면을 찍어요)
// 초대 코드 없이 온 사람의 '무료로 시작 / 초대 코드' 고르기, 약관 동의, 이미 쓰던 사람의 동의 창
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-join-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
// 가짜 서버: 부른 함수를 CALLS에 적고, 정해 둔 답을 돌려줘요
const fake=(o={})=>ev(`window.CALLS=[];window.MS=${JSON.stringify(o.ms||[])};window.AGREED=${JSON.stringify(o.agreed??false)};window.OUT=0;
  const q=d=>{const x={select:()=>x,eq:()=>x,order:()=>x,then:r=>r({data:d,error:null})};return x;};
  sb.from=t=>q(t==='members'?MS:t==='churches'?[{id:'c1',name:'옛교회'}]:[]);
  window.TAKEN=false;window.ROADQ=[];
  sb.rpc=async(f,a)=>{if(f==='is_super')return {data:false,error:null};if(f==='ref_state')return {data:null,error:null};
    if(f==='road_taken'){ROADQ.push(a.p_road);return TAKEN==='missing'?{data:null,error:{code:'PGRST202'}}:{data:TAKEN,error:null};}CALLS.push([f,a]);
    if(f==='agreed')return AGREED==='missing'?{data:null,error:{code:'PGRST202'}}:{data:AGREED,error:null};
    if(f==='agree_terms')return {data:{ok:a.p_ver===1},error:null};
    if(f==='create_church'||f==='join_church')return {data:{ok:false,error:'(시험) 멈춤'},error:null};
    return {data:null,error:null};};
  sb.auth.signOut=async()=>{OUT++;return {error:null};};
  window.daum={Postcode:function(o){this.embed=el=>{el.innerHTML='<button type="button" id="fakePick">고르기</button>';el.querySelector('button').onclick=()=>o.oncomplete({roadAddress:'서울 성동구 한림말5길 33-9',zonecode:'04700'});};}};
  if(${JSON.stringify(!!(o.ms||[]).length)})CH='c1';window.U={id:'u1',user_metadata:{nickname:'카카오닉'},identities:[{provider:'kakao'}]};`);
const vis=id=>`(()=>{const e=$('${id}');return !!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'})()`;
const calls=()=>ev(`return CALLS.map(c=>c[0]).filter(f=>f!=='is_super').join(',')`);
try{
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof afterLogin==='function'`);await z(1200);
  // 1) 교회도 초대 링크도 없는 사람 → 고르기
  await fake();await ev(`await afterLogin(U)`);
  is('초대 코드 없이 오면 고르기 화면',await ev(`return ${vis('gPick')}&&!${vis('gStart')}&&!${vis('gJoin')}&&!${vis('gFree')}`));
  is('고르기 화면에서는 노트북 소개가 숨음',await ev(`return !${vis('gvl')}`));
  is('카드 두 장이 나란히 (넓은 화면)',await ev(`const a=$('pkFree').getBoundingClientRect(),b=$('pkCode').getBoundingClientRect();return Math.abs(a.top-b.top)<2&&a.right<=b.left&&Math.abs(a.height-b.height)<2`));
  is('무료 카드에 한도 세 가지',await ev(`const t=$('pkFree').textContent;return t.includes('무료')&&t.includes('처음 50번')&&t.includes('5명')&&t.includes('20MB')`));
  await shot('1-pick.png');
  // 2) 무료로 시작
  await ev(`$('pkFree').click()`);
  is('무료 카드를 누르면 무료 시작 화면',await ev(`return ${vis('gFree')}&&!${vis('gPick')}`));
  is('내 이름에 카카오 닉네임이 미리 들어감',await ev(`return $('gfName').value==='카카오닉'`));
  is('약관 링크 두 개는 새 창으로',await ev(`const a=[...$('gfAgree').querySelectorAll('a')];return a.length===2&&a[0].getAttribute('href')==='terms.html'&&a[1].getAttribute('href')==='privacy.html'&&a.every(x=>x.target==='_blank')`));
  for(const f of ['terms.html','privacy.html'])is(f+' 이 열림',(await fetch(host+'/'+f)).status===200);
  // 약관 2판 예고 (2026-11-29 알림 → 12-30 시행). 시행일이 지나면 띠는 안 떠야 해요
  {const t2=await (await fetch(host+'/terms2.html')).text(),p2=await (await fetch(host+'/privacy2.html')).text();
   is('약관·개인정보 2판: 시행일 12월 30일 · 운영자가 연 기록은 관리자가 요청하면 알림 · 용량 신청·연 기록 보관',t2.includes('시행일 2026년 12월 30일')&&p2.includes('시행일 2026년 12월 30일')&&!/관리자는 이 기록을 볼|관리자가 볼 수 있어요/.test(t2+p2)&&t2.includes('요청하면 언제 열었는지 알려')&&p2.includes('용량 추가를 신청할 때')&&p2.includes('읽기 전용으로 연 기록: 1년')&&!t2.includes('○')&&!p2.includes('○')&&!t2.includes('현금영수증'));
   const before=await ev(`return Date.now()<Date.parse('2026-12-30T00:00:00+09:00')`);
   is('2판 예고 띠: 시행일 전엔 뜨고 2판 두 문서로 이어짐',await ev(`const b=$('termsBar'),a=[...b.querySelectorAll('a')].map(x=>x.getAttribute('href'));return b.hidden===!${before}&&a.join()==='terms2.html,privacy2.html'&&b.textContent.includes('12월 30일')`));
   is('2판 예고 띠: 닫으면 사라지고 이 기기에선 다시 안 뜸',await ev(`$('termsBarX').click();return $('termsBar').hidden&&localStorage.getItem('hogam_terms2Seen')==='1'`));}
  await ev(`$('gfChurch').value='호감교회';$('gfGo').click();await new Promise(r=>setTimeout(r,300))`);
  is('주소를 안 고르면 막고 서버를 안 부름',await ev(`return $('gfErr').textContent.includes('주소')`)&&(await calls())==='');
  is('주소 칸은 처음엔 단추만 (검색 칸 닫힘)',await ev(`return !$('gfAddr').querySelector('[data-pick]').getClientRects().length&&$('gfAddr').querySelector('[data-find]').textContent==='주소 찾기'`));
  await ev(`$('gfAddr').querySelector('[data-find]').click();await new Promise(r=>setTimeout(r,200))`);
  is('주소 찾기 → 우편번호 검색이 칸 아래에 열림',await ev(`return !!$('gfAddr').querySelector('[data-pick]').getClientRects().length&&!!$('fakePick')`));
  await shot('2a-addr.png');
  await ev(`$('fakePick').click();await new Promise(r=>setTimeout(r,100))`);
  is('고르면 도로명 주소·우편번호가 들어가고 검색 칸이 닫히고 상세 주소로',await ev(`const b=$('gfAddr');return b.querySelector('[data-road]').value==='서울 성동구 한림말5길 33-9'&&b.dataset.zip==='04700'&&b.querySelector('[data-pick]').hidden&&document.activeElement===b.querySelector('[data-detail]')`));
  const taken=`$('gfAddr').querySelector('[data-taken]')`;
  is('처음 주소면 같은 주소 안내 없음 (서버에 고른 주소로 물어봄)',await ev(`await new Promise(r=>setTimeout(r,100));return ${taken}.hidden&&ROADQ.join()==='서울 성동구 한림말5길 33-9'`));
  await ev(`TAKEN=true;$('gfAddr').querySelector('[data-find]').click();await new Promise(r=>setTimeout(r,200));$('fakePick').click();await new Promise(r=>setTimeout(r,200))`);
  is('같은 주소 교회가 있으면 주소 아래 안내 (초대 링크 · 무료 50번 없음, 교회 이름은 안 보임)',await ev(`const t=${taken};return !t.hidden&&t.getClientRects().length>0&&t.textContent.includes('초대 링크')&&t.textContent.includes('50번')&&!t.textContent.includes('옛교회')`));
  await shot('2b-taken.png');
  await ev(`TAKEN='missing';$('gfAddr').querySelector('[data-find]').click();await new Promise(r=>setTimeout(r,200));$('fakePick').click();await new Promise(r=>setTimeout(r,200))`);
  is('서버에 함수가 아직 없으면 안내 없이 그대로 만들 수 있음',await ev(`return ${taken}.hidden`));
  await ev(`TAKEN=false`);
  await ev(`const b=$('gfAddr');b.querySelector('[data-detail]').value=' 2층 ';b.querySelector('details').open=true;b.querySelector('[data-phone]').value='02-가나';$('gfGo').click();await new Promise(r=>setTimeout(r,200))`);
  is('전화번호가 이상하면 막음',await ev(`return $('gfErr').textContent.includes('전화번호')`)&&(await calls())==='');
  await ev(`$('gfAddr').querySelector('[data-phone]').value='02-1234-5678';$('gfGo').click();await new Promise(r=>setTimeout(r,300))`);
  is('동의 안 하면 막고 서버를 안 부름',await ev(`return $('gfErr').textContent.includes('동의')`)&&(await calls())==='');
  is('모두 동의를 누르면 둘 다 체크',await ev(`const b=$('gfAgree'),all=b.querySelector('[data-all]');all.click();return [...b.querySelectorAll('[data-one]')].every(x=>x.checked)`));
  is('하나를 끄면 모두 동의도 꺼짐',await ev(`const b=$('gfAgree');b.querySelectorAll('[data-one]')[1].click();return !b.querySelector('[data-all]').checked`));
  await ev(`$('gfAgree').querySelectorAll('[data-one]')[1].click()`);
  await ev(`$('gfChurch').value='가';$('gfGo').click();await new Promise(r=>setTimeout(r,200))`);
  is('교회 이름이 짧으면 막음',await ev(`return $('gfErr').textContent.includes('교회 이름')`)&&(await calls())==='');
  await shot('2-free.png');
  await ev(`$('gfChurch').value='호감교회';$('gfGo').click();await new Promise(r=>setTimeout(r,500))`);
  is('동의를 먼저 남기고 교회를 만듦',(await calls())==='agree_terms,create_church'&&await ev(`return CALLS[0][1].p_ver===1&&CALLS[1][1].p_church==='호감교회'&&CALLS[1][1].p_name==='카카오닉'`));
  is('교회 정보를 같이 보냄 (도로명·상세·우편번호·전화)',await ev(`const i=CALLS[1][1].p_info;return i.road==='서울 성동구 한림말5길 33-9'&&i.detail==='2층'&&i.zip==='04700'&&i.phone==='02-1234-5678'&&i.denom===''`));
  is('서버 답(오류)을 그대로 보여 줌',await ev(`return $('gfErr').textContent==='(시험) 멈춤'`));
  // 3) 다시 고르기 · 초대 코드
  await ev(`document.querySelector('#gFree [data-gback]').click()`);is('다시 고르기',await ev(`return ${vis('gPick')}`));
  await ev(`$('pkCode').click();await new Promise(r=>setTimeout(r,200))`);is('초대 코드 카드 → 교회에 들어가기',await ev(`return ${vis('gJoin')}&&document.activeElement===$('jCode')`));
  await ev(`CALLS.length=0;$('jCode').value='ABCDEFGH';$('jGo').click();await new Promise(r=>setTimeout(r,300))`);
  is('초대 코드도 동의 안 하면 막음',await ev(`return $('jErr').textContent.includes('동의')`)&&(await calls())==='');
  await ev(`$('jAgree').querySelector('[data-all]').click();$('jGo').click();await new Promise(r=>setTimeout(r,500))`);
  is('동의 → 교회 들어가기 순서',(await calls())==='agree_terms,join_church');
  await shot('3-join.png');
  is('들어가기 아래쪽은 다시 고르기·로그아웃 한 줄',await ev(`const r=document.querySelector('#gJoin .gfootrow');const [a,b]=[...r.children].map(x=>x.getBoundingClientRect());return r.children.length===2&&Math.abs(a.top-b.top)<2&&!document.querySelector('#gJoin #jMake')`));
  // 첫 화면에서 초대 코드 넣고 시작
  await ev(`store.set('joinCode',null);showGate();window.KK=[];sb.auth.signInWithOAuth=async o=>{KK.push(o);return {error:null};}`);
  is('첫 화면: 초대 코드 링크가 보이고 코드 칸은 닫혀 있음',await ev(`return ${vis('gCodeOpen')}&&!${vis('gCodeBox')}`));
  await ev(`$('gCodeOpen').click();$('gCodeGo').click();await new Promise(r=>setTimeout(r,150))`);
  is('코드 없이 누르면 막고 카카오로 안 감',await ev(`return ${vis('gCodeBox')}&&$('gCodeErr').textContent.includes('초대 코드')&&KK.length===0`));
  await ev(`$('gCode').value=' ab3d-ef7h ';$('gCodeGo').click();await new Promise(r=>setTimeout(r,200))`);
  is('코드를 기억하고 카카오 로그인으로',await ev(`return store.get('joinCode',null)==='AB3DEF7H'&&KK.length===1`));
  await shot('10-start-code.png');
  await fake();await ev(`await afterLogin(U)`);
  is('로그인 뒤 고르기 없이 코드가 채워진 들어가기',await ev(`return ${vis('gJoin')}&&$('jCode').value==='AB3DEF7H'`));
  await ev(`store.set('joinCode',null)`);
  // 4) 초대 링크로 온 사람은 바로 코드 넣기
  await ev(`store.set('joinCode','XYZXYZXY')`);await fake();await ev(`await afterLogin(U)`);
  is('초대 링크로 오면 바로 교회에 들어가기 (코드 채움)',await ev(`return ${vis('gJoin')}&&$('jCode').value==='XYZXYZXY'`));
  await ev(`store.set('joinCode',null)`);
  // 5) 다른 카카오 계정으로 = 로그아웃
  is('세 화면 모두 로그아웃 단추',await ev(`return ['gPick','gFree','gJoin'].every(id=>[...$(id).querySelectorAll('[data-gout]')].some(b=>b.textContent==='로그아웃'))`));
  await fake();await ev(`localStorage.removeItem('cj_kakaoAsk');await afterLogin(U);document.querySelector('#gPick [data-gout]').click();await new Promise(r=>setTimeout(r,300))`);
  is('로그아웃하고 첫 화면',await ev(`return OUT===1&&${vis('gStart')}&&${vis('gvl')}`));
  // 첫 화면 (12-08 어두운 작업실): 오른쪽 앱 화면 4장 · 점으로 고르기 · 옆으로 안 넘침
  is('첫 화면: 앱 화면 4장과 점 4개, 첫 점은 AI 헬퍼',await ev(`document.querySelectorAll('#gvl .gvw-dots button')[0].click();const im=[...document.querySelectorAll('#gvl .gvw-shots img')];return im.length===4&&document.querySelectorAll('#gvl .gvw-dots button').length===4&&im[0].classList.contains('is-on')&&document.querySelector('#gvl .gvw-cap').textContent.startsWith('AI 헬퍼')`));
  await ev(`document.querySelectorAll('#gvl .gvw-dots button')[2].click()`);
  is('점을 누르면 그 화면 (말씀)',await ev(`const im=[...document.querySelectorAll('#gvl .gvw-shots img')];return im[2].classList.contains('is-on')&&im.filter(e=>e.classList.contains('is-on')).length===1&&document.querySelector('#gvl .gvw-dots button[aria-current=true]')===document.querySelectorAll('#gvl .gvw-dots button')[2]&&document.querySelector('#gvl .gvw-cap').textContent.startsWith('말씀')`));
  is('첫 화면 사진은 실제로 받아짐',await ev(`await new Promise(r=>setTimeout(r,500));return [...document.querySelectorAll('#gvl .gvw-shots img')].every(e=>e.src.includes('brand/first/'))`));
  is('첫 화면이 옆으로 안 넘침',await ev(`return $('gate').scrollWidth<=$('gate').clientWidth+1`));
  await ev(`store.set('joinCode','ABCDEFGH');showGate()`);
  is('초대 링크로 오면 "또는" 줄도 같이 숨음',await ev(`return !${vis('gCodeOpen')}&&getComputedStyle(document.querySelector('#gate .gor')).display==='none'`));
  await ev(`store.set('joinCode',null);showGate()`);
  is('평소엔 "또는" 줄이 보임',await ev(`return getComputedStyle(document.querySelector('#gate .gor')).display!=='none'`));
  await ev(`window.KK=[];sb.auth.signInWithOAuth=async o=>{KK.push(o.options);return {error:null};};$('gKakao').click();await new Promise(r=>setTimeout(r,200));$('gKakao').click();await new Promise(r=>setTimeout(r,200))`);
  is('로그아웃 뒤 첫 카카오 로그인은 계정을 다시 물음, 그다음은 평소대로',await ev(`return KK.length===2&&KK[0].queryParams?.prompt==='login'&&!KK[1].queryParams`));
  await fake();await ev(`showGate('join')`);is('초대 코드 화면에 잃어버렸을 때 안내',await ev(`return $('gJoin').textContent.includes('잃어버렸으면')`));
  // 6) 이미 쓰던 사람: 동의 안 했으면 창
  const member=[{name:'옛팀원',church_id:'c1',role:'member'}];
  await fake({ms:member,agreed:false});ev(`await afterLogin(U)`).catch(()=>{});
  is('이미 쓰던 사람도 동의 전이면 동의 창',await until(`$('agDlg').open`,5000));
  await shot('4-agree.png');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27},S);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27},S);await z(300);
  is('Esc로 닫히지 않음',await ev(`return $('agDlg').open`));
  await ev(`$('agGo').click();await new Promise(r=>setTimeout(r,200))`);
  is('체크 없이 누르면 막음',await ev(`return $('agDlg').open&&$('agErr').textContent.includes('동의')&&!CALLS.some(c=>c[0]==='agree_terms')`));
  await ev(`$('agNo').click();await new Promise(r=>setTimeout(r,400))`);
  is('동의하지 않으면 로그아웃하고 첫 화면',await ev(`return !$('agDlg').open&&OUT===1&&${vis('gStart')}`));
  await fake({ms:member,agreed:false});ev(`await afterLogin(U)`).catch(()=>{});await until(`$('agDlg').open`,5000);
  is('다시 열면 체크가 비어 있음',await ev(`return [...$('agBox').querySelectorAll('input')].every(x=>!x.checked)`));
  await ev(`$('agBox').querySelector('[data-all]').click();$('agGo').click();await new Promise(r=>setTimeout(r,400))`);
  is('동의하면 창이 닫히고 계속',await ev(`return !$('agDlg').open&&CALLS.some(c=>c[0]==='agree_terms'&&c[1].p_ver===1)&&OUT===0`));
  // 7) 이미 동의한 사람 · 14단계 전 서버
  for(const [a,nm] of [[true,'이미 동의한 사람은 창이 안 뜸'],['missing','서버에 동의 기능이 아직 없으면 묻지 않음']]){
    await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof afterLogin==='function'`);await z(800);
    await fake({ms:member,agreed:a});ev(`await afterLogin(U)`).catch(()=>{});await z(800);
    is(nm,await ev(`return !$('agDlg').open&&CALLS[0][0]==='agreed'`));}
  // 내 이름 바꾸기 (설정)
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof openSet==='function'`);await z(800);
  is('2판 예고 띠: 닫은 뒤 다시 열어도 안 뜸',await ev(`return $('termsBar').hidden`));
  await ev(`window.CALLS=[];sb.rpc=async(f,a)=>{CALLS.push([f,a]);return a.p_name==='겹침이름'?{data:{ok:false,error:'이 교회에 같은 이름이 있어요'},error:null}:{data:{ok:true,name:a.p_name},error:null};};
    me={id:'u1',name:'옛이름',church:'c1',role:'member'};CHURCHES=[{id:'c1',name:'호감교회',my:'옛이름'}];$('meName').textContent='옛이름';$('meAv').textContent='옛';hideGate();openSet();$('setNameEd').click();await new Promise(r=>setTimeout(r,100));CALLS.length=0`); // 설정을 열면 추천 이벤트 확인(my_ref)을 불러요 (12-10)
  await shot('7-name.png');
  is('설정에서 연필 → 지금 이름이 채워진 칸',await ev(`return !$('setNameF').hidden&&$('setNameI').value==='옛이름'`));
  await ev(`$('setNameI').value='가';$('setNameGo').click();await new Promise(r=>setTimeout(r,200))`);
  is('한 글자는 막고 서버를 안 부름',await ev(`return $('setNameE').textContent.includes('2글자')&&!CALLS.length`));
  await ev(`$('setNameI').value='겹침이름';$('setNameGo').click();await new Promise(r=>setTimeout(r,300))`);
  is('서버가 막으면 이유를 보여 주고 이름은 그대로',await ev(`return $('setNameE').textContent.includes('같은 이름')&&me.name==='옛이름'`));
  await ev(`$('setNameI').value='  새   이름 ';$('setNameGo').click();await new Promise(r=>setTimeout(r,300))`);
  is('바꾸면 이 교회 번호로 서버에 보내고 화면 곳곳이 새 이름',await ev(`const c=CALLS.at(-1);return c[0]==='set_my_name'&&c[1].p_church==='c1'&&c[1].p_name==='새 이름'&&me.name==='새 이름'&&$('meName').textContent==='새 이름'&&$('setName').textContent==='새 이름'&&CHURCHES[0].my==='새 이름'&&$('setNameF').hidden`));
  is('설정이 카드 격자(넓은 화면 3칸) · 교회 이름과 역할 표시',await ev(`openSet();return getComputedStyle(document.querySelector('.sgrid')).gridTemplateColumns.split(' ').length===3&&$('setRole').textContent==='호감교회 · 팀원'`));
  is('카드: 팀원 초대·사용량·편집 기록·매뉴얼·문의·로그아웃이 보이고, 팀원에게 팀원 관리·관리 홈은 숨김',await ev(`const v=id=>$(id).getClientRects().length>0;return ['invite','setUse','openLog','setMan','setMail','logout'].every(v)&&!v('openTeam')&&!v('openSuper')`));
  await shot('8-set.png');
  // 8) 휴대폰 폭
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof afterLogin==='function'`);await z(800);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},S);await z(300);
  await fake();await ev(`await afterLogin(U)`);await z(300);
  is('휴대폰 폭: 카드가 위아래로, 옆으로 안 넘침',await ev(`const a=$('pkFree').getBoundingClientRect(),b=$('pkCode').getBoundingClientRect();return b.top>=a.bottom&&a.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth`));
  await shot('5-phone-pick.png');
  await ev(`showGate()`);await z(300);
  is('휴대폰 폭 첫 화면: 앱 화면은 숨고 카카오 단추가 화면 안, 옆으로 안 넘침',await ev(`const k=$('gKakao').getBoundingClientRect();return !${vis('gvl')}&&k.left>=0&&k.right<=innerWidth&&$('gate').scrollWidth<=$('gate').clientWidth+1`));
  await ev(`$('pkFree').click()`);await z(200);
  is('휴대폰 폭: 무료 시작 화면도 안 넘침',await ev(`return document.documentElement.scrollWidth<=innerWidth&&$('gfAgree').getBoundingClientRect().right<=innerWidth`));
  await shot('6-phone-free.png');
  await ev(`me={id:'u1',name:'옛이름',church:'c1',role:'admin'};CHURCHES=[{id:'c1',name:'호감교회',my:'옛이름'}];hideGate();openSet()`);await z(300);
  is('휴대폰 폭: 설정 카드 2칸, 옆으로 안 넘침',await ev(`return getComputedStyle(document.querySelector('.sgrid')).gridTemplateColumns.split(' ').length===2&&document.querySelector('.setcard').scrollWidth<=innerWidth`));
  await shot('9-phone-set.png');
  is('코드 오류 없음',!errs.filter(e=>!/fetch|network|invalid|Failed/i.test(e)).length);if(errs.length)console.log(errs.slice(0,3).map(e=>e.slice(0,200)));
  // 첫 화면 SCROLL (12-10 호감): 흔한 노트북 크기에서 첫 화면 안에 보이고, 앱 사진 아래 설명과 겹치지 않음
  {const bad2=[];for(const [w,h] of [[1280,720],[1366,768],[1440,800],[1440,900],[1536,864],[1920,1080],[1024,700]]){
    await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false},S);
    await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof afterLogin==='function'`);await z(900);
    const r=await ev(`const c=$('glCue'),g=$('gate');g.scrollTop=0;const b=c.getBoundingClientRect(),rg=document.createRange();rg.selectNodeContents(c.firstChild);const t=rg.getBoundingClientRect();
      const hit=[...g.querySelectorAll('.gvw-under,.gvw,.gfoot,form')].filter(e=>{const x=e.getBoundingClientRect();return Math.min(b.right,x.right)>Math.max(b.left,x.left)&&Math.min(b.bottom,x.bottom)>Math.max(b.top,x.top);}).map(e=>e.className||e.tagName);
      return {seen:t.bottom<=innerHeight,hit}`);
    if(!r.seen||r.hit.length)bad2.push(`${w}x${h}${r.seen?'':' 화면 밖'}${r.hit.length?' 겹침:'+r.hit.join(','):''}`);}
  await send('Emulation.clearDeviceMetricsOverride',{},S);
  is('첫 화면 SCROLL: 노트북 7가지 크기에서 화면 안 · 겹침 없음'+(bad2.length?' — '+bad2.join(' / '):''),!bad2.length);}
}catch(e){bad++;console.log('멈춤',e.message);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
