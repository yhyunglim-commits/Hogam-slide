// 사이드바 · 예배 보관함 시험: node 시험/사이드바.mjs  (1분 안팎)
// 아래 칸 한 줄 · 옆 메뉴 네 개(새로 만들기·예배·찬양 보관함·휴지통) · 예배 보관함 최근 5개 · 이름 고치기 · 전체 보기 창(찾기·종류·열기·복사해서 새 예배로) · 곡 목록이 아래 칸에 안 깔림 (2026-11-30)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-direct-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}if(d.method==='Debugger.paused'){console.log('[멈춘 순간]',d.params.callFrames.slice(0,12).map(f=>(f.functionName||'(익명)')+':'+(f.location.lineNumber+1)).join(' < '));}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
// 크롬이 답을 안 하면 끝없이 기다리지 않고 어디서 걸렸는지 알리고 멈춤
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{if(globalThis.S0)ws.send(JSON.stringify({id:++n,method:'Debugger.pause',params:{},sessionId:globalThis.S0})); /* 멈추면 그 순간 도는 코드를 찍어요 */delete wait[id];j(new Error('60초 동안 답 없음: '+method+' '+JSON.stringify(params).slice(0,300)));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async id=>{const s=(await send('Target.attachToTarget',{targetId:id,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable','Network.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
let S=await attach((await pages())[0].targetId);globalThis.S0=S;await send('Debugger.enable',{},S);const main=(await pages())[0].targetId;
const ev=async(e,s=S)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=40000,s=S)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(150);}return false;};
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};
const key=async(k,code,s=S)=>{const vk={ArrowRight:39,ArrowLeft:37,Enter:13,' ':32}[k]||k.toUpperCase().charCodeAt(0);if(process.env.HEAD){await send('Page.bringToFront',{},s);await z(250);}for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:code||k,windowsVirtualKeyCode:vk},s);await z(350);};
const open=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`);await z(1500);await ev(`$('gate').classList.remove('on')`);};
// 송출 창 그림의 지문 (실제로 보이는 픽셀)
const pix=s=>ev(`const c=document.getElementById('c'),d=c.getContext('2d').getImageData(0,0,1920,1080).data;let h=0;for(let i=0;i<d.length;i+=404)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h+':'+[...d.slice(0,3)]`,s);
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
try{
  await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:760,deviceScaleFactor:1,mobile:false},S);
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));closeConti&&closeConti();document.body.classList.add('railpinned');
    const D=864e5,now=Date.now(),info=IMARK+JSON.stringify({id:'n1',k:'notice',body:'대표기도\\n김은혜 권사'});
    const mk=(i,name,song,days,by)=>({id:'t'+i,name,text:[song?'주 하나님 지으신 모든 세계\\n내 마음 속에 그리어 볼 때':'',info].filter(Boolean).join(gapStr()),results:song?[{title:song,sections:[{label:'1절',slides:[['주 하나님 지으신 모든 세계']]}]}]:[],verseIn:i%2?'요한복음 3:16':'',bTitle:'',created:now-days*D,updated:now-days*D,by});
    SESS=[mk(1,'11월 22일 주일예배','주 하나님 지으신 모든 세계',8,'윤형림'),mk(2,'11월 25일 수요예배','',5,'장광수'),mk(3,'새벽기도회','은혜 아니면',3,'윤형림'),mk(4,'추수감사 찬양제','나 같은 죄인',40,'윤형림'),mk(5,'11월 15일 주일예배','하나님의 은혜',15,'윤형림'),mk(6,'11월 8일 주일예배','',22,'윤형림'),mk(7,'금요기도회','',1,'윤형림')];
    curSess='t6';loadSession('t6');renderHist();await W(600);return 1`);
  // 탭·즐겨찾기 아이콘: 앱·약관·개인정보 모든 쪽에 같은 주소(버전 포함)로 연결 (2026-12-02 호감: 사파리가 옛 로고를 기억)
  {const icons=f=>(fs.readFileSync(path.join(ROOT,f),'utf8').match(/<link rel="(?:icon|apple-touch-icon)"[^>]*>/g)||[]).join('\n'),I=icons('index.html');
   is('아이콘 연결이 모든 쪽에 같은 버전으로',/\?v=\d+/.test(I)&&I.split('\n').length===4&&['terms.html','terms2.html','privacy.html','privacy2.html'].every(f=>icons(f)===I));}
  // 아래 줄 톱니와 메일 아이콘 높이·색이 같음 (2026-12-02 호감)
  is('아래 줄 톱니와 메일 아이콘이 나란함',await ev(`const g=document.querySelector('.rail .megear i').getBoundingClientRect(),m=document.querySelector('#openMail i').getBoundingClientRect(),c=e=>getComputedStyle(document.querySelector(e)).color;return Math.abs((g.top+g.bottom)-(m.top+m.bottom))<2&&c('.rail .megear i')===c('#openMail i')`));
  // 앱 이름은 '호감슬라이드' 한 가지 (2026-12-02 호감)
  is('앱 이름이 어디서나 호감슬라이드 (첫 화면 왼쪽 위만 HOGAMSLIDE와 번갈아, 읽어 주는 이름은 호감슬라이드)',await ev(`const b=[...document.querySelectorAll('.brandtx')],L=document.querySelector('.brandtx.lname');return b.length>=2&&b.every(x=>x===L?x.getAttribute('aria-label')==='호감슬라이드'&&[...x.children].map(c=>c.textContent).join('|')==='호감슬라이드|HOGAMSLIDE':x.textContent.trim()==='호감슬라이드')&&!/HOGAM ?SLIDE|호감 슬라이드/.test(document.body.innerHTML.replace(L?L.outerHTML:'',''))`));
  is('사이드바 이름이 예배 보관함이고 전체 보기가 있음',await ev(`return document.querySelector('[data-sec=hist] .rfold').textContent.includes('예배 보관함')&&$('svOpen').textContent==='전체 보기'&&!$('svOpen').hidden`));
  is('사이드바에는 최근 5개만 (지금 여는 오래된 예배도 포함)',await ev(`const li=[...$('histList').children];return li.length===5&&li.some(x=>x.classList.contains('on'))`));
  is('개수가 보임',await ev(`return $('svCount').textContent==='7개'`));
  // 옆 메뉴: 새로 만들기 · 예배 보관함 · 찬양 보관함 · 휴지통 (12-06 호감: 순서 넣기 뺌) · 맨 위 예배 이름은 바로 고침, 교회 단추는 설정으로 (12-23 호감)
  is('순서 넣기·교회 단추는 없고 맨 위에 예배 이름 칸 · 고치면 예배 이름이 바뀜',await ev(`const t=$('docTitle'),n0=t.value;t.focus();t.value='사이드바 이름 고침';t.dispatchEvent(new Event('input'));saveSession();await W(200);const r=!$('contiOpen')&&!$('churchBtn')&&t.offsetParent!==null&&!!t.closest('.railch')&&SESS.find(x=>x.id===curSess).name==='사이드바 이름 고침';t.value=n0;t.dispatchEvent(new Event('input'));saveSession();await W(100);t.blur();return r`));
  is('설정 창에 교회 정보 (로그인한 교회) → 교회 창',await ev(`const m0=me,c0=CHURCHES;me={church:'c1',role:'admin',id:'u1'};CHURCHES=[{id:'c1',name:'은혜교회',my:'관리자'}];renderChurch();openSet();await W(200);const v=!$('setChInfo').hidden;$('setChInfo').click();await W(300);const r=v&&!$('setbox').classList.contains('on')&&$('chDlg').open;$('chDlg').close();me=m0;CHURCHES=c0;renderChurch();return r`));
  is('펼쳤을 때: 새로 만들기 · 예배 보관함 · 찬양 보관함 · 휴지통 (휴지통은 비어도 보임)',await ev(`TRASH.length=0;renderTrash();const t=[$('newSess').textContent.trim(),document.querySelector('[data-sec=hist] .rfold').textContent.trim(),document.querySelector('[data-sec=lib] .rfold').textContent.trim(),$('trashOpen').textContent.trim()];return t.join(',')==='새로 만들기,예배 보관함,찬양 보관함,휴지통'&&$('trashOpen').offsetParent!==null`));
  await ev(`document.body.classList.remove('railpinned');document.activeElement?.blur();return 1`);await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:900,y:500},S);await z(500);
  is('접었을 때도 같은 이름 같은 순서',await ev(`const L=[$('newSess'),...document.querySelectorAll('.railsec>.ricon')].filter(e=>e.offsetParent!==null);const tops=L.map(e=>e.getBoundingClientRect().top);return L.map(e=>e.dataset.l).join(',')==='새로 만들기,예배 보관함,찬양 보관함,휴지통'&&tops.every((t,i)=>!i||t>tops[i-1])`));
  if(SHOT)await shot('사이드바-접힘.png',S);
  await ev(`document.body.classList.add('railpinned');return 1`);
  // 아래 칸 한 줄
  await ev(`me=me||{name:'윤형림',church:'test-church'};RU={me,at:Date.now(),d:{bytes:1.3*1048576,mb_limit:20}};AIQ={left:42.4,limit:0,month:0,free:12.4,paid:30};aiDraw();return 1`);
  is('아래 칸: 이름 밑에 AI 남은 횟수 한 줄',await ev(`const m=$('meAi');return !m.hidden&&m.textContent==='AI 42.4번 남음'&&m.offsetParent!==null`));
  is('용량 막대는 옆 메뉴에 안 보임',await ev(`return $('railUse').offsetParent===null`));
  is('의견 보내기는 아이콘 (이름은 그대로)',await ev(`const b=$('openMail');return b.textContent.includes('의견 보내기')&&b.getBoundingClientRect().width<40`));
  is('아래 칸이 한 줄 높이 (70px 안)',await ev(`return $('railFoot').getBoundingClientRect().height<72`));
  await ev(`RU.d.bytes=17*1048576;aiDraw();return 1`);
  is('용량이 80%를 넘으면 그 줄에 경고',await ev(`const m=$('meAi');return m.textContent==='AI 42.4번 남음 · 용량 85%'&&m.classList.contains('lo')`));
  is('곡 목록이 아래 칸 밑에 안 깔림',await ev(`for(const t of ['가','나','다','라','마','바','사','아','자','차','카','타'])LIB['곡'+t]={title:'곡'+t,result:{sections:[]},saved:Date.now()};renderLib();await W(200);const l=$('libList').getBoundingClientRect(),f=$('railFoot').getBoundingClientRect(),r=$('rail');return l.bottom<=f.top+1&&r.scrollHeight<=r.clientHeight+1`));
  is('예배 보관함 첫 줄이 안 잘림',await ev(`const u=$('histList'),a=u.firstElementChild.getBoundingClientRect(),b=u.getBoundingClientRect();return a.top>=b.top-1&&u.scrollTop===0`));
  // 전체 보기 창
  await ev(`$('svOpen').click();await W(300);return 1`);
  is('전체 보기 창이 열리고 7개가 달별로',await ev(`return $('svbox').classList.contains('on')&&$('svAll').querySelectorAll('[data-id]').length===7&&$('svAll').querySelectorAll('.mon').length>=2`));
  is('지금 여는 예배가 골라져 있고 표시됨',await ev(`return svSel==='t6'&&$('svAll').querySelector('.on .now')!==null`));
  is('종류: 있는 것만 (전체·주일·수요·금요·새벽·행사)',await ev(`return [...$('svChips').children].map(b=>b.textContent).join(',')==='전체,주일,수요,금요,새벽,행사'`));
  await ev(`$('svChips').querySelector('[data-k=sun]').click();await W(100);return 1`);
  is('주일만 누르면 주일예배 3개',await ev(`return $('svAll').querySelectorAll('[data-id]').length===3`));
  await ev(`$('svChips').querySelector('[data-k=all]').click();$('svQ').value='은혜 아니';$('svQ').dispatchEvent(new Event('input'));await W(100);return 1`);
  is('곡 제목으로 찾기',await ev(`const b=[...$('svAll').querySelectorAll('[data-id]')];return b.length===1&&b[0].dataset.id==='t3'&&$('svDetail').querySelector('h3').textContent==='새벽기도회'`));
  await ev(`$('svQ').value='장광수';$('svQ').dispatchEvent(new Event('input'));await W(100);return 1`);
  is('만든 사람으로 찾기',await ev(`const b=[...$('svAll').querySelectorAll('[data-id]')];return b.length===1&&b[0].dataset.id==='t2'`));
  await ev(`$('svQ').value='';$('svQ').dispatchEvent(new Event('input'));$('svAll').querySelector('[data-id=t1]').click();await W(100);return 1`);
  is('자세히: 찬양 · 말씀 · 순서',await ev(`const t=$('svDetail').textContent;return t.includes('주 하나님 지으신 모든 세계')&&t.includes('요한복음 3:16')&&t.includes('안내')`));
  is('새 이름: 같은 요일의 이번 날짜',await ev(`const n=svNewName(SESS.find(x=>x.id==='t1')),d=new Date();d.setDate(d.getDate()+((7-d.getDay())%7));return n===(d.getMonth()+1)+'월 '+d.getDate()+'일 주일예배'`));
  is('날짜 없는 이름은 (복사)',await ev(`return svNewName({name:'추수감사 찬양제',updated:Date.now()})==='추수감사 찬양제 (복사)'`));
  // 복사해서 새 예배로 (기본: 찬양·말씀 비움)
  await ev(`$('svCopy').click();await W(400);return 1`);
  is('복사: 새 예배가 열리고 창은 닫힘',await ev(`const c=curS();return !$('svbox').classList.contains('on')&&c.id!=='t1'&&$('docTitle').value===svNewName(SESS.find(x=>x.id==='t1'))`));
  is('복사: 순서는 남고 찬양·말씀은 비움',await ev(`const c=curS();return INFO.length===1&&INFO[0].k==='notice'&&!$('outText').value.trim()&&!(c.results||[]).length&&!c.verseIn`));
  is('복사: 원래 예배는 그대로',await ev(`const o=SESS.find(x=>x.id==='t1');return o.results.length===1&&o.text.includes('주 하나님')`));
  await ev(`openSv();await W(200);$('svAll').querySelector('[data-id=t5]').click();await W(100);$('svAllC').click();$('svCopy').click();await W(400);return 1`);
  is('찬양과 말씀도 같이 복사',await ev(`const c=curS();return c.id!=='t5'&&$('outText').value.includes('주 하나님')&&(c.results||[]).length===1`));
  // 이름 고치기는 예배 보관함에서 (옆 메뉴 이름 칸을 뺐어요, 12-06)
  await ev(`openSv();await W(200);$('svAll').querySelector('[data-id=t2]').click();await W(100);$('svRen').click();await W(50);const i=$('svDetail').querySelector('.svren');i.value='11월 25일 수요기도회';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await W(200);return 1`);
  is('보관함에서 다른 예배 이름 고치기',await ev(`return SESS.find(x=>x.id==='t2').name==='11월 25일 수요기도회'&&$('svDetail').querySelector('h3').textContent==='11월 25일 수요기도회'`));
  await ev(`$('svAll').querySelector('[data-id="'+curSess+'"]').click();await W(100);$('svRen').click();await W(50);const i=$('svDetail').querySelector('.svren');i.value='성탄 축하 예배';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await W(200);return 1`);
  is('지금 예배 이름도 고쳐짐',await ev(`return $('docTitle').value==='성탄 축하 예배'&&curS().name==='성탄 축하 예배'`));
  await ev(`closeSv();return 1`);
  // 열기
  await ev(`openSv();await W(200);$('svAll').querySelector('[data-id=t4]').click();await W(100);$('svGo').click();await W(400);return 1`);
  is('열기: 그 예배가 열림',await ev(`return curSess==='t4'&&$('docTitle').value==='추수감사 찬양제'&&!$('svbox').classList.contains('on')`));
  // 첫 장 미리보기
  is('첫 장 미리보기를 이 기기에 저장',await ev(`svThumbNow();return /^data:image\\/jpeg/.test(STHUMB.t4||'')`));
  // 서버에서 받은 것까지 쌓여도 이 기기엔 목록에 있는 최근 60개까지만 (저장 공간이 차면 예배 저장이 막혀서)
  is('이 기기 미리보기는 목록에 있는 것만 · 60개까지',await ev(`for(let i=0;i<90;i++)STHUMB['x'+i]='data:image/jpeg;base64,AA';thumbSave();const s=store.get('sthumb',{}),k=Object.keys(s);return k.length<=61&&!!s.t4&&!k.some(x=>/^x/.test(x))`));
  await ev(`openSv();await W(200);return 1`);
  is('창 목록과 자세히에 미리보기가 보임',await ev(`return !!$('svAll').querySelector('[data-id=t4] img.th')&&$('svDetail').querySelector('img.svbig')!==null`));
  await key('Escape');await z(200);
  is('Esc로 닫힘',await ev(`return !$('svbox').classList.contains('on')`));
  await shot('사이드바.png',S);
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
