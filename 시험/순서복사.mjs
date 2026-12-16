// 순서·광고 복사 시험: node 시험/순서복사.mjs  (30초쯤. 크롬만 있으면 돼요)
// 12-16 호감: 순서·광고 탭 모양 칸은 고른 항목 기준(이 항목 전체/모든 순서·광고) · ⌘Z·⌘⇧Z로 붙여 넣기 되돌리기
// 12-16 호감: 순서·광고 목록에서 항목을 고르고 ⌘C·⌘V → 고른 항목 바로 아래에 같은 항목 · 그 항목 모양 설정도 · 다른 예배에서도 · 글 칸에선 글자 복사 그대로
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-infocp-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
  const cmd=async(code,sh)=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:code.slice(3).toLowerCase(),code,modifiers:sh?12:4,windowsVirtualKeyCode:code.charCodeAt(3)},S);await z(350);};
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));
    INFO=[{id:'a1',k:'ad',title:'교회 소식',body:'첫 문단\\n\\n둘째 문단'},{id:'a2',k:'sermon',title:'그 아홉은 어디있느냐'},{id:'a3',k:'point',time:'POINT 1',title:'미가의 집',note:'설명',band:'사사기 17:4'}];
    SLIDE_OV['i:a1:*']={style:'cap'};renderInfoList();setPage('info');await W(800);return 1`);
  const names=()=>ev(`return INFO.map(o=>o.k+':'+(o.title||'')).join(' | ')`);
  // 1. 항목을 눌러 고르고 ⌘C → ⌘V
  await ev(`$('infoList').querySelectorAll('li')[0].click();await W(100);return 1`);
  is('항목을 누르면 목록에 초점',await ev(`return document.activeElement===$('infoList')`));
  await cmd('KeyC');
  is('⌘C로 복사하면 알림',await ev(`return /복사했어요/.test(document.querySelector('.toast,#toast')?.textContent||document.body.innerText)`));
  await cmd('KeyV');
  const n1=await names();
  is(`⌘V로 고른 항목 바로 아래에 같은 항목 (${n1})`,n1==='ad:교회 소식 | ad:교회 소식 | sermon:그 아홉은 어디있느냐 | point:미가의 집');
  const r1=await ev(`const o=INFO[1];return [infoSel,o.id!=='a1',JSON.stringify(SLIDE_OV['i:'+o.id+':*']||{}),infoScreens().filter(s=>s.iid===o.id).length,songGroups().filter(g=>g.type==='info').length].join('#')`);
  is(`새 항목이 골라지고 · 새 이름 · 모양 설정도 따라감 · 장 수 같음 · 미리보기 묶음도 늘어남 (${r1})`,r1==='1#true#{"style":"cap"}#2#4');
  // 2. 붙여 넣은 걸 고쳐도 원래 항목은 그대로
  await ev(`INFO[1].title='바뀐 소식';SLIDE_OV['i:'+INFO[1].id+':*'].style='full';return 1`);
  is('붙여 넣은 걸 고쳐도 원래 항목·모양은 그대로',await ev(`return INFO[0].title==='교회 소식'&&SLIDE_OV['i:a1:*'].style==='cap'`));
  // 2-1. 순서·광고 탭 모양 칸: 고른 항목의 진짜 값
  const lk=()=>ev(`await W(50);const sc=[...document.querySelectorAll('#lookCtl .lkscope [data-sc]')].map(b=>b.textContent+(b.getAttribute('aria-checked')==='true'?'*':'')).join('/'),st=document.querySelector('#lookCtl [data-is][aria-checked=true]')?.textContent;return sc+'#'+st`);
  await ev(`$('infoList').querySelectorAll('li')[0].click();return 1`);const k0=await lk();if(SHOT){const r=await send('Page.captureScreenshot',{format:'png'},S);fs.writeFileSync(path.join(SHOT,'모양칸.png'),Buffer.from(r.result.data,'base64'));}
  is(`항목 설정이 있는 항목: '이 항목 전체'가 골라지고 방송 자막에 불 (${k0})`,k0==='이 항목 전체*/모든 순서·광고#방송 자막');
  await ev(`$('infoList').querySelectorAll('li')[2].click();return 1`);const k2=await lk();
  is(`설정이 없는 항목: '모든 순서·광고' · 전체 화면 (${k2})`,k2==='이 항목 전체/모든 순서·광고*#전체 화면');
  const k3=await ev(`document.querySelector('#lookCtl [data-sc=song]').click();await W(50);document.querySelector('#lookCtl [data-is=cap]').click();await W(100);const sl=songGroups().flatMap(g=>g.items).filter(s=>s.type==='info');return INFO.map(o=>infoCapSc(sl.find(s=>s.ovKey&&s.ovKey.startsWith('i:'+o.id+':')))?'자막':'전체').join(',')+'#'+LOOK.info.style+'#'+JSON.stringify(SLIDE_OV['i:a2:*'])`);
  is(`'이 항목 전체'로 방송 자막 → 그 항목만 (${k3})`,k3.startsWith('자막,전체,자막,전체#full'));
  await ev(`delete SLIDE_OV['i:a2:*'];saveLook();buildLookUI();return 1`);
  // 3. 아래쪽 항목에서 붙여 넣기 · 순서 화면(미리보기) 순서도 맞음
  await ev(`$('infoList').querySelectorAll('li')[3].click();await W(100);return 1`);await cmd('KeyV');
  const n2=await names();
  is(`마지막 항목에서 붙여 넣으면 맨 끝에 (${n2})`,n2.endsWith('point:미가의 집 | ad:교회 소식'));
  const ord=await ev(`return songGroups().filter(g=>g.type==='info').map(g=>(INFO[g.chunk-IBASE]||{}).title).join(',')`);
  is(`미리보기 순서도 목록과 같음 (${ord})`,ord==='교회 소식,바뀐 소식,그 아홉은 어디있느냐,미가의 집,교회 소식');
  // 3-1. ⌘Z로 붙여 넣기 되돌리기 · ⌘⇧Z로 다시
  await cmd('KeyZ');const u1=await names();
  is(`⌘Z로 방금 붙여 넣은 항목이 사라짐 (${u1})`,u1.split('|').length===4&&!u1.endsWith('point:미가의 집 | ad:교회 소식'));
  await cmd('KeyZ',1);const u2=await names();
  is(`⌘⇧Z로 다시 붙음 (${u2})`,u2.endsWith('point:미가의 집 | ad:교회 소식'));
  await ev(`document.activeElement.blur();return 1`);await cmd('KeyZ');
  is('목록 밖(순서·광고 탭 어디서나)에서도 ⌘Z',(await names()).split('|').length===4);await cmd('KeyZ',1);
  await ev(`$('infoList').querySelectorAll('li')[0].querySelector('.ix').click();await W(100);$('infoList').focus();return 1`);await cmd('KeyZ');
  is('× 로 지운 항목도 ⌘Z로 돌아옴',(await names()).startsWith('ad:교회 소식 | ad:바뀐 소식'));
  if(SHOT){const r=await send('Page.captureScreenshot',{format:'png'},S);fs.writeFileSync(path.join(SHOT,'순서복사.png'),Buffer.from(r.result.data,'base64'));}
  // 4. 글 칸에 커서가 있으면 항목은 안 복사·안 붙여 넣음
  const n0=(await names()).split('|').length;
  await ev(`const t=$('infoEd').querySelector('input,textarea');t.focus();return 1`);await cmd('KeyV');
  is('글 칸에서 ⌘V는 항목을 늘리지 않음',(await names()).split('|').length===n0);
  // 5. 다른 예배(새로 연 것처럼 목록을 비움)에서도 붙여 넣기
  await ev(`INFO=[];infoSel=0;renderInfoList();await W(50);$('infoList').focus();return 1`);await cmd('KeyV');
  const n3=await names();
  is(`빈 목록(다른 예배)에서도 붙여 넣기 (${n3})`,n3==='ad:교회 소식');
  is('콘솔 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3).join(' | '));
}catch(e){bad++;console.log('실패 (멈춤)',e.message);}
finally{console.log(`\n통과 ${ok} · 실패 ${bad}`);ws.close();ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);}
