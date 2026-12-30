// 처음 둘러보기 · 샘플 예배 시험: node 시험/둘러보기.mjs  (1분 안팎)
// 새로 온 사람에게 샘플 예배를 열고 한 곳씩 밝혀 소개 · 건너뛰기 · 다시 보기 (2026-12-07 호감)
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
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
try{
  await open();await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));window._lib=[];saveToLib=async s=>{_lib.push(s.title||s.result?.title)};return 1`);
  // 샘플 예배: 새 사람이면 둘러보기를 띄울 차례
  is('새 사람(예배 없음·안 봄)이면 둘러보기 차례',await ev(`SESS=[];store.set('tourSeen',0);return await tourDue()`));
  await ev(`await tourStart(true);await W(600);return 1`);
  const S1=JSON.parse(await ev(`const G=songGroups();return JSON.stringify({name:$('docTitle').value,cnt:SESS.filter(x=>x.name===SAMPLE_NAME).length,kinds:G.map(kindOf).join(''),info:INFO.map(o=>o.k).join(','),
    labels:results.flatMap(r=>r.sections.map(x=>x.label)).join(','),word:$('wordText').value.slice(0,40),shots:allShots().length,sermon:INFO.find(o=>o.k==='sermon')?.ref,saved:hasWork(curS())})`));
  is('샘플 예배: 이름 · 표지부터 축도까지 순서대로 (순서·찬양·말씀이 섞인 차례)',S1.name==='샘플 예배 (둘러보기)'&&S1.cnt===1&&S1.kinds==='iiisiwiisiii'&&S1.info==='cover,notice,text,notice,sermon,point,notice,ad,notice');
  if(!(S1.kinds==='iiisiwiisiii'))console.log('  ',JSON.stringify(S1));
  is('샘플 찬양 두 곡: 1절·후렴·2절 · 프리코러스·브릿지 파트',S1.labels==='1절,후렴,2절,후렴,1절,프리코러스,후렴,브릿지');
  is('샘플 찬양: 나눠 둔 두 줄씩 그대로 한 장 (기본 양식)',await ev(`const g=songGroups().find(g=>g.type==='song');return g.items.slice(0,2).map(s=>s.lines.join('/')).join('|')`)==='아침 햇살처럼 내게 오신 주/어두운 마음을 밝혀 주셨네|지친 나의 발걸음 붙드시고/오늘도 새 힘을 주시네');
  is('샘플 곡은 교회 찬양 보관함에 안 넣음',await ev(`return !_lib.some(t=>/예시 찬양/.test(t||''))&&!Object.keys(LIB).some(t=>/예시 찬양/.test(t))`));
  is('샘플 말씀: 시편 23편 개역한글이 자동으로 · 설교 본문 표시',/여호와는 나의 목자/.test(S1.word)&&S1.sermon==='시편 23:1-6');
  is('샘플 예배가 저장되고 슬라이드가 20장 넘게',S1.saved&&S1.shots>20);if(!(S1.shots>20))console.log('  shots',S1.shots);
  // 단계마다: 가리킨 곳을 밝힌 테두리가 감싸고, 말풍선은 화면 안 · 가린 곳과 안 겹침
  const step=()=>ev(`const st=TOUR[TR.i],el=st.el&&document.querySelector(st.el),h=$('tourHole').getBoundingClientRect(),p=$('tourPop').getBoundingClientRect(),r=el?.getBoundingClientRect();
    const inV=p.left>=0&&p.top>=0&&p.right<=innerWidth&&p.bottom<=innerHeight,ov=r&&!(p.right<=r.left||p.left>=r.right||p.bottom<=r.top||p.top>=r.bottom);
    const wrap=!el||$('tourHole').classList.contains('mid')||(h.left<=Math.max(0,r.left)+3&&h.top<=Math.max(0,r.top)+3&&h.right>=Math.min(innerWidth,r.right)-5&&h.bottom>=Math.min(innerHeight,r.bottom)-5);
    return JSON.stringify({i:TR.i,n:$('tourN').textContent,t:$('tourT').textContent,inV,ov:!!ov,wrap,mid:$('tourHole').classList.contains('mid'),hr:[h.left,h.top,h.right,h.bottom].map(Math.round),rr:r&&[r.left,r.top,r.right,r.bottom].map(Math.round),pg:curPage,want:st.pg||curPage,next:$('tourNext').textContent,skip:!$('tourSkip').hidden,prev:!$('tourPrev').hidden})`);
  const all=async tag=>{const out=[];for(let i=0;i<9;i++){await z(450);out.push(JSON.parse(await step()));if(SHOT&&tag==='mo'&&[1,3,8].includes(i))await shot(`mo-${i}.png`,S);if(i<8)await ev(`$('tourNext').click();return 1`);}return out;};
  const A=await all('pc');
  is('둘러보기 9단계: 환영 → 새로 만들기·AI 헬퍼 → 보관함 → 찬양 → 말씀 → 순서·광고 → 미리보기 → 내보내기 → 시작',A.map(x=>x.t).join('|')==='호감슬라이드에 오신 걸 환영해요|새로 만들기 · AI 헬퍼|예배 보관함|찬양|말씀|순서·광고|슬라이드 미리보기|내보내기 · 송출|이제 호감슬라이드를 시작해 보세요');
  const badA=A.filter(x=>!x.inV||x.ov||!x.wrap||x.pg!==x.want);if(badA.length)console.log('  ',JSON.stringify(badA));
  is('큰 화면: 단계마다 테두리가 가리킨 곳을 감싸고, 말풍선은 화면 안 · 안 가림 · 그 화면으로 넘어감',!badA.length);
  is('가운데 말풍선은 처음과 끝만, 나머지 7곳은 실제로 밝힘',A.filter(x=>x.mid).map(x=>x.i).join(',')==='0,8');
  is('첫 단계는 "둘러보기"·이전 없음 · 끝은 "시작하기"·건너뛰기 없음 · 중간엔 건너뛰기',A[0].next==='둘러보기'&&!A[0].prev&&A[0].skip&&A[3].skip&&A[3].prev&&A[8].next==='시작하기'&&!A[8].skip);
  if(SHOT){for(const i of [0,1,2,3,6,7,8]){await ev(`tourGo(${i});return 1`);await z(600);await shot(`tour-${i}.png`,S);}}
  await ev(`$('tourNext').click();await W(500);return 1`);
  is('시작하기 → 둘러보기가 닫히고 AI 헬퍼가 열림 · 본 것으로 적힘',await ev(`return $('tour').hidden&&$('contibox').classList.contains('on')&&store.get('tourSeen',0)===1&&!TR`));
  // 주보 없이 첫 예배 (12-18 호감): 자기 예배가 없는 새 교회에 '주보가 아직 없으세요?' 줄 → 본문·가사로 바로 첫 슬라이드
  const NB=JSON.parse(await ev(`await W(3500);return JSON.stringify({vis:!$('hpNoB').hidden&&$('hpNoB').offsetParent!=null,t:[...$('hpNoB').children].map(x=>x.textContent).join('|')})`));
  is('둘러보기를 마친 새 교회: AI 헬퍼에 "주보가 아직 없으세요?" 줄 (본문 · 가사)',NB.vis&&NB.t==='주보가 아직 없으세요?|이번 주 본문 넣기|찬양 가사 붙여 넣기');if(!NB.vis)console.log('  ',JSON.stringify(NB));
  await shot('nob-1.png',S);
  const W1=JSON.parse(await ev(`const s0=curSess;$('hpNoWord').click();await W(300);const f=document.activeElement===$('bBook');
    const pick=(id,v)=>{const e=$(id);e.value=v;e.dispatchEvent(new Event('change'));};pick('bBook','시편');pick('bChap','23');pick('bV1','1');pick('bV2','3');await W(200);
    const kv=!$('wKrv').hidden;$('wKrv').click();for(let i=0;i<40&&!$('wordText').value;i++)await W(150);await W(400);for(let i=0;i<20&&!hasWork(curS());i++)await W(150); // 바쁘면 자동 저장이 늦어요 (12-30)
    return JSON.stringify({page:curPage,newS:curSess!==s0,name:$('docTitle').value,f,kv,closed:!$('contibox').classList.contains('on'),word:$('wordText').value.slice(0,30),shots:allShots().length,saved:hasWork(curS())})`));
  is('본문 넣기: 새 예배 · 말씀 탭 · 성경 칸에 커서 → 성경·장·절 고르고 개역한글 넣기 = 슬라이드',W1.page==='word'&&W1.newS&&W1.name!=='샘플 예배 (둘러보기)'&&W1.f&&W1.kv&&W1.closed&&/여호와는 나의 목자/.test(W1.word)&&W1.shots>0&&W1.saved);if(!(W1.shots>0&&W1.f))console.log('  ',JSON.stringify(W1));
  await shot('nob-2-word.png',S);
  is('자기 예배가 생기면 그 줄은 안 보임',await ev(`openStart();await W(300);const h=$('hpNoB').hidden;closeConti();return h`));
  const S2=JSON.parse(await ev(`const s0=curSess;$('hpNoSong').click();await W(300);const ta=[...document.querySelectorAll('.song textarea')].pop();const f=document.activeElement===ta;
    ta.value='아침 햇살 비추듯\\n주님 사랑 내게 와\\n나의 작은 노래로\\n주를 높이 찬양해';ta.dispatchEvent(new Event('input',{bubbles:true}));await W(200);
    $('convertBtn').click();for(let i=0;i<120&&songs[0]?.status!=='done';i++)await W(250);await W(400);for(let i=0;i<20&&!hasWork(curS());i++)await W(150); // 바쁘면 자동 저장이 늦어요 (12-30)
    return JSON.stringify({page:curPage,newS:curSess!==s0,f,n:songs.length,st:songs[0]?.status,shots:allShots().length,saved:hasWork(curS())})`));
  is('가사 붙여 넣기: 새 예배 · 찬양 탭 · 가사 칸에 커서 → 붙여 넣고 찬양 자막에 넣기 = 슬라이드',S2.page==='song'&&S2.newS&&S2.f&&S2.n===1&&S2.st==='done'&&S2.shots>0&&S2.saved);if(!(S2.shots>0))console.log('  ',JSON.stringify(S2));
  await shot('nob-3-song.png',S);
  is('한 번 보면 다시 안 뜸',!(await ev(`return await tourDue()`)));
  is('예배가 이미 있는 사람에게는 안 뜸',!(await ev(`store.set('tourSeen',0);const k=SESS.slice();SESS=[{id:'x1',name:'성탄 예배',text:'a',results:[]}];const r=await tourDue();SESS=k;store.set('tourSeen',1);return r`)));
  // 다시 보기: 지금 예배로 돌아오고, 샘플은 하나만
  await ev(`closeConti();saveSession();newSessClick();$('docTitle').value='내 예배';$('outText').value='주 예수 나의 당신이여';$('outText').dispatchEvent(new Event('input',{bubbles:true}));saveSession();window._mine=curSess;await W(300);
    openSet&&openSet();await W(200);$('setTour').click();await W(900);return 1`);
  const R1=JSON.parse(await ev(`return JSON.stringify({open:!$('tour').hidden,on:$('docTitle').value,n:SESS.filter(x=>x.name===SAMPLE_NAME).length})`));
  await ev(`$('tourNext').click();await W(300);return 1`);
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39},S);await z(300);
  const k1=await ev(`return TR.i`);
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37},S);await z(300);const k2=await ev(`return TR.i`);
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27},S);await z(500);
  const R2=JSON.parse(await ev(`return JSON.stringify({closed:$('tour').hidden,back:curSess===_mine,title:$('docTitle').value,helper:$('contibox').classList.contains('on')})`));
  is('설정 → 둘러보기 다시 보기: 샘플 예배는 하나만 · →/← 키로 넘김',R1.open&&R1.on==='샘플 예배 (둘러보기)'&&R1.n===1&&k1===2&&k2===1);
  is('Esc(건너뛰기)로 닫으면 보던 내 예배로 돌아옴 · AI 헬퍼는 안 열림',R2.closed&&R2.back&&R2.title==='내 예배'&&!R2.helper);if(!R2.back)console.log('  ',JSON.stringify(R1),JSON.stringify(R2));
  // 휴대폰 화면: 말풍선이 화면 안
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:780,deviceScaleFactor:2,mobile:true},S);await z(400);
  await ev(`await tourStart(false);await W(500);return 1`);const M=await all('mo');await ev(`tourEnd(false);return 1`);
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);await z(300);
  const badM=M.filter(x=>!x.inV||x.ov);if(badM.length)console.log('  ',JSON.stringify(badM));
  is('휴대폰: 단계마다 말풍선이 화면 안 · 가리킨 곳을 안 가림',!badM.length);
  // AI 헬퍼의 '샘플 예배 보기': 예배가 없는 사람에게만
  const hs=await ev(`closeConti();const k=SESS.slice();SESS=SESS.filter(x=>x.name===SAMPLE_NAME);openStart();await W(200);const a=!$('hpSample').hidden;closeConti();SESS=k;openStart();await W(200);const b=$('hpSample').hidden;closeConti();return a&&b`);
  is('AI 헬퍼 "샘플 예배 보기"는 예배가 없는 사람에게만',hs);
  is('"샘플 예배 보기" → 샘플 예배 미리보기로 (새로 안 만듦)',await ev(`openStart();await W(200);$('hpSample').hidden=false;$('hpSample').click();await W(600);return $('docTitle').value===SAMPLE_NAME&&curPage==='slides'&&SESS.filter(x=>x.name===SAMPLE_NAME).length===1&&!$('contibox').classList.contains('on')`));
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
