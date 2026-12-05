// 디자인 테마 시험: node 시험/테마.mjs  (1분 안팎. 크롬만 있으면 돼요)
// 테마 6벌 입히기 · 말씀 배치 4가지 · 한영 병기(KJV) · 방송 자막 3가지 · 새 순서 2가지 · 테마 창 · 첫 화면 테마 줄 · 이 장만 꾸민 것 유지 (2026-11-29)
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
const open=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`);await z(1500);await ev(`$('gate').classList.remove('on');if(document.body.classList.contains('lkhide'))$('lkTog').click()`);};  // 꾸미기 칸은 처음엔 접혀 있어요(12-05) → 펴고 시험
// 송출 창 그림의 지문 (실제로 보이는 픽셀)
const pix=s=>ev(`const c=document.getElementById('c'),d=c.getContext('2d').getImageData(0,0,1920,1080).data;let h=0;for(let i=0;i<d.length;i+=404)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h+':'+[...d.slice(0,3)]`,s);
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
const THEMES_IDS=['light','dark','paper','navy','violet','coral'];
try{
  await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));for(const [id,v] of [['outText','주 하나님 지으신 모든 세계\\n내 마음 속에 그리어 볼 때'],['wordText','요한복음 3:16-17\\n16 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니\\n17 하나님이 그 아들을 세상에 보내신 것은'],['quoteText','열왕기하 18:4\\n모세가 만들었던 **놋뱀을** 부수고']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
    INFO=[{id:'a1',k:'cover',title:'감사주일',band:'THANKSGIVING',time:'오전 11시',note:''},{id:'a2',k:'sermon',title:'감사의 이유',sub:'',ref:'시편 100:4',who:'홍길동 목사'},{id:'a3',k:'notice',body:'대표기도\\n김은혜 권사'},{id:'a4',k:'ad',title:'바자회',band:'NEWS',body:'예배 후 교육관\\n둘째 줄'},{id:'a5',k:'text',title:'사도신경',time:'다같이',body:'전능하사 천지를 만드신\\n하나님 아버지를'}];infoSel=0;saveInfo();setPage('slides');await W(1200);return 1`);
  // 그리기 도우미: 화면 하나를 1920×1080에 그려 자리 이름·한 점 색·투명 여부를 돌려줘요
  await ev(`window.ZD=(s)=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const lay=drawScreen(cv,s,0,{});const d=cv.getContext('2d').getImageData(6,6,1,1).data;return{ks:(lay.regions||[]).map(r=>r.k),px:'#'+[...d.slice(0,3)].map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase(),a:d[3],texts:(lay.texts||[]).map(t=>t.kind+':'+t.lines.join('/'))};};
    window.ZF=(f)=>allShots().filter(f);return 1`);
  is('테마 14벌(처음 6벌 + 2026-12-01 8벌) · 아이디 겹침 없음',await ev(`return THEMES.map(t=>t.n).join(',')==='여백,칠판,따뜻한 종이,방송 네이비,보랏빛 묵상,청년 코랄,새싹 민트,맑은 하늘,깊은 숲,성찬 와인,모래빛,먹과 붓,새벽 노을,부활 화이트'&&new Set(THEMES.map(t=>t.id)).size===14`));
  is('새 테마도 쓰는 글꼴이 모두 글꼴 목록에 있음',await ev(`return THEMES.every(t=>fontsOf(t).every(f=>FONTS.some(x=>x.f===f)))`));
  is('새 테마도 필요한 색 값이 다 있음',await ev(`const K=['bg','bg2','ink','sub','acc','line','panel','band','bandInk','cap','tag','onPhoto','mark','pointH'];return THEMES.every(t=>K.every(k=>/^#[0-9A-Fa-f]{6}$/.test(t[k]))&&t.wH>0)`));
  // 이 장만 꾸민 것은 테마를 입혀도 그대로 (2026-11-29 계획: 이미 꾸민 모양을 덮지 않게)
  await ev(`const s=ZF(s=>s.type==='song')[0];SLIDE_OV[s.ovKey]={color:'#ff0000'};saveLook();return 1`);
  const errs0=errs.length;
  await ev(`window.ZB=JSON.stringify({sf:LOOK.song.font,sc:LOOK.song.color,ic:LOOK.info.color,wf:LOOK.word.font});window.ZS=JSON.stringify(ZD(ZF(s=>s.type==='song')[0]));window.ZC=JSON.stringify(ZD(ZF(s=>s.ik==='cover')[0]));return 1`); // 테마를 입히기 전 모양 (빼면 그대로 돌아와야) · 표지·찬양은 테마를 입어도 이 모양 그대로
  is('표지·찬양 가사는 처음 기본 배경: 곡 순서마다 색이 달라요',await ev(`return AUTO_SONG[0]!==AUTO_SONG[1]&&palOf(ZF(s=>s.type==='song')[0],0).id===AUTO_SONG[0]&&palOf(ZF(s=>s.type==='song')[0],1).id===AUTO_SONG[1]`));
  const THF=await ev(`return Object.fromEntries(THEMES.map(t=>[t.id,t.fb]))`);
  for(const t of ['light','dark','paper','navy','violet','coral','mint','sky','forest','wine','sand','ink','dawn','gold']){
    const r=await ev(`thApply('${t}',{...TH_OPT0});await W(400);const T=thOf(),out={id:T&&T.id};
      const s=ZF(s=>s.type==='song')[0];out.own=(SLIDE_OV[s.ovKey]||{}).color;out.song=JSON.stringify(ZD(s))===ZS;out.sf=LOOK.song.font;out.cover=JSON.stringify(ZD(ZF(s=>s.ik==='cover')[0]))===ZC;out.sermon=ZD(ZF(s=>s.ik==='sermon')[0]).px;out.bg=T.bg.toUpperCase();
      const w=ZF(s=>s.type==='word'&&s.ed==='word')[0];out.word=ZD(w).ks;return out`);
    is(`[${t}] 테마가 입혀짐`,r.id===t);
    is(`[${t}] 찬양 가사·표지도 테마를 입음 (2026-12-01 호감)`,!r.song&&!r.cover&&r.sf===THF[t]);
    is(`[${t}] 설교 제목은 테마 바탕색 (${r.sermon} = ${r.bg})`,t==='dark'||t==='paper'||t==='violet'||r.sermon===r.bg); // 칠판·종이는 결(질감), 보랏빛은 위쪽 은은한 빛을 얹어 색이 조금 달라요
    is(`[${t}] 이 장만 꾸민 색은 그대로`,r.own==='#ff0000');
    is(`[${t}] 말씀 미니멀: 구절 이름·본문 자리`,r.word.includes('ref')&&r.word.includes('body'));}
  // 말씀 배치 4가지 · 한영 병기는 KJV 영어 본문
  for(const w of ['band','bi','box']){
    const r=await ev(`thApply('navy',{...TH_OPT0,word:'${w}'});await W(300);if('${w}'==='bi'){kjvGet();for(let i=0;i<60&&!KJV;i++)await W(200);}const s=ZF(s=>s.type==='word'&&s.ed==='word')[0];return ZD(s)`);
    is(`말씀 '${w}' 배치 그리기 (${r.ks.join(',')})`,r.ks.includes('body'));
    if(w==='bi')is('한영 병기: 16절 영어 = For God so loved…',r.texts.some(t=>t.startsWith('en:')&&t.includes('For God so loved')));
    if(w==='band')is('세로 띠: 띠에 책 이름과 장',r.texts.some(t=>t.startsWith('ref:요한복음/3장')));}
  is('한영 병기: 구절 이름 옆 영어 이름',await ev(`thApply('navy',{...TH_OPT0,word:'bi'});await W(300);return ZD(ZF(s=>s.type==='word'&&s.ed==='word')[0]).texts.some(t=>t.includes('(John 3:16'))`));
  // 영어 본문을 고치면 그 장만 · 비우면 다시 KJV
  is('영어 본문 고치기·되돌리기',await ev(`const s=ZF(s=>s.type==='word'&&s.ed==='word')[0];inC={sc:s};saveTextEdit('en','I am the way');const a=enOf(ZF(x=>x.ovKey===s.ovKey)[0]).t;inC={sc:s};saveTextEdit('en','');const b=enOf(ZF(x=>x.ovKey===s.ovKey)[0]).t;inC=null;return a==='I am the way'&&b.includes('For God so loved')`).catch(e=>{console.log(e.message);return false;}));
  // 방송 자막 3가지: 찬양 자막 · 참고 구절 태그 · 순서 이름표
  {const r=await ev(`LOOK.quote.quoteStyle='caption';thApply('light',{...TH_OPT0});LOOK.song.style='cap';LOOK.info.style='cap';saveLook();await W(300);
     return{song:ZD(ZF(s=>s.type==='song')[0]),q:ZD(ZF(s=>s.ed==='quote')[0]),n:ZD(ZF(s=>s.ik==='notice')[0]),alpha:ZF(s=>s.type==='song').every(capSc)}`);
   is('찬양 방송 자막: 배경이 비고 가사·상자 자리',r.song.a===0&&r.song.ks.includes('lyrics')&&r.song.ks.includes('capbox')&&r.alpha);
   is('참고 구절 태그 자막: 상자·태그·글·구절 이름',['capbox','caphead','cap','capref'].every(k=>r.q.ks.includes(k)));
   is('순서 방송 이름표: 이름 크게·직분 따로',r.n.ks.includes('inotice')&&r.n.texts.some(t=>t.endsWith(':김은혜'))&&r.n.texts.some(t=>t.endsWith(':권사')));
   // 폭을 손으로 정한 이름표: 이름 길이가 바뀌어도 상자는 가운데 제자리 (2026-12-02: 띠가 밀리던 것과 같은 꼴)
   {const v=await ev(`const P=LOOK.info,it=ZF(s=>s.ik==='notice')[0].item,b0=it.body;const g=()=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const b=(drawScreen(cv,ZF(s=>s.ik==='notice')[0],0,{}).regions||[]).find(r=>r.k==='cbox');return b?[Math.round(b.x),Math.round(b.w)]:null;};
      P.k_notice_cbox_w=40;const a=g();it.body=String(b0).split('\\n')[0]+'\\n김 권사';const b=g();it.body=b0;delete P.k_notice_cbox_w;return JSON.stringify([a,b]);`);
    const[a,b]=JSON.parse(v);is('이름표: 폭을 정해 두면 이름 길이가 바뀌어도 상자는 가운데 제자리',!!a&&!!b&&a[1]===768&&b[1]===768&&a[0]===576&&b[0]===576||console.log('   ',v));}
   // 높이를 손으로 정한 자막 상자: 글자는 상자와 같이 세로 가운데로 (2026-12-04, 폭과 같은 꼴 — 전엔 원래 높이 기준이라 위에 붙음)
   {const v=await ev(`const C=[['찬양',s=>s.type==='song',LOOK.song,'capbox_h','capbox','lyrics'],['말씀 태그',s=>s.ed==='quote',LOOK.quote,'capbox_h','capbox','cap'],['순서 이름표',s=>s.ik==='notice',LOOK.info,'k_notice_cbox_h','cbox','inotice'],
       ['설교',s=>s.ik==='sermon',LOOK.info,'k_sermon_cbox_h','cbox','ctitle'],['설교 아래 띠',s=>s.ik==='sermon',LOOK.info,'k_sermon_cbox2_h','cbox2','cref'],['광고 머리',s=>s.ik==='ad',LOOK.info,'k_ad_cbox2_h','cbox2','ctitle'],['광고 상자',s=>s.ik==='ad',LOOK.info,'k_ad_cbox_h','cbox','cbody']];
     const g=(sc,b,t)=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const R=drawScreen(cv,sc,0,{}).regions||[],q=R.find(r=>r.k===b),u=R.find(r=>r.k===t);return q&&u?{h:q.h,d:(u.y+u.h/2)-(q.y+q.h/2)}:null;};
     const bad=[];for(const[n,f,P,k,b,t]of C){const sc=ZF(f)[0];if(!sc){bad.push(n+':화면 없음');continue;}const a=g(sc,b,t);if(!a){bad.push(n+':자리 없음');continue;}P[k]=a.h/1080*100*2.5;const c=g(sc,b,t);delete P[k];
       if(!c||Math.abs(c.h-a.h*2.5)>2||Math.abs(c.d-a.d)>1080*.01)bad.push(n+':'+JSON.stringify([a,c]));}return bad.join(' | ');`);
    is('자막 상자 높이를 키워도 글자는 상자 세로 가운데 그대로 (찬양·말씀 태그·이름표·설교 두 띠·광고 머리·상자)',!v||console.log('   ',v));}
   await ev(`LOOK.info.style='full';LOOK.song.style='full';thApply('light',{...TH_OPT0});await W(300);return 1`);}
  // 순서·광고: 새 종류 2개 · 광고 글+사진 · 고백문 제목 탭
  {const r=await ev(`addInfo('stitle');Object.assign(INFO[INFO.length-1],{title:'주의 빛 안에',band:'IN YOUR LIGHT',time:'작사·작곡 홍길동',note:'찬양팀'});addInfo('point');Object.assign(INFO[INFO.length-1],{title:'미가가 왕이었습니다',note:'설명 한 줄',band:'사사기 17:6'});saveInfo();await W(500);
     const g=k=>ZD(ZF(s=>s.ik===k)[0]);return{st:g('stitle'),pt:g('point'),ad:g('ad'),tx:g('text'),btn:!!document.querySelector('[data-ia=stitle]')&&!!document.querySelector('[data-ia=point]')}`);
   is('순서·광고에 찬양 제목 카드·설교 요점 단추',r.btn);
   is('찬양 제목 카드: 제목·영어 제목·작사작곡·작은 글',['ititle','iband','itime','inote'].every(k=>r.st.ks.includes(k)));
   is('설교 요점: 요점·설명·출처·번호',['ititle','inote','iband','itime'].every(k=>r.pt.ks.includes(k))&&r.pt.texts.some(t=>t==='itime:POINT 1'));
   is('광고 글 + 사진: 머리글·제목·내용',['iband','ihead','ibody'].every(k=>r.ad.ks.includes(k)));
   is('고백문 제목 탭: 탭·제목·글·맡은 이',['tagr','ihead','ibody','itime'].every(k=>r.tx.ks.includes(k)));
   is('찬양 제목 카드 제목을 슬라이드에서 고치면 그 칸에 저장',await ev(`const s=ZF(s=>s.ik==='stitle')[0];return infoField(s.item,'ititle')==='title'&&infoField(s.item,'iband')==='band'&&editTextOf('itime',s)==='작사·작곡 홍길동'`));}
  // 테마 창 · 첫 화면 테마 줄
  {const r=await ev(`thOpen('coral');await W(800);const o={pick:$('thPick').querySelectorAll('button').length,sel:$('thPick').querySelector('[aria-checked=true] b').textContent,grid:$('thGrid').querySelectorAll('canvas').length,open:$('thDlg').open};$('thX').click();return o`);
   is('테마 창: 14벌 · 미리보기 11장 · 고른 테마 표시',r.open&&r.pick===14&&r.grid===11&&r.sel==='청년 코랄');
   is('테마 창 미리보기는 지금 설정을 바꾸지 않음',await ev(`return thOf().id==='light'`));
   const s=await ev(`$('contiOff').checked=false;openStart();await W(400);renderStartThemes();const b=[...$('contiThemes').querySelectorAll('button')],rows=new Set(b.map(x=>Math.round(x.getBoundingClientRect().top))).size;b[3].click();await W(500);const o={n:b.length,rows,open:$('thDlg').open,sel:$('thPick').querySelector('[aria-checked=true] b').textContent,h:!$('contiHist').contains($('contiThemes'))&&$('contiHomeP').contains($('contiThemes'))&&!!($('contiHomeP').querySelector('.cpick3').compareDocumentPosition($('contiThemes'))&4)};$('thX').click();return o`);
   is('첫 화면: 카드 3개 아래 테마 8벌 두 줄 (왼쪽은 이전 예배만) · 누르면 그 테마 창',s.n===8&&s.rows===2&&s.open&&s.sel==='방송 네이비'&&s.h);if(!(s.n===8&&s.rows===2))console.log(s);
   is('첫 화면 "모두 보기": 글자와 화살표 높이 가운데가 같음',await ev(`openStart();await W(300);const b=$('contiThAll'),i=b.querySelector('i').getBoundingClientRect(),r=b.getBoundingClientRect(),t=document.createRange();t.selectNodeContents(b.firstChild);const g=t.getBoundingClientRect();return Math.abs((i.top+i.height/2)-(g.top+g.height/2))<1.5`));
   is('첫 화면 테마 "모두 보기" → 테마 창 (14벌)',await ev(`$('contiThAll').click();await W(400);const o=$('thDlg').open&&$('thPick').querySelectorAll('button').length===14;$('thX').click();return o`));
   is('첫 화면 테마: 쓰는 테마가 8벌 밖이면 넣고 표시',await ev(`const o=LOOK.info.thm;LOOK.info.thm=THEMES[12].id;renderStartThemes();const b=[...$('contiThemes').querySelectorAll('button')],r=b.length===8&&b[7].classList.contains('on')&&b[7].textContent.includes(THEMES[12].n);LOOK.info.thm=o;renderStartThemes();return r`));}
  // 테마 빼기 · 삽입 줄의 테마 단추
  is('첫 화면 맨 아래: 빈 화면으로 시작은 왼쪽 끝 · 오늘 하루 안 보기는 오른쪽 끝',await ev(`openConti();$('contiOffL').hidden=false;$('contiBlank').hidden=false;await W(400);const a=$('contiBlank').getBoundingClientRect(),b=$('contiOffL').getBoundingClientRect(),c=document.querySelector('#contiHomeP .cpick3').getBoundingClientRect(),o=Math.abs(a.top-b.top)<20&&a.left<c.left+40&&b.right>c.right-30;closeConti();await W(200);return o`));
  is('삽입 줄에 테마 단추',await ev(`buildLookUI();await W(200);return !!document.querySelector('[data-ins=theme]')`));
  // 테마 빼기 = 입히기 전 모양 그대로 (2026-11-30 호감: 빼도 글꼴·색이 남던 것). 테마를 여러 번 바꿔 입혀도 처음 모양으로
  is('테마 빼기: 글꼴·색·배경이 입히기 전 그대로',await ev(`thOff();await W(300);const s=ZF(s=>s.type==='song')[0];return !thOf()&&!thOf('song')&&JSON.stringify({sf:LOOK.song.font,sc:LOOK.song.color,ic:LOOK.info.color,wf:LOOK.word.font})===ZB&&ZD(s).px!=='#F4F3EF'&&!LOOK.info.thPrev`));
  is('테마 빼기 뒤에도 이 장만 꾸민 색은 그대로',await ev(`const s=ZF(s=>s.type==='song')[0];return (SLIDE_OV[s.ovKey]||{}).color==='#ff0000'`));
  // 입힐 곳 고르기: 설교 제목만 코랄 → 설교 제목만 바뀌고 본문·안내는 그대로. 다음에 설교 본문만 여백 → 설교 제목은 코랄 그대로
  {const r=await ev(`thApply('coral',{...TH_OPT0,parts:['sermon']});await W(300);const W0=()=>ZD(ZF(s=>s.type==='word'&&s.ed==='word')[0]).px,cov=ZD(ZF(s=>s.ik==='sermon')[0]).px,song=W0(),nt=ZD(ZF(s=>s.ik==='notice')[0]).px;
     thApply('light',{...TH_OPT0,parts:['word']});await W(300);return{cov,song,nt,cov2:ZD(ZF(s=>s.ik==='sermon')[0]).px,song2:W0(),ic:LOOK.info.color,i0:JSON.parse(ZB).ic}`);
   is(`설교 제목만 입히기: 설교 제목만 코랄 (${r.cov}) · 본문·안내는 그대로 (${r.song}, ${r.nt})`,r.cov==='#121212'&&r.song!=='#121212'&&r.nt!=='#121212');
   is(`이어서 설교 본문만 여백: 본문은 여백 (${r.song2}) · 설교 제목은 코랄 그대로 (${r.cov2})`,r.song2==='#F4F3EF'&&r.cov2==='#121212');
   is('일부만 입히면 다른 화면 설정은 안 건드림 (순서·광고 공통 글자색)',r.ic===r.i0);
   is('일부만 입힌 뒤 빼기: 처음 모양 그대로',await ev(`thOff();await W(300);return !thOf('sermon')&&!thOf('word')&&JSON.stringify({sf:LOOK.song.font,sc:LOOK.song.color,ic:LOOK.info.color,wf:LOOK.word.font})===ZB`));
   is('테마 창 적용 10칸(찬양 가사·표지 포함) · 빼면 안 바뀜 · 늘 기본 모양 칸 없음',await ev(`thOpen('navy');await W(500);const b=[...$('thOpts').querySelectorAll('input[type=checkbox][value]')];b.find(x=>x.value==='word').click();await W(300);const o={n:b.length,v:b.map(x=>x.value),off:[...$('thGrid').querySelectorAll('figure figcaption')].map(f=>f.textContent)};$('thX').click();return o.n===10&&o.v[0]==='song'&&o.v[1]==='cover'&&o.off.includes('설교 본문 · 안 바뀜')&&!o.off.some(t=>t.includes('늘 기본 모양'))`));
   // 찬양 가사·표지도 테마가 바뀌니 '늘 기본 모양'·'… 말고' 같은 옛 안내가 남으면 안 돼요 (2026-12-02)
   is('테마 창 안내가 지금 동작과 맞음',await ev(`const t=$('thDlg').textContent;return !t.includes('늘 기본 모양')&&!t.includes('가사 말고')&&!TH_KEEP.length`));
  }
  // 테마 사진 칸: 고르면 사진 도구 · 확대·자리·크기를 바꾸면 그림이 바뀜 · 원래대로 (2026-11-30 호감: "사진이 들어간 부분은 얼마든지 변형")
  is('테마를 입히면 찬양 제목 카드는 사진 칸을 숨기고 채운 글자 · 테마 바탕·글자색',await ev(`thApply('navy',{...TH_OPT0});await W(400);const L=KL(LOOK.info,'stitle'),T=thOf('stitle'),s=allShots().find(s=>s.ik==='stitle'),c=document.createElement('canvas');c.width=480;c.height=270;drawScreen(c,s,0,{});const d=c.getContext('2d').getImageData(3,3,1,1).data,hx='#'+[...d.slice(0,3)].map(v=>v.toString(16).padStart(2,'0')).join('');return hid(L,'stph')&&L.outline==='0'&&L.color===T.ink&&L.bnColor===T.acc&&Math.abs(parseInt(hx.slice(1,3),16)-parseInt(T.bg.slice(1,3),16))<30`));
  {const r=await ev(`thApply('navy',{...TH_OPT0});await W(400);delete LOOK.info.k_stitle_hide_stph;saveLook();await bgLoad('sky-3');await W(200);const out={};
     for(const ik of ['ad','stitle']){const i=allShots().findIndex(s=>s.ik===ik),k=ik==='ad'?'adph':'stph',s=allShots()[i],px=()=>{const c=document.createElement('canvas');c.width=480;c.height=270;const lay=drawScreen(c,s,0,{});const d=c.getContext('2d').getImageData(0,0,480,270).data;let h=0;const sm=[];for(let j=0;j<d.length;j+=97){h=(h*31+d[j])|0;sm.push(d[j]);}return{h,sm,reg:lay.regions.find(q=>q.k===k)};},near=(p,q)=>p.sm.every((v,j)=>Math.abs(v-q.sm[j])<=4);
       const a=px();openSlide(i);await W(400);edSel(bigCv,[k]);lookRun=null;lookPickK=k;lookPane='shape';buildLookUI();await W(200);const tools=['tpPhZ','tpPhX','tpPhY','tpPhD'].every(id=>document.getElementById(id))&&[...document.querySelectorAll('#lookCtl button')].some(b=>b.textContent.includes('사진 바꾸기'));
       const z=document.getElementById('tpPhZ');z.value=200;z.onchange();await W(200);const b=px();edPut(s,k+'_w',30);await W(100);const c=px();
       [...document.querySelectorAll('#lookCtl button')].find(x=>x.textContent.includes('원래대로')).click();await W(300);const d=px();closeSlide();await W(200);out[ik]={tools,zoom:a.h!==b.h,w:Math.round(c.reg.w),w0:Math.round(a.reg.w),back:near(d,a),name:edName(a.reg,s)};}
     return out`);
   for(const ik of ['ad','stitle']){const o=r[ik];
     is(`${ik==='ad'?'광고 글+사진':'찬양 제목 카드'}: 사진 칸 고르면 사진 도구 (${o.name})`,o.tools&&o.name==='사진');
     is(`${ik==='ad'?'광고 글+사진':'찬양 제목 카드'}: 확대하면 그림이 바뀜 · 칸 크기 ${o.w0}→${o.w} · 원래대로`,o.zoom&&o.w===144&&o.w!==o.w0&&o.back);}
   await ev(`thOff();await W(200);return 1`);}
  // 사람이 하는 순서 그대로 (2026-11-30 호감: 색을 바꾸면 원래대로 돌아가던 것처럼, 흐름에서 생기는 버그를 잡으려고)
  {const r=await ev(`setPage('slides');await W(600);const out={};
     // 1) 테마 창 → 방송 네이비 → 입히기 (창에는 배치 고르기가 없고 '입힐 곳' 한 줄만)
     thOpen();await W(500);out.noLay=!$('thOpts').querySelector('input[type=radio]')&&$('thOpts').querySelectorAll('input[type=checkbox][value]').length===10;
     [...$('thPick').querySelectorAll('button')].find(b=>b.textContent.includes('방송 네이비')).click();await W(300);$('thGo').click();await W(600);
     const song=()=>ZD(ZF(s=>s.type==='word'&&s.ed==='word')[0]).px;out.a=song();out.songYes=!!thOf('song')&&!!thOf('cover')&&!!thOf('word');
     // 2) 설교 본문 묶음 머리줄: 테마를 입히면 색 동그라미 대신 밝기·채도 칩 5개 → '어둡게' 누르면 테마 그대로, 바탕만 어둡게 (2026-12-01 호감)
     const wh=()=>[...document.querySelectorAll('.sgroup[data-t=word]')].find(e=>e.querySelector('.shead b').textContent.includes('요한복음')).querySelector('.shead');
     out.chips=[...wh().querySelectorAll('[data-tn]')].map(b=>b.title).join()==='기본,밝게,어둡게,선명하게,차분하게'&&!wh().querySelector('[data-p]')&&!wh().querySelector('input[type=color]');
     wh().querySelector('[data-tn=dk]').click();await W(500);out.b=song();out.still=!!thOf('word');out.dk=toneHex('#131F45','dk').toUpperCase();out.chipOn=wh().querySelector('[data-tn=dk]').getAttribute('aria-pressed')==='true';
     wh().querySelector('[data-tn=""]').click();await W(400);out.back=song()==='#131F45';
     // 3) 설교 본문 모양에서 '세로 띠' → 띠·테두리 상자
     lookTab='word';lookSlideKey=null;lookPickK=null;buildLookUI();await W(300);const wb=document.querySelector('#lookCtl [data-wl=band]');out.seg=!!wb;wb&&wb.click();await W(400);const w=ZF(s=>s.type==='word'&&s.ed==='word')[0];out.band=ZD(w).ks;out.segOn=getComputedStyle(document.querySelector('#lookCtl [data-wl=band]')).backgroundColor!=='rgba(0, 0, 0, 0)';
     // 4) 세로 띠를 눌러 색 바꾸기
     const wi=allShots().indexOf(w);openSlide(wi);await W(400);edSel(bigCv,['wband']);lookRun=null;lookPickK='wband';lookPane='shape';buildLookUI();await W(200);const f=document.getElementById('tpFill');out.fill=!!f;if(f){f.value='#00ff00';f.dispatchEvent(new Event('input'));}await W(300);closeSlide();await W(200);
     const c=document.createElement('canvas');c.width=1920;c.height=1080;drawScreen(c,ZF(s=>s.type==='word'&&s.ed==='word')[0],0,{});out.bandPx=[...c.getContext('2d').getImageData(20,900,1,1).data.slice(0,3)].join(',');
     // 5) 광고 모양에서 '글 + 사진', 순서 자막 '이름표', 찬양 제목 카드 '채운 글자'
     const ii=k=>INFO.findIndex(o=>o.k===k);infoSel=ii('ad');lookTab='info';lookSlideKey=null;buildLookUI();await W(200);const ad=document.querySelector('#lookCtl [data-il=box]');out.adSeg=!!ad;ad&&ad.click();await W(300);out.adBox=LOOK.info.k_ad_lay==='box'&&!ZD(ZF(s=>s.ik==='ad')[0]).ks.includes('adph');
     document.querySelector('#lookCtl [data-il=photo]').click();await W(300);out.adPhoto=ZD(ZF(s=>s.ik==='ad')[0]).ks.includes('adph');
     infoSel=ii('stitle');buildLookUI();await W(200);document.querySelector('#lookCtl [data-il=\"0\"]').click();await W(300);out.fillTitle=!(()=>{const c=document.createElement('canvas');c.width=1920;c.height=1080;return drawScreen(c,ZF(s=>s.ik==='stitle')[0],0,{}).texts.find(t=>t.kind==='ititle').outline;})();
     // 6) 테마 빼기 단추
     thOpen();await W(400);$('thOff').click();await W(500);out.off=!thOf('song')&&!thOf('word');return out`).catch(e=>({err:e.message}));
   if(r.err)console.log('  ',r.err);
   is('테마 창: 배치 고르기 없음 · 입힐 곳 한 줄',r.noLay);
   is('테마를 입히면 찬양 가사·표지도 테마',r.songYes);
   is('테마를 입힌 묶음은 색 동그라미 대신 칩 5개(기본·밝게·어둡게·선명하게·차분하게)',r.chips);
   is(`칩 어둡게: 테마 그대로 · 바탕만 어둡게 (${r.a} → ${r.b}) · 기본으로 돌아옴`,r.still&&r.a==='#131F45'&&r.b===r.dk&&r.chipOn&&r.back);
   is('설교 본문 모양에서 세로 띠로 바꾸기 · 고른 칸이 칠해짐',r.seg&&r.segOn&&(r.band||[]).includes('wband')&&(r.band||[]).includes('box'));
   is(`세로 띠를 눌러 색 바꾸기 (${r.bandPx})`,r.fill&&r.bandPx==='0,255,0');
   is('광고 모양에서 상자 ↔ 글 + 사진',r.adSeg&&r.adBox&&r.adPhoto);
   is('찬양 제목 카드: 채운 글자로 바꾸기',r.fillTitle);
   is('테마 창의 빼기 단추로 빼기',r.off);}
  // 처음 기본 양식 (2026-12-01 호감: 디자인 다듬기 1~4단계 뺌 — 곡 제목 가사 위 가운데 · 넓게 벌린 곡 제목 · 넓게 벌린 굵은 아래 문구 · 순서·광고 800 · 새 표지 영어 띠)
  is('기본: 곡 제목 가사 위 가운데 · 곡 제목 자간 12 · 아래 문구 굵기 800 자간 62 · 순서·광고 800 · 새 표지 영어 띠',await ev(`const L=mkLook({}),s=ZF(s=>s.type==='song')[0],c=document.createElement('canvas');c.width=1920;c.height=1080;const t=drawScreen(c,s,0,{}).texts.find(t=>t.kind==='title');return (!t||t.align!=='left')&&lv({},'fSpacing','song')===62&&lv({},'tSpacing','song')===12&&lv({},'fWeight','song')===800&&L.info.weight===800&&newInfo('cover').band==='SUNDAY WORSHIP SERVICE'`));
  // 실제 크기 알림: 순서 이름이 길어 줄어 그려지면 도구에 그 크기를 알려요 (2026-11-30 호감: 57pt인데 작게 보이던 것)
  is('글이 길어 줄어 보이면 실제 크기 알림',await ev(`INFO.push({id:'long1',k:'notice',body:'특별기도4'+String.fromCharCode(0x2028)+'오순절 신앙 전래 100주년 기념대회를 위하여\\n예산위원장 김상배 목사'});saveInfo();await W(500);const i=allShots().findIndex(s=>s.iid==='long1');openSlide(i);await W(400);edSel(bigCv,['ihead']);lookRun=null;lookPickK='ihead';lookPane='text';buildLookUI();await W(200);const t=(document.querySelector('#lookCtl .tp-fit')||{}).textContent||'';closeSlide();return /줄어 보여요/.test(t)`));
  const bad2=errs.slice(errs0).filter(e=>!/fetch|network|invalid|Failed/i.test(e));
  // 2026-12-01: '적용' 이름 · 전체 선택 · 미리보기마다 동그란 체크
  {const r=await ev(`thOpen('navy');await W(500);const o={};const f=$('thOpts').querySelector('.thparts');o.lab=f.querySelector('b').textContent==='적용'&&f.getAttribute('aria-label')==='적용';
     const all=()=>$('thOpts').querySelector('[data-all]');o.allOn=all().checked;
     all().click();await W(300);o.none=!thO.parts.length&&$('thGo').disabled&&!all().checked&&[...$('thGrid').querySelectorAll('.thck')].every(c=>c.getAttribute('aria-pressed')==='false');
     all().click();await W(300);o.allBack=thO.parts.length===TH_PARTS.length&&!$('thGo').disabled&&all().checked;
     const figs=[...$('thGrid').querySelectorAll('figure')];o.circles=figs.filter(f=>!f.classList.contains('keep')).every(f=>f.querySelector('.thck'))&&figs.filter(f=>f.classList.contains('keep')).every(f=>!f.querySelector('.thck'));
     const fw=figs.find(f=>f.querySelector('figcaption').textContent.startsWith('설교 본문'));fw.querySelector('.thck').click();await W(300);
     o.offOne=!thO.parts.includes('word')&&!all().checked&&$('thOpts').querySelector('input[value=word]').checked===false;
     const fw2=[...$('thGrid').querySelectorAll('figure')].find(f=>f.querySelector('figcaption').textContent.startsWith('설교 본문'));o.dim=fw2.classList.contains('off')&&fw2.querySelector('.thck').getAttribute('aria-pressed')==='false';
     fw2.querySelector('canvas').click();await W(300);o.onAgain=thO.parts.includes('word')&&all().checked;
     $('thX').click();return o`);
   is('테마 창: 이름이 적용 · 처음엔 전체 선택 켜짐 '+JSON.stringify(r),r.lab&&r.allOn);
   is('전체 선택 끄면 다 빠지고 입히기 단추 잠김 · 다시 켜면 전부',r.none&&r.allBack);
   is('미리보기마다 동그란 체크(늘 기본 모양인 표지·찬양은 없음)',r.circles);
   is('체크를 누르면 그 종류만 빠지고 흐려짐 · 그림을 다시 누르면 들어감',r.offOne&&r.dim&&r.onAgain);}
  is('테마 + 배경 사진: 칩 밝게·어둡게·차분하게가 사진 밝기·채도를 바꿈 · 테마 빼면 칩 값은 무시',await ev(`thApply('navy',{...TH_OPT0});await W(300);const w=ZF(s=>s.type==='word'&&s.ed==='word')[0],key='📖'+w.ref;await bgLoad('color-2');SBG={[bgKeyOf(w)]:{b:'color-2',d:0}};
     const lum=()=>{const c=document.createElement('canvas');c.width=192;c.height=108;drawScreen(c,w,0,{});const d=c.getContext('2d').getImageData(0,0,192,108).data;let L=0,S=0;for(let i=0;i<d.length;i+=16){const mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]);L+=mx+mn;S+=mx-mn;}return[L,S];};
     const base=lum();songColors[key]='tn:lt';const lt=lum();songColors[key]='tn:dk';const dk=lum();songColors[key]='tn:mu';const mu=lum();
     thOff();await W(300);const off=(()=>{try{drawScreen(document.createElement('canvas'),w,0,{});return true;}catch(e){return false;}})()&&palOf(w,0).id;delete songColors[key];SBG={};
     return lt[0]>base[0]*1.05&&dk[0]<base[0]*.85&&mu[1]<base[1]*.7&&!!off`));
  // 2026-12-05: 이번 예배에 고른 배경이 테마 그림에 깔려 7벌이 다 같은 색으로 보이던 것
  is('테마 그림은 이번 예배에 고른 배경 없이 테마 원래 색 (고른 배경은 그대로 남음)',await ev(`await bgLoad('color-2');const sc=TH_SAMPLE[TH_COVER][1](),px=()=>{const c=document.createElement('canvas');c.width=240;c.height=135;thDraw(c,THEMES.find(t=>t.id==='light'),{...thOpt(),parts:null},sc);return [...c.getContext('2d').getImageData(4,4,1,1).data].slice(0,3).join();};
     SBG={};const a=px();SBG={info:{b:'color-2',d:0}};const b=px(),kept=!!SBG.info;SBG={};return a===b&&kept`));
  is('테마를 입힐 때 고른 배경이 있으면 물어봄: 확인=테마 배경으로 · 취소=그대로',await ev(`const old=window.confirm;let asked=0;const w=ZF(s=>s.type==='word'&&s.ed==='word')[0];
     SBG={info:{b:'color-2',d:0},[bgKeyOf(w)]:{b:'color-2',d:0}};window.confirm=()=>(asked++,false);thBgAsk(['sermon']);const keep=!!SBG.info&&!!SBG[bgKeyOf(w)];
     window.confirm=()=>(asked++,true);thBgAsk(['sermon']);const swap=!SBG.info&&!!SBG[bgKeyOf(w)];thBgAsk(['word']);const swap2=!SBG[bgKeyOf(w)];
     const n0=asked;thBgAsk(['song']);window.confirm=old;SBG={};return keep&&swap&&swap2&&asked===n0&&n0===3`));
  is('코드 오류 없음',!bad2.length);if(bad2.length)console.log(bad2.slice(0,3).map(e=>e.slice(0,400)));
  if(SHOT){await ev(`thApply('navy',{...TH_OPT0});await W(600);thOpen('navy');await W(1500);return 1`);await shot('테마창.png',S);
    // 테마마다 11장 모음 그림 (SHOT 폴더에 테마-아이디.png)
    for(const t of THEMES_IDS){const u=await ev(`await new Promise(r=>thFonts(THEMES.find(x=>x.id==='${t}'),r));await W(300);const c=document.createElement('canvas');c.width=1920;c.height=1440;const x=c.getContext('2d');x.fillStyle='#888';x.fillRect(0,0,1920,1440);
      TH_SAMPLE.forEach(([n,mk,p],i)=>{const v=document.createElement('canvas');v.width=640;v.height=360;thDraw(v,THEMES.find(q=>q.id==='${t}'),{...TH_OPT0,word:i===2?'${t==='paper'?'band':t==='dark'?'bi':'min'}':'min',song:'${t==='coral'?'cap':'full'}'},mk(),p);x.drawImage(v,(i%3)*640,Math.floor(i/3)*360);});
      return c.toDataURL('image/png')`);fs.writeFileSync(path.join(SHOT,'테마-'+t+'.png'),Buffer.from(u.split(',')[1],'base64'));}}
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
