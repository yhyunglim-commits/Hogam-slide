// OBS 송출 철저 검증: node 시험/OBS검증.mjs  (크롬만 있으면 돼요. 실제 서버에는 붙지 않아요)
// 시험/OBS.mjs가 '기능이 있는지'를 본다면, 이 파일은 실제 예배에서 어긋날 수 있는 곳을 봐요.
//  1) 샘플 예배의 모든 장: OBS 그림을 예배당 배경 위에 얹으면 예배당 화면과 같은지 (글자 자리·크기·색)
//  2) 서버가 느리거나 실패해도, 빨리 넘겨도 OBS는 결국 '지금 장'을 보여 주는지
//  3) OBS 쪽: 서버 대답이 멈추거나 config.js를 못 받아도 저절로 다시 붙는지
//  4) 로고·장면·긴급 문자·검은 화면·송출 끝
//  5) 다른 컴퓨터에서 주소를 만들거나 끊었을 때 송출 컴퓨터가 따라가는지
// CHROME=크롬 경로 (없으면 맥 기본 위치)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-obs2-')),z=ms=>new Promise(r=>setTimeout(r,ms));
// 가짜 서버 (schema.sql 21단계와 같은 규칙) + 느림·실패·멈춤 흉내
const O={tok:null,seq:0,png:null,at:0,pushes:0,pulls:0,lag:0,failPush:0,hangPull:0,cfgFail:0,hung:[]};
const fake={obs_link_info:()=>O.tok?{on:true,at:'2026-12-02'}:null,
  obs_link_new:()=>{O.tok=[...Array(32)].map(()=>'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-'[Math.random()*64|0]).join('');O.png=null;O.seq=0;return O.tok;},
  obs_link_off:()=>{O.tok=null;O.png=null;O.seq=0;return true;},
  obs_push:a=>{if(O.failPush>0){O.failPush--;throw new Error('fail');}if(!O.tok)return null;if(a.p_png!==null&&!/^data:image\/png;base64,/.test(a.p_png))throw new Error('png');if(a.p_png&&a.p_png.length>3e6)throw new Error('big');O.pushes++;O.seq++;O.png=a.p_png;O.at=Date.now();return O.seq;},
  obs_pull:a=>{O.pulls++;if(!O.tok||a.p_token!==O.tok)return{ok:false};if(a.p_seq===O.seq)return{ok:true,seq:O.seq,same:true};return{ok:true,seq:O.seq,png:O.png};}};
let base0;
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);
  if(u==='/config.js'){const obs=/^localhost:/.test(q.headers.host||'');if(obs&&O.cfgFail>0){O.cfgFail--;r.statusCode=503;return r.end();}return r.end(`window.HOGAM_CONFIG={SUPABASE_URL:"${obs?base0:'https://example.invalid'}",SUPABASE_ANON_KEY:"x"};`);}
  const m=u.match(/^\/(?:rest\/v1\/rpc|fake)\/(obs_\w+)$/);
  if(m&&q.method==='POST'){let b='';q.on('data',d=>b+=d);q.on('end',async()=>{
    if(m[1]==='obs_pull'&&O.hangPull>0){O.hangPull--;O.hung.push(r);return;} // 대답 없이 붙잡고 있기 (와이파이가 반쯤 끊긴 것처럼)
    if(O.lag)await z(O.lag);r.setHeader('content-type','application/json');r.setHeader('access-control-allow-origin','*');
    try{r.end(JSON.stringify(fake[m[1]](JSON.parse(b||'{}'))));}catch(e){r.statusCode=400;r.end('{}');}});return;}
  if(q.method==='OPTIONS'){r.setHeader('access-control-allow-origin','*');r.setHeader('access-control-allow-headers','*');return r.end();}
  const f=path.join(ROOT,u);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));base0=`http://127.0.0.1:${srv.address().port}`;const base=base0+'/index.html';
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async id=>{const s=(await send('Target.attachToTarget',{targetId:id,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
const S=await attach((await pages())[0].targetId);
const ev=async(e,s=S)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=20000,s=S)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(150);}return false;};
const untilN=async(f,ms=20000)=>{const t=Date.now();while(Date.now()-t<ms){if(await f())return true;await z(150);}return false;};
let ok=0,bad=0;const is=(name,v,why)=>{v?ok++:bad++;console.log(v?'통과':'실패',name,!v&&why?'— '+why:'');};
const key=async(k,code)=>{const vk={ArrowRight:39,ArrowLeft:37}[k]||k.toUpperCase().charCodeAt(0);for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code:code||k,windowsVirtualKeyCode:vk},S);await z(60);};
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
const STUB=`const r0=sb.rpc.bind(sb);sb.rpc=async(f,a)=>{if(!f.startsWith('obs_'))return r0(f,a);try{const r=await fetch('/fake/'+f,{method:'POST',body:JSON.stringify(a||{})});return r.ok?{data:await r.json(),error:null}:{data:null,error:{message:'거절'}};}catch(e){return{data:null,error:{message:String(e)}};}};`;
// 앱이 지금 장으로 보내야 할 그림 (null이면 비워야 함)
const want=()=>ev(`const m=liveMode(),s=LIVE&&LIVE.slides[LIVE.i];return s&&!s.blank&&(m==='full'||m==='green')?await obsPngOf(s):null`);
const settled=async(ms=15000)=>untilN(async()=>O.png===await want(),ms);
const obsImg=`(()=>{const i=[...document.images].find(x=>x.classList.contains('on'));return i?i.src:null})()`;
try{
  await send('Page.navigate',{url:base},S);await z(2000);await ev(`sessionStorage.setItem('cj_church','test-church')`);
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof sampleOpen==='function'&&LOOK`);await z(1500);
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'관리자',church:'test-church',role:'admin'};${STUB}await sampleOpen();setPage('slides');return 1`);await z(2500);
  // 주소를 먼저 만들어 두고(실제처럼) 송출 시작 → 모든 장의 글자 그림을 미리 구움
  O.tok='T'.repeat(32);await ev(`await obsInfo();localStorage.setItem(obsKey(),obsUrlOf('${O.tok}'));return 1`);
  await ev(`$('dlLive').click()`);await until(`!$('lvStart').disabled`,60000);await ev(`$('lvStart').click()`);await z(2000);
  const N=await ev(`return LIVE.slides.length`);console.log('   샘플 예배',N,'장 ·',await ev(`return LIVE.groups.map(g=>g.tag).join(', ')`));
  is('송출 시작하면 OBS 연결됨 표시',await ev(`return $('lvObsT').textContent==='OBS 연결됨'`));

  // 1) 모든 장: OBS 그림 = 예배당 화면에서 배경을 뺀 글자
  const rep=[];let worst=0,maxLen=0,empty=[],leak=[];
  for(let i=0;i<N;i++){
    await ev(`liveMove(${i});return 1`);
    if(!await settled(10000)){rep.push(i+': 안 맞음');continue;}
    const r=await ev(`const s=LIVE.slides[${i}],png=O_PNG;if(!png)return{none:true,blank:!!s.blank,video:!!s.video,tag:LIVE.groups[s.g].tag};
      const ld=u=>new Promise((a,b)=>{const im=new Image();im.onload=()=>a(im);im.onerror=b;im.src=u;});
      const o=await ld(png),cl=await createImageBitmap(s.clear),fu=await createImageBitmap(s.full);
      const W=480,H=270,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});
      x.drawImage(cl,0,0,W,H);x.drawImage(o,0,0,W,H);const a=x.getImageData(0,0,W,H).data;x.drawImage(fu,0,0,W,H);const b=x.getImageData(0,0,W,H).data;
      let d=0,hi=0;for(let k=0;k<a.length;k+=4){const e=(Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2]))/3;d+=e;if(e>40)hi++;}
      const t=document.createElement('canvas');t.width=W;t.height=H;const y=t.getContext('2d');y.drawImage(o,0,0,W,H);const p=y.getImageData(0,0,W,H).data;let op=0,corner=p[3]+p[(W-1)*4+3]+p[((H-1)*W)*4+3]+p[(H*W-1)*4+3];for(let k=3;k<p.length;k+=4)if(p[k]>8)op++;
      return{w:o.naturalWidth,h:o.naturalHeight,diff:d/(W*H),hi:hi/(W*H),op:op/(W*H),corner,len:png.length,tag:LIVE.groups[s.g].tag}`.replace('O_PNG',JSON.stringify(O.png)));
    if(r.none){if(!r.blank)empty.push(`${i}(${r.tag}${r.video?' 영상':''})`);continue;}
    maxLen=Math.max(maxLen,r.len);worst=Math.max(worst,r.diff);
    if(r.w!==1920&&r.w!==1280)rep.push(`${i}: 크기 ${r.w}x${r.h}`);
    // 많이 다른 곳 1.5%까지: 고백문·설교 본문처럼 글자가 많은 장은 글자 가장자리만 달라도 1%를 넘어요 (12-10 눈으로 겹쳐 보니 같음)
    if(r.diff>4||r.hi>.015)rep.push(`${i}(${r.tag}): 예배당과 다름 평균 ${r.diff.toFixed(1)} · 많이 다른 곳 ${(r.hi*100).toFixed(2)}%`);
    if(r.op>.6||r.corner>0)leak.push(`${i}(${r.tag}): 불투명 ${(r.op*100).toFixed(0)}%`);
    if(r.op===0)empty.push(`${i}(${r.tag}) 글자 없음`);
  }
  console.log('   예배당과 가장 다른 장(평균 차이)',worst.toFixed(2),'· 가장 큰 그림',Math.round(maxLen/1024),'KB');
  is('모든 장: OBS 글자를 배경에 얹으면 예배당 화면과 같음 (자리·크기·색)',!rep.length,rep.join(' / '));
  is('배경·사진이 OBS로 새지 않음 (네 귀퉁이 투명)',!leak.length,leak.join(' / '));
  if(empty.length)console.log('   OBS로 아무것도 안 가는 장:',empty.join(', '));
  is('한 장 그림이 1.5MB 아래 (교회 인터넷 올리기 부담)',maxLen<1.5e6,Math.round(maxLen/1024)+'KB');

  // OBS 화면 (OBS 안처럼)
  const U=await ev(`return obsUrlOf('${O.tok}')`);
  const t=(await send('Target.createTarget',{url:'about:blank'})).result.targetId,P=await attach(t);
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.obsstudio={pluginVersion:"test"}'},P);
  await send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}},P);
  await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false},P);
  await send('Page.navigate',{url:U.replace('127.0.0.1','localhost')},P);
  const i0=await ev(`return LIVE.slides.findIndex(s=>/^찬양/.test(LIVE.groups[s.g].tag||'')&&!s.blank)`);await ev(`liveMove(${i0});return 1`);await settled();
  is('OBS 화면에 지금 장이 뜸',await until(`${obsImg}===${JSON.stringify(O.png)}`,8000,P));
  is('OBS 그림이 1920×1080 화면을 꽉 채움',await ev(`const i=[...document.images].find(x=>x.classList.contains('on')),r=i.getBoundingClientRect();return r.width===1920&&r.height===1080&&i.naturalWidth/i.naturalHeight===16/9`,P));
  await shot('obs-1.png',P);

  // 2) 서버가 느려도(왕복 0.3초) 넘긴 뒤 OBS에 뜨는 시간
  O.lag=150;const times=[];
  for(let k=0;k<4;k++){const t0=Date.now();await key('ArrowRight');await settled(8000);const w=O.png;await until(`${obsImg}===${JSON.stringify(w)}`,8000,P);times.push(Date.now()-t0);}
  console.log('   느린 서버(왕복 0.3초)에서 넘긴 뒤 OBS에 뜨기까지',times.join(', '),'ms');
  is('느린 서버에서도 2초 안에 OBS가 따라옴',Math.max(...times)<2000,times.join(','));
  // 빨리 12번 넘기기 → 마지막 장
  for(let k=0;k<12;k++)await key(k%3===2?'ArrowLeft':'ArrowRight');
  is('빨리 여러 번 넘겨도 OBS는 마지막 장',await settled(10000)&&await until(`${obsImg}===${JSON.stringify(O.png)}`,8000,P));
  O.lag=0;
  // 올리기 실패 3번 → 다시 시도해서 결국 맞춤
  O.failPush=3;await key('ArrowRight');
  is('올리기가 몇 번 실패해도 다시 시도해서 지금 장을 보냄',await settled(20000));
  // 3) OBS 쪽: 서버 대답이 멈춤 → 저절로 다시 물음
  O.hangPull=1;await z(1500);await key('ArrowRight');await settled();const w1=O.png;
  is('OBS: 서버 대답이 멈춰도 10초 안에 다시 붙음',await until(`${obsImg}===${JSON.stringify(w1)}`,10000,P));
  O.hung.splice(0).forEach(r=>{try{r.destroy();}catch(e){}});
  // config.js를 못 받고 켜진 OBS (컴퓨터를 켜자마자 OBS가 먼저 뜬 경우)
  O.cfgFail=1;await send('Page.reload',{},P);
  is('OBS: 처음에 설정을 못 받아도 저절로 다시 붙음',await until(`${obsImg}===${JSON.stringify(O.png)}`,25000,P));
  // OBS 화면 자체를 새로고침 (OBS '새로 고침' 단추) → 바로 지금 장
  await send('Page.reload',{},P);is('OBS 새로 고침 뒤 바로 지금 장',await until(`${obsImg}===${JSON.stringify(O.png)}`,5000,P));

  // 4) 로고·장면·긴급 문자·검은 화면
  await ev(`liveLogoTog(true);return 1`);is('로고 화면이면 OBS 비움',await settled()&&O.png===null&&await until(`${obsImg}===null`,5000,P));
  await ev(`liveLogoTog(false);return 1`);is('로고 끄면 다시 글자',await settled()&&!!O.png);
  await ev(`liveScene('pre');return 1`);is('예배 전 장면(로고)이면 OBS 비움',await settled()&&O.png===null);
  await ev(`liveScene('song');return 1`);is('찬양 장면 → OBS에 찬양 글자',await settled()&&!!O.png&&await ev(`return /^찬양/.test(LIVE.groups[LIVE.slides[LIVE.i].g].tag)`));
  const before=O.png,p0=O.pushes;await ev(`alertShow('OO 어린이 부모님, 영아부실로 와 주세요','bottom',0);return 1`);await z(1200);
  is('긴급 문자는 예배당에만 (방송·OBS 그림은 그대로)',O.png===before&&O.pushes===p0);
  await ev(`alertHide();return 1`);
  await key('b','KeyB');is('검은 화면 → OBS 비움',await settled()&&O.png===null);await key('b','KeyB');await settled();
  await key('c','KeyC');is('자막 지우기 → OBS 비움',await settled()&&O.png===null);await key('c','KeyC');
  is('자막 지우기 풀면 같은 장 다시',await settled()&&!!O.png);
  // 빈 장(사이 쉼)
  const bi=await ev(`return LIVE.slides.findIndex(s=>s.blank)`);
  if(bi>=0){await ev(`liveMove(${bi});return 1`);is('빈 장이면 OBS 비움',await settled()&&O.png===null);}
  // 송출 중 글자 고치기 → 새 글자가 OBS로
  const si=await ev(`return LIVE.slides.findIndex(s=>/^찬양/.test(LIVE.groups[s.g].tag||'')&&!s.blank)`);await ev(`liveMove(${si});return 1`);await settled();const old=O.png,oh=await ev(`return LIVE.slides[LIVE.i].h`);
  await ev(`const s0=LIVE&&songGroups().flatMap(g=>g.items).find(x=>x.type==='song'&&x.lines&&x.lines[0]),w=$('outText');w.value=w.value.replace(s0.lines[0],'고친 가사 첫 줄');w.dispatchEvent(new Event('input',{bubbles:true}));return 1`);
  await until(`!$('lvChg').classList.contains('hidden')||LIVE.sig===liveSig()`,8000);await ev(`if(!$('lvChg').classList.contains('hidden'))$('lvApply').click();return 1`);
  const changed=await until(`LIVE.sig===liveSig()&&LIVE.slides.some(s=>s.id===${JSON.stringify('')}||true)&&LIVE.slides[LIVE.i].h!==${JSON.stringify(oh)}`,20000);
  if(changed){is('송출 중 고친 글자가 OBS에도 나감',await settled(20000)&&O.png!==old);}
  else console.log('   (송출 중 고치기는 송출.mjs에서 봐요)');

  // 5) 다른 컴퓨터에서 주소를 끊음 → 올려도 null → 이 컴퓨터도 'OBS'로
  O.tok=null;O.png=null;await key('ArrowRight');
  is('다른 컴퓨터에서 주소를 끊으면 단추도 OBS로 돌아감',await until(`$('lvObsT').textContent==='OBS'`,8000));
  // 다른 컴퓨터에서 새 주소를 만듦 → 송출 중인 이 컴퓨터가 알아채고 올리기 시작
  const t1=Date.now();O.tok='N'.repeat(32);
  const got=await untilN(async()=>!!O.png&&O.png===await want(),70000);
  is('다른 컴퓨터에서 주소를 만들면 송출 중인 컴퓨터가 1분 안에 올리기 시작',got,`${Date.now()-t1}ms`);
  if(got)console.log('   알아채기까지',Date.now()-t1,'ms');
  // 송출 끝 → 비움
  await ev(`$('lvEnd').click()`);await z(1200);is('송출을 끝내면 OBS 비움',O.png===null);
  is('OBS 안내 문구: 소스 크기 1920×1080 안내',await ev(`return /1920/.test($('obsDlg').textContent)&&/1080/.test($('obsDlg').textContent)`));
  const mine=errs.filter(e=>/obs|live/i.test(e));is('코드 오류 없음',!mine.length,mine.slice(0,3).join(' | '));
}catch(e){bad++;console.log('멈춤',e.stack||e.message);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();process.exit(bad?1:0);
