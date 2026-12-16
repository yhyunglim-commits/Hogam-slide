// 범위 시험: node 시험/범위.mjs  (1~2분. 크롬만 있으면 돼요, 서버에는 안 붙어요)
// 12-16 호감: 찬양·설교 본문·참고 구절·순서광고 모두 '이 장만 · 이 묶음 전체 · 모든 장' · 모양 단추(전체 화면/방송 자막·본문 배치·구절 모양·광고 배치)도 범위대로
// 장을 나누는 기준이 바뀌는 모양(참고 구절 모양·순서광고 모양)은 '이 장만'이어도 그 묶음 전체에 (표시로 알려요)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-scope-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
try{
  await send('Page.navigate',{url:base},S);await z(2500);await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));
    for(const [id,v] of [['outText','첫 곡\\n하나 둘//\\n셋 넷//\\n\\n\\n둘째 곡\\n가나//\\n다라//'],['wordText','요한복음 3:16\\n1 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n2 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n3 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n4 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n5 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n6 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n7 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n8 하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n\\n17 하나님이 그 아들을 세상에 보내신 것은\\n\\n\\n로마서 8:28\\n28 우리가 알거니와\\n\\n29 하나님이 미리 아신 자들'],['quoteText','시편 23:1\\n1 여호와는 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n2 여호와는 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n3 여호와는 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n4 여호와는 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n5 여호와는 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n6 여호와는 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n7 여호와는 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n8 여호와는 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 저를 믿는 자마다\\n\\n2 그가 나를 푸른 풀밭에\\n\\n\\n시편 1:1\\n1 복 있는 사람은\\n\\n2 오직 여호와의 율법을']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
    INFO=[{id:'a1',k:'ad',title:'광고',body:'첫 문단 한 줄\\n둘째 줄\\n\\n둘째 문단\\n\\n셋째 문단'},{id:'a2',k:'notice',body:'기도\\n홍길동 장로'}];renderInfoList();setPage('slides');await W(800);
    window.J0=JSON.stringify(LOOK);window.Q0=$('quoteText').value;
    window.ALL=()=>songGroups().flatMap(g=>g.items.map(s=>({s,g})));
    window.H=()=>ALL().map(({s,g})=>{const c=document.createElement('canvas');c.width=384;c.height=216;drawScreen(c,s,g.songIdx||0);const d=c.getContext('2d').getImageData(0,0,384,216).data;let h=0;for(let i=0;i<d.length;i+=28)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h;});
    window.KEYS=()=>ALL().map(o=>o.s.ovKey);
    window.RS=async()=>{LOOK=mkLook(JSON.parse(J0));SLIDE_OV={};if($('quoteText').value!==Q0){$('quoteText').value=Q0;$('quoteText').dispatchEvent(new Event('input',{bubbles:true}));}lookChanged();renderShots();await W(120);};
    window.PICK=async(key,scope)=>{await RS();const s=ALL().find(o=>o.s.ovKey===key).s;lookTab=tabOf(s);lookSlideKey=key;lookScope=scope;buildLookUI();await W(30);return s;};
    return 1`);
  // 1. 범위 단추
  const lab=await ev(`const out=[];for(const k of ['s:첫 곡:1','w:요한복음 3:16:1','q:시편 23:1:1','i:a1:1']){await PICK(k,'slide');out.push([...document.querySelectorAll('#lookCtl .lkscope [data-sc]')].map(b=>b.textContent).join('/'));}return out.join(' | ')`);
  is(`네 종류 모두 범위 3단 (${lab})`,lab==='이 장만/이 곡 전체/모든 찬양 | 이 장만/이 본문 전체/모든 설교 본문 | 이 장만/이 구절 전체/모든 참고 구절 | 이 장만/이 항목 전체/모든 순서·광고');
  // 2. 단추를 하나씩: 바뀐 장이 범위 밖으로 안 나가요
  for(const [key,nm] of [['s:첫 곡:1','찬양'],['w:요한복음 3:16:1','설교 본문'],['q:시편 23:1:1','참고 구절'],['i:a1:1','순서·광고']])for(const scope of ['slide','song']){
    const r=await ev(`const key='${key}',scope='${scope}',grpOf=k=>k.slice(0,k.lastIndexOf(':')),SEL='#lookBox input[type=range], #lookBox select, #lookBox input[type=color], #lookBox input[type=checkbox], #lookBox [role=radio]:not(.lkscope *), #lookBox [role=switch]';
      await PICK(key,scope);const n=document.querySelectorAll(SEL).length;const bad=[];let seen=0,moved=0;
      for(let i=0;i<n;i++){await PICK(key,scope);const ks=KEYS(),h0=H(),el=[...document.querySelectorAll(SEL)][i];if(!el)continue;
        const wrap=el.closest('.lk,.lksw,.lkcol,.f,.rg');if(wrap&&[...wrap.querySelectorAll('.lkn')].some(e=>e.textContent==='모든 장'))continue; // 늘 모든 장이라고 적어 둔 것
        if(el.closest('.lkhead')&&el.type==='checkbox')continue;
        const forced=!!el.closest('[data-scopenote]');
        try{if(el.type==='range'){el.value=+el.value===+el.max?el.min:el.max;el.dispatchEvent(new Event('input',{bubbles:true}));}
        else if(el.type==='color'){el.value='#ff00aa';el.dispatchEvent(new Event('input',{bubbles:true}));}
        else if(el.type==='checkbox')el.click();
        else if(el.tagName==='SELECT'){if(el.options.length<2)continue;el.selectedIndex=(el.selectedIndex+1)%el.options.length;el.dispatchEvent(new Event('change',{bubbles:true}));}
        else{if(el.getAttribute('aria-checked')==='true')continue;el.click();}}catch(e){bad.push('오류 '+e.message);continue;}
        await W(40);seen++;const ks1=KEYS();if(ks1.join()!==ks.join())continue; // 장 수가 바뀌면(줄 나누기) 비교 안 해요
        const h1=H(),ch=h1.map((v,j)=>v!==h0[j]?ks[j]:null).filter(Boolean);if(ch.length)moved++;
        const ok=scope==='slide'&&!forced?ch.every(k=>k===key):ch.every(k=>grpOf(k)===grpOf(key));
        if(!ok)bad.push((el.closest('[role=radiogroup]')?.getAttribute('aria-label')||el.closest('.lk,.lksw,.lkcol,.rg')?.textContent||'').replace(/\\s+/g,' ').slice(0,30)+':'+(el.textContent||el.type)+' → '+ch.join(','));}
      return {n:seen,moved,bad:bad.slice(0,6)}`);
    is(`${nm} · ${scope==='slide'?'이 장만':'묶음 전체'}: 단추 ${r.n}개 중 바뀐 장이 범위 밖으로 나간 것 없음 (바뀐 단추 ${r.moved})`,!r.bad.length&&r.n>=5&&r.moved>3);if(r.bad.length)console.log('   ',r.bad.join(' | '));}
  // 3. 모양 단추
  const sg=await ev(`const st=()=>ALL().filter(o=>o.s.type==='song').map(o=>songCapSc(o.s)?1:0).join('');const out=[];
    for(const sc of ['slide','song','all']){await PICK('s:첫 곡:1',sc);document.querySelector('#lookCtl [data-wl=cap]').click();await W(60);out.push(st());}
    await PICK('s:첫 곡:1','song');document.querySelector('#lookCtl [data-wl=cap]').click();await W(60);lookScope='all';buildLookUI();await W(30);document.querySelector('#lookCtl [data-wl=full]').click();await W(60);out.push(st()+(Object.values(SLIDE_OV).some(o=>'style' in o)?'남음':''));return out.join(' ')`);
  is(`찬양 모양: 이 장만 0100 · 이 곡 1100 · 모든 1111 · 모든 찬양으로 되돌리면 곡 설정도 지움 (${sg})`,sg==='0100 1100 1111 0000');
  const wl=await ev(`await PICK('w:요한복음 3:16:1','song');const h0=H(),ks=KEYS();document.querySelector('#lookCtl [data-wl=band]').click();await W(80);const h1=H();return ks.filter((k,j)=>h0[j]!==h1[j]).map(k=>k.slice(2,k.lastIndexOf(':'))).filter((v,i,a)=>a.indexOf(v)===i).join(',')+'#'+(SLIDE_OV['w:요한복음 3:16:*']||{}).wLay`);
  is(`설교 본문 배치(세로 띠)를 이 본문 전체로: 그 본문만 바뀜 (${wl})`,wl==='요한복음 3:16#band');
  const qs=await ev(`await PICK('q:시편 23:1:1','slide');const note=[...document.querySelectorAll('#lookCtl .lkevery')].map(e=>e.textContent).join();document.querySelector('#lookCtl [data-q2=caption]').click();await W(300);
    const c=ALL().filter(o=>o.s.ed==='quote').map(o=>o.s.ovKey.split(':')[1]+(isCaption(o.s)?'=자막':'=본문'));return note+'#'+[...new Set(c)].join(',')+'#'+(maxFor('시편 23:1')!==maxFor('시편 1:1'))`);
  is(`참고 구절 모양: 이 장만이어도 '이 구절 전체' 표시 · 그 구절만 자막 박스 · 줄 나누기도 그 구절만 (${qs})`,qs==='이 구절 전체#시편 23=자막,시편 1=본문#true');
  const inf=await ev(`await PICK('i:a1:1','slide');document.querySelector('#lookCtl [data-is=cap]').click();await W(200);return ALL().filter(o=>o.s.type==='info').map(o=>o.s.ovKey+(infoCapSc(o.s)?'=자막':'=전체')).join(',')`);
  is(`순서·광고 모양: 이 장만이어도 그 항목 전체가 방송 자막 · 다른 항목은 그대로 (${inf})`,/^(i:a1:\d=자막,)+i:a2:0=전체$/.test(inf));
  // 4. 송출: 묶음 설정을 바꾸면 그 곡 그림을 다시 떠요 (전엔 그대로였어요)
  const lv=await ev(`await RS();const d0=await liveBake(null,()=>false,null);SLIDE_OV['s:첫 곡:*']={capSize:4,style:'cap'};const d1=await liveBake(null,()=>false,d0);return d0.slides.filter((s,i)=>s.h!==d1.slides[i].h).map(s=>s.id).join(',')`);
  is(`송출: '이 곡 전체'로 바꾸면 그 곡 장만 다시 그림 (${lv})`,lv.split(',').length===2&&lv.split(',').every(x=>x.startsWith('song')));
  // 5. 찬양·말씀·순서광고 탭(장을 안 고름): 그 탭에서 고른 곡·본문 기준 · 따로 정한 모양이 있으면 그 묶음부터 (12-16 호감)
  const pgv=await ev(`const rd=()=>{const sc=[...document.querySelectorAll('#lookCtl .lkscope [data-sc]')].map(b=>b.textContent+(b.getAttribute('aria-checked')==='true'?'*':'')).join('/');const on=[...document.querySelectorAll('#lookCtl [data-wl]')].filter(b=>b.getAttribute('aria-checked')==='true'||b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.wl).join(',');return sc+'#'+on;};
    const chunk=t=>songGroups().find(g=>g.type==='song'&&g.items[0].ovKey.startsWith('s:'+t+':')).chunk;const out=[];
    await RS();SLIDE_OV['s:둘째 곡:*']={style:'cap'};lookSlideKey=null;setPage('song');await W(300);
    songTab=chunk('둘째 곡');lookTab='song';buildLookUI();await W(50);out.push(rd());
    songTab=chunk('첫 곡');buildLookUI();await W(50);out.push(rd());
    document.querySelector('#lookCtl [data-sc=song]').click();await W(50);document.querySelector('#lookCtl [data-wl=cap]').click();await W(100);
    out.push(ALL().filter(o=>o.s.type==='song').map(o=>songCapSc(o.s)?1:0).join('')+(LOOK.song.style==='cap'?'모두':'곡만'));
    await RS();SLIDE_OV['w:로마서 8:28:*']={wLay:'band'};lookSlideKey=null;setPage('word');await W(300);
    wTab={k:'w',i:1};lookTab='word';buildLookUI();await W(50);out.push(rd());
    wTab={k:'w',i:0};buildLookUI();await W(50);out.push(rd());
    setPage('slides');await W(300);lookSlideKey=null;buildLookUI();await W(50);out.push(document.querySelectorAll('#lookCtl .lkscope').length);
    return out.join(' | ')`);
  is(`찬양·말씀 탭 모양 칸은 고른 곡·본문 기준 (${pgv})`,pgv==='이 곡 전체*/모든 찬양#cap | 이 곡 전체/모든 찬양*#full | 1111곡만 | 이 본문 전체*/모든 설교 본문#band | 이 본문 전체/모든 설교 본문*#box | 0');
  if(SHOT){await ev(`await RS();SLIDE_OV['s:둘째 곡:*']={style:'cap'};lookSlideKey=null;setPage('song');await W(300);songTab=songGroups().find(g=>g.type==='song'&&g.items[0].ovKey.startsWith('s:둘째 곡:')).chunk;refreshOutMeta();lookTab='song';buildLookUI();renderPv();await W(400);return 1`);const r0=await send('Page.captureScreenshot',{format:'png'},S);fs.writeFileSync(path.join(SHOT,'0-찬양탭.png'),Buffer.from(r0.result.data,'base64'));
    const snap=async nm=>{const r=await send('Page.captureScreenshot',{format:'png'},S);fs.writeFileSync(path.join(SHOT,nm+'.png'),Buffer.from(r.result.data,'base64'));};
    await ev(`await PICK('q:시편 23:1:1','slide');document.querySelector('#lookCtl [data-q2]')?.scrollIntoView({block:'center'});await W(300);return 1`);await snap('1-참고구절-이장만');
    await ev(`await PICK('s:첫 곡:1','song');$('lookCtl').scrollTop=0;await W(300);return 1`);await snap('2-찬양-이곡전체');
    await ev(`await RS();INFO.push({id:'p1',k:'point',time:'POINT 1',title:'미가의 집에서는 미가가 왕이었습니다',note:'자기 소견에 옳은 대로 행하던 시절, 하나님의 자리를 내가 차지하고 있지는 않은지 돌아봅니다',band:'사사기 17:4-6'});renderInfoList();renderShots();await W(300);await PICK('i:p1:0','song');LOOK.info.style='cap';lookChanged();renderShots();buildLookUI();await W(500);document.querySelector('.shot')&&[...document.querySelectorAll('.shot')].pop().scrollIntoView({block:'center'});await W(300);return 1`);await snap('3-요점-자막');
    const big=await ev(`const sc=ALL().find(o=>o.s.ovKey==='i:p1:0').s;const c=document.createElement('canvas');c.width=1920;c.height=1080;drawScreen(c,sc,0);return c.toDataURL('image/png')`);fs.writeFileSync(path.join(SHOT,'4-요점-크게.png'),Buffer.from(big.split(',')[1],'base64'));}
  is('콘솔 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3).join(' | '));
}catch(e){bad++;console.log('실패 (멈춤)',e.message);}
finally{console.log(`\n통과 ${ok} · 실패 ${bad}`);ws.close();ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);}
