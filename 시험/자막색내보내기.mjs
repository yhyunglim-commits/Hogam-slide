// 12-31 호감 네 가지: 방송 자막 상자 색 동그라미 · 악보 절 끝 가사 · 내보낼 슬라이드 고르기 · 이미지·포스터 자리
// node 시험/자막색내보내기.mjs (30초 안팎). APP=옛 index.html 경로를 주면 그 화면으로 돌려요. SHOT=폴더면 화면 저장
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-exp-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=process.env.APP&&u==='/index.html'?process.env.APP:path.join(ROOT,u);
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!(f.startsWith(ROOT)||f===process.env.APP)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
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
const shot=async f=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},S)).result.data,'base64'));};
const step=async(name,e)=>{try{const v=await ev(e);is(name+(v===true?'':' → '+JSON.stringify(v)),v===true);}catch(x){is(name+' — '+String(x.message).slice(0,160),false);}};
try{
  await send('Page.navigate',{url:base},S);await z(1500);await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));
    for(const [id,v] of [['outText','첫 곡\\n하나 둘 셋 넷//\\n다섯 여섯//\\n\\n\\n둘째 곡\\n가나다라//\\n마바사//'],['quoteText','시편 23:1\\n여호와는 나의 목자시니']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
    INFO=[{id:'n1',k:'notice',body:'대표기도\\n홍길동'},{id:'s1',k:'sermon',title:'설교제목',who:'홍길동 목사',ref:'요 3:16'}];saveInfo();LOOK.song.style='cap';LOOK.song.capHex='#3f7f78';LOOK.info.style='cap';setPage('slides');await W(700);
    window.G=(t,ed)=>songGroups().find(g=>g.type===t&&(!ed||g.items[0].ed===ed));
    window.boxPx=g=>{const c=document.createElement('canvas');c.width=960;c.height=540;const lay=drawScreen(c,g.items[0],g.songIdx||0),r=(lay.regions||[]).find(r=>r.k==='capbox'||r.k==='cbox');return[...c.getContext('2d').getImageData(Math.round(r.x+r.w-6),Math.round(r.y+r.h-6),1,1).data].slice(0,3).join();};
    window.el=g=>[...$('shots').querySelectorAll('.sgroup')].find(e=>e.dataset.k===gKey(g));return 1`);
  // 1. 색 동그라미
  await shot('1-전.png');
  await step('찬양 방송 자막: 동그라미를 누르면 그 곡 상자 색만 바뀜',`const a=boxPx(G('song')),o=()=>boxPx(songGroups().filter(g=>g.type==='song')[1]),o0=o();el(G('song')).querySelector('[data-p=rose]').click();await W(300);const b=boxPx(G('song'));return a!==b&&o()===o0&&!!el(G('song')).querySelector('[data-p=rose].on')||[a,b]`);
  await shot('1-후.png');
  await step('색을 안 고른 곡은 켜진 동그라미 없음 · 같은 색을 다시 누르면 원래 상자 색',`const on=el(songGroups().filter(g=>g.type==='song')[1]).querySelectorAll('.sw .on').length;el(G('song')).querySelector('[data-p=rose]').click();await W(300);return on===0&&!songColors['첫 곡']&&boxPx(G('song'))===boxPx(songGroups().filter(g=>g.type==='song')[1])`);
  await step('색 직접 고르기도 상자에 · 밝은 색이면 글자는 어둡게',`const i=el(G('song')).querySelector('input[type=color]');i.value='#fff3b0';i.dispatchEvent(new Event('input'));await W(300);const c=document.createElement('canvas');c.width=960;c.height=540;const l=drawScreen(c,G('song').items[0],0),t=l.texts.find(t=>t.kind==='lyrics');return t.color==='#1d1d1d'||t.color`);
  await step("'이 장만' 고른 상자 색은 동그라미보다 먼저",`const k=G('song').items[0].ovKey;SLIDE_OV[k]={capHex:'#000000'};const a=boxPx(G('song')).split(',').every(v=>v<40);delete SLIDE_OV[k];return a`);
  await step('설정 칸에서 모든 찬양 상자 색을 바꾸면 동그라미 색을 지우고 그 색으로',`lookTab='song';lookScope='all';capChipOff('song','all',null);return !songColors['첫 곡']`);
  for(const q of ['caption','box2','tag'])await step('참고 구절 '+q+' 상자도 바뀜',`LOOK.quote.quoteStyle='${q}';delete songColors['📖시편 23:1'];renderShots();await W(300);const a=boxPx(G('word','quote'));el(G('word','quote')).querySelector('[data-p=rose]').click();await W(300);const b=boxPx(G('word','quote'));return a!==b||[a,b]`);
  await step('순서 방송 자막 상자도 바뀜',`const a=boxPx(G('info'));el(G('info')).querySelector('[data-p=rose]').click();await W(300);const b=boxPx(G('info'));return a!==b||[a,b]`);
  await step('테마를 입힌 방송 자막: 밝게·어둡게 칩이 찬양·참고 구절·순서 모두에',`thApply('light',{...TH_OPT0,song:'cap'});LOOK.song.style='cap';LOOK.info.style='cap';LOOK.quote.quoteStyle='tag';saveLook();await W(300);const out=[];for(const f of [()=>G('song'),()=>G('word','quote'),()=>G('info')]){const g=f(),a=boxPx(g),n=el(g).querySelector('[data-tn=dk]');if(!n){out.push('칩 없음 '+gKey(g));continue;}n.click();await W(300);if(boxPx(f())===a)out.push(gKey(g)+' '+a);}return out.length?out:true`);
  // 2. 악보: 진짜 AI가 406장을 잘못 나눈 꼴 (가사는 만든 것)
  await step('절 끝에 한 번만 적힌 가사를 후렴에서 각 절 끝으로 · 한 줄 장 없음',`const st=[['맑은아침햇살아래서노래하며걷는이길에','깊은밤별빛아래서기도하며걷는이길에'],['내마음을지켜주시는','내걸음을이끌어주시는언제나좋으신나의주'],['언제나나와함께하시니두려움이없네']],C=['언제나 좋으신 나의 주','언제나 나와 함께하시니','두려움이 없네'];
    const S0=v=>[{label:v,slides:[[v+' 하나','둘'],[v==='1절'?'내 마음을 지켜 주시는':'내 걸음을 이끌어 주시는']]},{label:'후렴',slides:[C.slice(0,2),C.slice(2)]}],r=sharedTail([...S0('1절'),...S0('2절')],st,2);
    return r.map(x=>x.slides.map(s=>s.length).join('')).join('|')==='22|2|22|2'&&r[0].slides[1][1]===C[0]&&r[3].slides[0][0]===C[1]||r`);
  await step('다른 절에서 빠뜨린 끝 가사는 채움',`const st=[['내마음을지켜주시는','내걸음을이끌어주시는언제나좋으신나의주']],r=sharedTail([{label:'1절',slides:[['가','나'],['다']]},{label:'2절',slides:[['라','마'],['바','언제나 좋으신 나의 주']]}],st,2);return r[0].slides[1][1]==='언제나 좋으신 나의 주'||r`);
  await step('오선 가운데서 진짜 후렴이 시작하는 곡은 그대로',`const st=[['내마음을지켜주시네언제나좋으신나의주','내걸음을이끌어주시네']],s=[{label:'1절',slides:[['가','나'],['다','내 마음을 지켜 주시네']]},{label:'후렴',slides:[['언제나 좋으신 나의 주','찬양하리']]}];return sharedTail(s,st,2)===s`);
  await step('오선 글에는 있는데 가사에 없는 글자를 찾음 · 다 있으면 조용',`const s=[{label:'1절',slides:[['내 마음을 지켜 주신 후','노래하며 걷네']]}];const a=staveMiss(s,[['내마음을지켜주신주노래하며걷네']]),b=staveMiss(s,[['내마음을지켜주신후노래하며걷네'],[]]);return a.length===1&&a[0].includes('주')&&!b.length||[a,b]`);
  await step('지시문에 절 끝 가사 규칙',`return convPrompt({mode:'score',pages:[1],title:'',text:''},FMT,true).includes('각 절의 끝입니다')`);
  await step('한 줄짜리 장: 짧은 이웃 줄을 이음 · 유난히 긴 줄은 나눔 · 소절이 원래 홀수면 그대로 · 문장 끝은 안 이음 · 혼자 남은 아멘은 앞줄에',`const f={lines:2,maxChars:17},T=(...s)=>evenParts(s.map(x=>({label:'후렴',slides:x})),f).map(x=>x.slides.map(q=>q.join('/')).join('|')).join('#');
    const a=T([['나의 좋으신 주 함께하시니','언제나 나를 지키시니'],['어느 길을 걷든지','두려워 않음은'],['주의 손을 붙잡음이라']]),b=T([['나의 노래 기쁜 찬송','주께 드리기 원하네'],['내 맘을 지키신 주 이름 노래합시다']]),c=T([['저 넓은 들판에 핀 꽃을 보아라','이 아침 햇살에 빛나는구나'],['주 하나님 앞에 늘 감사하면서']]),d=T([['주의 사랑 크시네','나는 기뻐하네'],['주 찬양하네']]),e=T([['가나다라','마바사']],[['아멘']]);
    return a==='나의 좋으신 주 함께하시니/언제나 나를 지키시니|어느 길을 걷든지 두려워 않음은/주의 손을 붙잡음이라'&&b==='나의 노래 기쁜 찬송/주께 드리기 원하네|내 맘을 지키신 주 이름/노래합시다'&&c.split('|')[1].indexOf('/')<0&&d.split('|')[1]==='주 찬양하네'&&e==='가나다라/마바사 아멘'||[a,b,c,d,e]`);
  await step('나눌 때 절마다 같은 음절 자리에서 · 다듬은 가사는 화면에 넣어도 그대로',`const f={...FMT,lines:2,maxChars:17},V=(n,l)=>({label:n,slides:[['우리의 노래 기쁜 찬송','주께 드리기를 원하네'],[l]]}),r=lyricTidy([V('1절','내 맘을 지키신 주 이름 노래합시다'),V('2절','십자가 앞에서 주 이름 노래합시다')],null,f);
    return r.every(x=>x.slides[1].length===2&&x.slides[1][1]==='노래합시다')&&packOf({title:'곡',tidy:1,linesUsed:2,charsUsed:17,score:{id:'x',st:[{rows:[{k0:'가',syl:['가']}]}],off:1},sections:r},f).map(x=>x.lines.join('/')).join('|')===r.flatMap(x=>x.slides.map(q=>q.join('/'))).join('|')||r`);
  // 3. 내보내기 범위
  const N=`exportGroups().reduce((a,g)=>a+g.items.length,0)`;
  await ev(`LOOK.song.style='full';selKeys.clear();curShot=null;setPage('slides');renderShots();renderSelBar();await W(300);return 1`);
  await step('메뉴에 범위 셋 · 처음엔 모두 · 고른 장이 없으면 앞 둘은 못 누름',`$('expBtn').click();await W(80);const b=[...document.querySelectorAll('#expSc [data-es]')];return b.length===3&&b[2].getAttribute('aria-checked')==='true'&&b[0].disabled&&b[1].disabled&&!$('expMenu').hidden`);
  await ev(`$('expBtn').click();document.querySelectorAll('#shots .shot')[1].click();await W(200);return 1`);
  await step('지금 슬라이드를 고르면 메뉴는 열린 채 한 장만',`$('expBtn').click();await W(80);document.querySelector('[data-es=cur]').click();await W(50);return !$('expMenu').hidden&&${N}===1&&shotKey(exportGroups()[0].items[0])===curShot`);
  await shot('3-메뉴.png');
  await step('PNG 한 장은 ZIP 없이 바로',`let f=null;const o=saveBlob;saveBlob=async(a,b)=>{f=[a,b.type]};$('dlShots').click();for(let i=0;i<100&&!f;i++)await W(50);await W(100);saveBlob=o;return /\.png$/.test(f[0])&&f[1]==='image/png'||f`);
  await step('투명 PNG 한 장도 바로',`$('expBtn').click();document.querySelector('[data-es=cur]').click();DM.k='png';const f=await dmMake();$('expBtn').click();return /\.png$/.test(f.name)||f.name`);
  await step('체크하면 선택한 슬라이드가 먼저 · 모든 슬라이드로 바꿀 수 있음',`allShots().slice(0,2).forEach(s=>selKeys.add(shotKey(s)));renderSelBar();$('expBtn').click();await W(80);const a=${N},t=$('expTx').textContent;document.querySelector('[data-es=all]').click();const b=${N};$('expBtn').click();return a===2&&t==='2장 내보내기'&&b===allShots().length||[a,t,b]`);
  await step('찬양 탭에서도 고를 수 있음: 모두는 찬양만',`selKeys.clear();setPage('song');await W(300);$('expBtn').click();await W(80);const n=${N},t=document.querySelector('[data-es=all] span').textContent;$('expBtn').click();return n===songGroups().filter(g=>g.type==='song').reduce((a,g)=>a+g.items.length,0)&&t==='모든 찬양 슬라이드'||[n,t]`);
  // 4. 이미지·포스터
  const PUT=`const c=document.createElement('canvas');c.width=300;c.height=400;c.getContext('2d').fillRect(0,0,300,400);await mediaImport(new File([await new Promise(r=>c.toBlob(r,'image/png'))],'포스터.png',{type:'image/png'}));await W(300);`;
  await step('이미지·포스터 단추 이름 · 둘째 자리',`const l=[...$('infoAdd').children];return l[1].id==='iaMedia'&&l[1].textContent.includes('이미지·포스터')`);
  await step('찬양 슬라이드를 고르고 넣으면 그 곡 바로 뒤 · 다른 순서는 그대로',`setPage('slides');const g=G('song');curShot=shotKey(g.items[0]);const T=()=>songGroups().map(x=>x.type==='info'&&x.items[0].ik==='media'?'포스터':x.title),a=T();${PUT}const b=T(),i=b.indexOf('포스터');return i===a.indexOf(g.title)+1&&b.filter(x=>x!=='포스터').join()===a.join()||[a,b]`);
  await step('순서·광고 탭에서는 고른 항목 바로 뒤',`setPage('info');infoSel=INFO.findIndex(o=>o.id==='n1');const n=INFO.length,i0=infoSel;${PUT}return INFO.length===n+1&&INFO[i0+1].k==='media'&&infoSel===i0+1`);
  await ev(`setPage('info');iaOpen(true);await W(400);return 1`);await shot('4-넣기.png');
  is('콘솔 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3).join(' | ').slice(0,900));
}catch(e){bad++;console.log('실패 (멈춤)',e.message);}
finally{console.log(`\n통과 ${ok} · 실패 ${bad}`);ws.close();ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);}
