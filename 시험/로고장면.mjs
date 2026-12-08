// 로고 화면 · 장면 단추 시험: node 시험/로고장면.mjs  (1분 안팎 · 실제 서버에는 붙지 않아요)
// 로고 화면(로고 없으면 교회 이름) · 넘기면 풀림 · 단축키 L · 장면: 예배 전(로고+로비) · 찬양 · 설교 · 예배 후 (2026-12-08 호감)
// 다른 크롬을 쓰려면 CHROME=크롬경로 를 앞에 붙여요
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-logo-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const socks=new Set();
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  let body=fs.readFileSync(f);
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(body);});
srv.on('connection',s=>{socks.add(s);s.on('close',()=>socks.delete(s));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const attach=async id=>{const s=(await send('Target.attachToTarget',{targetId:id,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable'])await send(m,{},s);await send('Emulation.setFocusEmulationEnabled',{enabled:true},s);return s;};
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
let S=await attach((await pages())[0].targetId);const main=(await pages())[0].targetId;
const ev=async(e,s=S)=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=30000,s=S)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`,s).catch(()=>0))return true;await z(200);}return false;};
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};
const SHOT=process.env.SHOT,shot=async(f,s=S)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
const px=(s,x,y)=>ev(`const c=document.getElementById('c'),d=c.getContext('2d').getImageData(${x},${y},1,1).data;return [d[0],d[1],d[2]]`,s);
const key=async(k,code,vk)=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:k,code,windowsVirtualKeyCode:vk},S);await z(500);};
try{
  await send('Page.navigate',{url:base},S);await z(1500);await ev(`sessionStorage.setItem('cj_church','test-church')`);await send('Page.reload',{},S);
  await until(`document.readyState==='complete'&&typeof liveScene==='function'&&LOOK`);await z(1200);
  await ev(`$('gate').classList.remove('on');me={id:'u1',name:'김목자',church:'test-church',role:'admin'};CHURCHES=[{id:'test-church',my:'김목자',name:'호감교회'}];
    for(const [id,v] of [['outText','만복의 근원 하나님\\n온 백성 찬송 드리고\\n\\n저 천사여 찬송하세\\n찬송 성부 성자 성령'],['wordText','요한복음 3:16\\n하나님이 세상을 이처럼 사랑하사\\n독생자를 주셨으니\\n\\n이는 저를 믿는 자마다\\n멸망치 않고 영생을 얻게']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}setPage('slides')`);await z(1200);
  await ev(`$('dlLive').click()`);await until(`!$('lvStart').disabled`);await ev(`$('lvStart').click()`);await z(1500);
  const pt=(await pages()).find(t=>t.targetId!==main);const P=await attach(pt.targetId);await z(600);
  const tags=await ev(`return LIVE.slides.map(s=>LIVE.groups[s.g].tag)`);console.log('  장:',tags.join(' / '));
  const songI=tags.findIndex(t=>/^찬양/.test(t)),wordI=tags.findIndex(t=>/^설교/.test(t));
  const slide=await px(P,960,540);
  // 1. 로고 화면 (로고 없음 → 교회 이름)
  await ev(`$('lvLogo').click();return 1`);await z(700);
  is('로고 화면 단추를 누르면 로고 화면',await ev(`return liveMode()==='logo'&&$('lvLogo').getAttribute('aria-pressed')==='true'&&$('lvNowT').textContent.includes('로고 화면')`));
  const bg=await px(P,60,60);is('송출 창이 어두운 로고 화면으로 바뀜',bg[0]<40&&bg[1]<45&&bg[2]<55);
  is('로고가 없으면 교회 이름을 크게 (가운데 흰 글자)',await ev(`const d=document.getElementById('c').getContext('2d').getImageData(560,470,800,140).data;let w=0;for(let i=0;i<d.length;i+=4)if(d[i]>200&&d[i+1]>200&&d[i+2]>200)w++;return w>800`,P));
  is('로고가 없다고 알려 줌',await ev(`return [...document.querySelectorAll('.toast')].some(t=>t.textContent.includes('교회 로고가 없어서'))`));
  await shot('lg-1-name.png',P);
  // 2. 로고가 있으면 로고
  await ev(`const c=document.createElement('canvas');c.width=400;c.height=200;const x=c.getContext('2d');x.fillStyle='#e03131';x.fillRect(0,0,400,200);MEDIA.logo=c.toDataURL();liveNow();return 1`);await z(800);
  const mid=await px(P,960,470);is('교회 로고가 있으면 로고를 가운데에',mid[0]>200&&mid[1]<80&&mid[2]<80);
  await shot('lg-2-logo.png',P);await shot('lg-3-panel.png');
  is('폰 리모컨에도 로고 화면이라고 알림',await ev(`return LIVE.logo===true&&liveMode()==='logo'`));
  // 3. 넘기면 풀림 · 단축키 L
  await key('ArrowRight','ArrowRight',39);
  is('다음 장으로 넘기면 로고 화면이 풀림',await ev(`return !LIVE.logo&&LIVE.i===1`));
  await key('l','KeyL',76);is('단축키 L로 로고 화면',await ev(`return LIVE.logo`));
  await key('b','KeyB',66);is('검은 화면을 누르면 로고는 꺼짐',await ev(`return LIVE.black&&!LIVE.logo&&liveMode()==='black'`));await key('b','KeyB',66);
  // 4. 장면
  await ev(`liveMove(${songI>=0?songI:0});return 1`);await ev(`document.querySelector('#lvScene [data-sc=word]').click();return 1`);await z(500);
  is('설교: 설교 본문 장으로 바로',wordI>=0&&await ev(`return LIVE.i===${wordI}&&!LIVE.logo`));
  await ev(`document.querySelector('#lvScene [data-sc=song]').click();return 1`);await z(500);
  is('찬양: 첫 찬양 장으로 바로',songI>=0&&await ev(`return LIVE.i===${songI}`));
  await ev(`document.querySelector('#lvScene [data-sc=post]').click();return 1`);await z(500);
  is('예배 후: 로고 화면',await ev(`return LIVE.logo`));
  await ev(`LIVE.logo=false;liveNow();store.set('lbUsed',Date.now());document.querySelector('#lvScene [data-sc=pre]').click();return 1`);await z(1500);
  is('예배 전: 로고 화면 + (로비를 써 왔으면) 로비 화면도 켬',await ev(`return LIVE.logo&&!!lbHost`)&&(await pages()).length>=3);
  await ev(`lbStop(true);store.set('lbUsed',0);LIVE.logo=false;liveNow();document.querySelector('#lvScene [data-sc=pre]').click();return 1`);await z(800);
  is('로비를 안 써 왔으면 로비 창은 안 열어요',await ev(`return LIVE.logo&&!lbHost`));
  await ev(`liveMove(0);return 1`);await z(300);
  // 5. 새로고침해도 로고 화면은 이어가지 않음(장은 이어감)
  await ev(`liveLogoTog(true);return 1`);await z(3000);
  is('저장에는 로고·긴급 문자 표시를 넣지 않음',await ev(`const d=await liveKv('readonly',o=>o.get('data:'+CH));return d&&!('logo' in d)&&!('alert' in d)`));
  is('화면 오류 없음',!errs.filter(e=>!/Failed to fetch|NetworkError|example\.invalid|ERR_|WebSocket/.test(e)).length);if(errs.length)console.log('  오류:',errs.slice(0,4));
}catch(e){bad++;console.log('멈춤:',e.message);}
console.log(`\n통과 ${ok} · 실패 ${bad}`);
ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);
