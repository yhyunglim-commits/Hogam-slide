// 디자인 정밀 점검: node 시험/디자인정밀.mjs  (10분 안팎 · 실제 서버에는 붙지 않아요)
// 글자넘침.mjs와 같은 24개 화면을 밝은·어두운 테마 × 넓은 창·폰으로 열고, 보이는 모든 글자·단추를 하나씩 재요 (2026-12-19 호감)
// 글꼴이 Pretendard가 아님 · 11px보다 작은 글자 · 색 대비 모자람(작은 글 4.5, 큰 글 3) · 폰(손가락)에서 24px보다 작은 단추 · 이름 없는 단추 · 깨진 그림 · 빠진 아이콘
// ONLY=송출 · SIZE=390 · THEME=dark 로 좁히고, SHOT=폴더 면 문제 있는 화면을 찍어요 (SHOTALL=1 이면 전부)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-design-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
const size=async(w,h)=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<600},S);await send('Emulation.setTouchEmulationEnabled',{enabled:w<600,maxTouchPoints:w<600?5:0},S);await z(450);};


// 일부러 그런 것 (찾은 문구에 이 글이 들어 있으면 빼요): 이유
const OK=[
  ['#lvAlertV.alband','긴급 띠는 슬라이드 그림 위 반투명 어두운 띠라 배경색을 잴 수 없음 (화면으로 보면 잘 읽힘)'],
  ['span#lvSt.lvst','ON AIR 표시는 방송 느낌을 내려고 일부러 Noto Sans KR'],
];
const SCAN=`(root)=>{const out=new Map();const add=(k,el,d)=>{const key=k+' · '+pth(el);if(!out.has(key))out.set(key,d||'');};
  const vis=e=>{const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return r.width>1&&r.height>1&&cs.visibility!=='hidden'&&cs.display!=='none'&&+cs.opacity>0.05;};
  const nm=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+[...e.classList].filter(c=>!/^(on|ph|ph-fill)$/.test(c)).slice(0,2).map(c=>'.'+c).join('');
  const pth=e=>{const a=[];for(let x=e;x&&x!==document.body&&a.length<3;x=x.parentElement)a.unshift(nm(x));return a.join(' > ');};
  const txt=e=>(e.innerText||e.value||e.getAttribute('aria-label')||e.title||'').replace(/\\s+/g,' ').trim().slice(0,24);
  const shown=e=>{const r=e.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)return false;for(let q=e.parentElement;q&&q!==document.body;q=q.parentElement){const c=getComputedStyle(q);if(/(auto|scroll|hidden)/.test(c.overflowY+c.overflowX)){const b=q.getBoundingClientRect();if(r.bottom<b.top+2||r.top>b.bottom-2||r.right<b.left+2||r.left>b.right-2)return false;}}return true;};
  // 슬라이드 그림·글꼴 견본처럼 교회가 고르는 글꼴·색이 나오는 곳
  const free=e=>e.closest('svg,canvas,iframe,video,script,style,template,option,datalist,.toast,#tip,[style*="font-family"],[style*="background"]');
  // color-mix()는 color(srgb 0~1 …)로 나와요
  const rgba=s=>{const m=s.match(/[\\d.]+/g);if(!m)return null;if(/^color\\(srgb/.test(s))return [m[0]*255,m[1]*255,m[2]*255,m[3]===undefined?1:+m[3]];return [+m[0],+m[1],+m[2],m[3]===undefined?1:+m[3]];};
  const over=(a,b)=>{const t=a[3];return [a[0]*t+b[0]*(1-t),a[1]*t+b[1]*(1-t),a[2]*t+b[2]*(1-t),1];};
  const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2]);};
  // 글자 뒤 배경색: 위로 올라가며 겹쳐 칠해요. 그림·그라데이션을 만나면 잴 수 없음(null)
  const bgOf=e=>{const layers=[];for(let q=e;q;q=q.parentElement){const c=getComputedStyle(q);if(c.backgroundImage!=='none')return null;if(q!==e&&c.filter!=='none'&&/blur/.test(c.backdropFilter||''))return null;const b=rgba(c.backgroundColor);if(b&&b[3]>0){layers.push(b);if(b[3]>=.99)break;}}
    let base=rgba(getComputedStyle(document.documentElement).backgroundColor)||[255,255,255,1];if(base[3]<1)base=[255,255,255,1];for(let i=layers.length-1;i>=0;i--)base=over(layers[i],base);return base;};
  const dim=e=>{let o=1;for(let q=e;q;q=q.parentElement)o*=+getComputedStyle(q).opacity;return o;};
  const coarse=matchMedia('(pointer:coarse)').matches&&innerWidth<600;
  const fam=getComputedStyle(document.body).fontFamily.split(',')[0].trim();
  for(const el of root.querySelectorAll('*')){
    if(!vis(el)||!shown(el))continue;const cs=getComputedStyle(el),r=el.getBoundingClientRect();
    // 빠진 아이콘·깨진 그림
    if(el.matches('i.ph,i.ph-fill')){const c=getComputedStyle(el,'::before').content;if(!el.textContent.trim()&&(c==='none'||c==='""'||c==='normal'))add('빠진 아이콘',el,[...el.classList].join(' '));continue;}
    if(el.tagName==='IMG'){if(el.complete&&!el.naturalWidth&&el.getAttribute('src'))add('깨진 그림',el,el.getAttribute('src').slice(0,40));continue;}
    if(free(el))continue;
    // 누르는 것: 크기·이름
    const press=el.matches('button,a[href],[role=button],[role=tab],select,input:not([type=hidden]):not([type=range]),label.ck,summary');
    if(press&&!el.disabled){
      const inl=el.tagName==='A'&&cs.display==='inline'&&el.parentElement&&el.parentElement.innerText.trim().length>el.innerText.trim().length+4;
      // 눌리는 자리 = 칸 + ::after로 넓힌 만큼 (손가락 기기에서 사방 6px 넓혀요). 마우스 화면에서는 재지 않아요
      const hit=x=>{const q=x.getBoundingClientRect(),a=getComputedStyle(x,'::after');let w=q.width,h=q.height;if(a.content!=='none'&&a.position==='absolute'){w+=Math.max(0,-parseFloat(a.left)||0)+Math.max(0,-parseFloat(a.right)||0);h+=Math.max(0,-parseFloat(a.top)||0)+Math.max(0,-parseFloat(a.bottom)||0);}return {width:w,height:h};};
      const tiny=hit(el.matches('input[type=checkbox],input[type=radio]')&&el.closest('label')||el);
      if(coarse&&!inl&&(tiny.width<23.5||tiny.height<23.5))add('누르기 작은 단추',el,'"'+txt(el)+'" '+Math.round(tiny.width)+'×'+Math.round(tiny.height));
      if(el.matches('button,[role=button],[role=tab]')&&!(el.innerText||'').trim()&&!el.getAttribute('aria-label')&&!el.title&&!el.getAttribute('aria-labelledby'))add('이름 없는 단추',el,'');
    }
    // 글자를 직접 가진 칸: 글꼴·크기·대비
    const own=[...el.childNodes].some(t=>t.nodeType===3&&t.data.trim())||el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]),select,textarea');
    if(!own||el.closest('i.ph,i.ph-fill,kbd,code,pre'))continue;
    const f0=cs.fontFamily.split(',')[0].trim();
    if(f0!==fam&&!/Material Symbols/.test(f0))add('다른 글꼴',el,'"'+txt(el)+'" '+f0);
    const fs=parseFloat(cs.fontSize);
    if(fs<11&&fs>0)add('작은 글자',el,'"'+txt(el)+'" '+fs+'px');
    if(el.disabled||el.closest('[disabled],[aria-disabled=true],.disabled')||dim(el)<.99)continue;
    if(el.matches('input,textarea')&&!el.value)continue;
    const fg=rgba(cs.color),bg=bgOf(el);if(!fg||!bg)continue;
    const c=over(fg,bg),L1=lum(c),L2=lum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
    const big=fs>=24||(fs>=18.6&&+cs.fontWeight>=700),need=big?3:4.5;
    if(ratio<need)add('색 대비 모자람',el,'"'+txt(el)+'" '+ratio.toFixed(2)+'<'+need+' ('+cs.color+' / rgb('+bg.slice(0,3).map(Math.round)+'))');
  }
  if(!document.fonts.check('16px "Pretendard Variable"'))out.set('Pretendard 글꼴을 못 받음','');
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
  ['이번 주 홈',`closeConti();showHome();await W(500);return 1`,'#wkHome'],
  ['AI 헬퍼',`hideHome();openStart();await W(400);hpGreet.fin?.();return 1`,'#contibox'],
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
const SIZES=[[1440,900],[390,844]].filter(([w])=>!process.env.SIZE||String(w)===process.env.SIZE);
const THEMES=['light','dark'].filter(t=>!process.env.THEME||t===process.env.THEME);
const res={};let total=0;
try{
  await send('Page.navigate',{url:base},S);await z(2000);await ev(`sessionStorage.setItem('cj_church','test-church')`);
  for(const [name,openJs,root] of VIEWS){if(process.env.ONLY&&!name.includes(process.env.ONLY))continue;
    for(const th of THEMES)for(const [w,h] of SIZES){const tag=(th==='dark'?'어두움':'밝음')+' '+w;
      await size(w,h);await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof cfLearn==='function'&&LOOK`);await z(900);
      await ev(`document.documentElement.dataset.theme='${th}';window.W=ms=>new Promise(r=>setTimeout(r,ms));$('gate').classList.remove('on');if(document.body.classList.contains('lkhide'))$('lkTog')?.click();${SEED}`);
      try{await ev(openJs);}catch(e){(res[name]??={})['열기 실패']=[e.message.slice(0,120)];break;}
      await ev(`document.documentElement.dataset.theme='${th}';return 1`);
      await z(600);await ev(`await document.fonts.ready;return 1`);
      const list=await ev(`const R=document.querySelector('${root}');if(!R)return ['(화면을 못 찾음: ${root})'];return (${SCAN})(R)`);
      const keep=list.filter(x=>!OK.some(([k])=>x.includes(k)));
      for(const x of keep){(res[name]??={})[x]??=[];res[name][x].push(tag);}
      if((keep.length||process.env.SHOTALL)&&SHOT)fs.writeFileSync(path.join(SHOT,`${name}-${th}-${w}.png`),Buffer.from((await send('Page.captureScreenshot',{format:'png'},S)).result.data,'base64'));
    }}
}catch(e){console.log('멈춤:',e.message);}
const kinds={};
for(const [name,m] of Object.entries(res)){console.log(`\n■ ${name}`);for(const [k,ws] of Object.entries(m)){total++;kinds[k.split('  ')[0].split(' · ')[0]]=(kinds[k.split('  ')[0].split(' · ')[0]]||0)+1;console.log(`  - ${k}   [${ws.join(', ')}]`);}}
console.log('\n종류별:',JSON.stringify(kinds));
console.log(`찾은 곳 ${total}개`);
ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(total?1:0);
