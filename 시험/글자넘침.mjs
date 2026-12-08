// 글자·칸 크기 전체 점검: node 시험/글자넘침.mjs  (5분 안팎 · 실제 서버에는 붙지 않아요)
// 모든 화면(첫 화면·4탭·AI 헬퍼·양식·설정·매뉴얼·보관함·휴지통·편집 기록·자막 양식·배경·테마·송출·리모컨·무대)을
// 창 크기 5개로 열고, 글자가 칸 밖으로 넘치거나 잘리거나, 단추·이름표가 단어 중간에서 줄바꿈되거나, 단추가 가려진 곳을 찾아요 (2026-12-08 호감)
// 겹침.mjs(나란한 칸끼리 겹침)와 짝이에요. ONLY=송출 처럼 한 화면만, SIZE=390 처럼 한 크기만, SHOT=폴더 면 문제 있는 화면을 찍어요
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-text-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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

// 일부러 그런 것 (찾은 문구에 이 글이 들어 있으면 빼요): 이유
const OK=[
  ['말줄임(…)','text-overflow: ellipsis로 일부러 줄인 글'],
];
// 화면 안에서 찾기: 글자 넘침 · 잘림 · 단어 중간 줄바꿈 · 단추 줄바꿈 · 입력칸 안내글 잘림 · 가려진 단추 · 창 밖
const SCAN=`(root)=>{const out=new Map();const add=(k,el,d)=>{const key=k+' · '+pth(el);if(!out.has(key))out.set(key,d||'');};
  const vis=e=>{const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return r.width>1&&r.height>1&&cs.visibility!=='hidden'&&cs.display!=='none'&&+cs.opacity>0.05;};
  const nm=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+[...e.classList].filter(c=>!/^(on|ph|ph-fill)$/.test(c)).slice(0,2).map(c=>'.'+c).join('');
  const pth=e=>{const a=[];for(let x=e;x&&x!==document.body&&a.length<3;x=x.parentElement)a.unshift(nm(x));return a.join(' > ');};
  const txt=e=>(e.innerText||e.value||e.placeholder||'').replace(/\\s+/g,' ').trim().slice(0,28);
  // 스크롤 칸 안에서 지금 안 보이는 것은 빼요
  const shown=e=>{const r=e.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return false;for(let q=e.parentElement;q&&q!==document.body;q=q.parentElement){const c=getComputedStyle(q);if(/(auto|scroll|hidden)/.test(c.overflowY+c.overflowX)){const b=q.getBoundingClientRect();if(r.bottom<b.top+2||r.top>b.bottom-2)return false;}}return true;};
  const cv=document.createElement('canvas').getContext('2d');
  const KO=/[가-힣A-Za-z0-9]/;
  for(const el of root.querySelectorAll('*')){
    if(el.closest('svg,canvas,script,style,datalist,option,template,i[aria-hidden],.toast,#tip'))continue;if(!vis(el)||!shown(el))continue;
    const cs=getComputedStyle(el),r=el.getBoundingClientRect();
    // 1) 입력칸: 넣은 글·안내글이 칸보다 김
    if(el.matches('input[type=text],input[type=search],input:not([type]),textarea')&&el.tagName==='INPUT'){
      cv.font=cs.font;const room=el.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
      if(!el.value&&el.placeholder&&cv.measureText(el.placeholder).width>room+2)add('안내글 잘림',el,'"'+el.placeholder.slice(0,30)+'" '+Math.round(cv.measureText(el.placeholder).width)+'>'+Math.round(room));
      continue;}
    if(el.tagName==='SELECT'){cv.font=cs.font;const o=el.options[el.selectedIndex];const room=el.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-18;if(o&&cv.measureText(o.text).width>room+2)add('고른 글 잘림',el,'"'+o.text.slice(0,24)+'"');continue;}
    // 2) 글자를 직접 가진 칸: 글자 줄이 칸 밖으로
    const own=[...el.childNodes].filter(t=>t.nodeType===3&&t.data.trim());
    if(own.length){const rg=document.createRange();
      const pl=r.left+parseFloat(cs.borderLeftWidth),pr=r.right-parseFloat(cs.borderRightWidth),pb=r.bottom-parseFloat(cs.borderBottomWidth);
      let lines=new Set(),cut=0,outR=0,outB=0;
      for(const t of own){rg.selectNodeContents(t);for(const q of rg.getClientRects()){if(q.width<1)continue;lines.add(Math.round(q.top));if(q.right>pr+1.5)outR=Math.max(outR,q.right-pr);if(q.left<pl-1.5)outR=Math.max(outR,pl-q.left);if(q.bottom>pb+2)outB=Math.max(outB,q.bottom-pb);}}
      const clip=/(hidden|clip)/.test(cs.overflowX),ell=cs.textOverflow==='ellipsis';
      if(outR>1&&!ell)add(clip?'글자 잘림(옆)':'글자 넘침(옆)',el,'"'+txt(el)+'" '+Math.round(outR)+'px');
      if(outB>2&&!/(auto|scroll)/.test(cs.overflowY)&&cs.display!=='inline')add(/(hidden|clip)/.test(cs.overflowY)?'글자 잘림(아래)':'글자 넘침(아래)',el,'"'+txt(el)+'" '+Math.round(outB)+'px');
      // 3) 단추·이름표·탭·제목이 두 줄로 갈라짐
      if(lines.size>1&&(el.matches('b,strong,th,legend,.stag,.chip,.tag,.pill,.badge,[role=tab],h2,h3,h4')||(el.matches('button,.btn,label.ck')&&!el.querySelector('b,small,span')))&&txt(el).length<=24)add('이름표가 두 줄로',el,'"'+txt(el)+'"');
      // 4) 단어 중간에서 줄이 바뀜 (예: 주일예/배)
      if(lines.size>1&&cs.wordBreak!=='break-all'){for(const t of own){const s=t.data;let prev=null;for(let i=0;i<s.length;i++){if(!KO.test(s[i]))continue;rg.setStart(t,i);rg.setEnd(t,i+1);const q=rg.getClientRects()[0];if(!q)continue;const top=Math.round(q.top);if(prev!==null&&top>prev.top+2&&KO.test(s[i-1]||'')&&prev.i===i-1){add('단어 중간 줄바꿈',el,'"'+s.slice(Math.max(0,i-6),i)+'/'+s.slice(i,i+4)+'"');break;}prev={top,i};}}}
      // 5) 잘리는 칸(스크롤 아님) 안의 글
      if(/(hidden|clip)/.test(cs.overflowX)&&!ell&&el.scrollWidth>el.clientWidth+2)add('글자 잘림(칸)',el,'"'+txt(el)+'" '+(el.scrollWidth-el.clientWidth)+'px');
    }
    // 5-1) 단추 글이 두 줄로 (안에 작은 글(span)이 있어도: '개역한글/넣기' 같은 것)
    if(el.matches('button,.btn,a.btn')&&!el.querySelector('b,small,strong,div,p,br,img,canvas')&&!el.closest('.cwk,.lcard .cpick3,.iadd')){const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.3,t=(el.innerText||'').trim();
      if(t&&!t.includes('\\n')&&t.length<=24){const rg=document.createRange(),tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),tops=[];let nd;
        while((nd=tw.nextNode())){if(!nd.data.trim()||nd.parentElement.closest('i,svg,kbd,[aria-hidden=true],.sr'))continue;rg.selectNodeContents(nd);for(const q of rg.getClientRects())if(q.width>1)tops.push(q.top);}
        if(tops.length>1&&Math.max(...tops)-Math.min(...tops)>(parseFloat(cs.fontSize)*.9))add('단추 글이 두 줄로',el,'"'+t+'"');}}
    // 6) 단추가 다른 것에 가려짐
    if(el.matches('button,a.btn,label.btn,[role=tab]')&&r.width>6&&r.height>6&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth){
      const x=r.left+r.width/2,y=r.top+r.height/2;
      let inView=true,scroller=null;for(let q=el.parentElement;q&&q!==document.body;q=q.parentElement){const c=getComputedStyle(q);if(/(auto|scroll)/.test(c.overflowY)&&q.scrollHeight>q.clientHeight+1){scroller=scroller||q;const b=q.getBoundingClientRect();if(y<b.top||y>b.bottom)inView=false;}}
      const hit=inView&&document.elementFromPoint(x,y);
      if(hit&&!el.contains(hit)&&!hit.contains(el)&&!hit.closest('#tip,.toast')){
        // 붙박이 띠(고정·sticky) 밑으로 지나가는 것은 스크롤하면 꺼낼 수 있어서 괜찮아요. 붙박이 칸 안의 단추가 가려지면 문제
        const bar=(()=>{for(let q=hit;q&&q!==document.documentElement;q=q.parentElement){const p=getComputedStyle(q).position;if(p==='fixed'||p==='sticky')return q;}})();
        const fixedEl=(()=>{for(let q=el;q&&q!==document.documentElement;q=q.parentElement){if(getComputedStyle(q).position==='fixed')return q;}})();
        const canScroll=scroller||document.scrollingElement.scrollHeight>innerHeight+1;
        if(!(bar&&!bar.contains(el)&&canScroll&&(!fixedEl||fixedEl.contains(bar)||scroller)))add('단추가 가려짐',el,'"'+txt(el)+'" ← '+nm(hit));}}
    // 7) 창 밖으로 (가로)
    if(r.right>innerWidth+1&&!['fixed','absolute'].includes(cs.position)&&!(()=>{for(let q=el.parentElement;q;q=q.parentElement){const c=getComputedStyle(q);if(/(auto|scroll|hidden)/.test(c.overflowX))return 1;}})())add('창 밖',el,Math.round(r.right-innerWidth)+'px');
  }
  if(document.documentElement.scrollWidth>innerWidth+1)out.set('페이지 가로 스크롤 생김',document.documentElement.scrollWidth+'>'+innerWidth);
  return [...out].map(([k,d])=>k+'  '+d);}`;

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
const SIZES=[[1440,900],[1280,720],[1024,768],[768,1024],[390,844]].filter(([w])=>!process.env.SIZE||String(w)===process.env.SIZE);
const res={};let total=0;
try{
  await send('Page.navigate',{url:base},S);await z(2000);await ev(`sessionStorage.setItem('cj_church','test-church')`);
  for(const [name,openJs,root] of VIEWS){if(process.env.ONLY&&!name.includes(process.env.ONLY))continue;
    for(const [w,h] of SIZES){
      await size(w,h);await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof cfLearn==='function'&&LOOK`);await z(900);
      await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));$('gate').classList.remove('on');if(document.body.classList.contains('lkhide'))$('lkTog')?.click();${SEED}`);
      try{await ev(openJs);}catch(e){(res[name]??={})['열기 실패']=[e.message.slice(0,120)];break;}
      await z(500);await ev(`await document.fonts.ready;return 1`);
      const list=await ev(`const R=document.querySelector('${root}');if(!R)return ['(화면을 못 찾음: ${root})'];return (${SCAN})(R)`);
      const keep=list.filter(x=>!OK.some(([k])=>x.includes(k)));
      for(const x of keep){(res[name]??={})[x]??=[];res[name][x].push(w);}
      if((keep.length||process.env.SHOTALL)&&SHOT)fs.writeFileSync(path.join(SHOT,`${name}-${w}.png`),Buffer.from((await send('Page.captureScreenshot',{format:'png'},S)).result.data,'base64'));
    }}
}catch(e){console.log('멈춤:',e.message);}
for(const [name,m] of Object.entries(res)){console.log(`\n■ ${name}`);for(const [k,ws] of Object.entries(m)){total++;console.log(`  - ${k}   [${ws.join(', ')}]`);}}
console.log(`\n찾은 곳 ${total}개`);
ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(total?1:0);
