// 추천 이벤트 시험: node 시험/추천.mjs  (1분 안팎 · 크롬만 있으면 돼요. 실제 서버에는 붙지 않아요. SHOT=폴더 면 찍어요)
// ?ref=코드 기억 · 새 교회 만들 때 추천 코드 보냄 · 설정 '교회 추천 이벤트' 타일과 창 · 관리 홈 추천 카드 (2026-12-10 호감)
// 관리 홈 이벤트 관리(켜기·마지막 날·횟수·창 글·빼는 교회·직접 지급·취소)와 그 설정을 따르는 교회 창 (2026-12-11 호감)
// 서버 쪽(보상 기준·빠지는 교회·두 번 안 줌·관리자만 바꿈)은 supabase/tests/church-ref.sql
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
// 이벤트가 끝난 뒤(2027-01-01~)에도 창·관리 시험을 계속 돌리려고 화면의 시계를 2026-12-20으로 맞춰요. 끝난 뒤 모습은 아래에서 따로 봐요
const OPEN=true;await send('Page.addScriptToEvaluateOnNewDocument',{source:`{const R=Date,t0=R.now();window.__off=R.parse('2026-12-20T12:00:00+09:00')-t0;window.Date=class extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+window.__off);}static now(){return R.now()+window.__off;}};}`},S);
const fake=()=>ev(`window.CALLS=[];window.REFD={ok:true,open:true,code:'AB12CD34',n:3,done:1};window.REFS=[{id:'n1',from:'광명교회',to:'새빛교회',at:new Date().toISOString(),done:null,pts:50,ai:false,days:1},{id:'n2',from:'광명교회',to:'한빛교회',at:new Date().toISOString(),done:new Date().toISOString(),pts:50,ai:true,days:1}];
  window.RCF={enabled:true,auto:true,ends_at:'2027-01-01T00:00:00+09:00',reward:10,texts:{},out_ids:['c9'],updated_at:new Date().toISOString()};window.RST=null;
  const q=d=>{const x={select:()=>x,eq:()=>x,order:()=>x,then:r=>r({data:d,error:null})};return x;};sb.from=()=>q([]);
  sb.rpc=async(f,a)=>{CALLS.push([f,a]);if(f==='is_super')return {data:false,error:null};if(f==='agreed')return {data:true,error:null};if(f==='agree_terms')return {data:{ok:true},error:null};
    if(f==='my_ref')return REFD==='missing'?{data:null,error:{code:'PGRST202'}}:{data:REFD,error:null};
    if(f==='super_ref_config')return RCF==='missing'?{data:null,error:{code:'PGRST202',message:'Could not find the function public.super_ref_config'}}:{data:RCF,error:null};
    if(f==='super_ref_set'||f==='super_ref_pay'||f==='super_ref_cancel')return {data:{ok:true,took:f==='super_ref_cancel'?50:0},error:null};
    if(f==='ref_state')return {data:RST,error:null};
    if(f==='super_referrals')return REFS==='missing'?{data:null,error:{code:'PGRST202'}}:{data:REFS,error:null};
    if(f==='super_home')return {data:{ai_month:1,ai_service:3000,ai_days:Array(14).fill(0),tokens:{},people:3,agreed:3,terms_ver:2,log:[]},error:null};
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
  // 12-24 가입 줄이기: 추천 코드 칸은 없애고, 링크로 온 코드만 저절로 보내요
  is('무료 시작 화면에 추천 코드 칸 없음',await ev(`return !$('gfRef')&&!$('gfRefL')`));
  await shot('1-free.png');
  await ev(`$('gfChurch').value='새빛교회';$('gfAgree').querySelector('[data-all]').click();CALLS=[];$('gfGo').click();${W(400)}`);
  is(OPEN?'교회를 만들 때 링크의 추천 코드를 저절로 보냄 (주소 없이)':'끝나면 추천 코드 안 보냄',await ev(`const c=CALLS.find(c=>c[0]==='create_church');return !!c&&(${OPEN}?c[1].p_info.ref==='AB12CD34':!('ref' in c[1].p_info))&&!('road' in c[1].p_info)`));
  await ev(`REF_ST=null;RST={open:false};showJoin(U);${W(300)}CALLS=[];$('gfGo').click();${W(400)}`);
  is('서버 설정이 꺼짐이면 추천 코드를 안 씀',await ev(`const c=CALLS.find(c=>c[0]==='create_church');return refCodeNow()===''&&!!c&&!('ref' in c[1].p_info)`));
  await ev(`REF_ST=null;RST=null`);
  // 2) 설정: 교회 추천 이벤트
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof openSet==='function'`);await z(1200);await fake();
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'c1',role:'admin'};CHURCHES=[{id:'c1',name:'광명교회',my:'김목자'}];REFD='missing';openSet();${W(300)}`);
  is('서버에 아직 없으면 추천 타일 안 보임',await ev(`return $('openRef').hidden`));
  await ev(`$('setClose').click();REFD={ok:false};openSet();${W(300)}`);
  is('빠지는 교회(서버가 ok:false)면 안 보임',await ev(`return $('openRef').hidden`));
  await ev(`$('setClose').click();REFD={ok:true,open:false,code:'AB12CD34',n:3,done:1};openSet();${W(300)}`);
  is('끝나면(서버가 open:false) 설정·왼쪽 메뉴에 추천이 안 보임',await ev(`return $('openRef').hidden&&$('railRefS').hidden`));
  is('마지막 날이 지나면 추천 코드를 안 씀 · 그 전에는 씀',await ev(`const o=__off,k=REF_ST;REF_ST=null;const a=refLive();__off+=20*864e5;const b=refLive();__off=o;REF_ST=k;return a===true&&b===false`));
  await ev(`$('setClose').click();REFD={ok:true,open:true,code:'AB12CD34',n:3,done:1};openSet();${W(300)}`);
  is(OPEN?'이벤트 중이면 설정에 추천 타일':'끝나면 타일 안 보임',await ev(`return $('openRef').hidden===!${OPEN}`));
  if(OPEN){is('왼쪽 메뉴에도 🎁 추천 이벤트',await ev(`return !$('railRefS').hidden`));
    await ev(`$('setClose').click();$('railRef').click();${W(300)}`);
    is('추천 창: 링크 · 3곳 · 받은 AI +10회 · 기다리는 2곳',await ev(`const t=$('refNum').textContent;return $('refDlg').open&&$('refLink').textContent.endsWith('/index.html?ref=AB12CD34')&&t.includes('3곳')&&t.includes('+10회')&&t.includes('2곳')`));
    is('창에 이벤트 글(12월 31일 · 추천할 때마다 · AI 10회)',await ev(`const t=$('refDlg').textContent;return t.includes('12월 31일')&&t.includes('추천할 때마다')&&t.includes('AI 10회')`));
    is('컴퓨터: 추천 글 복사가 큰 단추 · 링크만 복사 · 카톡 단추 없음',await ev(`return $('refMsg').className==='evcta'&&!$('refCopy').hidden&&$('refShare').hidden`));
    await ev(`window.CLIP='';navigator.clipboard.writeText=async t=>{CLIP=t};$('refMsg').click();${W(100)}`);
    is('추천 글과 함께 복사: 소개 글 + 링크',await ev(`return CLIP.includes('호감슬라이드')&&CLIP.trim().endsWith('?ref=AB12CD34')`));
    is('노트북 높이(900): 오늘 하루 보지 않기 띠가 스크롤 없이 보임',await ev(`const f=$('refToday').getBoundingClientRect();return f.bottom<=innerHeight&&f.top>0&&document.elementFromPoint(f.left+f.width/2,f.top+f.height/2)?.closest('#refToday')===$('refToday')`));
    await shot('2-ref.png');
    await ev(`$('refClose').click()`);is('닫기',await ev(`return !$('refDlg').open`));
    // 앱을 열면 하루 한 번 저절로
    await ev(`store.set('refSkip','');refAutoDone=false;await refAuto();${W(200)}`);
    is('앱을 열면 저절로 뜸',await ev(`return $('refDlg').open`));
    await ev(`$('refToday').click();${W(100)}`);
    is('오늘 하루 보지 않기: 닫히고 오늘 날짜를 기억',await ev(`return !$('refDlg').open&&store.get('refSkip','')===kstDay()`));
    await ev(`refAutoDone=false;await refAuto();${W(200)}`);
    is('오늘은 다시 안 뜸',await ev(`return !$('refDlg').open`));
    await ev(`store.set('refSkip','2026-01-01');refAutoDone=false;$('livebox').classList.add('on');const p=refAuto();${W(400)}window.__o1=$('refDlg').open;$('livebox').classList.remove('on');${W(1800)}`);
    is('송출 중엔 안 뜨고, 끝나면 뜸',await ev(`return window.__o1===false&&$('refDlg').open`));
    // 공지에서 바로 열기
    await ev(`$('refX').click();ntOpen({title:'공지: 2027 새해 맞이 추천 이벤트',body:'추천할 때마다 AI 10회',starts_at:new Date().toISOString()});${W(300)}`);
    is('공지에 추천 이벤트가 있으면 공지 창에 열기 단추',await ev(`return $('ntDlg').open&&!$('ntRef').hidden&&$('ntRef').getClientRects().length>0`));
    await ev(`$('ntRef').click();${W(300)}`);
    is('단추를 누르면 공지가 닫히고 추천 창이 열림',await ev(`return !$('ntDlg').open&&$('refDlg').open`));
    await ev(`$('refX').click();ntOpen({title:'성탄 예배 안내',body:'12월 24일',starts_at:new Date().toISOString()});${W(300)}`);
    is('다른 공지에는 단추 없음',await ev(`return $('ntDlg').open&&$('ntRef').hidden`));
    await ev(`$('ntOk').click();${W(100)}`);
    await ev(`$('ntOk').click();REFD={ok:true,open:true,code:'AB12CD34',n:3,done:2,got:30,reward:20,ends:'2026-12-26T00:00:00+09:00',texts:{title:'성탄 추천\\n이벤트',lead:'**AI {n}회** 받기 <b>x</b>'}};REF=null;openSet();${W(300)}`);
    is('설정 타일: 바꾼 마지막 날 · 횟수',await ev(`return $('refTileS').textContent==='12월 25일까지 · 한 곳에 AI 20번'`));
    await ev(`$('setClose').click();$('railRef').click();${W(300)}`);
    is('창: 바꾼 제목(줄 바꿈) · 강조 · 횟수 +20 · 마지막 날 · 받은 AI +30회',await ev(`return $('refT').innerHTML==='성탄 추천<br>이벤트'&&$('refLead').innerHTML.includes('<em>AI 20회</em>')&&$('refBig').textContent==='+20'&&$('refChip').textContent.includes('12월 25일까지')&&$('refNum').textContent.includes('+30회')&&[...document.querySelectorAll('.evart em')].every(e=>e.textContent==='+20회')`));
    is('관리자가 쓴 글의 꺾쇠는 글자로만 (코드로 안 돌아감)',await ev(`return !$('refLead').querySelector('b')&&$('refLead').textContent.includes('<b>x</b>')`));
    is('안 고친 칸은 기본 글 (횟수만 바뀜)',await ev(`return $('refFine').textContent.includes('이틀 넘게')&&getComputedStyle($('refLead2')).display==='none'&&$('refWhen').textContent==='추천할 때마다'`));
    await ev(`$('refX').click();REFD={...REFD,auto:false};store.set('refSkip','');refAutoDone=false;await refAuto();${W(200)}`);
    is('저절로 뜨기를 끄면 안 뜸 (타일은 그대로)',await ev(`return !$('refDlg').open&&!$('openRef').hidden`));
    await ev(`me={...me,role:'viewer'};CALLS=[];openSet();${W(300)}`);
    is('읽기 전용(호감이 보는 중)에는 서버를 안 부르고 타일 숨김',await ev(`return $('openRef').hidden&&!CALLS.some(c=>c[0]==='my_ref')`));}
  // 폰 크기: 창이 화면 안 · 오른쪽 그림 숨김
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true},S);
  await ev(`$('setClose').click();me={...me,role:'admin'};REF={...REFD,church:'c1'};refOpen();${W(400)}`);
  is('폰: 오늘 하루 보지 않기 띠가 스크롤 없이 보임',await ev(`const f=$('refToday').getBoundingClientRect();return f.bottom<=innerHeight&&document.elementFromPoint(f.left+f.width/2,f.top+f.height/2)?.closest('#refToday')===$('refToday')`));
  is('폰: 창이 화면 폭 안 · 그림 숨김 · 가로 넘침 없음',await ev(`const d=$('refDlg').getBoundingClientRect(),q=document.querySelector('.evd');return d.left>=0&&d.right<=innerWidth&&getComputedStyle(document.querySelector('.evart')).display==='none'&&q.scrollWidth<=q.clientWidth+1`));
  await shot('2b-ref-phone.png');
  await ev(`$('refDlg').close()`);await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);
  // 3) 관리 홈 카드
  await ev(`$('setClose').click();me=null;await showAdm();${W(300)}`);
  is('관리 홈에 추천 이벤트 카드: 지급 1 / 2곳',await ev(`const c=document.querySelector('#admGrid [data-k=ref]');return !!c&&c.textContent.includes('지급 1 / 2곳')`));
  await ev(`document.querySelector('#admGrid [data-k=ref] .aopen').click();${W(200)}`);
  is('카드를 열면 누가 누구를 추천했는지 목록',await ev(`const t=$('admOther').textContent;return t.includes('광명교회 → 새빛교회')&&t.includes('기다리는 중')&&t.includes('지급')`));
  await shot('3-adm.png');
  is('카드에 이벤트 상태: 켜짐 · 12월 31일까지 · AI 10번',await ev(`document.querySelector('#admSide [data-p=home]').click();${W(100)}return document.querySelector('#admGrid [data-k=ref]').textContent.includes('켜짐 · 12월 31일까지 · 한 곳에 AI 10번')`));
  await ev(`ADMD[1]=[{id:'c1',name:'광명교회'},{id:'c9',name:'옥수교회'}];document.querySelector('#admGrid [data-k=ref] .aopen').click();${W(300)}`);
  is('관리: 켜짐 · 저절로 · 마지막 날 12-31 · 10번 · 빼는 교회 1곳(옥수 체크)',await ev(`return $('arOn').checked&&$('arAuto').checked&&$('arEnd').value==='2026-12-31'&&$('arRw').value==='10'&&$('admOther').textContent.includes('빼는 교회 1곳')&&document.querySelector('.antcl input[value=c9]').checked&&!document.querySelector('.antcl input[value=c1]').checked`));
  is('관리: 글 칸 19개 · 지금 창 글이 칸 안에 채워져 있음 (기본이 빈 칸 2개는 비어 있음)',await ev(`const t=[...document.querySelectorAll('#arF [data-tx]')];return t.length===19&&t.every(x=>['pre','lead2'].includes(x.dataset.tx)?x.value==='':x.value.trim())&&$('arTx_lead').value.includes('**AI {n}회**')&&$('arTx_title').value==='교회 추천\\n이벤트'&&$('arTx_btn_msg').value==='추천 글과 함께 복사'&&$('arTx_tk_a').value==='🙌🏻 추천'`));
  await ev(`$('arTx_lead2').scrollIntoView({block:'start'})`);await shot('3b-adm-text.png');
  {const sv=fs.readFileSync(path.join(ROOT,'supabase/schema.sql'),'utf8'),m=[...sv.matchAll(/if k not in \(([^)]*)\) then/g)].pop(),srvK=m[1].match(/'(\w+)'/g).map(x=>x.slice(1,-1)).sort().join();
    const noW=[...sv.replace(/--[^\n]*/g,'').matchAll(/\b(?:update\s+[\w.]+\s+set|delete\s+from)\b[^;]*;/gi)].filter(x=>!/\bwhere\b/i.test(x[0])).length;
    is('서버 SQL: WHERE 없는 UPDATE·DELETE 0개 (실제 서버는 화면 요청에서 막음)',noW===0);
    is('관리 글 칸 목록 = 서버가 받는 칸 목록 (어긋나면 저장이 막힘)',await ev(`return Object.keys(REF_TXN).sort().join()`)===srvK);}
  is('목록: 기다리는 까닭(AI 안 씀 · 편집 1일) · 기다리는 것만 지금 지급 단추',await ev(`const t=$('arL').textContent;return t.includes('AI 안 씀 · 편집한 날 1일')&&document.querySelectorAll('#arL [data-pay]').length===1&&document.querySelectorAll('#arL [data-cancel]').length===2`));
  await ev(`document.querySelector('.apflt [data-f=wait]').click();${W(100)}`);
  is('거르기: 기다리는 중만',await ev(`return document.querySelectorAll('#arL li').length===1&&$('arL').textContent.includes('새빛교회')`));
  await ev(`$('adm').scrollTop=99999`);await shot('5-adm-list.png');
  await ev(`$('arRw').value='0';CALLS=[];$('arGo').click();${W(200)}`);
  is('횟수 0이면 막고 서버를 안 부름',await ev(`return $('arErr').textContent.includes('1~100')&&!CALLS.some(c=>c[0]==='super_ref_set')`));
  await ev(`$('arTx_btn_msg').value='복사해서 보내기';$('arTx_tk_a').value='🎄 성탄 추천';$('arTx_st_n').value='추천한 곳';$('arTx_unit').value='번 더';$('arTx_chip').value='';document.querySelector('[data-rst=lead]').click();$('arRw').value='20';$('arEnd').value='2026-12-25';$('arF').querySelector('[data-tx=title]').value='성탄\\n이벤트';const c=document.querySelector('.antcl input[value=c9]');c.checked=false;c.dispatchEvent(new Event('change'));$('arPrev').click();${W(300)}`);
  is('미리 보기: 고친 글·횟수가 창에 바로 (저장 전)',await ev(`return $('refDlg').open&&$('refT').innerHTML==='성탄<br>이벤트'&&$('refBig').textContent==='+20'&&$('refChip').textContent.includes('12월 25일까지')`));
  is('미리 보기: 단추 · 숫자 이름표 · 그림 띠 · 숫자 옆 글도 바뀜',await ev(`return $('refMsg').textContent.startsWith('복사해서 보내기')&&$('refNum').textContent.includes('추천한 곳')&&document.querySelector('.evart .tk.a').textContent.startsWith('🎄 성탄 추천')&&$('refBig').nextElementSibling.textContent==='번 더'&&$('refLead').innerHTML.includes('<em>AI 20회</em>')`));
  await shot('4-adm-preview.png');
  await ev(`store.set('refSkip','x');$('refToday').click();${W(100)}`);
  is('미리 보기의 오늘 하루 보지 않기는 닫기만 (기억 안 함)',await ev(`return !$('refDlg').open&&store.get('refSkip','')==='x'`));
  await ev(`CALLS=[];$('arGo').click();${W(300)}`);
  is('저장: 켜짐 · 12-25 · 20번 · 고친 칸만 보냄(기본 글과 같거나 비운 칸은 안 보냄) · 빼는 교회 없음',await ev(`const c=CALLS.find(c=>c[0]==='super_ref_set')?.[1]?.p;return !!c&&c.enabled===true&&c.ends_at==='2026-12-25T15:00:00.000Z'&&c.reward===20&&JSON.stringify(c.texts)===JSON.stringify({title:'성탄\\n이벤트',unit:'번 더',btn_msg:'복사해서 보내기',st_n:'추천한 곳',tk_a:'🎄 성탄 추천'})&&c.out_ids.length===0`));
  await ev(`${W(300)}CALLS=[];document.querySelector('#arL [data-pay]').click();${W(300)}`);
  is('지금 지급: 그 교회로 서버 부름',await ev(`return CALLS.some(c=>c[0]==='super_ref_pay'&&c[1].p_church==='n1')`));
  await ev(`${W(300)}CALLS=[];document.querySelector('#arL [data-cancel]').click();${W(300)}`);
  is('추천 취소: 서버 부름',await ev(`return CALLS.some(c=>c[0]==='super_ref_cancel')`));
  await ev(`RCF='missing';document.querySelector('#admSide [data-p=home]').click();${W(100)}document.querySelector('#admGrid [data-k=ref] .aopen').click();${W(300)}`);
  is('서버에 26단계가 없으면 알림 + 예전 목록',await ev(`const t=$('admOther').textContent;return t.includes('26단계')&&t.includes('광명교회 → 새빛교회')`));
  await ev(`REFS='missing';document.querySelector('#admSide [data-p=home]').click();await showAdm();${W(200)}`);
  is('서버에 아직 없으면 카드 없음 (다른 카드는 그대로)',await ev(`return !document.querySelector('#admGrid [data-k=ref]')&&!!document.querySelector('#admGrid [data-k=pay]')`));
  is('코드 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);
