// 송출 화면 시험: node 시험/송출.mjs  (크롬만 있으면 돼요. 실제 서버에는 붙지 않아요)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-live-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
// 크롬이 답을 안 하면 끝없이 기다리지 않고 어디서 걸렸는지 알리고 멈춤
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method+' '+JSON.stringify(params).slice(0,300)));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async id=>{const s=(await send('Target.attachToTarget',{targetId:id,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable','Network.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
let S=await attach((await pages())[0].targetId);const main=(await pages())[0].targetId;
const ev=async(e,s=S)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=40000,s=S)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(150);}return false;};
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};
const key=async(k,code,s=S)=>{const vk={ArrowRight:39,ArrowLeft:37,Enter:13,' ':32}[k]||k.toUpperCase().charCodeAt(0);if(process.env.HEAD){await send('Page.bringToFront',{},s);await z(250);}for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:code||k,windowsVirtualKeyCode:vk},s);await z(350);};
const open=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`);await z(1500);await ev(`$('gate').classList.remove('on');if(document.body.classList.contains('lkhide'))$('lkTog').click()`);};  // 꾸미기 칸은 처음엔 접혀 있어요(12-05) → 펴고 시험
// 송출 창 그림의 지문 (실제로 보이는 픽셀)
const pix=s=>ev(`const c=document.getElementById('c'),d=c.getContext('2d').getImageData(0,0,1920,1080).data;let h=0;for(let i=0;i<d.length;i+=404)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h+':'+[...d.slice(0,3)]`,s);
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
try{
  await ev(`localStorage`).catch(()=>{});await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await ev(`for(const [id,v] of [['outText','만복의 근원 하나님\\n온 백성 찬송 드리고\\n\\n저 천사여 찬송하세\\n찬송 성부 성자 성령\\n\\n아멘 아멘\\n아멘'],['wordText','요한복음 3:16\\n하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니\\n\\n이는 저를 믿는 자마다\\n멸망치 않고 영생을 얻게'],['quoteText','시편 23:1\\n여호와는 나의 목자시니\\n내가 부족함이 없으리로다']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
    LOOK.quote.quoteStyle='caption';setPage('slides')`);await z(1500);
  // 배경·로고 넣는 칸
  await ev(`lookTab='song';MEDIA.song=null;setPage('slides')`);await z(700);
  is('넣기 줄: 테마·텍스트·도형·미디어·배경·로고 한 줄',await ev(`const r=document.querySelector('#lookCtl .tp-add');return !!r&&[...r.children].map(c=>c.dataset.ins).join()==='theme,text,shape,media,bg,logo'&&!document.querySelector('#lookCtl .media2')`));
  await ev(`const c=document.createElement('canvas');c.width=160;c.height=90;c.getContext('2d').fillStyle='#964';c.getContext('2d').fillRect(0,0,160,90);const b=await new Promise(r=>c.toBlob(r)),dt=new DataTransfer();dt.items.add(new File([b],'a.png',{type:'image/png'}));const i=document.querySelector('#lookCtl [data-ins=logo] input');i.files=dt.files;i.dispatchEvent(new Event('change'))`);
  is('로고를 넣으면 그 자리에 작은 그림과 ×',await until(`MEDIA.logo&&document.querySelector('#lookCtl [data-ins=logo] .tp-th')&&document.querySelector('#lookCtl [data-ins=logo] .tp-x')`,5000));
  await ev(`document.querySelector('#lookCtl [data-ins=logo] .tp-x').click()`);await z(300);is('×로 로고를 지움',await ev(`return !MEDIA.logo&&!document.querySelector('#lookCtl [data-ins=logo] .tp-th')`));await ev(`setRib(null)`);
  // 호감 매뉴얼
  is('왼쪽 메뉴에는 없고 설정에 있음',await ev(`openSet();return !document.getElementById('openMan')&&$('setMan').getBoundingClientRect().width>0`));is('의견 보내기 단추',await ev(`return $('openMail').textContent.includes('의견 보내기')`));await ev(`$('setMan').click()`);await z(900);is('설정에서 매뉴얼이 열림',await ev(`return $('manDlg').open&&!$('setbox').classList.contains('on')`));const tabs=await ev(`return MAN.length`);let full=0;
  for(let i=0;i<tabs;i++){await ev(`$('manToc').children[${i}].click()`);await z(250);if(await ev(`const im=[...$('manPage').querySelectorAll('img')];for(const x of im){x.loading='eager';await x.decode().catch(()=>{});}return MAN[${i}][0]==='news'?$('manPage').textContent.includes('1.0'):im.length>1&&im.every(x=>x.naturalWidth>100)`))full++;}
  is('매뉴얼 주제 10칸이 모두 채워짐',tabs===10&&full===10);
  await ev(`showMan('song')`);await z(300);await shot('6-man.png',S);await ev(`$('manPage').querySelector('.mango button').click()`);is('화면 열기 단추',await ev(`return !$('manDlg').open&&curPage==='song'`));
  await ev(`$('gate').classList.add('on');$('gMan').click()`);await z(500);is('로그인 전: 카카오로 시작하기만 보임',await ev(`const b=$('manPage').querySelector('.mango button');return $('manDlg').open&&(!b||b.textContent==='카카오로 시작하기')`));await ev(`$('manX').click()`);await z(300);await shot('7-gate.png',S);
  await ev(`$('gate').classList.remove('on')`);
  // 새 소식
  const news=(when)=>ev(`sb.auth.getSession=async()=>({data:{session:{user:{created_at:'${when}'}}}});window.__n=0;await startNews(()=>window.__n++);return $('newsDlg').open`);
  await ev(`localStorage.removeItem('cj_newsSeen')`);is('예전부터 쓰던 사람에게 새 소식이 뜸',await news('2026-11-01T00:00:00Z')===true);await z(300);await shot('8-news.png',S);
  await ev(`$('newsOk').click()`);await z(300);is('확인하면 다음 창으로 넘어감',await ev(`return __n===1`));is('두 번째는 안 뜸',await news('2026-11-01T00:00:00Z')===false);
  await ev(`localStorage.removeItem('cj_newsSeen')`);is('처음 온 사람에게는 안 뜸',await news('2027-01-01T00:00:00Z')===false&&await ev(`return __n===1`));
  await ev(`localStorage.removeItem('cj_newsSeen');LIVE={}`);is('송출 중에는 안 뜨고 다음에 뜸',await news('2026-11-01T00:00:00Z')===false&&await ev(`LIVE=null;return store.get('newsSeen','')===''`));
  await ev(`setPage('slides')`);await z(900);
  const total=await ev(`return allShots().length`);is(`화면이 생김 (${total}장)`,total>=3);is('투명 자막 화면이 들어 있음',await ev(`return allShots().some(isCaption)`));
  // 참고 구절 자막(투명)도 검사
  await z(300);is('송출 단추가 맨 위 줄, 미리보기 오른쪽 선에 맞춤',await ev(`const r=$('rgLive'),b=$('dlLive').getBoundingClientRect(),p=$('pbar').getBoundingClientRect();return r.parentElement.matches('header.doc')&&Math.abs(b.right-(p.left-28))<3&&b.bottom<=document.querySelector('header.doc').getBoundingClientRect().bottom`));
  is('폭 1440에서도 송출 단추가 다 보임',await ev(`const r=$('dlLive').getBoundingClientRect();return r.width>0&&r.right<=innerWidth&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('#dlLive')!==null`));
  is('참고 구절에서도 하나만 남아 있음',await ev(`lookTab='quote';buildLookUI();await 0;await 0;const ok=document.querySelectorAll('#dlLive').length===1;lookTab='song';buildLookUI();return ok`));
  await ev(`setPage('slides');$('dlLive').click()`);is('받아 두기가 끝나 시작 단추가 켜짐',await until(`!$('lvStart').disabled`));await shot('1-start.png',S);
  await ev(`$('lvStart').click()`);await z(1500);
  const popT=async()=>(await pages()).find(t=>t.targetId!==main);let pt=await popT();is('송출 창이 열림',!!pt);let P=await attach(pt.targetId);await z(500);
  const first=await pix(P);await ev(`document.documentElement.dataset.theme='light'`);await z(300);await shot('2-console.png',S);await shot('3-output.png',P);
  await key('ArrowRight');const second=await pix(P);is('→ 로 넘기면 송출 창 그림이 바뀜',first!==second);
  await key('ArrowLeft');is('← 로 돌아오면 첫 그림과 같음',await pix(P)===first);
  await key(' ','Space');is('스페이스로 한 장만 넘어감',await ev(`return LIVE.i`)===1);
  await key('ArrowRight','ArrowRight',P);is('송출 창에서 눌러도 넘어감',await ev(`return LIVE.i`)===2);
  await key('1','Digit1');await key('Enter');is('번호+Enter로 바로 감',await ev(`return LIVE.i`)===0);
  await key('b','KeyB');is('검은 화면',(await pix(P)).endsWith(':0,0,0'));await key('b','KeyB');is('검은 화면 풀면 돌아옴',await pix(P)===first);
  await key('c','KeyC');const cl=await pix(P);is('자막만 지움 (글자 없음 · 검정 아님)',cl!==first&&!cl.endsWith(':0,0,0'));await key('c','KeyC');
  await ev(`$('lvBgGreen').click()`);await z(600);is('초록 배경',(await pix(P)).endsWith(':0,177,64'));await shot('4-green.png',P);is('초록 배경 단추가 켜짐 표시',await ev(`return $('lvBgGreen').getAttribute('aria-pressed')==='true'`));await ev(`$('lvBgGreen').click()`);await z(500);is('한 번 더 누르면 꺼짐',await ev(`return $('lvBgGreen').getAttribute('aria-pressed')==='false'`));
  is('배경으로 돌아오면 첫 그림과 같음',await pix(P)===first);
  // 문구 · 배치
  is('ON AIR 표시등(편집 쪽과 같은 아이콘, 맨 위는 깜빡임) · 원본·전체 화면 단추는 없음',await ev(`return $('lvSt').textContent==='ON AIR'&&!!$('lvSt').querySelector('.ph-broadcast')&&getComputedStyle($('dlLive')).animationName==='onair'&&!$('lvPill')&&$('lvSt').classList.contains('on')&&$('dlLive').classList.contains('onair')&&$('lvNowT').textContent==='현재 슬라이드'&&!$('lvBgPic')&&!$('lvFull')&&!document.getElementById('lvOrd')`));
  // 파워포인트 발표자 보기처럼 (2026-11-29 호감): 이전·다음은 현재 슬라이드 아래 가운데 · ON AIR는 오른쪽 위 구석 · 아래 띠는 한 줄 · 현재가 다음보다 2배 넘게 큼 · 화면 전체는 안 밀림
  is('이전·다음이 현재 슬라이드 아래 가운데',await ev(`const a=$('lvPrev').getBoundingClientRect(),b=$('lvGo').getBoundingClientRect(),c=$('lvNow').getBoundingClientRect();return Math.abs((a.left+b.right)/2-(c.left+c.right)/2)<6&&a.top>c.bottom`));
  is('ON AIR는 오른쪽 위 구석 · 아래 띠는 한 줄 · 현재:다음 파워포인트처럼 2.5배 넘게(2026-11-29 호감)',await ev(`const o=$('lvSt').getBoundingClientRect(),W=$('livebox').clientWidth,g=$('lvGrid'),tops=new Set([...g.children].map(b=>Math.round(b.getBoundingClientRect().top))),n=$('lvNow').getBoundingClientRect().width,x=$('lvNext').getBoundingClientRect().width;return W-o.right<30&&o.top<20&&tops.size===1&&n>x*2.5&&$('livebox').scrollHeight<=$('livebox').clientHeight+1`));
  // 12-10 호감: 다음 슬라이드 아래 순서 목록이 좁고 짧아지면 줄이 눌려 글이 겹쳐 보였어요 → 칸이 좁아 두 줄이 돼도 줄마다 제 높이
  is('순서 목록: 좁고 짧은 칸에서도 줄끼리 안 겹침',await ev(`const o=$('lvOrder'),sd=o.parentElement,k=o.style.cssText,k2=sd.style.cssText;sd.style.width='200px';sd.style.flex='none';o.style.cssText='max-height:60px;flex:none';await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const bs=[...o.children];const bad=bs.filter(b=>b.scrollHeight>b.clientHeight+1).length;let ov=0;for(let i=1;i<bs.length;i++)if(bs[i-1].getBoundingClientRect().bottom>bs[i].getBoundingClientRect().top+1)ov++;o.style.cssText=k;sd.style.cssText=k2;return bs.length>1&&!bad&&!ov`));
  is('순서 목록: 칸이 짧아도 지금 순서가 보임',await ev(`const o=$('lvOrder'),k=o.style.cssText;o.style.cssText='max-height:34px;flex:none';o.scrollTop=0;liveMove(LIVE.slides.length-1);await new Promise(r=>setTimeout(r,120));const b=o.querySelector('.now').getBoundingClientRect(),R=o.getBoundingClientRect(),ok=b.top>=R.top-1&&b.bottom<=R.bottom+1;o.style.cssText=k;liveMove(0);return ok`));
  // 12-10 호감: 칸 크기 끌어 조절 — 현재↔다음 경계(손잡이 화살표로), 아래 띠, 기억, 두 번 누르면 원래대로, 손잡이에선 장이 안 넘어감
  {await ev(`window.__af=document.activeElement;return 1`);const w0=await ev(`return document.querySelector('.lvside').offsetWidth`),i0=await ev(`return LIVE.i`),n0=await ev(`return document.querySelector('.lvstage').clientWidth`);
   await ev(`$('lvSzSide').focus();return 1`);for(let k=0;k<3;k++)await key('ArrowLeft','ArrowLeft');await z(300);
   const w1=await ev(`return document.querySelector('.lvside').offsetWidth`),n1=await ev(`return document.querySelector('.lvstage').clientWidth`);
   console.log('  너비',w0,'→',w1,'· 현재 장 칸',Math.round(n0),'→',Math.round(n1),'· 장',i0,await ev(`return LIVE.i`));
   is('현재·다음 경계를 왼쪽으로: 다음 칸 넓어지고 현재 장 작아짐 · 장은 그대로',w1>=w0+50&&n1<n0&&await ev(`return LIVE.i`)===i0);
   is('정한 너비를 이 컴퓨터에 기억',await ev(`return store.get('lvSize',{}).side`)===w1);
   const hs=await ev(`const h=$('lvSzSide').getBoundingClientRect(),a=$('lvNow').getBoundingClientRect(),b=document.querySelector('.lvside').getBoundingClientRect();return h.left>=a.right-2&&h.right<=b.left+2&&h.height>100`);
   is('경계 손잡이는 현재 장과 다음 칸 사이',hs);
   await ev(`$('lvSzSide').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));return 1`);await z(300);
   is('두 번 누르면 원래 너비',Math.abs(await ev(`return document.querySelector('.lvside').offsetWidth`)-w0)<=2&&!(await ev(`return store.get('lvSize',{}).side`)));
   const t0=await ev(`return $('lvGrid').querySelector('button').offsetWidth`);await ev(`$('lvSzThumb').focus();return 1`);
   for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'ArrowUp',code:'ArrowUp',windowsVirtualKeyCode:38},S);await z(300);
   const t1=await ev(`return $('lvGrid').querySelector('button').offsetWidth`);
   is('아래 슬라이드 띠 손잡이를 위로: 썸네일이 커짐',t1>t0&&await ev(`return LIVE.i`)===i0);
   await ev(`$('lvSzThumb').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));return 1`);await z(200);
   is('띠도 두 번 누르면 원래 크기',Math.abs(await ev(`return $('lvGrid').querySelector('button').offsetWidth`)-t0)<=1);
   await ev(`$('lvSzThumb').focus();return 1`);await key('b','KeyB');await z(200);is('손잡이를 고른 채로도 B(검은 화면) 같은 단축키는 됨',await ev(`return LIVE.black`));await key('b','KeyB');await z(200);await ev(`document.activeElement.blur();window.__af?.focus?.();return 1`);}
  // 끌어서 순서 바꾸기 (첫 화면을 맨 뒤로)
  const ids=()=>ev(`return LIVE.slides.map(x=>x.id).join()`),o0=await ids();
  await ev(`const g=$('lvGrid').children,a=g[0],b=g[g.length-1],dt=new DataTransfer(),r=b.getBoundingClientRect();a.dispatchEvent(new DragEvent('dragstart',{dataTransfer:dt,bubbles:true}));for(const t of ['dragover','drop'])b.dispatchEvent(new DragEvent(t,{dataTransfer:dt,clientX:r.right-4,clientY:r.top+9,bubbles:true,cancelable:true}));a.dispatchEvent(new DragEvent('dragend',{dataTransfer:dt}))`);await z(500);
  is('끌면 순서가 바뀜',await ids()!==o0&&(await ids()).split(',').pop()===o0.split(',')[0]);is('나가 있는 화면은 그대로 따라감',await pix(P)===first&&await ev(`return LIVE.i===LIVE.slides.length-1`));
  const o1=await ids();
  // 편집 → 바로 반영. 사람이 편집 화면을 만지기 전(저절로 바뀐 것)에는 안 나감
  const fix=t=>ev(`const s0=songGroups().flatMap(g=>g.items).find(x=>x.type==='song'),w=$('outText');w.value=w.value.replace(s0.lines[0],s0.lines[0]+' ${t}');w.dispatchEvent(new Event('input',{bubbles:true}))`);
  await fix('가');is('사람이 안 만졌는데 바뀌면 알림만',await until(`!$('lvChg').classList.contains('hidden')`,6000)&&await pix(P)===first);
  await ev(`$('lvEdit').click()`);for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:720,y:160,button:'left',clickCount:1},S);
  const t1=Date.now();await fix('나');let fast=0;while(Date.now()-t1<8000){if(await ev(`return LIVE.sig===liveSig()`)){fast=Date.now()-t1;break;}await z(60);}
  await z(400);const edited=await pix(P);is(`편집하면 단추 없이 나감 (${fast}ms)`,fast>0&&edited!==first);is('바꾼 송출 순서는 지켜짐',await ids()===o1);
  // 팀원이 바꾼 모양은 저절로 안 나감
  // 모양이 예배에 저장 안 된 예전 예배(SL.own=false)는 교회 모양을 따라가요 — 팀원이 교회 모양을 바꾼 경우 (2026-11-30 예배마다 모양)
  await ev(`SL.own=false;teamApply('look',{...LOOK,song:{...LOOK.song,size:LOOK.song.size+1}})`);await z(2500);is('팀원이 바꾼 모양은 저절로 안 나감',await pix(P)===edited);
  await ev(`$('dlLive').click()`);is('팀원 모양 알림',await until(`!$('lvChg').classList.contains('hidden')&&$('lvChgTx').textContent.includes('팀원')`,4000));
  await ev(`$('lvApply').click()`);is('반영을 누르면 나감',await until(`LIVE.sig===liveSig()&&$('lvChg').classList.contains('hidden')`)&&(await z(800),await pix(P))!==edited);
  await ev(`$('lvOrder0').click()`);is('원래 순서로',await ids()===o0);
  // 인터넷 끊기 → 처음부터 끝까지, 창 닫았다 열기
  const off=v=>Promise.all([S,P].map(s=>send('Network.emulateNetworkConditions',{offline:v,latency:0,downloadThroughput:-1,uploadThroughput:-1},s)));
  await off(true);const seen=[];await ev(`liveMove(0)`);await z(400);for(let i=0;i<total;i++){seen.push(await pix(P));await key('ArrowRight');}
  is('인터넷 없이 끝까지 넘어감 (모두 다른 그림)',new Set(seen).size===total);
  await ev(`liveMove(1)`);await z(400);const keep=await pix(P);
  await send('Target.closeTarget',{targetId:pt.targetId});is('창이 닫히면 알림이 뜸',await until(`!$('lvGone').classList.contains('hidden')`,6000));await shot('5-closed.png',S);
  await ev(`$('lvReopen').click()`);await z(1500);pt=await popT();P=await attach(pt.targetId);await z(400);is('인터넷 없이 다시 열면 같은 화면',await pix(P)===keep);
  await off(false);
  // 조작 창 새로고침
  await ev(`liveMove(2);LIVE.bg='green';liveNow()`);await z(600);const kg=await pix(P);await open();
  is('새로고침 뒤 맨 위 단추가 송출 이어가기',await until(`LIVE&&$('dlLive').textContent.includes('송출 이어가기')`,8000));is('같은 자리 · 같은 배경',await ev(`return LIVE.i===2&&LIVE.bg==='green'`));
  is('새로고침해도 송출 창은 그대로 남음',!!(await popT())&&await pix(P)===kg);
  await ev(`$('dlLive').click()`);await ev(`$('lvReopen').click()`);await z(800);is('다시 이어지고 창은 하나',(await pages()).length===2);
  await key('ArrowLeft');is('이어서 넘기면 송출 창이 바뀜',await pix(P)!==kg);
  await key('ArrowRight','ArrowRight',P);is('이어진 뒤 송출 창 키도 됨',await ev(`return LIVE.i`)===2);
  // 전체 화면: 크롬은 시험이 흉내 낸 클릭에는 전체 화면을 안 내줘서, 요청을 보내는지만 봐요 (진짜 전환은 손으로 확인)
  await ev(`window.__f=0;const o=document.documentElement;o.requestFullscreen=()=>{window.__f++;return Promise.resolve();}`,P);
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:200,y:200,button:'left',clickCount:1},P);await z(500);
  is('송출 창을 누르면 전체 화면을 요청함',await ev(`const n=window.__f;delete document.documentElement.requestFullscreen;return n===1`,P));
  is('편집으로 돌아가면 지금 나가는 장이 크게 열림',await ev(`const W=ms=>new Promise(r=>setTimeout(r,ms));liveShow();await W(200);const id=LIVE.slides[LIVE.i].id;$('lvEdit').click();await W(400);const L=songGroups().flatMap(g=>g.items.map((sc,n)=>g.items[0].type+(g.chunk??'')+':'+n)),ok=$('slidebox').classList.contains('on')&&L[sbI]===id;closeSlide();liveShow();return ok`));
  const ms=await ev(`const g=songGroups,one=g();window.__g=songGroups;songGroups=()=>one.map(x=>({...x,items:Array(20).fill(x.items[0])}));const t=performance.now(),d=await liveBake();songGroups=g;return Math.round((performance.now()-t))+'ms · '+d.slides.length+'장 · '+(d.slides.reduce((a,s)=>a+s.full.size+s.clear.size+s.green.size+s.thumb.size,0)/1048576).toFixed(1)+'MB'`);console.log('받아 두는 시간',ms);
  is('송출 중에는 다른 탭에서도 맨 위 ON AIR가 보임',await ev(`setPage('song');await new Promise(r=>setTimeout(r,300));const r=$('dlLive').getBoundingClientRect().width>0;setPage('slides');return r`));
  // 움직이는 색 (2026-12-02): 송출 창에선 뒤 캔버스(m)에서 색이 흐르고 글자 캔버스(c)는 글자만
  await ev(`liveShow();SBG={song:{b:'m:1b2a4e-4b3f8f-2f6f9f',d:10,s:5}};saveSession();bgChanged();$('dlLive').click();await new Promise(r=>setTimeout(r,300));if(!$('lvChg').classList.contains('hidden'))$('lvApply').click();return 1`);
  is('움직이는 색 장은 글자만 따로 구워 둠',await until(`LIVE.sig===liveSig()&&LIVE.slides.some(s=>s.motion&&s.text)&&LIVE.slides.filter(s=>s.motion).every(s=>s.text&&s.motion.s===5&&s.motion.d===10)`,15000));
  const mv=`const m=document.getElementById('m');if(!m||m.style.display==='none')return 'off';const d=m.getContext('2d').getImageData(0,0,640,360).data;let h=0;for(let i=0;i<d.length;i+=404)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h`;
  const ca=`const d=document.getElementById('c').getContext('2d').getImageData(0,0,1920,1080).data;let z=0,o=0;for(let i=3;i<d.length;i+=4*97)d[i]?o++:z++;return [z,o]`;
  await ev(`LIVE.bg='pic';LIVE.clear=LIVE.black=false;liveMove(LIVE.slides.findIndex(s=>s.motion&&!s.blank))`);await z(700); // 앞 시험이 초록 배경으로 두고 끝나요
  {const a=await ev(mv,P);await z(600);const b=await ev(mv,P),[zr,on]=await ev(ca,P);is('송출 창: 뒤에서 색이 흐르고 앞은 글자만 (투명한 곳·글자 둘 다)',a!=='off'&&a!==b&&zr>0&&on>0);}
  await shot('6-motion.png',P);
  await key('b','KeyB');is('검은 화면이면 색도 멈추고 숨김',await ev(mv,P)==='off'&&(await pix(P)).endsWith(':0,0,0'));await key('b','KeyB');
  await key('c','KeyC');{const[zr,on]=await ev(ca,P);is('자막만 지우면 흐르는 색만',await ev(mv,P)!=='off'&&on===0);}await key('c','KeyC');
  await ev(`$('lvBgGreen').click()`);await z(500);is('초록 배경이면 색 숨김',await ev(mv,P)==='off'&&(await pix(P)).endsWith(':0,177,64'));await ev(`$('lvBgGreen').click()`);await z(300);
  await ev(`liveMove(LIVE.slides.findIndex(s=>!s.motion))`);await z(500);is('보통 장으로 넘기면 색 숨김 · 그림은 그대로 나감',await ev(mv,P)==='off'&&!(await pix(P)).endsWith(':0,0,0'));
  await ev(`liveMove(LIVE.slides.findIndex(s=>s.motion&&!s.blank))`);await z(500);is('다시 오면 다시 흐름',await ev(mv,P)!=='off');
  await ev(`SBG={};saveSession();bgChanged();$('dlLive').click();await new Promise(r=>setTimeout(r,300));if(!$('lvChg').classList.contains('hidden'))$('lvApply').click();return 1`);
  is('움직이는 색을 빼면 송출 창도 색 숨김',await until(`LIVE.sig===liveSig()&&!LIVE.slides.some(s=>s.motion)`,15000)&&(await z(500),await ev(mv,P))==='off');
  // 끝내고 다시 송출해도 흐름 (2026-12-04 호감: 다시 연 송출 창에서 안 움직임 — 앞 창 시계가 남아 새 창은 그만큼 안 그렸던 것). 말씀에 넣은 색도
  await ev(`SBG={song:{b:'m:1b2a4e-4b3f8f-2f6f9f',s:3},word:{b:'m:3b1d45-8e3a5a-c46a3a',s:3}};saveSession();bgChanged();$('dlLive').click();await new Promise(r=>setTimeout(r,300));if(!$('lvChg').classList.contains('hidden'))$('lvApply').click();return 1`);
  await until(`LIVE&&LIVE.sig===liveSig()`,15000);await ev(`$('lvEnd').click()`);await z(1200);
  await ev(`setPage('slides');$('dlLive').click()`);await until(`!$('lvStart').disabled`);await ev(`$('lvStart').click()`);await z(1500);pt=await popT();P=await attach(pt.targetId);await z(400);
  for(const t of ['song','word']){await ev(`LIVE.bg='pic';LIVE.clear=LIVE.black=false;liveMove(LIVE.slides.findIndex((s,i)=>s.motion&&!s.blank&&LIVE.slides[i].id.startsWith('${t}')));return 1`);await z(600);
    const a=await ev(mv,P);await z(600);const b=await ev(mv,P);is(`끝내고 다시 연 송출 창에서도 색이 흐름 (${t==='song'?'찬양':'말씀'})`,a!=='off'&&a!==0&&a!==b);}
  // 하루 지난 것 · 나가기
  await ev(`$('lvEnd').click()`);await z(900);is('끝내면 창이 닫히고 저장한 그림도 지워짐',(await pages()).length===1&&await ev(`return (await liveKv('readonly',o=>o.getAllKeys())).length`)===0);
  await ev(`await liveKv('readwrite',o=>o.put({at:Date.now()-25*3600e3,ch:'x'},'data:x'))`);await open();await z(800);is('하루 지난 그림은 지워짐',await ev(`return (await liveKv('readonly',o=>o.getAllKeys())).length`)===0);
  const mine=errs.filter(e=>/live|man|news/i.test(e));is('송출·매뉴얼 코드 오류 없음',!mine.length);if(mine.length)console.log(mine.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.message);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
