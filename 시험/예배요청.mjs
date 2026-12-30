// 예배 준비 요청 시험 (2026-12-30 호감): node 시험/예배요청.mjs  (크롬만 있으면 돼요. 실제 서버에는 붙지 않아요)
// 곡 제목 한 번에 · 소식 고치는 칸 = 슬라이드 · 소식 사진 · 번역본 · 인용 목록 → 참고 구절 · 자막 크기·줄간격 · 늦게 온 글꼴 · 순서 저장 · 기도제목
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-req-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
  if(d.method==='Page.javascriptDialogOpening'){console.log('[확인 창 뜸]',d.params.type,String(d.params.message).slice(0,60));send('Page.handleJavaScriptDialog',{accept:true},d.sessionId).then(x=>console.log('[확인 창 닫음]',x.error?JSON.stringify(x.error):'됨'));}};
// 크롬이 답을 안 하면 끝없이 기다리지 않고 멈춤 (모든 화면을 한 번에 그리는 검사가 1분 넘게 걸려서 10분)
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('10분 동안 답 없음: '+method+' '+JSON.stringify(params).slice(0,300)));},600000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async id=>{const s=(await send('Target.attachToTarget',{targetId:id,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable','Network.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
let S=await attach((await pages())[0].targetId);const main=(await pages())[0].targetId;
const ev=async(e,s=S)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=40000,s=S)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(150);}return false;};
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};const isT=(name,v)=>{if(v!==true)console.log('  ',v);is(name,v===true);}; // true만 통과 (실패하면 받은 값을 보여 줘요)
const key=async(k,code,s=S)=>{const vk={ArrowRight:39,ArrowLeft:37,Enter:13,' ':32}[k]||k.toUpperCase().charCodeAt(0);if(process.env.HEAD){await send('Page.bringToFront',{},s);await z(250);}for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:code||k,windowsVirtualKeyCode:vk},s);await z(350);};
const open=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`);await z(1500);await ev(`$('gate').classList.remove('on');if(document.body.classList.contains('lkhide'))$('lkTog').click()`);};  // 꾸미기 칸은 처음엔 접혀 있어요(12-05) → 펴고 시험
// 송출 창 그림의 지문 (실제로 보이는 픽셀)
const pix=s=>ev(`const c=document.getElementById('c'),d=c.getContext('2d').getImageData(0,0,1920,1080).data;let h=0;for(let i=0;i<d.length;i+=404)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h+':'+[...d.slice(0,3)]`,s);
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
const type=async t=>{for(const c of t)await send('Input.insertText',{text:c},S);};
const undo=async()=>{await ev(`document.execCommand('undo');return 1`);};
const ticks=(v,n)=>v===n?true:JSON.stringify(v);
try{
  await ev(`localStorage`).catch(()=>{});await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await ev(`if($('contibox').classList.contains('on'))closeConti();window.W=ms=>new Promise(r=>setTimeout(r,ms));window.SET=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new Event('input',{bubbles:true}));};window.PASTE=(el,t)=>{const d=new DataTransfer();d.setData('text',t);d.setData('text/plain',t);const e=new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true});el.dispatchEvent(e);return e.defaultPrevented;};return 1`);
  // 1. 찬양 글 칸: 맨 위 제목을 고치면 그 곡 아래 제목도
  const song=await ev(`FMT.titleMode='song';FMT.titleWhere='every';FMT.numberSongs=true;setPage('song');const end=FMT.endMark?FMT.endMark:'',sl=(t,a)=>t+'\\n'+a+end,sg='\\n'+'\\n'.repeat(FMT.slideGap),gg='\\n'+'\\n'.repeat(FMT.songGap);
    window.T0=[['1. 첫 노래','가사 하나'],['1. 첫 노래','가사 둘'],['1. 첫 노래','가사 셋']].map(x=>sl(...x)).join(sg)+gg+[['2. 둘째 노래','다른 가사'],['2. 둘째 노래','또 다른 가사']].map(x=>sl(...x)).join(sg);
    window.TT=()=>parseScreens().filter(s=>s.type==='song').map(s=>s.title).join(',');SET('outText',T0);songColors['첫 노래']='rose';SLIDE_OV['s:첫 노래:1']={size:6};await W(500);return TT()`);
  is('시작: 두 곡 다섯 장 ('+song+')',song==='첫 노래,첫 노래,첫 노래,둘째 노래,둘째 노래');
  await ev(`const t=$('outText');t.focus();const a=t.value.indexOf('첫 노래');t.setSelectionRange(a+4,a+4);return 1`);await type(' 고침');await z(1100);
  isT('맨 위 제목을 고치면 그 곡 아래 제목도 모두, 다른 곡은 그대로',ticks(await ev(`return TT()`),'첫 노래 고침,첫 노래 고침,첫 노래 고침,둘째 노래,둘째 노래'));
  isT('번호는 그대로 · 커서도 쓰던 자리',await ev(`const t=$('outText'),v=t.value;return v.split('1. 첫 노래 고침').length===4&&t.selectionStart===v.indexOf('첫 노래 고침')+7||[v,t.selectionStart]`));
  isT('곡 색과 그 장 설정도 새 제목으로',await ev(`return songColors['첫 노래 고침']==='rose'&&SLIDE_OV['s:첫 노래 고침:1']?.size===6||JSON.stringify([songColors,SLIDE_OV])`));
  await undo();isT('Cmd+Z 하면 따라간 제목부터 되돌아감',await ev(`await W(1000);return $('outText').value.split('1. 첫 노래 고침').length===2||$('outText').value`));
  await ev(`SET('outText',T0);const t=$('outText');t.focus();const a=t.value.lastIndexOf('첫 노래');t.setSelectionRange(a+4,a+4);return 1`);await type(' X');await z(1100);
  isT('아래쪽 제목만 고치면 맨 위는 안 바뀜',ticks(await ev(`return TT()`),'첫 노래,첫 노래,첫 노래 X,둘째 노래,둘째 노래'));
  await ev(`SET('outText',T0);const t=$('outText');t.focus();const a=t.value.indexOf('가사 하나');t.setSelectionRange(a,a);return 1`);await type('새 ');await z(1100);
  isT('가사를 고치면 제목은 그대로',await ev(`return TT()==='첫 노래,첫 노래,첫 노래,둘째 노래,둘째 노래'&&$('outText').value.includes('새 가사 하나')`));
  await ev(`SET('outText',T0);const t=$('outText');t.focus();const a=t.value.indexOf('첫 노래');t.setSelectionRange(a,a+4);return 1`);for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8},S);await z(1000);await type('새 이름');await z(1100);
  isT('제목을 다 지우고 쉬었다 새로 써도 따라감',ticks(await ev(`return TT()`),'새 이름,새 이름,새 이름,둘째 노래,둘째 노래'));
  isT('슬라이드에서 제목을 고쳐도 그 곡 모두 · 되돌리기 한 번에',await ev(`$('outText').blur();SET('outText',T0);await W(400);const sc=parseScreens().find(s=>s.type==='song');renameSong(sc,'화면에서');const a=TT();histGo(lookHist,lookFut,true);await W(200);return a==='화면에서,화면에서,화면에서,둘째 노래,둘째 노래'&&TT()==='첫 노래,첫 노래,첫 노래,둘째 노래,둘째 노래'||[a,TT()]`));
  // 2. 소식 고치는 칸 = 슬라이드
  await ev(`INFO=[{id:'n1',k:'ad',title:'교회소식',fbOn:1,body:'첫 소식\\n내용 하나\\n\\n제직 모임\\n1월 3일, 10일(주일) 오후 2시 30분.\\n(대상: 교역자, 제직, 목자, 목녀, 목부, 교회학교 교사, 신임 서리집사, 권찰)'}];LOOK.info.style='full';LOOK.info.k_ad_mark='num';setPage('slides');renderShots();await W(700);window.AD=()=>slideItems().filter(s=>s.iid==='n1');
    window.LAY=sc=>{const c=document.createElement('canvas');c.width=1920;c.height=1080;return drawScreen(c,sc,0);};return 1`);
  isT('작게 줄인 글은 그 크기로 재서 줄을 나눔 (원래 두 줄 → 한 줄)',await ev(`const a=AD()[1].lines.length,k=AD()[1].ovKey;SLIDE_OV[k]={runs:JSON.stringify([{k:'ibody',t:'(대상: 교역자, 제직, 목자, 목녀, 목부, 교회학교 교사, 신임 서리집사, 권찰)',n:0,s:{size:LOOK.info.k_ad_bSize*.75||2.3}}])};renderShots();await W(300);const s=AD()[1],b=LAY(s).texts.find(t=>t.kind==='ibody').lines;return a===4&&s.lines.length===3&&b.length===3||[a,s.lines,b]`));
  isT('크게 키운 글도 상자 안에서 나눔',await ev(`const k=AD()[1].ovKey,o=SLIDE_OV[k];SLIDE_OV[k]={runs:JSON.stringify([{k:'ibody',t:'1월 3일, 10일(주일) 오후 2시 30분.',n:0,s:{size:7}}])};const n=AD()[1].lines.length;SLIDE_OV[k]=o;return n>4||n`));
  const ed=JSON.parse(await ev(`openSlide(allShots().findIndex(s=>s.iid==='n1'&&s.pi===1));await W(500);startInline('ibody');await W(400);const b=$('sbRich'),ln=[...b.children].map(d=>{const r=document.createRange();r.selectNodeContents(d);return new Set([...r.getClientRects()].map(q=>Math.round(q.bottom/8))).size;}),w=getComputedStyle(b.querySelector('div span')).fontWeight,w2=getComputedStyle(b.children[1].querySelector('span')).fontWeight;return JSON.stringify({t:b.children[0].textContent,ln,w,w2})`));
  isT('고치는 칸에도 번호와 굵은 첫 줄, 줄 수도 슬라이드와 같음',ed.t==='2. 제직 모임'&&+ed.w>+ed.w2&&ed.ln.every(n=>n===1)||JSON.stringify(ed));
  await shot('소식고침.png',S);
  await ev(`const b=$('sbRich').children[0].querySelector('span').firstChild;getSelection().setBaseAndExtent(b,b.length,b,b.length);return 1`);await type(' 안내');await z(400);
  isT('저장하면 번호는 글에 안 들어감',await ev(`endInline(true);await W(400);const p=infoParas(INFO[0].body)[1].split('\\n')[0],s=AD()[1].lines[0];closeSlide();return p==='제직 모임 안내'&&s==='2. 제직 모임 안내'||[p,s]`));
  isT('안 고치고 닫으면 글과 꾸밈이 그대로',await ev(`const a=INFO[0].body,b=JSON.stringify(SLIDE_OV);openSlide(allShots().findIndex(s=>s.iid==='n1'&&s.pi===1));await W(400);startInline('ibody');await W(200);endInline(true);await W(200);closeSlide();return a===INFO[0].body&&b===JSON.stringify(SLIDE_OV)`));
  // 3. 소식 사진
  const put=`window.PUT=async(i,col)=>{const c=document.createElement('canvas');c.width=600;c.height=800;const x=c.getContext('2d');x.fillStyle=col;x.fillRect(0,0,600,800);const f=new File([await new Promise(r=>c.toBlob(r,'image/png'))],'포스터.png',{type:'image/png'}),d=new DataTransfer();d.items.add(f);const e=document.querySelector('[data-aph="'+i+'"]');e.files=d.files;e.dispatchEvent(new Event('change'));};window.PX=(sc,fx,fy)=>{const c=document.createElement('canvas');c.width=480;c.height=270;drawScreen(c,sc,0);return[...c.getContext('2d').getImageData(480*fx,270*fy,1,1).data].slice(0,3);};`;
  await ev(`${put}SLIDE_OV={};setPage('info');infoSel=0;renderInfoAll();await W(300);await PUT(1,'#d02020');return 1`);
  is('소식 항목에 사진을 넣음',await until(`adPh1(INFO[0],1)&&MIMG[adPh1(INFO[0],1)+'.0']?.img`,8000));
  isT('그 항목 글 오른쪽에 그려지고 다른 항목엔 없음 · 글은 왼쪽에서 줄이 나뉨',await ev(`await W(300);const a=PX(AD()[1],.72,.55),b=PX(AD()[0],.72,.55),t=LAY(AD()[1]).texts.find(q=>q.kind==='ibody');return a[0]>170&&a[1]<80&&b[1]>150&&AD()[1].lines.length===4&&t.boxW<900||JSON.stringify([a,b,AD()[1].lines,t.boxW])`));
  if(SHOT){await ev(`setPage('slides');openSlide(allShots().findIndex(s=>s.phm));await W(600);return 1`);await shot('소식사진.png',S);await ev(`closeSlide();setPage('info');await W(300);return 1`);}await shot('소식칸.png',S);
  isT('소식 칸이 좁아도 단추가 안 넘침',await ev(`return [...document.querySelectorAll('.aditem')].every(e=>e.scrollWidth<=e.clientWidth+1&&[...e.querySelectorAll('.adtop *,.adphr *')].every(q=>!q.offsetParent||q.classList.contains('sr')||q.getBoundingClientRect().right<=e.getBoundingClientRect().right+1))`));
  isT('저장 글에 들어가고 다시 읽힘',await ev(`return splitCombined(combinedText()).info.find(o=>o.k==='ad').ph[1]===INFO[0].ph[1]`));
  isT('항목을 위로 옮기면 사진도 같이',await ev(`document.querySelector('[data-amv="1,-1"]').click();await W(200);const r=!!adPh1(INFO[0],0)&&!adPh1(INFO[0],1)&&INFO[0].body.startsWith('제직');document.querySelector('[data-amv="0,1"]').click();await W(200);return r&&!!adPh1(INFO[0],1)`));
  isT('글 없이 사진만 넣은 항목도 한 장',await ev(`document.querySelector('[data-aadd]').click();await W(200);const n=AD().length;await PUT(2,'#2020d0');await W(900);const s=AD();return s.length===3&&n===2&&PX(s[2],.42,.55)[2]>150||[n,s.length,PX(s[s.length-1],.42,.55)]`));
  isT('방송 자막 모양은 글만',await ev(`LOOK.info.style='cap';const s=AD(),r=s.every(x=>!x.phm);LOOK.info.style='full';return r`));
  isT('송출 그림도 사진이 온 뒤 다시 뜸',await ev(`const m=AD()[1].phm,o=MIMG[m+'.0'],d=await liveBake(null,()=>false,null),h=d.slides.map(s=>s.h);MIMG[m+'.0']={img:null};const sc=AD()[1];const was=slideImg(m,0);MIMG[m+'.0']=o;return !was&&h.length>=3`));
  isT('사진을 빼면 사라지고 되돌리기 됨',await ev(`const m=INFO[0].ph[1];document.querySelector('[data-aphx="1"]').click();await W(200);const a=!adPh1(INFO[0],1);document.querySelector('#toast .tundo').click();await W(200);return a&&adPh1(INFO[0],1)===m`));
  isT('쓰는 사진은 안 지우고, 안 쓰는 사진은 이 컴퓨터에서 지움',await ev(`const m=INFO[0].ph[1];await mediaDrop(m,1);await W(200);const a=!!await mediaKv('readonly',s=>s.get('p:'+m+'.0'));INFO[0].ph[1]='';await mediaDrop(m,1);await W(300);const b=!!await mediaKv('readonly',s=>s.get('p:'+m+'.0'));return a&&!b||[a,b]`));
  // 4. 번역본
  await ev(`SLIDE_OV={};SET('wordText','');SET('quoteText','');WSRC={};LOOK.word.verDef=undefined;store.set('verDef','새번역');setPage('word');wReset();await W(200);return 1`);
  const vt=`(()=>{const s=slideItems().find(x=>x.ed==='word');return s?LAY(s).texts.filter(t=>t.kind==='ver').map(t=>t.lines[0]).join():'없음';})()`;
  isT('붙여 넣은 성경 본문은 새번역으로 표시',await ev(`$('wRef').value='사도행전 16장 1-2절';wRename();PASTE($('wEd'),'1 바울은 더베와 루스드라에도 갔다.\\n2 디모데는 칭찬받는 사람이었다.');await W(500);return ${vt}==='새번역'&&$('wVer').value==='새번역'||[${vt},$('wVer').value,$('wordText').value]`));
  isT('개역개정으로 바꾸면 슬라이드도, 다음 본문 기본값도',await ev(`$('wVer').value='개역개정';$('wVer').onchange({target:$('wVer')});await W(200);return ${vt}==='개역개정'&&verDef()==='개역개정'||${vt}`));
  isT("번역본만 정한 건 '따로 바꾼 것'으로 안 침 · 모양을 되돌려도 번역본은 남음",await ev(`const k=verKey(wParts(wCur().c).h),b=()=>document.querySelector('[data-ovclear]');lookInfo={id:null,sc:'all'};lookTab='word';buildLookUI();await W(100);const a=lookInfo.id===k&&lookInfo.sc==='all'&&!b();SLIDE_OV[k].size=90;lookInfo={id:null,sc:'all'};buildLookUI();await W(100);const c=lookInfo.sc==='song'&&!!b();b()&&b().click();await W(200);return a&&c&&JSON.stringify(SLIDE_OV[k])==='{"ver":"개역개정"}'||[a,c,lookInfo.id,k,JSON.stringify(SLIDE_OV)]`));
  isT('본문 이름을 바꿔도 따라감',await ev(`$('wRef').value='사도행전 16장 1-2절 말씀';wRename();await W(200);return ${vt}==='개역개정'||${vt}`));
  isT('네 가지 배치 모두 이름 옆·아래에 나오고 화면 안',await ev(`const r=[];for(const l of ['box','min','band','bi']){LOOK.word.wLay=l;const L=LAY(slideItems().find(x=>x.ed==='word')),v=L.texts.find(t=>t.kind==='ver'),q=L.texts.find(t=>t.kind==='ref');r.push(!!v&&v.ax>0&&v.ax<1800&&v.y0>0&&(l==='band'?v.y0>=q.y0+q.lh*q.lines.length:v.ax>q.ax)&&!L.regions.some(x=>x.k==='ver'));}LOOK.word.wLay='box';return r.every(Boolean)||r`));
  if(SHOT){await ev(`setPage('slides');openSlide(allShots().findIndex(x=>x.ed==='word'));await W(600);return 1`);await shot('번역본.png',S);await ev(`closeSlide();setPage('word');await W(300);return 1`);await shot('말씀탭.png',S);}
  isT('개역한글로 바로 넣은 본문은 개역한글',await ev(`SLIDE_OV={};SET('wordText','');wReset();$('wRef').value='요한복음 3장 16절';wTidyRaw(await krvRaw(parseRefStr('요한복음 3장 16절')));await W(300);return ${vt}==='개역한글'||${vt}`));
  isT('예전 예배의 본문은 고르기 전엔 표시 안 함',await ev(`SLIDE_OV={};SET('wordText','시편 23편\\n1 여호와는 나의 목자시니');wReset();await W(300);return ${vt}===''&&$('wVer').value===''||${vt}`));
  isT('표시 안 함도 됨',await ev(`$('wVer').value='새번역';$('wVer').onchange({target:$('wVer')});const a=${vt};$('wVer').value='';$('wVer').onchange({target:$('wVer')});return a==='새번역'&&${vt}===''&&!Object.keys(SLIDE_OV).length||[a,JSON.stringify(SLIDE_OV)]`));
  // 5. 인용 목록 → 참고 구절
  const Q=`뜻대로 되지 않는 날 (행 16:1-15)

“그는 두 마을에서 칭찬받는 사람이었다.” (2)

“바울은 그를 데려가기를 바랐다. 그래서 그렇게 하였다.” (3)


“‘내 생각은 너희 생각과 다르다.’ 주님의 말씀이다. ‘하늘이 높듯이.’” (사 55:8-9)

“주님께서 그 마음을 여셨다.” (14b)

“그가 식구와 함께 와서 ‘우리 집에 묵으십시오’ 하고 청하였다.
그리고 데리고 갔다.” (15)`;
  const q=JSON.parse(await ev(`SET('quoteText','');setWMode('w');setWordTab('body');await W(100);const hit=PASTE($('wEd'),${JSON.stringify(Q)});await W(500);return JSON.stringify({hit,c:quoteChunks(),w:$('wordText').value,m:WMODE})`));
  isT('붙이면 구절마다 참고 구절 하나 · 책·장을 채움',JSON.stringify(q.c.map(c=>c.split('\n')[0]))===JSON.stringify(['사도행전 16장 2절','사도행전 16장 3절','이사야 55장 8-9절','사도행전 16장 14절 하반절','사도행전 16장 15절'])||JSON.stringify(q));
  isT('바깥 따옴표만 빼고 글은 그대로 · 설교 본문은 안 건드림',(()=>{const f=c=>c.split('\n').slice(1).join(' ').replace(/\s+/g,' ');return q.hit&&q.m==='q'&&q.w.startsWith('시편 23편')&&f(q.c[0])==='그는 두 마을에서 칭찬받는 사람이었다.'&&f(q.c[2])==='‘내 생각은 너희 생각과 다르다.’ 주님의 말씀이다. ‘하늘이 높듯이.’'&&f(q.c[4])==='그가 식구와 함께 와서 ‘우리 집에 묵으십시오’ 하고 청하였다. 그리고 데리고 갔다.';})()||JSON.stringify(q.c));
  isT('슬라이드가 구절 이름과 함께 만들어짐',await ev(`const n=[...new Set(slideItems().filter(s=>s.ed==='quote').map(s=>s.ref))];return n.length===5&&n[3]==='사도행전 16장 14절 하반절'||n.join()`));
  if(SHOT){await ev(`setPage('slides');openSlide(allShots().findIndex(x=>x.ref==='사도행전 16장 14절 하반절'));await W(600);return 1`);await shot('참고구절.png',S);await ev(`closeSlide();setPage('word');return 1`);}
  isT('같은 것을 또 붙이면 두 번 안 들어감',await ev(`PASTE($('wEd'),${JSON.stringify(Q)});await W(300);return quoteChunks().length===5`));
  isT('되돌리기로 한 번에 빠짐',await ev(`SET('quoteText','로마서 8장 28절\\n합력하여 선을 이룬다');PASTE($('wEd'),${JSON.stringify(Q)});await W(300);const n=quoteChunks().length;document.querySelector('#toast .tundo').click();await W(200);return n===6&&quoteChunks().length===1||n`));
  isT('곧은 따옴표·절만·장절·범위도',await ev(`const r=quoteList('제목 (롬 8:1-39)\\n\\n"하나" (28절)\\n\\n"둘" (9:3)\\n\\n"셋" (30-31a)\\n\\n"넷" (고전 13장 4절)');return r&&r.map(x=>x.name+'='+x.t).join('|')==='로마서 8장 28절=하나|로마서 9장 3절=둘|로마서 8장 30-31절 상반절=셋|고린도전서 13장 4절=넷'||JSON.stringify(r)`));
  isT('보통 본문·설교문·메모는 안 건드림',await ev(`const no=['1 태초에 하나님이\\n2 땅이 혼돈하고','오늘 모임 (3)','요한복음 3:16\\n하나님이 세상을','${'설교 본문은 길게 이어지는 글입니다. '.repeat(8)}(행 1:1)\\n\\n“인용” (3)\\n\\n${'또 길게 이어지는 글입니다. '.repeat(8)}','“괄호가 숫자 아닌 글” (웃음)'];return no.every(t=>!quoteList(t))||no.map(t=>JSON.stringify(quoteList(t))).join()`));
  // ── 12-30 둘째 묶음 ──
  // 7. 자막: 크기가 섞인 글을 ▲▼ · 줄간격
  await ev(`setPage('slides');SLIDE_OV={};SET('wordText','');SET('quoteText','');INFO=[];saveInfo();store.set(ordKey(),null);SET('outText','1. 새벽 노래\\n고요한 새벽에 주님을 부르며\\n두 손을 들고 나아갑니다');LOOK.song.style='cap';LOOK.song.capSize=2.5;lookScope='slide';await W(900);
    window.SZ=()=>richRead().filter(x=>/\\S/.test(x.c)).map(x=>Math.round((x.s.size||2.5)*9.6));window.SEL=async(a,b)=>{$('sbRich').focus();richSetSel([a,b]);richSelDone();await W(250);};window.UD=async(n,k=1)=>{for(let i=0;i<k;i++){$('tpSize').closest('.tp-f').querySelectorAll('.tp-ud button')[n].click();await W(150);}};
    openSlide(0);await W(600);startInline('lyrics');await W(300);await SEL(0,3);await UD(0,6);await SEL(0,richRead().length);return 1`);
  isT('크기가 섞이면 칸은 비고 ‘섞임’',await ev(`return $('tpSize').value===''&&$('tpSize').placeholder==='섞임'`));
  isT('▲ 세 번: 저마다 3pt씩, 4pt부터 다시 시작 안 함',await ev(`await UD(0,3);const s=SZ();return s[0]===33&&s[2]===33&&s[3]===27&&s[s.length-1]===27||s.join()`));
  isT('▼ 한 번: 저마다 1pt 작게',await ev(`await UD(1);const s=SZ();return s[0]===32&&s[5]===26||s.join()`));
  await ev(`$('tpSize').focus();return 1`);for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'ArrowUp',code:'ArrowUp',windowsVirtualKeyCode:38},S);await z(250);
  isT('키보드 ↑도 같음',await ev(`const s=SZ();return s[0]===33&&s[5]===27||s.join()`));
  isT('숫자를 치면 모두 그 크기로',await ev(`$('tpSize').value='30';$('tpSize').onchange();await W(200);return SZ().every(v=>v===30)||SZ().join()`));
  isT('글 고치기를 끝낸 뒤 고른 글자도 저마다 한 칸씩',await ev(`await SEL(0,2);await UD(0,2);richEnd(true);await W(500);const k=allShots()[0].ovKey;lookSlideKey=k;lookRun={k:'lyrics',ov:k,t:'고요한 새벽에',n:0};lookPickK='lyrics';lookPane='text';edPick2(allShots()[0],'lyrics');lookRun={k:'lyrics',ov:k,t:'고요한 새벽에',n:0};buildLookUI();await W(300);if($('tpSize').value!=='')return['안 섞임',$('tpSize').value];await UD(0);const m=richModel('고요한 새벽에',runParse(SLIDE_OV[k].runs),'lyrics').filter(x=>/\\S/.test(x.c)).map(x=>Math.round(x.s.size*9.6));return m.join()==='33,33,31,31,31,31'||m.join()`));
  isT('찬양 자막 줄간격을 바꿀 수 있고 상자도 같이 커짐',await ev(`closeSlide();SLIDE_OV={};lookRun=null;const H=()=>{const l=refLay(allShots()[0]);return[l.texts.find(t=>t.kind==='lyrics').lh,l.regions.find(r=>r.k==='capbox').h];};const a=H();lookSlideKey=allShots()[0].ovKey;lookPickK='lyrics';lookPane='text';edPick2(allShots()[0],'lyrics');buildLookUI();await W(200);const i=$('tpLh');if(i.disabled)return'막힘';if(Math.abs(a[0]/48-1.4)>.01)return a;i.value='2';i.onchange();await W(200);const b=H();return b[0]>a[0]*1.3&&b[1]>a[1]&&Math.abs((b[1]-a[1])-(b[0]-a[0])*2)<2||[a,b]`));
  isT('자막 글자를 크게 하면 상자 안에서 줄을 나눔',await ev(`SLIDE_OV={};const k=allShots()[0].ovKey;SLIDE_OV[k]={runs:JSON.stringify([{k:'lyrics',t:'고요한새벽에주님을부르며',n:0,s:{size:6}}])};const l=refLay(allShots()[0]),t=l.texts.find(t=>t.kind==='lyrics'),b=l.regions.find(r=>r.k==='capbox'),x=l.regions.find(r=>r.k==='lyrics');SLIDE_OV={};return t.lines.length>2&&t.lines.join('').replace(/\\s/g,'')==='고요한새벽에주님을부르며두손을들고나아갑니다'||t.lines`));
  // 8. 늦게 온 글꼴 → 미리보기를 다시 그림
  isT('글꼴이 늦게 오면 미리보기를 다시 그림',await ev(`setPage('slides');renderShots();await W(900);const c=document.querySelector('#shots .shotw canvas');document.fonts.dispatchEvent(new FontFaceSetLoadEvent('loadingdone',{fontfaces:[new FontFace('시험','local(Arial)')]}));await W(700);const d=document.querySelector('#shots .shotw canvas');return !c.isConnected&&!!d`));
  isT('글을 고치는 중엔 기다렸다가 끝난 뒤에',await ev(`openSlide(0);await W(400);startInline('lyrics');await W(300);document.fonts.dispatchEvent(new FontFaceSetLoadEvent('loadingdone',{fontfaces:[new FontFace('시험','local(Arial)')]}));await W(600);const on=!!RICH&&!$('sbRich').hidden;richEnd(false);closeSlide();await W(700);return on`));
  isT('고른 글자만 바꾼 글꼴: 미리보기 = 내려받는 그림 (글꼴 받는 데 인터넷이 필요)',await ev(`const oF=CanvasRenderingContext2D.prototype.fillText,M=new Map();CanvasRenderingContext2D.prototype.fillText=function(t){const w=this.measureText(t).width/this.canvas.width;let a=M.get(this.canvas);if(!a||a.e){a={v:[],e:0};M.set(this.canvas,a);queueMicrotask(()=>a.e=1);}a.v.push(t+(w*1000).toFixed(1));return oF.apply(this,arguments);};
    try{SLIDE_OV={[allShots()[0].ovKey]:{runs:JSON.stringify([{k:'lyrics',t:'고요한새벽에',n:0,s:{font:'Nanum Myeongjo',weight:800}}])}};renderShots();await W(4000);const c=document.querySelector('#shots .shotw canvas'),a=M.get(c).v.join();await drawReady();const d=document.createElement('canvas');d.width=c.width;d.height=c.height;drawScreen(d,c._sc,0,{pv:1});return a===M.get(d).v.join();}finally{CanvasRenderingContext2D.prototype.fillText=oF;SLIDE_OV={};}`));
  // 9. 예배 순서가 예배와 함께 저장 → 다른 컴퓨터에서도
  isT('섞어 놓은 순서가 예배 글에 저장되고, 다른 컴퓨터(기억 없음)에서 열어도 같음',await ev(`LOOK.song.style='full';SET('outText',T0);SET('wordText','시편 23편\\n1 여호와는 나의 목자시니');SET('quoteText','로마서 8장 28절\\n합력하여 선을 이룬다');INFO=[];addInfo('ad');INFO[0].body='소식';saveInfo();store.set(ordKey(),null);await W(900);
    const O=()=>songGroups().map(kindOf).join('');shownGroups=songGroups();const n0=O();const ix=[...n0].map((_,i)=>i),want=[ix[4],ix[0],ix[2],ix[1],ix[3]];onGroupDrag(want);await W(900);const now=O(),c=curS(),id=curSess;window.OT=c.text;
    if(!textOrd(c.text))return'저장 안 됨';localStorage.removeItem('cj_'+ordKey());store.set(ordKey(),null);loadSession(id);await W(500);return now==='iswsq'&&O()===now||[n0,now,O()]`));
  isT('순서만 바꿔도 서버로 보낼 것이 생김',await ev(`const c=curS(),b=c.text;shownGroups=songGroups();onGroupDrag([1,0,2,3,4]);await W(900);return curS().text!==b&&textOrd(curS().text).join('')==='siwsq'||textOrd(curS().text)`));
  isT('예전 예배: 이 컴퓨터에만 있던 순서는 열 때 한 번 올라감',await ev(`const c=curS(),id=curSess;c.text=c.text.split(gapRe()).filter(x=>!x.includes('"k":"order"')).join(gapStr());store.set(ordKey(),['q','s','w','s','i']);loadSession(id);await W(300);return textOrd(curS().text)?.join('')==='qswsi'||textOrd(curS().text)`));
  isT('기억도 줄도 없는 예배는 열기만 해서는 안 바뀜',await ev(`const c=curS(),id=curSess;c.text=c.text.split(gapRe()).filter(x=>!x.includes('"k":"order"')).join(gapStr());store.set(ordKey(),null);const b=c.text;loadSession(id);await W(900);return curS().text===b`));
  isT('이상한 순서 줄은 무시',await ev(`return textOrd('〔순서〕 {"k":"order","v":["x"]}')===null&&textOrd(IMARK+'{"k":"order","v":"s"}')===null&&textOrd(IMARK+'{"k":"order","v":["s","i"]}').join('')==='si'`));
  // 10. 기도제목
  isT('화면 넣기 → 기도제목: 번호가 붙은 한 장',await ev(`SET('outText','');SET('wordText','');SET('quoteText','');INFO=[];store.set(ordKey(),null);setPage('info');saveInfo();document.querySelector('[data-ia=pray]').click();await W(300);const t=()=>document.querySelectorAll('[data-pb]');t()[0].value='나라와 민족을 위하여';t()[0].oninput();document.querySelector('[data-padd]').click();await W(100);if(t().length!==2)return'칸 '+t().length;t()[1].value='다음 세대를 위하여';t()[1].oninput();await W(400);const s=slideItems().filter(x=>x.type==='info');return s.length===1&&s[0].lines.join('/')==='1. 나라와 민족을 위하여/2. 다음 세대를 위하여'&&document.querySelector('#infoList .stag').textContent==='기도제목'||JSON.stringify(s.map(x=>x.lines))`));
  isT('배경·상자·글자가 고백문과 같음 (모양을 바꿔도 같이)',await ev(`const D=()=>{const o=INFO[0],q=()=>{const c=document.createElement('canvas');c.width=960;c.height=540;drawScreen(c,slideItems()[0],0);return c.toDataURL();},a=q();delete o.pr;const b=q();o.pr=1;return a===b;};const a=D();LOOK.info.k_text_ibColor='#224466';LOOK.info.k_text_boxText='#ffffff';const b=D();delete LOOK.info.k_text_ibColor;delete LOOK.info.k_text_boxText;return a&&b`));
  isT('빈 칸은 화면에 안 나오고 칸은 남음 · 위로 옮기면 번호 다시',await ev(`document.querySelector('[data-padd]').click();await W(100);const n=document.querySelectorAll('[data-pb]').length,b0=INFO[0].body;document.querySelector('[data-pmv="1,-1"]').click();await W(200);return n===3&&!/3\\./.test(b0)&&INFO[0].body==='1. 다음 세대를 위하여\\n2. 나라와 민족을 위하여'||[n,INFO[0].body]`));
  isT('여러 개를 한 번에 붙이면 하나씩 · 되돌리기',await ev(`const t=document.querySelectorAll('[data-pb]')[2];PASTE(t,'1. 병상의 성도\\n2. 선교지의 가정들\\n3. 새해 교회 계획');await W(300);const a=prayItems(INFO[0].body).length;document.querySelector('#toast .tundo').click();await W(200);const b=prayItems(INFO[0].body).length;PASTE(document.querySelectorAll('[data-pb]')[2],'병상의 성도\\n선교지의 가정들');await W(300);const c=prayItems(INFO[0].body);return a===5&&b===2&&c.length===4&&c[3]==='선교지의 가정들'||[a,b,c]`));
  isT('길면 다음 장으로 · 하나가 두 장에 걸치지 않음',await ev(`INFO[0].body=prayBody(Array.from({length:9},(_,i)=>'우리 교회의 '+(i+1)+'번째 기도제목은 온 성도가 말씀과 기도로 하나 되어 이웃을 섬기고 사랑으로 세워지는 것입니다'));saveInfo();await W(300);const s=slideItems();return s.length>1&&s.every(x=>PRNO.test(x.lines[0]))&&s.flatMap(x=>x.lines).join('').replace(/\\s/g,'')===INFO[0].body.replace(/\\s/g,'')||s.map(x=>x.lines[0])`));
  isT('슬라이드에서 바로 고쳐도 왼쪽 칸과 같음',await ev(`INFO[0].body=prayBody(['하나','둘']);saveInfo();setPage('slides');await W(500);openSlide(0);await W(400);startInline('ibody');await W(300);const m=[...'1. 하나\\n2. 둘\\n3. 셋'].map(c=>({c,s:{}}));richRender(m);richEnd(true);closeSlide();setPage('info');renderInfoEd();await W(400);return [...document.querySelectorAll('[data-pb]')].map(e=>e.value).join()==='하나,둘,셋'||[INFO[0].body]`));
  isT('지우기 · 되돌리기 · 저장했다 열어도 기도제목',await ev(`document.querySelector('[data-pdel="1"]').click();await W(200);const a=INFO[0].body;document.querySelector('#toast .tundo').click();await W(900);const b=INFO[0].body,id=curSess;loadSession(id);await W(300);return a==='1. 하나\\n2. 셋'&&b==='1. 하나\\n2. 둘\\n3. 셋'&&isPray(INFO[0])&&INFO[0].body===b||[a,b,JSON.stringify(INFO[0])]`));
  if(SHOT){await ev(`INFO[0].body=prayBody(['나라와 민족이 하나님 앞에 바로 서게 하소서','다음 세대가 말씀 안에서 자라게 하소서','병상의 성도들을 주님의 손으로 어루만져 주소서','선교지의 가정들을 지켜 주소서']);saveInfo();setPage('info');renderInfoEd();await W(900);return 1`);await shot('기도칸.png',S);await ev(`setPage('slides');await W(500);openSlide(0);await W(700);return 1`);await shot('기도화면.png',S);
    await ev(`closeSlide();setPage('song');INFO=[];saveInfo();SET('outText','1. 새벽 노래\\n고요한 새벽에 주님을 부르며\\n두 손을 들고 나아갑니다');LOOK.song.style='cap';setPage('slides');await W(700);openSlide(0);await W(500);const k=allShots()[0].ovKey;lookSlideKey=k;lookPickK='lyrics';edPick2(allShots()[0],'lyrics');SLIDE_OV[k]={capLineH:2};buildLookUI();drawSlide();await W(500);return 1`);await shot('자막줄간격.png',S);}
  const er=errs.filter(e=>!/fetch|network|invalid|Failed/i.test(e));is('코드 오류 없음',!er.length);if(er.length)console.log(er.slice(0,3).map(e=>e.slice(0,300)));
}catch(e){bad++;console.log('멈춤',e.message);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
