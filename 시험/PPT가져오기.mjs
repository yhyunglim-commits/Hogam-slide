// PPT 가져오기 시험: node 시험/PPT가져오기.mjs  (40초 안팎)
// .pptx 글만 찬양으로 · 발표 순서·숨긴 장·쪽 번호 빼기 · 긴 장 나누기 · 예전 .ppt/키노트/암호/그림 PPT는 PDF 안내 (2026-12-06 호감)
import zlib from 'zlib';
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
const open=async()=>{await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof liveRestore==='function'&&LOOK`);await z(1500);await ev(`$('gate').classList.remove('on')`);};
// 송출 창 그림의 지문 (실제로 보이는 픽셀)
const pix=s=>ev(`const c=document.getElementById('c'),d=c.getContext('2d').getImageData(0,0,1920,1080).data;let h=0;for(let i=0;i<d.length;i+=404)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)|0;return h+':'+[...d.slice(0,3)]`,s);
const shot=async(f,s)=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},s)).result.data,'base64'));};
// 진짜 .pptx 모양의 압축 파일을 만들어요 (deflate · 한 파일은 그대로 저장)
const zip=files=>{const parts=[],cen=[];let off=0;for(const [name,str,store,lock] of files){const data=Buffer.from(str),comp=store?data:zlib.deflateRawSync(data),nb=Buffer.from(name),crc=zlib.crc32(data);
  const lh=Buffer.alloc(30);lh.writeUInt32LE(0x04034b50,0);lh.writeUInt16LE(20,4);lh.writeUInt16LE(lock?1:0,6);lh.writeUInt16LE(store?0:8,8);lh.writeUInt32LE(crc,14);lh.writeUInt32LE(comp.length,18);lh.writeUInt32LE(data.length,22);lh.writeUInt16LE(nb.length,26);parts.push(lh,nb,comp);
  const ch=Buffer.alloc(46);ch.writeUInt32LE(0x02014b50,0);ch.writeUInt16LE(20,4);ch.writeUInt16LE(20,6);ch.writeUInt16LE(lock?1:0,8);ch.writeUInt16LE(store?0:8,10);ch.writeUInt32LE(crc,16);ch.writeUInt32LE(comp.length,20);ch.writeUInt32LE(data.length,24);ch.writeUInt16LE(nb.length,28);ch.writeUInt32LE(off,42);cen.push(ch,nb);off+=30+nb.length+comp.length;}
  const cd=Buffer.concat(cen),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(files.length,8);e.writeUInt16LE(files.length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(off,16);return Buffer.concat([...parts,cd,e]).toString('base64');};
const NS='xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const run=t=>`<a:r><a:rPr lang="ko-KR"/><a:t>${t}</a:t></a:r>`,sp=(paras,ph)=>`<p:sp><p:nvSpPr><p:cNvPr id="2" name="t"/><p:cNvSpPr/><p:nvPr>${ph?`<p:ph type="${ph}"/>`:''}</p:nvPr></p:nvSpPr><p:txBody><a:bodyPr/>${paras.map(q=>`<a:p>${q}</a:p>`).join('')}</p:txBody></p:sp>`;
const sld=(body,hid)=>`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ${NS}${hid?' show="0"':''}><p:cSld><p:spTree>${body}</p:spTree></p:cSld></p:sld>`;
const num=n=>sp([`<a:fld id="{1}" type="slidenum"><a:t>${n}</a:t></a:fld>`],'sldNum');
const pres=ids=>`<?xml version="1.0" encoding="UTF-8"?><p:presentation ${NS}><p:sldIdLst>${ids.map((r,i)=>`<p:sldId id="${256+i}" r:id="${r}"/>`).join('')}</p:sldIdLst></p:presentation>`;
const rels=m=>`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${Object.entries(m).map(([k,v])=>`<Relationship Id="${k}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="${v}"/>`).join('')}<Relationship Id="rId1" Type="x/slideMaster" Target="slideMasters/slideMaster1.xml"/></Relationships>`;
const GOOD=zip([['[Content_Types].xml','<Types/>'],['ppt/presentation.xml',pres(['rId10','rId13','rId11','rId12'])],['ppt/_rels/presentation.xml.rels',rels({rId10:'slides/slide1.xml',rId11:'slides/slide2.xml',rId12:'slides/slide3.xml',rId13:'/ppt/slides/slide4.xml'})],
  ['ppt/slides/slide1.xml',sld(sp([run('주 은혜 놀라워')])+num(1))],
  ['ppt/slides/slide2.xml',sld(sp([run('나 같은 죄인')+'<a:br/>'+run('살리신 ')+run('주 은혜'),run('  ')])+num(2)),true],
  ['ppt/slides/slide3.xml',sld(sp([run('숨긴 장')]),true)],
  ['ppt/slides/slide4.xml',sld(sp(['가','나','다','라','마','바','사','아'].map(x=>run(x+' 줄 가사'))))]]);
const PIC=zip([['ppt/presentation.xml',pres(['rId2'])],['ppt/_rels/presentation.xml.rels',rels({rId2:'slides/slide1.xml'})],['ppt/slides/slide1.xml',sld(num(1))]]);
const LOCK=zip([['ppt/presentation.xml',pres(['rId2']),false,true],['ppt/_rels/presentation.xml.rels',rels({rId2:'slides/slide1.xml'}),false,true],['ppt/slides/slide1.xml',sld(sp([run('x')])),false,true]]);
try{
  await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));window.PF=(b,n)=>new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],n);window.AI=0;askJSON=async()=>{AI++;throw{message:'x'}};saveToLib=async()=>{};
    songs.length=0;renderSongs();setPage('song');await W(300);return 1`);
  is('악보 올리기 칸이 PPT도 받음',await ev(`return $('bulkIn').accept.includes('.pptx')&&$('drop').textContent.includes('PPT')`));
  await ev(`await addSongFiles([PF('${GOOD}','은혜 찬양.pptx')]);await W(300);return 1`);
  const r=await ev(`const s=songs.at(-1);return s?{t:s.title,st:s.status,sl:s.result.sections[0].slides,n:FMT.lines,notes:s.notes}:null`);
  is(`곡 하나로 들어감 · 첫 장(한 줄)이 제목 (${r&&r.t})`,!!r&&r.t==='주 은혜 놀라워'&&r.st==='done');
  const flat=r?r.sl.map(x=>x.join('/')):[];
  is(`발표 순서대로 · 숨긴 장·쪽 번호 빠짐 · 끊긴 글자 이어 붙임 (${JSON.stringify(flat)})`,!!r&&flat.at(-1)==='나 같은 죄인/살리신 주 은혜'&&!flat.join().includes('숨긴')&&!/(^|\/)[0-9]($|\/)/.test(flat.join('/'))&&flat[0].startsWith('가 줄'));
  is(`6줄 넘는 장은 ${r&&r.n}줄씩 나눔`,!!r&&r.sl.slice(0,-1).every(x=>x.length<=r.n)&&r.sl.slice(0,-1).flat().length===8);
  is('곡 칸에 "PPT에서 가져온 가사"',await ev(`return document.querySelector('#setlist').textContent.includes('PPT에서 가져온 가사')`));
  is('AI를 안 씀 (장 나눔 그대로)',await ev(`return AI===0`));
  await ev(`$('convertBtn').disabled=false;await $('convertBtn').onclick();await W(500);return 1`);
  is('찬양 자막에 넣으면 PPT 가사가 그대로 들어감',await ev(`const t=$('outText').value;return t.includes('주 은혜 놀라워')&&t.includes('나 같은 죄인')&&t.includes('살리신 주 은혜')&&t.includes('아 줄 가사')&&AI===0`));
  // 안내 창
  await ev(`await addSongFiles([PF('${PIC}','그림 PPT.pptx')]);await W(200);return 1`);
  is('그림만 있는 PPT → PDF 안내 (곡은 안 생김)',await ev(`return $('pptDlg').open&&$('pptWhy').textContent.includes('글이 없는')&&!songs.some(s=>s.fileName==='그림 PPT.pptx')&&$('pptLyr').hidden`));
  is('안내에 파워포인트·키노트·구글 PDF 저장법',await ev(`const t=$('pptDlg').textContent;return ['파워포인트 (Windows)','파워포인트 (Mac)','키노트','구글 프레젠테이션'].every(x=>t.includes(x))`));
  if(SHOT)await shot('ppt-안내.png',S);
  is('"PDF 고르기"는 악보 올리기 파일 창을 엶',await ev(`let c=0;const o=$('bulkIn').click;$('bulkIn').click=()=>c++;$('pptPdf').click();$('bulkIn').click=o;return c===1&&!$('pptDlg').open`));
  await ev(`await addSongFiles([PF('${LOCK}','잠긴.pptx')]);await W(200);return 1`);
  is('암호 걸린 PPT → 알려 주고 PDF 안내',await ev(`const a=$('pptDlg').open&&$('pptWhy').textContent.includes('암호');$('pptDlg').close();return a`));
  await ev(`await addSongFiles([new File(['x'],'옛날.ppt'),new File(['x'],'발표.key')]);await W(200);return 1`);
  is('예전 .ppt·키노트 → PDF 안내',await ev(`const a=$('pptDlg').open&&$('pptWhy').textContent.includes('예전');$('pptDlg').close();return a`));
  is('망가진 파일도 멈추지 않음',await ev(`await addSongFiles([new File(['not a zip'],'깨진.pptx')]);await W(200);const a=$('pptDlg').open&&$('pptWhy').textContent.includes('열 수 없어요');$('pptDlg').close();return a`));
  // 순서·광고에 PPT를 넣으면: 모양 그대로는 PDF로 · 가사면 글만 찬양으로
  const n0=await ev(`return songs.length`);
  await ev(`setPage('info');await W(200);await mediaImport(PF('${GOOD}','은혜 찬양.pptx'));await W(200);return 1`);
  is('순서·광고에 .pptx → 안내 + "글만 찬양으로 가져오기"',await ev(`return $('pptDlg').open&&!$('pptLyr').hidden&&$('pptWhy').textContent.includes('순서·광고')`));
  await ev(`$('pptLyr').click();await W(600);return 1`);
  is('"글만 찬양으로 가져오기" → 찬양 탭에 곡이 생김',await ev(`return curPage==='song'&&songs.length===${n0}+1&&songs.at(-1).title==='주 은혜 놀라워'`));
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
