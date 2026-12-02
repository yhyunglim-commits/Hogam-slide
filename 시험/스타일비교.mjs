// 화면 모양 비교: node 시험/스타일비교.mjs [기준=HEAD]  (CSS를 정리해도 화면이 그대로인지 봐요. 실제 서버에는 붙지 않아요)
// 지금 파일과 기준 커밋의 index.html을 나란히 띄워, 같은 화면을 열고 보이는 모든 요소의 최종 스타일·자리를 견줘요.
// 다른 곳이 있으면 요소·속성·값을 적고, 두 판의 사진을 SHOT 폴더(없으면 임시 폴더)에 남겨요.
// 못 보는 것: 마우스를 올린 상태 · 누르는 중 · 애니메이션 중간(모두 처음 순간으로 멈춰서 봐요)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn,execFileSync} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const REF=process.argv[2]||'HEAD',ONLY=process.env.ONLY,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-css-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const SHOT=process.env.SHOT||fs.mkdtempSync(path.join(os.tmpdir(),'hogam-css-shot-'));fs.mkdirSync(SHOT,{recursive:true});
const OLD=execFileSync('git',['show',REF+':index.html'],{cwd:ROOT,maxBuffer:64<<20});
const serve=page=>{const s=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(ROOT,u);
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(u==='/index.html'&&page){r.setHeader('content-type','text/html; charset=utf-8');return r.end(page);}
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
  return new Promise(r=>s.listen(0,'127.0.0.1',()=>r({s,url:`http://127.0.0.1:${s.address().port}/index.html`})));};
const A=await serve(OLD),B=await serve(null); // A = 기준, B = 지금 파일
const ch=spawn(CHROME,['--headless=new','--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--hide-scrollbars','--font-render-hinting=none','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async()=>{const{targetId}=(await send('Target.createTarget',{url:'about:blank'})).result;const s=(await send('Target.attachToTarget',{targetId,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const ev=async(s,e)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(s,e,ms=30000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(s,`return !!(${e})`).catch(()=>0))return true;await z(150);}return false;};

// 화면을 같은 글로 채워요 (매뉴얼찍기·편집 시험과 같은 내용)
const FILL=`$('outText').value='만복의 근원 하나님\\n온 백성 찬송 드리고\\n\\n저 천사여 찬송하세\\n찬송 성부 성자 성령';$('outText').dispatchEvent(new Event('input',{bubbles:true}));
  $('wordText').value='요한복음 3:16\\n16 하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니';$('wordText').dispatchEvent(new Event('input',{bubbles:true}));
  INFO=[{id:'a1',k:'cover',title:'감사주일',band:'주일예배',time:'11시'},{id:'a2',k:'notice',body:'기도\\n홍길동 장로'}];infoSel=0;saveInfo();`;
// 화면마다: 여는 방법 (기다릴 조건)
const SCREENS={
  첫화면:{gate:true,go:``},
  찬양:{go:`setPage('song')`},
  말씀:{go:`setPage('word')`},
  순서광고:{go:`setPage('info')`},
  미리보기:{go:`setPage('slides')`},
  크게보기:{go:`setPage('slides');await W(400);openSlide(0)`},
  설정:{go:`openSet()`},
  곡보관함:{go:`openLib()`},
  예배보관함:{go:`openSv()`},
  양식설정:{go:`setPage('song');await W(300);openFmt()`},
  송출준비:{go:`setPage('slides');await W(400);$('dlLive').click()`,wait:`!$('lvStart').disabled`},
};
const SIZES={넓은:{width:1440,height:900,mobile:false},중간:{width:1024,height:768,mobile:false},좁은:{width:720,height:900,mobile:false},폰:{width:390,height:844,mobile:true}}; // 중간·좁은: 1101px·760px 경계 사이의 화면 폭 규칙도 보려고
const THEMES=['light','dark'];

// 보이는 요소마다: 자리 + 최종 스타일 전부 (::before·::after 포함). 애니메이션은 처음 순간에 멈춰요
// 자바스크립트로 움직이는 것(첫 화면 작업 모습 넘김·글자 효과)은 타이머를 모두 멈추고 같은 처음 모습으로 맞춰요
const FREEZE=`const top=setTimeout(()=>{},0);for(let i=0;i<=top;i++){clearTimeout(i);clearInterval(i);}
  document.querySelectorAll('#gvl .is-on,#gvl .is-dn,#gvl .is-run,#gvl .is-cur,#gvl .is-flip').forEach(e=>e.classList.remove('is-on','is-dn','is-run','is-cur','is-flip'));
  document.querySelectorAll('#gvl .gvl-in').forEach(b=>b.querySelector('img')?.classList.add('is-on'));document.querySelectorAll('#gvl .gvl-cur,#gvl .gvl-in').forEach(c=>c.removeAttribute('style'));
  document.querySelectorAll('#gvl [data-c]').forEach(x=>{x.textContent=x.dataset.c;x.className='is-on';});document.querySelector('#gvl .gvl-caps button')?.classList.add('is-on');
  document.querySelectorAll('.gvt').forEach(e=>{e.closest('span')?.classList.remove('on','off');e.classList.remove('is-run');});return 1`; // is-run: 글자 효과가 기다리던 타이머가 멈추기 직전에 붙을 때가 있어서
const COLLECT=`document.getAnimations().forEach(a=>{try{a.pause();a.currentTime=0;}catch(e){}});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const out={},pathOf=e=>{const p=[];for(;e&&e.nodeType===1;e=e.parentElement){let s=e.tagName.toLowerCase();if(e.id){p.unshift(s+'#'+e.id);break;}const sib=e.parentElement?[...e.parentElement.children].filter(x=>x.tagName===e.tagName):[];if(sib.length>1)s+=':'+(sib.indexOf(e)+1);p.unshift(s);}return p.join('>');};
  const pick=cs=>{const o={};for(let i=0;i<cs.length;i++){const k=cs[i];o[k]=cs.getPropertyValue(k);}return o;};
  for(const e of document.querySelectorAll('body *')){if(!e.checkVisibility())continue;const r=e.getBoundingClientRect();
    const k=pathOf(e);const o={class:typeof e.className==='string'?e.className:'',rect:[r.left,r.top,r.width,r.height].map(v=>Math.round(v*2)/2).join(','),...pick(getComputedStyle(e))};
    for(const ps of ['::before','::after']){const c=getComputedStyle(e,ps);if(c.content&&c.content!=='none'&&c.content!=='normal'){const q=pick(c);for(const x in q)o[ps+x]=q[x];}}
    out[k]=o;}
  out[':root']={...pick(getComputedStyle(document.documentElement)),scroll:document.documentElement.scrollWidth+'x'+document.documentElement.scrollHeight};
  window.__css=out;const h={};for(const k in out){const t=JSON.stringify(out[k]);let x=0;for(let i=0;i<t.length;i++)x=(x*31+t.charCodeAt(i))|0;h[k]=x;}return h;`; // 지문만 보내고, 다른 요소만 자세히 가져와요

async function grab(s,base,name,size,theme){
  const sc=SCREENS[name];await send('Emulation.setDeviceMetricsOverride',{...SIZES[size],deviceScaleFactor:1},s);
  await send('Page.navigate',{url:base},s);await until(s,`document.readyState==='complete'&&typeof liveRestore==='function'&&typeof LOOK!=='undefined'&&LOOK`);
  await ev(s,`localStorage.setItem('cj_theme',JSON.stringify('${theme}'));sessionStorage.setItem('cj_church','css');return 1`);
  await send('Page.navigate',{url:base},s);await until(s,`document.readyState==='complete'&&typeof liveRestore==='function'&&typeof LOOK!=='undefined'&&LOOK`);await z(1200);
  await ev(s,`window.W=ms=>new Promise(r=>setTimeout(r,ms));document.documentElement.dataset.theme='${theme}';${sc.gate?'':`const g=$('gate'),h=()=>g.classList.remove('on');h();new MutationObserver(h).observe(g,{attributes:true,attributeFilter:['class']});`}${sc.gate?'':FILL}await W(600);${sc.go};return 1`);
  if(sc.wait)await until(s,sc.wait);await z(1500);
  await ev(s,`document.activeElement?.blur?.();$('toast')&&($('toast').style.visibility='hidden');scrollTo(0,0);return 1`);await ev(s,FREEZE);await z(900); // 맞춘 뒤 바뀌는 효과(0.4초)가 끝날 때까지
  const data=await ev(s,COLLECT),s0=s,png=(await send('Page.captureScreenshot',{format:'png'},s)).result.data;return{data,png,s:s0};}
const detail=(x,keys)=>ev(x.s,`const o={};for(const k of ${JSON.stringify(keys)})o[k]=window.__css[k];return o;`);

let diffs=0,checked=0;const report=[];
try{
  const sa=await attach(),sb=await attach();
  for(const name of Object.keys(SCREENS))for(const size of Object.keys(SIZES))for(const theme of THEMES){
    const id=`${name}-${size}-${theme==='light'?'밝게':'어둡게'}`;if(ONLY&&!id.includes(ONLY))continue;
    const[a,b]=await Promise.all([grab(sa,A.url,name,size,theme),grab(sb,B.url,name,size,theme)]);checked++;
    const lines=[],dk=[...new Set([...Object.keys(a.data),...Object.keys(b.data)])].filter(k=>a.data[k]!==b.data[k]),da=await detail(a,dk),db=await detail(b,dk);for(const k of dk){const x=da[k],y=db[k];
      if(!x||!y){lines.push(`  ${k}: ${x?'지금 파일에서 사라짐':'지금 파일에 새로 생김'}`);continue;}
      for(const p of new Set([...Object.keys(x),...Object.keys(y)]))if(x[p]!==y[p])lines.push(`  ${k} { ${p}: ${x[p]} → ${y[p]} }`);}
    if(lines.length){diffs++;fs.writeFileSync(path.join(SHOT,id+'-기준.png'),Buffer.from(a.png,'base64'));fs.writeFileSync(path.join(SHOT,id+'-지금.png'),Buffer.from(b.png,'base64'));
      console.log('다름',id,lines.length+'곳');lines.slice(0,40).forEach(l=>console.log(l));if(lines.length>40)console.log('  … 더 있음');report.push(id+'\n'+lines.join('\n'));}
    else console.log('같음',id,Object.keys(a.data).length+'개 요소');}
  if(report.length){fs.writeFileSync(path.join(SHOT,'다른곳.txt'),report.join('\n\n'));console.log('사진·목록:',SHOT);}
}catch(e){console.log('멈춤',e.message);process.exitCode=1;}
const own=errs.filter(e=>!/example\.invalid|Failed to fetch|NetworkError|supabase/i.test(e));if(own.length)console.log('코드 오류',[...new Set(own)].slice(0,5));
console.log(`${checked}개 화면 중 ${diffs}개 다름 (기준 ${REF})`);if(diffs)process.exitCode=1;
ch.kill();A.s.close();B.s.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});if(!diffs&&!process.env.SHOT)fs.rmSync(SHOT,{recursive:true,force:true});process.exit(process.exitCode||0);
