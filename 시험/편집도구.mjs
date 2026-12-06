// 편집 도구 시험: node 시험/편집도구.mjs  (30초 안팎)
// 다른 장에 붙이면 같은 자리·크기 · 고른 것 없어도 ⌘A로 그 장 전부 · ⌘S 저장 알림 · 편집 칸 좁혀도 넣기 줄만 옆으로 · 슬라이드에서 고친 머리표·아래 문구가 따로 바꾼 장에도 퍼짐 · 아래 문구 한 벌(모양·자리·높이) · 모든/이 슬라이드 넣고 빼기 · 첫 화면 이전 예배 복제(복사본·바로 이름 고치기)·삭제 (2026-12-01 호감)
// 느린 시험(10분쯤, 항목 146개를 하나씩 눌러 봐요): 슬라이드 편집(미리보기·바로 편집)을 고쳤을 때만 돌려요. 평소에는 다른 빠른 시험들로 충분해요 (2026-11-28 호감 결정)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-direct-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
const cap=async(f,c)=>{if(!SHOT)return;const r=await ev(`const b=${c}.getBoundingClientRect();return [b.left,b.top,b.width,b.height]`);fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png',clip:{x:r[0],y:r[1],width:r[2],height:r[3],scale:1.5}},S)).result.data,'base64'));};
try{
  await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:860,deviceScaleFactor:1,mobile:false},S);
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));closeConti&&closeConti();const e=$('outText');e.value='만복의 근원 하나님\\n온 백성 찬송 드리고\\n저 천사여 찬송하세\\n찬송 성부 성자 성령\\n\\n아멘 아멘 아멘\\n할렐루야 아멘\\n주님을 찬양해\\n영원히 찬양해\\n\\n셋째 장 첫 줄\\n셋째 장 둘째 줄';shotSel='all';e.dispatchEvent(new Event('input',{bubbles:true}));const w=$('wordText');w.value='요한복음 3:16\\n하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니\\n\\n이는 저를 믿는 자마다\\n멸망치 않고 영생을 얻게';w.dispatchEvent(new Event('input',{bubbles:true}));setPage('slides');await W(1500);
    window.CVS=()=>[...document.querySelectorAll('.shotw canvas')].filter(c=>c.offsetParent&&c._sc);return CVS().length`);
  const cmd=async(k,mod=4)=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:'Key'+k.toUpperCase(),windowsVirtualKeyCode:k.toUpperCase().charCodeAt(0),modifiers:mod},S);await z(400);};
  await ev(`setPage('slides');return 1`);await until(`allShots().filter(s=>1).length>=2`,8000);await ev(`renderShots();return 1`);await z(800);
  is('슬라이드가 두 장 이상',await ev(`return CVS().length>=2`));
  // 4. 한 장에서 복사 → 다른 장에 붙이면 같은 자리·크기
  await ev(`const[a]=CVS(),c=edOf(a),k=c.lay.regions.find(r=>!isShape(r.k)&&c.lay.texts.some(t=>(t.el||t.kind)===r.k)).k;edSel(a,[k]);window.SRCK=k;return 1`);
  await cmd('c');
  is('복사됨',await ev(`return !!(edClip&&edClip.length)`));
  await ev(`const b=CVS()[1];edClear();lookSlideKey=b._sc.ovKey;window.BK=b._sc.ovKey;window.N0=objParse((SLIDE_OV[BK]||{}).objs).length;return 1`);
  await cmd('v');
  const p1=JSON.parse(await ev(`const l=objParse((SLIDE_OV[BK]||{}).objs),o=l[l.length-1],c=edClip[0];return JSON.stringify({n:l.length-N0,dx:o.x-c.x,dy:o.y-c.y,ds:(o.s||0)-(c.s||0)})`));
  is('다른 장에 붙이면 같은 자리·같은 크기 '+JSON.stringify(p1),p1.n===1&&Math.abs(p1.dx)<.01&&Math.abs(p1.dy)<.01&&Math.abs(p1.ds)<.001);
  await ev(`edClear();lookSlideKey=BK;return 1`);await cmd('v');
  const p2=JSON.parse(await ev(`const l=objParse((SLIDE_OV[BK]||{}).objs),o=l[l.length-1],c=edClip[0];return JSON.stringify({n:l.length-N0,dx:o.x-c.x,dy:o.y-c.y})`));
  is('같은 장에 또 붙이면 겹치지 않게 살짝 밀림 '+JSON.stringify(p2),p2.n===2&&p2.dx>0&&p2.dy>0);
  // 원래 장에서 ⌘D(복제)는 예전처럼 살짝 밀림
  await ev(`const[a]=CVS();edSel(a,[SRCK]);window.A0=objParse((SLIDE_OV[a._sc.ovKey]||{}).objs).length;return 1`);await cmd('d');
  is('⌘D 복제는 살짝 밀린 자리',await ev(`const[a]=CVS(),l=objParse((SLIDE_OV[a._sc.ovKey]||{}).objs),o=l[l.length-1];return l.length===A0+1&&o.x>edClip[0].x`));
  // 5. 고른 것이 없어도 ⌘A로 그 장 전부
  await ev(`edClear();lookSlideKey=BK;return 1`);await cmd('a');
  is('고른 것 없어도 ⌘A로 그 장 전부 선택',await ev(`const b=CVS()[1],all=edOf(b).lay.regions.map(r=>r.k);return edOn()&&ED.keys.length===all.length&&all.every(k=>ED.keys.includes(k))`));
  await ev(`edClear();const i=[...document.querySelectorAll('#lookBox input[type=text]')].find(x=>x.offsetParent);window.TI=i;i.focus();window.PV=null;addEventListener('keydown',e=>{if(e.code==='KeyA')PV=e.defaultPrevented;},{once:true});return !!i`);await cmd('a');
  is('글 칸에서 ⌘A는 슬라이드를 고르지 않고 글자 선택 그대로',await ev(`return !edOn()&&document.activeElement===TI&&PV===false`));
  // 9. ⌘S
  await ev(`$('outText').blur();$('toast').textContent='';return 1`);await cmd('s');
  is('⌘S 누르면 저장했어요 알림',await until(`/저장했어요/.test($('toast').textContent)`,3000));
  is('⌘S 뒤 저장됨 표시',await ev(`return /저장됨/.test($('savedAt').textContent)`));
  // 2. 편집 칸을 좁혀도 칸 전체는 옆으로 안 밀리고, 아래 넣기 줄만 혼자 밀림 · 기본 폭에서는 다 보임
  const nar=JSON.parse(await ev(`const r={};for(const w of [292,260]){lkwSet(w);dispatchEvent(new Event('resize'));await W(400);const p=$('lookBox').closest('.pbar'),t=p.querySelector('.tp-add');r[w]={p:p.scrollWidth-p.clientWidth,t:t.scrollWidth-t.clientWidth,ox:getComputedStyle(t).overflowX};}lkwSet(null);return JSON.stringify(r)`));
  is('편집 칸 좁혀도 칸 전체는 안 밀림 '+JSON.stringify(nar),nar[292].p<=0&&nar[260].p<=0);
  is('기본 폭에선 넣기 줄이 다 보이고, 좁히면 그 줄만 옆으로',nar[292].t<=0&&nar[260].t>0&&nar[260].ox==='auto');
  // 8. 슬라이드 위에서 머리표 글을 고치면 '이 슬라이드만'으로 따로 바꿔 둔 장에도 퍼짐
  const hf=JSON.parse(await ev(`INFO=[{id:'ad1',k:'ad',title:'광고 하나',body:'내용'},{id:'ad2',k:'ad',title:'광고 둘',body:'내용'}];saveInfo();setPage('slides');await W(800);
    const sh=allShots().filter(s=>s.type==='info');const[a,b]=sh;SLIDE_OV[b.ovKey]={...(SLIDE_OV[b.ovKey]||{}),tag1:'옛 머리표',footer:'옛 문구'};saveLook();
    inC={sc:a};saveTextEdit('itag','새 머리표');inC={sc:a};saveTextEdit('footer','새 문구');inC=null;await W(300);
    const o=SLIDE_OV[b.ovKey]||{};return JSON.stringify({n:sh.length,tag:LOOK.info.tag1,ft:LOOK.info.footer,ovTag:o.tag1,ovFt:o.footer})`));
  is('슬라이드에서 고친 머리표·아래 문구가 따로 바꾼 장에도 '+JSON.stringify(hf),hf.n>=2&&hf.tag==='새 머리표'&&hf.ft==='새 문구'&&hf.ovTag===undefined&&hf.ovFt===undefined);
  // 6·7. 아래 문구는 모든 슬라이드가 한 벌
  is('예전에 화면마다 다르던 아래 문구는 찬양 것으로 한 벌',await ev(`const o=mkLook({song:{footer:'호감교회',fSize:1.5,fFont:'Gowun Batang'},word:{footer:'다른 글',fSize:3},info:{footer:'또 다른',fSize:2.2,k_ad_ox_footer:4}});return ['word','quote','info'].every(g=>o[g].footer==='호감교회'&&o[g].fSize===1.5&&o[g].fFont==='Gowun Batang')&&o.info.k_ad_ox_footer===undefined`));
  is('한 화면에서 글꼴·크기를 바꾸면 모든 화면에',await ev(`LOOK.info.footer='호감교회 HOGAM';LOOK.info.footerOn=true;lookTab='info';saveLook();LOOK.word.fSize=2.4;LOOK.word.fFont='Gowun Batang';lookTab='word';saveLook();return ['song','word','quote','info'].every(g=>LOOK[g].fSize===2.4&&LOOK[g].fFont==='Gowun Batang'&&LOOK[g].footer==='호감교회 HOGAM')`));
  await ev(`setPage('slides');await W(800);return 1`);
  const FY=`(sc=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const l=drawScreen(cv,sc,0,{});return l&&l.footer?Math.round(l.footer.y)+':'+Math.round(l.footer.dx||0):null;})`;
  const hs=JSON.parse(await ev(`const r={};for(const sc of allShots())r[sc.ovKey]=${FY}(sc);return JSON.stringify(r)`));
  const ys=Object.values(hs);
  is('찬양·말씀·광고 모두 같은 높이·자리 '+JSON.stringify(hs),ys.length>=3&&ys.every(v=>v&&v===ys[0]));
  is('이 슬라이드만으로 옮겨도 아래 문구 자리는 모든 슬라이드에',await ev(`const sc=allShots().find(s=>s.type==='info');lookSlideKey=sc.ovKey;lookScope='slide';edPut(sc,'ox_footer',3);saveLook();const r=LOOK.info.ox_footer===3&&LOOK.song.ox_footer===3&&!(SLIDE_OV[sc.ovKey]||{}).ox_footer&&!Object.keys(LOOK.info).some(k=>/^k_.*footer/.test(k));LOOK.info.ox_footer=0;saveLook();return r`));
  // 이 슬라이드 넣고 빼기 스위치
  const sw=async()=>ev(`const i=document.querySelector('#lookBox .lkfoot1 input');if(!i)return 'no';i.click();await W(300);return 1`);
  const has=()=>ev(`const r={};for(const sc of allShots())r[sc.ovKey]=!!${FY}(sc);return JSON.stringify(r)`).then(JSON.parse);
  const FK1=await ev(`const sc=allShots().find(s=>s.type==='info');lookSlideKey=window.FK1=sc.ovKey;lookTab='info';lookScope='slide';selKeys.clear?.();buildLookUI();await W(200);return FK1`);
  await cap('foot.png',`document.querySelector('#lookBox .rg[data-k=foot]')`);
  is('이 슬라이드 스위치가 보임',await ev(`return !!document.querySelector('#lookBox .lkfoot1 input')&&document.querySelector('#lookBox .lkfoot1 input').checked`));
  await sw();let h=await has();
  is('이 슬라이드에서 빼기 → 그 장만 빠짐 '+JSON.stringify(h),Object.entries(h).every(([k,v])=>k===FK1?!v:v));
  await sw();h=await has();
  is('다시 넣기 → 모든 장에 같은 자리',Object.values(h).every(Boolean)&&JSON.stringify(Object.values(JSON.parse(await ev(`const r={};for(const sc of allShots())r[sc.ovKey]=${FY}(sc);return JSON.stringify(r)`))).filter((v,i,a)=>a.indexOf(v)===i).length===1));
  await ev(`LOOK.info.footerOn=false;saveLook();buildLookUI();await W(200);return 1`);
  await sw();h=await has();
  is('모두 꺼진 상태에서 이 슬라이드 켜기 → 이 장에만 '+JSON.stringify(h),Object.entries(h).every(([k,v])=>k===FK1?v:!v));
  await ev(`const i=[...document.querySelectorAll('#lookBox .rg[data-k=foot] .lksw input')].find(x=>!x.closest('.lkfoot1'));window.GC=i.checked;i.click();await W(300);return 1`);h=await has();
  is('이 장에만 넣은 상태면 모든 슬라이드 스위치는 꺼져 보임',await ev(`return GC===false`));
  is('모든 슬라이드에 보이기 → 다시 모든 장에',Object.values(h).every(Boolean));
  // 첫 화면 '이전 예배': 마우스 올리면 복제·삭제
  await ev(`saveSession();const now=Date.now();SESS.push({id:'old1',name:'11월 23일 주일예배',created:now-9e8,updated:now-9e8,text:'만복의 근원 하나님\\n온 백성 찬송 드리고',results:[{title:'만복의 근원'}],verseIn:'요 3:16',bTitle:'',dirty:false});store.set('sessions',SESS);openStart();await W(500);return 1`);
  const li=`[...document.querySelectorAll('#contiHistList li')].find(l=>l.textContent.includes('11월 23일 주일예배')&&!l.textContent.includes('복사본'))`;
  is('처음엔 복제·삭제 단추가 안 보임',await ev(`const l=${li};return !!l&&getComputedStyle(l.querySelector('.hacts')).opacity==='0'`));
  await ev(`const l=${li};window.H0=[l.getBoundingClientRect().height,l.querySelector('b').getBoundingClientRect().width,l.querySelector('small').getBoundingClientRect().height];return 1`);
  const r=await ev(`const b=${li}.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]`);
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:r[0],y:r[1]},S);await z(400);
  await cap('hover.png',`$('contiHist')`);
  is('복제·삭제 아이콘이 단추 한가운데, 두 단추 크기 같음',await ev(`const bs=[...${li}.querySelectorAll('.hacts .ib')];return bs.length===2&&bs.every(b=>{const r=b.getBoundingClientRect(),i=b.querySelector('i').getBoundingClientRect();return r.width===28&&r.height===28&&Math.abs((r.left+r.width/2)-(i.left+i.width/2))<1.5&&Math.abs((r.top+r.height/2)-(i.top+i.height/2))<1.5})`));
  is('올려도 줄 높이·제목 폭 그대로 (아이콘이 글 위에 뜸) · 날짜 줄은 한 줄',await ev(`const l=${li},h=[l.getBoundingClientRect().height,l.querySelector('b').getBoundingClientRect().width];return h[0]===H0[0]&&h[1]===H0[1]&&H0[2]<20`));
  is('마우스를 올리면 복제·삭제 단추',await ev(`const a=${li}.querySelector('.hacts');return getComputedStyle(a).opacity==='1'&&!!a.querySelector('[data-dup]')&&!!a.querySelector('[data-del]')`));
  await ev(`${li}.querySelector('[data-dup]').click();await W(400);return 1`);
  await cap('dup.png',`$('contiHist')`);
  is('복제 → 맨 위에 "(복사본)", 이름 칸이 바로 열림',await ev(`const f=document.querySelector('#contiHistList li'),i=f.querySelector('input.hren');return !!i&&i.value==='11월 23일 주일예배 (복사본)'&&document.activeElement===i`));
  is('복사본에 찬양·말씀이 그대로',await ev(`const n=SESS.find(x=>x.name==='11월 23일 주일예배 (복사본)'),o=SESS.find(x=>x.id==='old1');return !!n&&n.id!=='old1'&&n.text===o.text&&n.verseIn===o.verseIn&&n.results.length===1&&n.results!==o.results`));
  await ev(`const i=document.querySelector('#contiHistList input.hren');i.value='12월 7일 주일예배';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await W(300);return 1`);
  is('이름 고치고 Enter → 그 이름으로 저장, 원본은 그대로',await ev(`return SESS.some(x=>x.name==='12월 7일 주일예배')&&SESS.find(x=>x.id==='old1').name==='11월 23일 주일예배'&&!document.querySelector('#contiHistList input.hren')&&$('contiHistList').textContent.includes('12월 7일 주일예배')`));
  await ev(`${li}.querySelector('[data-dup]').click();await W(300);const i=document.querySelector('#contiHistList input.hren');i.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await W(300);return 1`);
  is('Esc면 "(복사본)" 이름 그대로',await ev(`return SESS.some(x=>x.name==='11월 23일 주일예배 (복사본)')&&$('contibox').classList.contains('on')`));
  await ev(`${li}.querySelector('[data-del]').click();await W(400);return 1`);
  is('삭제 → 목록에서 빠지고 되돌리기 알림',await ev(`return !SESS.some(x=>x.id==='old1')&&!${li}&&/휴지통/.test($('toast').textContent)`));
  is('이전 예배 목록에 "팀원" 글자 없음 (만든 사람 이름만)',await ev(`const now=Date.now();SESS.push({id:'tm1',name:'팀원 표시 시험',created:now,updated:now,text:'가사',results:[],verseIn:'',bTitle:'',dirty:false,by:'김다른'});const om=me;me={...(me||{}),name:'나'};openStart();await W(300);const l=[...document.querySelectorAll('#contiHistList li')].find(x=>x.textContent.includes('팀원 표시 시험')),r=!!l&&l.textContent.includes('김다른')&&!/팀원 김다른/.test(l.textContent);me=om;SESS=SESS.filter(x=>x.id!=='tm1');closeConti();return r`));
  is('첫 화면 예배 제목 칸: 큰 글씨가 잘리지 않음 · 이름에 Name 없음 (사파리 연락처 아이콘)',await ev(`openStart();await W(300);const i=$('contiSvcTitle');i.focus();const r=i.getBoundingClientRect(),fs=parseFloat(getComputedStyle(i).fontSize);const ok=r.height>=fs*1.5&&!/name/i.test(i.id)&&!/name/i.test(i.name.replace('svc-title',''));closeConti();return ok`));
  // 2026-12-05 첫 화면 새 판: 이번 주 예배가 있으면 위에 '이어서 만들기' (시안 C) · 이전 예배에 첫 장 그림 칸
  is('이번 주 예배가 있으면 "이어서 만들기" → 그 예배가 열림',await ev(`window.PV=curSess;saveSession();const now=Date.now();SESS.push({id:'wk1',name:sundayName(),created:now,updated:now,text:'은혜 아니면\\n살아갈 수 없네',results:[{title:'은혜 아니면',sections:[{label:'1절',slides:[['은혜 아니면','살아갈 수 없네']]}]}],verseIn:'',bTitle:'',dirty:false});store.set('sessions',SESS);openStart();await W(400);const w=$('contiWk'),ok=!w.hidden&&w.textContent.includes(sundayName())&&w.textContent.includes('1곡');w.querySelector('button').click();await W(400);return ok&&curSess==='wk1'&&!$('contibox').classList.contains('on')`));
  is('이번 주 예배가 없으면 안 보임 · 순서 넣기 창에선 안 보임',await ev(`loadSession(PV);await W(200);SESS=SESS.filter(x=>x.id!=='wk1');store.set('sessions',SESS);const sn=sundayName;sundayName=()=>'이런 이름 예배 없음';openStart();await W(300);const a=$('contiWk').hidden;sundayName=sn;closeConti();openConti();await W(200);const b=$('contiWk').hidden;closeConti();return a&&b`));
  is('이전 예배마다 첫 장 그림 칸',await ev(`openStart();await W(300);const ls=[...document.querySelectorAll('#contiHistList li')].filter(l=>l.querySelector('button'));const r=ls.length>0&&ls.every(l=>l.querySelector('.hth'));closeConti();return r`));
  // 2번 뒤: 편집 칸 숫자가 % 표시·화살표에 가리지 않음 (순서 상자 '모양' 탭 그림자·둥글기, 좁은 폭·기본 폭)
  await ev(`closeConti&&closeConti();setPage('slides');addInfo('notice');addInfo('text');Object.assign(INFO[INFO.length-1],{title:'신앙고백',body:'나는 전능하신 하나님을 믿사오며'});renderShots();await W(900);return 1`);
  for(const w of [260,292]){
    await ev(`document.documentElement.style.setProperty('--lkw','${w}px');return 1`);
    const pt=await ev(`edClear();const c=[...document.querySelectorAll('.shotw canvas')].find(c=>c.offsetParent&&c._sc?.type==='info'&&edOf(c)?.lay?.regions?.some(q=>q.k==='box')),r=edOf(c).lay.regions.find(q=>q.k==='box');c.scrollIntoView({block:'center'});await W(150);const b=c.getBoundingClientRect(),sx=b.width/c.width,sy=b.height/c.height;return [b.left+(r.x+r.w/2)*sx,b.top+(r.y+r.h/2)*sy]`);
    for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:pt[0],y:pt[1],button:'left',clickCount:1},S);await z(400);
    await ev(`[...document.querySelectorAll('#lookBox button')].find(b=>b.offsetParent&&b.textContent.trim()==='모양')?.click();await W(300);return 1`);
    const r=await ev(`const is=[...document.querySelectorAll('#lookBox input[type=number]')].filter(i=>i.offsetParent),bad=[];for(const i of is){const o=i.value;for(const v of ['100','-12.5']){i.value=v;if(i.scrollWidth>i.clientWidth+1)bad.push(i.id+':'+v+' '+i.scrollWidth+'>'+i.clientWidth);}i.value=o;}return [is.map(i=>i.id).join(','),bad]`);
    is(`편집 칸 ${w}px: 상자 모양 숫자 칸이 안 잘림 (${r[0]}) ${r[1].join(' ')}`,r[0].includes('tpR')&&!r[1].length);
    if(SHOT){await ev(`$('tpR').scrollIntoView({block:'center'});return 1`);await shot(`num-${w}.png`,S);}
  }
  await ev(`document.documentElement.style.removeProperty('--lkw');return 1`);
  // 2026-12-05 화면 구도 점검 반영 (A-1 띠 · A-2 세 칸 · B-2 저장 점 · C-1 사이드바 이름 · F-1 순서 칸 · H-2 삽입 맨 위)
  is('A-1 아래 띠 높이만큼 세 칸이 짧아짐 (띠 값을 맨 위에서 읽음)',await ev(`setPage('song');await W(400);const p=()=>Math.max(...[...document.querySelectorAll('#pgSong>.panel')].map(e=>e.getBoundingClientRect().bottom));const a=p();document.documentElement.style.setProperty('--barsH','80px');await W(200);const b=p();document.documentElement.style.removeProperty('--barsH');return b<=innerHeight-80+2&&b<a`));
  const triAt=async(w,h,open)=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false},S);await z(300);return ev(`if(document.body.classList.contains('lkhide')===${open})$('lkTog').click();await W(400);return [document.body.classList.contains('tri2'),[...document.querySelectorAll('#pgSong>.panel')].filter(e=>e.offsetParent).map(e=>Math.round(e.getBoundingClientRect().top))]`);};
  {const a=await triAt(1440,860,true),b=await triAt(1280,800,false),c=await triAt(1280,800,true);
   is(`A-2 세 칸: 1440 열림 ${a[0]?'두':'세'} 칸 · 1280 접힘 ${b[0]?'두':'세'} 칸 · 1280 열림 ${c[0]?'두':'세'} 칸`,!a[0]&&!b[0]&&c[0]&&new Set(b[1]).size===1);}
  {const r=await triAt(1100,800,true);is('B-2 좁은 폭에선 저장 표시가 점만 (탭 글자와 안 겹침)',await ev(`return getComputedStyle($('savedAt')).fontSize==='0px'`));}
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:860,deviceScaleFactor:1,mobile:false},S);await ev(`if(document.body.classList.contains('lkhide'))$('lkTog').click();return 1`);await z(300);
  is('C-1 접힌 사이드바 아이콘 밑에 이름 (새로 만들기·예배 보관함·찬양 보관함·휴지통, 12-06)',await ev(`document.activeElement?.blur();await W(200);const g=e=>e&&getComputedStyle(e,'::after').content;return g($('newSess'))==='"새로 만들기"'&&g(document.querySelector('.railsec[data-sec=hist]>.ricon'))==='"예배 보관함"'&&g(document.querySelector('.railsec[data-sec=lib]>.ricon'))==='"찬양 보관함"'&&g(document.querySelector('.railsec[data-sec=trash]>.ricon'))==='"휴지통"'`));
  is('F-1 넣은 화면이 있으면 종류 카드는 접히고 "+ 화면 넣기"로 펼침',await ev(`setPage('info');await W(300);const vis=()=>!!$('infoAdd').offsetParent;const a=$('infoList').children.length>0&&!vis()&&!!$('iaTog').offsetParent;$('iaTog').click();const b=vis();$('iaTog').click();return a&&b&&!vis()`));
  is('H-2 오른쪽 칸 첫 묶음이 삽입(테마·배경…)',await ev(`setPage('song');await W(500);const f=document.querySelector('#lookCtl .rg');return !!f&&f.classList.contains('tp-ins')`));
  is('D-2 그림 없는 보관함 곡은 한 줄 카드',await ev(`setPage('song');await W(300);const ls=[...document.querySelectorAll('#setlist>li')];return !ls.length||ls.filter(l=>!l.querySelector('.cover img')&&!l.querySelector('label.cover')).every(l=>l.classList.contains('flat'))`));
  // 12-05 호감: 편집 칸이 접혀 있어도 미리보기에서 항목을 누르면 칸이 열림 (두 번 누르기는 칸을 먼저 열고 글 고치기)
  {const close=()=>ev(`edClear();if(!document.body.classList.contains('lkhide'))$('lkTog').click();await W(400);return 1`);
   const at=()=>ev(`const c=[...document.querySelectorAll('.shotw canvas')].find(c=>c.offsetParent&&c._sc?.type==='song'&&edOf(c)?.lay?.regions?.some(q=>q.k==='lyrics')),r=edOf(c).lay.regions.find(q=>q.k==='lyrics');c.scrollIntoView({block:'center'});await W(150);const b=c.getBoundingClientRect(),sx=b.width/c.width,sy=b.height/c.height;return [b.left+(r.x+r.w/2)*sx,b.top+(r.y+r.h/2)*sy]`);
   const click=async(pt,n)=>{for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:pt[0],y:pt[1],button:'left',clickCount:n},S);};
   await ev(`setPage('slides');await W(600);return 1`);await close();
   let pt=await at();await click(pt,1);await z(200);const early=await ev(`return document.body.classList.contains('lkhide')`);await z(600);
   const r1=await ev(`const c=edCv();const b=c&&c.getBoundingClientRect();return [document.body.classList.contains('lkhide'),$('pbar').offsetWidth>0,!!(b&&b.bottom>0&&b.top<innerHeight&&b.right<=innerWidth-$('pbar').offsetWidth+2)]`);
   is(`한 번 누르면 반 초 뒤 편집 칸이 열리고 고른 장이 가려지지 않음 (바로 ${early?'접힘':'열림'} · 뒤 ${r1[0]?'접힘':'열림'} · 장 보임 ${r1[2]})`,early&&!r1[0]&&r1[1]&&r1[2]);
   await close();pt=await at();await click(pt,1);await z(120);await click(pt,2);await z(700);
   const r2=await ev(`const e=[$('sbInl'),$('sbRich')].find(x=>x&&!x.hidden&&x.offsetWidth>0),c=edCv();if(!e||!c)return [document.body.classList.contains('lkhide'),!!e,!!c];const a=e.getBoundingClientRect(),b=c.getBoundingClientRect();return [document.body.classList.contains('lkhide'),true,a.left>=b.left-4&&a.right<=b.right+4&&a.top>=b.top-4&&a.top<=b.bottom]`);
   is(`두 번 누르면 칸이 열린 뒤 글 고치는 칸이 그 장 위에 맞게 뜸 (${JSON.stringify(r2)})`,!r2[0]&&r2[1]&&r2[2]);
   await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27},S);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27},S);await z(300);
   await ev(`if(document.body.classList.contains('lkhide'))$('lkTog').click();return 1`);}
  {const r=await ev(`setPage('song');await W(300);if(!document.body.classList.contains('lkhide'))$('lkTog').click();const ta=$('outText'),o=ta.value;ta.value=['1. 온 세상 위하여','2. 나','3. 주의 사랑을 주의 선하심을 노래하리','4. 함께 지어져가네'].map(t=>t+'\\n가사 한 줄').join(gapStr());ta.dispatchEvent(new Event('input',{bubbles:true}));await W(500);const res=(()=>{const ws=[...document.querySelectorAll('#songCopy .chipw')].filter(w=>w.offsetParent);if(ws.length<2)return 'no:'+ws.length;const rows=new Set(ws.map(w=>Math.round(w.getBoundingClientRect().top))).size;return rows<=Math.ceil(ws.length/2)&&ws.every(w=>{const b=w.getBoundingClientRect(),x=w.querySelector('.chipx').getBoundingClientRect(),c=w.querySelector('.chip').getBoundingClientRect();return Math.abs(x.right-b.right)<3&&c.right<=b.right+1;})})();ta.value=o;ta.dispatchEvent(new Event('input',{bubbles:true}));$('lkTog').click();await W(300);return res`);is(`곡 단추가 칸 폭에 맞춰 2열 이상 · ×는 단추 오른쪽 끝 · 제목이 단추 밖으로 안 나감 (${r})`,r===true);}
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
