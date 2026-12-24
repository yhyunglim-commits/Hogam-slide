// 첫 화면 아래 소개에 쓸 앱 화면 찍기: node 시험/소개찍기.mjs  (1분 안팎 · brand/intro/ 에 2배 선명하게)
// 화면이 바뀌면 다시 돌려요. 샘플 예배(첫 찬양에 예시 하단 악보)로 송출 · 예배당 화면(긴급 문자 띠) · 폰 리모컨 · 무대 진행표 (2026-12-09 호감)
// 다른 크롬을 쓰려면 CHROME=크롬경로 를 앞에 붙여요
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-intro-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
const OUT=path.join(ROOT,'brand','intro');fs.mkdirSync(OUT,{recursive:true});
const webp=async(f,s,clip)=>{const r=await send('Page.captureScreenshot',{format:'webp',quality:86,...(clip?{clip}:{}),captureBeyondViewport:false},s);fs.writeFileSync(path.join(OUT,f),Buffer.from(r.result.data,'base64'));console.log('찍음',f);};
const dpr=async(s,w,h,k,mobile=false)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:k,mobile},s);
try{
  await send('Page.navigate',{url:base},S);await z(1200);await ev(`sessionStorage.setItem('cj_church','test-church');store.set('theme','dark');return 1`);
  await dpr(S,1280,760,2);await send('Page.reload',{},S);
  await until(`document.readyState==='complete'&&typeof sampleOpen==='function'&&LOOK`);await z(1500);
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'test-church',role:'admin'};CHURCHES=[{id:'test-church',my:'김목자',name:'호감교회'}];try{renderChurch();}catch(e){}await sampleOpen();setPage('slides');const st=document.createElement('style');st.textContent='.toast,#toast{visibility:hidden!important}';document.head.append(st);return 1`);await z(2500);
  // 찬양에 하단 악보: 직접 지은 예시 악보(시험/예시악보.js)를 실제 앱의 자르기로 띠를 만들어 붙여요. 찍을 때만, 앱의 샘플 예배는 그대로 (12-12 호감)
  const n0=await ev(`return songGroups().filter(g=>g.type==='song').map(g=>g.items.length).join(',')`);
  await ev(fs.readFileSync(path.join(ROOT,'시험','예시악보.js'),'utf8')+`;const {blob,staves}=await sampleScore('grace');const r=results.find(r=>r&&/아침 햇살 같은 은혜/.test(r.title||''));if(!r)throw new Error('예시 찬양이 없음');
    const m=await scoreMake([blob],staves);if(!m.ok)throw new Error('악보 띠: '+m.why);r.score=m.score;scoreRebuild(r);await scoreReady();return 1`);await z(800);
  const n1=await ev(`return songGroups().filter(g=>g.type==='song').map(g=>g.items.length).join(',')`);
  if(n0!==n1)throw new Error(`악보를 붙이니 찬양 장 수가 바뀜 (${n0} → ${n1})`);
  await ev(`$('dlLive').click();return 1`);await until(`!$('lvStart').disabled`);await ev(`$('lvStart').click();return 1`);await z(2000);
  // 찬양 장으로
  await ev(`LIVE.name='12월 13일 주일예배';const i=LIVE.slides.findIndex(s=>/^찬양/.test(LIVE.groups[s.g].tag||''));liveMove(i+1);liveUI();document.activeElement.blur();$('lvClk').textContent='12:04';return 1`);await z(1500);
  // 새 크롬 프로필은 앱 저장이 늦어 '오프라인 준비 안 됨'으로 찍힐 수 있어요: 준비될 때까지 기다려요
  if(!await until(`(await offCheck()).ok`,30000))console.log('오프라인 준비가 안 끝남');await ev(`await offShow();return 1`);await z(400);
  await webp('live.webp',S);
  // 예배당 화면 + 긴급 문자
  const pt=(await pages()).find(t=>t.targetId!==main);const P=await attach(pt.targetId);await dpr(P,1600,900,1.5);await z(400);
  await ev(`alertShow('○○ 어린이 부모님, 영아부실로 와 주세요','bottom',0);return 1`);await z(1200);
  await webp('screen-alert.webp',P);
  await ev(`alertHide();return 1`);await z(600);await webp('screen.webp',P);
  // 폰에 보낼 상태 받기
  const p=await ev(`let got=null;const o=rmLive;rmLive={send:m=>{if(m.event==='state')got=m.payload;return Promise.resolve('ok');},track(){},untrack(){},unsubscribe(){}};await rmSend();rmLive=o;return got`);
  if(!p)throw new Error('송출 상태를 못 받음');
  // 폰
  const t2=(await send('Target.createTarget',{url:'about:blank'})).result.targetId;const B=await attach(t2);await dpr(B,390,844,3,true);
  await send('Page.navigate',{url:base},B);await until(`document.readyState==='complete'&&typeof rmGot==='function'&&LOOK`,20000,B);await z(1500);
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'test-church',role:'admin'};const st=document.createElement('style');st.textContent='.toast,#toast{visibility:hidden!important}';document.head.append(st);rmOpen();await new Promise(r=>setTimeout(r,500));rmGot(${JSON.stringify({...p,seq:Date.now()*100})});setInterval(()=>document.querySelectorAll('#rmbox *').forEach(e=>{if(!e.children.length&&/연결하지 못했어요/.test(e.textContent))e.style.display='none';}),100);return 1`,B);await z(1200);
  await webp('phone-remote.webp',B);
  await ev(`stSet(true);stPlanSet(true);rmGot(${JSON.stringify({...p,seq:Date.now()*100+5})});return 1`,B);await z(1500);
  await webp('phone-plan.webp',B);
  // 첫 화면 '찬양' 그림 (brand/first/song.webp): 예시곡 '아침 햇살' 악보 → 찬양 자막 → 미리보기 3장, 한 장에 악보 두 줄 (12-12 호감)
  {const t3=(await send('Target.createTarget',{url:'about:blank'})).result.targetId,F=await attach(t3);await dpr(F,1440,840,1.5);
    await send('Page.navigate',{url:base},F);await until(`document.readyState==='complete'&&typeof convertOne==='function'&&LOOK`,20000,F);await z(1200);
    await ev(fs.readFileSync(path.join(ROOT,'시험','예시악보.js'),'utf8')+`;$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'test-church',role:'admin'};document.documentElement.dataset.theme='dark';
      const st=document.createElement('style');st.textContent='.toast,#toast,#termsBar{visibility:hidden!important}';document.head.append(st);saveToLib=async()=>{};
      for(const k of ['song','word','info'])if(LOOK[k]){LOOK[k].footer='';LOOK[k].footerOn=false;}LOOK.song.scPer=2;
      const {blob,staves,url}=await sampleScore('morning');
      const SEC=[{label:'1절',slides:[['아침 햇살 비추듯','주님 사랑 내게 와'],['나의 작은 노래로','주를 높이 찬양해']]},{label:'후렴',slides:[['오늘도 주와 함께','기쁨으로 걸어가']]}];
      askJSON=async()=>({title:'아침 햇살',sections:JSON.parse(JSON.stringify(SEC)),staves,notes:[]});
      songs.length=0;results=[];$('outText').value='';setPage('song');const s=newSong({mode:'score',pages:[{blob,url}],fileName:'아침 햇살.png'});songs.push(s);
      await convertOne(s,FMT,true);if(!s.result||!s.result.score)throw new Error('악보 띠가 안 붙음: '+JSON.stringify(s.notes));delete s.result.score.off;s.status='done';renderSongs();
      $('convertBtn').disabled=false;$('convertBtn').click();await new Promise(r=>setTimeout(r,2500));await scoreReady();renderShots();document.activeElement?.blur();return 1`,F);await z(2000);
    const r=await send('Page.captureScreenshot',{format:'webp',quality:86,captureBeyondViewport:false},F);fs.writeFileSync(path.join(ROOT,'brand','first','song.webp'),Buffer.from(r.result.data,'base64'));console.log('찍음 first/song.webp');}
  // 첫 화면 '예배 AI 헬퍼' 그림 (brand/first/helper.webp): 새 헬퍼 홈 + 주보·악보 3장 + 최근 예배 카드 (12-24 호감)
  {const t4=(await send('Target.createTarget',{url:'about:blank'})).result.targetId,F=await attach(t4);await dpr(F,1440,840,1.5);
  // 사진 속 날짜: 12월 12일 토요일 아침 (다른 사진의 '12월 13일 주일예배'와 맞춰요)
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`{const D=Date,off=new D('2026-12-12T10:00:00+09:00')-D.now();class FD extends D{constructor(...a){a.length?super(...a):super(D.now()+off)}static now(){return D.now()+off}}Date=FD;}`},F);
  await send('Page.navigate',{url:base},F);await until(`document.readyState==='complete'&&typeof openStart==='function'&&LOOK`,20000,F);await z(1200);
  await ev(fs.readFileSync(path.join(ROOT,'시험','예시악보.js'),'utf8')+`;$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'test-church',role:'admin'};CHURCHES=[{id:'test-church',my:'김목자',name:'호감교회'}];try{renderChurch();}catch(e){}document.documentElement.dataset.theme='dark';
    const st=document.createElement('style');st.textContent='.toast,#toast,#termsBar{visibility:hidden!important}';document.head.append(st);const W=ms=>new Promise(r=>setTimeout(r,ms));
    // 최근 예배 카드 그림: 샘플 예배에 테마 셋을 입혀 첫 장을 그려요
    await sampleOpen();await W(1500);const TH={p1:'navy',p2:'paper',p3:'forest'},TN={};
    for(const id in TH){thApply(TH[id],{});await W(900);renderShots();await W(600);svThumbNow();TN[id]=STHUMB[curSess];}
    const now=Date.now(),mk=(id,name,d)=>({id,name,text:'주 하나님 지으신 모든 세계\\n내 마음 속에 그리어 볼 때',results:[{title:'주 하나님 지으신 모든 세계',sections:[]}],verseIn:'',bTitle:'',created:now-d*864e5,updated:now-d*864e5});
    const nw=newSessionObj();SESS=[nw,mk('p1','12월 6일 주일예배',6),mk('p2','11월 29일 주일예배',13),mk('p3','11월 22일 주일예배',20)];for(const id in TN)STHUMB[id]=TN[id];loadSession(nw.id);await W(500);
    const R=Math.random;Math.random=()=>0;openStart();Math.random=R;await W(800);
    const {blob}=await sampleScore('morning');const g=await sampleScore('grace');
    const cv=document.createElement('canvas');cv.width=600;cv.height=850;const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,600,850);x.fillStyle='#22455F';x.fillRect(0,0,600,90);x.fillStyle='#fff';x.font='bold 34px sans-serif';x.fillText('호감교회 주보',40,58);x.fillStyle='#333';x.font='22px sans-serif';['예배의 부름','찬송  아침 햇살','대표기도','성경봉독  시편 23:1-3','설교  감사의 이유','찬양  아침 햇살 같은 은혜','광고','축도'].forEach((t,i)=>x.fillText(t,50,150+i*70));
    const jb=await new Promise(r=>cv.toBlob(r,'image/png'));
    await hpAdd([new File([jb],'12월 13일 주보.png',{type:'image/png'})],undefined,'jubo');
    await hpAdd([new File([blob],'아침 햇살 악보.png',{type:'image/png'})],undefined,'score');
    await hpAdd([new File([g.blob],'아침 햇살 같은 은혜 악보.png',{type:'image/png'})],undefined,'score');
    $('hpTry').hidden=true;hpRecentDraw();await W(1500);document.activeElement?.blur();return 1`,F);await z(1500);
    const r=await send('Page.captureScreenshot',{format:'webp',quality:86,captureBeyondViewport:false},F);fs.writeFileSync(path.join(ROOT,'brand','first','helper.webp'),Buffer.from(r.result.data,'base64'));console.log('찍음 first/helper.webp');}
}catch(e){console.log('멈춤:',e.message);process.exitCode=1;}
ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(process.exitCode||0);
