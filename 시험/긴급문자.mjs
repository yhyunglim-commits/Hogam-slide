// 긴급 문자 시험: node 시험/긴급문자.mjs  (1분 안팎 · 실제 서버에는 붙지 않아요)
// 송출 중 창에서 띄우기 → 송출 창·미리보기에 띠 · 장을 넘겨도 그대로 · 시간이 지나면 내려감 · 폰 리모컨에서 띄우기·내리기 · 자주 쓰는 문구 (2026-12-08 호감)
// 다른 크롬을 쓰려면 CHROME=크롬경로 를 앞에 붙여요
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-alert-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
const al=s=>ev(`const e=document.getElementById('al');return e?{on:!e.hidden,t:e.textContent,top:e.classList.contains('top'),r:e.getBoundingClientRect().toJSON(),W:innerWidth,H:innerHeight}:null`,s);
try{
  await send('Page.navigate',{url:base},S);await z(1500);await ev(`sessionStorage.setItem('cj_church','test-church')`);await send('Page.reload',{},S);
  await until(`document.readyState==='complete'&&typeof alertShow==='function'&&LOOK`);await z(1200);
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'test-church',role:'admin'};
    for(const [id,v] of [['outText','만복의 근원 하나님\\n온 백성 찬송 드리고\\n\\n저 천사여 찬송하세\\n찬송 성부 성자 성령\\n\\n아멘 아멘\\n아멘'],['wordText','요한복음 3:16\\n하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}setPage('slides')`);await z(1200);
  is('송출 전에는 긴급 문자 단추가 없음(송출 화면 안에만)',await ev(`return !$('livebox').classList.contains('on')`));
  await ev(`$('dlLive').click()`);await until(`!$('lvStart').disabled`);await ev(`$('lvStart').click()`);await z(1500);
  const pt=(await pages()).find(t=>t.targetId!==main);const P=await attach(pt.targetId);await z(600);
  // 1. 창에서 띄우기
  await ev(`$('lvAlert').click();await new Promise(r=>setTimeout(r,200));return 1`);
  is('긴급 문자 창이 열림 · 자주 쓰는 문구 3개',await ev(`return $('alDlg').open&&$('alChips').querySelectorAll('button').length===3&&$('alGo').disabled`));
  await ev(`$('alChips').querySelector('button').click();$('alTx').value='12가 3456 차량 이동 부탁드립니다';$('alTx').dispatchEvent(new Event('input'));return 1`);
  is('미리보기 띠에 문구가 보임',await ev(`return $('alPrevB').textContent==='12가 3456 차량 이동 부탁드립니다'&&!$('alGo').disabled`));
  await ev(`document.querySelector('#alDlg [data-pos=top]').click();document.querySelector('#alDlg [data-sec="0"]').click();return 1`);
  await shot('al-1-dlg.png');
  await ev(`$('alGo').click();await new Promise(r=>setTimeout(r,300));return 1`);
  let a=await al(P);
  const pic=await ev(`const W=innerWidth,H=innerHeight,k=Math.min(W/1920,H/1080);return {y:(H-1080*k)/2,h:1080*k}`,P);
  is('송출 창 위쪽에 띠가 뜸 (그림 안쪽 · 검은 여백 위가 아님)',a&&a.on&&a.top&&a.t==='12가 3456 차량 이동 부탁드립니다'&&a.r.top>=pic.y&&a.r.top<pic.y+pic.h*.2&&a.r.left>0&&a.r.right<a.W);
  is('송출 화면 미리보기에도 띠',await ev(`const v=$('lvAlertV'),c=$('lvNow').getBoundingClientRect(),r=v.getBoundingClientRect();return !v.hidden&&r.top>=c.top&&r.bottom<=c.top+c.height/2&&r.left>=c.left&&r.right<=c.right`));
  is('단추가 빨갛게 "긴급 문자 내리기"',await ev(`return $('lvAlert').getAttribute('aria-pressed')==='true'&&$('lvAlertT').textContent==='긴급 문자 내리기'`));
  is('새로 쓴 문구가 자주 쓰는 문구에 남음 (팀 설정)',await ev(`return ALIB[0]==='12가 3456 차량 이동 부탁드립니다'&&store.get('alertLib',[])[0]===ALIB[0]&&TEAM_KEYS.includes('alertLib')&&teamVal('alertLib')[0]===ALIB[0]`));
  await shot('al-2-live.png');await shot('al-3-window.png',P);
  // 2. 장을 넘겨도 그대로
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39},S);await z(700);
  a=await al(P);is('장을 넘겨도 띠는 그대로',await ev(`return LIVE.i===1`)&&a.on&&a.t.includes('차량'));
  is('OBS 자막 그림에는 들어가지 않음 (글자 그림은 캔버스만)',await ev(`return !document.getElementById('al')`));
  // 3. 다시 누르면 내림
  await ev(`$('lvAlert').click();return 1`);await z(300);a=await al(P);
  is('다시 누르면 바로 내려감',!a.on&&await ev(`return $('lvAlertV').hidden&&$('lvAlertT').textContent==='긴급 문자'`));
  // 4. 시간이 지나면 저절로
  await ev(`alertShow('예배 중 휴대폰은 무음으로','bottom',2);return 1`);await z(400);a=await al(P);
  is('아래쪽 띠 · 남은 초가 단추에 보임',a.on&&!a.top&&a.r.bottom>a.H*.7&&a.r.bottom<=a.H-1&&await ev(`return /\\d초$/.test($('lvAlertT').textContent)`));
  await z(2600);a=await al(P);is('2초가 지나면 저절로 내려감',!a.on&&await ev(`return !LIVE.alert`));
  // 5. 단축키 A
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'a',code:'KeyA',windowsVirtualKeyCode:65,text:type==='keyDown'?'a':undefined},S);await z(300);
  is('단축키 A로 창이 열림',await ev(`return $('alDlg').open`));await ev(`$('alX').click();return 1`);
  // 6. 송출 창을 닫았다 다시 열어도 띠가 다시 붙음
  await ev(`alertShow('○○ 어린이 부모님, 영아부실로 와 주세요','bottom',0);liveWin.close();await new Promise(r=>setTimeout(r,500));$('lvReopen').click();await new Promise(r=>setTimeout(r,1200));return 1`);
  const pt2=(await pages()).find(t=>t.targetId!==main);const P2=pt2&&await attach(pt2.targetId);a=P2&&await al(P2);
  is('송출 창을 다시 열어도 띠가 그대로',a&&a.on&&a.t.includes('영아부실'));
  // 7. 폰 리모컨에서 온 명령
  await ev(`alertHide();rmOnCmd({to:TAB,ph:'phone1',a:'alert',text:'차량 이동 부탁드립니다 · 12가 3456',pos:'top',sec:30});return 1`);await z(300);
  is('폰 리모컨에서 띄우기',await ev(`return LIVE.alert&&LIVE.alert.pos==='top'&&LIVE.alert.text.includes('12가')`));
  await ev(`rmOnCmd({to:TAB,ph:'phone1',a:'alertOff'});return 1`);is('폰 리모컨에서 내리기',await ev(`return !LIVE.alert`));
  is('빈 문구·남의 송출 명령은 무시',await ev(`rmOnCmd({to:TAB,ph:'p',a:'alert',text:'   '});rmOnCmd({to:'other',ph:'p',a:'alert',text:'x'});return !LIVE.alert`));
  // 8. 폰 화면
  await ev(`$('lvEnd').click();return 1`).catch(()=>{});await until(`!LIVE`,8000);await z(500);
  is('송출을 끝내면 띠도 사라짐',await ev(`return $('lvAlertV').hidden`));
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true},S);
  await ev(`rmOpen();await new Promise(r=>setTimeout(r,500));rmGot({src:'pc1',on:true,seq:Date.now()*100,off:false,open:true,name:'12월 13일 주일예배',i:0,n:3,black:false,clear:false,list:[],groups:[],alib:['12가 3456 차량 이동 부탁드립니다'],alert:null,cur:{t:'만복의 근원',img:'',h:'a',say:''},next:null});return 1`);await z(300);
  is('폰 리모컨에 긴급 문자 단추',await ev(`return $('rmbox').classList.contains('on')&&!$('rmAlB').disabled&&$('rmAlBT').textContent==='긴급 문자'&&$('rmAlChips').children.length>=2`));
  await ev(`$('rmAlB').click();return 1`);await z(200);
  is('누르면 문구 칸·자주 쓰는 문구가 열림',await ev(`return !$('rmAl').hidden&&$('rmAlChips').querySelectorAll('button').length>=2`));
  await ev(`$('rmAlChips').querySelector('button').click();document.querySelector('#rmAl [data-pos=top]').click();return 1`);await shot('al-4-phone.png');
  await ev(`window.SENT=[];const o=rmCh.send.bind(rmCh);rmCh.send=m=>{SENT.push([m.event,m.payload]);return Promise.resolve('ok');};$('rmAlGo').click();rmCh.send=o;return 1`);
  is('띄우기를 누르면 송출 컴퓨터로 보냄',await ev(`const x=SENT[0];return x&&x[0]==='cmd'&&x[1].a==='alert'&&x[1].pos==='top'&&x[1].text.includes('12가')&&x[1].to==='pc1'`));
  is('보낸 뒤 단추가 "긴급 문자 내리기"',await ev(`return $('rmAlBT').textContent==='긴급 문자 내리기'&&$('rmAl').hidden`));
  await shot('al-5-phone-on.png');
  is('화면 오류 없음',!errs.filter(e=>!/Failed to fetch|NetworkError|example\.invalid|ERR_|WebSocket/.test(e)).length);if(errs.length)console.log('  오류:',errs.slice(0,4));
}catch(e){bad++;console.log('멈춤:',e.message);}
console.log(`\n통과 ${ok} · 실패 ${bad}`);
ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);
