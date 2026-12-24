// 내보내기·자막 시험: node 시험/내보내기탭.mjs  (30초 안팎. 크롬만 있으면 돼요, 서버에는 안 붙어요)
// 12-16 호감: 찬양·말씀·순서광고 탭 내보내기(그 탭만) · 만드는 동안 단추에 진행 · 다른 형식 창에 메뉴 형식 다 · 설교 요점 방송 자막 · '모든 장' 표시 · 찬양 방송 자막 위 곡 제목
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-exp-')),z=ms=>new Promise(r=>setTimeout(r,ms));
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
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));
    for(const [id,v] of [['outText','첫 곡\\n하나 둘 셋 넷//\\n다섯 여섯//\\n\\n\\n둘째 곡\\n가나다라//\\n마바사//'],['wordText','요한복음 3:16\\n하나님이 세상을 이처럼 사랑하사'],['quoteText','시편 23:1\\n여호와는 나의 목자시니']]){const e=$(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}
    INFO=[{id:'p1',k:'point',time:'POINT 1',title:'미가의 집에서는 미가가 왕이었습니다',note:'설명 한 줄',band:'사사기 17:4-6'},{id:'s1',k:'sermon',title:'설교제목',who:'홍길동 목사',ref:'요 3:16'}];renderInfoList();setPage('slides');await W(800);return 1`);
  const cnt=k=>ev(`return exportGroups().filter(g=>'${k}'.includes(kindOf(g))).reduce((a,g)=>a+g.items.length,0)+'/'+exportGroups().reduce((a,g)=>a+g.items.length,0)`);
  // 1번
  for(const [pg,box,nm,k] of [['song','#pvSong .ph2','찬양','s'],['word','#pvWord .ph2','말씀','wq'],['info','#pvInfo .ph2','순서·광고','i']]){
    await ev(`setPage('${pg}');await W(300);return 1`);
    is(`${nm} 탭 미리보기 머리에 내보내기 단추 · 안 잘림 · 설명에 '${nm}'`,await ev(`const r=$('expBtn').getBoundingClientRect(),p=$('expW').closest('.panel').getBoundingClientRect();return !!$('expW').closest('${box}')&&$('expBtn').title.startsWith('${nm} 슬라이드')&&r.width>0&&r.left>=p.left&&r.right<=p.right`));
    const c=await cnt(k);is(`${nm} 탭은 그 탭 슬라이드만 (${c})`,c.split('/')[0]===c.split('/')[1]&&+c.split('/')[0]>0);}
  await ev(`setPage('slides');await W(300);return 1`);
  is('슬라이드 화면으로 오면 제자리 · 모든 슬라이드',await ev(`return !!$('expW').closest('#slidePanel')&&$('expTx').textContent==='내보내기'&&exportGroups().length===songGroups().length`));
  is('순서·광고만 내보내면 파일 이름이 순서·광고',await ev(`setPage('info');await W(300);const n=exportName(exportGroups());setPage('slides');await W(300);return n.endsWith('순서·광고')`));
  // 2번
  const pr=await ev(`setPage('song');await W(300);const seen=[];const mo=new MutationObserver(()=>seen.push($('expTx').textContent+($('expBtn').classList.contains('busy')?'#':'')));mo.observe($('expTx'),{childList:true,characterData:true,subtree:true});
    let f='';const o=saveBlob;saveBlob=async a=>{f=a};$('expBtn').click();$('dlPdf').click();await W(50);const menu=$('expMenu').hidden;window._op=getComputedStyle($('expBtn')).opacity;
    for(let i=0;i<100&&!f;i++)await W(50);await W(50);saveBlob=o;mo.disconnect();return {seen,f,menu,end:$('expTx').textContent,busy:$('expBtn').classList.contains('busy'),op:window._op,dis:$('expBtn').disabled}`);
  is(`만드는 동안 메뉴는 닫히고 단추에 'PDF 만드는 중 n/4' (${pr.seen.slice(0,4).join(' · ')})`,pr.menu&&pr.op==='1'&&pr.seen.some(t=>/^PDF 만드는 중 \d\/4#$/.test(t)));
  is(`끝나면 단추가 원래대로 · 찬양만 담긴 PDF (${pr.f})`,pr.end==='내보내기'&&!pr.busy&&!pr.dis&&pr.f.endsWith('찬양.pdf'));
  // 3번
  const ks=await ev(`$('dlMore').click();await W(200);return [...$('dmKinds').children].map(b=>b.dataset.k).join(',')`);
  is(`다른 형식 창에 TXT·PDF·JPG·PNG·PowerPoint도 (${ks})`,['txt','pdf','jpg','full','pptx','png','tga','green','csv'].every(k=>ks.split(',').includes(k)));
  is('다른 형식 창에서 PDF 고르고 내려받기 → 창 닫히고 PDF',await ev(`document.querySelector('#dmKinds [data-k=pdf]').click();await W(100);const sum=$('dmSum').textContent;let f='';const o=saveBlob;saveBlob=async a=>{f=a};$('dmGo').click();for(let i=0;i<100&&!f;i++)await W(50);saveBlob=o;return sum.includes('PDF 파일 하나')&&!$('dmDlg').open&&f.endsWith('.pdf')`));
  is('다른 형식 창 JPG 미리보기는 배경까지 그대로 그림',await ev(`$('dlMore').click();await W(100);document.querySelector('#dmKinds [data-k=jpg]').click();await W(200);const c=$('dmOut').querySelector('canvas');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let a=0;for(let i=3;i<d.length;i+=4)a+=d[i]>250;$('dmDlg').close();return a>d.length/4*.9`));
  await ev(`setPage('slides');await W(300);return 1`);
  // 4번
  const pt=await ev(`LOOK.info.style='cap';lookChanged&&lookChanged();renderShots();await W(300);const sc=songGroups().flatMap(g=>g.items).find(s=>s.type==='info'&&s.ik==='point');const c=document.createElement('canvas');c.width=1920;c.height=1080;const lay=drawScreen(c,sc,0);const d=c.getContext('2d').getImageData(0,0,1920,1080).data,al=(y0,y1)=>{let n=0;for(let y=y0;y<y1;y+=4)for(let x=0;x<1920;x+=4)n+=d[(y*1920+x)*4+3]>0;return n;};
    return {cap:infoCapSc(sc),ks:(lay.regions||[]).map(r=>r.k).join(','),top:al(0,700),low:al(820,1010),els:textElems('info','point',true).map(e=>e.n).join(',')}`);
  is(`설교 요점이 방송 자막 세 줄(요점·설명·출처)이 됨 (영역 ${pt.ks})`,pt.cap&&/ctitle/.test(pt.ks)&&/itime/.test(pt.ks)&&/iband/.test(pt.ks)&&/inote/.test(pt.ks));
  is(`위쪽은 비고(배경 비침) 아래에 띠 두 줄 (위 ${pt.top} · 아래 ${pt.low})`,pt.top===0&&pt.low>3000);
  is(`설정 칸 글자 항목: ${pt.els}`,pt.els==='요점,번호,설명,출처,요점 상자,설명 상자');
  await ev(`LOOK.info.style='full';renderShots();await W(200);return 1`);
  // 5번
  const tg=await ev(`const s0=songGroups().find(g=>g.type==='song').items[0];lookTab='song';lookSlideKey=s0.ovKey;lookScope='slide';buildLookUI();await W(50);const a=[...document.querySelectorAll('#lookCtl .lkevery')].map(e=>e.closest('.rg')?.querySelector('.seg2[role=radiogroup]')?.getAttribute('aria-label')+(e.closest('.rgh')?'':'(제목 밖)'));lookScope='all';buildLookUI();await W(50);return a.join('|')+'#'+document.querySelectorAll('#lookCtl .lkevery').length`);
  is(`찬양 모양은 범위를 따르니 '이 장만'이어도 따로 표시 없음 (${tg})`,tg==='#0');
  // 6번
  const ct=await ev(`LOOK.song.style='cap';const g=songGroups().find(g=>g.type==='song'),c=document.createElement('canvas');c.width=1920;c.height=1080;const lay=drawScreen(c,g.items[0],0),t=lay.texts.find(t=>t.kind==='captitle'),box=(lay.regions||[]).find(r=>r.k==='capbox');
    LOOK.song.title=false;const lay2=drawScreen(c,g.items[0],0);LOOK.song.title=true;lookTab='song';lookScope='all';buildLookUI();await W(50);const sp=[...document.querySelectorAll('#lookCtl .lksw span')].map(s=>s.textContent),sw=sp.filter(t=>t.startsWith('곡 제목 보이기')).length===1&&!sp.some(t=>t.startsWith('자막 위 곡 제목'));LOOK.song.style='full';
    return {t:t&&t.lines[0],w:t&&t.weight,f:t&&t.family===LOOK.song.font,above:t&&box?t.y0+t.lh<=box.y+2&&Math.abs(t.ax-box.x)<20:'상자 없음 '+(lay.regions||[]).map(r=>r.k),off:!lay2.texts.some(t=>t.kind==='captitle'),sw}`);
  is(`찬양 방송 자막 상자 왼쪽 위에 곡 제목 (${ct.t} · 굵기 ${ct.w})`,ct.t==='첫 곡'&&ct.w===300&&ct.f&&ct.above===true);
  is('곡 제목 스위치 하나(배치의 곡 제목 보이기)로 전체 화면·방송 자막 같이 끔 (12-24 호감 3번)',ct.off&&ct.sw);
  is('콘솔 오류 없음',!errs.length);if(errs.length)console.log(errs.join(' | '));
}catch(e){bad++;console.log('실패 (멈춤)',e.message);}
finally{console.log(`\n통과 ${ok} · 실패 ${bad}`);ws.close();ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);}
