// 2027-01-01 호감: 방송 자막에서 안 먹던 편집 전부 (자간·줄간격·정렬·그림자·외곽선·상자 색·긴 글·끌기)
// 모양 15가지 × 항목마다 모든 칸을 바꿔 보고 그림이 정말 바뀌는지 봐요. node 시험/방송자막.mjs (한 번에 2~3분)
// PART=0·1·2를 주면 셋으로 나눠 돌려요(동시에 돌리면 1분 안팎). APP=옛 index.html 경로면 그 화면으로
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-cap-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
const mouse=async(type,x,y,o={})=>send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:o.n||1,...o},S);
const drag=async(a,b)=>{await mouse('mouseMoved',a[0],a[1],{buttons:0});await mouse('mousePressed',a[0],a[1]);for(let i=1;i<=6;i++)await mouse('mouseMoved',a[0]+(b[0]-a[0])*i/6,a[1]+(b[1]-a[1])*i/6);await mouse('mouseReleased',b[0],b[1]);await z(500);};
// 이름 글상자 둘레만 크게 찍기 (어두운 바탕)
const near=async f=>{if(!SHOT)return;const c=await ev(`const v=cvOf('i:s1');v.style.background='#234';const b=v.getBoundingClientRect();return{x:scrollX+b.left+b.width*.5,y:scrollY+b.top+b.height*.52,width:b.width*.5,height:b.height*.46,scale:4}`);await z(200);fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png',clip:c},S)).result.data,'base64'));};
const dbl=async p=>{await z(600);for(const n of [1,2]){await mouse('mousePressed',p[0],p[1],{n});await mouse('mouseReleased',p[0],p[1],{n});}await z(500);};
try{
  await send('Page.navigate',{url:base},S);await z(1500);await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));
  for(const [id,v] of [['outText','첫 곡\\n하나 둘 셋 넷//\\n다섯 여섯//\\n\\n일곱 여덟//'],['wordText','요한복음 3:16\\n16 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니'],['quoteText','열왕기하 18:4\\n4 모세가 만들었던 **놋뱀을** 이스라엘 자손이 이때까지 향하여 분향하므로 그것을 부수고 느후스단이라 일컬었더라']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
  INFO=[{id:'n2',k:'notice',body:'대표기도\\n한형녀 목녀'},{id:'n3',k:'notice',body:'특별찬양\\n홍길동 집사\\n김철수 집사'},{id:'n1',k:'notice',body:'다 함께 찬양'},{id:'s1',k:'sermon',title:'뜻**대로 되지** 않을 때',sub:'광야의 은혜',who:'홍길동 목사',ref:'창세기 16장 1-15절'},
   {id:'p1',k:'point',title:'미가가 왕이었습니다',time:'POINT 1',note:'미가가 신당을 차리고\\n아들을 제사장으로 세웠습니다',band:'사사기 17:4-6'},{id:'t1',k:'stitle',title:'주의 빛 안에',band:'IN YOUR LIGHT',time:'작사 홍길동',note:'호감교회 찬양팀'},
   {id:'a1',k:'ad',title:'교회 소식',body:'새 가족을 환영합니다\\n로비에서 만나요'},{id:'x1',k:'text',title:'사도신경',body:'전능하사 천지를 만드신\\n하나님 아버지를 내가 믿사오며'}];saveInfo();
  LOOK.info.style='cap';LOOK.song.style='cap';LOOK.song.enOn=true;LOOK.quote.quoteStyle='caption';LOOK.word.capRight='주일 예배';LOOK.quote.capRight='주일 예배';
  setPage('slides');saveLookStep&&saveLookStep();await W(1500);
  window.items=()=>songGroups().flatMap(g=>g.items.map(s=>({s,si:g.songIdx||0})));
  window.findS=t=>items().find(q=>q.s.ovKey.startsWith(t));
  window.songEn0=songEn;try{songEn=()=>'Just like the light';}catch(e){}
  window.rend=t=>{const f=findS(t);if(!f)return null;const c=document.createElement('canvas');c.width=960;c.height=540;const lay=drawScreen(c,f.s,f.si);const d=c.getContext('2d').getImageData(0,0,960,540).data;let h=0;for(let i=0;i<d.length;i++)h=(h*31+d[i])|0;
    const rg={};for(const r of lay.regions||[])if(!rg[r.k])rg[r.k]=[r.x,r.y,r.w,r.h].map(v=>Math.round(v*10)/10);return{h,rg,n:items().length,names:Object.fromEntries((lay.regions||[]).map(r=>[r.k,edName(r,f.s)]))};};
  window.keep=()=>JSON.stringify([LOOK,SLIDE_OV,songColors]);
  window.back=s=>{const[a,b,c]=JSON.parse(s);for(const k in LOOK)delete LOOK[k];Object.assign(LOOK,a);for(const k in SLIDE_OV)delete SLIDE_OV[k];Object.assign(SLIDE_OV,b);for(const k in songColors)delete songColors[k];Object.assign(songColors,c);};
  window.pickUI=(t,k,pane,scope)=>{const s=findS(t).s;lookTab=tabOf(s);lookSlideKey=s.ovKey;lookScope=scope;lookPickK=k;lookPane=pane;edClear();lookSlideKey=s.ovKey;lookPickK=k;buildLookUI();};
  window.ctl=()=>[...$('lookCtl').querySelectorAll('.tp-body input,.tp-body select,.tp-body button')].filter(e=>!e.closest('.tp-ud'));
  window.label=e=>(e.closest('[data-tip]')?.dataset.tip||e.getAttribute('aria-label')||e.textContent||e.id).split(/[.(]/)[0].trim().slice(0,24);
  window.poke=e=>{if(e.tagName==='BUTTON'){e.click();return;}if(e.tagName==='SELECT'){const o=[...e.options].filter(o=>!o.selected);const n=o.find(x=>x.value==='GmarketSans'||x.value==='800'||x.value==='300'||x.value==='400')||o[0];if(!n)return;e.value=n.value;e.onchange({target:e});return;}
    if(e.type==='color'){e.value=e.value==='#ff00aa'?'#00ff00':'#ff00aa';e.oninput&&e.oninput({target:e});e.onchange&&e.onchange({target:e});return;}if(e.type==='checkbox'){e.checked=!e.checked;e.onchange({target:e});return;}
    if(e.type==='number'||e.type==='range'){const v=e.value===''?0:+e.value,st=+e.step||1,r=(+e.max)-(+e.min);let d=Math.max(st,Math.min(r*.15,Math.max(Math.abs(v)*.3,st*4)));let n=v+d>+e.max?v-d:v+d;e.value=n;(e.onchange||e.oninput).call(e,{target:e});if(e.oninput&&e.onchange)e.oninput({target:e});return;}
    if(e.type==='text'){e.value='바꾼 글';e.oninput({target:e});}};
  window.cvOf=t=>[...document.querySelectorAll('.shotw canvas')].find(c=>c.offsetParent&&c._sc&&c._sc.ovKey.startsWith(t));
  window.reg=(t,k)=>{const c=cvOf(t),r=c&&c._lay.regions.find(r=>r.k===k);return r&&[r.x,r.y,r.w,r.h].map(v=>v/c.width*100);};
  window.ptOf=(t,k,p)=>{const c=cvOf(t),r=c._lay.regions.find(r=>r.k===k),b=c.getBoundingClientRect(),z=b.width/c.width;return[b.left+(r.x+r.w*p[0])*z,b.top+(r.y+r.h*p[1])*z];};
  // 항목마다 글자·모양 탭의 칸을 하나씩 바꿔 보고, 꺼져 있거나 바꿔도 그림이 그대로인 칸을 돌려줘요
  window.dead=async t=>{const o=[],al={};for(const k of Object.keys(rend(t).rg)){const shp=isShape(k);for(const pane of shp?['shape']:['text','shape']){const s1=keep();
      if(shp)edPut(findS(t).s,k+'_lw',3);else if(pane==='shape'){for(const q of['sh','ol'])edPut(findS(t).s,'x_'+k+'_'+q,true);}else for(const b of['cbox','cbox2','capbox','caphead'])if(rend(t).rg[b])edPut(findS(t).s,b+'_w',90); // 테두리·외곽선은 켜 두고, 정렬은 상자를 넓혀야 보여요
      pickUI(t,k,pane,'slide');const n=ctl().length;for(let i=0;i<n;i++){const s0=keep();pickUI(t,k,pane,'slide');const e=ctl()[i];if(!e)continue;const nm=label(e);if(/^양쪽 정렬/.test(nm))continue;if(e.disabled){o.push(k+' '+nm+' 꺼짐');continue;}const on=e.getAttribute('aria-pressed')==='true',b=rend(t).h;poke(e);await W(e.tagName==='SELECT'?350:15);for(let q=0;q<25&&e.tagName==='SELECT'&&rend(t).h===b;q++)await W(150);/* 글꼴은 인터넷에서 받아 와서 늦을 수 있어요 */if(rend(t).h===b&&!on){if(/정렬/.test(nm)){if((al[k]=(al[k]||0)+1)>1&&!/^pill/.test(k)&&!(k==='iband'&&t==='i:p1'))o.push(k+' 정렬 그대로');}else if(!(nm==='테두리 두께'&&rend(t).rg[k][2]<12))o.push(k+' '+nm+' 그대로');}back(s0);}back(s1);}}return o;};
return 1`);

  const C=[['찬양 자막','s:','1'],['구절 띠','q:','LOOK.quote.quoteStyle="caption"'],['구절 두 색 상자','q:','LOOK.quote.quoteStyle="box2"'],['구절 태그','q:','LOOK.quote.quoteStyle="tag"'],['순서 두 줄','i:n2','1'],['순서 세 줄','i:n3','1'],['순서 한 줄','i:n1','1'],['순서 이름표','i:n2','LOOK.info.k_notice_plate=1'],['설교','i:s1','LOOK.info.k_notice_plate=""'],['설교 요점','i:p1','1'],['곡 카드 띠','i:t1','LOOK.info.k_stitle_stCap="band"'],['곡 카드 이름표','i:t1','LOOK.info.k_stitle_stCap="plate"'],['곡 카드 글만','i:t1','LOOK.info.k_stitle_stCap="text"'],['광고','i:a1','1'],['고백문','i:x1','1']];
  const PART=process.env.PART;
  // ---- 1. 모양마다 모든 편집 칸이 켜져 있고, 바꾸면 화면이 바뀜 · 2. 끌어 옮기기와 크기 점
  for(const[i,[n,t,set]]of C.entries()){await ev(`${set};saveLook();await W(150);return 1`);if(PART&&i%3!==PART%3)continue;const A=JSON.stringify(t);
    const d=await ev(`return await dead(${A})`);is(n+': 모든 글자·모양 칸이 먹음'+(d.length?' → '+d.slice(0,8).join(', '):''),!d.length);
    await ev(`saveLook();await W(300);cvOf(${A}).scrollIntoView({block:'center'});await W(200);return 1`);const bad=[];
    for(const k of await ev(`return[...new Set(cvOf(${A})._lay.regions.map(r=>r.k))]`)){const K=JSON.stringify(k);
      await ev(`window.__k=keep();lookSlideKey=findS(${A}).s.ovKey;lookScope='slide';edClear();edSel(cvOf(${A}),[${K}]);return 1`);
      const a=await ev(`return reg(${A},${K})`);await ev(`edNudge(findS(${A}).s,[${K}],-2,-3);saveLook();await W(60);edDraw(cvOf(${A}));return 1`);const b=await ev(`return reg(${A},${K})`);if(!b||Math.abs(b[0]-a[0]+2)>.2||Math.abs(b[1]-a[1]+3*9/16)>.2)bad.push(k+' 옮기기');
      await ev(`back(__k);saveLook();await W(350);edDraw(cvOf(${A}));edSel(cvOf(${A}),[${K}]);await W(40);return 1`);const pz=await ev(`return cvOf(${A}).getBoundingClientRect().width/100`),h=await ev(`const q=document.querySelector('.edfr i[data-h=se]');if(!q)return null;const b=q.getBoundingClientRect();return[b.left+b.width/2,b.top+b.height/2]`);
      if(!h)bad.push(k+' 크기 점 없음');else{const thin=a[3]<.8;await drag(h,a[2]<1?[h[0]+2*pz,h[1]+.3*pz]:thin?[h[0]-4*pz,h[1]+1*pz]:[h[0]-Math.max(9,pz*Math.min(3,a[2]*.2)),h[1]-pz*.3]);await ev(`edDraw(cvOf(${A}));return 1`);const c=await ev(`return reg(${A},${K})`);if(!c||Math.abs(c[2]-a[2])<.1)bad.push(k+' 크기');else if(Math.abs(c[0]-a[0])>1||Math.abs(c[1]-a[1])>1)bad.push(k+' 자리 튐 '+a.map(v=>v.toFixed(1))+'→'+c.map(v=>v.toFixed(1)));}
      await ev(`back(__k);saveLook();await W(350);edDraw(cvOf(${A}));edClear();return 1`);}
    is(n+': 옮기기와 크기 점'+(bad.length?' → '+bad.join(', '):''),!bad.length);}
  if(!PART||PART==='0'){
  await ev(`LOOK.info.k_stitle_stCap='band';LOOK.quote.quoteStyle='box2';saveLook();await W(200);return 1`);
  // ---- 3. 상자 색: 마지막에 고른 것이 보임
  await step('묶음 색 동그라미가 있어도 색 조합·진한·밝은 상자가 먹음',`const s=findS('i:s1').s,bad=[];songColors['ℹs1']='forest';for(const sc of['all','song','slide'])for(const q of['.capairs button:nth-child(3)','[aria-label="진한 상자"]','[aria-label="밝은 상자"]']){const k=keep();pickUI('i:s1',null,'text',sc);const b=rend('i:s1').h;poke($('lookCtl').querySelector(q));await W(30);if(rend('i:s1').h===b)bad.push(sc+q);back(k);}return !bad.length||bad`);
  await step('색 조합을 고른 뒤 동그라미를 누르면 그 묶음만 동그라미 색',`const k=keep();pickUI('i:s1',null,'text','all');$('lookCtl').querySelector('.capairs button:nth-child(3)').click();await W(300);const a=rend('i:s1').h,n0=rend('i:n2').h,g=[...document.querySelectorAll('.sgroup')].find(q=>q.dataset.t==='info'&&q.querySelector('canvas')._sc.ovKey.startsWith('i:s1')),ring=g.querySelectorAll('.sw .on').length;g.querySelector('[data-p=wine],[data-p]:nth-of-type(5)').click();await W(300);const r=ring===0&&rend('i:s1').h!==a&&rend('i:n2').h===n0;back(k);saveLook();return r||[ring,rend('i:s1').h!==a]`);
  await step('구절 두 색 상자도 밝은 상자 색이 먹음',`const k=keep(),s=findS('q:').s;songColors[capChipKey(s)]='forest';pickUI('q:',null,'text','all');const b=rend('q:').h;poke($('lookCtl').querySelector('[aria-label="밝은 상자"]'));await W(30);const r=rend('q:').h!==b;back(k);return r`);
  // ---- 4. 구절 자막 크기를 정하면 그 크기 그대로
  await step('긴 구절도 크기를 조금 키우면 조금만 커지고, 숫자대로 나옴',`const k=keep(),tx=()=>{const c=document.createElement('canvas');c.width=1920;c.height=1080;return drawScreen(c,findS('q:').s,0).texts.find(t=>t.kind==='cap');};const o=[];for(const v of[20,25,30,36]){pickUI('q:','cap','text','slide');const i=$('tpSize');i.value=v;i.onchange();await W(30);const t=tx();o.push([t.size/2,t.lines.length]);}back(k);return o.every((q,i)=>Math.abs(q[0]-[20,25,30,36][i])<.1)&&o.every((q,i)=>!i||q[1]-o[i-1][1]<=1)||o`);
  // ---- 5. 칸의 pt = 화면에 나오는 pt
  await step('크기 칸 숫자가 화면 글자 크기와 같음',`const bad=[];for(const[t,k]of[['i:n2','ihead'],['i:n2','inotice'],['i:s1','ctitle'],['i:s1','cwho'],['i:p1','itime'],['i:p1','inote'],['i:p1','iband'],['i:t1','ctitle'],['i:a1','ctitle']]){const q=keep();pickUI(t,k,'text','slide');const i=$('tpSize');i.value=18;i.onchange();await W(20);const c=document.createElement('canvas');c.width=1920;c.height=1080;const x=drawScreen(c,findS(t).s,0).texts.find(z=>(z.el||z.kind)===k);if(Math.abs(x.size/2-18)>.6)bad.push(t+k+x.size/2);back(q);}return !bad.length||bad`);
  // ---- 6. 글자 일부만 꾸미기: 상자도 같이 늘어남
  await step('고른 글자만 크게 하면 상자도 넓어지고 옆 글자와 안 겹침',`const k=keep(),bad=[];for(const[t,e,w,box]of[['i:n2','ihead','기도','cbox'],['i:s1','ctitle','때','cbox'],['i:s1','cref','창세기','cbox2'],['i:p1','ctitle','왕','cbox']]){const a=rend(t).rg,s=findS(t).s;(SLIDE_OV[s.ovKey]||(SLIDE_OV[s.ovKey]={})).runs=JSON.stringify([{k:e,t:w,n:0,s:{size:3.2,color:'#ffff00'}}]);const b=rend(t).rg;if(!(b[e][2]>a[e][2]+5&&b[box][0]<=b[e][0]&&b[box][0]+b[box][2]>=b[e][0]+b[e][2]))bad.push([t,a[box],b[box],b[e]]);const o=Object.keys(b).filter(q=>!isShape(q)&&q!==e&&Math.abs(b[q][1]+b[q][3]/2-b[e][1]-b[e][3]/2)<4&&b[q][0]<b[e][0]+b[e][2]-1&&b[q][0]+b[q][2]>b[e][0]+1);if(o.length)bad.push(t+' 겹침 '+o);back(k);}
    {const s=findS('q:').s,a=rend('q:').h;(SLIDE_OV[s.ovKey]||(SLIDE_OV[s.ovKey]={})).runs=JSON.stringify([{k:'cap',t:'이스라엘',n:0,s:{un:true,color:'#00ff00'}}]);if(rend('q:').h===a)bad.push('구절');back(k);}return !bad.length||bad`);
  // ---- 7. 이름표 위 띠 · 효과 없는 칸 숨김
  await step('이름표 왼쪽 위 띠도 눌러서 고르고 고쳐짐',`LOOK.info.k_notice_plate=1;saveLook();await W(300);cvOf('i:n2').scrollIntoView({block:'center'});await W(150);edSel(cvOf('i:n2'),['pill1']);startInline('pill1');await W(200);const r=sbEditK==='pill1'&&edName({k:'pill2'},findS('i:n2').s)==='설교 제목 띠';endInline(false);edClear();LOOK.info.k_notice_plate='';saveLook();return r`);
  await step('자막에 안 나오는 칸(띠·머리표·아래 문구·로고)은 숨김, 표지에서는 보임',`const has=()=>['band','foot'].filter(k=>$('lookCtl').querySelector('.rg[data-k='+k+']'));pickUI('i:n2',null,'text','slide');const a=has();pickUI('s:',null,'text','slide');const b=has();INFO.push({id:'c1',k:'cover',title:'주일예배'});saveInfo();await W(300);pickUI('i:c1',null,'text','slide');const c=has();INFO.pop();saveInfo();await W(200);return !a.length&&!b.length&&c.length===2||[a,b,c]`);
  // ---- 8. 구절 나누기
  await step('구절의 화면당 줄·한 줄 글자 수가 먹음',`const q=$('quoteText'),v0=q.value;q.value='열왕기하 18:4\\n4 '+Array(8).fill('모세가 만들었던 놋뱀을 이스라엘 자손이 이때까지 향하여').join(' ');q.dispatchEvent(new Event('input',{bubbles:true}));await W(700);const N=()=>items().filter(x=>x.s.ovKey.startsWith('q:')).map(x=>x.s.lines.length).join();const go=async(id,v)=>{pickUI('q:',null,'text','all');const i=$(id);i.value=v;i.onchange();i.oninput&&i.oninput();await W(900);return N();};const a=await go('lkChars',14),b=await go('lkChars',24),c=await go('lk_word_maxLines',2),d=await go('lk_word_maxLines',4);q.value=v0;q.dispatchEvent(new Event('input',{bubbles:true}));QMAX=0;await W(500);return a!==b&&c!==d||[a,b,c,d]`);
  // ---- 9. 긴 글도 화면 안
  await step('긴 글도 화면과 상자 안에 들어감',`const s='우리의 모든 순간을 붙들고 계시는 하나님의 크고 놀라우신 은혜와 사랑 안에서 살아가는 믿음의 사람들에게 주시는 복',bad=[];INFO[0].body=s+'\\n홍길동 장로';INFO[1].body=s+'\\n'+s+'\\n'+s;INFO[3].title=s;INFO[3].who=s;INFO[4].title=s;INFO[4].band=s;INFO[4].note=s+s+s;INFO[5].title=s;INFO[5].note=s;INFO[5].band=s;INFO[6].title=s;INFO[7].title=s;saveInfo();await W(300);
    const T=[['i:n2'],['i:n3'],['i:n3',()=>LOOK.info.k_notice_plate=1],['i:s1'],['i:p1'],['i:t1'],['i:t1',()=>LOOK.info.k_stitle_stCap='plate'],['i:t1',()=>LOOK.info.k_stitle_stCap='text'],['i:a1'],['i:x1']];for(const[t,f]of T){f&&f();const r=rend(t).rg;for(const k in r)if(r[k][0]<0||r[k][0]+r[k][2]>960||r[k][1]<0||r[k][1]+r[k][3]>540)bad.push([t,k,r[k]]);}return !bad.length||bad`);
  is('오류 없음'+(errs.length?' → '+errs[0].slice(0,200):''),!errs.length&&await ev('return drawFails===0'));}
}catch(e){is('멈춤 '+e.stack,false);}
console.log(`\n${ok}개 통과 · ${bad}개 실패`);ws.close();ch.kill();srv.close();setTimeout(()=>{try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);},500);
