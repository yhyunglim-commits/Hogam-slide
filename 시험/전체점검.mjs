// 편집 전체 점검: node 시험/전체점검.mjs  (15분 안팎. 크롬만 있으면 돼요. PART=2면 2차만, ONLY=안내 처럼 한 종류만)
// 슬라이드 14종 × 작게·크게 × 글 항목마다: 고치기 칸이 화면과 같은 줄로 열림 · Enter(한 줄 칸은 저장, 여러 줄 칸은 줄바꿈) · Esc는 버림 · 고른 글자 꾸미기가 먹음 (2026-11-28)
// 바로편집.mjs(고르기·크기·끌기·되돌리기)와 짝이에요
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
const open=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`);await z(1500);await ev(`$('gate').classList.remove('on')`);};
// 송출 창 그림의 지문 (실제로 보이는 픽셀)
const pix=s=>ev(`const c=document.getElementById('c'),d=c.getContext('2d').getImageData(0,0,1920,1080).data;let h=0;for(let i=0;i<d.length;i+=404)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h+':'+[...d.slice(0,3)]`,s);
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
try{
  await ev(`localStorage`).catch(()=>{});await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await ev(`for(const [id,v] of [['outText','만복의 근원 하나님\\n온 백성 찬송 드리고\\n\\n저 천사여 찬송하세\\n찬송 성부 성자 성령\\n\\n아멘 아멘\\n아멘'],['wordText','요한복음 3:16\\n하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니\\n\\n이는 저를 믿는 자마다\\n멸망치 않고 영생을 얻게'],['quoteText','시편 23:1\\n여호와는 나의 목자시니\\n내가 부족함이 없으리로다']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
    LOOK.quote.quoteStyle='caption';setPage('slides')`);await z(1500);
  await ev(`INFO=[{id:'a1',k:'cover',title:'감사주일',band:'주일예배',time:'11시',note:'작은글 하나\\n작은글 둘'},{id:'a2',k:'notice',body:'기도\\n홍길동 장로',note:'작은 안내\\n둘째 줄'},{id:'a3',k:'ad',title:'광고제목',body:'광고 내용입니다\\n둘째 줄'},{id:'a4',k:'sermon',title:'설교제목',sub:'부제목',who:'홍길동 목사',ref:'요 3:16'},{id:'a5',k:'text',title:'고백문',body:'전능하사 천지를\\n만드신'}];LOOK.quote.quoteStyle='body';renderInfoList();setPage('slides')`);await z(1200);

  const mouse=async(type,x,y,o={})=>{await send('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'&&!o.down?'none':'left',buttons:type==='mouseReleased'||type==='mouseMoved'&&!o.down?0:1,clickCount:o.n||1,modifiers:o.shift?8:0},S);};
  const click=async(p,o={})=>{await mouse('mouseMoved',p[0],p[1]);await mouse('mousePressed',p[0],p[1],o);await mouse('mouseReleased',p[0],p[1],o);await z(60);};
  const dbl=async p=>{await click(p);await z(260);await click(p,{n:2});await z(120);};
  const drag=async(a,b)=>{await mouse('mouseMoved',a[0],a[1]);await mouse('mousePressed',a[0],a[1]);for(let i=1;i<=4;i++)await mouse('mouseMoved',a[0]+(b[0]-a[0])*i/4,a[1]+(b[1]-a[1])*i/4,{down:true});await mouse('mouseReleased',b[0],b[1]);await z(250);};
  const keys=async(k,mod)=>{const vk=k==='Escape'?27:k==='Enter'?13:k.toUpperCase().charCodeAt(0);for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:k.length===1?'Key'+k.toUpperCase():k,windowsVirtualKeyCode:vk,modifiers:mod||0},S);await z(250);};
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));for(const k of ['song','word','info'])LOOK[k].footer='호감교회 HOGAM';LOOK.info.tag1='주일예배';LOOK.quote.capRight='설교 제목';
    $('outText').value='만복의 근원 하나님\\n\\n온 백성 찬송 드리고\\n저 천사여 찬송하세\\n\\n아멘 아멘 할렐루야';$('outText').dispatchEvent(new Event('input',{bubbles:true}));
    $('wordText').value='요한복음 3:16\\n1 하나님이 세상을 이처럼 사랑하사\\n2 독생자를 주셨으니 이는 저를 믿는 자마다\\n3 멸망치 않고 영생을 얻게 하려 하심이라\\n4 하나님이 그 아들을 세상에 보내신 것은\\n5 세상을 심판하려 하심이 아니요\\n6 저로 말미암아 세상이 구원을 받게 하려 하심이라\\n7 저를 믿는 자는 심판을 받지 아니하는 것이요';$('wordText').dispatchEvent(new Event('input',{bubbles:true}));
    window.J0=JSON.stringify(LOOK);window.I0=JSON.stringify(INFO);window.T0=['outText','wordText','quoteText'].map(i=>$(i).value);
    window.rs=async()=>{endInline(false);if($('slidebox').classList.contains('on'))closeSlide();LOOK=mkLook(JSON.parse(J0));SLIDE_OV={};OV_AT={};INFO=JSON.parse(I0);lookChanged();['outText','wordText','quoteText'].forEach((id,i)=>{if($(id).value!==T0[i]){$(id).value=T0[i];$(id).dispatchEvent(new Event('input',{bubbles:true}));}});ED=null;lookScope='all';lookSlideKey=null;lookHist=[];lookFut=[];lookPrev=lookSnap();lookPrevT=0;buildLookUI();renderShots();await W(350);};
    window.all=()=>songGroups().flatMap(g=>g.items);
    window.look=(q,st)=>{if(q==='quote')LOOK.quote.quoteStyle=st;if(q.startsWith('info'))LOOK.info.style=st;lookChanged();['outText','wordText','quoteText'].forEach((id,i)=>{if($(id).value!==T0[i]){$(id).value=T0[i];$(id).dispatchEvent(new Event('input',{bubbles:true}));}});lookPrev=lookSnap();};
    window.find=p=>{const[g,id]=p.split(':');return all().find(s=>tabOf(s)===g&&(!id||s.iid===id)&&!s.blank);};
    window.cvOf=p=>{const s=find(p);return[...document.querySelectorAll('#shots .shotw[data-k="'+CSS.escape(shotKey(s))+'"] canvas')][0];};
    // 항목에서 다른 항목과 안 겹치는 점 (화면 좌표)
    window.at=(cv,k)=>{const c=edOf(cv),r=c.lay.regions.find(q=>q.k===k);if(!r)return null;const b=cv.getBoundingClientRect(),zz=b.width/cv.width;for(const pass of [0,1])for(let i=1;i<12;i++)for(let j=1;j<12;j++){const e={clientX:b.left+(r.x+r.w*j/12)*zz,clientY:b.top+(r.y+r.h*i/12)*zz},h=edHit(cv,e),t=document.elementFromPoint(e.clientX,e.clientY);if(h&&h.k===k&&t&&(t===cv||pass&&t.closest('.edfr'))){const ok=[[-1,-1],[1,1]].every(([dx,dy])=>edHit(cv,{clientX:e.clientX+dx,clientY:e.clientY+dy})?.k===k);if(ok)return[e.clientX,e.clientY];}}return null;};
    window.handle=h=>{const b=document.querySelector('.edfr i[data-h='+h+']').getBoundingClientRect();return[b.left+b.width/2,b.top+b.height/2];};
    window.regs=cv=>Object.fromEntries(edOf(cv).lay.regions.map(r=>[r.k,[r.x/cv.width,r.y/cv.height,r.w/cv.width,r.h/cv.height]]));return 1`);
  const KIND=[['song','','찬양'],['word','','본문'],['quote','body','참고 본문'],['quote','caption','참고 자막'],['quote','box2','두 색 상자'],['info:a1','full','표지'],['info:a2','full','안내'],['info:a3','full','광고'],['info:a4','full','설교'],['info:a5','full','고백문'],['info:a2','cap','안내 자막'],['info:a3','cap','광고 자막'],['info:a4','cap','설교 자막'],['info:a5','cap','고백문 자막']];if(process.env.ONLY)KIND.splice(0,KIND.length,...KIND.filter(q=>q[2]===process.env.ONLY)); // ONLY=안내 처럼 한 종류만
  const prep=async(p,st,big)=>{await ev(`await rs();look('${p}','${st}');renderShots();await W(350);${big?`openSlide(all().findIndex(s=>shotKey(s)===shotKey(find('${p}'))));await W(250);window.CV=bigCv;`:`window.CV=cvOf('${p}');CV.scrollIntoView({block:'center'});await W(120);`}return 1`);return ev(`return edOf(CV).lay.regions.filter(r=>r.k!=='logo').map(r=>r.k)`);};
  await ev(`window.EDB=()=>RICH?$('sbRich'):$('sbInl');window.EDV=()=>RICH?richRead().map(x=>x.c).join(''):$('sbInl').value;window.EDCS=()=>RICH?getComputedStyle($('sbRich').querySelector('span')||$('sbRich')):getComputedStyle($('sbInl'));window.EDEND=()=>{const b=EDB();b.focus();if(RICH){const n=richRead().length;richSetSel([n,n]);}else b.setSelectionRange(b.value.length,b.value.length);};return 1`);
  await ev(`window.prep1=async(p,st,big)=>{if(!$('sbInl').hidden||RICH)endInline(false);await rs();look(p,st);renderShots();await W(300);if(big){openSlide(all().findIndex(s=>shotKey(s)===shotKey(find(p))));await W(250);window.CV=bigCv;}else{window.CV=cvOf(p);CV.scrollIntoView({block:'center'});await W(100);}return 1};return 1`);
  const enter=async()=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='keyDown'?{text:'\r'}:{})},S);await z(200);};
  const esc=async()=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27},S);await z(200);};
  const B={wrap:[],enter:[],esc:[],run:[]};const NAMES={wrap:'줄 깨짐',enter:'Enter',esc:'Esc',run:'블록 꾸미기',pos:'고치기 칸 자리·모양',save:'저장',undo:'되돌리기',dup:'같은 글자'};const live=()=>{for(const k in B)if(!B[k].live){B[k].live=1;B[k].push=(...a)=>{console.log('[오류 발견] '+NAMES[k]+': '+a.join(' '));return Array.prototype.push.apply(B[k],a);};}};live();let n=0;
  // PART=2 이면 1차는 건너뛰어요 (1차만 고쳤을 때 시간 아끼기)
  for(const[p,st,nm]of process.env.PART==='2'?[]:KIND)for(const big of [false,true]){
    const ks=await prep(p,st,big);console.error(`${Math.round(performance.now()/1000)}초 ${nm}${big?' 크게':''}`);
    for(const k of ks){const tag=`${nm}${big?' 크게':''} · ${k}`;
      const txt=await ev(`await prep1('${p}','${st}',${big});const c=edOf(CV);if(!c||!edEditable(CV,'${k}')||isShape('${k}'))return null;return editTextOf('${k}',c.sc)`);
      if(txt==null||!String(txt).trim())continue;n++;
      // 1) 고치기 칸: 화면 줄 수보다 더 많은 줄로 깨지지 않음
      const w=await ev(`edSel(CV,['${k}']);startInline('${k}');await W(150);const ta=EDB();if(ta.hidden)return 'closed';const c=edOf(CV),ts=c.lay.texts.filter(t=>(t.el||t.kind)==='${k}'),drawn=ts.reduce((a,t)=>Math.max(a,t.lines.length),0)||1,lh=parseFloat(ta.style.lineHeight)||parseFloat(getComputedStyle(ta).lineHeight),vis=Math.round((ta.scrollHeight-parseFloat(getComputedStyle(ta).paddingTop)-parseFloat(getComputedStyle(ta).paddingBottom))/lh),own=EDV().split('\\n').length;return vis>Math.max(drawn,own)?('보임 '+vis+'줄 · 화면 '+drawn+'줄 · '+JSON.stringify(EDV()).slice(0,40)):''`);
      if(w)B.wrap.push(tag+' '+w);
      // 2) Enter
      const ml=await ev(`return !ONE_LINE.includes('${k}')||mlTitle(inC&&inC.sc,'${k}')`);
      await ev(`EDEND();return 1`);await enter();
      const e=await ev(`const t=EDB(),open=!t.hidden;return ${ml}?(open&&EDV().endsWith('\\n')?'':'여러 줄 칸인데 Enter로 닫힘/줄 안 바뀜'):(open?'한 줄 칸인데 Enter로 안 닫힘':'')`);
      if(e)B.enter.push(tag+' '+e);
      await ev(`if(!EDB().hidden)endInline(false);await W(150);return 1`);
      const after=await ev(`await prep1('${p}','${st}',${big});return editTextOf('${k}',edOf(CV).sc)`);
      if(after!==txt)B.enter.push(tag+' Enter 뒤 글이 바뀜 '+JSON.stringify([txt,after]).slice(0,120));
      // 3) Esc는 고친 것을 버림
      await ev(`edSel(CV,['${k}']);startInline('${k}');await W(150);EDEND();return 1`);await send('Input.insertText',{text:'갸'},S);await z(80);await esc();
      const x=await ev(`await prep1('${p}','${st}',${big});return JSON.stringify([EDB().hidden,editTextOf('${k}',edOf(CV).sc)])`);const[hid,t3]=JSON.parse(x);
      if(!hid||t3!==txt)B.esc.push(tag+' '+JSON.stringify([hid,t3]).slice(0,120));
      // 4) 고른 글자 꾸미기가 먹음 (항목 글의 처음 두 글자)
      const r=await ev(`const c=edOf(CV),ts=c.lay.texts.filter(t=>(t.el||t.kind)==='${k}');const first=ts.flatMap(t=>t.lines).join('').replace(/\\s+/g,'').slice(0,2);if(!first)return '';const ov=SLIDE_OV[c.sc.ovKey]||(SLIDE_OV[c.sc.ovKey]={});ov.runs=JSON.stringify([{k:'${k}',t:first,n:0,s:{color:'#ff0000'}}]);${big?'drawSlide()':'renderShots()'};await W(300);${big?'':`window.CV=cvOf('${p}');`}const t2=edOf(CV).lay.texts.filter(t=>(t.el||t.kind)==='${k}');const ok=t2.some(t=>t.rl&&t.rl.some(l=>l&&l.some(s=>s[2].color==='#ff0000')));delete ov.runs;return ok?'':'안 먹음 ('+first+')'`);
      if(r)B.run.push(tag+' '+r);
    }}
  // 2차: 고치기 칸 자리·모양 · 고친 글이 맞는 칸에만 저장 · 되돌리기 · 같은 글자 두 번일 때 고른 쪽에만
  Object.assign(B,{pos:[],save:[],undo:[],dup:[]});live();
  for(const[p,st,nm]of KIND)for(const big of [false,true]){
    const ks=await prep(p,st,big);console.error(`${Math.round(performance.now()/1000)}초 2차 ${nm}${big?' 크게':''}`);
    for(const k of ks){const tag=`${nm}${big?' 크게':''} · ${k}`;
      const txt=await ev(`await prep1('${p}','${st}',${big});const c=edOf(CV);if(!c||!edEditable(CV,'${k}')||isShape('${k}'))return null;return editTextOf('${k}',c.sc)`);
      if(txt==null||!String(txt).trim())continue;
      // 5) 자리·모양: 글 기준점(왼·가운데·오른)이 6px 안, 글자 크기 1px 안, 색·정렬이 같음
      const ps=await ev(`edSel(CV,['${k}']);const c=edOf(CV),t=c.lay.texts.find(t=>(t.el||t.kind)==='${k}'),r=c.lay.regions.find(q=>q.k==='${k}');startInline('${k}');await W(150);const ta=EDB();if(ta.hidden||!t||!r)return '';const b=CV.getBoundingClientRect(),z=b.width/CV.width,q=ta.getBoundingClientRect(),cs=EDCS();
        const al=cs.textAlign==='start'?'left':cs.textAlign==='end'?'right':cs.textAlign,ra=t.align==='justify'?'left':t.align,X=al==='left'?q.left+parseFloat(cs.paddingLeft):al==='right'?q.right-parseFloat(cs.paddingRight):(q.left+q.right)/2,RX=b.left+(ra==='left'?r.x:ra==='right'?r.x+r.w:r.x+r.w/2)*z;
        const out=[];if(Math.abs(X-RX)>6)out.push('가로 '+Math.round(X-RX)+'px');if(Math.abs(q.top+parseFloat(cs.paddingTop)-(b.top+r.y*z))>8)out.push('세로 '+Math.round(q.top+parseFloat(cs.paddingTop)-(b.top+r.y*z))+'px');
        if(Math.abs(parseFloat(cs.fontSize)-t.size*z)>1.2)out.push('크기 '+parseFloat(cs.fontSize).toFixed(1)+'/'+(t.size*z).toFixed(1));if(al!==(t.align==='justify'?al:t.align))out.push('정렬 '+al+'/'+t.align);
        const hex=c=>{const m=String(c).match(/[0-9.]+/g);return m&&m.length>=3?'#'+m.slice(0,3).map(v=>(+v).toString(16).padStart(2,'0')).join(''):String(c).toLowerCase();};if(String(t.color).startsWith('#')&&hex(cs.color)!==String(t.color).toLowerCase().slice(0,7))out.push('색 '+hex(cs.color)+'/'+t.color);
        endInline(false);await W(100);return out.join(' · ')`);
      if(ps)B.pos.push(tag+' '+ps);
      // 6) 고친 글이 그 항목 칸에만 (다른 항목 글은 그대로) · 7) ⌘Z 한 번에 되돌림
      const others=await ev(`await prep1('${p}','${st}',${big});const c=edOf(CV);return JSON.stringify(Object.fromEntries(c.lay.regions.map(r=>r.k).filter(q=>q!=='${k}'&&edEditable(CV,q)&&!isShape(q)).map(q=>[q,editTextOf(q,c.sc)])))`);
      await ev(`edSel(CV,['${k}']);startInline('${k}');await W(150);EDEND();return 1`);await send('Input.insertText',{text:'갸'},S);await z(80);
      const sv=await ev(`endInline(true);await W(400);${big?'':`window.CV=cvOf('${p}');`}const c=edOf(CV),me=editTextOf('${k}',c.sc),o=${others},bad=Object.keys(o).filter(q=>editTextOf(q,c.sc)!==o[q]);return JSON.stringify({ok:me.includes('갸'),bad})`);
      const S6=JSON.parse(sv);if(!S6.ok||S6.bad.length)B.save.push(tag+(S6.ok?'':' 저장 안 됨')+(S6.bad.length?' 같이 바뀐 항목: '+S6.bad:''));
      await ev(`undoLook();await W(400);return 1`);
      const u=await ev(`const T=['outText','wordText','quoteText'].every((id,i)=>$(id).value===T0[i]),I=JSON.stringify(INFO)===I0;return T&&I&&!JSON.stringify([LOOK,SLIDE_OV]).includes('갸')?'':'남음 '+JSON.stringify([T,I])`);
      if(u)B.undo.push(tag+' '+u);
      // 8) 같은 글자가 두 번 나오면 고른 쪽(두 번째)에만
      const d=await ev(`await prep1('${p}','${st}',${big});const c=edOf(CV),ts=c.lay.texts.filter(t=>(t.el||t.kind)==='${k}'),flat=ts.flatMap(t=>t.lines).join('').replace(/\\s+/g,'');let ch=null;for(const x of new Set(flat))if(flat.indexOf(x)!==flat.lastIndexOf(x)){ch=x;break;}if(!ch)return '';
        const ov=SLIDE_OV[c.sc.ovKey]||(SLIDE_OV[c.sc.ovKey]={});ov.runs=JSON.stringify([{k:'${k}',t:ch,n:1,s:{color:'#ff0000'}}]);${big?'drawSlide()':'renderShots()'};await W(300);${big?'':`window.CV=cvOf('${p}');`}
        const t2=edOf(CV).lay.texts.filter(t=>(t.el||t.kind)==='${k}');let hits=[];let gi=0;for(const t of t2)t.lines.forEach((l,i)=>{const segs=(t.rl&&t.rl[i])||[];[...l].forEach((x,j)=>{if(/\\s/.test(x))return;if(x===ch){if(segs.some(s=>s[0]<=j&&s[1]>j&&s[2].color==='#ff0000'))hits.push(gi);gi++;}});});delete ov.runs;return hits.length===1&&hits[0]===1?'':'"'+ch+'" 칠해진 자리 '+JSON.stringify(hits)`);
      if(d)B.dup.push(tag+' '+d);
    }}
  for(const[kk,l]of Object.entries(B))if(l.length)console.log('  ['+kk+']\n    '+l.join('\n    '));
  is(`고치기 칸이 화면과 같은 줄로 열림 (항목 ${n}개)`,!B.wrap.length);is('Enter: 한 줄 칸은 저장, 여러 줄 칸은 줄바꿈 · 글이 안 바뀜',!B.enter.length);is('Esc는 고친 것을 버림',!B.esc.length);is('고른 글자 꾸미기가 그 항목에 먹음',!B.run.length);
  is('고치기 칸이 화면 글과 같은 자리·크기·색·정렬',!B.pos.length);is('고친 글은 그 항목에만 저장',!B.save.length);is('⌘Z 한 번에 되돌림',!B.undo.length);is('같은 글자가 두 번이면 고른 쪽에만',!B.dup.length);
  is('코드 오류 없음',!errs.filter(e=>!/fetch|network|invalid|Failed/i.test(e)).length);if(errs.length)console.log(errs.slice(0,3).map(e=>e.slice(0,300)));
}catch(e){bad++;console.log('멈춤',e.stack);await z(5000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
