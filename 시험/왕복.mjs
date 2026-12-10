// 저장 → 다시 열기 왕복 시험: node 시험/왕복.mjs  (크롬만 있으면 돼요. 실제 서버에는 붙지 않아요)
// 예배 하나에 들어가는 모든 것(곡·본문·인용·순서 항목·이 슬라이드만·모양·곡 색·배경·양식)을 채워 저장하고, 다시 열어 그대로인지 봐요.
// 모양은 LOOK_DEF의 모든 칸을, 순서는 IKIND의 모든 종류를 코드에서 읽어 바꿔 넣어요 → 새 칸·새 종류가 생기면 저절로 검사돼요.
// 2026-12-01: '이 묶음만 색'(off)이 다시 열 때 빠져 오순절 예배가 안 열렸던 일을 다시 겪지 않으려고 만들었어요.
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=process.env.APP_ROOT||path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-roundtrip-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,['--headless=new','--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const t0=(await send('Target.getTargets')).result.targetInfos.find(t=>t.type==='page');
const S=(await send('Target.attachToTarget',{targetId:t0.targetId,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable'])await send(m,{},S);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true},S);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
let ok=0,bad=0;const is=(name,v,why)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);if(!v&&why)console.log('   ',why);};
try{
  await send('Page.navigate',{url:base},S);await z(2000);await ev(`sessionStorage.setItem('cj_church','rt-church')`);await send('Page.navigate',{url:base},S);await z(3500);
  await ev(`$('gate').classList.remove('on')`);
  // 1) 채우기
  const fill=await ev(`
    const set=(id,v)=>{const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));};
    set('outText','왕복 찬양 하나\\n첫째 줄 가사\\n둘째 줄 가사\\n\\n왕복 찬양 둘\\n셋째 줄 가사\\n넷째 줄 가사');
    set('wordText','요한복음 3:16\\n16 하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니');
    set('quoteText','시편 23:1\\n여호와는 나의 목자시니');
    wReset();await new Promise(r=>setTimeout(r,300)); // 사람은 말씀 편집 칸으로 넣어서 처음부터 그 칸 모양이에요 (열 때도 이 칸을 한 번 거쳐요)
    // 순서: 모든 종류
    const kinds=Object.keys(IKIND);for(const k of kinds){addInfo(k);Object.assign(INFO[INFO.length-1],{title:'제목 '+k+'\\n둘째 줄',body:'본문 '+k+'\\n둘째 줄',band:'BAND '+k,time:'시간',note:'메모',who:'맡은 이',sub:'부제',ref:'요 3:16'});}
    renderInfoAll?.();renderShots();await new Promise(r=>setTimeout(r,800));
    // 모양: LOOK_DEF의 모든 칸을 다르게
    const skip=[];for(const g in LOOK_DEF)for(const p in LOOK_DEF[g]){const v=LOOK_DEF[g][p];let w;
      if(typeof v==='number')w=v===0?1:Math.round(v*1.07*1000)/1000;else if(typeof v==='boolean')w=!v;else if(typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v))w=v.toLowerCase()==='#123456'?'#654321':'#123456';else{skip.push(g+'.'+p);continue;}
      LOOK[g][p]=w;}
    // 순서 종류별 칸·위치 옮김·숨김 (k_·ox_·oy_·hide_)
    Object.assign(LOOK.info,{k_ad_bSize:2.5,k_notice_color:'#abcdef',k_sermon_ox_q_ititle:3.5,k_cover_oy_q_ititle:-4.25,hide_stph:true,k_text_tag2r_c:'#004d65'});
    Object.assign(LOOK.song,{ox_q_footer:1.5,oy_q_footer:-1.62});SL.own=true;
    lookChanged(); // 사람이 모양을 바꾸면 바로 불려요 (말씀 줄을 새 글자 크기에 맞춰 다시 나눠요)
    // 곡 색 (색 이름 · 테마 밝기 칩)
    const gs=songGroups(),song=gs.find(g=>g.type==='song'),word=gs.find(g=>g.type==='word'),info=gs.find(g=>g.type==='info');
    songColors[song.items[0].songKey]='tn:lt';songColors['📖'+word.items[0].ref]='forest';
    // 배경: 사진·단색·교회 사진·묶음만 색(예전 사진 기억)·묶음만 색
    SBG={song:{b:'advent-5',d:30},word:{b:'m:1b2a4e-4b3f8f-2f6f9f',d:12,s:4},info:{b:'c:abc123',d:56},[bgKeyOf(song.items[0])]:{off:1,was:{b:'advent-5',d:20}},[bgKeyOf(word.items[0])]:{off:1},[bgKeyOf(info.items[0])]:{b:'k:#00b140',d:10}};
    // 이 슬라이드만: 숫자·글자·꾸민 글자 조각·넣은 글상자
    const ok1=song.items[0].ovKey,ok2=info.items[0].ovKey;
    SLIDE_OV[ok1]={size:3.3,align:'left',objs:JSON.stringify([{id:'o1',t:'text',x:10,y:20,s:1.2,text:'넣은 글',color:'#ffffff',font:'Noto Sans KR',weight:700},{id:'o2',t:'shape',kind:'round',x:5,y:5,w:30,h:10,fill:'#112233'}])};
    SLIDE_OV[ok2]={runs:JSON.stringify([{k:'ititle',t:'제목 '+info.items[0].item.k,n:0,s:{weight:700,color:'#ff0000'}}])};
    OV_AT[ok1]=['첫째 줄 가사',1];
    await new Promise(r=>setTimeout(r,2000)); // 말씀은 넣은 뒤 한 줄 글자 수에 맞춰 다시 나눠요 (앱이 원래 하는 정리) → 끝난 뒤 저장
    saveSession();
    return {kinds:kinds.length,skip,look:Object.values(LOOK_DEF).reduce((a,g)=>a+Object.keys(g).length,0)};`);
  console.log(`  순서 종류 ${fill.kinds}개 · 모양 칸 ${fill.look}개 (글꼴·선택지처럼 아무 값이나 못 넣는 ${fill.skip.length}칸은 그대로)`);
  // 2) 상태 찍기 → 다시 열기 → 비교
  // 꾸민 글상자·글자 조각(objs·runs)은 글자로 저장돼서, 읽어서 칸 순서를 맞춘 뒤 비교해요 (순서만 다른 건 같은 것)
  const SNAP=`JSON.stringify({LOOK,songColors,SBG,SLIDE_OV:(()=>{const so=v=>Array.isArray(v)?v.map(so):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,so(v[k])])):v;return Object.fromEntries(Object.entries(SLIDE_OV).map(([k,e])=>[k,Object.fromEntries(Object.entries(e).map(([p,x])=>[p,(p==='objs'||p==='runs')?so(JSON.parse(x)):x]))]));})(),INFO:INFO.map(o=>{const{...x}=o;return x;}),out:$('outText').value.trim(),word:$('wordText').value.trim(),quote:$('quoteText').value.trim(),SFMT})`;
  const diff=`(a,b)=>{const out=[];const walk=(x,y,p)=>{if(JSON.stringify(x)===JSON.stringify(y))return;if(x&&y&&typeof x==='object'&&typeof y==='object'&&!Array.isArray(x)){for(const k of new Set([...Object.keys(x),...Object.keys(y)]))walk(x[k],y[k],p+'.'+k);return;}out.push(p+': '+JSON.stringify(x)?.slice(0,80)+' → '+JSON.stringify(y)?.slice(0,80));};walk(JSON.parse(a),JSON.parse(b),'');return out;}`;
  const reopen=`const c=curS();const id='rt'+Math.random().toString(36).slice(2,7);SESS.unshift({...c,id,text:c.text});loadSession(id);await new Promise(r=>setTimeout(r,1200));`;
  if(process.env.WHO)await ev(`const ta=$('wordText'),d=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value');window.__who=[];Object.defineProperty(ta,'value',{get(){return d.get.call(this);},set(v){if(v!==d.get.call(this))__who.push(String(new Error().stack).split(String.fromCharCode(10)).slice(2,6).join(' < '));d.set.call(this,v);},configurable:true});`);
  const r1=await ev(`const a=${SNAP};${reopen}const b=${SNAP};return (${diff})(a,b);`);
  if(process.env.WHO)console.log(await ev(`return __who.join('\\n')`));
  is('저장했다 다시 열면 모두 그대로 (모양·곡 색·배경·이 슬라이드만·순서·글)',!r1.length,r1.slice(0,12).join('\n    '));
  const r2=await ev(`saveSession();const a=${SNAP};${reopen}const b=${SNAP};return (${diff})(a,b);`);
  is('한 번 더 저장하고 열어도 그대로 (여러 번 열고 닫아도 안 변함)',!r2.length,r2.slice(0,12).join('\n    '));
  is('배경: 묶음만 색(off)과 기억해 둔 사진(was)이 살아 있음',await ev(`return Object.values(SBG).filter(e=>e.off).length===2&&Object.values(SBG).some(e=>e.was&&e.was.b==='advent-5')`));
  is('다시 연 예배의 슬라이드가 모두 그려짐',await ev(`setPage('slides');await new Promise(r=>setTimeout(r,1200));const n=allShots().length;let bad=0;for(const g of songGroups())for(const sc of g.items){try{const c=document.createElement('canvas');c.width=192;c.height=108;drawScreen(c,sc,g.songIdx||0);}catch(e){bad++;}}return n>10&&bad===0`));
  // 예방 3: 한 장이 망가져도 예배는 열리고, 그 장만 표시 · 송출은 검은 화면 (2026-12-01)
  const one=await ev(`const g=songGroups().find(x=>x.type==='song'),bad=g.items[0],real=drawScreen0;window.drawScreen0=(cv,sc,...a)=>{if(sc===bad||sc.ovKey===bad.ovKey){const x=cv.getContext('2d');x.save();x.translate(cv.width/2,0);x.beginPath();x.rect(0,0,10,10);x.clip();throw new Error('시험용 고장');}return real(cv,sc,...a);}; // 옮김·자르기를 남긴 채 멈춰요
    const f0=drawFails;let thrown=false;try{renderShots();await new Promise(r=>setTimeout(r,800));}catch(e){thrown=true;}
    const c=document.createElement('canvas');c.width=192;c.height=108;drawFailAt=0;const lay=drawScreen(c,bad,0),p=c.getContext('2d').getImageData(96,20,1,1).data,toast1=$('toast').textContent;
    const okOther=(()=>{const c2=document.createElement('canvas');c2.width=192;c2.height=108;drawScreen(c2,g.items[1]||songGroups().find(x=>x.type==='word').items[0],0);return true;})();
    let live=null;try{const d=await liveBake();const s=d.slides.find(x=>x.id===g.items[0].type+(g.chunk??'')+':0');const b=await createImageBitmap(s.full),k=document.createElement('canvas');k.width=16;k.height=9;k.getContext('2d').drawImage(b,0,0,16,9);const q=k.getContext('2d').getImageData(8,4,1,1).data;
      const s2=d.slides[d.slides.indexOf(s)+1],b2=await createImageBitmap(s2.full),k2=document.createElement('canvas');k2.width=16;k2.height=9;k2.getContext('2d').drawImage(b2,0,0,16,9);const q2=k2.getContext('2d').getImageData(2,2,1,1).data;
      live={fails:d.fails,n:d.slides.length,black:q[0]<8&&q[1]<8&&q[2]<8,nextOk:q2[0]+q2[1]+q2[2]>30};}catch(e){live={err:e.message};}
    window.drawScreen0=real;return {thrown,failed:drawFails>f0,lay:Array.isArray(lay.texts)&&Array.isArray(lay.regions),red:p[0]>p[2],okOther,live,toast:toast1};`);
  is('한 장이 망가져도 미리보기 전체는 그려짐',!one.thrown&&one.failed&&one.okOther,JSON.stringify(one));
  is('망가진 장은 그 장만 표시 (어두운 빨강) · 알림',one.red&&one.lay&&/그리지 못한/.test(one.toast),JSON.stringify(one));
  is('송출 준비도 끝나고, 망가진 장은 검은 화면 · 몇 장인지 앎',one.live&&!one.live.err&&one.live.fails===1&&one.live.black,JSON.stringify(one.live));
  is('망가진 장 다음 장은 멀쩡히 그려짐 (옮김·자르기가 안 남음)',one.live&&one.live.nextOk,JSON.stringify(one.live));
  // 설교 본문 (12-10 호감 실제 예배): 말씀 탭에 본문 이름과 원문만 있고 아직 넣기 전 → 설교 제목의 '본문' 빈칸이면 그 이름이 들어가야 해요
  {const r=await ev(`const id='sr'+Date.now();SESS.unshift({id,name:'설교 본문 시험',created:Date.now(),updated:Date.now(),text:IMARK+JSON.stringify({id:'s1',k:'sermon',title:'성도 본연의 일',ref:'',who:'남기환 목사'}),results:[],verseIn:'7 우리 각 사람에게 그리스도의 선물의 분량대로 은혜를 주셨나니',bTitle:'에베소서 4장 7-13절',dirty:false});loadSession(id);await new Promise(r=>setTimeout(r,800));
      const a=sermonRef();$('wordText').value='요한복음 3장 16절\\n16 하나님이 세상을 이처럼 사랑하사';const b=sermonRef();return JSON.stringify({a,b})`);const o=JSON.parse(r);
   is('말씀 탭에 본문 이름만 있어도 설교 본문 빈칸에 들어감',o.a==='에베소서 4장 7-13절',r);
   is('말씀을 넣으면 넣은 말씀의 본문이 먼저',o.b==='요한복음 3장 16절',r);}
  const mine=errs.filter(e=>!/fetch|network|invalid|Failed/i.test(e));is('코드 오류 없음',!mine.length,mine.slice(0,3).join('\n    '));
}catch(e){bad++;console.log('멈춤',e.message);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
