// 아이콘 시험: node 시험/아이콘.mjs  (20초 안팎)
// 앱 아이콘은 구글 Material Symbols (12-06 호감). 코드의 옛 이름(ph-…)마다 짝이 있고, 그 이름을 실제로 받아서 그림 한 개로 그려지는지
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
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const tg=(await send('Target.getTargets')).result.targetInfos.find(t=>t.type==='page');const S=(await send('Target.attachToTarget',{targetId:tg.targetId,flatten:true})).result.sessionId;
for(const m of ['Runtime.enable','Page.enable'])await send(m,{},S);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true},S);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=30000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`).catch(()=>0))return true;await z(200);}return false;};
let ok=0,bad=0;const is=(name,v)=>{v?ok++:bad++;console.log(v?'통과':'실패',name);};
try{
  // 1. 코드만 보고
  const src=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  const map=Object.fromEntries([...src.matchAll(/\.ph-([a-z0-9-]+)::before\{content:"([a-z0-9_]+)"\}/g)].map(m=>[m[1],m[2]]));
  const used=[...new Set([...src.matchAll(/(?<![\w-])ph-([a-z][a-z0-9-]*)/g)].map(m=>m[1]))].filter(k=>k!=='fill'); // 'H-ph-12' 같은 뺄셈은 빼요 (12-10)
  const miss=used.filter(k=>!map[k]);
  is(`쓰는 아이콘 ${used.length}종 모두 구글 아이콘 짝이 있음${miss.length?' — 없음: '+miss.join(', '):''}`,!miss.length);
  const want=(src.match(/icon_names=([a-z0-9_,]+)/)||[])[1]?.split(',')||[];
  const notIn=[...new Set(Object.values(map))].filter(v=>!want.includes(v));
  is(`짝 이름이 모두 받는 목록(icon_names)에 있음${notIn.length?' — 없음: '+notIn.join(', '):''}`,!notIn.length);
  is('받는 목록이 가나다(abc) 순 · 겹침 없음 (구글이 요구)',want.length>0&&want.join()===[...new Set(want)].sort().join());
  is('옛 아이콘(Phosphor)은 안 받음',!/phosphor/i.test(src));
  // 2. 브라우저에서 그려 보기
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof LOOK!=='undefined'`);
  is('구글 아이콘 글꼴이 받아짐',await ev(`await document.fonts.load("40px 'Material Symbols Rounded'","close");await document.fonts.ready;return document.fonts.check("40px 'Material Symbols Rounded'")`));
  // 이름이 그림 한 개로 바뀌면 폭이 글자 크기(1em) 근처, 안 바뀌면 글자 여러 개라 훨씬 넓어요
  const wide=await ev(`const b=document.createElement('div');b.style.cssText='position:fixed;left:0;top:0;font-size:40px';document.body.appendChild(b);
    b.innerHTML=${JSON.stringify(Object.keys(map))}.map(k=>'<i class="ph ph-'+k+'"></i><br><i class="ph-fill ph-'+k+'"></i><br>').join('');await new Promise(r=>setTimeout(r,300));
    const w=[...b.querySelectorAll('i')].filter(i=>{const q=i.getBoundingClientRect().width/parseFloat(getComputedStyle(i).fontSize);return !(q>.8&&q<1.2)}).map(i=>i.className+' '+Math.round(i.getBoundingClientRect().width));b.remove();return w`);
  is(`아이콘 ${Object.keys(map).length}종 × 빈/채운 모양이 모두 그림 한 개로 그려짐${wide.length?' — '+wide.slice(0,8).join(', '):''}`,!wide.length);
  is('채운 모양(ph-fill)은 FILL 1',await ev(`const i=document.createElement('i');i.className='ph-fill ph-gear-six';document.body.appendChild(i);const v=getComputedStyle(i).fontVariationSettings;i.remove();return /"FILL" 1/.test(v)`));
  is('앱 화면 아이콘도 구글 글꼴 (닫기 ×)',await ev(`const i=document.querySelector('#contiClose i');return getComputedStyle(i).fontFamily.includes('Material Symbols Rounded')&&getComputedStyle(i,'::before').content==='"close"'`));
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
