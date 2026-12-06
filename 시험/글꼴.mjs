// 글꼴 시험: node 시험/글꼴.mjs  (1분 안팎 · 인터넷 필요)
// 글꼴 목록(FONTS)마다 받을 곳이 있고, 고를 수 있는 굵기마다 파일이 있고, 받아서 드문 한글까지 그 글꼴로 그려지는지 (12-06 호감: 눈누 13종 추가)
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
  const src=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof FONTS!=='undefined'&&typeof LOOK!=='undefined'`);
  const info=await ev(`const g=[...document.querySelectorAll('link[href*="fonts.googleapis.com/css2"]')].map(l=>decodeURIComponent(l.href)).join(' ');
    const faces={};for(const sh of document.styleSheets){let rs;try{rs=sh.cssRules}catch(e){continue}for(const r of rs)if(r instanceof CSSFontFaceRule){const f=r.style.getPropertyValue('font-family').replace(/['"]/g,'').trim();(faces[f]=faces[f]||[]).push(r.style.getPropertyValue('font-weight'));}}
    return FONTS.map(o=>({f:o.f,n:o.n,w:o.w,ws:fontWts(o.f),google:g.includes('family='+o.f.replace(/ /g,'+'))||o.f==='Pretendard Variable',faces:faces[o.f]||[]}))`);
  const noSrc=info.filter(o=>!o.google&&!o.faces.length).map(o=>o.n);
  is(`글꼴 ${info.length}종 모두 받을 곳이 있음${noSrc.length?' — 없음: '+noSrc.join(', '):''}`,!noSrc.length);
  const inR=(w,fw)=>fw.some(x=>{const m=String(x).split(/\s+/).map(v=>v==='normal'?400:v==='bold'?700:+v);return m.length>1?w>=m[0]&&w<=m[1]:m[0]===w;});
  const noW=info.filter(o=>o.faces.length).flatMap(o=>[...new Set([...o.ws,o.w])].filter(w=>!inR(w,o.faces)).map(w=>o.n+' '+w));
  is(`눈누 글꼴: 고를 수 있는 굵기마다 파일이 있음${noW.length?' — 없음: '+noW.join(', '):''}`,!noW.length);
  is('눈누 글꼴 13종이 목록에 있음',['페이퍼로지','G마켓 산스','에스코어 드림','나눔스퀘어 네오','원티드 산스','마루 부리','리디바탕','경기천년바탕','경기천년제목','주아','도현','교보손글씨 2019','마포금빛나루'].every(n=>info.some(o=>o.n===n)));
  // 받기 + 드문 글자까지 그 글꼴로 그려지는지 (없으면 대체 글꼴로 그려져 기본 글꼴과 똑같아짐)
  const bad=await ev(`const T='똠뷁쀍햏 하나님 은혜',pic=(font)=>{const c=document.createElement('canvas');c.width=520;c.height=70;const x=c.getContext('2d');x.font=font;x.fillText(T,4,52);const d=x.getImageData(0,0,520,70).data;let h=0;for(let i=3;i<d.length;i+=16)h=(h*31+d[i])|0;return h;};
    const out=[];for(const o of FONTS){const ws=[...new Set([...fontWts(o.f),o.w])];
      for(const w of ws){let r=[];try{r=await Promise.race([document.fonts.load(w+' 48px "'+o.f+'"',T),new Promise(z=>setTimeout(()=>z('늦음'),20000))]);}catch(e){r=[];}
        if(r==='늦음'||!r.length){out.push(o.n+' '+w+' 못 받음');continue;}
        if(pic(w+' 48px "'+o.f+'", serif')===pic(w+' 48px serif')&&pic(w+' 48px "'+o.f+'", sans-serif')===pic(w+' 48px sans-serif'))out.push(o.n+' '+w+' 대체 글꼴로 그려짐');}}
    return out`);
  is(`모든 글꼴 × 굵기가 받아지고 드문 한글(똠뷁쀍햏)까지 그 글꼴로 그려짐${bad.length?' — '+bad.slice(0,10).join(', '):''}`,!bad.length);
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
