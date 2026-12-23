// 콘티·설교 글 붙여 넣기 시험: node 시험/설교붙여넣기.mjs  (1분 안팎 · 실제 서버·AI에는 붙지 않아요)
// AI 헬퍼 '콘티·설교 글 붙여 넣기' 상자 → 첨부 → 사진 더 넣기 · 설교 정보(설교자·제목·본문·결단 찬송)는 AI 없이 바로 ·
// 설교문은 AI가 요점·참고 구절까지 · 말씀 탭에 붙여 넣기 · 번역본 확인 안내 (2026-12-23 호감)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-sermon-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
const shot=async(f,s=S)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
const INFO_TXT=`<수요예배>
설교자: 추은혜 목사

설교 제목 : "생수와 참된 예배"
성경 본문: 요한복음 4장 13~26절
결단 찬송: 우물가의 여인처럼`;
const T=JSON.stringify(INFO_TXT);
const paste=(id,t)=>`const d=new DataTransfer();d.setData('text/plain',${JSON.stringify(t)});$('${id}').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));`;
try{
  await open();await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));window.AIN=0;window.FAKE=null;aiOut=async()=>false;aiLeft=async()=>{};saveToLib=async()=>{};
    askJSON=async p=>{AIN++;window.LASTP=p;return FAKE;};return 1`);

  // ── 읽는 규칙
  const P=JSON.parse(await ev(`const a=sermonInfo(${T}),b=sermonInfo('설교: 생수와 참된 예배\\n말씀: 요 4:13-26\\n찬송가 305장 나 같은 죄인'),c=sermonInfo('설교 제목: 은혜\\n본문: 롬 8:28\\n대표기도: 김철수 장로'),d=sermonInfo('13 예수께서 대답하여\\n14 무릇 이 물을');
    const e=sermonInfo('설교: 은혜의 강\\n설교: 김목자 목사\\n본문: 시 23:1-6\\n헌금 찬양: 찬송가 50장');
    return JSON.stringify({a,b,c,d,e})`));
  is('설교 정보: 예배 이름 · 설교 제목 · 설교자 · 본문 · 결단 찬송을 다 알아봄',P.a&&P.a.all&&P.a.name==='수요예배'&&JSON.stringify(P.a.items)===JSON.stringify([{t:'sermon',title:'생수와 참된 예배',who:'추은혜 목사',sub:''},{t:'word',book:'요한복음',ch:4,v1:13,v2:26},{t:'song',title:'우물가의 여인처럼',hymn:null,role:'결단찬송'}]));
  if(!(P.a&&P.a.all))console.log('  ',JSON.stringify(P.a));
  is('「설교: 제목」「말씀: 요 4:13-26」 줄임말도',P.b&&P.b.items[0].title==='생수와 참된 예배'&&P.b.items[1].book==='요한복음'&&P.b.items[1].v2===26);
  is('설교: 뒤가 목사·장로면 설교자로 · 헌금 찬양 찬송가 번호',P.e&&P.e.items[0].title==='은혜의 강'&&P.e.items[0].who==='김목자 목사'&&P.e.items[2].hymn===50&&P.e.items[2].role==='헌금찬양');
  is('모르는 줄(대표기도)이 섞이면 all=false (헬퍼는 AI로)',P.c&&!P.c.all);
  is('성경 본문 글(절 번호)은 설교 정보로 안 봄',P.d===null);

  // ── AI 헬퍼: 붙여 넣기 상자
  await ev(`SESS=[];openStart();await W(300);hpGreet.fin?.();HP.items=[];hpTray();return 1`);
  const B=JSON.parse(await ev(`$('hpPasteB').click();await W(100);return JSON.stringify({vis:!$('hpPasteBox').hidden,foc:document.activeElement===$('hpPasteIn'),dis:$('hpPasteOk').disabled,lab:$('hpPasteB').textContent,ex:$('hpPasteB').getAttribute('aria-expanded')})`));
  is('‘콘티·설교 글 붙여 넣기’ → 상자가 뜨고 글 칸에 커서 · 빈 칸이면 첨부하기 꺼짐',B.vis&&B.foc&&B.dis&&B.lab.includes('콘티·설교 글 붙여 넣기')&&B.ex==='true');
  is('상자 안에서 붙여 넣으면 바로 첨부하지 않음 (글 칸에 들어감)',await ev(`${paste('hpPasteIn','아무 글')}await W(100);return HP.items.length===0&&$('hpPasteBox').hidden===false`));
  await shot('sermon-1-box.png');
  const C=JSON.parse(await ev(`$('hpPasteIn').value=${T};$('hpPasteIn').dispatchEvent(new Event('input'));const en=!$('hpPasteOk').disabled;$('hpPasteOk').click();await W(150);
    return JSON.stringify({en,n:HP.items.length,k:HP.items[0]?.kind,hid:$('hpPasteBox').hidden,home:!$('contiStep1').hidden&&!$('hpDrop').hidden&&HP.stage==='home',tray:$('hpTray').textContent,go:!$('hpGo').disabled,ai:$('hpAi').textContent,toast:$('toast').textContent})`));
  is('첨부하기 → 넣은 것에 ‘붙여 넣은 글’로 붙고 상자는 닫힘 · 헬퍼 첫 화면 그대로 (바로 읽지 않음)',C.en&&C.n===1&&C.k==='text'&&C.hid&&C.home&&C.tray.includes('붙여 넣은 글')&&C.go&&/첨부했어요/.test(C.toast));
  is('설교 정보만이면 AI 안 씀 (AI 횟수 표시 없음)',C.ai==='');
  is('그다음 사진도 더 넣을 수 있음',await ev(`const b=await (await fetch('brand/demo/manbok.png')).blob();await hpAdd([new File([b],'악보.png',{type:'image/png'})],undefined,'score');const ok=HP.items.length===2&&!$('hpGo').disabled&&/AI 1번/.test($('hpAi').textContent);HP.items.pop();hpTray();return ok`));
  await shot('sermon-2-tray.png');

  // ── 예배 만들기: 설교 정보 → AI 없이 한 번에
  const D=JSON.parse(await ev(`AIN=0;$('contiSvcTitle').value=sundayName();hpBuild();for(let i=0;i<120&&HP.stage!=='chk';i++)await W(100);const s=INFO.find(o=>o.k==='sermon'),rows=hpRowsOf(HP.res.items);
    return JSON.stringify({st:HP.stage,ain:AIN,title:$('docTitle').value,s:s&&[s.title,s.who],word:$('wordText').value,ref:$('wRef').value,song:songs.map(x=>x.title||x.result?.title),role:Object.values(SROLE),rows:rows.map(r=>r.c+':'+r.why),task:HP.run.tJ.sub})`));
  is('설교 정보 → AI 0번으로 확인 화면까지',D.st==='chk'&&D.ain===0&&/AI 안 씀/.test(D.task));
  is('예배 제목은 다가오는 수요일 수요예배',/^\d+월 \d+일 수요예배$/.test(D.title));
  is('설교 제목 화면: 생수와 참된 예배 · 추은혜 목사',D.s&&D.s[0]==='생수와 참된 예배'&&D.s[1]==='추은혜 목사');
  is('본문: 요한복음 4:13-26 개역한글이 들어감',/이물을먹는자마다/.test(D.word.replace(/\s+/g,''))&&/요한복음 4/.test(D.word));
  is('결단 찬송: 우물가의 여인처럼 (결단찬송 표시)',D.song.includes('우물가의 여인처럼')&&D.role.includes('결단찬송'));
  is('확인 화면: 본문은 노랑으로 번역본 확인 안내 + 갓피아',D.rows.some(r=>/^y:개역한글로 넣었어요 · 우리 교회가 쓰는 번역본이 맞는지 확인해 주세요/.test(r)));
  if(D.st!=='chk'||!D.rows.length)console.log('  ',JSON.stringify(D));
  await shot('sermon-3-check.png');

  // ── 설교문 → AI가 요점·참고 구절까지
  const E=JSON.parse(await ev(`closeConti();await W(200);openStart();await W(300);hpGreet.fin?.();HP.items=[];AIN=0;
    FAKE={items:[{t:'sermon',title:'생수와 참된 예배',who:'추은혜 목사',sub:'예배의 회복'},{t:'word',book:'요한복음',ch:4,v1:13,v2:14},{t:'point',title:'목마름은 다시 찾아옵니다',body:'세상의 물은 잠깐 시원할 뿐입니다',src:''},{t:'quote',book:'시편',ch:23,v1:1,v2:1},{t:'point',title:'예수님이 주시는 물은 영원합니다',body:'',src:'요한복음 7:38'},{t:'quote',book:'로마서',ch:8,v1:28,v2:null},{t:'quote',book:'없는책',ch:1,v1:1,v2:null},{t:'song',title:'우물가의 여인처럼',hymn:null,role:'결단찬양'}]};
    hpText('생수와 참된 예배\\n\\n오늘 본문은 사마리아 여인 이야기입니다. ... (시 23:1) ... 첫째, 목마름은 다시 찾아옵니다.');const ai=$('hpAi').textContent;hpBuild();for(let i=0;i<120&&HP.stage!=='chk';i++)await W(100);
    const P=INFO.filter(o=>o.k==='point'),rows=hpRowsOf(HP.res.items),q=quoteChunks();
    return JSON.stringify({ai,ain:AIN,pr:/"t":"point"/.test(LASTP)&&/"t":"quote"/.test(LASTP),sub:INFO.find(o=>o.k==='sermon')?.sub,P:P.map(o=>[o.time,o.title,o.note,o.band]),q:q.map(c=>c.split('\\n').slice(0,2).join('/')),kinds:songGroups().map(kindOf).join(''),rows:rows.map(r=>r.c+':'+r.t)})`));
  is('설교문은 AI 1번 (요점·참고 구절을 묻는 지시문)',/AI 1번/.test(E.ai)&&E.ain===1&&E.pr);
  is('설교 부제(대주제)가 설교 제목 화면에',E.sub==='예배의 회복');
  is('설교 요점 화면 2장: POINT 1·2 · 요점 · 설명 · 출처',JSON.stringify(E.P)===JSON.stringify([['POINT 1','목마름은 다시 찾아옵니다','세상의 물은 잠깐 시원할 뿐입니다',''],['POINT 2','예수님이 주시는 물은 영원합니다','','요한복음 7:38']]));
  is('참고 구절 2개가 개역한글로 (모르는 책은 뺌)',E.q.length===2&&/여호와는 나의 목자/.test(E.q[0])&&/로마서 8장 28절/.test(E.q[1]));
  is('슬라이드 순서: 설교 제목 → 본문 → 요점 → 참고 → 요점 → 참고 (결단 찬양은 가사가 없어 아직 슬라이드 없음 · 확인 화면에 빨강)',E.kinds==='iwiqiq'&&E.rows.at(-1)==='r:우물가의 여인처럼');
  is('확인 화면에 참고 구절 줄',E.rows.filter(r=>/^g:참고 구절 · /.test(r)).length===2);
  if(E.kinds!=='iwiqiq'||E.q.length!==2)console.log('  ',JSON.stringify(E));
  await shot('sermon-4-points.png');

  // ── 말씀 탭에 붙여 넣기
  const F=JSON.parse(await ev(`closeConti();await W(200);newSessClick();await W(200);setPage('word');await W(300);const n0=INFO.length,s0=songs.length;
    $('wRef').focus();${paste('wRef',INFO_TXT)}for(let i=0;i<60&&!/이물을/.test($('wordText').value.replace(/\\s+/g,''));i++)await W(100);
    return JSON.stringify({word:/이물을먹는자마다/.test($('wordText').value.replace(/\\s+/g,'')),ref:$('wRef').value,info:INFO.slice(n0).map(o=>[o.k,o.title,o.who]),song:songs.slice(s0).map(x=>x.title||x.result?.title),title:$('docTitle').value,toast:$('toast').textContent})`));
  is('말씀 탭 본문 이름 칸에 붙여 넣기 → 본문(개역한글) · 이름',F.word&&/요한복음 4/.test(F.ref));
  is('→ 순서·광고 탭에 설교 제목 화면 · 찬양 탭에 결단 찬송',JSON.stringify(F.info)==='[["sermon","생수와 참된 예배","추은혜 목사"]]'&&F.song.includes('우물가의 여인처럼'));
  is('→ 예배 제목 수요예배 · 번역본 확인 안내',/수요예배$/.test(F.title)&&/번역본이 맞는지 확인해 주세요/.test(F.toast));
  if(!F.word||!F.info.length)console.log('  ',JSON.stringify(F));
  await shot('sermon-5-word.png');
  is('성경 고르기 칸도 요한복음 4 · 13 ~ 26 · 미리보기에 본문 슬라이드',await ev(`await W(1200);return [$('bBook').value,$('bChap').value,$('bV1').value,$('bV2').value].join(' ')==='요한복음 4 13 26'&&songGroups().some(g=>g.type==='word'&&g.items.length>2)&&$('pvWord').querySelectorAll('canvas').length>2`));
  is('본문이 이미 있으면 바꿀지 먼저 물음',await ev(`${paste('wEd','설교 제목: 다른 설교\n본문: 시 23:1-3')}await W(300);return JSON.stringify({h:$('wAsk').hidden,t:$('wAskT').textContent,toast:$('toast').textContent,ed:$('wEd').offsetParent!==null})`)
  .then(v=>{const o=JSON.parse(v);if(o.h)console.log('  ',v);return !o.h&&/시편 23/.test(o.t);}));
  is('보통 성경 글(절 번호) 붙여 넣기는 그대로',await ev(`$('wAsk').hidden=true;return sermonInfo('16 하나님이 세상을 이처럼 사랑하사\\n17 하나님이 그 아들을')===null`));
  // ── 12-23 호감: 참고 구절 칸에 설교문 → 멈춤 없이 · AI로 만들지 물음 · 말씀/광고 탭 AI 단추는 지금 예배에 더해요
  {const LONG=('여러분, 오늘 우리가 함께 나눌 말씀은 요한복음 4장의 사마리아 여인 이야기입니다. 예수님께서 우물가에 앉으셨을 때 한 여인이 물을 길으러 왔습니다.\n1. 첫째, 예수님은 먼저 찾아오십니다.\n\n').repeat(120);
   is('2만 자 글 자막 나누기 1초 안 (예전 13초)',await ev(`const t=performance.now();verseResult(${JSON.stringify(LONG)},'',24,'quote');return performance.now()-t<1000`));
   const A=JSON.parse(await ev(`setPage('word');await W(200);document.querySelector('[data-wadd=q]').click();await W(200);const e=$('wEd');e.focus();const t=performance.now();${paste('wEd',LONG)}const ms=performance.now()-t;await W(200);
     return JSON.stringify({ms,ask:!$('wAsk').hidden&&/설교문 같아요/.test($('wAskT').textContent),q:$('quoteText').value})`));
   is('참고 구절 칸에 설교문 → 바로 넣지 않고 ‘AI로 만들까요?’',A.ask&&A.q===''&&A.ms<500);
   is('‘그냥 자막으로 넣기’ → 참고 구절로 들어감',await ev(`$('wAskN').click();await W(300);return $('quoteText').value.length>1000`));
   is('‘AI로 만들기’ → 헬퍼에 첨부 · 지금 예배에 더하기',await ev(`document.querySelector('[data-wadd=q]').click();await W(200);const e=$('wEd');e.focus();${paste('wEd',LONG)}await W(200);$('wAskY').click();await W(300);const r=$('contibox').classList.contains('on')&&HP.here==='word'&&HP.items.some(i=>i.kind==='text')&&/지금 예배에 더하기/.test($('hpGo').textContent);closeConti();HP.items=[];return r`));
   const H=JSON.parse(await ev(`setPage('word');await W(200);const sid=curSess,n0=SESS.length;const w0=wordChunks().length,s0=INFO.filter(o=>o.k==='sermon').length;FAKE={services:[{name:'수요예배',items:[{t:'sermon',title:'새 제목',who:''},{t:'point',title:'먼저 찾아오시는 예수님',body:''},{t:'notice',title:'광고',text:'성탄 예배 안내'}]}]};
     $('wAi').click();await W(200);$('hpPasteIn').value='설교문';$('hpPasteIn').dispatchEvent(new Event('input'));$('hpPasteOk').click();$('hpGo').click();for(let i=0;i<80&&HP.busy;i++)await W(100);
     return JSON.stringify({same:curSess===sid,n:SESS.length-n0,s0,sermons:INFO.filter(o=>o.k==='sermon').length,point:INFO.some(o=>o.k==='point'&&/먼저 찾아오시는/.test(o.title)),w:wordChunks().length===w0,go:$('hpGo').textContent.trim()})`));
   is('말씀 탭 ‘AI로 설교문 넣기’ → 새 예배 없이 지금 예배에 요점 · 있던 설교 제목은 그대로',H.same&&H.n===0&&H.s0>0&&H.sermons===H.s0&&H.point&&H.w&&H.go.startsWith('예배 만들기'));if(!(H.same&&H.point&&H.sermons===H.s0))console.log('  ',JSON.stringify(H));
   await ev(`closeConti();return 1`);
   is('순서·광고 탭 ‘광고 글 붙여 넣기’ → 헬퍼 붙여 넣기 상자 · 광고 안내',await ev(`setPage('info');await W(200);$('iAi').click();await W(200);const r=!$('hpPasteBox').hidden&&HP.here==='ad'&&/광고 글/.test($('hpPasteIn').placeholder);closeConti();return r`));
   is('요일 따라 영어 띠: 수요예배 → WEDNESDAY · 손으로 고친 띠는 그대로',await ev(`const t=$('docTitle');t.value='12월 24일 수요예배';t.dispatchEvent(new Event('change'));const a=newInfo('cover').band,b=LOOK.info.tag2,c=LOOK.info.tag1;
     const x=newInfo('cover');x.band='우리 교회 띠';INFO.push(x);t.value='12월 28일 주일예배';t.dispatchEvent(new Event('change'));const r=a==='WEDNESDAY WORSHIP SERVICE'&&b===a&&c==='수요예배'&&LOOK.info.tag2==='SUNDAY WORSHIP SERVICE'&&LOOK.info.tag1==='주일예배'&&x.band==='우리 교회 띠';INFO.splice(INFO.indexOf(x),1);return r`));
   is('기본값: 말씀·표지 프리텐다드 · 광고 내용 30pt · 글꼴만 고른 옛 예배는 옛 굵기 · 테마 광고 18pt→30pt',await ev(`const d=rawLook({});return d.word.font==='Pretendard Variable'&&lookW(d.word)===600&&d.quote.font==='Pretendard Variable'&&KL(d.info,'cover').font==='Pretendard Variable'&&Math.round(KL(d.info,'ad').bSize*9.6)===30&&rawLook({word:{font:'Nanum Myeongjo'}}).word.weight===800&&rawLook({info:{k_ad_bSize:1.9}}).info.k_ad_bSize===3.125&&rawLook({info:{k_ad_bSize:1.9,lv:2}}).info.k_ad_bSize===1.9&&lookDiff(rawLook({})).info.lv===2`));}
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
