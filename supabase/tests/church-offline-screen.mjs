// 인터넷이 끊겼을 때 고친 것이 다시 이어지면 저절로 서버에 올라가는지 실물 확인. 시험 프로젝트에서만.  TEST_URL=... TEST_KEY=... TEST_PW=... node supabase/tests/church-offline-screen.mjs  (약 2분)
// 예배 글 · 교회 설정(안내 보관함) · 팀 곡 보관함(올리기·지우기). 와이파이만 잡히고 인터넷이 안 되는 경우(1분마다 다시)도 봐요. 시험 계정이 약관 동의 전이라 동의 창은 건너뛰어요
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const live=fs.readFileSync(new URL('../../config.js',import.meta.url),'utf8').match(/SUPABASE_URL:\s*'([^']+)'/)[1];
if(!process.env.TEST_URL||!process.env.TEST_KEY||!process.env.TEST_PW){console.error('TEST_URL, TEST_KEY, TEST_PW를 넣어 주세요');process.exit(2);}
if(process.env.TEST_URL.replace(/\/$/,'')===live.replace(/\/$/,'')){console.error('실제 서버 주소예요. 시험 프로젝트에서만 돌려요');process.exit(2);}
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..','..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',z=ms=>new Promise(r=>setTimeout(r,ms));
const U=process.env.TEST_URL,K=process.env.TEST_KEY,PW=process.env.TEST_PW,OKSU='00000000-0000-0000-0000-000000000001';
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end(`window.HOGAM_CONFIG={SUPABASE_URL:"${U}",SUPABASE_ANON_KEY:"${K}"};`);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const tok=await (await fetch(`${U}/auth/v1/token?grant_type=password`,{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({email:'test2@hogamslide.app',password:PW})})).json();
const api=async(p,o={})=>{const r=await fetch(`${U}/rest/v1/${p}`,{method:o.method||'GET',headers:{apikey:K,Authorization:`Bearer ${tok.access_token}`,'Content-Type':'application/json','x-church':OKSU},body:o.body&&JSON.stringify(o.body)});const t=await r.text();if(!r.ok)throw new Error(p+' '+r.status+' '+t);return t?JSON.parse(t):null;};
let ok=0,bad=0;const is=(n,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',n);};
async function browser(tag){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-e2e-'+tag));
  const ch=spawn(CHROME,['--headless=new','--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
  const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
  const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0;const wait={},errs=[];
  ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}if(d.method==='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description);};
  const send=(m,p={},s)=>new Promise((r,j)=>{const id=++n;setTimeout(()=>j(new Error('60초 답 없음 '+m)),60000);wait[id]=r;ws.send(JSON.stringify({id,method:m,params:p,sessionId:s}));});
  const t=(await send('Target.getTargets')).result.targetInfos.find(x=>x.type==='page');const S=(await send('Target.attachToTarget',{targetId:t.targetId,flatten:true})).result.sessionId;
  for(const m of ['Runtime.enable','Page.enable','Network.enable'])await send(m,{},S);
  const ev=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},S);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description);return r.result?.result?.value;};
  const until=async(e,ms=30000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`).catch(()=>0))return true;await z(300);}return false;};
  const nav=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof afterLogin==='function'`);};
  await nav();await ev(`sessionStorage.setItem('cj_church','${OKSU}');await sb.auth.setSession({access_token:'${tok.access_token}',refresh_token:'${tok.refresh_token}'});return 1`);
  await nav();await z(2000);await ev(`askAgree=async()=>true;if($("gate").classList.contains("on"))await afterLogin((await sb.auth.getUser()).data.user);return 1`).catch(e=>console.log(tag,"afterLogin",e.message));const logged=await until(`me&&CH==='${OKSU}'&&SESS`);if(!logged)console.log(tag,await ev(`return JSON.stringify({me:!!window.me,CH,gate:$("gate")?.className,err:$("gErr")?.textContent,txt:$("gate").innerText.replace(/\s+/g," ").slice(0,300),sess:!!(await sb.auth.getSession()).data.session})`));

  const net=off=>send('Network.emulateNetworkConditions',{offline:off,latency:0,downloadThroughput:-1,uploadThroughput:-1},S); // 끊김 (브라우저가 '다시 이어짐'을 알림)
  const block=on=>send('Network.setBlockedURLs',{urls:on?['*supabase.co*']:[]},S); // 와이파이는 잡혔는데 서버에 못 닿음 (알림 없음)
  return {ev,until,errs,logged,net,block,end:()=>{ch.kill();try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}}};
}
const T=Date.now(),ID='e2e-off-'+T,SONG='끊김 시험 곡 '+T,SONG2='끊김 지울 곡 '+T,INFO='끊김 시험 안내 '+T;let A,oldInfo;
const srvName=async()=>(await api(`services?id=eq.${ID}&select=name`))[0]?.name||'';
const hasSong=async t=>(await api(`songs?title=eq.${encodeURIComponent(t)}&select=title`)).length>0;
const infoHas=async()=>JSON.stringify((await api(`team_settings?key=eq.infoLib&select=value`))[0]?.value||[]).includes(INFO);
const wait=async(fn,ms)=>{const t=Date.now();while(Date.now()-t<ms){if(await fn())return true;await z(1000);}return false;};
const edit=async(tag)=>A.ev(`$('docTitle').value='끊김 시험 ${tag}';$('docTitle').dispatchEvent(new Event('input',{bubbles:true}));saveSession();return 1`);
try{
  oldInfo=(await api(`team_settings?key=eq.infoLib&select=value`))[0];
  await api('rpc/save_service',{method:'POST',body:{p_id:ID,p_base:null,p_name:'끊김 시험',p_text:'주 하나님 지으신 모든 세계',p_results:[],p_verse_in:'',p_b_title:'',p_dirty:false}});
  await api('songs',{method:'POST',body:{title:SONG2,result:{title:SONG2,sections:[]},thumb:null}});
  A=await browser('a');is('로그인',A.logged);
  await A.until(`SESS.some(x=>x.id==='${ID}')&&LIB['${SONG2}']`);await A.ev(`loadSession('${ID}');return 1`);await z(1500);
  // 1) 끊김 → 다시 이어짐
  await A.net(true);await z(500);
  await edit('1');
  await A.ev(`LIB['${SONG}']={title:'${SONG}',result:{title:'${SONG}',sections:[]},thumb:null,saved:Date.now(),by:me.name};await libSend('${SONG}');delete LIB['${SONG2}'];await libSend('${SONG2}');
    ILIB.push({title:'${INFO}',body:'끊김'});teamSet('infoLib');return 1`);
  await z(4000);
  is('끊긴 동안은 서버에 못 올라감 (실패 표시가 남음)',await A.ev(`return !!failed['${ID}']&&!!LIB_BAD['${SONG}']&&!!LIB_BAD['${SONG2}']&&!!TEAM.bad.infoLib`));
  await A.net(false);
  is('다시 이어지면 15초 안에 예배 글이 서버에 (새로고침 없이)',await wait(async()=>(await srvName())==='끊김 시험 1',15000));
  is('팀 곡 보관함에 새로 넣은 곡도 서버에',await wait(()=>hasSong(SONG),5000));
  is('팀 곡 보관함에서 지운 곡도 서버에서 지워짐',await wait(async()=>!(await hasSong(SONG2)),5000));
  is('교회 설정(안내 보관함)도 서버에',await wait(infoHas,5000));
  is('실패 표시가 모두 지워지고 "다시 연결돼서 저장했어요" 안내',await A.ev(`return !Object.keys(failed).length&&!Object.keys(LIB_BAD).length&&!TEAM.bad.infoLib&&/다시 연결돼서 저장했어요/.test($('toast').textContent)`));
  // 2) 와이파이는 잡혔는데 서버에 못 닿음 → 1분마다 다시
  await A.block(true);await edit('2');await z(4000);
  is('서버에 못 닿으면 실패 표시',await A.ev(`return !!failed['${ID}']`));
  await A.block(false);
  is('브라우저 알림이 없어도 1분 안에 다시 보내 서버에 올라감',await wait(async()=>(await srvName())==='끊김 시험 2',70000));
  is('스크립트 오류 없음',!A.errs.length);if(A.errs.length)console.log(A.errs);
}catch(e){bad++;console.log('오류',e.message);}
finally{
  try{await api(`services?id=eq.${ID}`,{method:'PATCH',body:{deleted_at:new Date().toISOString()}});await api('rpc/purge_service',{method:'POST',body:{p_id:ID}});
    for(const t of [SONG,SONG2])await api(`songs?title=eq.${encodeURIComponent(t)}`,{method:'DELETE'});
    if(oldInfo)await api('team_settings?key=eq.infoLib',{method:'PATCH',body:{value:oldInfo.value}});else await api('team_settings?key=eq.infoLib',{method:'DELETE'});
    console.log('정리: 시험 예배·곡 지움 · 안내 보관함 되돌림',!(await infoHas()));}catch(e){console.log('정리 실패',e.message);}
  A?.end();srv.close();console.log(`통과 ${ok} · 실패 ${bad}`);process.exit(bad?1:0);}
