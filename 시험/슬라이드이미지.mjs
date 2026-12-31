// 12-31 호감: 일부만 꾸민 글을 고칠 때도 보이는 그대로 · 슬라이드 위에 이미지 올리기 (크기 조절 · 글자 뒤 · 붙여 넣기 · 송출 · 파워포인트)
// node 시험/슬라이드이미지.mjs (40초 안팎). APP=옛 index.html 경로를 주면 그 화면으로 돌려요. SHOT=폴더면 화면 저장
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-pic-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
    for(const [id,v] of [['outText','첫 곡\\n하나 둘 셋 넷//\\n다섯 여섯//'],['wordText','요한복음 3:16\\n16 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
    INFO=[{id:'s1',k:'sermon',title:'뜻**대로 되지** 않을 때',who:'홍길동 목사',ref:'창세기 16장 1-15절'}];saveInfo();LOOK.info.style='cap';setPage('slides');await W(800);
    window.find=t=>slideItems().find(s=>s.ovKey.startsWith(t));window.cvOf=t=>[...document.querySelectorAll('.shotw canvas')].find(c=>c.offsetParent&&c._sc&&c._sc.ovKey.startsWith(t));
    window.at=(cv,k)=>{const b=cv.getBoundingClientRect(),q=cv._lay.regions.find(r=>r.k===k),z=b.width/cv.width;return[b.left+(q.x+q.w/2)*z,b.top+(q.y+q.h/2)*z];};
    window.big=(t,o={})=>{const s=find(t),c=document.createElement('canvas');c.width=1920;c.height=1080;const lay=drawScreen(c,s,songGroups().find(g=>g.items.some(q=>q.ovKey===s.ovKey)).songIdx||0,o);return{c,lay,px:(x,y)=>[...c.getContext('2d').getImageData(Math.round(1920*x/100),Math.round(1080*y/100),1,1).data]};};
    window.png=async(w=800,h=400)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#e02020';x.fillRect(0,0,w*.75,h);return new File([await new Promise(r=>c.toBlob(r,'image/png'))],'로고.png',{type:'image/png'});};
    // 고치는 칸의 토막마다 [글, 화면 비율로 셈한 글자 크기, 굵기]
    window.segs=()=>{const b=$('sbRich');if(b.hidden)return'꾸민 칸이 아님';const cv=edCv(),z=cv.getBoundingClientRect().width/cv.width;return[...b.querySelectorAll('span')].map(s=>{const g=getComputedStyle(s);return[s.textContent,Math.round(parseFloat(g.fontSize)/z/cv.width*1000)/10,g.fontWeight];});};
    window.PICS=t=>objsOf(find(t)).filter(o=>o.t==='img');return 1`);
  // ---- 1. 고칠 때도 보이는 그대로
  await ev(`const s=find('i:s1');const o=objAdd(s,{t:'text',x:60,y:60,s:2.2,text:'남기환 담임목사',color:'#ffffff',weight:500,z:1},false);window.OID='o:'+o.id;SLIDE_OV[s.ovKey].runs=JSON.stringify([{k:OID,t:'남기환',n:0,s:{size:3.4,weight:800}}]);saveLookStep();await W(700);cvOf('i:s1').scrollIntoView({block:'center'});await W(300);return 1`);
  await near('이름-전.png');
  await dbl(await ev(`return at(cvOf('i:s1'),OID)`));await near('이름-고치는중.png');
  await step('글상자를 고칠 때 이름은 크게, 직분은 작게 그대로',`const g=segs();return Array.isArray(g)&&g.length===2&&g[0][0]==='남기환'&&g[0][1]===3.4&&g[0][2]==='800'&&g[1][1]===2.2&&g[1][2]==='500'||g`);
  await send('Input.insertText',{text:'님'},S);await z(200);await ev(`endInline(true);await W(500);return 1`);
  await step('글을 고쳐 저장해도 꾸민 모양이 남음',`const s=find('i:s1'),o=objsOf(s).find(q=>'o:'+q.id===OID),r=runParse(SLIDE_OV[s.ovKey].runs);return o.text==='남기환 담임목사님'&&r.length===1&&r[0].t==='남기환'&&r[0].s.size===3.4||[o.text,r]`);
  await dbl(await ev(`return at(cvOf('i:s1'),'cref')`));
  await step('설교 자막 구절: 첫 낱말만 굵게 보이는 그대로',`const g=segs(),t=cvOf('i:s1')._lay.texts.find(q=>q.el==='cref');return Array.isArray(g)&&g.length===2&&g[0][0]==='창세기'&&g[1][2]==='400'&&g[0][2]===String(t.weight)||g`);await ev(`endInline(false);await W(300)`);
  await dbl(await ev(`return at(cvOf('i:s1'),'ctitle')`));
  await step('설교 자막 제목: ** 사이만 굵게 보이는 그대로',`const g=segs();return Array.isArray(g)&&g.length===3&&g[0][2]==='300'&&+g[1][2]>=700&&g[1][0].includes('대로 되지')&&g[2][2]==='300'||g`);
  await step('제목 안 글자를 꾸며도 ** 없이 저장되고 화면에 나옴',`const b=$('sbRich');const m=richRead(),i=m.findIndex(x=>x.c==='대');RICH.sel=[i,i+2];richApply('color','#ffee00');endInline(true);await W(500);const s=find('i:s1'),r=runParse(SLIDE_OV[s.ovKey].runs).find(q=>q.k==='ctitle'),t=big('i:s1').lay.texts.find(q=>q.el==='ctitle');return !!r&&r.t==='대로'&&t.rl[0].some(q=>q[2].color==='#ffee00')&&INFO[0].title==='뜻**대로 되지** 않을 때'||[r,INFO[0].title]`);
  // ---- 2. 슬라이드 위 이미지
  await ev(`LOOK.info.style='full';saveLook();await W(400);edSel(cvOf('s:'),['lyrics']);lookSlideKey=find('s:').ovKey;lookTab='song';buildLookUI();await W(200);window.N0=slideItems().length;const i=$('lookCtl').querySelector('.tp-ins input[type=file]:not([aria-label*=로고])'),dt=new DataTransfer();dt.items.add(await png());i.files=dt.files;i.dispatchEvent(new Event('change'));return 1`);
  is('삽입 → 이미지: 새 장이 아니라 그 장 위에 올라감',await until(`PICS('s:').length===1`,8000)&&await ev(`await W(700);return slideItems().length===N0&&ED&&ED.keys[0]==='o:'+PICS('s:')[0].id`));
  await step('비율 그대로 가운데에 놓임',`const o=PICS('s:')[0];return Math.abs(o.w*16/(o.h*9)-2)<.02&&Math.abs(o.x+o.w/2-50)<.1&&Math.abs(o.y+o.h/2-50)<.1||o`);
  await step('투명한 곳은 비침',`const o=PICS('s:')[0],b=big('s:'),a=b.px(o.x+o.w*.1,o.y+o.h*.1),c=b.px(o.x+o.w*.95,o.y+o.h*.1);return a[0]>200&&a[1]<60&&!(c[0]>200&&c[1]<60)||[a,c]`);
  await ev(`cvOf('s:').scrollIntoView({block:'center'});await W(300);edPlace();return 1`);await shot('이미지-넣음.png');
  const o0=await ev(`return PICS('s:')[0]`),h=await ev(`const r=document.querySelector('.edfr i[data-h=se]').getBoundingClientRect(),b=cvOf('s:').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,b.width]`);
  await drag([h[0],h[1]],[h[0]-h[2]*.12,h[1]-4]);
  await step('모서리를 끌면 비율 그대로 작아지고 왼쪽 위는 제자리',`const o=PICS('s:')[0];return o.w<${o0.w}-8&&Math.abs(o.w/o.h-${o0.w/o0.h})<.01&&Math.abs(o.x-${o0.x})<.1&&Math.abs(o.y-${o0.y})<.1||o`);
  const o1=await ev(`return PICS('s:')[0]`),c1=await ev(`const b=cvOf('s:').getBoundingClientRect(),o=PICS('s:')[0];return[b.left+(o.x+o.w*.3)*b.width/100,b.top+(o.y+o.h*.25)*b.height/100,b.width]`);
  await drag([c1[0],c1[1]],[c1[0]-c1[2]*.1,c1[1]-c1[2]*.05]);
  await step('끌면 옮겨짐',`const o=PICS('s:')[0];return o.x<${o1.x}-5&&o.y<${o1.y}-3&&o.w===${o1.w}||o`);
  await step('도구: 투명도·둥글기·그림자·글자 뒤',`lookPane='shape';lookPickK='o:'+PICS('s:')[0].id;buildLookUI();await W(200);const set=(id,v)=>{const i=$(id);i.value=v;i.onchange();};set('tpImA',50);await W(150);set('tpR',30);await W(150);set('tpSh',20);await W(150);$('tpBk').click();await W(400);const o=PICS('s:')[0];return o.a===50&&o.r===30&&o.sh===20&&o.bk===true||o`);await shot('이미지-도구.png');
  await step('글자 뒤에 두면 가사가 이미지 위로 보임',`const s=find('s:'),id=PICS('s:')[0].id;objEdit(s,id,o=>({...o,x:0,y:0,w:100,h:100,a:100,r:0,sh:0}));const w=b=>{const d=b.c.getContext('2d').getImageData(300,300,1000,480).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>235&&d[i+1]>235&&d[i+2]>235)n++;return n;},back=w(big('s:'));objEdit(s,id,o=>({...o,bk:undefined}));const front=w(big('s:'));return back>3000&&front<back/3||[back,front]`);
  await step('방송 자막 찬양에서도 글자 뒤로',`const s=find('s:'),id=PICS('s:')[0].id;LOOK.song.style='cap';const f=big('s:').c.toDataURL();objEdit(s,id,o=>({...o,bk:true}));const b=big('s:').c.toDataURL();LOOK.song.style='full';objEdit(s,id,o=>({...o,x:10,y:10,w:30,h:30*8/9,bk:undefined}));saveLookStep();return f!==b`);
  // 저장했다가 다시 읽기
  await step('저장한 글에서 다시 읽어도 그대로',`const o=PICS('s:')[0],v=textOv(combinedText()).v||textOv(combinedText()),k=find('s:').ovKey,a=objParse(v[k].objs).find(q=>q.t==='img');return !!a&&a.mid===o.mid&&a.w===o.w||[a,o]`);
  await step('이상한 그림 이름은 받지 않음',`return objParse([{t:'img',mid:'../x',x:1,y:1,w:9,h:9}]).length===0`);
  // 붙여 넣기
  const paste=t=>ev(`edSel(cvOf('${t}'),[]);lookSlideKey=find('${t}').ovKey;document.activeElement?.blur?.();const dt=new DataTransfer();dt.items.add(await png(300,600));document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));return 1`);
  await paste('w:');is('복사한 이미지를 붙여 넣으면 고른 장에 (말씀)',await until(`PICS('w:').length===1`,8000));await z(700);
  await paste('i:s1');is('순서 화면(설교 표지)에도',await until(`PICS('i:s1').length===1`,8000));await z(700);
  await step('글 칸에서 붙여 넣을 땐 끼어들지 않음',`const n=PICS('s:').length,ta=$('outText'),dt=new DataTransfer();dt.items.add(await png());ta.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));await W(900);return PICS('s:').length===n`);
  // 송출
  await step('송출 그림에 이미지가 나옴',`const d=await liveBake(),i=songGroups().flatMap(g=>g.items).findIndex(s=>s.ovKey===find('s:').ovKey),o=PICS('s:')[0],b=await createImageBitmap(d.slides[i].full),c=document.createElement('canvas');c.width=1920;c.height=1080;const x=c.getContext('2d');x.drawImage(b,0,0);const p=x.getImageData(1920*(o.x+o.w*.2)/100,1080*(o.y+o.h*.2)/100,1,1).data;return p[0]>200&&p[1]<70||[...p]`);
  // 파워포인트 (꾸러미 대신 부르는 것만 적어 봐요)
  await step('파워포인트: 이미지는 따로 고를 수 있는 그림으로, 배경엔 안 박힘',`const log=[];window.PptxGenJS=function(){this.addSlide=()=>{const s={add:[]};log.push(s);s.addImage=o=>s.add.push(['img',o]);s.addText=(t,o)=>s.add.push(['text',o]);return s;};this.write=async()=>new Blob(['x']);};const sv=saveBlob;$('dlPptx').onclick&&await $('dlPptx').onclick();await W(300);const i=songGroups().flatMap(g=>g.items).findIndex(s=>s.ovKey===find('s:').ovKey),q=log[i],im=q&&q.add.filter(a=>a[0]==='img'),o=PICS('s:')[0];return !!q&&!!q.background&&im.length===1&&Math.abs(im[0][1].w-13.333*o.w/100)<.1&&q.add.findIndex(a=>a[0]==='img')>q.add.findIndex(a=>a[0]==='text')||[log.length,i,im&&im.length]`);
  // 바꾸기 · 지우기 · 되돌리기
  await step('이미지 바꾸기: 너비는 그대로, 그림만',`const o=PICS('s:')[0];await picAdd(find('s:'),await png(500,500),o.id);await W(500);const n=PICS('s:')[0];return n.mid!==o.mid&&n.w===o.w&&n.x===o.x&&Math.abs(n.h-n.w*16/9)<.1||[o,n]`);
  await step('지우면 되돌리기로 다시 나옴',`const m=PICS('s:')[0].mid;edHide(find('s:'),['o:'+PICS('s:')[0].id]);await W(400);const a=PICS('s:').length;undoLook();await W(500);const v=await mediaKv('readonly',s=>s.get('p:'+m+'.0'));return a===0&&PICS('s:').length===1&&PICS('s:')[0].mid===m&&!!v`);
  await step('안 쓰게 된 그림만 나중에 지움',`const used=PICS('s:')[0].mid,gone=store.get('picTrash',[]).map(x=>x[1]).find(m=>m!==used);lookHist=[];lookFut=[];edClip=null;const st=window.setTimeout;window.setTimeout=(f,t,...a)=>st(f,t===20000?10:t,...a);const me0=me;me={role:'admin'};picSweep();window.setTimeout=st;await W(700);me=me0;const v=k=>mediaKv('readonly',s=>s.get('p:'+k+'.0'));return !!gone&&!(await v(gone))&&!!(await v(used))||[gone,used]`);
  is('코드 오류 없음',!errs.filter(e=>!/fetch|network|invalid|Failed/i.test(e)).length);if(errs.length)console.log(errs.slice(0,3).map(e=>e.slice(0,300)));
}catch(e){bad++;console.log('멈춤',e.stack);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
