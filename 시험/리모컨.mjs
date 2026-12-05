// 폰 리모컨 · 발표용 리모컨(클리커) 시험: node 시험/리모컨.mjs  (크롬만 있으면 돼요. 실제 서버에는 붙지 않아요)
// 한 크롬에 송출 탭(A)과 리모컨 탭(B)을 띄우고, 실시간 방 대신 BroadcastChannel로 둘을 이어요. 서버 방 권한은 supabase/tests/church-realtime.mjs
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-remote-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method+' '+JSON.stringify(params).slice(0,300)));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async id=>{const s=(await send('Target.attachToTarget',{targetId:id,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
const A=await attach((await pages())[0].targetId);
const ev=async(e,s=A)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,s=A,ms=15000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(120);}return false;};
let ok=0,bad=0;const is=(name,v,why)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);if(!v&&why)console.log('   ',why);};
const VK={ArrowRight:39,ArrowLeft:37,ArrowDown:40,ArrowUp:38,PageDown:34,PageUp:33,Escape:27,' ':32};
const key=async(k,s)=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:k===' '?'Space':k,windowsVirtualKeyCode:VK[k]},s);await z(300);};
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
// 실시간 방 흉내: 같은 이름의 BroadcastChannel로 탭끼리 이어요. 보낸 것은 __sent에 남겨요
const FAKE=`window.__sent=[];sb.channel=(topic)=>{const bc=new BroadcastChannel('fake:'+topic),h=[];const c={topic,
  on(type,f,cb){if(type==='broadcast')h.push([f.event,cb]);return c;},
  subscribe(cb){bc.onmessage=e=>{const m=e.data;h.forEach(([ev,f])=>ev===m.event&&f({payload:m.payload}));};setTimeout(()=>cb&&cb('SUBSCRIBED'),30);return c;},
  send(m){__sent.push(m);bc.postMessage(m);return Promise.resolve('ok');},close(){bc.close();}};return c;};
  sb.removeChannel=c=>{c.close();return Promise.resolve('ok');};`;
const boot=async(s,who)=>{await send('Page.navigate',{url:base},s);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`,s,40000);await z(1500);
  await ev(`$('gate').classList.remove('on');me={id:'${who}',name:'${who}',church:'test-church',role:'admin'};${FAKE}`,s);};
try{
  await send('Page.navigate',{url:base},A);await z(2000);await ev(`sessionStorage.setItem('cj_church','test-church')`);await boot(A,'u1');
  await ev(`const v=Array.from({length:40},(_,i)=>(i+1)+' 시험 말씀 '+(i+1)+'절은 한 화면을 다 채울 만큼 아주 길게 적은 문장이에요 다음 장으로 넘어가도록 조금 더 길게 이어서 씁니다').join('\\n\\n');const e=$('wordText');e.value='요한복음 3:16\\n'+v;e.dispatchEvent(new Event('input',{bubbles:true}));const o=$('outText');o.value='반복 찬양\\n같은 후렴 첫 줄\\n같은 후렴 둘째 줄\\n다른 가사 첫 줄\\n다른 가사 둘째 줄\\n같은 후렴 첫 줄\\n같은 후렴 둘째 줄';o.dispatchEvent(new Event('input',{bubbles:true}));setPage('slides')`);await z(1500);
  await ev(`$('dlLive').click()`);is('송출 준비',await until(`!$('lvStart').disabled`,A,40000));await ev(`$('lvStart').click()`);await z(1500);
  const N=await ev(`return LIVE.slides.length`);is(`송출 시작 (${N}장)`,N>=7);
  is('송출하면 리모컨 방에 들어감',await ev(`return !!rmLive`));

  // 발표용 리모컨(클리커): PageDown·PageUp·↓·↑
  await key('PageDown',A);is('PageDown으로 다음',await ev(`return LIVE.i`)===1);
  await key('ArrowDown',A);is('↓로 다음',await ev(`return LIVE.i`)===2);
  await key('ArrowUp',A);await key('PageUp',A);is('↑·PageUp으로 이전',await ev(`return LIVE.i`)===0);
  is('송출 화면 안내에 발표용 리모컨',await ev(`return document.querySelector('.lvkeys').textContent.includes('발표용 리모컨')`));

  // 리모컨 탭(B): 같은 브라우저라 받아 둔 송출을 이어받지 않게 비우고 열어요
  const bt=(await send('Target.createTarget',{url:'about:blank'})).result.targetId,B=await attach(bt);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},B);
  await send('Page.navigate',{url:base},B);await z(1500);await ev(`sessionStorage.setItem('cj_church','test-church')`,B);await boot(B,'u2');
  await ev(`LIVE=null;liveUI()`,B);
  // 리모컨 열기 단추: 다른 탭이 송출 중일 때만
  is('아무도 송출 안 하면 리모컨 단추 없음',await ev(`pres={presenceState:()=>({'u1:aaa':[{name:'u1'}]}),track:async()=>{}};rmFabUI();return $('rmFab').hidden`,B));
  is('팀원이 송출 중이면 리모컨 단추가 보임',await ev(`pres.presenceState=()=>({'u1:aaa':[{name:'u1',live:true}]});rmFabUI();const r=$('rmFab').getBoundingClientRect();return !$('rmFab').hidden&&r.width>0&&r.right<=innerWidth`,B));
  is('송출 중인 탭에는 리모컨 단추 없음',await ev(`pres={presenceState:()=>({'u2:bbb':[{name:'u2',live:true}]}),track:async()=>{}};rmFabUI();const h=$('rmFab').hidden;pres=null;return h`));
  await ev(`$('rmFab').click()`,B);
  is('리모컨이 송출 컴퓨터를 찾음',await until(`rmS&&rmS.n===${N}`,B));
  is('지금·다음 작은 그림이 옴',await until(`!$('rmNow').querySelector('img').hidden&&$('rmNow').querySelector('img').naturalWidth===320&&!$('rmNext').querySelector('img').hidden`,B));
  is('몇 번째 장인지 · 리모컨 단추 닫힘',await ev(`return $('rmPos').textContent==='1 / ${N}'&&$('rmSt').textContent==='ON AIR'&&$('rmFab').hidden&&$('rmPrev').disabled&&!$('rmGo').disabled`,B));
  is('송출 화면에 폰 1대 연결',await until(`$('lvRmT').textContent==='폰 리모컨 1대 연결'`));
  const big=await ev(`return Math.max(...__sent.filter(m=>m.event==='state').map(m=>JSON.stringify(m.payload).length))`);
  is(`한 번 보내는 크기가 작음 (${Math.round(big/1024)}KB · 서버 한도 256KB)`,big>0&&big<200*1024);
  await shot('r1-phone.png',B);
  const fit=await ev(`const R=id=>$(id).getBoundingClientRect(),W=visualViewport.width,H=visualViewport.height,in_=r=>r.left>=0&&r.right<=W+1&&r.top>=0&&r.bottom<=H+1;
    return {W,H,ok:['rmX','rmGo','rmPrev','rmBlack','rmClear','rmNow'].every(id=>in_(R(id))),go:JSON.stringify(R('rmGo')),box:JSON.stringify(R('rmbox'))}`,B);
  is('폰 화면(390×844) 안에 단추가 다 들어감',fit.ok);if(!fit.ok)console.log(fit);

  // 넘기기
  await ev(`$('rmGo').click()`,B);is('폰에서 다음 → 송출이 넘어감',await until(`LIVE.i===1`));
  is('폰에 2번째 장으로 보임',await until(`$('rmPos').textContent==='2 / ${N}'`,B));await z(300);
  is('폰 그림이 송출의 그 장 그림과 같음',await ev(`return await rmThumb(LIVE.slides[1])`)===await ev(`return $('rmNow').querySelector('img').getAttribute('src')`,B));
  await ev(`$('rmGo').click();$('rmGo').click()`,B);is('빨리 두 번 누르면 두 장 넘어감',await until(`LIVE.i===3`)&&await until(`rmS.i===3`,B));
  await ev(`rmPost(rmCh,'cmd',{to:rmSrc,ph:'old',a:'next',from:0})`,B);await z(500);
  is('늦게 온 옛 신호(1번째 장에서 다음)는 무시',await ev(`return LIVE.i`)===3);
  // 다른 폰과 동시에: 둘 다 3번째에서 '다음'을 보내면 한 장만
  await ev(`rmPost(rmCh,'cmd',{to:rmSrc,ph:'p2',a:'next',from:3});rmPost(rmCh,'cmd',{to:rmSrc,ph:'p3',a:'next',from:3})`,B);await z(500);
  is('두 폰이 같이 눌러도 한 장만',await ev(`return LIVE.i`)===4);is('폰이 지금 자리로 다시 맞춰짐',await until(`rmS.i===4`,B));
  await ev(`$('rmPrev').click()`,B);is('폰에서 이전',await until(`LIVE.i===3`));
  await ev(`$('rmBlack').click()`,B);is('폰에서 검은 화면',await until(`LIVE.black===true`)&&await until(`$('rmBlack').getAttribute('aria-pressed')==='true'&&$('rmNow').querySelector('img').hidden&&$('rmNow').textContent.includes('검은 화면')`,B));
  await ev(`$('rmClear').click()`,B);is('폰에서 자막만 지우기 (검은 화면은 꺼짐)',await until(`LIVE.clear===true&&LIVE.black===false`)&&await until(`$('rmClear').getAttribute('aria-pressed')==='true'&&$('rmNow').textContent.includes('자막 지움')`,B));
  await ev(`$('rmGo').click()`,B);is('넘기면 자막 지움도 풀림',await until(`LIVE.i===4&&!LIVE.clear`));
  await key('ArrowRight',A);is('컴퓨터에서 넘겨도 폰이 따라옴',await until(`rmS.i===5`,B));
  await key('ArrowLeft',B);is('리모컨을 컴퓨터에서 열면 키보드로도 넘김',await until(`LIVE.i===4`));
  await ev(`liveMove(${N}-1)`);is('마지막 장이면 폰의 다음 단추가 꺼짐',await until(`$('rmGo').disabled&&$('rmNextT').textContent==='없음'`,B));await ev(`liveMove(1)`);await until(`rmS.i===1`,B);
  await shot('r2-phone.png',B);

  // 모든 슬라이드 띠 (2026-12-01): 옆으로 넘겨 보고, 누르면 바로 송출
  is('폰 띠에 모든 장이 보임',await until(`$('rmStrip').children.length===${N}`,B));
  is('띠: 보이는 장 그림을 받아 옴',await until(`[...$('rmStrip').children].slice(0,3).every(b=>{const i=b.querySelector('img');return !i.hidden&&i.naturalWidth===320;})`,B));
  const thBig=await ev(`const t=__sent.filter(m=>m.event==='th');return t.length?Math.max(...t.map(m=>JSON.stringify(m.payload).length)):0`);
  is(`그림 묶음 한 번 크기가 한도 안 (${Math.round(thBig/1024)}KB)`,thBig>0&&thBig<200*1024);
  await ev(`$('rmStrip').children[5].click()`,B);is('띠에서 누르면 그 장이 바로 나감',await until(`LIVE.i===5`)&&await until(`rmS.i===5&&$('rmStrip').children[5].getAttribute('aria-current')==='true'`,B));
  // 같은 내용 장(내용 표시 h가 같음)이 있어도 누른 그 자리로: 일부러 7번째 장의 표시를 4번째와 같게 해요
  await ev(`LIVE.slides[6]={...LIVE.slides[6],h:LIVE.slides[3].h};rmState()`);await until(`$('rmStrip').children[6]?.dataset.h===$('rmStrip').children[3]?.dataset.h`,B);
  await ev(`$('rmStrip').children[6].click()`,B);is('같은 내용 장이 있어도 누른 그 자리로 나감',await until(`LIVE.i===6`));
  await ev(`liveReorder(0,3)`);const want=await ev(`return LIVE.slides[2].id`);
  is('송출 순서를 바꾸면 폰 띠도 바뀜',await until(`$('rmStrip').children[2]?.dataset.h===${JSON.stringify(await ev(`return LIVE.slides[2].h`))}`,B));
  await ev(`$('rmStrip').children[2].click()`,B);is('순서를 바꾼 뒤에도 누른 장이 나감',await until(`LIVE.i===2&&LIVE.slides[2].id===${JSON.stringify(want)}`));
  await ev(`$('lvOrder0').click()`);
  await ev(`const b=$('rmStrip');b.scrollLeft=b.scrollWidth`,B);is('끝까지 넘기면 끝 장들 그림도 받아 옴',await until(`(()=>{const i=$('rmStrip').lastElementChild.querySelector('img');return !i.hidden&&i.naturalWidth===320;})()`,B));
  await ev(`liveMove(1)`);await until(`rmS.i===1`,B);
  is('지금 장이 띠 안에 보이게 따라옴',await until(`(()=>{const b=$('rmStrip'),c=b.children[1].getBoundingClientRect(),r=b.getBoundingClientRect();return c.left>=r.left-1&&c.right<=r.right+1;})()`,B,6000));
  await ev(`liveMove(20)`);is('멀리 넘어가도 띠가 그 장으로 따라옴',await until(`(()=>{const b=$('rmStrip'),c=b.children[20].getBoundingClientRect(),r=b.getBoundingClientRect();return c.left>=r.left-1&&c.right<=r.right+1&&!b.children[20].querySelector('img').hidden;})()`,B,8000));
  await shot('r3-strip.png',B);await ev(`liveMove(1)`);await until(`rmS.i===1`,B);
  // 작은 폰(375×667)에서도 넘기기 단추가 바로 보임
  await send('Emulation.setDeviceMetricsOverride',{width:375,height:667,deviceScaleFactor:2,mobile:true},B);await z(500);
  const fit2=await ev(`const r=$('rmGo').getBoundingClientRect(),s=$('rmStrip').getBoundingClientRect();return {go:r.bottom<=visualViewport.height+1,strip:s.right<=visualViewport.width+1,b:Math.round(r.bottom)}`,B);
  is('작은 폰에서도 다음 단추가 화면 안 · 띠가 옆으로 안 넘침',fit2.go&&fit2.strip,JSON.stringify(fit2));await shot('r4-small.png',B);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},B);await z(300);

  // 무대 화면 (12-05): 지금 글 크게 · 다음 글 · 시계 · 타이머 · 넘기는 단추 없음
  {const say=async i=>ev(`return LIVE.slides[${i}]?.say||''`);
   await ev(`$('rmStageTog').click();return 1`,B);
   is('무대 화면으로 바꾸면 넘기기 단추가 사라지고 주소가 #stage',await ev(`return $('rmbox').classList.contains('stage')&&!$('rmGo').offsetParent&&!!$('rmStage').offsetParent&&location.hash==='#stage'&&$('rmStageTog').getAttribute('aria-pressed')==='true'`,B));
   const s1=await say(1),s2=await say(2);
   is(`송출 장마다 무대용 글이 있음 (2번째 장: ${JSON.stringify(s1.slice(0,30))})`,!!s1&&!/\*\*/.test(s1)&&!/\/\/\s*$/m.test(s1));
   is('무대에 지금 글과 다음 글이 송출과 같게 보임',await until(`$('stNow').textContent===${JSON.stringify(s1)}&&$('stNext').textContent===${JSON.stringify(s2)}`,B));
   is('시계가 보임',await ev(`return /^(오전|오후) [0-9]{1,2}:[0-9]{2}$/.test($('stClock').textContent)`,B));
   await ev(`liveMove(2)`);is('컴퓨터에서 넘기면 무대 글도 따라감',await until(`$('stNow').textContent===${JSON.stringify(s2)}&&$('stNowT').textContent.startsWith('3 / ')`,B));
   await ev(`$('stTimer').click();document.querySelector('#stPick [data-min="10"]').click();return 1`,B);
   is('타이머 10분을 누르면 10:00부터 줄어듦',await until(`/^(10:00|9:5\d)$/.test($('stTimer').textContent)`,B,3000));
   is('1분 남으면 노란색, 넘으면 빨간색 +시간',await ev(`store.set('stEnd',Date.now()+30e3);stTime();const a=$('stTimer').classList.contains('low');store.set('stEnd',Date.now()-65e3);stTime();return a&&$('stTimer').classList.contains('over')&&$('stTimer').textContent.startsWith('+1:0')`,B));
   is('타이머 끄기',await ev(`$('stTimer').click();document.querySelector('#stPick [data-min="0"]').click();return $('stTimer').textContent==='타이머'&&!store.get('stEnd',0)`,B));
   await ev(`$('lvBlack').click()`);is('검은 화면이면 무대에 알리고 글을 흐리게',await until(`$('stState').textContent==='검은 화면'&&$('rmbox').classList.contains('stdim')`,B));
   await ev(`$('lvBlack').click()`);await until(`!$('rmbox').classList.contains('stdim')`,B);
   await ev(`$('lvRm').click()`);await z(600);is('폰 리모컨을 꺼도 무대 글은 계속 나옴',await ev(`return $('stNow').textContent===${JSON.stringify(s2)}&&!$('stState').textContent`,B));await ev(`$('lvRm').click()`);
   // 모든 화면 (12-05): 송출 조작 화면에서 예배당·OBS·무대·로비를 한눈에
   await ev(`$('lvAll').click();return 1`);
   is('모든 화면을 누르면 네 칸이 보임',await ev(`const b=$('lvAllBox');return !b.hidden&&b.querySelectorAll('figure').length===4&&$('lvAll').getAttribute('aria-pressed')==='true'`));
   is('예배당 칸에 지금 장이 그려지고 몇 번째인지',await until(`(()=>{const f=document.querySelector('#lvAllBox [data-k=main]'),d=f.querySelector('canvas').getContext('2d').getImageData(0,0,640,360).data;let n=0;for(let i=0;i<d.length;i+=400)if(d[i]+d[i+1]+d[i+2]>40)n++;return n>30&&f.querySelector('figcaption span').textContent.startsWith((LIVE.i+1)+' / ');})()`,A,5000));
   is('무대 칸: 무대 기기 1대 · 지금 글',await until(`(()=>{const f=document.querySelector('#lvAllBox [data-k=stage]');return f.querySelector('figcaption span').textContent==='무대 기기 1대 연결'&&f.querySelector('.sn').textContent===LIVE.slides[LIVE.i].say;})()`,A,12000));
   is('무대 기기는 폰 리모컨 수에서 빠짐',await ev(`rmCount();const n=[...rmPhones.keys()].filter(k=>!rmStages.has(k)).length;return rmStages.size===1&&$('lvRmT').textContent===(n?'폰 리모컨 '+n+'대 연결':'폰 리모컨')&&n===rmPhones.size-1`));
   is('OBS 칸: 꺼져 있으면 꺼짐이라고',await ev(`return document.querySelector('#lvAllBox [data-k=obs] figcaption span').textContent==='꺼짐'`));
   is('로비 칸: 안 열려 있으면 안내와 열기 단추',await ev(`const f=document.querySelector('#lvAllBox [data-k=lobby]');return f.querySelector('p').textContent.includes('열려 있지 않아요')&&!!$('lvLobby').offsetParent`));
   await ev(`INFO.push(Object.assign(newInfo('ad'),{title:'교회 소식',body:'새가족 환영회'}));store.set('lobbySec',5);lbOpen();return 1`);
   is('로비를 열면 로비 칸에 광고가 보이고 열기 단추가 숨음',await until(`(()=>{const f=document.querySelector('#lvAllBox [data-k=lobby]'),d=f.querySelector('canvas').getContext('2d').getImageData(0,0,640,360).data;let n=0;for(let i=0;i<d.length;i+=40)if(d[i]+d[i+1]+d[i+2]>40)n++;return n>30&&!f.querySelector('p').textContent&&f.querySelector('figcaption span').textContent==='광고 1 / 1 · 5초마다'&&!$('lvLobby').offsetParent;})()`,A,15000));
   await ev(`lbStop(true);INFO.pop();return 1`);
   await ev(`$('lvBlack').click()`);is('검은 화면이면 예배당 칸도 검은 화면',await until(`document.querySelector('#lvAllBox [data-k=main] figcaption span').textContent==='검은 화면'`,A,4000));await ev(`$('lvBlack').click()`);
   is('펼쳐도 지금 장 큰 그림과 다음 단추가 화면 안',await ev(`const a=$('lvNow').getBoundingClientRect(),g=$('lvGo').getBoundingClientRect();return a.height>150&&g.bottom<=innerHeight`));
   is('송출 조작 위 줄: ON AIR가 어떤 단추도 가리지 않음 (편집 칸 접힘·펼침 모두)',await ev(`const ov=()=>{const o=$('lvSt').getBoundingClientRect();return [...document.querySelectorAll('.lvtop button')].filter(b=>b.offsetParent).some(b=>{const r=b.getBoundingClientRect();return r.right>o.left+1&&r.left<o.right-1&&r.bottom>o.top&&r.top<o.bottom;});};const was=document.body.classList.contains('lkhide');document.body.classList.add('lkhide');const a=ov();document.body.classList.remove('lkhide');const b=ov();document.body.classList.toggle('lkhide',was);return $('lvSt').classList.contains('on')&&!a&&!b`));
   if(SHOT)await shot('r6-all.png',A);
   await ev(`$('lvAll').click();return 1`);is('다시 누르면 접히고 기억함',await ev(`return $('lvAllBox').hidden&&store.get('lvAll',true)===false`));
   await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false},B);await z(400);
   const big=await ev(`const p=$('stNow'),b=p.parentElement;return {fs:parseFloat(getComputedStyle(p).fontSize),fit:p.scrollHeight<=b.clientHeight+2&&b.getBoundingClientRect().bottom<=innerHeight,w:Math.round(p.getBoundingClientRect().width)}`,B);
   is(`큰 모니터(1920)에서 지금 글이 크게 · 화면 안 (${JSON.stringify(big)})`,big.fs>=90&&big.fit);
   const long=await ev(`const o=rmS;rmS={...o,cur:{...o.cur,say:Array(10).fill('아주 긴 가사 한 줄이 이렇게 길게 이어져요').join('\\n')},next:{...o.next,say:Array(5).fill('다음 장도 긴 가사 줄').join('\\n')}};rmDraw();const p=$('stNow'),b=p.parentElement,n=$('stNextL');const r={fs:parseFloat(getComputedStyle(p).fontSize),fit:b.getBoundingClientRect().bottom<=innerHeight+1&&p.getBoundingClientRect().bottom<=b.getBoundingClientRect().bottom+1&&n.getBoundingClientRect().bottom<=innerHeight+1};rmS=o;rmDraw();return r`,B);
   is(`긴 가사(10줄)는 글자가 줄어 화면 안에 다 들어감 (${JSON.stringify(long)})`,long.fit&&long.fs<big.fs);await shot('r5-stage.png',B);
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},B);await z(300);
   const ph=await ev(`const p=$('stNow'),b=p.parentElement,n=$('stNextL');return {fit:b.getBoundingClientRect().bottom<=innerHeight+1&&n.getBoundingClientRect().bottom<=innerHeight+1,over:document.scrollingElement.scrollWidth<=innerWidth}`,B);
   is(`폰에서도 무대 화면이 넘치지 않음 (${JSON.stringify(ph)})`,ph.fit&&ph.over);
   await ev(`$('rmStageTog').click();return 1`,B);
   is('리모컨으로 돌아오면 넘기기 단추가 다시 보이고 주소에서 #stage가 빠짐',await ev(`return !$('rmbox').classList.contains('stage')&&!!$('rmGo').offsetParent&&location.hash!=='#stage'`,B));
   is('송출 화면에 무대 화면 주소 단추',await ev(`$('lvStage').click();await new Promise(r=>setTimeout(r,300));return /무대 화면 주소/.test($('toast').textContent)`));
   await ev(`liveMove(1)`);await until(`rmS.i===1`,B);}
  // 송출 컴퓨터에서 리모컨 끄기
  await ev(`$('lvRm').click()`);is('끄면 폰 단추가 꺼지고 알림',await until(`$('rmGo').disabled&&!$('rmMsg').hidden&&$('rmMsg').textContent.includes('꺼 두었어요')`,B));
  await ev(`rmPost(rmCh,'cmd',{to:rmSrc,ph:'x',a:'next',from:1})`,B);await z(500);is('끈 동안 온 신호는 무시',await ev(`return LIVE.i`)===1);
  await ev(`$('lvRm').click()`);is('다시 켜면 폰 단추가 켜짐',await until(`!$('rmGo').disabled&&$('rmMsg').hidden`,B));
  // 연결 끊김
  await ev(`rmAt=Date.now()-RM_GONE-1000;rmDraw()`,B);is('소식이 오래 없으면 끊겼다고 알리고 단추가 꺼짐',await ev(`return $('rmGo').disabled&&$('rmMsg').textContent.includes('끊겼어요')`,B));
  await ev(`rmHello()`,B);is('다시 이어지면 돌아옴',await until(`!$('rmGo').disabled`,B));
  // 송출 끝
  await ev(`await liveWipe()`);is('송출을 끝내면 폰에 송출 중인 컴퓨터가 없다고 뜸',await until(`!rmS&&$('rmMsg').textContent.includes('송출 중인 컴퓨터가 없어요')&&$('rmGo').disabled`,B,8000));
  is('송출 끝나면 리모컨 방에서 나감',await ev(`return !rmLive`));
  await key('Escape',B);is('Esc로 리모컨 닫기 · 뒤 화면이 돌아옴',await ev(`return !rmOn()&&!rmCh&&!document.body.classList.contains('rmonly')&&getComputedStyle($('app')||document.querySelector('main')||document.body.firstElementChild).display!=='none'`,B));
  // 읽기 전용 보기에서는 못 엶
  await ev(`VIEW={id:'x'};rmOpen();const r=!rmOn();VIEW=null;return r`,B).then(v=>is('읽기 전용 보기에서는 리모컨을 못 엶',v));
  const mine=errs.filter(e=>/rm|live|remote/i.test(e));is('리모컨·송출 코드 오류 없음',!mine.length);if(mine.length)console.log(mine.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.message);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
