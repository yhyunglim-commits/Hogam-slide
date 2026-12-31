// 외곽선·그림자 시험: node 시험/외곽선.mjs  (30초 안팎)
// 고른 글자에만 · 설교 제목/부제목/설교자 · 순서 이름/맡은 이가 따로 · 고치는 칸에도 보임 (2026-11-30 호감: 블록에 외곽선을 켜면 설교자 이름에 들어가던 것)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-direct-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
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
  await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));INFO=[{id:'s1',k:'sermon',title:'사도행전에서 가르침 받는\\n오순절 신앙',sub:'부제목',ref:'사도행전 1장 3-8절',who:'총회장 정동균 목사'},{id:'n1',k:'notice',body:'통성기도\\n다같이'}];infoSel=0;saveInfo();setPage('slides');await W(1200);
    window.ZI=k=>allShots().findIndex(s=>s.ik===k);
    window.ZT=k=>{const s=allShots()[ZI(k)],cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const lay=drawScreen(cv,s,0,{});const o={};for(const t of lay.texts)o[t.kind]={stroke:!!t.stroke,shadow:!!t.shadow,rl:(t.rl||[]).flat().map(r=>r[2])};return o;};
    // 크게 보기에서 항목을 골라 '모양' 탭의 스위치를 눌러요 (사람이 누르는 길 그대로)
    window.ZP=async(k,item,sw,run)=>{openSlide(ZI(k));await W(400);edSel(bigCv,[item]);lookRun=run?{k:item,ov:allShots()[ZI(k)].ovKey,t:run,n:0}:null;lookPickK=item;lookPane='shape';buildLookUI();await W(200);const i=document.getElementById(sw);if(!i)return 'no '+sw;i.checked=!i.checked;i.dispatchEvent(new Event('change'));await W(300);closeSlide();await W(200);return 1;};
    LOOK.info.k_sermon_strokeOn=false;LOOK.info.k_sermon_shadowOn=false;LOOK.info.k_notice_strokeOn=false;saveLook();return 1`);
  // 1) 설교 제목 외곽선을 켜도 설교자·부제목은 그대로
  {const p=await ev(`return await ZP('sermon','ititle','tpStOn')`);const r=await ev(`return ZT('sermon')`);
   is('설교 제목 외곽선 켜기 (도구 있음)',p===1);
   is('설교 제목에만 외곽선 · 설교자·부제목은 그대로',r.ititle.stroke&&!r.itime.stroke&&!r.isub.stroke);}
  // 2) 설교자에 따로 외곽선
  {await ev(`return await ZP('sermon','itime','tpStOn')`);const r=await ev(`return ZT('sermon')`);
   is('설교자 외곽선은 설교자에만 (제목은 켜 둔 그대로)',r.itime.stroke&&r.ititle.stroke&&!r.isub.stroke);}
  // 3) 블록 지정한 글자에만 외곽선·그림자
  {await ev(`LOOK.info.k_sermon_strokeOn=false;delete LOOK.info.k_sermon_tmStrokeOn;saveLook();return 1`);
   const p=await ev(`return await ZP('sermon','ititle','tpStOn','신앙')`);const p2=await ev(`return await ZP('sermon','ititle','tpShOn','신앙')`);const r=await ev(`return ZT('sermon')`);
   is('고른 글자 도구에 외곽선·그림자',p===1&&p2===1);
   is('고른 글자에만 외곽선·그림자 (제목 전체·설교자는 그대로)',!r.ititle.stroke&&!r.itime.stroke&&r.ititle.rl.some(s=>s.ol===true&&s.sh===true));
   // 그림이 실제로 바뀐 곳이 고른 글자 줄 안에만 있는지 (설교자 자리는 그대로)
   const d=await ev(`const s=allShots()[ZI('sermon')],g=()=>{const c=document.createElement('canvas');c.width=960;c.height=540;const lay=drawScreen(c,s,0,{});return[c.getContext('2d').getImageData(0,0,960,540).data,lay];};const[a,lay]=g();const ov=SLIDE_OV[s.ovKey],keep=ov.runs;delete ov.runs;const[b]=g();ov.runs=keep;
     let x0=1e9,y0=1e9,x1=-1,y1=-1;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>30){const p=i/4,x=p%960,y=(p/960)|0;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
     const who=lay.regions.find(r=>r.k==='itime');return{box:[x0,y0,x1,y1],who:[who.x,who.y,who.x+who.w,who.y+who.h]}`);
   const [x0,y0,x1,y1]=d.box,[wx0,wy0,wx1,wy1]=d.who,overlap=!(x1<wx0||x0>wx1||y1<wy0||y0>wy1);
   is(`바뀐 그림은 설교자 자리와 안 겹침 (바뀐 곳 ${d.box.map(Math.round)} · 설교자 ${d.who.map(Math.round)})`,x1>=0&&!overlap);}
  // 4) 안내: 순서 이름 외곽선이 맡은 이에 안 번짐
  {const p=await ev(`return await ZP('notice','ihead','tpStOn')`);const r=await ev(`return ZT('notice')`);
   is('순서 이름 외곽선 (도구 있음)',p===1);
   is('순서 이름에만 외곽선 · 맡은 이는 그대로',r.ihead.stroke&&!r.inotice.stroke);}
  // 5) 예전 설정(제목 키 하나로 켜 둔 것)은 모양 그대로
  is('예전에 켜 둔 외곽선은 그대로 보임 (따로 정한 적 없으면 제목 값)',await ev(`const L=LOOK.info,k=Object.keys(L).filter(x=>/^k_sermon_(su|tm)Stroke/.test(x));const keep=k.map(x=>[x,L[x]]);k.forEach(x=>delete L[x]);L.k_sermon_strokeOn=true;const r=ZT('sermon');keep.forEach(([x,v])=>L[x]=v);L.k_sermon_strokeOn=false;return r.itime.stroke&&r.isub.stroke`));
  // 6) 고치는 칸도 외곽선·그림자를 보여 줌
  is('고치는 칸 글자에 외곽선·그림자',await ev(`const R={t:{css:'"Noto Sans KR"',weight:700,size:40,color:'#000',sp:0,stroke:null,shadow:false},W:1920,z:1,lh:50};const a=richCss({ol:true,olc:'#ff0000',olw:4,sh:true},R),b=richCss({},R);return /text-stroke:3\\.2px #ff0000/.test(a)&&/text-shadow:0 /.test(a)&&/text-stroke:0/.test(b)&&/text-shadow:none/.test(b)`));
  // 7) 방송 자막도 꾸민 모양 그대로 칸 (2026-11-30 호감: 편집을 누르면 모양이 바뀌던 것)
  {const r=await ev(`{const e=$('outText');e.value='주 하나님 지으신 모든 세계\\n내 마음 속에 그리어 볼 때';e.dispatchEvent(new Event('input',{bubbles:true}));}INFO.push({id:'n2',k:'notice',body:'대표기도\\n김은혜 권사'});saveInfo();LOOK.info.style='cap';saveLook();await W(500);
     const ed=async(i,k)=>{openSlide(i);await W(400);startInline(k);await W(300);const rb=$('sbRich'),ta=$('sbInl'),o={rich:!rb.hidden,rt:rb.textContent,sz:[...rb.querySelectorAll('span')].map(s=>parseFloat(getComputedStyle(s).fontSize)),plain:ta.offsetParent!==null&&!ta.hidden,pt:ta.value};if(!rb.hidden)richEnd(false);else if(typeof endInline==='function')endInline(false);await W(200);closeSlide();await W(200);return o;};
     const out={};const i=allShots().findIndex(s=>s.iid==='n2');out.who=await ed(i,'inotice');out.head=await ed(i,'ihead');
     thApply('navy',{...TH_OPT0});await W(300);out.plate=await ed(allShots().findIndex(s=>s.iid==='n2'),'inotice');
     thApply('navy',{...TH_OPT0,song:'cap'});await W(300);out.song=await ed(allShots().findIndex(s=>s.type==='song'),'lyrics');thOff();LOOK.info.style='full';saveLook();return out`).catch(e=>({err:e.message}));
   if(r.err)console.log(r.err);
   is('순서 방송 자막: 맡은 이만 꾸민 모양 그대로 칸으로',r.who&&r.who.rich&&r.who.rt==='김은혜 권사');
   is('순서 방송 자막: 순서 이름만 따로 고치기',r.head&&r.head.rich&&r.head.rt==='대표기도');
   is('이름표(크기를 섞어 그림): 맡은 이 줄만, 직분은 작게 보이는 그대로',r.plate&&r.plate.rich&&r.plate.rt==='김은혜 권사'&&r.plate.sz.length===2&&Math.abs(r.plate.sz[1]/r.plate.sz[0]-.53)<.02);
   is('찬양 방송 자막: 꾸민 모양 그대로 칸',!!(r.song&&r.song.rich&&r.song.rt));}
  is('코드 오류 없음',!errs.filter(e=>!/fetch|network|invalid|Failed/i.test(e)).length);if(errs.length)console.log(errs.slice(0,3).map(e=>e.slice(0,300)));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
