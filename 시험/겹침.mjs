// 화면 겹침 시험: node 시험/겹침.mjs  (2분 안팎. 크롬만 있으면 돼요)
// 찬양·말씀·순서·미리보기를 창 크기 여러 개로 열고, 나란한 칸끼리 겹치거나 칸이 눌려 글이 넘치는 곳을 찾아요 (2026-11-28)
// 찾은 곳이 일부러 겹친 것이면 아래 OK 목록에 이유와 함께 적어요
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
try{
  await ev(`localStorage`).catch(()=>{});await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  const seed=async()=>{await ev(`for(const [id,v] of [['outText','만복의 근원 하나님\\n온 백성 찬송 드리고\\n\\n저 천사여 찬송하세\\n찬송 성부 성자 성령\\n\\n아멘 아멘\\n아멘'],['wordText','요한복음 3:16\\n하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니\\n\\n이는 저를 믿는 자마다\\n멸망치 않고 영생을 얻게'],['quoteText','시편 23:1\\n여호와는 나의 목자시니\\n내가 부족함이 없으리로다']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}try{$('wRef').value='요한복음 3:16';wGpUI();}catch(e){}
    LOOK.quote.quoteStyle='caption';setPage('slides')`);await z(1500);
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));const K=['notice','sermon','ad','text','cover','notice','notice','notice','notice','notice','notice','notice','notice','notice','notice','notice','notice'];INFO=K.map((k,i)=>({id:'z'+i,k,title:'아주 긴 제목이 들어간 순서 '+i+' 사도행전에서 가르침 받는 오순절 신앙',body:k==='notice'?'특별기도'+i+'\\n총회증경회장 심덕원 목사':'긴 본문 '+i+'\\n둘째 줄',who:'총회장 정동균 목사',ref:'사도행전 1장 3-8절'}));infoSel=0;saveInfo();return 1`);};await seed();
  // 일부러 겹친 것 (선택자 쌍): 이유
  const OK={'span.stp ':'숫자 칸의 −/+ 단추 묶음: 테두리 안에 단추가 딱 붙는 모양',' span.stp2 ':'글자 수 −/+ 단추 묶음: 같은 모양',
    'span.chipw':'곡·본문 탭 칩: 테두리 안 단추가 딱 붙는 모양',
    'section#v-home.view.on > header.doc (':'맨 위 머리줄: margin 0 -28px로 바깥 여백까지 일부러 채움','section#v-home.view.on > div#pbar.pbar (':'탭 줄: 머리줄과 같은 이유로 바깥 여백까지 채움',
    '#railNew.railnew > button#newSess.btn.sm (':'옆 메뉴 접힘: 아이콘 밑 이름표가 아이콘 칸보다 넓게 가운데 정렬 (보이는 모양 그대로)','aside#rail.rail > div.railsec > span.ricon (':'같은 이유: 옆 메뉴 이름표',
    'main > section#v-home.view.on (':'머리줄·탭 줄을 바깥 여백까지 채운 만큼 넓음','div.manhead > div.thpw (':'테마 넘기기 ‹ › 단추를 카드 줄 바깥으로 12px 걸치게 일부러',
    'div#hpComp.hpcomp.hpchat (':'AI 헬퍼 대화 칸: 첫 줄(말풍선 줄)이 안쪽 여백 22px을 스스로 가져 글자는 테두리에서 떨어져 있음 (12-07)',
    'button#contiBlank.btn.ghost (':'바탕 없는 단추 글자를 왼쪽 줄에 맞추려고 margin-left -12px (눈에 보이는 넘침 아님)'};
  // 로그인해야 열리는 창(팀원·교회·요금·초대)은 시험 서버가 없어 여기선 못 봐요
  const scan=`const vis=e=>{if(!(e instanceof Element))return false;const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return r.width>1&&r.height>1&&cs.visibility!=='hidden'&&cs.display!=='none'&&+cs.opacity>0&&e.getClientRects().length>0;};
    const nm=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+[...e.classList].slice(0,2).map(c=>'.'+c).join('');const path=e=>{const a=[];for(let x=e;x&&x!==document.body&&a.length<4;x=x.parentElement)a.unshift(nm(x));return a.join(' > ');};
    const flow=e=>{const p=getComputedStyle(e).position;return p==='static'||p==='relative';};const out=new Set();const HX=new Set();
    for(const el of document.querySelectorAll('body *')){if(!vis(el)||el.closest('svg,canvas,#gate,.toast,#tip'))continue;const cs=getComputedStyle(el);
      // 옆으로 삐져나옴 (12-06 호감: 미리보기 칩 줄이 오른쪽 패널 밑으로) — 창 밖 · 부모 칸 밖 · 잘리는 칸(스크롤 아닌) 밖
      if(!HX.has(el.parentElement)&&!(()=>{for(let q=el.parentElement;q&&q!==document.body;q=q.parentElement){const c=getComputedStyle(q);if(['auto','scroll'].includes(c.overflowX)&&q.scrollWidth>q.clientWidth+1)return 1;}})()){const n0=out.size,r=el.getBoundingClientRect(),ab=['absolute','fixed'].includes(cs.position);
       if(el.matches('.ibtn')&&r.width<r.height*.8)out.add('쪼그라든 아이콘 단추: '+path(el)+' ('+Math.round(r.width)+'×'+Math.round(r.height)+')');
       if(cs.overflowX==='visible'&&!['inline','contents'].includes(cs.display)&&el.scrollWidth>el.clientWidth+2&&el.clientWidth>0&&!['INPUT','TEXTAREA','SELECT'].includes(el.tagName))out.add('옆 넘침(칸이 눌림): '+path(el)+' ('+el.clientWidth+' < '+el.scrollWidth+')');
       if(!ab&&r.right>innerWidth+1)out.add('창 밖: '+path(el)+' ('+Math.round(r.right-innerWidth)+'px)');
       const p=el.parentElement,pc=p&&getComputedStyle(p);if(!ab&&p&&p!==document.body&&vis(p)&&pc.overflowX==='visible'&&pc.display!=='inline'){const q=p.getBoundingClientRect();const d=Math.max(r.right-q.right,q.left-r.left);if(d>2)out.add('부모 밖: '+path(el)+' ('+Math.round(d)+'px)');}
       for(let q0=el.parentElement;q0&&q0!==document.body;q0=q0.parentElement){const c=getComputedStyle(q0);if(c.overflowX==='visible')continue;if(['auto','scroll'].includes(c.overflowX)&&q0.scrollWidth>q0.clientWidth)break;const q=q0.getBoundingClientRect();const d=Math.max(r.right-q.right,q.left-r.left);if(d>2&&r.width<q.width*3)out.add('잘림: '+path(el)+' ⊄ '+nm(q0)+' ('+Math.round(d)+'px)');break;}if(out.size>n0)HX.add(el);}else if(HX.has(el.parentElement))HX.add(el);
      // 도구 아이콘 줄이 두 줄로 갈라짐 (12-07 호감: 찬양 자막 휴지통이 아랫줄로)
      if(el.matches('.acts.tools,.ph2>.acts')){const tops=[...el.children].filter(vis).map(k=>k.getBoundingClientRect()).map(q=>q.top+q.height/2);if(tops.length>1&&Math.max(...tops)-Math.min(...tops)>4)out.add('도구 줄 갈라짐: '+path(el));}
      // 칸이 눌려 안의 것이 넘침 (스크롤 칸이 아닌데)
      if(cs.overflowY==='visible'&&el.children.length&&el.scrollHeight>el.clientHeight+3&&el.clientHeight>0&&!['INPUT','TEXTAREA','SELECT','BUTTON'].includes(el.tagName)){const last=[...el.children].filter(vis).filter(flow).pop();if(last&&last.getBoundingClientRect().bottom>el.getBoundingClientRect().bottom+3)out.add('넘침: '+path(el)+' ('+el.clientHeight+' < '+el.scrollHeight+')');}
      const ks=[...el.children].filter(k=>vis(k)&&flow(k)&&!k.closest('svg'));
      for(let i=0;i<ks.length;i++)for(let j=i+1;j<ks.length;j++){const a=ks[i].getBoundingClientRect(),b=ks[j].getBoundingClientRect(),w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>3&&h>3)out.add('겹침: '+path(ks[i])+'  ↔  '+nm(ks[j])+' ('+Math.round(w)+'×'+Math.round(h)+')');}
      // 줄(테두리)이 위 칸의 단추·입력칸에 바짝 붙음: 테두리 윗줄과 바로 앞 칸 안 마지막 조작 칸 사이가 6px 미만
      if(parseFloat(cs.borderTopWidth)>0&&flow(el)){const pv=el.previousElementSibling;if(pv&&vis(pv)){const ctl=[...pv.querySelectorAll('input,select,button,textarea,label')].filter(vis);if(ctl.length){const bot=Math.max(...ctl.map(c=>c.getBoundingClientRect().bottom)),gap=el.getBoundingClientRect().top-bot;if(gap>-1&&gap<6)out.add('붙음: '+path(pv)+'  ↔  '+nm(el)+' 윗줄 ('+gap.toFixed(1)+'px)');}}}
      if(parseFloat(cs.borderTopWidth)>0&&el.children.length){const f=[...el.children].find(vis);if(f&&flow(f)){const ctl=[f,...f.querySelectorAll('input,select,button,textarea')].filter(vis),top=Math.min(...ctl.map(c=>c.getBoundingClientRect().top)),gap=top-el.getBoundingClientRect().top-parseFloat(cs.borderTopWidth);if(gap>-1&&gap<4&&f.matches('input,select,button,textarea,div,label'))out.add('붙음(안쪽 위): '+path(el)+' ('+gap.toFixed(1)+'px)');}}}
    return [...out];`;
  const found={};
  for(const [w,h] of [[1440,900],[1920,1080],[1360,710],[1280,800],[1024,768],[390,844]]){
    await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<500},S);await z(600);
    for(const pg of ['song','word','info','slides']){
      await ev(`setPage('${pg}');await W(900);document.querySelectorAll('*').forEach(e=>{if(e.scrollTop)e.scrollTop=0;});window.scrollTo(0,0);await W(200);return 1`);
      const r=await ev(`${scan}`);for(const l of r){if(Object.keys(OK).some(k=>l.includes(k)))continue;(found[l]=found[l]||[]).push(pg+' '+w);}}
    // 미리보기를 내렸다 올리면 (칩 줄이 위에 붙었다 돌아옴)
    {await ev(`setPage('slides');await W(600);const sc=document.scrollingElement;sc.scrollTop=1500;dispatchEvent(new Event('scroll'));await W(400);sc.scrollTop=0;dispatchEvent(new Event('scroll'));await W(400);return 1`);
     const r=await ev(`${scan}`);for(const l of r){if(Object.keys(OK).some(k=>l.includes(k)))continue;(found[l]=found[l]||[]).push('slides 내렸다올림 '+w);}}}
  // 창으로 뜨는 화면들 (12-06 호감: 넘침 전부 검사) — 창마다 새로 열고 띄운 뒤 같은 검사
  {const DLG=[['AI 헬퍼','openStart()'],['AI 헬퍼 폰 QR',"openStart();await W(300);$('hpPhoneB').click()"],['예배 보관함','openSv()'],['찬양 보관함','openLib()'],['설정','openSet()'],['매뉴얼','openMan()'],['테마 모두 보기',"setPage('slides');await W(500);thOpen()"],['내보내기 메뉴',"setPage('slides');await W(500);$('expBtn').click()"],['로그인','openLog()']];
   const skip=[];
   for(const [w,h] of [[1360,710],[1024,768],[390,844]]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<500},S);
     for(const [nm,js] of DLG){await open();await seed();
       const shown=await ev(`const n0=[...document.querySelectorAll('[role=dialog],.logbox,.expmenu,dialog[open]')].filter(e=>e.offsetHeight>0).length;try{${js};}catch(e){return 'x '+e.message}await W(700);return [...document.querySelectorAll('[role=dialog],.logbox,.expmenu,dialog[open]')].filter(e=>e.offsetHeight>0).length>n0?1:0`);
       if(shown!==1){if(w===1360)skip.push(nm+(shown?'('+String(shown).slice(0,40)+')':''));continue;}
       const r=await ev(`${scan}`);for(const l of r){if(Object.keys(OK).some(k=>l.includes(k)))continue;(found[l]=found[l]||[]).push(nm+' '+w);}}}
   if(skip.length)console.log('  (안 열려서 못 본 창: '+skip.join(', ')+')');
   await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);await open();await seed();await ev(`setPage('slides');await W(500);return 1`);}
  // 오른쪽 편집 도구: 슬라이드 종류마다 크게 보기에서 항목을 하나씩 골라 (항목 도구 · 고른 글자만 도구)
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);await ev(`setPage('slides');await W(800);return 1`);
  const shots=await ev(`return allShots().map((s,i)=>i).filter((i,_,a)=>true).slice(0,40)`);
  const seen=new Set();
  for(const i of shots){const kind=await ev(`const s=allShots()[${i}];return tabOf(s)+':'+(s.ik||'')+(isCaption(s)||infoCapSc(s)?':cap':'')`);if(seen.has(kind))continue;seen.add(kind);
    const ks=await ev(`openSlide(${i});await W(500);return edOf(bigCv).lay.regions.map(r=>r.k)`);
    for(const k of ks){for(const mode of ['item','run']){
      const okk=await ev(`edSel(bigCv,['${k}']);lookRun=null;${mode==='run'?`const t=(edOf(bigCv).lay.texts.find(t=>(t.el||t.kind)==='${k}')||{}).lines;if(!t||!t.join('').trim())return 0;const w=t.join('').trim().slice(0,2);lookRun={k:'${k}',ov:edOf(bigCv).sc.ovKey,t:w,n:0};lookPickK='${k}';lookPane='text';`:''}buildLookUI();await W(250);document.querySelectorAll('#lookBox, #lookBox *').forEach(e=>{if(e.scrollTop)e.scrollTop=0;});return 1`);
      if(!okk)continue;
      for(const pane of ['text','box','lay']){const has=await ev(`const b=[...document.querySelectorAll('#lookCtl .tp-tabs button')];const x=b[${['text','box','lay'].indexOf(pane)}];if(!x)return ${pane==='text'?1:0};x.click();await W(200);return 1`);if(!has)continue;
        const r=await ev(`${scan.replace("document.querySelectorAll('body *')","document.querySelectorAll('#lookBox *')")}`);for(const l of r){if(Object.keys(OK).some(q=>l.includes(q)))continue;(found[l]=found[l]||[]).push(kind+' '+k+' '+mode+' '+pane);}}}}
    await ev(`closeSlide();await W(300);return 1`);}
  const keys=Object.keys(found);for(const l of keys)console.log('  '+l+'  ['+found[l].slice(0,6).join(', ')+(found[l].length>6?' …':'')+']');
  is(`겹치거나 넘치는 곳 없음 (${keys.length}곳)`,!keys.length);
  // 옆 메뉴: 접혔을 때 아이콘이 모두 같은 세로줄 가운데 · 프로필 밑에 팀원 줄 없음 (2026-11-28 호감)
  {await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:1300,y:500},S);
   const r=await ev(`document.activeElement&&document.activeElement.blur();const b=$('churchBtn'),h=b.hidden;b.hidden=false;await W(300);const c=e=>{const q=e.getBoundingClientRect();return q.left+q.width/2},rail=c($('rail'));
     const off=[...document.querySelectorAll('#churchBtn .ci, #railNew button, .rail .ricon, .rail .mebox .av, .rail .railmail')].filter(e=>e.offsetParent&&e.getClientRects().length).filter(e=>Math.abs(c(e)-rail)>1).map(e=>(e.id||e.className)+':'+Math.round(c(e)-rail));b.hidden=h;
     return JSON.stringify(off)`);if(r!=='[]')console.log('  어긋남',r);is('옆 메뉴 접힘: 아이콘이 모두 같은 세로줄 가운데',r==='[]');
   is('옆 메뉴 프로필 밑에는 팀원 줄이 없고, 설정 사용량에는 있음',await ev(`return !useBars({members:2,member_limit:5,bytes:1,mb_limit:20},true).includes('팀원')&&useBars({members:2,member_limit:5,bytes:1,mb_limit:20}).includes('팀원')`));}
  is('코드 오류 없음',!errs.filter(e=>!/fetch|network|invalid|Failed/i.test(e)).length);if(errs.length)console.log(errs.slice(0,3).map(e=>e.slice(0,300)));
}catch(e){bad++;console.log('멈춤',e.stack);await z(5000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
