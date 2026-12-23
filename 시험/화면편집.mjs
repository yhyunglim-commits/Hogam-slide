// 화면 편집 빠른 시험: node 시험/화면편집.mjs  (1분 안팎. 크롬만 있으면 돼요. 실제 서버에는 붙지 않아요)
// 설교 전체 화면 새 디자인 · 순서 화면(순서 이름/맡은 이) 나누기 · 편집 칸에서 글자를 고르면 '고른 글자만' 도구 · 맞춤법 창은 시험/맞춤법.mjs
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
  const KIND=[['song','','찬양'],['word','','본문'],['quote','body','참고 본문'],['quote','caption','참고 자막'],['quote','box2','두 색 상자'],['info:a1','full','표지'],['info:a2','full','안내'],['info:a3','full','광고'],['info:a4','full','설교'],['info:a5','full','고백문'],['info:a2','cap','안내 자막'],['info:a3','cap','광고 자막'],['info:a4','cap','설교 자막'],['info:a5','cap','고백문 자막']];
  const prep=async(p,st,big)=>{await ev(`if(window.rs)await rs();look('${p}','${st}');renderShots();await W(350);${big?`openSlide(all().findIndex(s=>shotKey(s)===shotKey(find('${p}'))));await W(250);window.CV=bigCv;`:`window.CV=cvOf('${p}');CV.scrollIntoView({block:'center'});await W(120);`}return 1`);return ev(`return edOf(CV).lay.regions.filter(r=>r.k!=='logo').map(r=>r.k)`);};
  await ev(`window.prep0=async p=>{if(window.rs)await rs();look(p,'full');renderShots();await W(350);openSlide(all().findIndex(s=>shotKey(s)===shotKey(find(p))));await W(300);return 1};return 1`);
  const sermonSet=`const o=INFO.find(o=>o.id==='a4');o.title='너는 복의 근원이 될지라';o.sub='';o.who='최기순 목사';o.ref='창세기 12:1-9';$('docTitle').value='1월 25일 주일예배';const c=SESS.find(x=>x.id===curSess);if(c)c.created=Date.parse('2026-01-20');`;
  // 1) 설교 전체 화면
  await prep('info:a4','full',true);await ev(`${sermonSet}drawSlide();await W(300);return 1`);
  const L1=await ev(`const l=edOf(bigCv).lay,W=bigCv.width,H=bigCv.height,g=k=>l.regions.find(r=>r.k===k);const t=g('ititle'),d=g('iband'),b=g('bandr'),w=g('itime'),n=g('inote');
    return JSON.stringify({keys:l.regions.map(r=>r.k).sort().join(),tc:Math.abs(t.x+t.w/2-W/2)/W,ty:(t.y+t.h/2)/H,dr:(b.x+b.w)/W,dy:(b.y+b.h/2)/H,dIn:d.x>=b.x&&d.x+d.w<=b.x+b.w+1,wr:(w.x+w.w)/W,nr:(n.x+n.w)/W,nb:(n.y+n.h)/H,wy:w.y/H,date:l.texts.find(x=>x.kind==='iband').lines[0]})`);
  const S1=JSON.parse(L1);
  is('설교: 날짜·제목·구절·설교자·날짜 띠가 따로 (부제목은 없으면 안 보임)',S1.keys==='bandr,footer,iband,inote,itime,ititle');
  is('설교: 제목은 정가운데(새 예배 배치, 12-03)',S1.tc<.01&&S1.ty>.47&&S1.ty<.53);
  is('설교: 날짜 띠는 오른쪽 위 끝에 붙고 날짜 글자는 띠 안',S1.dr>.999&&S1.dy<.2&&S1.dIn);
  is('설교: 날짜는 예배 이름에서 (만든 날 기준 연도) 2026.1.25',S1.date==='2026.1.25');
  is('설교: 설교자는 오른쪽 아래(끝 92%), 구절은 바로 위 줄 (오른쪽 끝을 맞춤)',Math.abs(S1.wr-.92)<.01&&Math.abs(S1.nr-.92)<.01&&S1.nb<=S1.wy+.001&&S1.wy-S1.nb<.05);
  is('설교: 설교자는 칸 글 그대로 한 줄·같은 크기',await ev(`const ts=edOf(bigCv).lay.texts.filter(t=>t.kind==='itime');return ts.length===1&&ts[0].lines.join()==='최기순 목사'`));
  is('설교: 설교자 크기를 바꿔도 구절 자리는 그대로',await ev(`const g=()=>JSON.stringify(edOf(bigCv).lay.regions.find(r=>r.k==='inote'));const a=g();LOOK.info.k_sermon_tmSize=6;drawSlide();await W(200);const b=g(),w=edOf(bigCv).lay.texts.find(t=>t.kind==='itime').size;delete LOOK.info.k_sermon_tmSize;drawSlide();await W(200);return a===b&&Math.abs(w-bigCv.width*.06)<1`));
  is('설교: 설교자 블록 지정이 그 글자에 먹음',await ev(`const sc=edOf(bigCv).sc,ov=SLIDE_OV[sc.ovKey]||(SLIDE_OV[sc.ovKey]={});ov.runs=JSON.stringify([{k:'itime',t:'목사',n:0,s:{size:1.5,color:'#ff0000'}}]);drawSlide();await W(200);const t=edOf(bigCv).lay.texts.find(t=>t.kind==='itime'),seg=t.rl&&t.rl[0]&&t.rl[0][0];delete ov.runs;drawSlide();await W(200);return !!seg&&seg[0]===4&&seg[1]===6&&seg[2].color==='#ff0000'`));
  is('설교: 이름과 "목사"는 한 항목',await ev(`return edOf(bigCv).lay.regions.filter(r=>r.k==='itime').length===1`));
  is('설교: 기본값은 설교에만 (Pretendard 아주 굵게 · 8.2) · 표지 크기는 그대로 · 표지 글꼴은 프리텐다드(12-23)',await ev(`return lv(LOOK.info,'k_sermon_size','info')===8.2&&lv(LOOK.info,'k_sermon_weight','info')===800&&lv(LOOK.info,'k_cover_size','info')===lv(LOOK.info,'size','info')&&KL(LOOK.info,'cover').font==='Pretendard Variable'`));
  is('설교: 제목 색은 배경에서 뽑은 연한 색 (정하면 그 색)',await ev(`const t=edOf(bigCv).lay.texts.find(x=>x.kind==='ititle');const a=/^hsl\\(/.test(t.color);LOOK.info.k_sermon_color='#ff0000';drawSlide();await W(200);const b=edOf(bigCv).lay.texts.find(x=>x.kind==='ititle').color==='#ff0000';delete LOOK.info.k_sermon_color;drawSlide();await W(200);return a&&b`));
  is('설교: 항목 이름이 설교에 맞게 (날짜·설교자·성경 구절·날짜 띠)',await ev(`const sc=edOf(bigCv).sc,l=edOf(bigCv).lay;return ['iband','itime','inote','bandr'].map(k=>edName(l.regions.find(r=>r.k===k),sc)).join()==='날짜,설교자,성경 구절,날짜 띠 (도형)'`));
  is('설교: 날짜·구절을 슬라이드에서 고치면 그 칸에 저장',await ev(`const sc=edOf(bigCv).sc;return editTextOf('iband',sc)==='2026.1.25'&&editTextOf('inote',sc)==='창세기 12:1-9'&&editTextOf('itime',sc)==='최기순 목사'&&infoField(sc.item,'iband')==='date'&&infoField(sc.item,'inote')==='ref'`));
  await ev(`INFO.find(o=>o.id==='a4').sub='창세기 강해';drawSlide();await W(200);return 1`);
  is('설교: 부제목을 적으면 제목 위에(새 예배 배치, 12-03)',await ev(`const l=edOf(bigCv).lay,t=l.regions.find(r=>r.k==='ititle'),s=l.regions.find(r=>r.k==='isub');return !!s&&s.y+s.h<t.y+t.h*.2&&infoField(edOf(bigCv).sc.item,'isub')==='sub'`));
  // 폭을 손으로 정한 띠: 자간을 바꿔도 띠는 제자리, 글자는 띠 가운데 (2026-12-02 호감: 자간을 줄이면 띠가 밀리던 것)
  const bandStay=(pre,key)=>ev(`const P=LOOK.info,g=()=>{const l=edOf(bigCv).lay,b=l.regions.find(r=>r.k==='bandr'),t=l.texts.find(t=>t.kind==='iband');return{x:b.x,w:b.w,tc:t.ax};};
    P['${pre}bandr_w']=40;const out=[];for(const s of [60,0,120]){P['${pre}${key}']=s;drawSlide();await W(200);out.push(g());}delete P['${pre}bandr_w'];delete P['${pre}${key}'];drawSlide();await W(200);
    return out.every(o=>Math.abs(o.x-out[0].x)<1&&Math.abs(o.w-bigCv.width*.4)<1&&Math.abs(o.tc-(o.x+o.w/2))<bigCv.width*.01)`);
  is('설교: 날짜 띠 폭을 정해 두면 자간을 바꿔도 띠는 오른쪽 끝 제자리 · 날짜는 띠 가운데',await bandStay('k_sermon_','bnSpacing'));
  is('설교: 날짜 띠 높이를 키워도 날짜는 띠 세로 가운데',await ev(`const P=LOOK.info,g=()=>{const l=edOf(bigCv).lay,b=l.regions.find(r=>r.k==='bandr'),t=l.texts.find(t=>t.kind==='iband');return{b:b.y+b.h/2,t:t.y0+t.lh*t.lines.length/2,h:b.h};};
    drawSlide();await W(200);const a=g();P.k_sermon_bandr_h=a.h/bigCv.height*100*3;drawSlide();await W(200);const c=g();delete P.k_sermon_bandr_h;drawSlide();await W(200);
    return Math.abs(c.h-a.h*3)<2&&Math.abs(c.t-c.b)<bigCv.height*.01`));
  // 끌어서 크기 바꾸기: 위쪽 점(띠가 위로 늘며 아래 끝 제자리)·아래쪽 점 모두 날짜가 띠 가운데에 남음 (전엔 '고르지 않은 것은 제자리'가 글자를 붙잡음)
  {const mid=`const l=edOf(bigCv).lay,b=l.regions.find(r=>r.k==='bandr'),t=l.texts.find(t=>t.kind==='iband');return [b.y,b.y+b.h,b.y+b.h/2,t.y0+t.lh*t.lines.length/2];`;
   const clean=`const o=SLIDE_OV[edOf(bigCv).sc.ovKey]||{};for(const T of [LOOK.info,o])for(const k of Object.keys(T))if(/bandr|iband/.test(k)&&!/_c$|_a$/.test(k))delete T[k];edClear();drawSlide();await W(200);return 1`;
   await ev(clean);const res=[];
   for(const[h,dy]of[['n',-50],['s',50]]){await click(await ev(`return at(bigCv,'bandr')`));await z(250);const a=JSON.parse(await ev(`return JSON.stringify((()=>{${mid}})())`));
     const p=await ev(`return handle('${h}')`);await drag(p,[p[0],p[1]+dy]);const c=JSON.parse(await ev(`return JSON.stringify((()=>{${mid}})())`));
     res.push({h,grew:c[1]-c[0]>a[1]-a[0]+20,keep:h==='n'?Math.abs(c[1]-a[1])<3:Math.abs(c[0]-a[0])<3,mid:Math.abs(c[3]-c[2])<6,a,c});await ev(clean);}
   is('설교 날짜 띠: 위·아래 점을 끌어 높이를 바꿔도 날짜는 띠 세로 가운데 · 맞은편 끝은 제자리',res.every(r=>r.grew&&r.keep&&r.mid)||console.log('   ',JSON.stringify(res)));}
  await prep('info:a1','full',true);
  is('표지: 띠 폭을 정해 두면 자간을 바꿔도 띠는 제자리 · 글은 띠 가운데',await bandStay('k_cover_','bnSpacing'));
  // 높이를 손으로 정한 띠: 글자는 띠 세로 가운데 (2026-12-04, 폭과 같은 꼴 — 전엔 원래 높이 기준이라 위로 붙음)
  const bandMid=pre=>ev(`const P=LOOK.info,g=()=>{const l=edOf(bigCv).lay,b=l.regions.find(r=>r.k==='bandr'),t=l.texts.find(t=>t.kind==='iband');return{b:b.y+b.h/2,t:t.y0+t.lh*t.lines.length/2,h:b.h};};
    drawSlide();await W(200);const a=g();P['${pre}bandr_h']=a.h/bigCv.height*100*3;drawSlide();await W(200);const c=g();delete P['${pre}bandr_h'];drawSlide();await W(200);
    return Math.abs(c.h-a.h*3)<2&&Math.abs(c.t-c.b)<bigCv.height*.01`);
  is('표지: 띠 높이를 키워도 글은 띠 세로 가운데',await bandMid('k_cover_'));
  // 광고 글에 빈 줄이 겹쳐 있어도 둘째 장 편집 칸 맨 위에 빈 줄이 안 생김 · 고쳐 저장해도 장 나누기 그대로 (2026-12-03 호감: 누르면 한 줄 내려가던 것)
  is('광고: 빈 줄이 겹친 다음 장도 편집 칸이 글자부터 · 저장해도 장 그대로',await ev(`const o=INFO.find(o=>o.id==='a3'),b0=o.body;o.body='첫 소식\\n\\n\\n둘째 소식\\n둘째 줄\\n\\n\\n\\n셋째 소식';
    const ss=()=>infoScreens().filter(s=>s.iid==='a3'),sc=ss()[1],k=isPara(sc,'ibody')?'ibody':'cbody',t=editTextOf(k,sc);
    inC={sc};saveTextEdit(k,t.replace('둘째 줄','둘째 줄 고침'));inC=null;const after=ss().map(s=>s.lines.join('/')).join('|');o.body=b0;
    return t==='둘째 소식\\n둘째 줄'&&after==='첫 소식|둘째 소식/둘째 줄 고침|셋째 소식'||JSON.stringify(t)+' '+after`).then(v=>v===true||console.log('    ',v)));
  // 2) 순서 화면
  await prep('info:a2','full',true);await ev(`INFO.find(o=>o.id==='a2').body='대표기도\\n홍길동 장로';drawSlide();await W(300);return 1`);
  is('순서: 순서 이름과 맡은 이가 따로',await ev(`const l=edOf(bigCv).lay,h=l.regions.find(r=>r.k==='ihead'),n=l.regions.find(r=>r.k==='inotice');return !!h&&!!n&&n.y>h.y+h.h*.8`));
  is('순서: 기본은 순서 이름 아주 굵게 · 맡은 이 보통·60% · 한 덩어리 같은 굵기 · 가운데',await ev(`const l=edOf(bigCv).lay,h=l.texts.find(t=>t.kind==='ihead'),ns=l.texts.filter(t=>t.kind==='inotice');return +h.weight===800&&ns.length===1&&Math.abs(ns[0].size/h.size-.6)<.01&&ns[0].lines.join()==='홍길동 장로'&&+ns[0].weight===500&&ns[0].align==='center'&&Math.abs(ns[0].ax-bigCv.width/2)<2`));
  is('순서: 맡은 이 앞 글자를 블록으로 줄이면 뒤 글자가 따라와 가운데 맞춤',await ev(`INFO.find(o=>o.id==='a2').body='특별찬양\\n옥수교회 윤광웅 장로';drawSlide();await W(200);const g=()=>edOf(bigCv).lay.regions.find(r=>r.k==='inotice');const a=g();const sc=edOf(bigCv).sc,ov=SLIDE_OV[sc.ovKey]||(SLIDE_OV[sc.ovKey]={});ov.runs=JSON.stringify([{k:'inotice',t:'옥수교회',n:0,s:{size:1.5}}]);drawSlide();await W(200);const t=edOf(bigCv).lay.texts.find(t=>t.kind==='inotice'),cv=bigCv,x=cv.getContext('2d');let L=0,R=0;const d=x.getImageData(0,0,cv.width,cv.height).data,r=g(),y0=Math.round(t.y0),y1=Math.round(t.y0+t.lh);let gap=0,run=0;for(let X=0;X<cv.width;X++){let hit=false;for(let Y=y0;Y<y1;Y+=2){const q=(Y*cv.width+X)*4;if(d[q]>235&&d[q+1]>235&&d[q+2]>235){hit=true;break;}}if(hit){if(!L)L=X;R=X;if(L)gap=Math.max(gap,run);run=0;}else if(L)run++;}delete ov.runs;drawSlide();await W(200);return !!t.rl&&Math.abs((L+R)/2-cv.width/2)<cv.width*.02&&(R-L)<a.w&&gap<t.size*.8`));
  is('순서: 맡은 이를 눌러 고치면 글 상자가 한 줄 그대로 (줄이 안 깨짐)',await ev(`startInline('inotice');await W(150);const ta=RICH?$('sbRich'):$('sbInl'),v=RICH?ta.innerText:ta.value,r=edOf(bigCv).lay.regions.find(r=>r.k==='inotice'),z=bigCv.getBoundingClientRect().width/bigCv.width;const ok=!ta.hidden&&v==='옥수교회 윤광웅 장로'&&ta.getBoundingClientRect().width>=r.w*z&&ta.scrollHeight<r.h*z*1.6;endInline(false);INFO.find(o=>o.id==='a2').body='대표기도\\n홍길동 장로';drawSlide();await W(200);return ok`));
  is('순서: 이름 붙여 부름 (순서 내용 · 맡은 이 · 안내 글, 12-03)',await ev(`const sc=edOf(bigCv).sc,l=edOf(bigCv).lay;return edName(l.regions.find(r=>r.k==='ihead'),sc)==='순서 내용'&&edName(l.regions.find(r=>r.k==='inotice'),sc)==='맡은 이'&&edName(l.regions.find(r=>r.k==='inote'),sc)==='안내 글'`));
  is('순서: 따로 고쳐도 한 칸에 합쳐 저장',await ev(`const sc=edOf(bigCv).sc;inC={sc,big:true};saveTextEdit('ihead','특별찬양');const a=INFO.find(o=>o.id==='a2').body;inC={sc:edOf(bigCv).sc,big:true};saveTextEdit('inotice','호산나 찬양대');const b=INFO.find(o=>o.id==='a2').body;inC=null;return a==='특별찬양\\n홍길동 장로'&&b==='특별찬양\\n호산나 찬양대'`));
  is('순서: 기본값을 바꾸면 그 값이 이김',await ev(`LOOK.info.k_notice_hdSize=4;drawSlide();await W(200);const h=edOf(bigCv).lay.texts.find(t=>t.kind==='ihead');const ok=Math.abs(h.size-bigCv.width*.04)<1;delete LOOK.info.k_notice_hdSize;return ok`));
  await ev(`closeSlide();return 1`);
  // 3) 편집 칸에서 글자 고르기 → 고른 글자만 도구
  const pick=async(js)=>{await ev(js);await z(500);return ev(`return JSON.stringify({run:lookRun,bar:$('lookCtl').textContent.includes('고른 글자만')})`);};
  let r=JSON.parse(await pick(`if(window.rs)await rs();setPage('song');await W(400);const ta=$('outText'),i=ta.value.indexOf('온 백성');ta.focus();ta.setSelectionRange(i,i+4);ta.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));return 1`));
  is('찬양 자막 칸: 고르면 그 슬라이드 가사의 "고른 글자만" 도구',r.bar&&r.run.k==='lyrics'&&r.run.t==='온 백성'&&r.run.ov.startsWith('s:'));
  is('색을 바꾸면 그 슬라이드의 그 글자에만',await ev(`const c=$('lookCtl').querySelector('.tp-run')?.parentElement?.querySelector('input[type=color]');c.value='#ff0000';c.dispatchEvent(new Event('input',{bubbles:true}));await W(200);const rs=runParse(SLIDE_OV[lookRun.ov].runs);return rs.length===1&&rs[0].t==='온 백성'&&rs[0].s.color==='#ff0000'&&Object.keys(SLIDE_OV).filter(k=>SLIDE_OV[k].runs).length===1`));
  r=JSON.parse(await pick(`const ta=$('outText'),i=ta.value.indexOf('만복');ta.focus();ta.setSelectionRange(i,i+2);ta.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));return 1`));
  is('찬양 자막 칸: 곡 제목 줄을 고르면 곡 제목',r.bar&&r.run.k==='title');
  r=JSON.parse(await pick(`setPage('word');await W(400);const ed=$('wEd'),i=ed.value.indexOf('독생자');ed.focus();ed.setSelectionRange(i,i+3);ed.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));return 1`));
  is('설교 본문 칸: 고르면 그 슬라이드 본문의 도구',r.bar&&r.run.k==='body'&&r.run.t==='독생자'&&r.run.ov.startsWith('w:'));
  r=JSON.parse(await pick(`setPage('info');await W(300);infoSel=INFO.findIndex(o=>o.id==='a2');renderInfoList();renderInfoEd();await W(150);const el=$('infoEd').querySelector('[data-f=nwho]'),i=el.value.indexOf('홍길동');el.focus();el.setSelectionRange(i,i+3);el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));return 1`));
  is('순서 글 칸: 맡은 이를 고르면 맡은 이의 도구',r.bar&&r.run.k==='inotice'&&r.run.t==='홍길동');
  r=JSON.parse(await pick(`const el=$('infoEd').querySelector('[data-f=nhead]');el.focus();el.setSelectionRange(0,2);el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));return 1`));
  is('순서 글 칸: 순서 이름 칸을 고르면 순서 이름의 도구',r.bar&&r.run.k==='ihead');
  // 크기 칸은 실제로 그려진 크기: 앞서 꾸민 토막과 딱 맞지 않게 골라도(일부·더 넓게) 기본 크기로 속이지 않음, 섞이면 빈칸 (2026-11-29 호감: 44pt 글이 57로 보이던 것)
  is('순서 이름: 꾸민 글 일부만 골라도 크기 칸은 그려진 크기 · 크기가 섞이면 빈칸',await ev(`const o=INFO.find(o=>o.id==='a2'),b0=o.body;o.body='특별기도1 나라와 민족을 위하여\\n홍길동 장로';renderInfoList();renderInfoEd();setPage('slides');await W(500);const sc=slideItems().find(s=>s.ovKey&&s.ovKey.includes(':a2:')),ov0=SLIDE_OV[sc.ovKey];SLIDE_OV[sc.ovKey]={runs:JSON.stringify([{k:'ihead',t:'나라와 민족을 위하여',n:0,s:{size:4.5833}}])};renderShots();setPage('info');await W(400);
     const sz=async t=>{const el=$('infoEd').querySelector('[data-f=nhead]'),i=el.value.indexOf(t);el.focus();el.setSelectionRange(i,i+t.length);el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));await W(400);return ($('tpSize')||{}).value;};
     const a=await sz('나라와 민족을 위하여'),b=await sz('민족을'),c=await sz('특별기도1 나라와');if(ov0)SLIDE_OV[sc.ovKey]=ov0;else delete SLIDE_OV[sc.ovKey];o.body=b0;lookRun=null;renderInfoEd();renderShots();return a==='44'&&b==='44'&&c===''||JSON.stringify([a,b,c])`)===true);
  is('순서 글 칸: 순서 이름 · 맡은 이 두 칸, 고치면 한 칸에 합쳐 저장',await ev(`const o=INFO.find(o=>o.id==='a2'),h=$('infoEd').querySelector('[data-f=nhead]'),w=$('infoEd').querySelector('[data-f=nwho]');if(!h||!w||$('infoEd').querySelector('[data-f=body]'))return false;const a=h.value+'|'+w.value===o.body.replace('\\n','|');w.value='김철수 집사\\n이영희 권사';w.dispatchEvent(new Event('input'));h.value='특별찬양';h.dispatchEvent(new Event('input'));const b=o.body==='특별찬양\\n김철수 집사\\n이영희 권사';renderInfoEd();const c=$('infoEd').querySelector('[data-f=nhead]').value==='특별찬양'&&$('infoEd').querySelector('[data-f=nwho]').value==='김철수 집사\\n이영희 권사';return a&&b&&c`));
  r=JSON.parse(await pick(`infoSel=INFO.findIndex(o=>o.id==='a4');renderInfoEd();await W(150);const el=$('infoEd').querySelector('[data-f=who]');el.focus();el.setSelectionRange(0,3);el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));return 1`));
  is('설교 글 칸: 설교자를 고르면 설교자의 도구',r.bar&&r.run.k==='itime');
  await ev(`const ta=$('outText');ta.focus();ta.setSelectionRange(3,3);ta.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));return 1`);
  is('그냥 누르기(고른 글자 없음)는 도구를 안 바꿈',await ev(`return lookRun&&lookRun.k==='itime'`));
  // 줄바꿈: 순서 이름·표지 제목·설교 제목은 Enter로 줄을 바꾸고, 다른 한 줄 칸은 Enter가 저장
  const enter=async()=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='keyDown'?{text:'\r'}:{})},S);await z(250);};
  const typeIn=async t=>{await send('Input.insertText',{text:t},S);await z(120);};
  const mlCase=async(p,k,setup,check)=>{await prep(p,'full',true);await ev(`${setup};drawSlide();await W(250);startInline('${k}');await W(200);if(RICH){$('sbRich').focus();const n=richRead().length;richSetSel([n,n]);return 1;}const t=$('sbInl');t.focus();t.setSelectionRange(t.value.length,t.value.length);return 1`);await enter();
    const open=await ev(`return RICH?$('sbRich').innerText.includes('\\n'):!$('sbInl').hidden&&$('sbInl').value.includes('\\n')`);await typeIn('둘째줄');await ev(`endInline(true);await W(400);return 1`);const r=await ev(check);await ev(`closeSlide();return 1`);return open&&r;};
  is('순서 이름: Enter로 줄 바꿈 → 두 줄로 그리고 맡은 이는 그대로',await mlCase('info:a2','ihead',`INFO.find(o=>o.id==='a2').body='특별기도1\\n부회장 석은옥 목사'`,`const o=INFO.find(o=>o.id==='a2'),l=edOf(bigCv).lay,h=l.texts.find(t=>t.kind==='ihead'),n=l.texts.find(t=>t.kind==='inotice'),hr=l.regions.find(r=>r.k==='ihead'),nr=l.regions.find(r=>r.k==='inotice');return o.body==='특별기도1\\u2028둘째줄\\n부회장 석은옥 목사'&&h.lines.join('|')==='특별기도1|둘째줄'&&n.lines.join()==='부회장 석은옥 목사'&&nr.y>=hr.y+hr.h-1&&infoName(o)==='특별기도1 둘째줄'`));
  is('순서 이름 두 줄: 편집 칸에도 두 줄, 고쳐도 그대로',await ev(`setPage('info');await W(300);infoSel=INFO.findIndex(o=>o.id==='a2');renderInfoEd();await W(150);const h=$('infoEd').querySelector('[data-f=nhead]');const a=h.tagName==='TEXTAREA'&&h.value==='특별기도1\\n둘째줄';h.value='특별기도1\\n나라와 민족을 위하여';h.dispatchEvent(new Event('input'));const o=INFO.find(o=>o.id==='a2');const b=o.body==='특별기도1\\u2028나라와 민족을 위하여\\n부회장 석은옥 목사';setPage('slides');await W(300);return a&&b`));
  is('표지 큰 제목: Enter로 줄 바꿈 → 두 줄, 띠는 그 아래',await mlCase('info:a1','ititle',`INFO.find(o=>o.id==='a1').title='감사주일'`,`const o=INFO.find(o=>o.id==='a1'),l=edOf(bigCv).lay,t=l.texts.find(t=>t.kind==='ititle'),tr=l.regions.find(r=>r.k==='ititle'),br=l.regions.find(r=>r.k==='bandr'||r.k==='iband');return o.title==='감사주일\\n둘째줄'&&t.lines.length===2&&(!br||br.y>=tr.y+tr.h-2)`));
  is('설교 제목: Enter로 줄 바꿈 → 두 줄, 방송 자막에선 한 줄',await mlCase('info:a4','ititle',`INFO.find(o=>o.id==='a4').title='설교제목'`,`const o=INFO.find(o=>o.id==='a4'),t=edOf(bigCv).lay.texts.find(t=>t.kind==='ititle');return o.title==='설교제목\\n둘째줄'&&t.lines.length===2`)&&await ev(`look('info:a4','cap');openSlide(all().findIndex(s=>shotKey(s)===shotKey(find('info:a4'))));await W(300);const ok=!edOf(bigCv).lay.texts.some(t=>t.lines.some(l=>l.includes('\\n')))&&edOf(bigCv).lay.texts.some(t=>t.lines.join('').includes('설교제목'));closeSlide();look('info:a4','full');INFO.find(o=>o.id==='a4').title='설교제목';return ok`));
  {await prep('info:a4','full',true);await ev(`startInline('itime');await W(200);const t=$('sbInl');t.focus();return 1`);await enter();
   is('설교자(한 줄 칸): Enter는 저장하고 닫힘',await ev(`return $('sbInl').hidden&&!String(INFO.find(o=>o.id==='a4').who).includes('\\n')`));await ev(`closeSlide();return 1`);}
  // 고른 글자만 도구: 항목 도구와 같은 배치 (자간 열림 · 줄간격·정렬은 흐리게)
  is('고른 글자만 도구: 크기·자간·줄간격·정렬 칸이 항목 도구와 같은 자리, 줄간격·정렬은 문단 전체에 적용 (2026-11-29)',await ev(`await prep0('info:a2');const sc=edOf(bigCv).sc;INFO.find(o=>o.id==='a2').body='대표기도\\n홍길동 장로';drawSlide();await W(200);lookRun={k:'inotice',ov:edOf(bigCv).sc.ovKey,t:'홍길동',n:0};lookPickK='inotice';lookPane='text';edSel(bigCv,['inotice']);buildLookUI();await W(250);
    const g=id=>$(id);const a=!!g('tpSize')&&!g('tpSize').disabled&&!!g('tpSp')&&!g('tpSp').disabled&&!!g('tpLh')&&!g('tpLh').disabled&&[...document.querySelectorAll('#lookCtl .tp-al button')].length===4&&[...document.querySelectorAll('#lookCtl .tp-al button')].slice(0,3).every(b=>!b.disabled);document.querySelectorAll('#lookCtl .tp-al button')[2].click();await W(250);const al=edOf(bigCv).lay.texts.find(t=>t.kind==='inotice').align==='right'&&!!lookRun;
    {const t0=edOf(bigCv).lay.texts.find(t=>t.kind==='inotice');g('tpSp').value=t0.size/2*.4;}g('tpSp').dispatchEvent(new Event('input',{bubbles:true}));g('tpSp').dispatchEvent(new Event('change',{bubbles:true}));await W(250);const rs=runParse(SLIDE_OV[edOf(bigCv).sc.ovKey].runs),t=edOf(bigCv).lay.texts.find(t=>t.kind==='inotice'),seg=t.rl&&t.rl[0]&&t.rl[0][0];
    const b=rs[0]&&Math.abs(rs[0].s.sp-40)<.1&&seg&&Math.abs(seg[2].sp-40)<.1&&Math.abs(segT(t,seg[2]).sp-t.size*.4)<.5;delete SLIDE_OV[edOf(bigCv).sc.ovKey].runs;lookRun=null;closeSlide();return a&&b&&al||JSON.stringify({a,b,al})`)===true);
  // 파워포인트 단위 (2026-11-29 호감): 크기 pt · 자간 pt · 줄간격 배수(1.0=글자 크기 1.2배) · 위치 cm. 저장 값은 그대로
  is('편집 도구 숫자는 파워포인트 단위: 자간 pt · 줄간격 배수 · 위치 cm, 고치면 같은 비율로 저장',await ev(`await prep0('info:a2');edSel(bigCv,['inotice']);lookRun=null;lookPickK='inotice';lookPane='text';buildLookUI();await W(250);const sc=edOf(bigCv).sc,t=edOf(bigCv).lay.texts.find(t=>t.kind==='inotice'),u=id=>$(id).closest('label').textContent;
     const lh=+$('tpLh').value,okLh=Math.abs(lh-t.lh/t.size/1.2)<.02&&u('tpLh').includes('배수'),okSp=u('tpSp').includes('pt')&&Math.abs(+$('tpSp').value-t.sp/2)<.06;
     $('tpLh').value=1.5;$('tpLh').dispatchEvent(new Event('change',{bubbles:true}));await W(250);const t2=edOf(bigCv).lay.texts.find(t=>t.kind==='inotice'),okSet=Math.abs(t2.lh/t2.size-1.8)<.01;
     lookPane='place';buildLookUI();await W(200);const r=edOf(bigCv).lay.regions.find(q=>q.k==='inotice'),okX=u('tpX').includes('cm')&&Math.abs(+$('tpX').value-r.x/1920*33.867)<.06;
     closeSlide();return okLh&&okSp&&okSet&&okX||JSON.stringify({okLh,okSp,okSet,okX,lh})`)===true);
  // 방송 자막: 맡은 이·설교자도 한 덩어리 같은 굵기
  await prep('info:a2','cap',true);
  is('방송 자막 이름표: 맡은 이는 한 덩어리·같은 굵기 (안내 글 굵기를 따름)',await ev(`INFO.find(o=>o.id==='a2').body='특별찬양\\n옥수교회 윤광웅 장로';drawSlide();await W(250);const ts=edOf(bigCv).lay.texts.filter(t=>t.lines.join('').trim());const m=ts.find(t=>t.lines.join().includes('옥수교회 윤광웅 장로'));const ok=!!m&&m.lines.join()==='옥수교회 윤광웅 장로'&&!ts.some(t=>t.lines.join()==='옥수교회')&&+m.weight===+lv(LOOK.info,'cWeight','info');INFO.find(o=>o.id==='a2').body='대표기도\\n홍길동 장로';closeSlide();return ok`));
  await prep('info:a4','cap',true);
  is('방송 자막 설교: 설교자는 한 덩어리',await ev(`INFO.find(o=>o.id==='a4').who='총회장 정동균 목사';drawSlide();await W(250);const ts=edOf(bigCv).lay.texts;const ok=ts.some(t=>t.lines.join()==='총회장 정동균 목사')&&!ts.some(t=>t.lines.join()==='총회장');closeSlide();return ok`));
  // 고치면 화면이 위로 튀지 않음 (미리보기를 다시 그려도 스크롤 그대로)
  is('미리보기: 아래로 내려 둔 채 설정을 바꿔도 스크롤 그대로',await ev(`if(window.rs)await rs();setPage('slides');shotSel='all';renderShots();await W(700);const se=document.scrollingElement;se.scrollTop=Math.min(700,se.scrollHeight-innerHeight-10);await W(200);const y0=se.scrollTop;LOOK.info.footer='바꿈 '+Date.now();saveLook();renderShots();await W(700);const y1=se.scrollTop;return y0>200&&Math.abs(y1-y0)<3`));
  is('오른쪽 미리보기: 안에서 내려 둔 스크롤이 다시 그려도 그대로',await ev(`setPage('word');await W(700);const b=document.querySelector('#pvWord [data-pvbody]');b.scrollTop=Math.min(300,b.scrollHeight-b.clientHeight);await W(150);const y0=b.scrollTop;renderPv();await W(300);return Math.abs(b.scrollTop-y0)<3&&(y0>0||b.scrollHeight<=b.clientHeight+2)`));
  await ev(`setPage('slides');await W(300);return 1`);
  // 4) 미리보기 Shift 여러 개 고르기
  await ev(`if(window.rs)await rs();closeSlide?.();setPage('slides');shotSel='all';renderShots();await W(600);return 1`);
  is('위쪽 탭: Shift로 두 묶음을 고르면 두 묶음 슬라이드만',await ev(`const tabs=[...document.querySelectorAll('#gtabs .gtab')];tabs[0].click();await W(400);tabs[1]=document.querySelectorAll('#gtabs .gtab')[1];tabs[1].dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}));await W(500);const g=songGroups(),want=g[0].items.length+g[1].items.length,n=document.querySelectorAll('#shots .shotw').length,on=document.querySelectorAll('#gtabs .gtw.on').length;
    document.querySelectorAll('#gtabs .gtab')[1].dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}));await W(500);const n2=document.querySelectorAll('#shots .shotw').length;$('gtAll').click();await W(500);return Array.isArray(shotSel)===false&&on===2&&n===want&&n2===g[0].items.length`));
  is('슬라이드: Shift로 여러 장 고르면 "고른 N장"으로 한 번에 바꿈',await ev(`const all0=[...document.querySelectorAll('#shots .shotw')],ws=[...all0.filter(w=>w.dataset.k.startsWith('word:')).slice(0,2),all0[0]];const b=i=>ws[i].querySelector('.shot');b(0).dispatchEvent(new MouseEvent('click',{bubbles:true}));await W(300);b(1).dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}));await W(300);
    const a=allShots(),k0=a.find(s=>shotKey(s)===ws[0].dataset.k).ovKey,k1=a.find(s=>shotKey(s)===ws[1].dataset.k).ovKey,lab=document.querySelector('.lkscope [data-sc=slide]').textContent;
    lookScope='slide';buildLookUI();const inp=[...document.querySelectorAll('#lookBox input[type=number]')].find(i=>!i.disabled&&i.offsetParent);const v0=+inp.value;inp.value=v0+3;inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));await W(300);
    const o0=JSON.stringify(SLIDE_OV[k0]||{}),o1=JSON.stringify(SLIDE_OV[k1]||{});b(2).dispatchEvent(new MouseEvent('click',{bubbles:true}));await W(300);return lab==='고른 2장'&&o0!=='{}'&&o0===o1&&selKeys.size===0`));
  // 크게 보기 고치기 칸에서 글자를 끌어 고른 채 오른쪽 B: 칸이 열린 채 고른 글자에만 먹고, 저장하면 항목 전체는 그대로 (2026-11-28, 누름이 바뀌기 전 '항목 전체' 단추에 먹던 것 · 파워포인트처럼 칸이 안 닫힘)
  {await ev(`await prep0('info:a2');INFO.find(o=>o.id==='a2').body='특별기도1\\n부회장 석은옥 목사';drawSlide();await W(300);window.W0=JSON.stringify([LOOK.info.weight2,SLIDE_OV[edOf(bigCv).sc.ovKey]?.weight2]);return 1`);
   const R=JSON.parse(await ev(`const r=edOf(bigCv).lay.regions.find(q=>q.k==='inotice'),b=bigCv.getBoundingClientRect(),zz=b.width/bigCv.width;return JSON.stringify({x:b.left+r.x*zz,y:b.top+r.y*zz,w:r.w*zz,h:r.h*zz})`)),y=R.y+R.h/2;
   await dbl([R.x+R.w/2,y]);await z(300);await drag([R.x+3,y],[R.x+R.w*.33,y]);await z(200);
   const sel=await ev(`if(RICH)return RICH.sel?richRead().slice(RICH.sel[0],RICH.sel[1]).map(x=>x.c).join(''):'';const t=$('sbInl');return t.hidden?'':t.value.slice(t.selectionStart,t.selectionEnd)`);
   const B=JSON.parse(await ev(`const b=document.querySelector('#lookCtl .tp-run')&&document.querySelector('#lookCtl .tp-sty button');if(!b)return 'null';const r=b.getBoundingClientRect();return JSON.stringify([r.left+r.width/2,r.top+r.height/2])`));if(B)await click(B);await z(400);const still=await ev(`return !!RICH&&!$('sbRich').hidden&&!!RICH.sel`);await ev(`endInline(true);await W(300);return 1`);
   if(!(B&&still&&sel==='부회장'))console.log('  ',JSON.stringify({B,still,sel,cp:await ev(`return $('sbRich').style.clipPath+'|'+$('sbInl').style.clipPath`)}));
   is('고치기 칸에서 고른 글자만 B: 칸이 열린 채 그 글자에만 먹고 항목 전체는 그대로',!!B&&still&&sel==='부회장'&&await ev(`const sc=edOf(bigCv).sc,r=runParse((SLIDE_OV[sc.ovKey]||{}).runs).find(q=>q.k==='inotice'&&q.t==='부회장');const ok=!!r&&r.s.weight>=600&&JSON.stringify([LOOK.info.weight2,SLIDE_OV[sc.ovKey]?.weight2])===W0;INFO.find(o=>o.id==='a2').body='대표기도\\n홍길동 장로';closeSlide();return ok`));}
  // 꾸민 모양 그대로 고치기 칸 (파워포인트처럼 1단계 · 순서 슬라이드, 2026-11-28): 열어도 화면과 같은 크기·줄 · 고치는 중에 꾸며도 칸이 안 닫힘
  {const set=`await prep0('info:a2');INFO.find(o=>o.id==='a2').body='특별기도1 나라와 민족을 위하여\\n부회장 석은옥 목사';const sc=edOf(bigCv).sc;SLIDE_OV[sc.ovKey]={runs:JSON.stringify([{k:'ihead',t:'나라와 민족을 위하여',n:0,s:{size:4.2}},{k:'inotice',t:'석은옥 목사',n:0,s:{weight:800}}])};drawSlide();await W(400);return 1`;
   const keyM=async(k,mod)=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:k.length===1?'Key'+k.toUpperCase():k,windowsVirtualKeyCode:k.length===1?k.toUpperCase().charCodeAt(0):k==='Escape'?27:13,modifiers:mod||0},S);await z(250);};
   await ev(set);
   // 1) 열었을 때: 줄 수 · 줄마다 글자 크기 · 줄 가운데 높이·가로 가운데가 화면 그림과 같음
   const same=await ev(`startInline('ihead');await W(300);if(!RICH)return 'rich 칸이 안 열림';const b=$('sbRich'),c=bigCv.getBoundingClientRect(),z=c.width/bigCv.width,t=edOf(bigCv).lay.texts.find(q=>q.kind==='ihead'),ls=[...b.children],bad=[];
     if(ls.length!==t.lines.length)bad.push('줄 수 '+ls.length+'/'+t.lines.length);
     ls.forEach((ln,i)=>{const sp=ln.querySelector('span');if(!sp)return bad.push(i+'줄 비었음');const seg=t.rl&&t.rl[i]&&t.rl[i].length?segT(t,t.rl[i][0][2]):t,fs=parseFloat(getComputedStyle(sp).fontSize);if(Math.abs(fs-seg.size*z)>.6)bad.push(i+'줄 크기 '+fs.toFixed(1)+'/'+(seg.size*z).toFixed(1));
       const r=document.createRange();r.selectNodeContents(ln);const q=r.getBoundingClientRect(),cy=c.top+(t.y0+t.lh*(i+.5))*z,cx=c.left+t.ax*z;if(Math.abs((q.top+q.bottom)/2-cy)>5)bad.push(i+'줄 높이 '+Math.round((q.top+q.bottom)/2-cy));if(t.align==='center'&&Math.abs((q.left+q.right)/2-cx)>6)bad.push(i+'줄 가로 '+Math.round((q.left+q.right)/2-cx));});
     endInline(false);await W(200);return bad.join(', ')`);
   if(same)console.log('  '+same);is('꾸민 칸: 꾸민 글자가 섞여도 열면 화면과 같은 크기·줄·자리',!same);
   // 2) 맡은 이를 열고 '부회장' 끌어 고른 뒤 ⌘B: 칸은 열린 채, 저장하면 '부회장'만 굵고 '석은옥 목사' 꾸밈은 그대로
   const R=JSON.parse(await ev(`const r=edOf(bigCv).lay.regions.find(q=>q.k==='inotice'),b=bigCv.getBoundingClientRect(),zz=b.width/bigCv.width;return JSON.stringify({x:b.left+r.x*zz,y:b.top+r.y*zz,w:r.w*zz,h:r.h*zz})`)),y=R.y+R.h/2;
   await dbl([R.x+R.w/2,y]);await z(300);await drag([R.x+3,y],[R.x+R.w*.3,y]);await z(200);await keyM('b',4);
   const open1=await ev(`return !!RICH&&!!RICH.sel&&richRead().slice(RICH.sel[0],RICH.sel[1]).map(x=>x.c).join('')==='부회장'&&+getComputedStyle($('sbRich').querySelector('span')).fontWeight>=600`);
   await click([R.x+R.w+260,R.y+R.h*3]);await z(500);
   is('꾸민 칸: 고르고 ⌘B → 칸이 열린 채 그 글자만 굵게, 바깥 누르면 저장 · 다른 꾸밈은 그대로',open1&&await ev(`const rs=runParse((SLIDE_OV[edOf(bigCv).sc.ovKey]||{}).runs);return !RICH&&rs.some(q=>q.k==='inotice'&&q.t==='부회장'&&q.s.weight>=600)&&rs.some(q=>q.k==='inotice'&&q.t==='석은옥 목사'&&q.s.weight===800)&&rs.some(q=>q.k==='ihead'&&q.s.size===4.2)`));
   // 3) 한글을 쳐도 꾸밈이 남고 글이 저장됨 · Esc는 다 버림
   await ev(set);await dbl([R.x+R.w/2,y]);await z(300);await ev(`const n=richRead().length;richSetSel([n,n]);return 1`);
   await send('Input.imeSetComposition',{text:'ㄴ',selectionStart:1,selectionEnd:1},S);await send('Input.imeSetComposition',{text:'님',selectionStart:1,selectionEnd:1},S);await send('Input.insertText',{text:'님'},S);await z(300);
   await click([R.x+R.w+260,R.y+R.h*3]);await z(500);
   const typed=await ev(`const o=INFO.find(o=>o.id==='a2'),rs=runParse((SLIDE_OV[edOf(bigCv).sc.ovKey]||{}).runs);return o.body.endsWith('석은옥 목사님')&&rs.some(q=>q.k==='inotice'&&q.t.startsWith('석은옥 목사')&&q.s.weight===800)`);
   await dbl([R.x+R.w/2,y]);await z(300);await drag([R.x+3,y],[R.x+R.w*.3,y]);await keyM('b',4);await typeIn('바뀜');await keyM('Escape');await z(300);
   const esc=await ev(`const o=INFO.find(o=>o.id==='a2'),rs=runParse((SLIDE_OV[edOf(bigCv).sc.ovKey]||{}).runs);return !RICH&&o.body.endsWith('부회장 석은옥 목사님')&&!rs.some(q=>q.t==='부회장')`);
   if(!typed||!esc)console.log('  한글',typed,'Esc',esc);is('꾸민 칸: 한글을 쳐도 꾸밈이 남아 저장되고, Esc는 고친 글·꾸밈을 다 버림',typed&&esc);
   await ev(`INFO.find(o=>o.id==='a2').body='대표기도\\n홍길동 장로';delete SLIDE_OV[edOf(bigCv).sc.ovKey];closeSlide();return 1`);}
  // 고치기 칸 테두리: 찬양(예전 칸)과 순서(꾸민 칸)가 같은 규칙 · 1px 파란 점 (2026-11-29 호감)
  {const look=`const t=document.activeElement,c=getComputedStyle(t);return JSON.stringify([c.outlineStyle,c.outlineWidth,c.outlineColor,c.outlineOffset,c.boxShadow,c.borderRadius])`;
   const a=await ev(`if(window.rs)await rs();openSlide(all().findIndex(s=>s.ed==='song'&&!s.blank));await W(400);startInline('lyrics');await W(200);${look}`);await ev(`endInline(false);closeSlide();return 1`);
   const b=await ev(`await prep0('info:a2');startInline('ihead');await W(200);${look}`);await ev(`endInline(false);closeSlide();return 1`);
   if(a!==b)console.log('  찬양',a,'순서',b);is('고치기 칸 테두리: 찬양·순서 같은 모양 (1px 파란 점, 번짐 없음)',a===b&&JSON.parse(a)[0]==='dotted'&&JSON.parse(a)[1]==='1px'&&JSON.parse(a)[4]==='none');}
  // 고른 슬라이드: 아래쪽 떠 있는 막대로 지우기 (스크롤해도 보임) · Delete 키 · 되돌리기 (2026-11-29 호감)
  {const keyD=async()=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Delete',code:'Delete',windowsVirtualKeyCode:46},S);await z(300);};
   await ev(`if(window.rs)await rs();setPage('slides');await W(500);return 1`);const n0=await ev(`return allShots().length`);
   const r1=await ev(`const w=[...document.querySelectorAll('#shots .shotw')];const i=w[0].querySelector('.shotck input');i.click();await W(200);window.scrollTo(0,document.body.scrollHeight);document.querySelector('.shotcol')?.scrollIntoView({block:'end'});await W(300);const f=$('selFloat'),b=f.getBoundingClientRect();return JSON.stringify({shown:!f.hidden,inView:b.bottom<=innerHeight+1&&b.top>=0,txt:$('selFloatN').textContent,btns:[...$('selFloat').children].map(e=>e.textContent).join('|')})`);
   await ev(`$('selFloatDel').click();await W(400);return 1`);const n1=await ev(`return allShots().length`);const hid=await ev(`return $('selFloat').hidden`);
   await ev(`document.querySelector('#toast button')?.click();await W(400);return 1`);const n2=await ev(`return allShots().length`);
   await ev(`document.activeElement?.blur();const i=document.querySelector('#shots .shotw .shotck input');i.click();await W(200);i.blur();return 1`);await keyD();const n3=await ev(`return allShots().length`);
   await ev(`document.querySelector('#toast button')?.click();await W(400);return 1`);
   const R=JSON.parse(r1);const ok=R.shown&&R.inView&&R.txt==='1장 선택'&&R.btns==='1장 선택|선택해제|삭제'&&n1===n0-1&&hid&&n2===n0&&n3===n0-1;if(!ok)console.log('  ',r1,n0,n1,hid,n2,n3);
   is('고른 슬라이드: 아래 떠 있는 막대(스크롤해도 보임)로 지우고 되돌리기 · Delete 키로도 지움',ok);}
  // 미리보기에서 항목을 지운 뒤 ⌘Z로 되돌리고 ⌘⇧Z로 다시 (12-07 호감: 실수로 지웠는데 못 되돌림)
  {const kk=async(key,code,vk,mod)=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:vk,modifiers:mod||0},S);await z(350);};
   await ev(`if(window.rs)await rs();closeSlide&&closeSlide();shotSel='all';setPage('slides');renderShots();await W(600);document.activeElement?.blur();
     const cv=document.querySelector('#shots canvas'),c=edOf(cv);window._U={cv,key:c.sc.ovKey,k:c.lay.regions.map(r=>r.k).find(k=>!k.startsWith('o:'))};edSel(cv,[_U.k]);await W(200);return 1`);
   const hid=()=>ev(`return !!(SLIDE_OV[_U.key]||{})['hide_'+_U.k]`);
   await kk('Delete','Delete',46);const a=await hid();
   await kk('z','KeyZ',90,4);const b=await hid();
   await kk('z','KeyZ',90,4|8);const c=await hid();
   await kk('z','KeyZ',90,4);const d=await hid();
   if(!(a&&!b&&c&&!d))console.log('  지움·되돌림·다시·되돌림',a,b,c,d);
   is('미리보기: 항목 지움(Delete) → ⌘Z 되돌림 → ⌘⇧Z 다시 → ⌘Z (고른 것이 풀려도)',a&&!b&&c&&!d);}
  // 슬라이드 한 장(골라서 삭제) · 곡 통째(칩 ×) 지우기도 ⌘Z 되돌림 · ⌘⇧Z 다시 · 알림 '되돌리기' 뒤에도 ⌘⇧Z (12-07 호감)
  {const kk=async(mod)=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'z',code:'KeyZ',windowsVirtualKeyCode:90,modifiers:mod},S);await z(400);};
   const st=()=>ev(`return allShots().length+'|'+songGroups().length+'|'+$('outText').value.length`);
   await ev(`if(window.rs)await rs();closeSlide&&closeSlide();shotSel='all';setPage('slides');renderShots();await W(600);document.activeElement?.blur();return 1`);
   const s0=await st();
   await ev(`document.querySelector('#shots .shotw .shotck input').click();await W(200);$('selFloatDel').click();await W(400);document.activeElement?.blur();return 1`);const s1=await st();
   await kk(4);const s2=await st();await kk(4|8);const s3=await st();await kk(4);const s4=await st();
   await ev(`const w=[...$('gtabs').querySelectorAll('.gtw')].find(w=>w.querySelector('.stag.s'));w.querySelector('.gtx').click();await W(400);document.activeElement?.blur();return 1`);const s5=await st();
   await kk(4);const s6=await st();await kk(4|8);const s7=await st();await kk(4);
   await ev(`const w=[...$('gtabs').querySelectorAll('.gtw')].find(w=>w.querySelector('.stag.s'));w.querySelector('.gtx').click();await W(400);$('toast').querySelector('.tundo').click();await W(400);document.activeElement?.blur();return 1`);const s8=await st();await kk(4|8);const s9=await st();await kk(4);const s10=await st();
   const ok=s1!==s0&&s2===s0&&s3===s1&&s4===s0&&s5!==s0&&s6===s0&&s7===s5&&s8===s0&&s9===s5&&s10===s0;
   if(!ok)console.log('  ',[s0,s1,s2,s3,s4,s5,s6,s7,s8,s9,s10].join(' / '));
   is('슬라이드 한 장·곡 통째 지우기: ⌘Z 되돌림 · ⌘⇧Z 다시 · 알림 되돌리기 뒤 ⌘⇧Z',ok);}
  // 띠에서 끝쪽 묶음 칩을 누르면 (더 못 내려가도) 그 칩이 표시되고, 테두리는 칩 전체(× 칸까지) (12-07 호감)
  {const r=await ev(`if(window.rs)await rs();shotSel='all';store.set('shotSel','all');setPage('slides');renderShots();await W(600);scrollTo(0,document.scrollingElement.scrollHeight);await W(500);gtStrip.sync();await W(200);
     const ws=[...$('gtabs').querySelectorAll('.gtw')];if(ws.length<3)return 'few';const want=ws[ws.length-2];want.querySelector('.gtab').click();await W(900);gtStrip.sync();await W(100);
     const cur=$('gtabs').querySelector('.gtw.cur'),cs=cur&&getComputedStyle(cur),tab=cur&&getComputedStyle(cur.querySelector('.gtab'));
     return JSON.stringify({strip:gtStrip.on,same:cur===want,ring:cs&&cs.boxShadow!=='none',tabRing:tab&&tab.boxShadow})`);
   const R=r==='few'?null:JSON.parse(r);if(!R||!(R.strip&&R.same&&R.ring&&R.tabRing==='none'))console.log('  ',r);
   is('띠: 끝쪽 칩을 누르면 그 칩이 표시됨 · 테두리는 칩 전체',!!R&&R.strip&&R.same&&R.ring&&R.tabRing==='none');}
  // 미리보기 위 단추 줄 (2026-11-29 호감 A안): 맨 위에선 여러 줄로 다 보이고, 내리면 화면 위에 한 줄 띠(좌우로 넘김) · 지금 묶음 강조 · 띠 단추로 그 묶음으로 · 접기 단추 없음
  {const r=await ev(`if(window.rs)await rs();shotSel='all';store.set('shotSel','all');setPage('slides');renderShots();await W(500);scrollTo(0,0);await W(300);
     const all=$('gtabs').querySelectorAll('.gtw').length,vis0=[...$('gtabs').querySelectorAll('.gtw')].filter(w=>w.offsetParent).length,noBtn=!document.getElementById('gtMore'),strip0=$('gtBar').classList.contains('strip');
     const top0=$('shots').getBoundingClientRect().top+scrollY;const gs=[...$('shots').children].filter(x=>x.dataset.k);const tgt=gs[Math.min(2,gs.length-1)];scrollTo(0,scrollY+tgt.getBoundingClientRect().top-100);await W(400);
     const strip1=$('gtBar').classList.contains('strip'),b=$('gtBar').getBoundingClientRect(),oneLine=new Set([...$('gtabs').querySelectorAll('.gtw')].map(w=>Math.round(w.getBoundingClientRect().top))).size===1,noShift=Math.abs($('shots').getBoundingClientRect().top+scrollY-top0)<1,cur=$('gtBar').querySelector('.gtw.cur')?.dataset.k;
     const k4=gs[Math.min(4,gs.length-1)].dataset.k;$('gtabs').querySelector('.gtw[data-k="'+k4+'"] .gtab').click();await W(900);const jumped=Math.abs(gs[Math.min(4,gs.length-1)].getBoundingClientRect().top-(b.bottom+8))<40&&shotSel==='all';
     scrollTo(0,0);await W(400);const back=!$('gtBar').classList.contains('strip');return JSON.stringify({all,vis0,noBtn,strip0,strip1,top:Math.round(b.top),oneLine,noShift,cur:cur===tgt.dataset.k,jumped,back})`);
   const R=JSON.parse(r);const ok=R.all>2&&R.vis0===R.all&&R.noBtn&&!R.strip0&&R.strip1&&R.oneLine&&R.noShift&&R.cur&&R.jumped&&R.back;if(!ok)console.log('  ',r);
   is('미리보기 단추 줄: 맨 위에선 다 보임 · 내리면 위에 한 줄 띠(슬라이드 안 밀림) · 지금 묶음 강조 · 띠 단추로 그 묶음으로 내려감 · 올리면 다시 펼침',ok);}
  // 오른쪽 편집 칸 폭: 왼쪽 가장자리를 끌어 조절(260~480px) · 기억 · 두 번 누르면 원래 292px (2026-11-29 호감)
  {await ev(`setPage('slides');await W(300);return 1`);const G=async()=>JSON.parse(await ev(`const r=$('lkGrip').getBoundingClientRect();return JSON.stringify([r.left+r.width/2,r.top+200,Math.round($('pbar').getBoundingClientRect().width)])`));
   const g0=await G();await drag([g0[0],g0[1]],[g0[0]-100,g0[1]]);const g1=await G();await drag([g1[0],g1[1]],[g1[0]-600,g1[1]]);const g2=await G();await drag([g2[0],g2[1]],[g2[0]+600,g2[1]]);const g3=await G();
   const kept=await ev(`return store.get('lkw')`);const pg=await ev(`const p=document.querySelector('#v-home>.page:not([hidden])')||document.querySelector('#v-home>.page');return Math.round(innerWidth-p.getBoundingClientRect().right)>=258`);
   await dbl([g3[0],g3[1]]);const g4=await G();
   const ok=g0[2]===292&&Math.abs(g1[2]-392)<=2&&g2[2]===480&&g3[2]===260&&kept===260&&pg&&g4[2]===292;if(!ok)console.log('  ',JSON.stringify([g0,g1,g2,g3,g4,kept,pg]));
   is('오른쪽 편집 칸: 가장자리를 끌어 폭 조절(260~480) · 기억 · 두 번 누르면 원래대로',ok);}
  // 오른쪽 편집 칸: 이웃한 칸의 밑줄·윗줄이 겹쳐 두 줄로 보이지 않음 (2026-11-29 호감)
  is('오른쪽 편집 칸: 경계선이 두 줄로 겹치지 않음',await ev(`await prep0('info:a2');await W(300);const bad=[];for(const el of document.querySelectorAll('#lookCtl > *')){const nx=el.nextElementSibling;if(!nx||!el.offsetParent||!nx.offsetParent)continue;if(parseFloat(getComputedStyle(el).borderBottomWidth)>0&&parseFloat(getComputedStyle(nx).borderTopWidth)>0)bad.push(el.className+'|'+nx.className);}closeSlide();return bad.length?bad.join(', '):true`)===true);
  // 묶음 머리줄: 이름과 색 고르기는 늘 한 줄, 긴 이름은 … (좁은 미리보기에서도) (2026-11-29 호감)
  is('묶음 머리줄: 이름·색 고르기 한 줄 · 긴 이름은 … · 칸 밖으로 안 넘침',await ev(`const o=INFO.find(o=>o.id==='a2'),b0=o.body;o.body='특별기도2 2만 교회 300만 성도를 위하여 그리고 아주 아주 긴 제목\\n홍길동';setPage('info');infoSel=INFO.indexOf(o);renderInfoList();renderInfoEd();renderPv();await W(500);const bad=[];
     for(const h of document.querySelectorAll('.pvbody .shead, #shots .shead')){if(!h.offsetParent)continue;const b=h.querySelector('b'),w=h.querySelector('.sw');if(!b||!w)continue;const B=b.getBoundingClientRect(),S=w.getBoundingClientRect(),H=h.getBoundingClientRect();if(Math.abs((B.top+B.bottom)/2-(S.top+S.bottom)/2)>4||S.right>H.right+1||B.width<40)bad.push(b.textContent.slice(0,8));}
     const long=[...document.querySelectorAll('.pvbody .shead b')].find(b=>b.textContent.includes('아주 긴'));const cut=!!long&&long.scrollWidth>long.clientWidth&&getComputedStyle(long).textOverflow==='ellipsis';o.body=b0;renderInfoList();renderInfoEd();renderPv();return !bad.length&&cut||JSON.stringify({bad,cut})`)===true);
  // 예배 순서 끌기 (2026-11-29 호감): 설명 글 없음 · 탭과 머리줄에 점 8개 손잡이 · 미리보기 머리줄을 끌면 옅은 머리줄이 커서를 따라오고 놓으면 순서가 바뀜
  {await ev(`shotSel='all';store.set('shotSel','all');setPage('slides');renderShots();await W(500);return 1`);
   const pre=JSON.parse(await ev(`const hs=[...$('shots').querySelectorAll('.sgroup>.shead')];return JSON.stringify({hint:document.querySelector('#v-home').textContent.includes('탭을 끌어'),g1:[...$('gtabs').querySelectorAll('.gtab')].every(b=>b.querySelectorAll('.grip8 circle').length===8),g2:hs.every(h=>h.firstElementChild.classList.contains('grip8')),keys:[...$('shots').children].filter(x=>x.dataset.k).map(x=>x.dataset.k)})`));
   const P=JSON.parse(await ev(`const hs=[...$('shots').querySelectorAll('.sgroup>.shead')];hs[0].scrollIntoView({block:'center'});await W(300);const a=hs[1].querySelector('b').getBoundingClientRect(),b=hs[0].getBoundingClientRect();return JSON.stringify([[a.left+20,a.top+a.height/2],[b.left+40,b.top+2]])`));
   await mouse('mouseMoved',P[0][0],P[0][1]);await mouse('mousePressed',P[0][0],P[0][1]);for(let i=1;i<=6;i++)await mouse('mouseMoved',P[0][0]+(P[1][0]-P[0][0])*i/6,P[0][1]+(P[1][1]-P[0][1])*i/6,{down:true});
   const mid=JSON.parse(await ev(`const g=document.querySelector('.sghost');return JSON.stringify({ghost:!!g&&+getComputedStyle(g).opacity<1,line:!!document.querySelector('#shots .sgline'),faded:!!document.querySelector('.sgroup.sgdrag')})`));
   await mouse('mouseReleased',P[1][0],P[1][1]);await z(700);
   const keys2=JSON.parse(await ev(`return JSON.stringify([...$('shots').children].filter(x=>x.dataset.k).map(x=>x.dataset.k))`));
   const ok=!pre.hint&&pre.g1&&pre.g2&&mid.ghost&&mid.line&&mid.faded&&keys2[0]===pre.keys[1]&&keys2[1]===pre.keys[0];if(!ok)console.log('  ',JSON.stringify({pre,mid,keys2}));
   await ev(`store.set(ordKey(),null);renderShots();return 1`).catch(()=>{});
   is('예배 순서 끌기: 설명 글 없음 · 점 손잡이 · 머리줄을 끌면 옅게 따라오고 놓으면 순서 바뀜',ok);}
  // 편집 2단계: 광고 본문도 꾸민 모양 그대로 칸 · 회색 바탕 없음 · '2. 분가식'만 골라 ⌘B → 그 글자만 굵게 저장 (2026-11-29 호감)
  {await ev(`INFO.push({id:'ad9',k:'ad',title:'교회소식',body:'1. 새가족 환영\\n환영합니다\\n\\n2. 분가식\\n돌아오는 주일 2부 예배 시\\n- 청소년 목자 임명: 이시우'});renderInfoList();setPage('slides');renderShots();await W(500);const sc=slideItems().find(s=>s.iid==='ad9'&&(s.lines||[]).join().includes('분가식'));openSlide(allShots().findIndex(s=>s.ovKey===sc.ovKey));await W(500);startInline('ibody');await W(300);
     if(RICH){$('sbRich').focus();richSetSel([0,6]);document.dispatchEvent(new Event('selectionchange'));}return 1`);
   const open1=await ev(`const a=[!!RICH,$('sbInl').hidden,getComputedStyle($('sbRich')).backgroundColor,RICH&&richRead().slice(0,6).map(x=>x.c).join('')];return a[0]&&a[1]&&a[2]==='rgba(0, 0, 0, 0)'&&a[3]==='2. 분가식'||JSON.stringify(a)`);
   for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'b',code:'KeyB',windowsVirtualKeyCode:66,modifiers:4},S);await z(300);
   const r=await ev(`endInline(true);await W(400);const sc=edOf(bigCv).sc,rs=runParse((SLIDE_OV[sc.ovKey]||{}).runs),t=edOf(bigCv).lay.texts.find(t=>t.kind==='ibody');const ok=rs.length===1&&rs[0].k==='ibody'&&rs[0].t==='2. 분가식'&&rs[0].s.weight>=600&&!!(t.rl&&t.rl[0]&&t.rl[0].length)&&!(t.rl[1]&&t.rl[1].length);
     delete SLIDE_OV[sc.ovKey];closeSlide();INFO=INFO.filter(o=>o.id!=='ad9');renderInfoList();return ok||JSON.stringify({rs,rl:t.rl})`);
   if(!(open1===true&&r===true))console.log('  ',open1,r);is('광고 본문: 꾸민 모양 그대로 칸(회색 없음) · 한 줄만 골라 ⌘B → 그 글자만 굵게',open1===true&&r===true);}
  // 편집 네 가지 (2026-11-29 호감): 설교 제목 정렬·줄간격 · 순서 이름 줄간격 · 항목 전체로 크기를 바꾸면 고른 글자 크기도 맞춰짐 · 고른 글자만이면 범위 단추 흐림
  {const r=await ev(`if(window.rs)await rs();INFO.push({id:'sm9',k:'sermon',title:'사도행전에서 가르침 받는\\n오순절 신앙',sub:'',ref:'요 3:16',who:'정목사'});INFO.push({id:'nt9',k:'notice',body:'특별기도3\\u2028대표회장님 사역과 총회 임원들\\n심덕원 목사'});renderInfoList();setPage('slides');renderShots();await W(500);
     const open=async id=>{const sc=slideItems().find(s=>s.iid===id);closeSlide();await W(100);openSlide(allShots().findIndex(s=>s.ovKey===sc.ovKey));await W(500);return edOf(bigCv).sc;};
     const pick=async k=>{edSel(bigCv,[k]);lookPickK=k;lookPane='text';lookRun=null;buildLookUI();await W(250);};const T=k=>edOf(bigCv).lay.texts.find(t=>(t.el||t.kind)===k);const setN=async(id,v)=>{$(id).value=v;$(id).dispatchEvent(new Event('change',{bubbles:true}));await W(300);};
     await open('sm9');await pick('ititle');const al0=T('ititle').align,alOn=!document.querySelectorAll('#lookCtl .tp-al button')[2].disabled;document.querySelectorAll('#lookCtl .tp-al button')[2].click();await W(300);const alR=T('ititle').align==='right';
     const lh0=+$('tpLh').value;await setN('tpLh',1.5);const lhS=Math.abs(T('ititle').lh/T('ititle').size-1.8)<.02;
     const sc2=await open('nt9');await pick('ihead');const h0=+$('tpLh').value;await setN('tpLh',1.25);const hS=Math.abs(T('ihead').lh/T('ihead').size-1.5)<.02;
     SLIDE_OV[sc2.ovKey]={...(SLIDE_OV[sc2.ovKey]||{}),runs:JSON.stringify([{k:'ihead',t:'대표회장님',n:0,s:{size:4.5833,weight:800}}])};lookScope='slide';lookSlideKey=sc2.ovKey;await pick('ihead');await setN('tpSize',60);
     const rs2=runParse((SLIDE_OV[sc2.ovKey]||{}).runs),stripped=rs2.length===1&&!('size' in rs2[0].s)&&rs2[0].s.weight===800;
     lookRun={k:'ihead',ov:sc2.ovKey,t:'대표회장님',n:0};buildLookUI();await W(250);const dim=[...document.querySelectorAll('#lookCtl .lkscope [data-sc]')].every(b=>b.disabled)&&document.querySelector('#lookCtl .lkscope').textContent.includes('이 장에만');
     lookRun=null;closeSlide();INFO=INFO.filter(o=>o.id!=='sm9'&&o.id!=='nt9');renderInfoList();if(window.rs)await rs();
     return JSON.stringify({al0,alOn,alR,lh0,lhS,h0,hS,stripped,dim})`);
   const R=JSON.parse(r),ok=R.al0==='center'&&R.alOn&&R.alR&&Math.abs(R.lh0-1)<.01&&R.lhS&&Math.abs(R.h0-1)<.01&&R.hS&&R.stripped&&R.dim;if(!ok)console.log('  ',r);
   is('설교 제목 정렬·줄간격 · 순서 이름 줄간격(기본 1.0배수) · 항목 크기를 바꾸면 고른 글자 크기만 지움 · 고른 글자만이면 범위 단추 흐림',ok);}
  // ⌘Z: 꾸민 모양 칸이 열린 채 도구(색)에 포커스가 있어도 그 칸의 되돌리기
  {const r=await ev(`if(window.rs)await rs();await prep0('info:a2');startInline('inotice');await W(300);if(!RICH)return 'rich 없음';$('sbRich').focus();const n=richRead().length;richSetSel([0,n]);richSelDone();await W(300);
     const c=$('tpColor');c.focus();c.value='#ff0000';c.dispatchEvent(new Event('input',{bubbles:true}));await W(300);const red=richRead().some(x=>x.s.color==='#ff0000');return JSON.stringify({red})`);
   for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'z',code:'KeyZ',windowsVirtualKeyCode:90,modifiers:4},S);await z(300);
   const r2=await ev(`const back=!!RICH&&!richRead().some(x=>x.s.color==='#ff0000');endInline(false);closeSlide();if(window.rs)await rs();return back`);
   is('꾸민 모양 칸: 색을 바꾼 뒤 도구에 포커스가 있어도 ⌘Z로 되돌림',JSON.parse(r).red&&r2===true);if(!(JSON.parse(r).red&&r2===true))console.log('  ',r,r2);}
  // 색 조합 (2026-12-03 호감 1·4·7번): 배경 색 동그라미 → 표지 띠·머리표·방송 자막이 그 색의 진한·밝은 조합 · 손으로 바꾼 색은 그대로 · 안 고르면 그대로
  {const r=await ev(`if(window.rs)await rs();const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const hx=d=>'#'+[...d.slice(0,3)].map(v=>v.toString(16).padStart(2,'0')).join('');
     const px=(id,k)=>{const l=drawScreen(cv,allShots().find(s=>s.iid===id),0,{}),q=l.regions.find(r=>r.k===k);if(!q)return null;return hx(cv.getContext('2d').getImageData(Math.round(q.x+4),Math.round(q.y+3),1,1).data);};
     const near=(a,b)=>!!a&&!!b&&[1,3,5].every(i=>Math.abs(parseInt(a.substr(i,2),16)-parseInt(b.substr(i,2),16))<=6);
     const o={};o.b0=px('a1','bandr');songColors['ℹa1']='sunset';songColors['ℹa3']='sunset';const C=ucCombo(allShots().find(s=>s.iid==='a1'));
     o.b1=px('a1','bandr');o.b2=px('a1','band2r');o.t1=px('a3','tagr');o.t2=px('a3','tag2r');LOOK.info.k_cover_bandr_c='#123456';LOOK.info.bandColor='#2f6fd1';o.all=px('a1','bandr');delete LOOK.info.k_cover_bandr_c;LOOK.info.bandColor='#22455F';const sa=allShots().find(s=>s.iid==='a1');SLIDE_OV[sa.ovKey]={...(SLIDE_OV[sa.ovKey]||{}),k_cover_bandr_c:'#123456'};o.man=px('a1','bandr');delete SLIDE_OV[sa.ovKey].k_cover_bandr_c;
     LOOK.info.style='cap';lookChanged();await W(200);o.cap=px('a3','cbox');delete songColors['ℹa1'];delete songColors['ℹa3'];LOOK.info.style='full';lookChanged();
     const sb0=SBG;SBG={...SBG,'g:ℹa3':{b:'k:#3a5a8c',d:0}};const C2=comboOf('#3a5a8c',shade('#3a5a8c',.2));o.solid=px('a3','tagr');o.solidOk=near(o.solid,C2.dk);
     SBG={...sb0,'g:ℹa3':{b:'k:#00b140',d:0}};o.green=px('a3','tagr');
     await bgLoad('sky-3');SBG={...sb0,'g:ℹa1':{b:'sky-3',d:20}};await W(200);const s1=allShots().find(s=>s.iid==='a1'),C3=ucCombo(s1);o.photo=px('a1','bandr');o.photoOk=!!C3&&near(o.photo,C3.dk)&&!near(o.photo,'#22455f');SBG=sb0;if(window.rs)await rs();
     return JSON.stringify({o,C,ok:near(o.b0,'#22455f')&&near(o.b1,C.dk)&&near(o.b2,C.lt)&&near(o.t1,C.dk)&&near(o.t2,C.lt)&&near(o.all,C.dk)&&near(o.man,'#123456')&&near(o.cap,C.cm)&&o.solidOk&&near(o.green,'#22455f')&&o.photoOk})`);
   const o=JSON.parse(r);if(!o.ok)console.log('  ',r);is('색 조합: 색 동그라미·보관함 단색·사진 → 표지 띠·머리표·방송 자막이 진한·밝은 조합 · 전체 띠 색보다 이김 · 초록 화면·이 슬라이드에만 고른 띠 색·안 고른 묶음은 그대로',o.ok);}
  // 설교 제목 새 배치 (2026-12-03 호감 12번 시안 B): 새 예배는 제목 정가운데 · 작은 글 위 · 본문·설교자 아래 오른쪽 차례로 · 예전 예배는 그대로
  {const r=await ev(`if(window.rs)await rs();const f=v=>mkLook(v).info.k_sermon_sLay,cv=document.createElement('canvas');cv.width=1920;cv.height=1080;
     const g=()=>{const l=drawScreen(cv,allShots().find(s=>s.iid==='a4'),0,{}),q=k=>{const r=l.regions.find(r=>r.k===k);return r&&{cy:(r.y+r.h/2)/1080,top:r.y/1080,bot:(r.y+r.h)/1080,r:(r.x+r.w)/1920};};return{t:q('ititle'),s:q('isub'),n:q('inote'),w:q('itime')};};
     const a=g();LOOK.info.k_sermon_sLay='';const b=g();
     return JSON.stringify({새:f({}),다시:f(lookDiff(mkLook({}))),옛:f({info:{footer:'x'}}),a,b})`);
   const o=JSON.parse(r),a=o.a,ok=o.새==='b'&&o.다시==='b'&&o.옛===''&&Math.abs(a.t.cy-.5)<.01&&a.s.bot<a.t.top&&a.n.top>a.t.bot&&a.w.top>a.n.bot&&a.w.bot<.92&&Math.abs(a.n.r-a.w.r)<.02&&Math.abs(o.b.t.cy-.44)<.01&&o.b.s.top>o.b.t.bot;
   if(!ok)console.log('  ',r);is('설교 제목: 새 예배는 제목 정가운데·작은 글 위·본문·설교자 아래 차례로 · 예전 예배는 그대로',ok);}
  // 안내 쌓기 (2026-12-03 호감 11번): 새 예배는 순서 내용 정가운데 · 맡은 이·안내 글이 아래로 차례로 · 예전 예배는 안내 글 구석 · 칸 이름
  {const r=await ev(`if(window.rs)await rs();const f=v=>mkLook(v).info.k_notice_nStack,cv=document.createElement('canvas');cv.width=1920;cv.height=1080;
     const g=()=>{const l=drawScreen(cv,allShots().find(s=>s.iid==='a2'),0,{}),q=k=>{const r=l.regions.find(r=>r.k===k);return r&&{cy:(r.y+r.h/2)/1080,cx:(r.x+r.w/2)/1920,top:r.y/1080,bot:(r.y+r.h)/1080};};return{h:q('ihead'),n:q('inotice'),t:q('inote')};};
     const a=g();LOOK.info.k_notice_nStack=false;const b=g();
     return JSON.stringify({새:f({}),다시:f(lookDiff(mkLook({}))),옛:f({info:{footer:'x'}}),a,b,이름:IFIELDS.notice.map(x=>x[1]).join('/')})`);
   const o=JSON.parse(r),a=o.a,ok=o.새===true&&o.다시===true&&o.옛===false&&Math.abs(a.h.cy-.5)<.02&&a.n.top>a.h.bot&&a.t.top>a.n.bot&&a.t.bot<.95&&Math.abs(a.t.cx-.5)<.05&&Math.abs(o.b.t.cx-.5)>.3&&o.이름==='순서 내용/맡은 이/안내 글';
   if(!ok)console.log('  ',r);is('안내: 새 예배는 순서 내용 정가운데·맡은 이·안내 글 차례로 · 예전 예배는 안내 글 구석 · 칸 이름',ok);}
  // 찬양 제목 카드 기본 배경 (2026-12-03 호감 9번): 고른 배경이 없으면 사진 대신 색 배경 · 색 동그라미로 바뀜
  {const r=await ev(`if(window.rs)await rs();INFO.push({id:'st8',k:'stitle',title:'곡 제목',band:'ENGLISH TITLE'});renderInfoList();renderShots();await W(400);
     const s=allShots().find(s=>s.iid==='st8'),cv=document.createElement('canvas');cv.width=480;cv.height=270;const px=()=>{const l=drawScreen(cv,allShots().find(x=>x.iid==='st8'),0,{});return{ph:l.regions.some(r=>r.k==='stph'),c:[...cv.getContext('2d').getImageData(3,3,1,1).data.slice(0,3)].join()};};
     const a=px();drawScreen(cv,allShots().find(x=>x.ik==='cover'),0,{});const cov=[...cv.getContext('2d').getImageData(3,3,1,1).data.slice(0,3)].join();
     songColors['ℹst8']=PALS[3].id;const b=px();delete songColors['ℹst8'];INFO=INFO.filter(o=>o.id!=='st8');renderInfoList();if(window.rs)await rs();return JSON.stringify({a,b,cov})`);
   const o=JSON.parse(r),ok=!o.a.ph&&o.a.c===o.cov&&o.b.c!==o.a.c;if(!ok)console.log('  ',r);is('찬양 제목 카드: 고른 배경이 없으면 사진 없이 색 배경 · 색 동그라미로 바뀜',ok);}
  // 찬양 제목 카드 방송 자막 (2026-12-03 호감 9번): 순서·광고가 방송 자막이면 아래 자막 세 모양(띠 두 줄·이름표·글만) 중 고른 것 · 설교 요점은 그대로 전체 화면
  {const r=await ev(`if(window.rs)await rs();INFO.push({id:'st9',k:'stitle',title:'주의 빛 안에',band:'IN YOUR LIGHT',time:'작사·작곡 홍길동',note:'호감교회 찬양팀'});renderInfoList();renderShots();await W(400);
     const I=LOOK.info,s0=I.style,c0=I.k_stitle_stCap,cv=document.createElement('canvas');cv.width=1920;cv.height=1080;
     const g=()=>{const l=drawScreen(cv,allShots().find(s=>s.iid==='st9'),0,{}),q={};for(const r of l.regions)q[r.k]=[r.x/1920,r.y/1080,(r.x+r.w)/1920,(r.y+r.h)/1080].map(v=>+v.toFixed(3));return{q,a:cv.getContext('2d').getImageData(960,200,1,1).data[3]};};
     const full=g();I.style='cap';const out={full};for(const v of ['band','plate','text']){I.k_stitle_stCap=v;out[v]=g();}
     out.el=Object.fromEntries(['band','plate','text'].map(v=>{I.k_stitle_stCap=v;return[v,textElems('info','stitle',true).map(e=>e.id).join()];}));
     // 모양 칸 단추: 세 개 · 누르면 저장
     setPage('info');await W(300);infoSel=INFO.findIndex(o=>o.id==='st9');lookTab='info';lookSlideKey=null;I.k_stitle_stCap='band';buildLookUI();await W(100);const bs=[...$('lookCtl').querySelectorAll('[aria-label^="찬양 제목 카드 방송 자막 모양"] [data-il]')];out.btn=bs.map(b=>b.textContent).join('/');bs.find(b=>b.dataset.il==='plate')?.click();out.saved=I.k_stitle_stCap;
     // 왼쪽 입력칸에서 고르면 그 글의 도구 (전체 화면·방송 자막 둘 다)
     const selK=async f=>{renderInfoEd();await W(150);const el=$('infoEd').querySelector('[data-f='+f+']');if(!el)return'칸 없음';el.focus();el.setSelectionRange(0,2);el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));await W(150);return lookRun&&lookRun.k;};
     out.selCap=[await selK('title'),await selK('band'),await selK('time')].join();I.style='full';out.selFull=[await selK('title'),await selK('band'),await selK('note')].join();lookRun=null;
     out.point=infoCapSc({type:'info',ik:'point'})||(I.style='cap',infoCapSc({type:'info',ik:'point'}));
     I.style=s0;if(c0===undefined)delete I.k_stitle_stCap;else I.k_stitle_stCap=c0;INFO=INFO.filter(o=>o.id!=='st9');infoSel=0;renderInfoList();setPage('slides');if(window.rs)await rs();return JSON.stringify(out)`);
   const o=JSON.parse(r),B=o.band.q,P=o.plate.q,T=o.text.q,in1=v=>v&&v[1]>.7&&v[3]<.96;
   const ok=!!o.full.q.ititle&&!o.full.q.ctitle&&o.full.a===255
     &&o.band.a===0&&in1(B.ctitle)&&in1(B.iband)&&in1(B.itime)&&in1(B.inote)&&B.cbox&&B.cbox2&&Math.abs(B.cbox[0]-.07)<.01&&B.itime[1]>B.ctitle[3]&&B.iband[0]>B.ctitle[2]-.01
     &&o.plate.a===0&&in1(P.ctitle)&&in1(P.iband)&&in1(P.itime)&&!P.inote&&Math.abs((P.ctitle[0]+P.ctitle[2])/2-.5)<.02&&P.iband[1]>P.ctitle[3]-.01
     &&o.text.a===0&&in1(T.ctitle)&&in1(T.inote)&&in1(T.iband)&&!T.cbox&&T.cbox2&&T.ctitle[0]<.12&&T.inote[3]<=T.ctitle[1]+.01&&T.iband[1]>=T.ctitle[3]-.01
     &&o.el.band==='title,band,time,note,cbox,cbox2'&&o.el.plate==='title,band,time,cbox,cbox2'&&o.el.text==='title,band,time,note,cbox2'
     &&o.btn==='띠 두 줄/이름표/글만'&&o.saved==='plate'&&o.selCap==='ctitle,iband,itime'&&o.selFull==='ititle,iband,inote'&&o.point===true;
   if(!ok)console.log('  ',r);is('찬양 제목 카드: 방송 자막이면 띠 두 줄·이름표·글만 중 고른 모양 · 단추 저장 · 입력칸 고르기 · 설교 요점도 방송 자막 (12-16 호감 4번)',ok);}
  // 표지 글 기본 글꼴 프리텐다드 (12-23 호감, 전체 교회): 새 모양·다시 열기·예전 기본값(나눔명조)은 프리텐다드, 12-03 전 저장 모양은 그때 글꼴, 새로 고른 나눔명조는 그대로
  {const r=await ev(`if(window.rs)await rs();const f=v=>mkLook(v).info.k_cover_font,cv=document.createElement('canvas');cv.width=960;cv.height=540;
     const sc=allShots().find(s=>s.ik==='cover'),t=(drawScreen(cv,sc,0,{}).texts||[]).find(t=>t.kind==='ititle');
     return JSON.stringify({새:f({}),다시:f(lookDiff(mkLook({}))),옛차이:f({info:{footer:'x'}}),옛글꼴:f({info:{font:'Gowun Batang'}}),정함:f({info:{font:'Gowun Batang',k_cover_font:'Noto Serif KR'}}),옛나눔:f({info:{k_cover_font:'Nanum Myeongjo'}}),새나눔:f({info:{k_cover_font:'Nanum Myeongjo',lv:2}}),그림:t&&t.family})`);
   const o=JSON.parse(r),ok=o.새==='Pretendard Variable'&&o.다시==='Pretendard Variable'&&o.옛나눔==='Pretendard Variable'&&o.새나눔==='Nanum Myeongjo'&&o.옛차이==='Noto Sans KR'&&o.옛글꼴==='Gowun Batang'&&o.정함==='Noto Serif KR'&&o.그림==='Pretendard Variable';if(!ok)console.log('  ',r);
   is('표지 글꼴: 새 모양·다시 열기·예전 기본값은 프리텐다드 · 12-03 전 모양은 그때 글꼴 · 새로 고른 나눔명조는 그대로',ok);}
  // 고른 글자 꾸밈 (2026-12-03 호감 8번): 장마다 같은 제목은 같은 항목 모든 장에 · 장마다 다른 본문은 그 장만
  {const r=await ev(`if(window.rs)await rs();INFO.push({id:'tx9',k:'text',title:'사도신경 APOSTLE CREED',body:'전능하사 천지를 만드신\\n\\n하나님 아버지를 내가 믿사오며'});renderInfoList();renderShots();await W(500);
     const ss=allShots().filter(s=>s.iid==='tx9');if(ss.length<2)return '장 '+ss.length;openSlide(allShots().findIndex(s=>s.ovKey===ss[0].ovKey));await W(500);
     const tk=edOf(bigCv).lay.regions.map(r=>r.k).find(k=>k==='ihead'||k==='ititle'),red=async k=>{startInline(k);await W(300);if(!RICH)return false;$('sbRich').focus();richSetSel([0,4]);richSelDone();richApply('color','#ff0000');endInline(true);await W(400);return true;};
     const a=await red(tk),b=await red('ibody'),R=o=>runParse((SLIDE_OV[o.ovKey]||{}).runs);
     const o={a,b,tk,t0:R(ss[0]).some(r=>r.k===tk&&r.s.color==='#ff0000'),t1:R(ss[1]).some(r=>r.k===tk&&r.s.color==='#ff0000'),b0:R(ss[0]).some(r=>r.k==='ibody'),b1:R(ss[1]).some(r=>r.k==='ibody')};
     closeSlide();INFO=INFO.filter(o=>o.id!=='tx9');renderInfoList();if(window.rs)await rs();return JSON.stringify(o)`);
   const o=JSON.parse(r.startsWith('{')?r:'{}'),ok=o.a&&o.b&&o.t0&&o.t1&&o.b0&&!o.b1;if(!ok)console.log('  ',r);is('고백문: 첫 장 제목을 꾸미면 다른 장 제목도 · 본문 꾸밈은 그 장만',ok);}
  // 전체 선택 이동 (2026-12-03 호감 6번): 모든 화면·배치에서 움직일 수 있는 항목을 다 골라 옮기면 전부 같은 거리만큼 (작은 글이 혼자 남던 것)
  {const r=await ev(`if(window.rs)await rs();INFO.push({id:'st9',k:'stitle',title:'곡 제목',band:'ENGLISH TITLE',time:'작사 홍길동',note:'작은 글'},{id:'pt9',k:'point',title:'첫째 요점',note:'설명 한 줄\\n둘째 줄',band:'요 3:16',time:'1'});LOOK.word.head='오늘의 말씀';renderInfoList();
     const bad=[],cv=document.createElement('canvas');cv.width=1920;cv.height=1080;
     const reg=s=>Object.fromEntries((drawScreen(cv,s,0,{}).regions||[]).filter(r=>MOVK[r.k]).map(r=>[r.k,r.x]));
     const run=async name=>{renderShots();await W(300);for(const s of allShots().filter(s=>!s.blank&&s.type!=='blank')){const a=reg(s),ks=Object.keys(a);if(!ks.length)continue;edNudge(s,ks,5,0);const b=reg(s);edNudge(s,ks,-5,0);
       for(const k of ks)if(!(k in b)||Math.abs(b[k]-a[k]-96)>2)bad.push(name+':'+(s.ik||s.type)+':'+k+'='+(k in b?Math.round(b[k]-a[k]):'없음'));}};
     for(const st of ['full','cap']){LOOK.info.style=st;lookChanged();await run('info-'+st);}
     for(const wl of ['box','min','band','bi']){LOOK.word.wLay=wl;lookChanged();await run('word-'+wl);}
     INFO=INFO.filter(o=>o.id!=='st9'&&o.id!=='pt9');renderInfoList();if(window.rs)await rs();return JSON.stringify([...new Set(bad)])`);
   const B=JSON.parse(r);if(B.length)console.log('  ',B.slice(0,20).join(' · '));is('모든 화면: 전체 선택해서 옮기면 모든 항목이 같은 거리만큼',!B.length);}
  // 광고 항목 (2026-12-03 호감 3번 · 시안/광고입력): 항목 하나 = 한 장 · 첫 줄 굵게(새 광고 기본, 예전 광고는 끔) · 넘어간 장은 굵은 첫 줄을 '(이어서)'와 다시 · 제목은 상자 밖 왼쪽 위(새 예배)
  {const r=await ev(`if(window.rs)await rs();LOOK.info.style='full';LOOK.info.k_ad_lay='box';LOOK.info.maxLines=6;
     INFO.push({id:'ad7',k:'ad',title:'교회 소식',fbOn:1,body:'추수감사 바자회\\n예배 후 교육관\\n수익금은 이웃에게\\n\\n성경 통독반\\n하나\\n둘\\n셋\\n넷\\n다섯\\n여섯\\n일곱'},{id:'ad6',k:'ad',title:'옛 광고',body:'첫 줄\\n둘째 줄'});renderInfoList();renderShots();await W(400);
     const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const S=id=>allShots().filter(s=>s.iid===id),D=s=>drawScreen(cv,s,0,{}),tx=(l,k)=>l.texts.find(t=>t.kind===k),rg=(l,k)=>l.regions.find(r=>r.k===k);
     const a=S('ad7'),o={장:a.length,hn:a.map(s=>s.hn).join(),hd:a[2]&&a[2].hd&&a[2].hd.join()};
     {const l=D(a[0]),t=tx(l,'ibody');o.굵게=!!(t.rl&&t.rl[0][0]&&t.rl[0][0][2].weight>=700&&t.rl[0][0][1]===[...'추수감사 바자회'].length&&!(t.rl[1]||[]).length);}
     {const l=D(a[2]),h=tx(l,'ihd'),b=tx(l,'ibody');o.이어서=!!h&&h.lines[0]==='성경 통독반 (이어서)'&&h.rl[0].length===2&&b.y0>h.y0&&!rg(l,'ihd')&&b.lines.join()==='여섯,일곱';}
     {const l=D(S('ad6')[0]),t=tx(l,'ibody');o.옛=S('ad6')[0].hn===0&&!t.rl;}
     INFO.find(x=>x.id==='ad7').fb=[1,0];renderShots();o.끔=S('ad7').map(s=>s.hn).join();INFO.find(x=>x.id==='ad7').fb=null;renderShots();
     const pos=v=>{LOOK.info.k_ad_tOut=v;const l=D(S('ad7')[0]),h=rg(l,'ihead'),bx=rg(l,'box'),t=tx(l,'ihead');return{bot:h.y+h.h-bx.y,dx:h.x-bx.x,c:t.hex};};
     o.밖=pos(true);o.안=pos(false);delete LOOK.info.k_ad_tOut;o.기본=[mkLook({}).info.k_ad_tOut,mkLook(lookDiff(mkLook({}))).info.k_ad_tOut,mkLook({info:{footer:'x'}}).info.k_ad_tOut].join();
     return JSON.stringify(o)`);
   const o=JSON.parse(r),ok=o.장===3&&o.hn==='1,1,0'&&o.hd==='성경 통독반'&&o.굵게&&o.이어서&&o.옛&&o.끔==='1,0,0'&&o.밖.bot<=0&&o.밖.bot>-60&&o.밖.dx>0&&o.밖.dx<1920*.035&&o.밖.c==='FFFFFF'&&o.안.bot>0&&o.기본==='true,true,false';
   if(!ok)console.log('  ',r);is('광고: 항목마다 한 장 · 첫 줄 굵게 · 넘어간 장은 굵은 첫 줄 (이어서) · 예전 광고는 그대로 · 제목은 상자 밖(새 예배만)',ok);}
  // 광고 입력칸: 항목마다 한 칸 · 첫 줄 굵게 칸 · ↑ ↓ × · 항목 더하기 · '작은 머리글'은 '글 + 사진'에서만
  {const r=await ev(`setPage('info');infoSel=INFO.findIndex(x=>x.id==='ad7');renderInfoAll();await W(200);const B=$('infoEd'),o=INFO[infoSel],q=s=>B.querySelector(s),n=()=>B.querySelectorAll('[data-ab]').length,R={};
     R.칸=n()===2&&q('[data-ab="0"]').value.startsWith('추수감사')&&q('[data-afb="0"]').checked&&!q('[data-f=band]')&&q('[data-amv="0,-1"]').disabled&&q('[data-amv="1,1"]').disabled;
     q('[data-amv="0,1"]').click();await W(100);R.아래=o.body.startsWith('성경 통독반')&&B.querySelector('[data-ab="0"]').value.startsWith('성경');
     B.querySelector('[data-afb="1"]').click();await W(100);R.굵게끔=JSON.stringify(o.fb)==='[1,0]';B.querySelector('[data-amv="1,-1"]').click();await W(100);R.위=o.body.startsWith('추수감사')&&JSON.stringify(o.fb)==='[0,1]';
     const t=B.querySelector('[data-ab="1"]');t.value='성경 통독반\\n\\n\\n하나';t.dispatchEvent(new Event('input'));R.빈줄=infoParas(o.body).length===2;
     B.querySelector('[data-aadd]').click();await W(100);R.더하기=n()===3&&infoParas(o.body).length===3&&adBold(o,2)&&document.activeElement===B.querySelector('[data-ab="2"]');
     B.querySelector('[data-adel="2"]').click();await W(100);R.지우기=n()===2;
     LOOK.info.k_ad_lay='photo';renderInfoEd();R.머리글=!!B.querySelector('[data-f=band]');LOOK.info.style='cap';renderInfoEd();R.자막=!B.querySelector('[data-f=band]');LOOK.info.style='full';LOOK.info.k_ad_lay='box';
     INFO=INFO.filter(x=>x.id!=='ad7'&&x.id!=='ad6');infoSel=0;renderInfoAll();setPage('slides');if(window.rs)await rs();return JSON.stringify(R)`);
   const o=JSON.parse(r),ok=Object.values(o).every(v=>v===true);if(!ok)console.log('  ',r);is('광고 입력칸: 항목마다 한 칸 · 첫 줄 굵게 · ↑ ↓ × · 더하기 · 작은 머리글은 글+사진에서만',ok);}
  // 광고 붙여 넣기 (12-15 호감 2번): 번호 달린 소식을 한 번에 붙여 넣으면 번호마다 한 항목(한 장) · 번호는 떼고 항목 머리 '없음'이면 1. 로 · 되돌리기
  {const r=await ev(`const R={},J=x=>JSON.stringify(x),sp=t=>{const v=adSplit(t);return v&&J(v);};
     R.점=sp('[교회 소식]\\n1. 추수감사 바자회\\n예배 후 교육관\\n2) 성경 통독반\\n(3) 새가족 환영\\n')===J({items:['추수감사 바자회\\n예배 후 교육관','성경 통독반','새가족 환영'],mark:'num'});
     R.동그라미=sp('①첫 소식\\n② 둘째\\n③셋째')===J({items:['첫 소식','둘째','셋째'],mark:'circ'});
     R.줄표=sp('1- 하나\\n2 - 둘')===J({items:['하나','둘'],mark:'num'});
     R.빈줄=sp('가 소식\\n내용\\n\\n나 소식\\n  \\n다 소식')===J({items:['가 소식\\n내용','나 소식','다 소식'],mark:''});
     R.안나눔=adSplit('한 줄 글')===null&&adSplit('12. 15(주일) 예배\\n시간 10:30')===null&&adSplit('1.5배 빠르게\\n2.0 판')===null&&adSplit('1. 하나뿐\\n그다음 줄')===null;
     R.안빈줄=sp('1. 바자회\\n\\n시간: 오후\\n2. 통독')===J({items:['바자회\\n\\n시간: 오후','통독'],mark:'num'});
     R.긴머리말=adSplit('이번 주 소식을 알려 드립니다. 꼭 읽어 주세요 여러분 감사합니다\\n1. 하나\\n2. 둘').items.length===3;
     const mk0=LOOK.info.k_ad_mark;LOOK.info.k_ad_mark='';
     INFO.push({id:'ad9',k:'ad',title:'교회 소식',body:'',fbOn:1});setPage('info');infoSel=INFO.findIndex(x=>x.id==='ad9');renderInfoAll();await W(200);
     const B=$('infoEd'),o=INFO[infoSel],n=()=>B.querySelectorAll('[data-ab]').length,S=()=>slideItems().filter(s=>s.iid==='ad9').length,
       paste=(el,t)=>{const dt=new DataTransfer();dt.setData('text/plain',t);const e=new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true});el.focus();el.dispatchEvent(e);return e.defaultPrevented;};
     R.안내=/번호 달린 소식을 한 번에 붙여 넣으면/.test(B.textContent);
     const txt=['교회 소식','1. 추수감사 바자회','예배 후 교육관','2. 성경 통독반','3. 새가족 환영','4. 찬양대 모집','5. 주차 안내','6. 구역 예배','7. 다음 주 성찬'].join('\\n');
     R.막음=paste(B.querySelector('[data-ab="0"]'),txt);await W(250);
     R.일곱=n()===7&&infoParas(o.body).length===7&&B.querySelector('[data-ab="0"]').value==='추수감사 바자회\\n예배 후 교육관'&&B.querySelector('[data-ab="6"]').value==='다음 주 성찬'&&J(o.fb)===J([1,1,1,1,1,1,1]);
     R.장=S()===7;R.머리=LOOK.info.k_ad_mark==='num'&&B.querySelector('[data-amk="num"]').getAttribute('aria-checked')==='true';
     R.알림=/7개 항목으로 나눴어요/.test($('toast').textContent);
     $('toast').querySelector('.tundo').click();await W(250);R.되돌림=o.body===''&&LOOK.info.k_ad_mark===''&&n()===1;
     o.body='첫 소식';renderInfoEd();await W(100);LOOK.info.k_ad_mark='dot';
     const t0=B.querySelector('[data-ab="0"]');t0.setSelectionRange(3,3);paste(t0,'1) 둘\\n2) 셋');await W(250);
     R.뒤에=J(infoParas(o.body))===J(['첫 소식','둘','셋'])&&LOOK.info.k_ad_mark==='dot';
     R.그냥=paste(B.querySelector('[data-ab="1"]'),'한 줄만')===false;
     LOOK.info.k_ad_mark=mk0;INFO=INFO.filter(x=>x.id!=='ad9');infoSel=0;renderInfoAll();setPage('slides');if(window.rs)await rs();return J(R)`);
   const o=JSON.parse(r),ok=Object.values(o).every(v=>v===true)&&Object.keys(o).length===16;if(!ok)console.log('  ',r);is('광고 붙여 넣기: 번호 1. 1) (1) ① 1- · 빈 줄 · 번호마다 한 항목 · 머리 없음이면 1. · 되돌리기 · 글 있는 칸이면 뒤에',ok);}
  if(SHOT){await ev(`INFO.push({id:'adS',k:'ad',title:'교회 소식',body:'',fbOn:1});setPage('info');infoSel=INFO.findIndex(x=>x.id==='adS');renderInfoAll();await W(300);const el=$('infoEd').querySelector('[data-ab="0"]'),dt=new DataTransfer();
      dt.setData('text/plain',['[교회 소식]','1. 추수감사 바자회','예배 후 교육관에서 열려요','2. 성경 통독반 모집','3. 새가족 환영회','4. 찬양대 모집','5. 주차 안내'].join('\\n'));el.focus();el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));await W(500);return 1`);
    await shot('광고-붙여넣기.png',S);await ev(`INFO=INFO.filter(x=>x.id!=='adS');LOOK.info.k_ad_mark='';infoSel=0;renderInfoAll();setPage('slides');await W(200);return 1`);}
  // 광고 항목 칸 (2026-12-04 호감): 칸 안 빈 줄 · 글자를 고르면 그 장의 '고른 글자만' · 칸을 누르면 미리보기가 그 장으로 · 고백문 둘째 문단도
  {const r=await ev(`const long=Array.from({length:14},(_,i)=>'넘어가는 줄 '+(i+1)+'번째 글입니다').join('\\n');
     INFO.push({id:'ad8',k:'ad',title:'교회 소식',body:'첫 소식\\n내용\\n\\n둘째',fb:[1,1],fbOn:1},{id:'tx8',k:'text',title:'고백문',body:'가나다 하나\\n\\n라마바 둘'});setPage('info');infoSel=INFO.findIndex(x=>x.id==='ad8');renderInfoAll();await W(300);
     const B=$('infoEd'),o=INFO[infoSel],R={},q=s=>B.querySelector(s),S=()=>slideItems().filter(s=>s.iid==='ad8'),up=(el,a,b)=>{el.focus();el.setSelectionRange(a,b);el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));};
     let t=q('[data-ab="1"]');t.value='둘째 소식\\n\\n빈 줄 뒤';t.dispatchEvent(new Event('input'));await W(400);
     R.빈줄저장=infoParas(o.body).length===2&&o.body.includes('\\u2028');R.빈줄장=JSON.stringify(S().find(s=>s.pi===1).lines)==='["둘째 소식","","빈 줄 뒤"]';
     renderInfoEd();R.빈줄칸=q('[data-ab="1"]').value==='둘째 소식\\n\\n빈 줄 뒤';
     R.빈줄위편집=editTextOf('ibody',S().find(s=>s.pi===1))==='둘째 소식\\n\\n빈 줄 뒤';
     lookRun=null;t=q('[data-ab="1"]');up(t,t.value.indexOf('빈 줄'),t.value.indexOf('빈 줄')+5);await W(400);
     R.고르기=!!lookRun&&lookRun.k==='ibody'&&lookRun.t==='빈 줄 뒤'&&lookRun.ov===S().find(s=>s.pi===1).ovKey&&$('lookCtl').textContent.includes('고른 글자만');
     t=q('[data-ab="1"]');t.value='긴 소식\\n'+long;t.dispatchEvent(new Event('input'));await W(400);const p2=S().filter(s=>s.pi===1);R.여러장=p2.length>1;
     const w=p2[1].lines[0],i=t.value.indexOf(w);lookRun=null;up(t,i,i+w.length);await W(400);R.둘째장=!!lookRun&&lookRun.ov===p2[1].ovKey&&lookRun.n===0;
     const fol=()=>$('pvInfo').querySelector('.shotw.follow')?.dataset.k;up(t,1,1);await W(200);R.따라가기첫=fol()===shotKey(p2[0]);up(t,i+1,i+1);await W(200);R.따라가기둘=fol()===shotKey(p2[1]);
     t=q('[data-ab="0"]');up(t,1,1);await W(200);R.따라가기항목=fol()===shotKey(S()[0]);
     infoSel=INFO.findIndex(x=>x.id==='tx8');renderInfoAll();await W(300);t=$('infoEd').querySelector('[data-f=body]');lookRun=null;up(t,t.value.indexOf('라마바'),t.value.indexOf('라마바')+3);await W(400);
     const T2=slideItems().find(s=>s.iid==='tx8'&&s.pi===1);R.고백문=!!lookRun&&lookRun.ov===T2.ovKey&&lookRun.n===0&&lookRun.k==='ibody';
     INFO=INFO.filter(x=>x.id!=='ad8'&&x.id!=='tx8');infoSel=0;renderInfoAll();setPage('slides');if(window.rs)await rs();return JSON.stringify(R)`);
   const o=JSON.parse(r),ok=Object.values(o).every(v=>v===true);if(!ok)console.log('  ',r);is('광고 항목 칸: 칸 안 빈 줄 · 고른 글자만(넘어간 장도) · 누르면 미리보기가 그 장으로 · 고백문 둘째 문단',ok);}
  // 왼쪽 입력칸 단축키 (2026-12-04 호감): 고른 글자에 ⌘B·⌘I·⌘U, 커서는 칸에 그대로 · 찬양 자막 칸도
  {await ev(`INFO.push({id:'ad9',k:'ad',title:'교회 소식',body:'수요 예배\\n매주 수요일 저녁',fb:[1],fbOn:1});setPage('info');infoSel=INFO.findIndex(x=>x.id==='ad9');renderInfoAll();await W(300);
     const t=$('infoEd').querySelector('[data-ab="0"]'),i=t.value.indexOf('수요일');t.focus();t.setSelectionRange(i,i+3);return 1`);
   const rs9=`const sc=slideItems().find(s=>s.iid==='ad9');return JSON.stringify(runParse((SLIDE_OV[sc.ovKey]||{}).runs).filter(r=>r.t==='수요일').map(r=>r.s))`;
   await keys('b',4);await z(300);const b1=await ev(rs9);await keys('i',4);await z(300);const i1=await ev(rs9);await keys('b',4);await z(300);const b2=await ev(rs9);
   const foc=await ev(`return document.activeElement===$('infoEd').querySelector('[data-ab="0"]')`);
   await ev(`INFO=INFO.filter(x=>x.id!=='ad9');infoSel=0;renderInfoAll();setPage('song');await W(400);const ta=$('outText'),i=ta.value.indexOf('찬송');ta.focus();ta.setSelectionRange(i,i+2);return 1`);
   await keys('u',4);await z(300);const u1=await ev(`return JSON.stringify(Object.values(SLIDE_OV).flatMap(o=>runParse(o.runs)).filter(r=>r.t==='찬송').map(r=>r.s))`);
   const W1=JSON.parse(b1),ok=W1.length===1&&+W1[0].weight>=600&&JSON.parse(i1)[0]?.it===true&&!(+JSON.parse(b2)[0]?.weight>=600)&&foc&&JSON.parse(u1)[0]?.un===true;
   if(!ok)console.log('  ',b1,i1,b2,foc,u1);is('왼쪽 입력칸: 고른 글자에 ⌘B·⌘I·⌘U (다시 누르면 풀림) · 커서는 칸에 · 찬양 자막 칸도',ok);await ev(`setPage('slides');if(window.rs)await rs();return 1`);}
  is('코드 오류 없음',!errs.filter(e=>!/fetch|network|invalid|Failed/i.test(e)).length);if(errs.length)console.log(errs.slice(0,3).map(e=>e.slice(0,300)));
}catch(e){bad++;console.log('멈춤',e.stack);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
