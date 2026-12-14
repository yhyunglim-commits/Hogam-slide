// 떠 있는 칸 가림 시험: node 시험/가림.mjs  (1분 안팎. 크롬만 있으면 돼요, 서버에는 안 붙어요)
// 슬라이드 글자를 바로 고치는 칸·고른 항목 틀은 화면에 떠서 슬라이드를 따라가요. 스크롤해서 슬라이드가 머리줄·목록 밖으로 들어가면
// 칸·틀도 그만큼 가려져야 해요 (12-14 호감: 고치는 칸이 '미리보기' 머리줄 위로 올라옴)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-score-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')errs.push(d.params.args.map(a=>a.value??a.description).join(' '));
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
const S=(await send('Target.attachToTarget',{targetId:(await pages())[0].targetId,flatten:true})).result.sessionId;
for(const m of ['Runtime.enable','Page.enable'])await send(m,{},S);await send('Emulation.setFocusEmulationEnabled',{enabled:true},S);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},S);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=40000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`).catch(()=>0))return true;await z(150);}return false;};
const mouse=(type,x,y,c=1)=>send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:c},S);
const drag=async(x,y,dx,dy)=>{await mouse('mousePressed',x,y);for(let i=1;i<=8;i++){await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+dx*i/8,y:y+dy*i/8,button:'left',buttons:1},S);await z(25);}await mouse('mouseReleased',x+dx,y+dy);await z(200);};
const click=async(x,y)=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);await z(150);};
const shot=async f=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},S)).result.data,'base64'));};
let ok=0,bad=0;const is=(name,v,why='')=>{v?ok++:bad++;console.log(v?'통과':'실패',name,!v&&why?'— '+why:'');};
// 떠 있는 것 위 점들 중, 바로 밑이 있으면 안 되는 곳인 점 수 (0이어야 해요)
// 고치는 칸(own): 밑은 자기 슬라이드여야 · 고른 틀(list): 밑은 그 목록 안이어야 (머리줄·탭 띠·아래 막대 위로 나오면 안 돼요)
const over=(sel,mode,rootSel)=>ev(`const out=[],own=CV.closest('.shotw'),root=document.querySelector(${JSON.stringify(rootSel)});for(const el of document.querySelectorAll(${JSON.stringify(sel)})){if(el.hidden)continue;const r=el.getBoundingClientRect();
  for(let i=1;i<20;i++)for(let j=1;j<10;j++){const x=r.left+r.width*i/20,y=r.top+r.height*j/10;if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;const es=document.elementsFromPoint(x,y);if(!es.length||!es[0].closest(${JSON.stringify(sel)}))continue;
    const u=es.find(e=>!e.closest(${JSON.stringify(sel)}));if(!u)continue;if(${mode==='own'?'!own.contains(u)':'!root.contains(u)'})out.push(Math.round(y));}}return out.length`);
try{
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);
  await send('Page.navigate',{url:base},S);await z(2500);await ev(`sessionStorage.setItem('cj_church','test-church')`);
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof convertOne==='function'&&LOOK`);await z(1500);
  await ev(`hideGate();window.W=ms=>new Promise(r=>setTimeout(r,ms));const L=['지치고 곤하여 넘어질 때면','다가와 손 내미시네','일어나 걸어라 내가 새 힘을 주리니','일어나 너 걸어라 내 너를 도우리'];
    $('outText').value=songText({title:'나의 등 뒤에서',sections:[{label:'1절',slides:Array.from({length:10},(_,i)=>[L[i%4],L[(i+1)%4]])}]},FMT,0);$('outText').dispatchEvent(new Event('input',{bubbles:true}));await W(600);renderShots();await W(400);
    window.cvs=root=>[...root.querySelectorAll('.shotw canvas')].filter(c=>c.offsetParent);return 1`);
  for(const [page,rootSel,name] of [['song','#pvSong .pvbody','찬양 미리보기'],['slides','#shots','슬라이드 페이지']]){
    await ev(`endInline(false);ED=null;edPlace();setPage('${page}');scrollTo(0,0);await W(600);return 1`);
    const n=await ev(`return cvs(document.querySelector('${rootSel}')).length`);
    if(!n){is(`${name}: 슬라이드가 보임`,false);continue;}
    // 셋째 장을 목록 위쪽에 보이게 하고 가사를 고름
    await ev(`const root=document.querySelector('${rootSel}'),cv=cvs(root)[2];window.CV=cv;cv.scrollIntoView({block:'center'});await W(300);ED={big:false,k:shotKey(cv._sc),keys:['lyrics']};edPlace();await W(100);return 1`);
    is(`${name}: 고른 틀이 보임`,await ev(`return document.querySelectorAll('.edfr').length>0`));
    // 스크롤: 그 장이 머리줄 밑으로 반쯤 들어가게
    const scroll=`const root=document.querySelector('${rootSel}'),sc=root.closest('.pvbody')||null,r=CV.getBoundingClientRect(),hb=sc?sc.getBoundingClientRect().top:Math.max(...[...document.querySelectorAll('.doc,.pbar,.gtbar.strip,.shots-top')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).filter(q=>q.top<200).map(q=>q.bottom),0),lr=(CV._lay.regions||[]).find(q=>q.k==='lyrics'),d=r.top+(lr?(lr.y+lr.h*.5)*r.height/CV.height:r.height*.5)-hb;
      if(sc)sc.scrollTop+=d;else scrollBy(0,d);await W(250);return Math.round(CV.getBoundingClientRect().top-hb)`;
    const d1=await ev(scroll);
    const f1=await over('.edfr','list',rootSel);is(`${name}: 고른 틀이 머리줄 위로 안 올라옴 (장 윗변이 머리줄보다 ${-d1}px 위 · 겹친 점 ${f1})`,d1<0&&f1===0);
    await shot(`gr-${page}-frame.png`);
    // 다시 보이게 하고 바로 고치기 → 스크롤
    await ev(`CV.scrollIntoView({block:'center'});await W(300);ED={big:false,k:shotKey(CV._sc),keys:['lyrics']};edPlace();startInline('lyrics');await W(200);return 1`);
    is(`${name}: 고치는 칸이 열림`,await ev(`return !$('sbInl').hidden||!!RICH`));
    const d2=await ev(scroll);
    const t1=await over('#sbInl,#sbRich','own',rootSel);is(`${name}: 고치는 칸이 머리줄 위로 안 올라옴 (겹친 점 ${t1})`,d2<0&&t1===0);
    await shot(`gr-${page}-edit.png`);
    is(`${name}: 가려진 동안에도 계속 쓸 수 있음`,await ev(`return document.activeElement===$('sbInl')||document.activeElement===$('sbRich')`));
    // 다시 내려오면 칸이 다 보임
    await ev(`CV.scrollIntoView({block:'center'});await W(300);return 1`);
    is(`${name}: 다시 보이면 칸도 다 보임`,await ev(`const t=RICH?$('sbRich'):$('sbInl'),r=t.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e===t||t.contains(e)`));
    await ev(`endInline(false);ED=null;edPlace();return 1`);
  }
  // 화면에 고정돼 뜨는 작은 창(역할 메뉴 · 도형 고르기): 스크롤하면 닫혀요 (단추가 사라져도 창만 남아 머리줄 위에 뜨던 것)
  await ev(`setPage('song');scrollTo(0,0);await W(500);return 1`);
  const rm=await ev(`const b=document.querySelector('[data-r]');if(!b)return 'no';b.click();await W(100);const on=!!document.querySelector('.rolemenu');document.querySelector('#pvSong .pvbody').scrollTop+=200;await W(150);const still=!!document.querySelector('.rolemenu');b.style.marginTop='40px';window.dispatchEvent(new Event('scroll'));await W(150);b.style.marginTop='';return on+':'+still+':'+!!document.querySelector('.rolemenu')`);
  is(`찬양 자막 역할 메뉴: 다른 곳 스크롤엔 남고, 단추가 움직이면 닫힘 (${rm})`,rm==='true:true:false');
  const sp=await ev(`const b=document.createElement('button');b.textContent='도형';document.querySelector('#pvSong .pvbody').prepend(b);shapePop(b,()=>{});await W(100);const on=!!document.querySelector('.tp-pop');window.dispatchEvent(new Event('scroll'));await W(100);const still=!!document.querySelector('.tp-pop');document.querySelector('#pvSong .pvbody').scrollTop+=200;await W(150);const r=on+':'+still+':'+!!document.querySelector('.tp-pop');b.remove();return r`);
  is(`도형 고르기 창: 단추가 그대로면 남고, 스크롤로 단추가 움직이면 닫힘 (${sp})`,sp==='true:true:false');
  // 크게 보기(떠 있는 층)에서 고치는 칸: 뒤에 깔린 앱 머리줄 때문에 다 잘려 안 보이던 것 (12-15 화면편집 시험이 잡음)
  {const r=await ev(`setPage('slides');scrollTo(0,300);await W(300);const a=allShots();const i=a.findIndex(s=>s.k==='song'||/song/.test(shotKey(s)));openSlide(i<0?0:i);await W(500);
     const o=edOf(bigCv),k=(o.lay.regions||[]).find(q=>edEditable(bigCv,q.k));if(!k)return 'no-region';startInline(k.k);await W(300);
     const t=RICH?$('sbRich'):$('sbInl'),cp=t.style.clipPath,r=t.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2),ok=!t.hidden&&!cp&&(e===t||t.contains(e));
     endInline(false);closeSlide();await W(200);return ok?'ok':'cp='+cp`);
   is(`크게 보기에서 고치는 칸이 다 보임 (${r})`,r==='ok');}
  is('콘솔 오류 없음',!errs.length,errs.join(' | '));
}catch(e){bad++;console.log('실패 (멈춤)',e.message);}
finally{console.log(`\n통과 ${ok} · 실패 ${bad}`);ws.close();ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);}
