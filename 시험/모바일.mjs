// 폰·패드 겹침 전체 점검: node 시험/모바일.mjs  (20분 안팎 · 실제 서버에는 붙지 않아요)
// 모든 화면을 폰(세로·가로)·패드(세로·가로) 크기로 열고, 스크롤해야 보이는 아래쪽까지 포함해서
// 서로 다른 글자·단추·그림이 화면에서 겹치는 곳, 창 밖으로 나가는 곳을 찾아요 (2026-12-10 호감: 폰 송출 화면이 겹쳐 보임)
// 글자넘침.mjs는 '글이 제 칸 밖으로', 이 시험은 '서로 다른 것끼리 겹침'. ONLY=송출 · SIZE=390 · SHOT=폴더
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-mobile-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={};
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const t0=(await send('Target.getTargets')).result.targetInfos.find(t=>t.type==='page');
const S=(await send('Target.attachToTarget',{targetId:t0.targetId,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable'])await send(m,{},S);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},S);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=20000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`).catch(()=>0))return true;await z(150);}return false;};
const size=async(w,h)=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<600},S);await z(450);};

// 겹침 찾기: 화면에 실제로 그려지는 것(글자 줄·단추·입력칸·그림)끼리 상자가 겹치는지. 스크롤 칸 안은 같은 스크롤 칸끼리만 비교해요
const SCAN=`(root)=>{const out=new Map();
  const nm=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+[...e.classList].filter(c=>!/^(on|ph|ph-fill)$/.test(c)).slice(0,2).map(c=>'.'+c).join('');
  const pth=e=>{const a=[];for(let x=e;x&&x!==document.body&&a.length<3;x=x.parentElement)a.unshift(nm(x));return a.join(' > ');};
  const txt=e=>(e.innerText||e.value||e.placeholder||e.getAttribute('aria-label')||'').replace(/\\s+/g,' ').trim().slice(0,18);
  const seen=e=>{for(let q=e;q&&q!==document.documentElement;q=q.parentElement){const c=getComputedStyle(q);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.05)return false;}return true;};
  const SC=e=>{for(let q=e.parentElement;q&&q!==document.documentElement;q=q.parentElement){const c=getComputedStyle(q);if(/(auto|scroll)/.test(c.overflowX+c.overflowY)&&(q.scrollHeight>q.clientHeight+1||q.scrollWidth>q.clientWidth+1))return q;}return null;};
  const FX=e=>{for(let q=e;q&&q!==document.documentElement;q=q.parentElement){const p=getComputedStyle(q).position;if(p==='fixed'||p==='sticky')return q;}return null;};
  // 잘리는 칸(hidden·clip)과, 비교 상대가 다른 스크롤 칸이면 그 스크롤 칸으로 잘라요
  const clipTo=(r,e,stopAt)=>{let x={l:r.left,t:r.top,r:r.right,b:r.bottom};for(let q=e;q&&q!==document.documentElement;q=q.parentElement){if(q===stopAt)break;const c=getComputedStyle(q);const cx=c.overflowX!=='visible',cy=c.overflowY!=='visible';if(!cx&&!cy)continue;const b=q.getBoundingClientRect();if(cx){x.l=Math.max(x.l,b.left);x.r=Math.min(x.r,b.right);}if(cy){x.t=Math.max(x.t,b.top);x.b=Math.min(x.b,b.bottom);}}return x;};
  const boxes=[];const CTL='button,input,select,textarea,a.btn,[role=tab],[role=button],label.btn';
  for(const el of root.querySelectorAll('*')){
    if(el.closest('svg,script,style,datalist,option,template,.toast,#tip,.sr,[aria-hidden=true] *'))continue;
    if(el.parentElement&&el.parentElement.closest(CTL))continue; // 단추 안의 것은 단추 하나로 봐요
    const isCtl=el.matches(CTL),isMed=el.matches('img,canvas,video'),own=[...el.childNodes].filter(t=>t.nodeType===3&&t.data.trim());
    if(!isCtl&&!isMed&&!own.length)continue;
    const r0=el.getBoundingClientRect();if(r0.width<2||r0.height<2)continue;if(!seen(el))continue;
    let rects=[];
    if(isCtl||isMed)rects=[r0];
    else{const rg=document.createRange();for(const t of own){rg.selectNodeContents(t);for(const q of rg.getClientRects())if(q.width>1&&q.height>1)rects.push(q);}}
    if(!rects.length)continue;
    {let off=0;for(let q=el.parentElement;q&&q!==document.body;q=q.parentElement){const b=q.getBoundingClientRect();if(b.width>0&&(b.right<=1||b.left>=innerWidth-1)){off=1;break;}}if(off)continue;} // 닫혀서 창 밖에 숨은 서랍(옆 메뉴)
    const fx=FX(el);if(fx&&getComputedStyle(fx).position==='sticky')continue; // 붙박이 머리줄은 스크롤하면 비켜나요
    boxes.push({el,rects,sc:SC(el),fx});}
  const ov=(a,b)=>{const w=Math.min(a.r,b.r)-Math.max(a.l,b.l),h=Math.min(a.b,b.b)-Math.max(a.t,b.t);return w>3&&h>3?[w,h]:null;};
  const rr=(q,e,stop)=>clipTo(q,e,stop);
  for(let i=0;i<boxes.length;i++){const A=boxes[i];
    // 창 밖 (가로): 잘리지 않고 창 옆으로 나간 것
    for(const q of A.rects){const c=rr(q,A.el,A.sc);if(c.r-c.l>2&&c.b-c.t>2&&(c.r>innerWidth+1||c.l<-1)&&!A.sc){out.set('창 밖 · '+pth(A.el),'"'+txt(A.el)+'" '+Math.round(Math.max(c.r-innerWidth,-c.l))+'px');break;}}
    for(let j=i+1;j<boxes.length;j++){const B=boxes[j];if(A.el.contains(B.el)||B.el.contains(A.el))continue;
      if(!!A.fx!==!!B.fx)continue;
      // 그림(송출 화면 등) 위에 일부러 얹은 글·띠: 그림과 같은 칸 안에서 떠 있는(absolute) 것
      if([A,B].some((M,k)=>{const O=k?A:B;if(!M.el.matches('img,canvas,video'))return false;for(let q=O.el;q&&q!==M.el.parentElement&&q!==document.body;q=q.parentElement)if(getComputedStyle(q).position==='absolute')return M.el.parentElement.contains(q);return false;}))continue; // 떠 있는 단추(맨 위로 등)와 스크롤되는 글은 따로 봐요
      if(A.fx&&B.fx&&A.fx!==B.fx&&(A.sc||B.sc))continue; // 떠 있는 띠 밑을 지나는 스크롤 칸 내용: 밀면 비켜나요
      const same=A.sc===B.sc;let hit=null;
      for(const qa of A.rects){const ca=same?rr(qa,A.el,A.sc):rr(qa,A.el,null);if(ca.r-ca.l<2||ca.b-ca.t<2)continue;
        for(const qb of B.rects){const cb=same?rr(qb,B.el,B.sc):rr(qb,B.el,null);if(cb.r-cb.l<2||cb.b-cb.t<2)continue;const o=ov(ca,cb);if(o){hit=o;break;}}if(hit)break;}
      if(hit){const k='겹침 · '+pth(A.el)+'  ↔  '+pth(B.el);if(!out.has(k))out.set(k,'"'+txt(A.el)+'" ↔ "'+txt(B.el)+'" '+Math.round(hit[0])+'×'+Math.round(hit[1]));}}}
  if(document.documentElement.scrollWidth>innerWidth+1)out.set('페이지 가로 스크롤 생김',document.documentElement.scrollWidth+'>'+innerWidth);
  for(const q of root.querySelectorAll('*')){const c=getComputedStyle(q);if(/(auto|scroll)/.test(c.overflowX)&&q.scrollWidth>q.clientWidth+2&&q.clientWidth>0&&!q.matches('textarea,input,.lvgrid,.thgrid,[data-hscroll]')&&seen(q)&&q.offsetParent)out.set('가로 스크롤 칸 · '+pth(q),q.scrollWidth+'>'+q.clientWidth);}
  return [...out].map(([k,d])=>k+'  '+d);}`;
// 일부러 겹친 것: [찾은 글에 들어 있는 말, 이유]
const OK=[
  ['#hlBack','가사 칸 뒤 강조 그림: 글자칸과 같은 자리에 일부러 겹쳐 그려요'],
  ['button.thnav','테마 넘기기 ‹ › 단추를 카드 줄 위에 일부러 걸쳐요 (겹침.mjs와 같은 이유)'],
  ['가로 스크롤 칸 · section#v-home.view > div#pbar.pbar > div#lookBox.look.ribbon','꾸미기 띠: 좁은 화면에서는 옆으로 밀어 보는 띠'],
  ['가로 스크롤 칸 · div#gtWrap.gtwrap > div#gtBar.gtbar > div#gtabs.gtabs','미리보기 묶음 탭: 옆으로 밀어 보는 줄'],
  ['가로 스크롤 칸 · div.manhead > div.thpw > div#thPick.thpick','테마 카드 줄: ‹ › 로 넘겨 보는 줄'],
];

const SEED=`for(const [id,v] of [['outText','만복의 근원 하나님\\n온 백성 찬송 드리고\\n\\n저 천사여 찬송하세\\n찬송 성부 성자 성령\\n\\n아멘 아멘\\n아멘'],['wordText','요한복음 3:16\\n하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니\\n\\n이는 저를 믿는 자마다\\n멸망치 않고 영생을 얻게'],['quoteText','시편 23:1\\n여호와는 나의 목자시니\\n내가 부족함이 없으리로다']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
  try{$('wRef').value='요한복음 3:16';wGpUI();}catch(e){}
  me={id:'u1',name:'김목자',church:'test-church',role:'admin'};CHURCHES=[{id:'test-church',my:'김목자',name:'시험교회'}];try{renderChurch();}catch(e){}
  try{cfLearn([{t:'cover',title:'주일 2부 예배'},{t:'notice',text:'예배로 부름\\n인도자'},{t:'song',title:'나 같은 죄인',hymn:305},{t:'song',title:'은혜'},{t:'text',title:'사도신경'},{t:'notice',text:'대표기도\\n박영희 권사'},{t:'word',book:'요한복음',ch:3,v1:16,v2:18},{t:'sermon',title:'이처럼 사랑하사',who:'윤형림 목사'},{t:'ad',title:'교회 소식'},{t:'notice',text:'축도\\n이수관 목사'}]);}catch(e){}
  return 1`;
// 화면들: [이름, 여는 코드, 살펴볼 곳]
const VIEWS=[
  ['첫 화면',`showGate();return 1`,'#gate'],
  ['찬양 탭',`setPage('song');return 1`,'body'],
  ['말씀 탭',`setPage('word');return 1`,'body'],
  ['순서·광고 탭',`setPage('info');return 1`,'body'],
  ['슬라이드 탭',`setPage('slides');await W(800);return 1`,'body'],
  ['AI 헬퍼',`openStart();await W(400);hpGreet.fin?.();return 1`,'#contibox'],
  ['예배 양식',`openStart();await W(300);hpGreet.fin?.();setContiMode('form');return 1`,'#contibox'],
  ['순서 넣기 창',`openConti();return 1`,'#contibox'],
  ['설정',`openSet();return 1`,'#setbox'],
  ['매뉴얼',`openMan('song');await W(400);return 1`,'#manDlg'],
  ['예배 보관함',`openSv();await W(300);return 1`,'#svbox'],
  ['찬양 보관함',`openLib();await W(300);return 1`,'#libbox'],
  ['휴지통',`$('trashOpen').click();await W(200);return 1`,'#trashbox'],
  ['편집 기록',`openLog();await W(300);return 1`,'#logbox'],
  ['자막 양식',`openFmt();await W(300);return 1`,'.fmtbox.on'],
  ['배경 고르기',`setPage('slides');await W(500);bgOpen(0,'song');await W(600);return 1`,'#bgDlg'],
  ['테마 고르기',`setPage('slides');await W(500);thOpen();await W(600);return 1`,'#thDlg'],
  ['송출',`setPage('slides');await W(800);$('dlLive').click();await W(800);if(!$('lvStart').disabled)$('lvStart').click();await W(1500);return 1`,'#livebox'],
  ['리모컨',`rmOpen();await W(800);rmGot({src:'pc1',on:true,seq:Date.now()*100,off:false,open:true,name:'12월 13일 주일예배',i:3,n:8,black:false,clear:false,list:[['a',1,0],['b',2,1],['c',3,2],['d',4,2],['e',5,3],['f',6,4],['g',7,5],['h',8,6]],groups:['주일 2부 예배','예배로 부름','나 같은 죄인 살리신','사도신경','요한복음 3장 16-18절','이처럼 사랑하사','축도'],tags:['표지','순서','찬양 1','고백문','설교 본문','설교 제목','순서'],alib:['12가 3456 차량 이동 부탁드립니다'],alert:null,cur:{t:'나 같은 죄인 살리신',img:'',h:4,say:'나 같은 죄인 살리신\\n주 은혜 놀라워'},next:{t:'사도신경',img:'',h:5,say:''}});await W(300);return 1`,'#rmbox'],
  ['리모컨 긴급 문자',`rmOpen();await W(800);rmGot({src:'pc1',on:true,seq:Date.now()*100,off:false,open:true,name:'12월 13일 주일예배',i:3,n:8,black:false,clear:false,list:[['a',1,0],['b',2,1],['c',3,2],['d',4,2],['e',5,3],['f',6,4],['g',7,5],['h',8,6]],groups:['주일 2부 예배','예배로 부름','나 같은 죄인 살리신','사도신경','요한복음 3장 16-18절','이처럼 사랑하사','축도'],tags:['표지','순서','찬양 1','고백문','설교 본문','설교 제목','순서'],alib:['12가 3456 차량 이동 부탁드립니다'],alert:null,cur:{t:'나 같은 죄인 살리신',img:'',h:4,say:'나 같은 죄인 살리신\\n주 은혜 놀라워'},next:{t:'사도신경',img:'',h:5,say:''}});await W(300);$('rmAlB').click();await W(300);return 1`,'#rmbox'],
  ['무대 진행표',`rmOpen();await W(600);stSet(true);rmGot({src:'pc1',on:true,seq:Date.now()*100,off:false,open:true,name:'12월 13일 주일예배',i:3,n:8,black:false,clear:false,list:[['a',1,0],['b',2,1],['c',3,2],['d',4,2],['e',5,3],['f',6,4],['g',7,5],['h',8,6]],groups:['주일 2부 예배','예배로 부름','나 같은 죄인 살리신','사도신경','요한복음 3장 16-18절','이처럼 사랑하사','축도'],tags:['표지','순서','찬양 1','고백문','설교 본문','설교 제목','순서'],alib:['12가 3456 차량 이동 부탁드립니다'],alert:null,cur:{t:'나 같은 죄인 살리신',img:'',h:4,say:'나 같은 죄인 살리신\\n주 은혜 놀라워'},next:{t:'사도신경',img:'',h:5,say:''}});stPlanSet(true);await W(600);return 1`,'#rmbox'],
  ['긴급 문자 창',`setPage('slides');await W(800);$('dlLive').click();await W(800);if(!$('lvStart').disabled)$('lvStart').click();await W(1500);$('lvAlert').click();await W(400);$('alTx').value='12가 3456 차량 이동 부탁드립니다';$('alTx').dispatchEvent(new Event('input'));return 1`,'#alDlg'],
  ['송출 긴급 띠·로고',`setPage('slides');await W(800);$('dlLive').click();await W(800);if(!$('lvStart').disabled)$('lvStart').click();await W(1500);alertShow('○○ 어린이 부모님, 영아부실로 와 주세요','bottom',0);liveLogoTog(true);await W(600);return 1`,'#livebox'],
  ['무대 화면',`rmOpen();await W(600);stSet(true);await W(600);return 1`,'#rmbox'],
];

VIEWS.push(['송출 모든 화면',`setPage('slides');await W(800);$('dlLive').click();await W(800);if(!$('lvStart').disabled)$('lvStart').click();await W(1500);allSet(true);await W(800);return 1`,'#livebox']);

const SIZES=[[360,780],[390,844],[430,932],[844,390],[744,1133],[820,1180],[1024,1366],[1180,820],[1366,1024]].filter(([w])=>!process.env.SIZE||String(w)===process.env.SIZE);
const res={};let total=0;const t00=Date.now();
try{
  await send('Page.navigate',{url:base},S);await z(2000);await ev(`sessionStorage.setItem('cj_church','test-church')`);
  for(const [name,openJs,root] of VIEWS){if(process.env.ONLY&&!name.includes(process.env.ONLY))continue;
    for(const [w,h] of SIZES){
      await size(w,h);await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof cfLearn==='function'&&LOOK`);await z(900);
      await ev(`localStorage.removeItem('lvAll');window.W=ms=>new Promise(r=>setTimeout(r,ms));${name==='첫 화면'?'':"$('gate').classList.remove('on');"}if(document.body.classList.contains('lkhide'))$('lkTog')?.click();${SEED}`);
      try{await ev(openJs);}catch(e){(res[name]??={})['열기 실패']=[e.message.slice(0,120)];break;}
      await z(600);await ev(`await document.fonts.ready;return 1`);
      // 첫 화면은 아래로 내려 보며 나타나는 움직임을 다 끝내요
      if(name==='첫 화면')await ev(`const G=$('gate');for(let y=0;y<G.scrollHeight;y+=300){G.scrollTop=y;await W(40);}await W(1800);const gw=$('glWon');for(let i=0;i<60&&gw&&(gw.textContent!=='0'||gw.getAnimations().some(a=>a.playState==='running'));i++)await W(100);G.scrollTop=0;await W(300);return 1`);
      const list=await ev(`const R=document.querySelector('${root}');if(!R)return ['(화면을 못 찾음: ${root})'];return (${SCAN})(R)`);
      const keep=list.filter(x=>!OK.some(([k])=>x.includes(k)));
      for(const x of keep){(res[name]??={})[x]??=[];res[name][x].push(w+'×'+h);}
      if((keep.length||process.env.SHOTALL)&&SHOT)fs.writeFileSync(path.join(SHOT,`${name}-${w}x${h}.png`),Buffer.from((await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},S)).result.data,'base64'));
    }
    console.log(`  ${name} 끝 (${Math.round((Date.now()-t00)/1000)}초)`);}
}catch(e){console.log('멈춤:',e.message);total++;}
for(const [name,m] of Object.entries(res)){console.log(`\n■ ${name}`);for(const [k,ws] of Object.entries(m)){total++;console.log(`  - ${k}   [${ws.join(', ')}]`);}}
console.log(`\n찾은 곳 ${total}개`);
ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(total?1:0);
