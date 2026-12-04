// 예배 첫 장 미리보기(22단계) 두 기기 실물 확인. 시험 프로젝트에서만.  TEST_URL=... TEST_KEY=... TEST_PW=... node supabase/tests/church-thumbs-screen.mjs  (약 20초)
// A 기기가 예배를 열면 그림이 서버로 → B 기기는 예배를 안 열어도 보관함에 보임. 시험 계정이 약관 동의 전이라 동의 창은 건너뛰어요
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
  for(const m of ['Runtime.enable','Page.enable'])await send(m,{},S);
  const ev=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},S);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description);return r.result?.result?.value;};
  const until=async(e,ms=30000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`).catch(()=>0))return true;await z(300);}return false;};
  const nav=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof afterLogin==='function'`);};
  await nav();await ev(`sessionStorage.setItem('cj_church','${OKSU}');await sb.auth.setSession({access_token:'${tok.access_token}',refresh_token:'${tok.refresh_token}'});return 1`);
  await nav();await z(2000);await ev(`askAgree=async()=>true;if($("gate").classList.contains("on"))await afterLogin((await sb.auth.getUser()).data.user);return 1`).catch(e=>console.log(tag,"afterLogin",e.message));const logged=await until(`me&&CH==='${OKSU}'&&SESS`);if(!logged)console.log(tag,await ev(`return JSON.stringify({me:!!window.me,CH,gate:$("gate")?.className,err:$("gErr")?.textContent,txt:$("gate").innerText.replace(/\s+/g," ").slice(0,300),sess:!!(await sb.auth.getSession()).data.session})`));

  return {ev,until,errs,logged,end:()=>{ch.kill();try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}}};
}
const ID='e2e-thumb-'+Date.now();let A,B;
try{
  await api('rpc/save_service',{method:'POST',body:{p_id:ID,p_base:null,p_name:'미리보기 실물 시험',p_text:'주 하나님 지으신 모든 세계\n내 마음 속에 그리어 볼 때',p_results:[{title:'주 하나님 지으신 모든 세계',sections:[{label:'1절',slides:[['주 하나님 지으신 모든 세계']]}]}],p_verse_in:'',p_b_title:'',p_dirty:false}});
  A=await browser('a');is('A 기기 로그인',A.logged);
  await A.until(`SESS.some(x=>x.id==='${ID}')`);
  await A.ev(`loadSession('${ID}');await new Promise(r=>setTimeout(r,1500));svThumbNow();return 1`);
  let row=null;for(let i=0;i<20&&!row;i++){row=(await api(`service_thumbs?id=eq.${ID}&select=thumb,updated_at`))[0];if(!row)await z(500);}
  is('A가 예배를 열면 미리보기가 서버에 올라감',!!row&&row.thumb.startsWith('data:image/jpeg;base64,'));
  console.log('  그림 크기',row&&row.thumb.length,'글자');
  const sv=(await api(`services?id=eq.${ID}&select=version`))[0];is('그림을 올려도 예배 판 번호는 1 그대로',sv.version===1);
  const again=await A.ev(`const n=performance.getEntriesByType('resource').filter(e=>/service_thumbs/.test(e.name)).length;svThumbNow();await new Promise(r=>setTimeout(r,1500));return performance.getEntriesByType('resource').filter(e=>/service_thumbs/.test(e.name)).length-n`);
  is('그림이 그대로면 다시 안 보냄',again===0);
  B=await browser('b');is('B 기기 로그인',B.logged);
  is('B는 아직 이 예배 미리보기가 없음',await B.ev(`return !STHUMB['${ID}']`));
  await B.ev(`openSv();return 1`);
  is('B가 보관함을 열면 서버 미리보기가 목록에 보임 (예배를 안 열고)',await B.until(`document.querySelector('#svAll [data-id="${ID}"] img.th')`,20000));
  is('B 기기에 저장됨 (다음엔 다시 안 받음)',await B.ev(`return !!store.get('sthumb',{})['${ID}']&&!!store.get('sthumbAt',{})['${ID}']`));
  is('스크립트 오류 없음',!A.errs.length&&!B.errs.length);if(A.errs.length||B.errs.length)console.log(A.errs,B.errs);
}catch(e){bad++;console.log('오류',e.message);}
finally{
  try{await api(`services?id=eq.${ID}`,{method:'PATCH',body:{deleted_at:new Date().toISOString()}});await api('rpc/purge_service',{method:'POST',body:{p_id:ID}});
    console.log('정리: 시험 예배 지움 · 그림 남음',(await api(`service_thumbs?id=eq.${ID}`)).length);}catch(e){console.log('정리 실패',e.message);}
  A?.end();B?.end();srv.close();console.log(`통과 ${ok} · 실패 ${bad}`);process.exit(bad?1:0);}
