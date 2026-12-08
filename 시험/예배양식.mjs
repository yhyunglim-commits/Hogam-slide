// 우리 교회 예배 양식 시험: node 시험/예배양식.mjs  (1분 안팎 · 실제 서버·AI에는 붙지 않아요)
// 주보를 AI로 한 번 읽으면 양식을 배우고 → 다음 주엔 지난주 값으로 채워 두고 찬양·본문·설교 제목만 새로 써요 (2026-12-08 호감)
// 다른 크롬을 쓰려면 CHROME=크롬경로 · 화면을 찍으려면 SHOT=폴더
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-form-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const t0=(await send('Target.getTargets')).result.targetInfos.find(t=>t.type==='page');
const S=(await send('Target.attachToTarget',{targetId:t0.targetId,flatten:true})).result.sessionId;for(const m of ['Runtime.enable','Page.enable'])await send(m,{},S);
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},S);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=20000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`).catch(()=>0))return true;await z(150);}return false;};
const shot=async f=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},S)).result.data,'base64'));};
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};
const open=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof cfLearn==='function'&&LOOK`);await z(1200);await ev(`$('gate').classList.remove('on');window.W=ms=>new Promise(r=>setTimeout(r,ms));return 1`);};
// 가짜 AI가 읽은 주보 (12월 6일 주일)
const JUBO=`[{t:'cover',title:'주일 2부 예배'},{t:'notice',text:'예배로 부름\\n인도자'},{t:'song',title:'나 같은 죄인',hymn:305},{t:'song',title:'은혜'},{t:'text',title:'사도신경'},{t:'notice',text:'대표기도\\n박영희 권사'},{t:'word',book:'요한복음',ch:3,v1:16,v2:18},{t:'sermon',title:'이처럼 사랑하사',who:'윤형림 목사'},{t:'song',title:'주님 다시 오실 때까지'},{t:'ad',title:'교회 소식'},{t:'notice',text:'축도\\n이수관 목사'}]`;
const vals=()=>ev(`return [...$('cfList').querySelectorAll('li')].map(li=>[...li.querySelectorAll('input')].map(i=>i.value+'|'+i.placeholder+'|'+i.className).join(' / '))`);
try{
  await send('Page.navigate',{url:base},S);await z(2000);await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();

  // 1. 처음: 배운 양식이 없으면 카드도 없음
  await ev(`openStart();await W(300);return 1`);
  is('처음에는 "지난주 순서로 채우기" 카드가 없음',await ev(`return $('hpLast').hidden`));

  // 2. 주보를 AI로 읽으면 양식을 배움 (실제 예배 만들기 길로)
  await ev(`window.AIN=0;aiOut=async()=>false;aiLeft=async()=>{};krvLoad=async()=>{throw new Error('시험')};
    askJSON=async p=>{AIN++;return {items:${JUBO}};};
    hpText('12월 6일 주보 순서 글');await W(100);hpBuild();return 1`);
  is('주보를 읽고 예배가 만들어짐',await until(`!HP.busy&&HP.res`,20000));
  is('주보 순서를 우리 교회 양식으로 배움 (11줄)',await ev(`return CFD.learned&&CF.length===11&&CF[2].v==='305 나 같은 죄인'&&CF[5].l==='대표기도'&&CF[5].v==='박영희 권사'&&CF[6].v==='요한복음 3:16-18'&&CF[7].w==='윤형림 목사'`));
  is('배운 양식이 이 컴퓨터에 저장됨',await ev(`const d=store.get('contiForm',null);return d&&d.learned&&d.rows.length===11&&d.week===sundayName()`));
  is('팀 설정으로 올릴 값이 있음 (방송실 PC와 같이 씀)',await ev(`return TEAM_KEYS.includes('contiForm')&&teamVal('contiForm')?.rows?.length===11`));

  // 3. 찬양만 있는 콘티는 양식을 덮지 않음
  is('찬양만 있는 콘티는 배우지 않음',await ev(`return cfLearn([{t:'song',title:'a'},{t:'song',title:'b'},{t:'song',title:'c'}])===false&&CF.length===11`));

  // 4. 다음 주: 지난주 값으로 채워 둠
  await ev(`closeConti();CFD.week='12월 6일 주일예배';cfKeep();openStart();await W(400);return 1`);
  is('첫 화면 맨 위에 "지난주 순서로 채우기" 카드',await ev(`const b=$('hpLast');return !b.hidden&&b.textContent.includes('11줄')&&b.textContent.includes('AI 안 씀')&&b.textContent.includes('5칸')`));
  await ev(`hpGreet.fin?.();return 1`);await z(300);await shot('1-start.png');
  const over=sel=>ev(`const bad=[];for(const el of document.querySelectorAll('${sel}')){if(!el.offsetParent)continue;const r=el.getBoundingClientRect();for(const c of el.querySelectorAll('*')){if(!c.offsetParent||c.closest('i'))continue;const q=c.getBoundingClientRect();if(q.width&&(q.right>r.right+1||q.left<r.left-1||q.bottom>r.bottom+1))bad.push(c.tagName+':'+(c.textContent||'').slice(0,20));}if(el.scrollWidth>el.clientWidth+1)bad.push('가로 넘침');}return bad.join(' | ')`);
  for(const [w,h] of [[1440,900],[1280,720],[1024,768],[390,844]]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<500},S);await z(400);
    const o=await over('#hpLast');is(`카드 글자가 넘치지 않음 (${w}×${h})`,!o);if(o)console.log('  ',o);await shot(`1-start-${w}.png`);}
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);await z(300);
  await ev(`$('hpLast').querySelector('button').click();await W(200);return 1`);
  is('누르면 양식이 열림',await ev(`return contiMode==='form'&&!$('contiFormP').hidden`));
  const v=await vals();
  is('찬양은 비우고 흐린 글씨로 "지난주: 305 나 같은 죄인"',v[2].startsWith('|지난주: 305 나 같은 죄인|')&&v[3].startsWith('|지난주: 은혜|'));
  is('본문도 비우고 "지난주: 요한복음 3:16-18"',v[6].startsWith('|지난주: 요한복음 3:16-18|'));
  is('설교 제목은 비우고, 설교자는 그대로 (점선)',v[7].startsWith('|지난주: 이처럼 사랑하사|')&&/윤형림 목사\|설교자\|who was/.test(v[7]));
  is('대표기도·축도 맡은 분은 그대로 채워 둠 (점선)',/박영희 권사\|[^|]*\|was/.test(v[5])&&/이수관 목사\|[^|]*\|was/.test(v[10]));
  is('예배 이름·사도신경도 그대로',v[0].startsWith('주일 2부 예배|')&&v[4].startsWith('사도신경|'));
  for(const [w,h] of [[1440,900],[1280,720],[390,844]]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<500},S);await z(400);
    const o=await over('#cfList li');is(`양식 줄 글자가 넘치지 않음 (${w}×${h})`,!o);if(o)console.log('  ',o);
    is(`'다음' 단추가 창 안에 보임 (${w}×${h})`,await ev(`const b=$('cfNext').getBoundingClientRect(),c=document.querySelector('#contibox .contic').getBoundingClientRect();const f=$('contiFormP').querySelector('.cfoot').getBoundingClientRect();return b.height>0&&b.bottom<=c.bottom+1&&b.top>=c.top&&Math.abs(f.bottom-Math.min(c.bottom,innerHeight))<2&&document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)?.closest('#cfNext')!==null`));
    await shot(`2-form-${w}.png`);}
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);await z(300);
  is('위에 안내 한 줄',await ev(`return !$('cfHint').hidden&&$('cfHint').textContent.includes('지난주 값으로 채워 뒀어요')`));
  await shot('2-form.png');

  // 5. 바뀐 칸만 쓰고 다음
  await ev(`const ins=[...$('cfList').querySelectorAll('li')].map(li=>li.querySelector('input[data-k=v]'));
    const put=(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));};
    put(ins[2],'94 주 예수보다 더 귀한 것은 없네');put(ins[3],'시편 23편');put(ins[6],'시 23:1-6');put(ins[7],'부족함이 없으리로다');put(ins[8],'주의 이름 높이며');
    put(ins[5],'김은혜 집사');return 1`);
  is('고친 칸은 점선이 사라짐',await ev(`return !$('cfList').querySelectorAll('li')[5].querySelector('input[data-k=v]').classList.contains('was')`));
  await shot('3-filled.png');
  const before=await ev(`return AIN`);
  await ev(`$('cfNext').click();await W(300);return 1`);
  is('다음을 누르면 AI 없이 순서가 만들어짐',await ev(`return !$('contiStep2').hidden&&CONTI.length>=10&&AIN===${before}`));
  is('새로 쓴 찬양·본문·설교가 들어감',await ev(`const s=CONTI.filter(o=>o.t==='song').map(o=>o.title).join();const w=CONTI.find(o=>o.t==='word');const m=CONTI.find(o=>o.t==='sermon');return s.includes('주 예수보다 더 귀한 것은 없네')&&w.book==='시편'&&w.ch===23&&w.v2===6&&m.title==='부족함이 없으리로다'&&m.who==='윤형림 목사'`));
  is('바뀐 기도자가 들어감',await ev(`return CONTI.some(o=>o.t==='notice'&&o.text==='대표기도\\n김은혜 집사')`));
  is('이번 주에 썼다고 기억',await ev(`return CFD.week===sundayName()`));

  // 6. 같은 주에 다시 열면 쓴 값이 그대로 (지우지 않음)
  await open();await ev(`openStart();await W(300);setContiMode('form');return 1`);
  const v2=await vals();
  is('같은 주에 다시 열면 쓴 값 그대로',v2[2].startsWith('94 주 예수보다 더 귀한 것은 없네|')&&v2[7].startsWith('부족함이 없으리로다|'));

  // 7. 팀원이 바꾼 양식이 오면 반영
  await ev(`$('cfList').querySelector('input[data-k=v]').focus();teamApply('contiForm',{rows:[{t:'cover',v:'주일 1부 예배'},{t:'song'},{t:'word'},{t:'notice',l:'축도',v:'이수관 목사'}],week:sundayName(),learned:true,at:Date.now()});return 1`);
  is('팀원이 바꾼 양식이 바로 반영 (쓰던 칸에 그대로 머묾)',await ev(`return CF.length===4&&$('cfList').querySelectorAll('li').length===4&&CF[0].v==='주일 1부 예배'&&$('cfList').contains(document.activeElement)`));

  // 8. 기본 순서로 돌리면 카드도 사라짐 (되돌리기 가능)
  await ev(`$('cfReset').click();await W(200);closeConti();openStart();await W(200);return 1`);
  is('기본 순서로 돌리면 카드가 사라짐',await ev(`return $('hpLast').hidden&&!CFD.learned`));
  is('화면 오류 없음',!errs.filter(e=>!/Failed to fetch|example\.invalid|ERR_/.test(e)).length);
  if(errs.length)console.log('  오류:',errs.slice(0,5));
}catch(e){bad++;console.log('멈춤:',e.message);}
console.log(`\n통과 ${ok} · 실패 ${bad}`);
ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);
