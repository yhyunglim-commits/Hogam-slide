// 예배 준비 AI 헬퍼 시험: node 시험/AI헬퍼.mjs  (1분 안팎)
// 한 칸에 다 넣기 · 주보/악보/PPT 나누기 · 곡 짝짓기 · 확인 한 장 · 준비 끝 · 개역한글·갓피아 · 폰으로 찍어 보내기 (2026-12-06 호감)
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
// 작은 창에서 사람처럼 휠을 굴려 내려간 뒤, 그 단추가 화면에 보이고 눌리는지 (12-06: 헬퍼 창 스크롤 안 됨)
const wheelTo=async id=>{await send('Emulation.setDeviceMetricsOverride',{width:1280,height:460,deviceScaleFactor:1,mobile:false},S);await z(200);
  const p=await ev(`const r=$('contibox').querySelector('.lcard').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height*.6]`);
  const see=()=>ev(`const b=$('${id}'),r=b.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.height>0&&!!e&&b.contains(e)`);
  let v=false;for(let i=0;i<20&&!(v=await see());i++){await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:p[0],y:p[1],deltaX:0,deltaY:120},S);await z(100);}
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);await z(200);return v;};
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
try{
  await send('Page.navigate',{url:base},S);await z(2500);
  await ev(`sessionStorage.setItem('cj_church','test-church')`);await open();
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);
  // 가짜 AI: 주보는 예배 순서, 악보는 가사
  await ev(`window.W=ms=>new Promise(r=>setTimeout(r,ms));window.PF=(b,n)=>new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],n);window.AI={b:0,s:0};saveToLib=async()=>{};
    window.SVC=[{name:'주일 1부',items:[{t:'cover',title:'주일예배'},{t:'song',title:'주 은혜 놀라워'},{t:'song',title:'나의 영혼이'},{t:'song',title:'아무도 모르는 곡'},{t:'word',book:'에베소서',ch:2,v1:8,v2:10},{t:'sermon',title:'은혜로 받은 구원',who:'김목사'},{t:'ad',title:'교회 소식'}]}];
    window.DELAY=0;
    askJSON=async(p,o)=>{if(DELAY)await W(DELAY);if(String(p).includes('예배 순서지')){AI.b++;return{services:JSON.parse(JSON.stringify(SVC))};}AI.s++;return{title:'나의 영혼이 잠잠히',sections:[{label:'1절',slides:[['나의 영혼이 잠잠히','주만 바라봄이여']]}],notes:['둘째 줄 코드가 흐려요']};};
    // 오선 악보 그림 · 글 주보 그림
    const mk=async(fn)=>{const c=document.createElement('canvas');c.width=1200;c.height=1600;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1200,1600);x.fillStyle='#000';x.strokeStyle='#111';fn(x);return await new Promise(r=>c.toBlob(r,'image/jpeg',.9));};
    window.STAFF=await mk(x=>{x.translate(600,800);x.rotate(1.5*Math.PI/180);x.translate(-600,-800);x.lineWidth=3;for(let s=0;s<4;s++)for(let l=0;l<5;l++){const y=200+s*330+l*22;x.beginPath();x.moveTo(80,y);x.lineTo(1120,y);x.stroke();}x.font='40px serif';x.fillText('가사 가사 가사',120,330);});
    window.JUBO=await mk(x=>{x.font='bold 64px sans-serif';x.fillText('주일 예배 순서',300,160);x.font='40px sans-serif';for(let i=0;i<22;i++)x.fillText((i+1)+'. 순서 이름 ······ 맡은 사람 '+i,120,260+i*58);x.lineWidth=3;x.strokeRect(60,60,1080,1480);});
    window.FL=(b,n)=>new File([b],n,{type:'image/jpeg'});
    songs.length=0;renderSongs();return 1`);
  // 1. 첫 화면
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]},S);
  // 입력창 하나 + 위 가운데 살아 있는 로고 + 때마다 바뀌는 인사 (12-24 호감 · 시안 '헬퍼-입력창')
  const g0=JSON.parse(await ev(`openStart();await W(250);return JSON.stringify({t:$('contiTitle').textContent,hi:$('hpHi').textContent,hero:!$('hpHero').hidden&&$('hpMark').offsetHeight>40,bar:$('hpBarIn').offsetHeight>=40&&!!$('hpPlus').offsetParent&&$('hpGo').parentElement===$('hpBarIn').parentElement,old:!$('hpB1')&&!document.querySelector('.hpway,.hpmsg'),ai:/AI/.test($('hpHero').textContent+$('hpBarIn').placeholder),sug:[...$('hpSug').children].map(b=>b.textContent).join('|')})`));
  if(!(g0.t==='슬라이드 만들기'&&g0.hi.length>8&&g0.hero&&g0.bar&&g0.old&&!g0.ai))console.log('  ',JSON.stringify(g0));
  is('첫 화면: 위 가운데 로고 + 인사 · 입력창 하나(+ · 글 칸 · 만들기) · 말풍선·큰 카드 없음 · AI라는 말 없음',g0.t==='슬라이드 만들기'&&g0.hi.length>8&&g0.hero&&g0.bar&&g0.old&&!g0.ai&&g0.sug==='예시 악보로 해 보기');
  is('인사: 특별한 날 > 요일·때 > 하루 중 때 · 열 때마다 바뀜',await ev(`const P=hpHiPool,a=P(3,8,'3-3'),b=P(6,21,'3-6'),c=P(2,3,'12-24'),d=P(2,9,'3-2'),s=new Set();for(let i=0;i<12;i++)s.add(hpHiText(new Date(2027,2,3,9)));return a.some(t=>/수요예배/.test(t))&&a.some(t=>/아침/.test(t))&&b[0].includes('내일이 주일')&&c.every(t=>/성탄/.test(t))&&d.every(t=>!/주일|수요|금요/.test(t))&&s.size>1`));
  is('+ 메뉴: 사진·폰·파일·글 | 양식·빈 화면 · Esc는 메뉴만 닫음 · 바깥 누르면 닫힘',await ev(`hpMenuSet(false);$('hpPlus').click();await W(50);const m=$('hpMenu'),t=[...m.querySelectorAll('button')].map(b=>b.textContent).join('|'),o1=!m.hidden&&$('hpPlus').getAttribute('aria-expanded')==='true';document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await W(50);const o2=m.hidden&&$('contibox').classList.contains('on');$('hpPlus').click();await W(30);document.body.click();await W(30);return o1&&o2&&m.hidden&&/^사진 고르기악보·주보\|폰으로 찍기\|파일PDF·PPT\|글 붙여 넣기\|(양식으로 쓰기|지난주 순서로 채우기)\|빈 화면으로 시작$/.test(t)`));
  is('글 칸에 쓰고 만들기 → 넣은 것에 글로 붙어 읽기 시작 · 칸은 비워짐 · 비면 못 누름',await ev(`HP.items=[];hpTray();const B=$('hpBarIn'),g0=$('hpGo').disabled;B.value='만복의 근원 하나님';B.dispatchEvent(new Event('input'));const g1=!$('hpGo').disabled,k=hpBuild;let n=-1;hpBuild=()=>{n=HP.items.filter(i=>i.kind==='text'&&i.text==='만복의 근원 하나님').length;};$('hpGo').click();hpBuild=k;const r=g0&&g1&&n===1&&B.value==='';HP.items=[];hpTray();return r`));
  is('처음 쓰는 교회는 + 메뉴가 한 번 저절로 열림 · 두 번째는 안 열림',await ev(`closeConti();await W(50);localStorage.removeItem(storeKey('hpMenuSeen'));const k=SESS;SESS=[];openStart();await W(800);const a=!$('hpMenu').hidden;closeConti();openStart();await W(800);const b=$('hpMenu').hidden;closeConti();SESS=k;openStart();await W(100);return a&&b`));
  is('빈 화면으로 시작 → 헬퍼 닫고 찬양 탭',await ev(`$('hpMenu').querySelector('[data-hm=blank]').click();await W(200);const r=!$('contibox').classList.contains('on')&&curPage==='song';openStart();await W(150);return r`));
  is('넣는 칸이 보이고 옛 세 갈래 카드는 숨음 · 아래 줄에 "글 붙여 넣기"·"양식으로 쓰기" 없음 (+ 메뉴로)',await ev(`return !$('hpDrop').hidden&&document.querySelector('.hpzone').offsetHeight>40&&$('contiDrop0').offsetHeight===0&&!/글 붙여 넣기|양식으로 쓰기/.test($('hpDrop').querySelector('.hpfoot').textContent)`));
  is('"닫기" 단추 · 이전 예배·테마·하루 안 보기·빈 화면은 헬퍼에 없음 (홈으로, 12-23)',await ev(`const v=e=>!!e.offsetParent;return v($('contiClose'))&&$('contiClose').textContent.trim()==='닫기'&&!$('contiHist')&&!$('contiOffL')&&!$('contiBlank')&&!$('contiWk')&&!v(document.querySelector('#contibox .cthemes'))`));
  // 2. 나누기
  is('오선이 있는 그림(살짝 기운) → 악보',await ev(`return await hpGuess(STAFF,'IMG_1.jpg')==='score'`));
  is('글자만 있는 그림 → 주보',await ev(`return await hpGuess(JUBO,'IMG_2.jpg')==='jubo'`));
  is('파일 이름이 먼저 (주보.jpg → 주보, 악보.jpg → 악보)',await ev(`return await hpGuess(STAFF,'이번주 주보.jpg')==='jubo'&&await hpGuess(JUBO,'악보.jpg')==='score'`));
  await ev(`await hpAdd([FL(STAFF,'IMG_1.jpg'),FL(JUBO,'IMG_2.jpg'),PF('${GOOD}','은혜 찬양.pptx')]);await W(200);return 1`);
  is('한 칸에 셋 → 악보·주보·찬양 PPT로 나눔',await ev(`return JSON.stringify(HP.items.map(x=>x.kind))==='["score","jubo","ppt"]'&&$('hpTray').children.length===3`));
  is('PPT는 제목까지 읽음 (주 은혜 놀라워)',await ev(`return $('hpTray').children[2].querySelector('b').textContent==='주 은혜 놀라워'`));
  is('잘못 나눴으면 눌러서 바꿈 (주보↔악보)',await ev(`const b=()=>$('hpTray').children[1].querySelector('.kd');b().click();const a=HP.items[1].kind==='score';b().click();return a&&HP.items[1].kind==='jubo'`));
  is('남은 횟수가 있으면 횟수는 안 보임 (12-23 호감)',await ev(`return $('hpAi').textContent===''&&!$('hpGo').disabled`));
  is('작은 창: 휠로 내려서 "예배 만들기" 단추를 누를 수 있음',await wheelTo('hpGo'));
  is('Ctrl+V 글 → 콘티 글로 들어감',await ev(`const d=new DataTransfer();d.setData('text/plain','1. 주 은혜 놀라워');$('contiHomeP').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true}));await W(100);const ok=HP.items.at(-1).kind==='text';HP.items.pop();hpTray();return ok`));
  if(SHOT)await shot('헬퍼-1-넣기.png',S);
  // 3. 만들기
  await ev(`DELAY=1500;hpBuild();await W(1200);return 1`);
  is('"만드는 중" 화면 · 할 일 4가지',await ev(`return !$('hpRun').hidden&&$('contiStep1').hidden&&$('hpTasks').children.length===4`));
  is('"N% · 약 N분 남음 / 곧 끝나요"',await ev(`return /^[0-9]{1,2}% · (약 [0-9]+분 남음|곧 끝나요)$/.test($('hpPct').textContent)&&$('hpBar').style.width===parseInt($('hpPct').textContent)+'%'`));
  if(SHOT){await z(300);await shot('헬퍼-2-만드는중.png',S);}
  is('다 만들면 "확인 한 장"으로 넘어감',await until(`HP.stage==='chk'&&!$('hpChk').hidden`,20000));
  is('AI는 주보 1번 · 악보 1번만',await ev(`return AI.b===1&&AI.s===1`));
  const sq=await ev(`return songs.map(s=>(s.result?.title||s.title)+':'+s.status)`);
  is(`곡 순서 = 주보 순서 · PPT·악보가 제 자리에 (${sq.join(' / ')})`,sq.length===3&&sq[0]==='주 은혜 놀라워:done'&&sq[1]==='나의 영혼이 잠잠히:done'&&sq[2].startsWith('아무도 모르는 곡'));
  is('개역한글 에베소서 2:8-10이 채워짐',await ev(`const t=$('wordText').value.replace(/\\s+/g,' ');return t.includes('너희가 그 은혜를 인하여 믿음으로 말미암아 구원을 얻었나니')&&t.includes('10 ')&&!t.includes('11 ')`));
  is('예배 제목 = 첫 화면에 적은 제목',await ev(`return $('docTitle').value===sundayName()`));
  is('표지·설교·광고 순서도 들어감',await ev(`return ['cover','sermon','ad'].every(k=>INFO.some(x=>x.k===k))`));
  const rows=await ev(`return [...$('hpRows').children].map(li=>li.className+'|'+li.querySelector('.wh b')?.textContent+'|'+li.textContent)`);
  is('빨강: 악보도 보관함도 없는 곡 + "악보·PPT 넣기"',rows.some(r=>r.startsWith('r|아무도 모르는 곡')&&r.includes('악보·PPT 넣기')));
  is('노랑: 이름이 조금 다른 곡 "같은 곡인가요?" [맞음][다른 곡]',rows.some(r=>r.startsWith('y|나의 영혼이 잠잠히')&&r.includes('같은 곡인가요')&&r.includes('맞음')&&r.includes('다른 곡')));
  is('노랑: 내용이 빈 광고',rows.some(r=>r.startsWith('y|광고')&&r.includes('비어 있어요')));
  is('초록은 접혀 있고 "잘된 것 N개 보기"',!rows.some(r=>r.startsWith('g|'))&&rows.some(r=>r.startsWith('more|')&&r.includes('잘된 것')));
  is('노랑: 개역한글로 넣은 본문은 번역본 확인 안내 + 갓피아 (12-23 호감)',rows.some(r=>r.startsWith('y|에베소서 2장 8-10절')&&r.includes('번역본이 맞는지 확인해 주세요')&&r.includes('갓피아')));
  is('요약: "N개 중 4개만 봐 주세요" · 알약 3색',await ev(`return $('hpSumT').textContent.includes('4개만 봐 주세요')&&$('hpPills').querySelectorAll('em').length===3`));
  is('줄마다 그 화면의 작은 그림',await ev(`return $('hpRows').querySelectorAll('canvas').length>=2`));
  if(SHOT)await shot('헬퍼-3-확인.png',S);
  await ev(`[...$('hpRows').querySelectorAll('.more button')][0].click();await W(100);return 1`);
  const rows2=await ev(`return [...$('hpRows').children].map(li=>li.className+'|'+li.textContent)`);
  is('펼치면 초록: PPT·표지·설교',rows2.some(r=>r.startsWith('g|주 은혜 놀라워')&&r.includes('PPT'))&&rows2.filter(r=>r.startsWith('g|')).length>=3);
  is('갓피아 링크는 그 본문 새번역으로 (vol=eph&chap=2&sec=8)',await ev(`const a=[...$('hpRows').querySelectorAll('a')].find(x=>x.textContent.includes('갓피아'));return !!a&&a.href==='https://www.godpia.com/read/reading.asp?ver=saenew&vol=eph&chap=2&sec=8&goSec=saenew_eph_2_8'&&a.target==='_blank'`));
  // 고치기
  await ev(`[...$('hpRows').querySelectorAll('button')].find(b=>b.textContent==='맞음').click();await W(100);return 1`);
  is('[맞음] → 그 줄이 초록으로',await ev(`return ![...$('hpRows').children].some(li=>li.className==='y'&&li.textContent.includes('같은 곡인가요'))`));
  await ev(`const o=HP.res.items.find(o=>o.title==='아무도 모르는 곡');hpFixO=o;const d=new DataTransfer();d.items.add(PF('${GOOD}','새 곡.pptx'));$('hpFix').files=d.files;await $('hpFix').onchange();await W(200);return 1`);
  is('빨간 곡에 PPT를 넣으면 바로 가사가 생김 (주보 곡 이름 그대로)',await ev(`const s=songs[2];return s.status==='done'&&s.result.title==='아무도 모르는 곡'&&![...$('hpRows').children].some(li=>li.className==='r')`));
  is('찬양 자막에도 들어감',await ev(`return $('outText').value.includes('아무도 모르는 곡')`));
  // 넘겨 보기
  await ev(`$('hpPlay').click();await W(300);return 1`);
  is('"처음부터 넘겨 보기" → 헬퍼 위에 큰 화면 1장부터',await ev(`return $('slidebox').classList.contains('on')&&+getComputedStyle($('slidebox')).zIndex>+getComputedStyle($('contibox')).zIndex&&$('sbNum').textContent.startsWith('1 /')`));
  await ev(`$('sbClose').click();await W(200);return 1`);
  is('닫으면 다시 확인 화면',await ev(`return !$('slidebox').classList.contains('on')&&!$('slidebox').classList.contains('hp')&&!$('hpChk').hidden`));
  // 순서 바꾸기
  await ev(`$('hpOrd').click();await W(200);return 1`);
  is('"순서 바꾸기" → 모든 화면이 순서대로 · 손잡이',await ev(`const G=songGroups(),L=$('hpRows').querySelectorAll('li[data-i]');return L.length===G.length&&L[0].querySelector('.grip')&&$('hpOrd').textContent.includes('다 했어요')`));
  const before=await ev(`return songGroups().map(g=>g.title)`);
  await ev(`$('hpRows').querySelector('li[data-i="1"] .grip').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));await W(300);return 1`);
  const after=await ev(`return songGroups().map(g=>g.title)`);
  is(`↓ 키로 옮기면 예배 순서가 바뀜 (${before[1]} ↔ ${before[2]})`,after[1]===before[2]&&after[2]===before[1]&&after.length===before.length);
  is('옮긴 뒤에도 손잡이에 그대로 (다음 자리)',await ev(`return document.activeElement?.closest('li')?.dataset.i==='2'`));
  if(SHOT)await shot('헬퍼-3b-순서.png',S);
  await ev(`$('hpOrd').click();await W(150);return 1`);
  is('"다 했어요" → 평소 확인 줄로',await ev(`return !$('hpRows').classList.contains('ord')&&!$('hpRows').querySelector('li[data-i]')`));
  // 완료 (12-24 호감 4번): 완성 화면 없이 창을 닫고 바로 슬라이드 미리보기, 송출은 그 탭에서만
  is('단추 말이 짧음: 완료 · 확인',await ev(`return $('hpReady').textContent.trim()==='완료'&&HPACT.okay[0]==='확인'&&!document.getElementById('hpDone')`));
  await ev(`HP.t0=Date.now()-7*60000;$('hpReady').click();await W(300);return 1`);
  is('완료 → 헬퍼 창이 닫히고 슬라이드 미리보기 · "완료 · 7분"',await ev(`return !$('contibox').classList.contains('on')&&curPage==='slides'&&$('toast').textContent.includes('완료 · 7분')`));
  is('끝난 일 밑엔 설명 줄 없음 (문제 생긴 일만)',await ev(`return ![...$('hpTasks').querySelectorAll('li.ok small')].length`));
  is('완료(준비됨) 표시가 예배에 저장됨',await ev(`const r=textReady(curS().text);return !!r&&r.min===7&&combinedText().includes('"k":"ready"')`));
    await ev(`closeConti();openStart();await W(200);return 1`);
  is('팀원: 최근 예배 첫 카드에 "준비됨" (12-24: 헬퍼가 홈)',await ev(`closeConti();openStart();await W(200);const f=$('hpRecL').querySelector('li'),r=!!f&&f.textContent.includes('준비됨');closeConti();return r`));
  await ev(`const id=curSess;newSessClick();await W(100);loadSession(id);await W(100);return 1`);
  is('다시 열어도 준비 끝 그대로 · 다른 예배엔 없음',await ev(`return !!SREADY&&!textReady(SESS[0].id===curSess?'':SESS[0].text)`));
  is('복사본에는 준비 끝이 안 따라감',await ev(`return !svStrip(curS().text).includes('"ready"')&&!noReady(curS().text).includes('"ready"')&&noReady(curS().text).includes('주 은혜')`));
  is('팀원이 완료를 누르면 켜 둔 화면에 알림 코드',await ev(`return [...document.scripts].some(s=>s.textContent.includes("완료 · \${rd.by}님"))`));
  // 말씀 탭: 개역한글 넣기 · 갓피아
  await ev(`closeConti();newSessClick();setPage('word');await W(300);$('bBook').value='요한복음';$('bBook').onchange();$('bChap').value='3';$('bChap').onchange();$('bV1').value='16';$('bV1').onchange();await W(200);return 1`);
  is('말씀 탭: 본문을 고르면 "개역한글 넣기" · 갓피아 링크가 그 본문으로',await ev(`return !$('wKrv').hidden&&$('wGp').href.includes('vol=jhn&chap=3&sec=16')`));
  await ev(`$('wKrv').click();await W(800);return 1`);
  is('"개역한글 넣기" → 요 3:16 본문',await ev(`return $('wordText').value.replace(/\\s+/g,' ').includes('하나님이 세상을 이처럼 사랑하사')&&$('wordText').value.includes('요한복음 3장 16절')`));
  // 예배 두 개
  await ev(`SVC=[{name:'1부',items:[{t:'song',title:'주 은혜 놀라워'}]},{name:'2부',items:[{t:'song',title:'주 은혜 놀라워'},{t:'word',book:'시편',ch:23}]}];DELAY=0;openStart();await W(200);await hpAdd([FL(JUBO,'주보.jpg'),PF('${GOOD}','은혜 찬양.pptx')]);hpBuild();return 1`);
  is('주보에 예배가 둘이면 고르는 단추 (1부 · 2부 · 모두)',await until(`!$('hpSvc').hidden&&$('hpSvc').querySelectorAll('button').length===3`,10000));
  if(SHOT)await shot('헬퍼-5-예배고르기.png',S);
  const n0=await ev(`return SESS.length`);
  await ev(`[...$('hpSvc').querySelectorAll('button')].at(-1).click();return 1`);
  is('"모두" → 예배 2개 · 1부가 열림',await until(`HP.stage==='chk'`,10000)&&await ev(`return SESS.length===${n0}+2&&$('docTitle').value.includes('1부')&&SESS.some(c=>c.name.includes('2부')&&c.text.includes('주 은혜'))`));
  is('2부에도 시편 23편 개역한글',await ev(`const c=SESS.find(c=>c.name.includes('2부'));return c.text.replace(/\\s+/g,' ').includes('여호와는 나의 목자시니')`));
  is('확인 화면에 "다른 예배 1개" 안내',await ev(`return $('hpChkH').textContent.includes('다른 예배 1개')`));
  // 만드는 중에 닫아도 계속
  await ev(`SVC=[{name:'',items:[{t:'song',title:'주 은혜 놀라워'}]}];DELAY=1500;closeConti();openStart();await W(100);await hpAdd([FL(JUBO,'주보.jpg')]);hpBuild();await W(200);closeConti();return 1`);
  // 닫으면 위쪽 '저장됨' 왼쪽에 만드는 중 막대와 % (12-06 호감)
  is('창을 닫으면 저장됨 왼쪽에 만드는 중 막대와 %',await until(`!$('hpMini').hidden&&/^\\d+%$/.test($('hpMini').querySelector('.hpmp').textContent)`,3000)&&await ev(`const m=$('hpMini').getBoundingClientRect(),s=$('savedAt').getBoundingClientRect();return m.right<=s.left+1&&s.left-m.right<16&&Math.abs((m.top+m.bottom)-(s.top+s.bottom))<14`));
  if(SHOT)await shot('헬퍼-6-위쪽막대.png',S);
  is('막대를 누르면 진행 창이 다시 열리고 막대는 숨음',await ev(`$('hpMini').click();await W(200);return $('contibox').classList.contains('on')&&HP.stage==='run'&&$('hpMini').hidden`));
  await ev(`closeConti();return 1`);
  is('만드는 중에 닫아도 끝까지 만들고 "…예배가 완성되었어요" + 확인하기',await until(`/주일예배가 완성되었어요/.test($('toast').textContent)&&$('toast').querySelector('.tundo')?.textContent==='확인하기'`,12000));
  is('다 만들면 슬라이드 미리보기로 · 막대는 사라짐',await ev(`return document.querySelector('#ptabs [data-pg=slides]').getAttribute('aria-selected')==='true'&&$('hpMini').hidden`));
  is('완성 문구: 받침 따라 이/가 · 예배 여럿이면 함께',await ev(`return hpDoneMsg(['12월 7일 주일예배 1부'])==='12월 7일 주일예배 1부가 완성되었어요'&&hpDoneMsg(['성탄절 예배','새벽기도회'])==='성탄절 예배 · 새벽기도회가 완성되었어요'&&hpDoneMsg(['추수감사절'])==='추수감사절이 완성되었어요'`));
  await ev(`$('toast').querySelector('.tundo').click();await W(300);return 1`);
  is('"확인하기" → 확인 한 장이 다시 열림',await ev(`return $('contibox').classList.contains('on')&&HP.stage==='chk'&&!$('hpChk').hidden`));
  // 폰으로 찍어 보내기: 조각내 보내고 · 빠진 조각은 다시 받고 · 모아서 헬퍼 칸에
  await ev(`closeConti();openStart();await W(100);HP.items=[];hpTray();
    let drop=1;window.SENT=[];sdCh={send:m=>{SENT.push(m.event);if(m.event==='sd'){if(drop&&m.payload.i===1){drop=0;return;}setTimeout(()=>hpGotPart(m.payload),5);}if(m.event==='sdhi')return;}};
    hpCh={send:m=>{SENT.push(m.event);if(m.event==='sdack')setTimeout(()=>sdAck(m.payload),5);}};sdTo=TAB;
    const big=await new Promise(r=>{const c=document.createElement('canvas');c.width=1600;c.height=1200;const x=c.getContext('2d');for(let i=0;i<4000;i++){x.fillStyle='hsl('+(i*37%360)+',70%,50%)';x.fillRect(Math.random()*1600,Math.random()*1200,30,30);}c.toBlob(r,'image/png');});
    await sdAdd([new File([big],'주보 사진.png',{type:'image/png'})]);return 1`);
  is('폰 사진(PNG도 JPEG로 바꿔) 여러 조각 → 빠진 조각 다시 보내고 → 헬퍼 칸에 "폰"으로',await until(`sdQ[0]&&sdQ[0].st==='ok'&&HP.items.some(x=>x.from==='phone')`,15000)&&await ev(`return SENT.filter(e=>e==='sd').length>=3&&SENT.includes('sdack')&&$('hpTray').textContent.includes('폰')`));
  is('남의 컴퓨터 앞 조각 · 너무 큰 조각 · JPEG 아닌 것은 안 받음',await ev(`const n=HP.items.length;hpGotPart({to:'other',src:'x',id:'a',i:0,n:1,d:'AAAA'});hpGotPart({to:TAB,src:'x',id:'b',i:0,n:1,d:'A'.repeat(60000)});SENT=[];hpGotPart({to:TAB,src:'x',id:'c',i:0,n:1,d:btoa('PNGDATA')});await W(200);return HP.items.length===n`));
  is('폰 화면 글: 연결됨',await ev(`sdName='주일예배';sdUI();return $('sdTo').textContent.includes('연결됐어요')&&$('sdList').children.length===1&&$('sdList').textContent.includes('들어갔어요')`));
  await ev(`HP.items=[];hpTray();sdQ.length=0;$('sdbox').classList.add('on');document.body.classList.add('sdonly');sdUI();await W(100);return 1`);
  is('폰 화면은 사진 찍기만 보임',await ev(`return $('sdbox').offsetHeight>0&&$('contibox').offsetHeight===0&&!!$('sdCam').closest('label').offsetHeight`));
  if(SHOT){await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},S);await z(300);await shot('헬퍼-6-폰.png',S);await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);}
  await ev(`sdCh=null;sdClose();return 1`);
  if(SHOT){await ev(`HP.items=[];hpTray();$('hpComp').scrollIntoView({block:'center'});await W(200);return 1`);await shot('헬퍼-0-빈칸.png',S);
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true},S);await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5},S);await send('Emulation.setEmulatedMedia',{features:[{name:'hover',value:'none'},{name:'pointer',value:'coarse'}]},S);await ev(`await W(300);$('hpZone').scrollIntoView({block:'center'});await W(200);return 1`);await shot('헬퍼-0-폰칸.png',S);
    await send('Emulation.setTouchEmulationEnabled',{enabled:false},S);await send('Emulation.setEmulatedMedia',{features:[]},S);await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);await z(300);
    await ev(`$('hpComp').dispatchEvent(new DragEvent('dragenter',{bubbles:true,cancelable:true,dataTransfer:new DataTransfer()}));await W(300);return 1`);await shot('헬퍼-0-끌기.png',S);
    await ev(`$('hpComp').classList.remove('over');await hpAdd([FL(JUBO,'이번주 주보.jpg'),FL(STAFF,'주 은혜임을.jpg')]);await W(1500);$('hpComp').scrollIntoView({block:'center'});await W(200);return 1`);await shot('헬퍼-0-카드.png',S);await ev(`HP.items=[];hpTray();return 1`);}
  // 넣는 칸 (12-23 시안): 큰 단추 셋 · 끌어오면 칸이 파랗게 · 넣은 것은 칸 안 위쪽 카드, 단추는 작아짐 · 폰에선 '폰으로 찍기'가 바로 카메라
  {const r=await ev(`HP.items=[];hpTray();await W(50);const Z=document.querySelector('.hpzone'),R={};
     R.칸하나=Z.contains($('hpTray'))&&Z.contains($('hpBarIn'))&&$('hpZone').hidden;
     R.옛단추없음=!document.querySelector('[data-hk]')&&!$('hpSug').querySelector('#hpPhoneB,#hpPasteB');
     const c0=getComputedStyle(Z).borderTopColor;$('hpComp').dispatchEvent(new DragEvent('dragenter',{bubbles:true,cancelable:true,dataTransfer:new DataTransfer()}));await W(250);
     R.파랗게=$('hpComp').classList.contains('over')&&getComputedStyle(Z).borderTopColor!==c0;
     $('hpComp').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:new DataTransfer()}));await W(50);R.놓으면=!$('hpComp').classList.contains('over');
     HP.items.push({id:999,kind:'text',name:'콘티 글',text:'주 은혜임을'});hpTray();await W(50);
     R.카드=Z.querySelectorAll('.hptray li').length===1&&$('hpTray').getBoundingClientRect().bottom<=$('hpBarIn').getBoundingClientRect().top+1&&!$('hpGo').disabled;HP.items=[];hpTray();
     let acc='';const pk=$('hpPick'),c=pk.click;pk.click=()=>{acc=pk.accept;};$('hpWayImg').click();const a1=acc;$('hpWayFile').click();pk.click=c;hpPickReset();R.고르기=a1==='image/*'&&/pdf/.test(acc)&&!/image/.test(acc);
     return JSON.stringify(R)`);
   const o=JSON.parse(r),ok=Object.values(o).every(v=>v===true)&&Object.keys(o).length===6;if(!ok)console.log('  ',r);is('넣는 칸: 입력창 하나 · 끌면 파랗게 · 넣은 것은 칸 안 글 줄 위 · 사진/파일 고르기',ok);}
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5},S);await send('Emulation.setEmulatedMedia',{features:[{name:'hover',value:'none'},{name:'pointer',value:'coarse'}]},S);
  is('폰(터치)에선 "폰으로 찍기"가 QR 대신 바로 카메라',await ev(`await W(50);let n=0;const c=$('hpCam'),f=c.click;c.click=()=>n++;$('hpPhoneB').click();c.click=f;return n===1&&$('hpPhone').hidden&&$('hpCam').getAttribute('capture')==='environment'`));
  await send('Emulation.setTouchEmulationEnabled',{enabled:false},S);await send('Emulation.setEmulatedMedia',{features:[]},S);
  // 악보 파트 나누기 (12-07 호감: verse·pre-chorus·chorus·bridge별로 정확히)
  {const r=await ev(`const keep=askJSON;let P='';askJSON=async p=>{P=p;return{title:'곡',sections:[{label:'Verse 1',slides:[['a','b','c','d','e']]},{label:'Pre-Chorus',slides:[['f','g']]},{label:'CHORUS',slides:[['h','i','j']]},{label:'Bridge',slides:[['k']]},{label:'V2',slides:[['l','m']]},{label:'Outro',slides:[['n']]}]}};
     const s={mode:'score',pages:[{blob:STAFF}],title:'',status:'',notes:[]};await convertOne(s,{...FMT,lines:2},true);askJSON=keep;
     return {labels:s.result.sections.map(x=>x.label),slides:s.result.sections.map(x=>x.slides.map(sl=>sl.join('')).join('|')),P}`);
   is('파트 이름을 한 가지로: Verse 1·Pre-Chorus·CHORUS·Bridge·V2·Outro → 1절·프리코러스·후렴·브릿지·2절·엔딩',r.labels.join(',')==='1절,프리코러스,후렴,브릿지,2절,엔딩');
   is('한 화면 줄 수를 넘으면 같은 파트 안에서 고르게 나눔 (5줄→2·2·1, 3줄→2·1) · 파트끼리는 안 섞음',r.slides.join('/')==='ab|cd|e/fg/hi|j/k/lm/n');
   is('AI 요청에 구조 찾기 · 한 화면은 한 파트 안 · 파트 이름 목록',['먼저 곡의 구조','한 화면은 반드시 한 파트 안','Pre-Chorus','"프리코러스"','같은 멜로디·같은 가사'].every(k=>r.P.includes(k)));
   is('지시문: 오선 줄을 따르지 않음 · 쉼표 뒤 첫 가사(못갖춘마디)는 다음 줄 맨 앞 · 줄 끝에 매달리지 않게 · 스스로 확인',/오선 줄\(악보의 한 줄\)을 따르지 않습니다/.test(r.P)&&/쉼표/.test(r.P)&&/다음 줄의 맨 앞/.test(r.P)&&/줄마다 확인/.test(r.P));}
  // 소절 바로잡기 (12-24 호감 '하나님의 부르심': "…없네 내가" / "…이라 하나님의 부르심에는 결코"처럼 다음 소절 첫 말이 앞줄에 매달려 '내가'만 남던 것). 가사는 만든 예시
  {const r=JSON.parse(await ev(`const f={lines:2,maxChars:18},T=(sl,lb='1절')=>carryTails([{label:lb,slides:sl}],f)[0].slides.map(x=>x.join(' / ')).join(' | ');
    const keep=askJSON;askJSON=async()=>({title:'곡',sections:[{label:'1절',slides:[['주님의 사랑은 변함이 없네 내가','이 길을 걷는 것도 주의 은혜라 주님의 사랑은 결코'],['변치 않네 나를 지으신 주님의 신실하심 믿네']]}]});
    const s={mode:'score',pages:[{blob:STAFF}],title:'',status:'',notes:[]};await convertOne(s,{...FMT,lines:2,maxChars:18},false);askJSON=keep;
    return JSON.stringify({
      a:s.result.sections[0].slides.map(x=>x.join(' / ')).join(' | '),
      b:T([['작은 나를 부르신 뜻을 알 수 없지만 오직'],['감사와 순종으로 주의 길을 가리라']]),
      d:T([['오직 믿음으로 주의 길을 가리라 때론 지쳐 쓰러져도 주님'],['날 붙드시니 주의 크신 그 손을 나는 믿으며 살리']]),
      e:T([['주님의 사랑은 변함이 없네','내가'],['이 길을 걷는 것도 주의 은혜라','주님의 사랑은 결코'],['변치 않네','나를 지으신 주님의 신실하심 믿네']]),
      g:T([['때론 지쳐 쓰러져도 주님','날 붙드시니'],['주의 크신 그 손을 나는 믿으며 살리']]),
      h:T([['나의 마음 기쁨 얻어','모든 근심 잊고 보니'],['주님 사랑해요 주님','주님만 바라보네']]),
      i:T([['하늘 높이 계신 주의 크신 사랑으로 결코','변하지 않는 언약을 주셨네']]),
      sc:(()=>{const r={title:'곡',linesUsed:2,charsUsed:18,score:{id:'x',st:[{rows:[{k0:'가',syl:['가']}]}],off:1},sections:[{label:'1절',slides:[['주님의 사랑은 변함이 없네','내가'],['이 길을 걷는 것도 주의 은혜라','주님의 사랑은 결코'],['변치 않네','나를 지으신 주님의 신실하심 믿네']]}]};return packOf(r,{...FMT,lines:2,maxChars:18}).map(x=>x.lines.join(' / ')).join(' | ');})(),
      c:T([['우리 노래 그치지 않네','내가']]).concat(' # ',T([['주를 따르리']])),
      k1:T([['넓고 넓은 바다 같은','주의 사랑 크시네'],['할렐루야','할렐루야 아멘']]),
      w1:T([['주께 나아온 마음은','샘물 가운데 젖었네'],['그 앞에 내가 엎드려 그 사랑 노래함은','내 맘에 울린 노래 중 귀하신 노래 기쁨']]),
      w2:T([['내 모든 정성을','다하여 노래합시다']]),
      w3:T([['주의 뜻은 변함없네 주님의 사랑은','영원히 빛나리']]),
      w4:T([['주님의 손길이','나를 붙드시네'],['구름 타고 오실 때 나팔 소리는','온 땅에 울리리']]),
      w5:T([['근심을 이기게 하여 주신 주 늘 내 곁에 함께 계시네','기쁜 노래 부르세']]),
      k2:T([['내 맘 다해 사랑해요 주님','주님만 바라보네']]),
      k3:JSON.stringify(carryTails([{label:'1절',slides:[['주의 사랑 크시네 내가']]},{label:'후렴',slides:[['주를 따르리']]}],f).map(x=>x.slides))})`));
  const okA=r.a==='주님의 사랑은 변함이 없네 / 내가 이 길을 걷는 것도 주의 은혜라 | 주님의 사랑은 결코 변치 않네 / 나를 지으신 주님의 신실하심 믿네';
  const okB=r.b==='작은 나를 부르신 뜻을 알 수 없지만 / 오직 감사와 순종으로 주의 길을 가리라';
  const okC=r.c==='우리 노래 그치지 않네 / 내가 # 주를 따르리'; // 파트 마지막 줄의 '내가'는 옮길 곳이 없어 그대로
  const okK=r.k1==='넓고 넓은 바다 같은 / 주의 사랑 크시네 | 할렐루야 / 할렐루야 아멘'&&r.k2==='내 맘 다해 사랑해요 주님 / 주님만 바라보네'&&r.k3==='[[["주의 사랑 크시네 내가"]],[["주를 따르리"]]]';
  if(!(okA&&okB&&okC&&okK))console.log('  ',JSON.stringify(r));
  is('AI가 오선 줄대로 읽어 "…없네 내가" / "…이라 …결코"로 줘도 → "…없네" / "내가 …이라" / "…결코 …않네"로 바로잡음 (화면도 다시 묶음)',okA);
  is("긴 줄도 '하여 주신'처럼 한 덩어리인 말 가운데서는 안 끊음 (12-30 진짜 AI 답 250장)",r.w5==='근심을 이기게 하여 주신 주 늘 내 곁에 함께 계시네 / 기쁜 노래 부르세',r.w5);
  is('조사로 끝난 줄도 AI가 맞게 나눴으면 그대로 ("…마음은 / 샘물…"·"…노래함은 / 내 맘에…"·"손길이 / 나를…", 12-28 진짜 AI 답에서 다시 끊던 것)',r.w1==='주께 나아온 마음은 / 샘물 가운데 젖었네 | 그 앞에 내가 엎드려 그 사랑 노래함은 / 내 맘에 울린 노래 중 귀하신 노래 기쁨'&&r.w4==='주님의 손길이 / 나를 붙드시네 | 구름 타고 오실 때 나팔 소리는 / 온 땅에 울리리',JSON.stringify([r.w1,r.w4]));
  is('"정성을 / 다하여…"는 이어 붙이고, 끝난 문장 뒤에 매달린 "주님의 사랑은"은 다음 줄로',r.w2==='내 모든 정성을 다하여 / 노래합시다'&&r.w3==='주의 뜻은 변함없네 / 주님의 사랑은 영원히 빛나리',JSON.stringify([r.w2,r.w3]));
  is('매달린 "오직"은 다음 화면 첫 줄 맨 앞으로',okB);
  is('악보로 읽은 곡(하단 악보 꺼짐)도 오선 줄이 아니라 소절대로 · 이미 읽은 곡도 다시 안 읽고 바로잡힘 (12-24 실제로 안 바뀌던 것)',r.sc==='주님의 사랑은 변함이 없네 / 내가 이 길을 걷는 것도 주의 은혜라 | 주님의 사랑은 결코 변치 않네 / 나를 지으신 주님의 신실하심 믿네');
  is('AI가 줄을 따로 잘라 줘도("…없네" / "내가", "…결코" / "변치 않네") → 소절대로 이음',r.e==='주님의 사랑은 변함이 없네 / 내가 이 길을 걷는 것도 주의 은혜라 | 주님의 사랑은 결코 변치 않네 / 나를 지으신 주님의 신실하심 믿네'&&r.g==='때론 지쳐 쓰러져도 주님 날 붙드시니 / 주의 크신 그 손을 나는 믿으며 살리');
  is('"…기쁨 얻어" / "…잊고 보니" 같은 원래 줄 · "사랑해요 주님" 같은 부르는 말은 안 건드림 · 한 줄에 안 들어가면 "결코"만 다음 줄로',r.h==='나의 마음 기쁨 얻어 / 모든 근심 잊고 보니 | 주님 사랑해요 주님 / 주님만 바라보네'&&r.i==='하늘 높이 계신 주의 크신 사랑으로 / 결코 변하지 않는 언약을 주셨네');
  is('오선 끝에서 잘린 "…쓰러져도 주님" + "날 붙드시니 …" → "…쓰러져도 주님 날 붙드시니" 한 줄로',r.d==='오직 믿음으로 주의 길을 가리라 / 때론 지쳐 쓰러져도 주님 날 붙드시니 | 주의 크신 그 손을 나는 믿으며 살리');
  is('바꾸면 안 되는 것은 그대로: "바다 같은" · "할렐루야" 한 줄 · "사랑해요 주님" · 파트 끝 · 파트 넘어 안 옮김',okC&&okK);}
  // 헬퍼가 첫 화면이자 홈 (12-24 호감 · 클로드 홈처럼): 최근 예배 카드 · 닫으면 미리보기/찬양 · 로고는 헬퍼 · 복제·휴지통
  {const r=await ev(`hpCh=null;/* 앞 '폰으로 찍어 보내기' 시험이 넣은 가짜 연결 */closeConti();if(HP.busy)return '{}';const R={},c=curS(),res0=HP.res;HP.res=null;
     const setTxt=t=>{$('outText').value=t;$('outText').dispatchEvent(new Event('input'));c.results=[];c.verseIn='';saveSession();},t0=$('outText').value;setTxt('');
     R.옛홈없음=!$('wkHome')&&!$('hpPet')&&typeof showHome==='undefined';
     openStart();await W(100);$('contiClose').click();await W(200);R.빈데닫으면찬양=!$('contibox').classList.contains('on')&&curPage==='song';
     setTxt('만복의 근원 하나님\\n온 백성 찬송 드리고');await W(300);
     $('brandHome').click();R.로고딸깍=$('brandHome').querySelector('.mk').classList.contains('tap');await W(300);R.로고는헬퍼=$('contibox').classList.contains('on')&&startMode;
     const L=$('hpRecL'),f=L.querySelector('li');R.최근=!$('hpRec').hidden&&!!f&&f.querySelector('b').textContent===c.name&&L.children.length<=3&&$('hpRecT').textContent==='최근 예배';
     R.단추=!!f&&!!f.querySelector('[data-a=copy]')&&!!f.querySelector('[data-a=del]')&&getComputedStyle(f.querySelector('.hrx')).opacity==='0';
     document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await W(200);R.있는데닫으면미리보기=!$('contibox').classList.contains('on')&&curPage==='slides';
     openStart();await W(100);$('hpRecL').querySelector('.hrc').click();await W(200);R.카드누르면열기=!$('contibox').classList.contains('on')&&curPage==='slides';
     const o=newSessionObj();o.id+='x';o.name='12월 20일 주일예배';o.text='1. 예배의 부름';o.updated=Date.now()+5000;SESS.push(o); /* 앞 시험의 예배들보다 최근으로 */
     const card=()=>[...$('hpRecL').children].find(x=>x.querySelector('b').textContent===o.name);
     openStart();await W(150);R.시각=!!card()&&card().querySelector('small').textContent==='방금'&&hpAgo(Date.now()-120000)==='2분 전'&&hpAgo(Date.now()-86400000*2)==='2일 전';
     const n0=SESS.length;card().querySelector('[data-a=copy]').click();await W(300);R.복제=SESS.length===n0+1&&curS().id!==o.id&&curS().id!==c.id&&curPage==='song'&&!$('contibox').classList.contains('on');
     o.updated=Date.now();openStart();await W(150);card().querySelector('[data-a=del]').click();await W(300);R.휴지통=!SESS.some(x=>x.id===o.id)&&TRASH.some(x=>x.id===o.id)&&!card();
     closeConti();saveSession();loadSession(c.id);
     homeOrHelper();await W(150);R.열면헬퍼=$('contibox').classList.contains('on')&&startMode;closeConti();setTxt(t0);HP.res=res0;
     return JSON.stringify(R)`);
   const o=JSON.parse(r),ok=Object.keys(o).length===12&&Object.values(o).every(v=>v===true);if(!ok)console.log('  ',r);is('헬퍼가 홈: 옛 홈 없음 · 닫으면 찬양/미리보기 · 로고 딸깍→헬퍼 · 최근 예배 카드(누르면 열기·n일 전·복제·휴지통) · 열면 헬퍼',ok);}
  // 횟수는 다 썼을 때만 (12-23 호감) · 교회 정보 창 사용량은 그대로
  {const r=await ev(`const k=AIQ;AIQ={left:42,limit:0,month:0,free:12,paid:30};aiDraw();await W(30);const R={};const v=e=>!e.hidden;
     R.남았으면숨김=$('meAi').hidden&&[...document.querySelectorAll('.aileft')].every(e=>e.hidden);
     AIQ={left:0,limit:0,month:0,free:0,paid:0};aiDraw();await W(30);R.다쓰면보임=!$('meAi').hidden&&$('meAi').textContent==='AI를 다 썼어요'&&[...document.querySelectorAll('.aimore')].some(v);
     AIQ=k;aiDraw();return JSON.stringify(R)`);
   const o=JSON.parse(r),ok=o.남았으면숨김&&o.다쓰면보임;if(!ok)console.log('  ',r);is('AI 남은 횟수는 다 썼을 때만 보임',ok);}
  // 슬라이드가 한 장씩 쌓임: 악보만 넣으면 곡이 끝나자마자 마지막 단계가 다시 그려도, 장들이 한꺼번에 뜨지 않고 차례로 (12-24 호감 "한장씩 안 쌓이는데?")
  {const r=JSON.parse(await ev(`closeConti();openStart();await W(300);HP.items=[];hpTray();const keep=askJSON;
    askJSON=async()=>{await W(400);return{title:'차례 시험곡',sections:[{label:'1절',slides:[['가','나'],['다','라']]},{label:'후렴',slides:[['마','바'],['사','아']]},{label:'2절',slides:[['자','차']]}]};};
    await hpAdd([FL(STAFF,'차례.jpg')],undefined,'score');hpBuild();const t0=Date.now();let first=null;
    const op=()=>[...$('hpSeq').querySelectorAll('canvas')].map(c=>+getComputedStyle(c.closest('.sl')).opacity);
    while(Date.now()-t0<8000){const o=op();if(o.length>=5){first=o;break;}await W(20);}
    await W(120);const mid=op();let n=0;while(HP.stage!=='chk'&&n++<200)await W(50);askJSON=keep;
    return JSON.stringify({first,mid,chk:HP.stage==='chk'})`));
  const hid=a=>(a||[]).filter(x=>x<.5).length;
  if(!(r.first&&hid(r.first)>=3&&hid(r.mid)>=1&&r.chk))console.log('  ',JSON.stringify(r));
  is('악보만 넣어도 곡 슬라이드가 한 장씩 차례로 생김 (한꺼번에 아님) · 다 나오면 확인 화면',!!r.first&&hid(r.first)>=3&&hid(r.mid)>=1&&r.chk);}
  is('스크립트 오류 없음',!errs.length);if(errs.length)console.log(errs.slice(0,3));
}catch(e){bad++;console.log('멈춤',e.stack);await z(3000);}
console.log(`통과 ${ok} · 실패 ${bad}`);ch.kill();srv.close();await z(500);fs.rmSync(tmp,{recursive:true,force:true});process.exit(bad?1:0);
