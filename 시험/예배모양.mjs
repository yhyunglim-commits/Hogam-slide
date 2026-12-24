// 예배마다 모양 시험: node 시험/예배모양.mjs  (30초 안팎)
// 새 예배 = 처음 기본 모양 · 곡 색 순서대로 · 교회 기본 배경 사진 없이 / 예전 예배 = 교회 모양 그대로 / 모양은 그 예배에만 / 복사하면 모양도 (2026-11-30)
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
const open=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`);await z(1500);await ev(`$('gate').classList.remove('on');if(document.body.classList.contains('lkhide'))$('lkTog').click()`);};  // 꾸미기 칸은 처음엔 접혀 있어요(12-05) → 펴고 시험
// 송출 창 그림의 지문 (실제로 보이는 픽셀)
const pix=s=>ev(`const c=document.getElementById('c'),d=c.getContext('2d').getImageData(0,0,1920,1080).data;let h=0;for(let i=0;i<d.length;i+=404)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h+':'+[...d.slice(0,3)]`,s);
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
try{
  await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:860,deviceScaleFactor:1,mobile:false},S);
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));closeConti&&closeConti();
    const cv=document.createElement('canvas');cv.width=cv.height=8;const x=cv.getContext('2d');x.fillStyle='#c33';x.fillRect(0,0,8,8);window.PH=cv.toDataURL('image/png');x.fillStyle='#33c';x.fillRect(0,0,8,8);window.LG=cv.toDataURL('image/png');
    // 교회 모양: 숫자 설정 하나를 바꾸고 · 아래 문구 · 곡 색 · 기본 배경 사진 · 로고
    window.NK=Object.keys(LOOK_DEF.song).find(k=>typeof LOOK_DEF.song[k]==='number'&&k!=='dz2');
    window.CHL={song:{[NK]:LOOK_DEF.song[NK]+7,footer:'호감교회'},info:{weight:500,dz2:1}};
    teamApply('look',CHL);teamApply('songColors',{'주 하나님 지으신 모든 세계':'sunset'});teamApply('media.song',PH);teamApply('media.logo',LG);
    const now=Date.now(),info=(id,k,body)=>IMARK+JSON.stringify({id,k,body});
    window.SONG='주 하나님 지으신 모든 세계\\n내 마음 속에 그리어 볼 때';
    const mk=(id,name)=>({id,name,text:[info('n'+id,'notice','대표기도\\n김은혜 권사'),SONG].join(gapStr()),results:[{title:'주 하나님 지으신 모든 세계',sections:[]}],verseIn:'',bTitle:'',created:now-864e5,updated:now-864e5});
    SESS=[mk('old1','11월 29일 주일예배'),mk('old2','11월 22일 주일예배')];curSess='old1';loadSession('old1');await W(500);
    window.same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);window.LINE=()=>textLook(curS().text);
    window.col=()=>{const g=songGroups().find(x=>x.type==='song');return songColors[g.title]||AUTO_SONG[g.songIdx%AUTO_SONG.length];};return 1`);
  is('예전 예배: 교회 모양 그대로',await ev(`return same(LOOK,mkLook(CHL))&&LOOK.song[NK]===LOOK_DEF.song[NK]+7`));
  is('예전 예배: 교회 곡 색 · 기본 배경 사진 그대로',await ev(`return col()==='sunset'&&MEDIA.song===PH&&!SL.own`));
  is('예전 예배는 열기만 해서는 모양 줄을 안 씀',await ev(`saveSession();return !LINE()`));
  // 새 예배
  await ev(`newSessClick();await W(500);return 1`);
  is('새 예배: 처음 기본 모양 (아래 문구 글만 가져옴)',await ev(`return same(LOOK,mkLook({song:{footer:'호감교회'}}))&&LOOK.song[NK]===LOOK_DEF.song[NK]&&LOOK.info.weight===LOOK_DEF.info.weight&&LOOK.song.footer==='호감교회'`));
  is('새 예배: 교회 기본 배경 사진 없음 · 로고는 그대로',await ev(`return MEDIA.song===null&&MEDIA.word===null&&MEDIA.logo===LG&&CH_MEDIA.song===PH`));
  await ev(`$('outText').value=SONG+gapStr()+'만복의 근원 하나님\\n온 백성 찬송 드리고';$('outText').dispatchEvent(new Event('input'));await W(800);return 1`);
  is('새 예배: 곡 색은 처음 순서대로',await ev(`const gs=songGroups().filter(x=>x.type==='song');return gs.length===2&&gs.every(g=>!songColors[g.title])&&col()===AUTO_SONG[0]`));
  is('새 예배: 글이 생기면 모양을 예배에 저장',await ev(`saveSession();const l=LINE();return !!l&&same(mkLook(l.v),LOOK)&&!l.m`));
  is('새 예배: 배경 단추는 배경 보관함 · 교회 기본 사진 표시 없음',await ev(`setPage('song');lookTab='song';buildLookUI();await W(200);const b=$('lookCtl').querySelector('[data-ins=bg]');return !!b&&!b.querySelector('.tp-th')&&![...$('lookCtl').querySelectorAll('input[type=file]')].some(i=>/배경 사진/.test(i.getAttribute('aria-label')||''))`));
  // 새 예배에서 모양·곡 색 바꾸기
  await ev(`LOOK.song[NK]=LOOK_DEF.song[NK]+3;saveLook();const g=songGroups().find(x=>x.type==='song');songColors[g.title]='dawn';saveColors();await W(700);saveSession();window.NEWID=curSess;return 1`);
  is('새 예배에서 바꾼 모양·곡 색은 그 예배에 저장',await ev(`const l=LINE();return l.v.song[NK]===LOOK_DEF.song[NK]+3&&l.c['주 하나님 지으신 모든 세계']==='dawn'`));
  is('교회 모양·곡 색은 안 바뀜',await ev(`return same(CH_LOOK,CHL)&&CH_COLORS['주 하나님 지으신 모든 세계']==='sunset'&&store.get('look',{}).song[NK]===LOOK_DEF.song[NK]+7`));
  await ev(`loadSession('old2');await W(400);return 1`);
  is('다른 예전 예배는 교회 모양·색 그대로',await ev(`return same(LOOK,mkLook(CHL))&&col()==='sunset'&&MEDIA.song===PH`));
  await ev(`loadSession(NEWID);await W(400);return 1`);
  is('새 예배를 다시 열면 바꾼 모양·색 그대로',await ev(`return LOOK.song[NK]===LOOK_DEF.song[NK]+3&&col()==='dawn'&&MEDIA.song===null`));
  // 예전 예배에서 모양 바꾸기 → 그 예배에만
  await ev(`loadSession('old1');await W(300);LOOK.song[NK]=LOOK_DEF.song[NK]+11;saveLook();await W(700);saveSession();return 1`);
  is('예전 예배에서 바꾸면 그 예배에만 저장 (교회 배경 사진은 계속 씀)',await ev(`const l=LINE();return !!l&&l.m&&l.v.song[NK]===LOOK_DEF.song[NK]+11&&l.c['주 하나님 지으신 모든 세계']==='sunset'&&same(CH_LOOK,CHL)`));
  await ev(`loadSession('old2');await W(300);return 1`);
  is('다른 예전 예배는 그대로',await ev(`return LOOK.song[NK]===LOOK_DEF.song[NK]+7`));
  await ev(`loadSession('old1');await W(300);return 1`);
  is('바꾼 예전 예배를 다시 열면 바꾼 모양 · 교회 배경 사진',await ev(`return LOOK.song[NK]===LOOK_DEF.song[NK]+11&&MEDIA.song===PH&&SL.own`));
  // 팀원이 교회 모양을 바꿔도(옛 화면) 모양이 저장된 예배는 그대로
  await ev(`teamApply('look',{...CHL,song:{...CHL.song,[NK]:LOOK_DEF.song[NK]+2}});await W(200);return 1`);
  is('모양이 저장된 예배는 교회 모양이 바뀌어도 그대로',await ev(`return LOOK.song[NK]===LOOK_DEF.song[NK]+11&&CH_LOOK.song[NK]===LOOK_DEF.song[NK]+2`));
  await ev(`loadSession('old2');await W(300);teamApply('look',CHL);await W(200);return 1`);
  is('모양이 없는 예전 예배는 교회 모양을 따라감',await ev(`return LOOK.song[NK]===LOOK_DEF.song[NK]+7`));
  // 복사해서 새 예배로
  await ev(`svCopyAll=false;svCopy(SESS.find(x=>x.id==='old2'));await W(500);return 1`);
  // 12-03 결정: 복사로 만든 새 예배는 안내 쌓기·설교 제목 새 배치로 (그 두 칸만 다름)
  is('예전 예배를 복사하면 교회 모양·색·배경 사진도 같이 (안내 쌓기·설교 새 배치만 새 예배 기준)',await ev(`const l=LINE();const w=mkLook(CHL);w.info.k_notice_nStack=true;w.info.k_sermon_sLay='b';return curSess!=='old2'&&!!l&&l.m&&same(LOOK,w)&&MEDIA.song===PH&&l.c['주 하나님 지으신 모든 세계']==='sunset'`));
  await ev(`svCopyAll=true;svCopy(SESS.find(x=>x.id===NEWID));await W(500);return 1`);
  is('모양을 바꾼 새 예배를 복사하면 그 모양 그대로',await ev(`return curSess!==NEWID&&LOOK.song[NK]===LOOK_DEF.song[NK]+3&&col()==='dawn'&&MEDIA.song===null`));
  // 되돌리기는 그 예배 안에서
  await ev(`const v0=LOOK.song[NK];LOOK.song[NK]=v0+1;saveLook();await W(700);undoLook();await W(300);window.V0=v0;return 1`);
  is('되돌리기도 그 예배 모양으로',await ev(`saveSession();return LOOK.song[NK]===V0&&LINE().v.song[NK]===V0&&same(CH_LOOK,CHL)`));
  // 예배 글에는 기본값과 다른 것만 · 테마를 입혀도 똑같이 되살아남
  await ev(`newSessClick();await W(300);$('outText').value=SONG;$('outText').dispatchEvent(new Event('input'));await W(600);saveSession();return 1`);
  is('새 예배의 모양 줄은 짧음 (1000자 안)',await ev(`const l=curS().text.split('\\n').find(x=>x.startsWith(IMARK+'{"k":"look"'));return !!l&&l.length<1000`));
  await ev(`thApply('dark',{});await W(600);saveSession();return 1`);
  is('테마를 입힌 모양도 예배 글에서 똑같이 되살아남',await ev(`const l=LINE();return same(mkLook(l.v),LOOK)&&!same(LOOK,mkLook(lookFoot()))`));
  is('테마를 입혀도 교회 모양은 그대로',await ev(`return same(CH_LOOK,CHL)`));
  await ev(`const id=curSess;loadSession('old2');await W(200);loadSession(id);await W(300);return 1`);
  is('다시 열어도 테마 모양 그대로',await ev(`return same(mkLook(LINE().v),LOOK)&&LOOK.info.thMap!==undefined`));
  // 2026-12-01: 새 예배의 아래 문구 = 가장 최근 예배 것 그대로 (글·글꼴·크기·색·자리·켜고 끔)
  {const r=await ev(`const now=Date.now();const FL={footer:'우리교회 · OUR CHURCH',fSize:3.1,fColor:'#ffcc00',fFont:'Noto Serif KR',oy_footer:-0.04,ox_footer:0.02,footerOn:true};
     const lk=IMARK+JSON.stringify({k:'look',v:{song:{...FL},word:{...FL},quote:{...FL},info:{footer:FL.footer}},c:{}});
     const old={id:'recent1',name:'11월 30일 주일예배',text:[SONG,lk].join('\\n'),results:[{title:'주 하나님 지으신 모든 세계',sections:[]}],verseIn:'',bTitle:'',created:now-36e5,updated:now+5000};
     const older={id:'older1',name:'11월 1일 주일예배',text:[SONG,IMARK+JSON.stringify({k:'look',v:{song:{footer:'옛 문구',fColor:'#00ff00'},word:{},quote:{},info:{footer:'옛 문구'}},c:{}})].join('\\n'),results:[],verseIn:'',bTitle:'',created:now-30*864e5,updated:now-30*864e5};
     SESS.push(older,old);newSessClick();await W(600);
     const o={};for(const g of FG)o[g]=FK.every(k=>k==='footerOn'||JSON.stringify(LOOK[g][k])===JSON.stringify(mkLook({song:FL,word:FL,quote:FL}).song[k]));
     o.txt=LOOK.song.footer===FL.footer&&LOOK.info.footer===FL.footer&&LOOK.song.fColor==='#ffcc00'&&LOOK.song.fFont==='Noto Serif KR';
     o.rest=LOOK.song[NK]===LOOK_DEF.song[NK]||FK.includes(NK);
     LOOK.song.footerOn=false;saveLook();saveSession();window.OFFID=curSess;
     $('outText').value=SONG;$('outText').dispatchEvent(new Event('input'));await W(500);saveSession();SESS.find(q=>q.id==='recent1').updated=now-36e5;
     newSessClick();await W(600);o.off=LOOK.song.footerOn===false&&LOOK.word.footerOn===false;return o`);
   is('새 예배: 가장 최근 예배의 아래 문구 글·글꼴·색 그대로 '+JSON.stringify(r),r.txt);
   is('새 예배: 아래 문구 모양·자리가 모든 묶음에 같게',r.song&&r.word&&r.quote&&r.info);
   is('새 예배: 아래 문구 말고 다른 모양은 처음 기본',r.rest);
   is('지난 예배에서 아래 문구를 꺼 두면 새 예배도 꺼짐',r.off);}
  // 12-24: 고른 표지 나눔명조·광고 1.9를 되돌리기·테마 빼기가 '예전 모양'으로 잘못 보고 바꾸지 않기
  await ev(`newSessClick();await W(300);LOOK.info.k_cover_font='Nanum Myeongjo';LOOK.info.k_ad_bSize=1.9;saveLookStep();await W(700);LOOK.song[NK]+=1;saveLookStep();await W(700);undoLook();await W(300);return 1`);
  is('되돌리기해도 고른 표지 글꼴·광고 글자 크기 그대로',await ev(`return LOOK.info.k_cover_font==='Nanum Myeongjo'&&LOOK.info.k_ad_bSize===1.9`));
  await ev(`thApply('dark',{});await W(600);thOff();await W(600);return 1`);
  is('테마를 뺐을 때도 고른 표지 글꼴·광고 글자 크기 그대로',await ev(`return LOOK.info.k_cover_font==='Nanum Myeongjo'&&LOOK.info.k_ad_bSize===1.9`));
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
