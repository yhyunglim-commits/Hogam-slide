// 배경 보관함 시험: node 시험/배경.mjs  (크롬만 있으면 돼요. 실제 서버에는 붙지 않아요)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-bg-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
let ok=0,bad=0;const is=(name,v,why)=>{v?ok++:bad++;console.log(v?'통과':'실패',name,!v&&why?'— '+why:'');};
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
  await ev(`INFO=[{id:'a1',k:'cover',title:'감사주일',band:'주일예배',time:'11시',note:'작은글 하나\\n작은글 둘'},{id:'a2',k:'notice',body:'기도\\n홍길동 장로',note:'작은 안내\\n둘째 줄'},{id:'a3',k:'ad',title:'광고제목',body:'광고 내용입니다\\n둘째 줄'},{id:'a4',k:'sermon',title:'설교제목',sub:'부제목',who:'홍길동 목사',ref:'요 3:16'},{id:'a5',k:'text',title:'고백문',body:'전능하사 천지를\\n만드신'}];LOOK.quote.quoteStyle='body';renderInfoList();setPage('slides')`);await z(1200);
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));const w=$('outText');w.value='만복의 근원 하나님\\n온 백성 찬송 드리고 //\\n\\n\\n곧 오소서\\n임마누엘 //\\n[빈 화면] //';w.dispatchEvent(new Event('input',{bubbles:true}));$('docTitle').value='11월 29일 주일예배';saveSession();await W(900);
    window.px=(s,si)=>{const c=document.createElement('canvas');c.width=480;c.height=270;drawScreen(c,s,si||0);const x=c.getContext('2d');return[...x.getImageData(3,3,1,1).data].join()+'|'+[...x.getImageData(470,200,1,1).data].join()+'|'+[...x.getImageData(20,250,1,1).data].join()};
    window.items=()=>songGroups().flatMap(g=>g.items.map(s=>({s,si:g.songIdx||0,k:bgKind(s),t:g.title})));window.all=()=>items().map(o=>px(o.s,o.si));window.gr=t=>songGroups().find(g=>g.title===t)`);
  const org=await ev(`return all()`),meta=await ev(`return items().map(o=>({k:o.k,t:o.t,blank:!!o.s.blank}))`),T2=meta.findIndex(m=>m.t==='곧 오소서');
  is('곡 두 개·빈 화면이 있음',T2>0&&meta.some(m=>m.blank));
  const L=JSON.parse(fs.readFileSync(path.join(ROOT,'brand/bg/list.json'))),cats={};for(const o of L)cats[o.cat]=(cats[o.cat]||0)+1;
  is(`그림 ${L.length}장 · 파일이 다 있고 남는 파일 없음`,fs.readdirSync(path.join(ROOT,'brand/bg')).filter(f=>f.endsWith('.webp')).length===L.length*2&&L.every(o=>['','-s'].every(x=>fs.existsSync(path.join(ROOT,'brand/bg',o.id+x+'.webp')))));
  // 절기 추천
  const sug=d=>ev(`const t=$('docTitle').value;$('docTitle').value='${d}';const r=bgSuggest(bgDate(new Date(2026,10,25))).map(x=>x.n);$('docTitle').value=t;return r`);
  const ds=d=>ev(`return bgSuggest(new Date(${d})).map(x=>x.n)`);
  is('11월 29일 → 대림절 먼저, 다음 성탄절',JSON.stringify(await sug('11월 29일 주일예배')).startsWith('["대림절","성탄절"'));
  is('1월 3일 → 다음 해의 새해',(await sug('1월 3일 주일예배'))[0]==='새해'||(await sug('1월 3일 주일예배')).slice(0,2).includes('새해'));
  is('부활절 날짜 (2026-04-05 · 2027-03-28 · 2028-04-16)',await ev(`return [2026,2027,2028].map(y=>{const e=easterOf(y);return (e.getMonth()+1)+'/'+e.getDate()}).join()==='4/5,3/28,4/16'`));
  is('대림절 첫 주일 (2026-11-29 · 2027-11-28 · 2028-12-03)',await ev(`return [2026,2027,2028].map(y=>{const e=churchDays(y).find(x=>x[0]==='대림절')[1];return (e.getMonth()+1)+'/'+e.getDate()}).join()==='11/29,11/28,12/3'`));
  is('절기 추천: 사순·부활·성령강림·맥추·추수·여름',(await ds('2027,2,21'))[0]==='사순절'&&(await ds('2027,2,28'))[0]==='부활절'&&(await ds('2027,4,16'))[0]==='성령강림절'&&(await ds('2027,6,4'))[0]==='감사절'&&(await ds('2026,10,15'))[0]==='감사절'&&(await ds('2027,7,8')).includes('여름')&&(await ds('2027,0,10')).includes('겨울'));
  is('어느 날이든 추천이 비지 않음',await ev(`await bgOpen(gr('곧 오소서'));await W(500);const t=$('docTitle').value;let r=true;for(const d of ['1월 10일','4월 4일','5월 16일','7월 4일','11월 15일','9월 5일']){$('docTitle').value=d+' 주일예배';bgTab='추천';bgList();r=r&&$('bgList').querySelectorAll('[data-b]').length>3}$('docTitle').value=t;$('bgDlg').close();return r`));
  is('모든 그림이 어느 탭에든 나옴',await ev(`await bgOpen(gr('곧 오소서'));await W(500);const seen=new Set();for(const t of ['절기','계절','자연·질감']){bgTab=t;bgList();$('bgList').querySelectorAll('[data-b]').forEach(b=>seen.add(b.dataset.b))}$('bgDlg').close();return seen.size===BGL.length`));
  is('밝은 사진을 고르면 어둡게 값이 같이 들어감',await ev(`await bgOpen(gr('곧 오소서'));await W(400);bgTab='자연·질감';bgList();const o=BGL.find(x=>x.d>=20&&x.cat==='빛과 색');$('bgList').querySelector('[data-b='+o.id+']').click();const r=bgDim===o.d;$('bgDlg').close();return r`));
  // 창
  await ev(`await bgOpen(gr('곧 오소서'))`);await z(900);await shot('1-open.png',S);
  is('창이 열리고 대림절 그림이 먼저',await ev(`return $('bgDlg').open&&$('bgList').querySelector('[data-b]:not([data-b^="k:"]):not([data-b^="m:"])').dataset.b.startsWith('advent')`));
  is('고르기 전엔 화면이 그대로',JSON.stringify(await ev(`return all()`))===JSON.stringify(org));
  await ev(`$('bgList').querySelector('[data-b=advent-5]').click()`);await until(`BGI['advent-5']?.img`);await z(300);await shot('2-pick.png',S);
  is('미리보기만 바뀌고 예배는 그대로',await ev(`const c=$('bgPv').getContext('2d').getImageData(500,300,1,1).data;return c[3]===255&&!Object.keys(SBG).length`)&&JSON.stringify(await ev(`return all()`))===JSON.stringify(org));
  await ev(`$('bgGo').click()`);await z(500);let now=await ev(`return all()`);
  is('이 곡만: 그 곡(빈 화면도)만 바뀜',now.every((v,i)=>(v!==org[i])===(meta[i].t==='곧 오소서')));
  // 사진이 있어도 색 동그라미가 보이고, '사진' 단추가 켜져 있음 (2026-11-29 호감: 예전엔 동그라미 대신 '이번 예배 배경' 글만)
  is('묶음 머리줄: 사진을 써도 색 동그라미 + 사진 단추 켜짐',await ev(`setPage('slides');await W(700);const h=[...$('shots').querySelectorAll('.shead')].find(x=>x.querySelector('.swph.on'));return !!h&&h.querySelectorAll('[data-p]').length>=6&&!h.querySelector('[data-p].on')&&!$('shots').querySelector('.bgopen')`));await shot('3-slides.png',S);
  // 사진 쓰는 묶음에서 색을 누르면 그 묶음만 색 · 다른 묶음 사진은 그대로 · '사진'을 누르면 다시 사진
  {const r=await ev(`const g=[...$('shots').querySelectorAll('.sgroup')].filter(x=>x.querySelector('.swph.on'));if(!g.length)return 'no';const pick=g[0],other=g[1]||null,t=pick.querySelector('.shead b').textContent,px=c=>[...c.getContext('2d').getImageData(8,8,1,1).data].slice(0,3).join();
     const a0=px(pick.querySelector('canvas')),o0=other&&px(other.querySelector('canvas'));pick.querySelector('[data-p=rose]').click();await W(500);
     const P=()=>[...$('shots').querySelectorAll('.sgroup')].find(x=>x.querySelector('.shead b').textContent===t),a1=px(P().querySelector('canvas')),o1=other&&px([...$('shots').querySelectorAll('.sgroup')].find(x=>x.querySelector('.shead b').textContent===other.querySelector('.shead b').textContent).querySelector('canvas'));
     const colored=a1!==a0&&!P().querySelector('.swph.on')&&!!P().querySelector('[data-p=rose].on')&&o0===o1;P().querySelector('.swph').click();await W(500);const back=px(P().querySelector('canvas'))===a0&&!!P().querySelector('.swph.on');
     return JSON.stringify({colored,back})`);
   is('사진 쓰는 묶음에서 색을 누르면 그 묶음만 색, 사진 단추로 다시 사진',r==='{"colored":true,"back":true}');if(r!=='{"colored":true,"back":true}')console.log('  ',r);}
  // 순서·광고 색 동그라미는 늘 그 묶음만 · 알림의 '모든 순서·광고에도'를 누르면 전부 (2026-12-03 호감: 교회 소식만 바꾸려는데 표지까지 바뀌던 것)
  {const r=await ev(`setPage('slides');lookSlideKey=null;lookScope='all';renderShots();await W(500);const ids=INFO.map(o=>o.id),G=()=>[...$('shots').querySelectorAll('.sgroup[data-t=info]')];if(G().length<2)return 'info 묶음 부족';
     const save={...songColors},sb={...SBG};for(const id of ids)delete songColors['ℹ'+id];for(const k in SBG)if(k.startsWith('g:')||k==='info')delete SBG[k];renderShots();await W(300);
     G()[1].querySelector('[data-p=rose]').click();await W(400);const one=ids.filter(id=>songColors['ℹ'+id]==='rose').length===1;
     const bt=$('toast').querySelector('.tundo'),label=bt?bt.textContent:'';bt?.click();await W(400);const all=ids.every(id=>songColors['ℹ'+id]==='rose');
     Object.keys(songColors).forEach(k=>delete songColors[k]);Object.assign(songColors,save);SBG=sb;renderShots();return JSON.stringify({one,label,all})`);
   const want='{"one":true,"label":"모든 순서·광고에도","all":true}';is('순서·광고 색: 누른 묶음만 바뀜 · 알림 단추로 모든 순서·광고에',r===want);if(r!==want)console.log('  ',r);}
  const pick=(id,scope,g='곧 오소서',d=0)=>ev(`await bgOpen(gr('${g}'));bgSel='${id}';bgDim=${d};bgScope='${scope}';await bgLoad('${id}');bgView();$('bgGo').click();await W(400);return all()`);
  now=await pick('sky-4','song');is('찬양 전체: 찬양만 바뀌고 따로 정한 곡도 같이',now.every((v,i)=>(v!==org[i])===(meta[i].k==='song'))&&await ev(`return Object.keys(SBG).join()==='song'`));
  const before=JSON.stringify(now);now=await pick('nature-1','all','만복의 근원 하나님',30);is('예배 전체: 모두 바뀜',now.every((v,i)=>v!==org[i]));
  await ev(`$('toast').querySelector('.tundo').click()`);await z(400);is('되돌리기',JSON.stringify(await ev(`return all()`))===before);
  is('어둡게가 먹음',(await pick('nature-1','all','만복의 근원 하나님',0))[0]!==now[0]);
  const A=await ev(`return all()`);
  await ev(`lookTab='song';lookSlideKey=null;lookScope='all';buildLookUI();setRib('bg')`);await z(400);await shot('0-rib.png',S);
  is('배경 창에서 보관함이 열림 (찬양 전체부터)',await ev(`const b=$('lookCtl').querySelector('[data-ins=bg]'),r=b.getBoundingClientRect();b.click();await W(500);const ok=r.width>0&&$('bgDlg').open&&bgScope==='song'&&!ribOpen;$('bgDlg').close();return ok`));
  is('슬라이드를 고르고 열면 그 곡부터',await ev(`lookSlideKey=gr('곧 오소서').items[0].ovKey;buildLookUI();setRib('bg');$('lookCtl').querySelector('[data-ins=bg]').click();await W(400);const ok=bgScope==='this'&&bgPages[bgPi].g.title==='곧 오소서';$('bgDlg').close();lookSlideKey=null;buildLookUI();return ok`));
  is('말씀·순서 탭에서도 열림',await ev(`const r=[];for(const t of ['word','info']){lookTab=t;buildLookUI();setRib('bg');$('lookCtl').querySelector('[data-ins=bg]').click();await W(300);r.push(bgScope===t&&bgKind(bgPages[bgPi].s)===t);$('bgDlg').close()}lookTab='song';buildLookUI();return r.every(Boolean)`));
  // 저장 · 다른 예배
  const id1=await ev(`return curSess`),txt=await ev(`return curS().text`);
  is('예배 글에 번호만 적힘 (그림이 안 들어감)',txt.includes('"k":"bg"')&&!txt.includes('data:image')&&txt.length<3000);
  is('교회 설정은 안 바뀜',await ev(`return Object.values(MEDIA).every(v=>!v)`));
  is('옛 화면이 읽어도 이상한 글이 안 생김',await ev(`const sp=splitCombined(curS().text);return !JSON.stringify(sp).includes('"bg"')&&!sp.song.includes('〔')`));
  await ev(`newSessClick();$('outText').value='만복의 근원 하나님\\n온 백성 찬송 드리고 //';$('outText').dispatchEvent(new Event('input',{bubbles:true}));await W(700);saveSession()`);
  is('다른 예배는 그대로 (같은 곡인데 원래 배경)',(await ev(`return all()`))[0]===org[0]);
  await ev(`loadSession('${id1}');await W(600)`);is('돌아오면 그 배경 그대로',JSON.stringify(await ev(`return all()`))===JSON.stringify(A));
  await open();await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));window.px=(s,si)=>{const c=document.createElement('canvas');c.width=480;c.height=270;drawScreen(c,s,si||0);const x=c.getContext('2d');return[...x.getImageData(3,3,1,1).data].join()+'|'+[...x.getImageData(470,200,1,1).data].join()+'|'+[...x.getImageData(20,250,1,1).data].join()};window.items=()=>songGroups().flatMap(g=>g.items.map(s=>({s,si:g.songIdx||0})));window.all=()=>items().map(o=>px(o.s,o.si));window.gr=t=>songGroups().find(g=>g.title===t);all();await bgReady();await W(500)`);
  is('새로고침해도 그대로 (색 오차 1까지)',await (async()=>{const B=await ev(`return all()`),f=v=>v.split(/[,|]/).map(Number);return B.length===A.length&&B.every((v,i)=>f(v).every((q,k)=>Math.abs(q-f(A[i])[k])<=1));})());
  // 내려받기 · 송출이 미리보기와 같은지 (그림을 안 받아 둔 채로 바로)
  const near=`const D=async(b,s,si)=>{const m=await createImageBitmap(b),a=document.createElement('canvas'),c=document.createElement('canvas');a.width=c.width=480;a.height=c.height=270;a.getContext('2d').drawImage(m,0,0,480,270);const t=document.createElement('canvas');t.width=1920;t.height=1080;drawScreen(t,s,si);c.getContext('2d').drawImage(t,0,0,480,270);const p=a.getContext('2d').getImageData(0,0,480,270).data,q=c.getContext('2d').getImageData(0,0,480,270).data;let d=0;for(let i=0;i<p.length;i++)d+=Math.abs(p[i]-q[i]);return d/p.length};`;
  const J=await ev(`${near}for(const k in BGI)delete BGI[k];let got=null;const o=makePdf;makePdf=async j=>{got=j;return new Blob(['x'])};const s0=saveBlob;saveBlob=async()=>{};await $('dlPdf').onclick();makePdf=o;saveBlob=s0;const it=items(),r=[];for(let i=0;i<it.length;i++)r.push(await D(got[i],it[i].s,it[i].si));return r`);
  is('내려받기(PDF 그림)가 미리보기와 같음 '+J.map(v=>v.toFixed(1)),J.length>3&&J.every(v=>v<3));
  const Lv=await ev(`${near}for(const k in BGI)delete BGI[k];const b=await liveBake();const it=items(),r=[];for(let i=0;i<it.length;i++)r.push(await D(b.slides[i].full,it[i].s,it[i].si));return r`);
  is('송출 그림이 미리보기와 같음 '+Lv.map(v=>v.toFixed(1)),Lv.length>3&&Lv.every(v=>v<3));
  is('투명 그림에는 배경이 안 남음',await ev(`DM.k='png';const c=document.createElement('canvas');c.width=480;c.height=270;dmDraw(c,dmRows()[0]);return c.getContext('2d').getImageData(3,3,1,1).data[3]===0`));
  is('송출: 배경을 바꾸면 달라진 걸 앎',await ev(`const a=liveSig(),k=SBG;SBG={};const r=liveSig()!==a;SBG=k;return r`));
  // 우리 교회 사진 (팀 서버 흉내)
  await ev(`window.DB={};window.Q=[];window.libs=()=>Object.keys(DB).filter(k=>k.startsWith('media.lib'));window.libN=()=>libs().reduce((a,k)=>a+JSON.stringify(DB[k]).length,0);const E=f=>{const o={_k:null,_like:null,_in:null,select(){o.m='s';return o},upsert(r){o.m='u';o.r=r;return o},delete(){o.m='d';return o},eq(a,b){o._k=b;return o},like(a,b){o._like=b.replace('%','');return o},in(a,b){o._in=b;return o},maybeSingle(){o.one=1;return o},then(ok){let d=null;Q.push([o.m,o._k||o._like||(o.r&&o.r.key)]);if(o.m==='u'){if(window.FULL)return ok({error:{message:'교회 저장 공간이 다 찼어요.'}});DB[o.r.key]=o.r.value}else if(o.m==='d')delete DB[o._k];else if(o.one)d=DB[o._k]!==undefined?{value:DB[o._k]}:null;else d=Object.keys(DB).filter(k=>o._like?k.startsWith(o._like):o._in?o._in.includes(k):true).map(k=>({key:k,value:DB[k]}));return ok({data:d,error:null})}};return o};window.keepFrom=sb.from;sb.from=E;sb.rpc=async()=>({data:{mb_limit:50,bytes:JSON.stringify(DB).length}});me=me||{name:'시험',church:'test-church'};pushSession=()=>{};confirm=()=>true;
    window.file=()=>new Promise(r=>{const c=document.createElement('canvas');c.width=1600;c.height=900;const x=c.getContext('2d');for(let i=0;i<300;i++){x.fillStyle='hsl('+i*7+',60%,40%)';x.fillRect(Math.random()*1600,Math.random()*900,90,90)}c.toBlob(b=>r(new File([b],'우리 예배당.jpg',{type:'image/jpeg'})),'image/jpeg',.9)})`);
  await ev(`await bgOpen(gr('곧 오소서'));bgTab='우리 교회';bgList();await bgPick(await file())`);await z(300);await shot('4-up.png',S);
  is('올리기 전에 크기와 남은 용량을 보여 줌',await ev(`const t=$('bgList').querySelector('.bgup').textContent;return t.includes('남은 용량')&&/KB|MB/.test(t)&&!libs().length`));
  const u0=await ev(`return libN()`);await ev(`$('bgList').querySelector('.bgup .pri').click()`);await until(`BGC.length===1`);await z(500);
  const u1=await ev(`return libN()`);is(`올리면 교회 자료가 늘어남 (${Math.round((u1-u0)/1024)}KB)`,u1-u0>20000&&await ev(`return libs().length===2`));
  const cid=await ev(`return BGC[0].id`);now=await ev(`await bgLoad('${cid}');bgSel='${cid}';bgScope='this';bgView();$('bgGo').click();await W(400);return all()`);is('올린 사진을 이 곡에 씀',now.some((v,i)=>v!==A[i])&&await ev(`return SBG['g:곧 오소서'].b==='${cid}'`));
  is('다시 열 때 큰 사진은 안 받음',await ev(`Q.length=0;await bootTeam();await bgOpen(gr('곧 오소서'));await W(300);return !Q.some(q=>q[0]==='s'&&String(q[1]).startsWith('media.lib.'))`));
  await ev(`bgTab='우리 교회';bgList()`);await z(300);await shot('5-mine.png',S);
  await ev(`await bgDel(BGC[0]);await W(400)`);is('지우면 자료가 줄고 원래 배경으로',await ev(`return libN()`)===u0&&await ev(`const i=items().findIndex(o=>o.s.songKey==='곧 오소서');const k=SBG;const a=all()[i];SBG={};const b=all()[i];SBG=k;return a===b`));
  await ev(`window.FULL=1;bgTab='우리 교회';bgList();await bgPick(await file());$('bgList').querySelector('.bgup .pri').click();await W(600)`);is('서버가 용량을 막으면 안 올라가고 알려 줌',await ev(`return !libs().length&&$('toast').textContent.includes('저장 공간')`));
  await ev(`sb.rpc=async()=>({data:{mb_limit:1,bytes:1048000}});bgList();await bgPick(await file())`);is('모자라면 올리기 전에 알려 줌',await ev(`return $('toast').textContent.includes('모자라요')`));
  is('기본 배경은 교회 자료가 안 늘어남',await ev(`window.FULL=0;$('bgDlg').close();Q.length=0;await bgOpen(gr('곧 오소서'));bgSel='lent-5';bgScope='all';bgView();$('bgGo').click();await W(500);return !Q.some(q=>q[0]==='u'&&String(q[1]).startsWith('media'))&&!libs().length`));
  is('원래 배경으로',await ev(`await bgOpen(gr('곧 오소서'));bgScope='all';bgView();$('bgOff').click();await W(400);return !Object.keys(SBG).length&&!curS().text.includes('"k":"bg"')`)&&(await ev(`return all()`))[0]===org[0]);
  is('이상한 저장 글이 와도 안 깨짐',await ev(`return Object.keys(textBg('〔순서〕 {"k":"bg","v":{"song":{"b":"../../x"},"g:a":{"b":"advent-5","d":999},"z":1}}')).join()==='g:a'&&Object.keys(textBg('〔순서〕 {"k":"bg","v":null}')).length===0`));
  await ev(`document.documentElement.dataset.theme='light';await bgOpen(gr('곧 오소서'));bgTab='절기';bgList()`);await z(900);await shot('6-light.png',S);
  // 움직이는 색 (2026-12-02): 조합 고르기 · 한 색씩 · 빠르기 · 미리보기에서 흐름 · 저장/다시 읽기
  is('움직이는 색 탭: 조합 8개 · 고르면 색 3개·빠르기 칸',await ev(`await bgOpen(gr('곧 오소서'));await W(300);bgTab='움직이는 색';bgList();const t=[...$('bgList').querySelectorAll('[data-b^="m:"]')];t[1].click();await W(200);const ok=t.length===8&&!$('bgMot').hidden&&$('bgMotC').querySelectorAll('input[type=color]').length===3&&$('bgSpdT').textContent==='보통'&&bgSel===t[1].dataset.b;return ok`));
  await shot('8-motion.png',S);
  is('미리보기에서 색이 흐름 (0.5초 사이 그림이 바뀜)',await ev(`const g=()=>[...$('bgPv').getContext('2d').getImageData(0,0,960,540).data.filter((v,i)=>i%4000===0)].join();const a=g();await W(500);return a!==g()`));
  is('빠르기를 바꾸면 이름이 바뀌고 한 색을 바꾸면 조합이 바뀜',await ev(`$('bgSpd').value=5;$('bgSpd').oninput();const i=$('bgMotC').querySelector('input');i.value='#123456';i.oninput();await W(100);return $('bgSpdT').textContent==='아주 빠르게'&&bgSpd===5&&bgSel.startsWith('m:123456-')`));
  is('적용하면 이 예배에 색·빠르기 저장 · 다시 읽어도 그대로',await ev(`bgScope='song';$('bgGo').click();await W(400);const e=SBG.song,back=textBg(curS().text).song;return e.b.startsWith('m:123456-')&&e.s===5&&back&&back.b===e.b&&back.s===5`));
  is('미리보기·내려받기엔 멈춘 장면이 그려짐 (첫 장면과 같은 색)',await ev(`const c=document.createElement('canvas');c.width=640;c.height=360;drawScreen(c,gr('곧 오소서').items[0],0);const a=c.getContext('2d').getImageData(3,3,1,1).data,s=BGI[SBG.song.b].img.getContext('2d').getImageData(3,3,1,1).data;return [0,1,2].every(i=>Math.abs(a[i]-s[i])<4)`));
  is('이상한 움직이는 색 값은 버리고 빠르기는 1~5로',await ev(`const r=textBg('〔순서〕 {"k":"bg","v":{"song":{"b":"m:12345-abcdef-abcdef"},"word":{"b":"m:111111-222222-333333","s":99},"info":{"b":"m:111111-222222-333333","s":"x"}}}');return !r.song&&r.word.s===5&&r.info.s===3`));
  await ev(`bgScope='song';await bgOpen(gr('곧 오소서'));bgScope='song';$('bgOff').click();await W(300);return 1`);
  await ev(`await bgOpen(gr('곧 오소서'));await W(300);bgTab='움직이는 색';bgList();$('bgList').querySelector('[data-b^="m:"]').click();await W(200);return 1`); // 폰 폭 검사를 움직이는 색 칸이 열린 창으로
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true},S);await z(500);await shot('7-phone.png',S);{const m=await ev(`const r=$('bgDlg').getBoundingClientRect(),x=$('bgX').getBoundingClientRect(),vw=visualViewport.width;return {open:$('bgDlg').open&&!$('bgMot').hidden,vw,iw:innerWidth,sw:document.documentElement.scrollWidth,l:r.left,r:r.right,x:x.right,wide:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>vw+1&&getComputedStyle(e).position!=='fixed').slice(0,5).map(e=>e.tagName+'#'+e.id+'.'+e.className+':'+Math.round(e.getBoundingClientRect().right))}`);
   // 폰 화면(390) 기준으로 재요. innerWidth는 페이지가 넓어지면 같이 커져서 못 잡아요 (2026-12-02 × 단추가 화면 밖)
   is('휴대폰 폭에서 창이 안 넘침 (움직이는 색 칸 포함)',m.open&&m.iw===390&&m.sw<=390&&m.l>=0&&m.r<=390&&m.x<=390,JSON.stringify(m));}
   // 아래 띠가 미리보기 아래 줄(확대)·오른쪽 꾸밈 칸 끝을 가리지 않게 (2026-12-02)
   await ev(`$('bgDlg').close();return 1`);
   {const bad=[];for(const w of [1440,1280,1000]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:800,deviceScaleFactor:1,mobile:false},S);await z(400);
     const r=await ev(`const tb=$('noticeBar');$('nbT').textContent='시험 공지';$('nbB').textContent=' · 아래 띠 자리 보기';tb.hidden=false;await new Promise(r=>setTimeout(r,200));const t=tb.getBoundingClientRect(),hit=(a,b)=>a.left<b.right&&b.left<a.right;
       const st=$('pvStatus').getBoundingClientRect(),pb=document.querySelector('#v-home .pbar');pb.scrollTop=1e6;await new Promise(r=>setTimeout(r,80));const last=[...pb.querySelectorAll('button,input,select,label')].filter(e=>e.getBoundingClientRect().height>0).pop()?.getBoundingClientRect();pb.scrollTop=0;
       return {st:!(st.height&&hit(st,t))||st.bottom<=t.top+1,pb:!last||!hit(last,t)||last.bottom<=t.top+1}`);
     if(!r.st||!r.pb)bad.push(w+':'+JSON.stringify(r));}
    await send('Emulation.clearDeviceMetricsOverride',{},S);
    await ev(`$('noticeBar').hidden=true;return 1`);
    is('아래 띠가 미리보기 아래 줄·오른쪽 칸 끝을 안 가림 (폭 3가지)',!bad.length,bad.join(' '));}
  is('보관함 탭이 추천·모두로 시작하고 모두에는 사진이 다 나옴',await ev(`await bgOpen(null,'song');await new Promise(r=>setTimeout(r,800));const tabs=[...$('bgTabs').children].map(b=>b.textContent);bgTab='모두';bgList();const n=$('bgList').querySelectorAll('[data-b]:not([data-b^="k:"]):not([data-b^="m:"])').length;$('bgDlg').close();bgTab='추천';return tabs[0]==='추천'&&tabs[1]==='모두'&&n===BGL.length+BGC.length`));
  // 2026-12-01: 단추 이름 · 단색(초록 화면·배경 없음·색 고르기) · 사진 칸을 숨긴 찬양 제목 카드에도 배경
  is("단추 이름 '배경 적용'",await ev(`return $('bgGo').textContent.trim()==='배경 적용'`));
  is('추천·모두 탭 맨 앞에 단색 묶음(초록 화면·배경 없음·색 고르기)',await ev(`await bgOpen(gr('곧 오소서'));await W(300);const r=[];for(const t of ['추천','모두']){bgTab=t;bgList();const h=$('bgList').querySelector('h3'),bs=[...$('bgList').querySelectorAll('.bggrid')[0].querySelectorAll('[data-b]')].map(b=>b.textContent.trim());r.push(h.textContent==='단색'&&bs.join()==='초록 화면,배경 없음,색 고르기');}bgTab='절기';bgList();r.push($('bgList').querySelector('h3')?.textContent!=='단색');return r.every(Boolean)`));
  const solid=(id,c)=>ev(`await bgOpen(gr('곧 오소서'));bgTab='추천';bgList();${c?`const i=$('bgList').querySelector('.bgcol');i.value='${c}';i.dispatchEvent(new Event('input'));`:`$('bgList').querySelector('[data-b="${id}"]').click();`}bgScope='all';bgView();$('bgGo').click();await W(400);const it=items().find(o=>!o.s.blank&&o.k!=='info');return [px(it.s,it.si),bgSel,JSON.stringify(SBG)]`);
  is('단색을 누르면 미리보기가 바로 그 색',await ev(`await bgOpen(gr('곧 오소서'));bgTab='추천';bgList();$('bgList').querySelector('[data-b="k:#000000"]').click();const d=$('bgPv').getContext('2d').getImageData(4,4,1,1).data;$('bgDlg').close();return d[0]+d[1]+d[2]===0`));
  let sg=await solid('k:#00b140');is('초록 화면: 화면이 초록 그대로(어둡게 0) '+sg[0].slice(0,11),sg[0].startsWith('0,177,64'));
  sg=await solid('k:#000000');is('배경 없음: 검정 '+sg[0].slice(0,9),sg[0].startsWith('0,0,0'));
  sg=await solid(null,'#3366cc');is('색 고르기로 고른 색 '+sg[0].slice(0,12),sg[0].startsWith('51,102,204')&&sg[1]==='k:#3366cc');
  is('단색 배경이 저장 글에도 들어감',await ev(`saveSession();return curS().text.includes('k:#3366cc')`));
  is('저장 글에서 다시 읽어도 단색 그대로',await ev(`return JSON.stringify(textBg(curS().text)).includes('k:#3366cc')`));
  is('찬양 제목 카드의 사진 칸을 숨기면 고른 배경이 화면 전체에',await ev(`SBG={};addInfo('stitle');Object.assign(INFO[INFO.length-1],{title:'주의 빛 안에',band:'IN YOUR LIGHT'});renderShots();await W(600);LOOK.info.hide_stph=true;const it=items().find(o=>o.s.item?.k==='stitle');const a=px(it.s,it.si);SBG={[bgKeyOf(it.s)]:{b:'k:#00b140',d:0}};const b=px(it.s,it.si);delete LOOK.info.hide_stph;SBG={};return a!==b&&b.startsWith('0,177,64')`));
  is('광고 글+사진 모양에서 사진 칸을 숨겨도 배경이 화면 전체에',await ev(`addInfo('ad');Object.assign(INFO[INFO.length-1],{title:'광고',body:'본문'});LOOK.info.k_ad_lay='photo';LOOK.info.k_ad_hide_adph=true;LOOK.info.hide_adph=true;renderShots();await W(600);const it=items().find(o=>o.s.item?.k==='ad');SBG={[bgKeyOf(it.s)]:{b:'k:#00b140',d:0}};const b=px(it.s,it.si);delete LOOK.info.hide_adph;delete LOOK.info.k_ad_hide_adph;SBG={};return b.startsWith('0,177,64')`));
  // 2026-12-01 오순절 예배: '이 묶음만 색'(off)이 다시 열 때 빠져 {d:0}만 남았고, 그 칸에서 그리기가 멈춰 예배가 안 열렸어요
  is('사진 번호 없는 곡 칸 {d:0}은 색으로 읽음 · 전체 배경 칸은 버림',await ev(`const o=textBg('〔순서〕 {"k":"bg","v":{"song":{"d":0},"word":{"b":"advent-5","d":30},"g:가":{"d":0},"g:나":{"off":1,"was":{"b":"advent-5","d":20}}}}');return JSON.stringify(o)===JSON.stringify({word:{b:'advent-5',d:30},'g:가':{off:1},'g:나':{off:1,was:{b:'advent-5',d:20}}})`));
  is('사진 대신 색이 저장했다 다시 열어도 그대로',await ev(`const it=items()[0];SBG={[bgKeyOf(it.s)]:{off:1}};saveSession();const r=textBg(curS().text)[bgKeyOf(it.s)];SBG={};return !!r&&r.off===1&&!('b' in r)`));
  is('예전 {d:0} 칸이 있는 예배도 그려짐',await ev(`const it=items()[0];SBG=textBg('〔순서〕 '+JSON.stringify({k:'bg',v:{song:{b:'advent-5',d:56},word:{b:'advent-5',d:56},info:{b:'advent-5',d:56},[bgKeyOf(it.s)]:{d:0}}}));let ok=true;try{px(it.s,it.si);}catch(e){ok=false;}const c=colorOnly(it.s);SBG={};return ok&&c`));
  is('색으로 바꾼 칸이 있어도 송출·내려받기 준비(배경 받기)가 멈추지 않음',await ev(`const it=items()[0];SBG={song:{b:'k:#112233',d:0},[bgKeyOf(it.s)]:{off:1,was:{b:'advent-5',d:20}}};let ok=true;try{await bgReady();ok=bgUsed().every(b=>typeof b==='string');}catch(e){ok=false;}SBG={};return ok`));
  is('꾸민 글자 조각의 이름(k)이 비면 버림',await ev(`return runClean({t:'가',s:{weight:700}})===null&&!!runClean({t:'가',k:'ibody',s:{weight:700}})`));
  // 무료 사진 찾기 (12-05): 서버 흉내 · 찾기 · 더 보기 · 고르면 올리기 길로 · 사진 제공 표시 · 교회 알림
  await ev(`window.PXC=[];window.PXT=document.createElement('canvas');PXT.width=1920;PXT.height=1080;{const x=PXT.getContext('2d');x.fillStyle='#4a7';x.fillRect(0,0,1920,1080);}
    window.PXJ=await new Promise(r=>PXT.toBlob(b=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(',')[1]);f.readAsDataURL(b);},'image/jpeg',.8));
    Object.defineProperty(sb,'functions',{configurable:true,value:{invoke:async(name,{body})=>{PXC.push([name,body]);if(name!=='photos')return{data:null,error:{message:'x'}};
      if(body.get)return{data:{mime:'image/jpeg',data:PXJ,by:'Kim'},error:null};
      if(body.q==='없음')return{data:{photos:[],more:false},error:null};
      if(body.q==='고장')return{data:{error:'사진 검색이 잠시 붐벼요. 조금 뒤에 다시 해 주세요'},error:null};
      const n=(body.page-1)*24;return{data:{photos:Array.from({length:24},(_,i)=>({id:n+i+1,by:'작가'+(n+i+1),alt:'하늘',t:'https://pixabay.com/get/g'+(n+i+1)+'_340.jpg',p:'https://cdn.pixabay.com/photo/'+(n+i+1)+'_150.jpg'})).concat([{id:'1;x',t:'https://evil.example/x.jpg'},{id:999,t:'javascript:1'}]),more:body.page<2},error:null};}}});
    $('bgDlg').close();DB={};BGC=[];window.FULL=0;sb.rpc=async()=>({data:{mb_limit:50,bytes:JSON.stringify(DB).length}});await bgOpen(gr('곧 오소서'));await W(200);[...$('bgTabs').children].find(b=>b.textContent==='무료 사진').click();await W(100);return 1`);
  is('배경 보관함에 "무료 사진" 탭 · 찾기 칸 · 추천 낱말 · 사진 제공 Pixabay',await ev(`const L=$('bgList');return !!L.querySelector('.pxf input[type=search]')&&L.querySelectorAll('.pxtry .chip2').length===8&&/사진 제공 Pixabay/.test(L.querySelector('.pxby').textContent)&&L.querySelector('.pxby a').href==='https://pixabay.com/'`));
  await ev(`$('bgList').querySelector('.pxtry .chip2').click();await W(400);return 1`);
  is('추천 낱말을 누르면 찾아서 24장 · 이상한 주소는 버림',await ev(`const b=[...$('bgList').querySelectorAll('[data-px]')];return PXC.at(-1)[1].q==='하늘'&&b.length===24&&b.every(x=>['https://pixabay.com/','https://cdn.pixabay.com/'].some(h=>x.querySelector('img').src.startsWith(h)))`));
  is('작은 그림이 만료되면 미리보기 그림으로 바꿔 보여 줌',await ev(`const im=$('bgList').querySelector('[data-px="2"] img');im.dispatchEvent(new Event('error'));return im.src==='https://cdn.pixabay.com/photo/2_150.jpg'`));
  is('사진마다 작가 이름',await ev(`return $('bgList').querySelector('[data-px="1"]').textContent.includes('작가1')`));
  await ev(`$('bgList').querySelector('.pxmore').click();await W(400);return 1`);
  is('더 보기 → 48장 · 끝이면 더 보기 없음',await ev(`return $('bgList').querySelectorAll('[data-px]').length===48&&PXC.at(-1)[1].page===2&&!$('bgList').querySelector('.pxmore')`));
  await ev(`const f=$('bgList').querySelector('.pxf');f.querySelector('input').value='없음';f.requestSubmit();await W(400);return 1`);
  is('없으면 "찾은 사진이 없어요"',await ev(`return $('bgList').querySelector('.pxmsg').textContent.includes('찾은 사진이 없어요')&&!$('bgList').querySelector('[data-px]')`));
  await ev(`const f=$('bgList').querySelector('.pxf');f.querySelector('input').value='고장';f.requestSubmit();await W(400);return 1`);
  is('서버가 못 하면 그 말을 그대로',await ev(`return $('bgList').querySelector('.pxmsg').textContent.includes('붐벼요')`));
  if(SHOT){await ev(`const f=$('bgList').querySelector('.pxf');f.querySelector('input').value='하늘';f.requestSubmit();await W(600);return 1`);await shot('9-pixabay.png',S);}
  await ev(`const f=$('bgList').querySelector('.pxf');f.querySelector('input').value='하늘';f.requestSubmit();await W(400);$('bgList').querySelector('[data-px="3"]').click();await W(900);return 1`);
  is('고르면 서버에 그 사진 번호만 보냄',await ev(`return JSON.stringify(PXC.at(-1)[1])==='{"get":"3"}'`));
  is('올리기 전 확인(크기·남은 용량)이 나옴 · 이름에 작가와 Pixabay',await ev(`const t=$('bgList').querySelector('.bgup').textContent;return t.includes('남은 용량')&&t.includes('Kim · Pixabay')&&!libs().length`));
  await ev(`$('bgList').querySelector('.bgup .pri').click();return 1`);await until(`BGC.length===1`);await z(400);
  is('올리면 우리 교회 사진으로 담기고 바로 골라짐',await ev(`return libs().length===2&&BGC[0].name==='Kim · Pixabay'&&bgSel===BGC[0].id&&!$('bgGo').disabled`));
  is('사진 찾기에도 지금 교회를 알림(x-church) · 읽기 전용이면 막음',await ev(`const f0=window.fetch;let h=null;window.fetch=async(u,o)=>{h=new Headers(o.headers).get('x-church');return new Response('{}')};const c0=CH;CH='11111111-2222-3333-4444-555555555555';await churchFetch('https://x/functions/v1/photos',{method:'POST'});const a=h===CH;VIEW={id:'v'};const r=await churchFetch('https://x/functions/v1/photos',{method:'POST'});const j=await r.json();VIEW=null;CH=c0;window.fetch=f0;return a&&r.status===403&&j.error.includes('사진')`));
  is('읽기 전용이면 찾기를 안 부름',await ev(`const n=PXC.length;VIEW={id:'v'};await pxFind('바다');VIEW=null;return PXC.length===n`));
  is('코드 오류 없음',!errs.filter(e=>!/fetch|network|invalid|Failed/i.test(e)).length);if(errs.length)console.log(errs.slice(0,3).map(e=>e.slice(0,200)));
}catch(e){bad++;console.log('멈춤',e.message);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
