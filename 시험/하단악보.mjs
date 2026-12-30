// 하단 악보 시험: node 시험/하단악보.mjs  (1분 안팎. 크롬만 있으면 돼요, 서버에는 안 붙어요)
// 악보 사진 → 오선 줄 자르기 · 음절 자리 · 오선 줄 단위로 장 나누기(한 줄/두 줄) · 슬라이드 아래 띠(가사 글꼴) ·
// 가사가 띠에 안 겹침 · 옮기기·크기 · 음절 고치기 창 · 곡 띠 빼기·되돌리기 · 가사만 넣은 곡은 그대로 (2026-12-12 호감)
// 12-14 둘째: 음표 머리에 맞춰 음절 · 망가진 줄 되살리기
// 12-14: 장을 어떻게 나눠도 띠가 그 장 가사를 따라감 · 이은 줄이 있으면 띠 상자를 옆으로 넓힘
// 12-12 셋째: 곡 안 띠 글씨 한 크기 · 문구와 간격 2.5%
// 12-12 둘째: 띠 윗변 잘린 흔적 지우기 · 음절 겹침 없음 · 늘 슬라이드 글꼴 · 아래 문구 위로 · 끈 곡은 보통 자리 · 범위 '이 곡 전체'
// 악보 그림은 시험이 직접 그려요 (실제 악보는 저작권 때문에 저장소에 안 둬요)
import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOT=process.env.SHOT,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-score-')),z=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(q.url.startsWith('/config.js'))return r.end('window.HOGAM_CONFIG={SUPABASE_URL:"https://example.invalid",SUPABASE_ANON_KEY:"x"};');
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end();}
  r.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/index.html`;
const ch=spawn(CHROME,[...(process.env.HEAD?[]:['--headless=new']),'--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--window-size=1440,900','about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0,wait={},errs=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}
  if(d.method==='Runtime.exceptionThrown'){const t=d.params.exceptionDetails;errs.push(t.exception?.description||t.text);}
  if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')errs.push(d.params.args.map(a=>a.value??a.description).join(' '));
  if(d.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true},d.sessionId);};
const send=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++n,t=setTimeout(()=>{delete wait[id];j(new Error('60초 동안 답 없음: '+method));},60000);wait[id]=d=>{clearTimeout(t);r(d);};ws.send(JSON.stringify({id,method,params,sessionId}));});
const pages=async()=>(await send('Target.getTargets')).result.targetInfos.filter(t=>t.type==='page');
const S=(await send('Target.attachToTarget',{targetId:(await pages())[0].targetId,flatten:true})).result.sessionId;
for(const m of ['Runtime.enable','Page.enable'])await send(m,{},S);await send('Emulation.setFocusEmulationEnabled',{enabled:true},S);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${e}})()`,awaitPromise:true,returnByValue:true,userGesture:true},S);if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval');return r.result?.result?.value;};
const until=async(e,ms=40000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(`return !!(${e})`).catch(()=>0))return true;await z(150);}return false;};
const mouse=(type,x,y,c=1)=>send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:c},S);
const drag=async(x,y,dx,dy)=>{await mouse('mousePressed',x,y);for(let i=1;i<=8;i++){await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+dx*i/8,y:y+dy*i/8,button:'left',buttons:1},S);await z(25);}await mouse('mouseReleased',x+dx,y+dy);await z(200);};
const click=async(x,y)=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);await z(150);};
const shot=async f=>{if(SHOT)fs.writeFileSync(path.join(SHOT,f),Buffer.from((await send('Page.captureScreenshot',{format:'png'},S)).result.data,'base64'));};
let ok=0,bad=0;const is=(name,v,why='')=>{v?ok++:bad++;console.log(v?'통과':'실패',name,!v&&why?'— '+why:'');};
// 시험 악보: 오선 4줄 · 줄마다 코드·음표·가사 (음절 자리 X를 알고 있어요)
const ROWS=['주님의사랑넘치네','내맘에기쁨가득해','할렐루야찬양해','영원히주를노래해'];
try{
  await send('Page.navigate',{url:base},S);await z(2500);await ev(`sessionStorage.setItem('cj_church','test-church')`);
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof convertOne==='function'&&LOOK`);await z(1500);
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},S);
  await ev(`$('gate').classList.remove('on');saveToLib=async()=>{};window.W=ms=>new Promise(r=>setTimeout(r,ms));
    window.ROWS=${JSON.stringify(ROWS)};window.XS=[];
    const c=document.createElement('canvas');c.width=1400;c.height=1100;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1400,1100);x.fillStyle='#111';x.strokeStyle='#111';
    // 둘째 오선은 흐린 회색·반 픽셀에 걸친 가는 선 (실제 악보에서 한 줄을 놓쳤던 것, 12-12)
    ROWS.forEach((t,s)=>{const y0=120+s*250;x.lineWidth=s===1?1:2;x.strokeStyle=s===1?'#8a8a8a':'#111';for(let l=0;l<5;l++){const yy=y0+l*12;x.beginPath();x.moveTo(60,yy);x.lineTo(1340,yy);x.stroke();}x.strokeStyle='#111';
      x.font='bold 26px serif';x.fillText('C',150,y0-28);x.fillText('G/B',600,y0-28);
      const syl=[...t],xs=syl.map((_,j)=>170+j*(1100/syl.length));XS.push(xs);
      xs.forEach((cx,j)=>{x.beginPath();x.ellipse(cx,y0+18+(j%4)*6,8,6,-.4,0,7);x.fill();x.fillRect(cx+7,y0-20+(j%4)*6,2,38);});
      x.font='600 30px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';x.textAlign='center';x.textBaseline='middle';const ly=y0+48+(s===0?70:40);syl.forEach((ch,j)=>x.fillText(ch,xs[j],ly));
      x.fillText('-',xs[1]+60,ly);
      // 첫 오선: 덧줄로 오선에 이어진 낮은 음표 무리 (가사로 잘못 잡혀 음표가 잘리고 음절이 어긋났던 것, 12-12 '아무것도 두려워 말라')
      if(s===0)for(let i=0;i<24;i++){const cx=120+i*50,cy=y0+48+6+(i%4)*7;x.beginPath();x.ellipse(cx,cy,9,6,-.4,0,7);x.fill();x.fillRect(cx-14,y0+48,28,2);x.fillRect(cx+7,y0+48-30,2,cy-y0-18);}
      // 둘째 오선: 윗변에 살짝 걸친 1번 괄호 (괄호·'1.'이 지워졌던 것, 12-12)
      if(s===1){x.lineWidth=2;x.beginPath();x.moveTo(1000,y0-48);x.lineTo(1000,y0-62);x.lineTo(1300,y0-62);x.stroke();x.font='bold 18px serif';x.textAlign='left';x.fillText('1.',1006,y0-50);x.textAlign='center';x.font='600 30px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';}x.textAlign='left';
      if(s===2){x.lineWidth=3;x.beginPath();x.moveTo(900,y0-75);x.lineTo(900,y0-47);x.stroke();x.lineWidth=2;}});
    window.SC=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));
    window.LAST='';window.ANS={title:'시험 찬양',sections:[{label:'1절',slides:[['주님의 사랑 넘치네','내 맘에 기쁨 가득해']]},{label:'후렴',slides:[['할렐루야 찬양해','영원히 주를 노래해']]},{label:'후렴',slides:[['할렐루야 찬양해','영원히 주를 노래해']]}],staves:ROWS.map(r=>[r]),notes:[]};
    askJSON=async p=>{LAST=p;return JSON.parse(JSON.stringify(ANS));};
    LOOK.song.scPer=1;songs.length=0;$('outText').value='';results=[];setPage('song');await W(300);return 1`);

  // 1. AI 요청: 악보일 때만 staves
  await ev(`window.S1=newSong({mode:'score',pages:[{blob:SC,url:URL.createObjectURL(SC)}]});songs.push(S1);await convertOne(S1,FMT,true);window.OFF0=S1.result&&S1.result.score&&S1.result.score.off;if(S1.result&&S1.result.score)delete S1.result.score.off;return 1`);
  is('새로 읽은 곡은 하단 악보가 꺼져 있음 (12-16 호감 기본 끔)',await ev(`return OFF0===1`));
  is('악보 읽기 요청에 staves(오선 줄마다 음절)가 들어감',await ev(`return LAST.includes('"staves"')&&LAST.includes('하단 악보용')`));
  const sc1=await ev(`const s=S1.result&&S1.result.score;return s?{n:s.st.length,ok:s.st.map(S=>S.rows.map(R=>R.ok)),cells:s.st.map(S=>S.rows[0].cells),notes:S1.notes,cy:s.st.map(S=>S.cy)}:{notes:S1.notes}`);
  is(`오선 4줄을 찾고 줄마다 가사 음절 자리를 맞춤 (${JSON.stringify(sc1.ok)})`,sc1.n===4&&sc1.ok.every(r=>r[0]),JSON.stringify(sc1));
  const xs=await ev(`return XS`);let worst=0;
  if(sc1.cells)sc1.cells.forEach((cs,s)=>cs.forEach((c,j)=>{const want=(xs[s][j]-54)/(1346-54);worst=Math.max(worst,Math.abs(c-want));}));
  is(`음절 자리가 음표 아래 (가장 많이 어긋난 곳 ${(worst*100).toFixed(1)}%)`,worst<.02);
  // 둘째 띠: 윗변에 걸친 1번 괄호가 지워지지 않음 (괄호 세로선 x=1000 → 띠 안 946 근처)
  const volta=await ev(`const u=await mediaKv('readonly',s=>s.get('sc:'+S1.result.score.id+'.1')),im=new Image();im.src=u;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);
    const h=Math.round(c.height*.3),d=x.getImageData(930,0,40,h).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]<120)n++;return n`);
  is(`윗변에 걸친 1번 괄호가 남음 (어두운 점 ${volta})`,volta>30);
  // 첫 띠: 음표 무리를 가사로 잡으면 띠가 음표 무리에서 끝나 진짜 가사가 빠져요 (높이/너비 옛 코드 0.11 · 가사까지 들어가면 0.14 넘음)
  const low=await ev(`const S=S1.result.score.st[0];return{ar:S.ar,cy:S.cy,a:S.rows[0].a}`);
  is(`오선에 이어진 낮은 음표는 가사로 안 잡음 (띠 높이 ${low.ar} · 자른 곳 ${low.cy} · 가사 시작 ${low.a})`,low.ar>.13&&low.a>low.cy&&low.a-low.cy<.05);
  is('띠 그림을 이 컴퓨터에 저장',await ev(`const id=S1.result.score.id;return (await mediaKv('readonly',s=>s.get('sc:'+id+'.0')))?.startsWith('data:image/jpeg')`));

  // 2. 찬양 자막에 넣기: 오선 줄 하나 = 한 장 (후렴 반복도 그대로)
  await ev(`S1.status='done';renderSongs();orderChanged(true);setPage('slides');await W(600);return 1`);
  const one=await ev(`const g=songGroups().find(g=>g.type==='song');return g.items.map(s=>s.lines.join('/'))`);
  is(`한 줄: 오선 줄마다 한 장 · 6장 · 큰 가사는 늘 두 줄 (${one.length}장: ${one.join(' | ')})`,one.length===6&&one.every(x=>x.split('/').length===2)&&one[0]==='주님의 사랑/넘치네'&&one[2].replace('/',' ')==='할렐루야 찬양해'&&one[5].replace('/',' ')==='영원히 주를 노래해');
  const lay=async i=>ev(`const g=songGroups().find(g=>g.type==='song'),s=g.items[${i}],cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const l=drawScreen(cv,s,g.songIdx||0),r=l.regions.find(q=>q.k==='score'),t=l.texts.find(t=>t.kind==='lyrics');
    const hit=scoreRowsOf(s).map(e=>e.s);let dark=0,white=0;if(r){const d=cv.getContext('2d').getImageData(r.x,r.y,r.w,r.h).data;for(let i=0;i<d.length;i+=4){const v=(d[i]+d[i+1]+d[i+2])/3;if(v<90)dark++;if(v>235)white++;}}
    const ti=l.texts.find(t=>t.kind==='title');return{r,hit,fs:t&&t.size,lb:t&&t.y0+t.lh*t.lines.length,cy:t&&t.y0+t.lh*t.lines.length/2,ly:t&&t.y0,ty:ti&&ti.y0,nl:t&&t.lines.length,dark,white,n:r?r.w*r.h:0}`);
  await ev(`await scoreReady();return 1`);
  const a0=await lay(0),a3=await lay(3);
  is('1장에 띠가 1째 오선, 4장(반복 후렴)에 4째 오선',JSON.stringify(a0.hit)==='[0]'&&JSON.stringify(a3.hit)==='[3]',JSON.stringify([a0.hit,a3.hit]));
  // 한 곡 안에서는 장마다 박스 크기·오선 높이가 같음 (첫 오선은 낮은 음표가 있어 혼자 깊어요, 12-12 호감)
  const same=await ev(`const g=songGroups().find(g=>g.type==='song');return g.items.map(s=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const l=drawScreen(cv,s,g.songIdx||0),r=l.regions.find(q=>q.k==='score');if(!r)return null;
    const x0=Math.round(r.x+r.w*.1),w=Math.round(r.w*.8),d=cv.getContext('2d').getImageData(x0,Math.round(r.y),w,Math.round(r.h)).data;let line=-1;for(let y=0;y<Math.round(r.h)&&line<0;y++){let m=0;for(let i=0;i<w;i++)if(d[(y*w+i)*4]<200)m++;if(m/w>.6)line=y;}return[Math.round(r.y),Math.round(r.h),line];})`);
  is(`한 곡 안 장마다 박스 크기·자리 같음 · 오선 높이 같음 (${JSON.stringify(same)})`,same.every(v=>v&&v[0]===same[0][0]&&v[1]===same[0][1]&&v[2]>0&&Math.abs(v[2]-same[0][2])<=1));
  is('띠가 그려짐 (흰 바탕 + 음표·가사 글자)',a0.r&&a0.white/a0.n>.5&&a0.dark>800,JSON.stringify({w:a0.white/a0.n,d:a0.dark}));
  is('큰 가사가 띠에 안 겹침',a0.lb<a0.r.y,`가사 끝 ${a0.lb} · 띠 ${a0.r&&a0.r.y}`);
  is(`띠가 있는 곡은 큰 가사가 화면 정중앙 (가운데 ${Math.round(a0.cy)} / 540)`,Math.abs(a0.cy-540)<2);
  is('띠 가사는 슬라이드 가사 글꼴로 씀',await ev(`const g=songGroups().find(g=>g.type==='song'),s=g.items[0],cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const seen=[];const x=cv.getContext('2d'),f0=x.fillText.bind(x);x.fillText=function(t,...a){seen.push([t,this.font]);return f0(t,...a);};drawScreen(cv,s,g.songIdx||0);const m=seen.find(q=>q[0]==='주');return !!m&&m[1].includes(LOOK.song.font)`));

  // 2-1. 잘린 흔적: 셋째 띠 윗변에 걸친 조각은 지우고, 코드 이름(C)은 남음
  const edge=await ev(`const u=await mediaKv('readonly',s=>s.get('sc:'+results[0].score.id+'.2')),im=new Image();im.src=u;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);
    const d=x.getImageData(0,0,c.width,Math.round(c.height*.45)).data,W=c.width;let frag=0,chord=0;for(let y=0;y<Math.round(c.height*.45);y++)for(let i=0;i<W;i++){const v=d[(y*W+i)*4];if(v<120){if(Math.abs(i-846)<8&&y<20)frag++;if(Math.abs(i-96)<20)chord++;}}return{frag,chord}`);
  is(`띠 윗변에 걸린 윗줄 조각은 지움 · 코드 이름은 남음 (${JSON.stringify(edge)})`,edge.frag===0&&edge.chord>20);
  // 전에 만든 띠 그림(조각이 남은 것)도 불러올 때 지움
  const old=await ev(`const c=document.createElement('canvas');c.width=600;c.height=160;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,600,160);x.fillStyle='#111';x.fillRect(300,0,3,14);x.font='bold 24px serif';x.fillText('C',80,40);for(let l=0;l<5;l++)x.fillRect(10,60+l*10,580,2);
    const im=new Image();im.src=c.toDataURL('image/png');await im.decode();const o=scClean(im),d=o.getContext('2d').getImageData(0,0,600,50).data;let frag=0,chord=0;for(let y=0;y<50;y++)for(let i=0;i<600;i++){if(d[(y*600+i)*4]<120){if(i>=298&&i<=305)frag++;if(i>=75&&i<=105)chord++;}}return{frag,chord}`);
  is(`전에 만든 띠도 불러올 때 윗변 조각을 지움 (${JSON.stringify(old)})`,old.frag===0&&old.chord>20);
  // 2-2. 음절이 몰려도 안 겹침 · 자리를 못 믿는 줄(ok:false)도 슬라이드 글꼴
  const fit=await ev(`const R=results[0].score.st[0].rows[0],keep=JSON.stringify(R);R.cells=R.cells.map((c,j)=>.3+j*.02);R.ok=false;scIdx=null;
    const g=songGroups().find(g=>g.type==='song'),cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const seen=[];const x=cv.getContext('2d'),f0=x.fillText.bind(x);
    x.fillText=function(t,X,...a){if(R.syl.includes(t)&&parseFloat(this.font.match(/([0-9.]+)px/)[1])<70)seen.push({t,X,w:this.measureText(t).width,f:this.font});return f0(t,X,...a);};drawScreen(cv,g.items[0],g.songIdx||0);
    Object.assign(R,JSON.parse(keep));scIdx=null;let gap=1e9;for(let j=1;j<seen.length;j++)gap=Math.min(gap,seen[j].X-seen[j].w/2-(seen[j-1].X+seen[j-1].w/2));return{n:seen.length,gap,font:seen[0]&&seen[0].f.includes(LOOK.song.font)}`);
  is(`음절이 몰려도 글자끼리 안 닿음 · 자리를 못 믿는 줄도 슬라이드 글꼴 (${JSON.stringify(fit)})`,fit.n===8&&fit.gap>0&&fit.font);
  // 2-2b. 한 곡의 띠 글씨는 한 크기: 한 줄이 빽빽하면 다른 줄도 그 크기로 (12-12 '후렴 크기로 통일')
  const uni=await ev(`const g=songGroups().find(g=>g.type==='song'),sz=()=>[0,1].map(i=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;let f=null;const x=cv.getContext('2d'),f0=x.fillText.bind(x);x.fillText=function(t,...a){const z=parseFloat(this.font.match(/([0-9.]+)px/)[1]);if(z<70&&'주님의사랑넘치네내맘에기쁨가득해'.includes(t)&&t.length===1)f=z;return f0(t,...a);};drawScreen(cv,g.items[i],g.songIdx||0);return f;});
    const a=sz(),R=results[0].score.st[0].rows[0],keep=JSON.stringify(R);R.cells=R.cells.map((c,j)=>.3+j*.015);scIdx=null;const b=sz();Object.assign(R,JSON.parse(keep));scIdx=null;return{a,b}`);
  is(`한 곡의 띠 글씨는 한 크기 · 빽빽한 줄이 있으면 모두 그 크기로 (${JSON.stringify(uni)})`,uni.a[0]&&Math.abs(uni.a[0]-uni.a[1])<.01&&uni.b[0]<uni.a[0]-1&&Math.abs(uni.b[0]-uni.b[1])<.01);
  // 2-2c. 가사를 고쳐도 악보 줄과 안 끊김 (12-12 호감 '가사를 수정하면 악보와 안 맞아'): 글자를 바꾸면 띠 음절도 바뀜 · 음절을 넣으면 '음절 확인' · 고친 가사로 채우기
  const ed=await ev(`const g=songGroups().find(g=>g.type==='song'),s0=g.items[0],mk=l=>({...s0,lines:l}),cv=document.createElement('canvas');cv.width=1920;cv.height=1080;
    const said=sc=>{const seen=[];const x=cv.getContext('2d'),f0=x.fillText.bind(x);x.fillText=function(t,...a){if(parseFloat(this.font.match(/([0-9.]+)px/)[1])<70)seen.push(t);return f0(t,...a);};drawScreen(cv,sc,g.songIdx||0);x.fillText=f0;return seen.join('');};
    const sub=mk(['주님의 사람','넘치네']),ins=mk(['주님의 크신 사랑','넘치네']);
    const sec=JSON.stringify(results[0].sections);results[0].sections[0].slides[0][0]=results[0].sections[0].slides[0][0].replace('사랑','사람');const pk=scorePack(results[0],FMT).map(x=>x.lines.join('/'));results[0].sections=JSON.parse(sec);
    return{subHit:scoreRowsOf(sub).map(e=>e.s),subTxt:said(sub),subBad:scBad(sub),insHit:scoreRowsOf(ins).map(e=>e.s),insBad:scBad(ins),pk}`);
  is(`한 글자 고치면 같은 악보 줄 · 띠 음절도 고친 글자 (${JSON.stringify([ed.subHit,ed.subTxt,ed.subBad])})`,JSON.stringify(ed.subHit)==='[0]'&&ed.subTxt.includes('주님의사람넘치네')&&!ed.subBad);
  is(`음절을 넣으면 같은 악보 줄 · '음절 확인' (${JSON.stringify([ed.insHit,ed.insBad])})`,JSON.stringify(ed.insHit)==='[0]'&&ed.insBad);
  is(`고친 가사로 장을 다시 나눠도 장 수·나눔 그대로 (${ed.pk.length}장: ${ed.pk[0]})`,ed.pk.length===6&&ed.pk[0]==='주님의 사람/넘치네');
  const fill=await ev(`const g=songGroups().find(g=>g.type==='song'),ins={...g.items[0],lines:['주님의 크신 사랑','넘치네']},R=results[0].score.st[0].rows[0],keep=JSON.stringify(R);
    scoreEdit(ins);await W(300);const b=document.querySelector('#scDlgList [data-fill]');if(!b){$('scDlg').close();return{b:false};}b.click();await W(200);const out={b:true,syl:R.syl.join(''),n:R.cells.length,asc:R.cells.every((c,j)=>!j||c>R.cells[j-1]),bad:scBad(ins)};
    $('scDlg').close();Object.assign(R,JSON.parse(keep));scChanged();return out`);
  is(`'고친 가사로 채우기'로 띠 음절이 고친 가사가 되고 경고가 사라짐 (${JSON.stringify(fill)})`,fill.b&&fill.syl==='주님의크신사랑넘치네'&&fill.n===10&&fill.asc&&!fill.bad);
  // 2-3. 아래 문구가 있으면 띠는 그 위
  const ft=await ev(`LOOK.song.footer='호감교회 주일예배';LOOK.song.footerOn=true;const g=songGroups().find(g=>g.type==='song'),cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const l=drawScreen(cv,g.items[0],g.songIdx||0),r=l.regions.find(q=>q.k==='score');LOOK.song.footer='';return{bot:r&&r.y+r.h,top:l.footer&&l.footer.y-l.footer.st.fs*.6}`);
  is(`아래 문구가 있으면 띠가 문구 위에서 끝남 (띠 끝 ${Math.round(ft.bot)} · 문구 위 ${Math.round(ft.top)})`,ft.bot&&ft.top&&ft.bot<ft.top);

  // 3. 두 줄: 장 수 절반 · 큰 가사 크기 그대로 · 안 겹침
  await ev(`const g=songGroups().find(g=>g.type==='song'),d=scorePane(g.items[0]);document.body.appendChild(d);d.querySelector('[data-per="2"]').click();d.remove();await W(400);return 1`);
  const two=await ev(`const g=songGroups().find(g=>g.type==='song');return g.items.map(s=>s.lines.join('/'))`);
  is(`두 줄: 3장, 장마다 오선 두 줄 (${two.join(' | ')})`,two.length===3&&two[0]==='주님의 사랑 넘치네/내 맘에 기쁨 가득해');
  const b0=await lay(0);
  is('두 줄: 띠에 오선 두 줄',JSON.stringify(b0.hit)==='[0,1]',JSON.stringify(b0.hit));
  is(`두 줄에서도 큰 가사 크기 그대로 (${a0.fs} → ${b0.fs})`,a0.fs===b0.fs);
  is(`한 줄·두 줄 모두 큰 가사 두 줄 · 제목과 가사 자리 그대로 (가사 ${a0.ly}→${b0.ly} · 제목 ${a0.ty}→${b0.ty})`,a0.nl===2&&b0.nl===2&&Math.abs(a0.ly-b0.ly)<.5&&Math.abs(a0.ty-b0.ty)<.5);
  is('두 줄: 큰 가사가 띠에 안 겹침',b0.lb<b0.r.y,`가사 끝 ${b0.lb} · 띠 ${b0.r&&b0.r.y}`);
  // 찬양 자막 글을 되읽어도(syncEdits) AI 파트가 안 바뀜 (12-12 사파리에서 '1절 1장 + 후렴 5장'으로 덮어써졌던 것)
  const secs0=await ev(`return JSON.stringify(results[0].sections.map(x=>x.label))`);
  await ev(`syncEdits();return 1`);
  is('두 줄 글을 되읽어도 곡 파트 그대로',await ev(`return JSON.stringify(results[0].sections.map(x=>x.label))`)===secs0,await ev(`return JSON.stringify(results[0].sections)`));
  // 띠를 크게 키워 둬도 두 줄에서 가사와 안 겹침 (띠가 줄어요)
  await ev(`LOOK.song.score_w=95;return 1`);const big2=await lay(0);await ev(`delete LOOK.song.score_w;return 1`);
  is(`띠를 95%로 키워도 두 줄에서 가사와 안 겹침 (가사 끝 ${Math.round(big2.lb)} · 띠 ${big2.r&&Math.round(big2.r.y)})`,big2.r&&big2.lb<big2.r.y);
  await ev(`LOOK.song.scPer=1;scoreRebuild();await W(300);syncEdits();return 1`);
  const back=await ev(`const g=songGroups().find(g=>g.type==='song');return g.items.map(s=>s.lines.length)`);
  is(`한 줄로 돌아오면 다시 6장 · 장마다 두 줄 (${back})`,back.length===6&&back.every(n=>n===2));

  // 4. 편집기: 크게 보기에서 띠를 끌어 옮기기 · 모서리로 크기
  await ev(`const all=songGroups().flatMap(g=>g.items);openSlide(all.findIndex(s=>s.type==='song'));await W(700);return 1`);
  const big=async()=>ev(`const b=bigCv.getBoundingClientRect(),r=sbLay.regions.find(q=>q.k==='score'),z=b.width/bigCv.width;return r?{x:b.left+r.x*z,y:b.top+r.y*z,w:r.w*z,h:r.h*z}:null`);
  let r0=await big();await shot('score-big.png');
  is('크게 보기에 띠가 있음',!!r0);
  await click(r0.x+r0.w/2,r0.y+r0.h/2);
  is('띠를 누르면 골라짐 (하단 악보)',await ev(`return !!(ED&&ED.keys[0]==='score')&&[...document.querySelectorAll('.edfr em')].some(e=>e.textContent==='하단 악보')`));
  await drag(r0.x+r0.w/2,r0.y+r0.h/2,-80,-40);let r1=await big();
  is('띠 끌어서 옮기기',Math.abs(r1.x-r0.x+80)<4&&Math.abs(r1.y-r0.y+40)<4,JSON.stringify([r0,r1]));
  is('옮긴 자리는 찬양 모양에 저장 (모든 찬양에 같이)',await ev(`return Math.abs(LOOK.song.ox_q_score)>1&&Math.abs(LOOK.song.oy_q_score)>1`));
  const hd=await ev(`const i=document.querySelector('.edfr i[data-h="se"]');if(!i)return null;const b=i.getBoundingClientRect();return{x:b.left+b.width/2,y:b.top+b.height/2}`);
  if(hd){await drag(hd.x,hd.y,-150,0);}const r2=await big();
  is('모서리를 끌면 띠 크기가 바뀜 (비율 그대로)',!!hd&&r2.w<r1.w-100&&Math.abs(r2.h/r2.w-r1.h/r1.w)<.02,JSON.stringify([r1,r2]));

  // 5. 두 번 누르면 음절 고치기 창: 누르면 글자, 끌면 자리
  await z(700);r0=await big(); // 끌기 직후 0.4초는 누르기를 무시해요 (edDragEnd)
  await mouse('mousePressed',r0.x+r0.w/2,r0.y+r0.h/2,1);await mouse('mouseReleased',r0.x+r0.w/2,r0.y+r0.h/2,1);await mouse('mousePressed',r0.x+r0.w/2,r0.y+r0.h/2,2);await mouse('mouseReleased',r0.x+r0.w/2,r0.y+r0.h/2,2);await z(500);
  is('두 번 누르면 음절 고치기 창이 열림',await ev(`return $('scDlg').open&&$('scDlgList').querySelectorAll('.scrow2 span').length===8&&$('scDlgNote').textContent.includes('저작권')`),await ev(`return JSON.stringify({open:$('scDlg').open,n:$('scDlgList').querySelectorAll('.scrow2 span').length,html:$('scDlgList').innerHTML.slice(0,300),ed:ED&&ED.keys,sbe:sbEditK})`));
  await shot('score-dlg.png');
  const sp=await ev(`const s=$('scDlgList').querySelectorAll('.scrow2 span')[2].getBoundingClientRect();return{x:s.left+s.width/2,y:s.top+s.height/2}`);
  await click(sp.x,sp.y);await send('Input.insertText',{text:'게'},S);await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13},S);await z(300);
  is('음절 글자 고치기 → 곡에 저장',await ev(`return results[0].score.st[0].rows[0].syl[2]==='게'`),await ev(`return results[0].score.st[0].rows[0].syl.join('')`));
  const c0=await ev(`return results[0].score.st[0].rows[0].cells[4]`);
  const sp2=await ev(`const s=$('scDlgList').querySelectorAll('.scrow2 span')[4].getBoundingClientRect();return{x:s.left+s.width/2,y:s.top+s.height/2}`);await drag(sp2.x,sp2.y,40,0);
  const c1=await ev(`return results[0].score.st[0].rows[0].cells[4]`);
  is('음절 옆으로 끌어 자리 옮기기',c1>c0+.02,`${c0} → ${c1}`);
  is('고친 음절이 슬라이드에도 나옴 (글자로 다시 맞춘 장도 그대로)',await ev(`const g=songGroups().find(g=>g.type==='song');return scoreRowsOf(g.items[0]).length===1`));
  await ev(`$('scDlgOk').click();return 1`);
  is('완료 단추로 창 닫힘',await ev(`return !$('scDlg').open`));
  await ev(`$('slidebox').classList.contains('on')&&closeSlide?.();return 1`).catch(()=>{});

  // 6. 이 곡 띠 빼기 → 보통 장 나눔으로, 되돌리기
  await ev(`const g=songGroups().find(g=>g.type==='song'),d=scorePane(g.items[0]);document.body.appendChild(d);d.querySelector('[data-a="off"]').click();d.remove();await W(300);return 1`);
  const off=await ev(`const g=songGroups().find(g=>g.type==='song');return{n:g.items.length,s:g.items.some(s=>scoreRowsOf(s).length)}`);
  is(`띠를 빼면 띠가 사라지고 원래 장 나눔 (${off.n}장)`,!off.s&&off.n===3);
  await ev(`$('toast').querySelector('button').click();await W(300);return 1`);
  is('되돌리기로 띠가 돌아옴',await ev(`const g=songGroups().find(g=>g.type==='song');return g.items.length===6&&!!scoreRowsOf(g.items[0]).length`));

  // 6-2. 찬양 칸의 곡 카드 '하단 악보' 토글: 끄면 띠 빠짐(이 곡 글만 다시) · 켜면 돌아옴
  await ev(`setPage('song');await W(300);return 1`);
  is('곡 카드에 하단 악보 토글 (켜짐)',await ev(`const i=document.querySelector('#setlist [data-sc]');return !!i&&i.checked&&!!i.closest('.scsw')`));
  await ev(`const i=document.querySelector('#setlist [data-sc]');i.click();await W(300);return 1`);
  await ev(`setPage('slides');await W(200);return 1`);const off0=await lay(0);await ev(`setPage('song');await W(200);return 1`);
  const want=540+1080*((await ev(`return +LOOK.song.posY||50`))/100-.5);
  is(`띠를 끈 곡은 다른 찬양과 같은 자리 (가사 가운데 ${Math.round(off0.cy)} · 보통 ${Math.round(want)})`,!off0.r&&Math.abs(off0.cy-want)<2);
  is('토글을 끄면 이 곡 띠가 빠짐',await ev(`const g=songGroups().find(g=>g.type==='song');return results[0].score.off===1&&g.items.length===3&&!g.items.some(s=>scoreRowsOf(s).length)`));
  await ev(`document.querySelector('#setlist [data-sc]').click();await W(300);return 1`);
  is('다시 켜면 돌아옴',await ev(`const g=songGroups().find(g=>g.type==='song');return !results[0].score.off&&g.items.length===6&&!!scoreRowsOf(g.items[0]).length`));
  // 띠를 뺀 악보 곡: 오선 줄이 아니라 AI가 나눈 소절대로 (12-24 호감: 12-12 '오선 한 줄 = 한 줄'을 바꿈)
  const offPack=await ev(`const st=['무엇이변치않아내소망이되며','무엇이한결같아내삶을품으리','그누가날만족케해내영이쉬며','그누굴기다려내영이기쁘리','십자가십자가그그늘아래내소망이있네','십자가십자가그그늘아래내생명이있네'].map(k=>({rows:[{k0:k,syl:[...k]}]}));
    const song={title:'무엇이 변치 않아',linesUsed:2,charsUsed:FMT.maxChars,score:{id:'x',st,off:1},sections:[{label:'1절',slides:[['무엇이 변치 않아','내 소망이 되며'],['무엇이 한결같아','내 삶을 품으리'],['그 누가 날 만족케 해','내 영이 쉬며'],['그 누굴 기다려','내 영이 기쁘리']]},{label:'후렴',slides:[['십자가 십자가 그 그늘 아래','내 소망이 있네'],['십자가 십자가 그 그늘 아래','내 생명이 있네']]}]};
    return packOf(song,ffmt(song,FMT)).map(x=>x.lines.join('/'))`);
  is(`띠를 빼면 오선 줄이 아니라 소절대로 (${offPack.join(' | ')})`,offPack.join(' | ')==='무엇이 변치 않아/내 소망이 되며 | 무엇이 한결같아/내 삶을 품으리 | 그 누가 날 만족케 해/내 영이 쉬며 | 그 누굴 기다려/내 영이 기쁘리 | 십자가 십자가 그 그늘 아래/내 소망이 있네 | 십자가 십자가 그 그늘 아래/내 생명이 있네');
  // 새로고침 뒤처럼 찬양 칸 곡과 슬라이드 곡이 다른 사본일 때도 토글이 먹음 (12-12 사파리에서 안 바뀌던 것)
  await ev(`results=JSON.parse(JSON.stringify(results));store.set('results',results);scIdx=null;return 1`);
  await ev(`document.querySelector('#setlist [data-sc]').click();await W(300);return 1`);
  is('새로고침 뒤에도 토글을 끄면 3장으로 다시 나눔',await ev(`const g=songGroups().find(g=>g.type==='song');return g.items.length===3&&!g.items.some(s=>scoreRowsOf(s).length)&&songs[0].result.score===results[0].score`),await ev(`return songGroups().find(g=>g.type==='song').items.length`));
  await ev(`document.querySelector('#setlist [data-sc]').click();await W(300);return 1`);
  is('새로고침 뒤에도 다시 켜면 6장',await ev(`const g=songGroups().find(g=>g.type==='song');return g.items.length===6&&!!scoreRowsOf(g.items[0]).length`));

  // 6-3. 바꿀 범위 '이 곡 전체': 이 곡 모든 장만 · 장이 다시 나뉘어도 따라감 · '모든 찬양'으로 바꾸면 곡 설정은 지워짐
  await ev(`setPage('slides');await W(300);return 1`);
  const ly=async(i,fake)=>ev(`const g=songGroups().find(g=>g.type==='song');let s=g.items[${i}];if(${!!fake})s={...s,ovKey:'s:다른 곡:0',title:'다른 곡',songKey:'다른 곡'};const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const l=drawScreen(cv,s,g.songIdx||0),t=l.texts.find(t=>t.kind==='lyrics');return t?t.y0:null`);
  const p0=[await ly(0),await ly(3),await ly(0,1)];
  const labs=await ev(`const g=songGroups().find(g=>g.type==='song');lookTab='song';lookSlideKey=g.items[0].ovKey;lookScope='song';buildLookUI();return [...document.querySelectorAll('.lkscope [data-sc]')].map(b=>b.textContent+(b.getAttribute('aria-checked')==='true'?'*':''))`);
  is(`범위 단추: 이 장만 · 이 곡 전체 · 모든 찬양 (${labs.join(' / ')})`,labs.join('/')==='이 장만/이 곡 전체*/모든 찬양');
  await ev(`const g=songGroups().find(g=>g.type==='song');edPut(g.items[0],'oy_q_lyrics',-5);return 1`);
  const p1=[await ly(0),await ly(3),await ly(0,1)];
  is(`이 곡 전체: 이 곡 1장·4장 가사가 같이 올라가고 다른 곡은 그대로 (${p0.map(Math.round)} → ${p1.map(Math.round)})`,Math.abs(p1[0]-p0[0]+54)<1&&Math.abs(p1[1]-p0[1]+54)<1&&Math.abs(p1[2]-p0[2])<.5&&await ev(`return !LOOK.song.oy_q_lyrics`));
  await ev(`LOOK.song.scPer=2;scoreRebuild();await W(300);LOOK.song.scPer=1;scoreRebuild();await W(300);return 1`);
  const p2=await ly(5);
  is(`장을 다시 나눠도 이 곡 설정은 그대로 (6장 가사 ${Math.round(p2)})`,Math.abs(p2-p1[0])<1&&await ev(`return Object.keys(SLIDE_OV).some(k=>k.endsWith(':*')&&SLIDE_OV[k].oy_q_lyrics===-5)`));
  await ev(`const g=songGroups().find(g=>g.type==='song');lookSlideKey=g.items[0].ovKey;lookScope='slide';edPut(g.items[0],'oy_q_lyrics',-10);return 1`);
  const p3=[await ly(0),await ly(3)];
  is(`이 장만: 이 곡 전체 위에 이 장만 더 바뀜 (${p3.map(Math.round)})`,Math.abs(p3[0]-p0[0]+108)<1&&Math.abs(p3[1]-p1[1])<.5);
  await ev(`const g=songGroups().find(g=>g.type==='song');lookScope='all';edPut(g.items[0],'size',LOOK.song.size);lookScope='song';edPut(g.items[0],'size',6);lookScope='all';edPut(g.items[0],'size',5);return 1`);
  is(`모든 찬양으로 바꾸면 이 곡만 따로 둔 같은 설정은 지워짐`,await ev(`return LOOK.song.size===5&&!Object.keys(SLIDE_OV).some(k=>SLIDE_OV[k].size!==undefined)`));
  await ev(`for(const k of Object.keys(SLIDE_OV))if(k.startsWith('s:'))delete SLIDE_OV[k];lookSlideKey=null;lookScope='all';return 1`);
  await ev(`setPage('slides');await W(300);return 1`);
  // 7. 줄 수가 안 맞으면 띠 없이 가사만 + 메모 · 가사 붙여 넣기는 staves 없음
  await ev(`ANS.staves=ANS.staves.slice(0,3);window.S2=newSong({mode:'score',pages:[{blob:SC,url:URL.createObjectURL(SC)}]});await convertOne(S2,FMT,true);ANS.staves=ROWS.map(r=>[r]);return 1`);
  is('오선 줄 수가 다르면 띠 없이 가사만 넣고 알려 줌',await ev(`return !S2.result.score&&S2.notes.some(n=>n.includes('하단 악보'))`));
  await ev(`window.S3=newSong({mode:'text',text:'주님의 사랑 넘치네\\n내 맘에 기쁨 가득해'});await convertOne(S3,FMT,true);return 1`);
  is('가사 붙여 넣기에는 staves를 안 물음 · 띠 없음',await ev(`return !LAST.includes('"staves"')&&!S3.result.score`));

  // 9. 악보 줄이 파트에 걸침 (12-12 호감 '파트 구분이 정확하게, 악보가 좀 길어지더라도' — '주님만이' 혼자 한 장 · 다음 줄을 억지로 끌어오던 것)
  //    오선 2째 줄 = 1절 끝 '나의 구주 예수님' + 후렴 첫머리 '할렐루야'(짧은 조각), 그 사이 마디줄. 2절은 같은 가락(가사 2째 줄), 후렴 반복
  await ev(`LOOK.song.scPer=1;window.XR=[['아침마다새노래로주님앞에나아가네','저녁마다감사함으로주님앞에엎드리네'],['온맘다해찬양하리나의구주예수님할렐루야','두손들어경배하리나의왕되신주'],['영원토록주를높이리주의사랑노래하리'],['기쁨으로주를따르리']];window.BAR=15;
    const c=document.createElement('canvas');c.width=1400;c.height=1150;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1400,1150);x.fillStyle=x.strokeStyle='#111';window.XP=[];
    XR.forEach((rows,s)=>{const y0=130+s*260,n=Math.max(...rows.map(r=>r.length)),xs=[...Array(n)].map((_,j)=>130+j*(1180/n)+(s===1&&j>=BAR?14:0));XP.push(xs);x.lineWidth=2;
      for(let l=0;l<5;l++){x.beginPath();x.moveTo(60,y0+l*12);x.lineTo(1340,y0+l*12);x.stroke();}
      x.font='bold 26px serif';x.fillText('C',140,y0-28);x.fillText('G',700,y0-28);
      if(s===1){const bx=(xs[BAR-1]+xs[BAR])/2;x.beginPath();x.moveTo(bx,y0);x.lineTo(bx,y0+48);x.stroke();window.BX=(bx-54)/(1346-54);}
      xs.forEach((cx,j)=>{x.beginPath();x.ellipse(cx,y0+18+(j%4)*6,7,5,-.4,0,7);x.fill();x.fillRect(cx+6,y0-20+(j%4)*6,2,38);});
      x.font='600 26px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';x.textAlign='center';x.textBaseline='middle';rows.forEach((r,ri)=>[...r].forEach((ch,j)=>x.fillText(ch,xs[j],y0+48+40+ri*36)));x.textAlign='left';});
    const blob=await new Promise(r=>c.toBlob(r,'image/png'));
    ANS={title:'파트 시험 찬양',sections:[{label:'1절',slides:[['아침마다 새 노래로','주님 앞에 나아가네'],['온 맘 다해 찬양하리','나의 구주 예수님']]},{label:'후렴',slides:[['할렐루야 영원토록 주를 높이리','주의 사랑 노래하리'],['기쁨으로 주를 따르리']]},
      {label:'2절',slides:[['저녁마다 감사함으로','주님 앞에 엎드리네'],['두 손 들어 경배하리','나의 왕 되신 주']]},{label:'후렴',slides:[['할렐루야 영원토록 주를 높이리','주의 사랑 노래하리'],['기쁨으로 주를 따르리']]}],staves:XR};
    window.S9=newSong({mode:'score',pages:[{blob,url:URL.createObjectURL(blob)}]});songs.push(S9);await convertOne(S9,FMT,true);if(!S9.result.score)return JSON.stringify(S9.notes);delete S9.result.score.off;
    S9.status='done';renderSongs();orderChanged(true);setPage('slides');await W(600);await scoreReady();await W(300);return 1`);
  const G9=`songGroups().find(g=>g.type==='song'&&/파트 시험/.test(g.title))`;
  const pk9=await ev(`const g=${G9};return g.items.map(s=>({l:s.lines.join('/'),p:scoreRowsOf(s).map(e=>e.s+':'+e.j0+'-'+e.j1+'@'+e.line),bad:scBad(s)}))`);
  const want9=[['아침마다 새 노래로/주님 앞에 나아가네','0:0-16@0'],['온 맘 다해 찬양하리/나의 구주 예수님','1:0-15@0'],['할렐루야 영원토록 주를 높이리/주의 사랑 노래하리','1:15-19@0,2:0-17@0'],['기쁨으로/주를 따르리','3:0-9@0'],
    ['저녁마다 감사함으로/주님 앞에 엎드리네','0:0-17@0'],['두 손 들어 경배하리/나의 왕 되신 주','1:0-14@0'],['할렐루야 영원토록 주를 높이리/주의 사랑 노래하리','1:15-19@0,2:0-17@0'],['기쁨으로/주를 따르리','3:0-9@0']];
  is(`파트에 걸친 줄: 장마다 파트 안 가사 · 맞는 조각 (${pk9.map(x=>x.l+' ['+x.p+']').join(' | ')})`,pk9.length===8&&want9.every(([l,p],i)=>pk9[i].l===l&&pk9[i].p.join(',')===p));
  // 오선 줄 끝과 소절 끝이 어긋난 파트 (12-28 122장 '…이리와서 베들레헴 / 성안에…'): 장은 소절 끝에서만, 악보도 그 자리에서 잘라 이음. 오선과 소절이 맞으면 오선 한 줄 = 한 장. 가사는 만든 예시
  const ph=await ev(`const mk=(st,sl)=>({title:'소절',score:{id:'ph',st:st.map(k=>({ar:.2,cy:.5,rows:[{k0:k,syl:[...k],cells:[...k].map((_,j)=>.1+.85*j/(k.length-1))}]}))},sections:[{label:'1절',slides:sl}]}),P=r=>scorePlan(r).flat.map(x=>x.lines.join('/')+' ['+x.strip.map(l=>l.map(p=>p.s+':'+p.j0+'-'+p.j1).join('+')).join('|')+']').join(' ');
    return{a:P(mk(['새벽별맑은하늘에빛나니온세상','모두깨어기뻐하네저들판에'],[['새벽별 맑은 하늘에 빛나니','온 세상 모두 깨어 기뻐하네'],['저 들판에']])),b:P(mk(['맑은물흐르는곳에푸른풀돋네','높은산바라보며노래하리라'],[['맑은 물 흐르는 곳에','푸른 풀 돋네'],['높은 산 바라보며','노래하리라']])),h:[scHalf('내 짐을 맡으신 주 이름 노래합시다'),scHalf('맘 문 다 열어놓고 네 이웃을 맞이하라')].map(x=>x.join('/')).join(' ')}`);
  is('오선 끝과 소절 끝이 어긋나면 장을 소절 끝에서 나누고 악보를 이어 붙임',ph.a==='새벽별 맑은 하늘에/빛나니 [0:0-11] 온 세상 모두 깨어 기뻐하네/저 들판에 [0:11-14+1:0-12]',ph.a);
  is('오선과 소절이 맞는 곡은 오선 한 줄 = 한 장 그대로',ph.b==='맑은 물 흐르는 곳에/푸른 풀 돋네 [0:0-13] 높은 산 바라보며/노래하리라 [1:0-12]',ph.b);
  is('한 줄을 둘로 나눌 때 "주 / 이름"·"네 / 이웃을"로 안 끊음',ph.h==='내 짐을 맡으신/주 이름 노래합시다 맘 문 다 열어놓고/네 이웃을 맞이하라',ph.h);
  is('파트에 걸친 줄: 어느 장도 음절 경고 없음',pk9.every(x=>!x.bad),JSON.stringify(pk9.map(x=>x.bad)));
  // 띠 아래 작은 가사 = 그 장 큰 가사 (글자 하나하나 같은 순서)
  const said9=await ev(`const g=${G9};return g.items.map(s=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const seen=[];const x=cv.getContext('2d'),f0=x.fillText.bind(x);
    x.fillText=function(t,...a){if(parseFloat(this.font.match(/([0-9.]+)px/)[1])<60&&t.length===1)seen.push(t);return f0(t,...a);};drawScreen(cv,s,g.songIdx||0);return [seen.join(''),scKey(s.lines.join(''))];})`);
  // (작은 글씨로 그린 글자 = 띠 가사 + 뒤에 곡 제목. 앞부분이 큰 가사와 같아야 해요)
  is(`띠 아래 가사가 장마다 큰 가사와 같음 (${said9.map(x=>x[0]).join(' | ')})`,said9.every(([a,b])=>a.replace(/파트 ?시험 ?찬양$/,'').replace(/\s/g,'')===b),JSON.stringify(said9));
  // 자른 자리: 1절 끝 조각은 마디줄에서 끝나고, 후렴 조각은 마디줄에서 시작
  const cut9=await ev(`const g=${G9},R=S9.result.score.st[1].rows[0];return{bar:BX,cut:scCut(S9.result,1,R,15),bars:(scoreImg(S9.result.score.id,1)||{})._bars}`);
  is(`파트 경계는 마디줄에서 자름 (마디줄 ${cut9.bar.toFixed(3)} · 자른 곳 ${cut9.cut.toFixed(3)} · 찾은 마디줄 ${JSON.stringify(cut9.bars)})`,Math.abs(cut9.cut-cut9.bar)<.006);
  // 박스·오선: 조각 둘을 이어 붙인 장도 박스 크기·자리 같고 오선 첫 줄 높이 같음
  const box9=await ev(`const g=${G9};return g.items.map(s=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const l=drawScreen(cv,s,g.songIdx||0),r=l.regions.find(q=>q.k==='score');if(!r)return null;
    const S=scoreLay(1920,1080,s,null);return[Math.round(r.y),Math.round(r.h),Math.round(S.Y+S.pad*.45+S.lead+S.box.A*S.iw)];})`);
  is(`조각을 이어 붙인 장도 박스 크기·자리 · 오선 높이 같음 (${JSON.stringify(box9)})`,box9.every(v=>v&&v[0]===box9[0][0]&&v[1]===box9[0][1]&&v[2]===box9[0][2]));
  // 후렴 첫 장은 두 조각을 옆으로 이어 붙여 한 줄 (그림 두 번 그림: 오선 2째 줄 뒷부분 + 3째 줄)
  const draw9=await ev(`const g=${G9},s=g.items[2],cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const x=cv.getContext('2d'),d0=x.drawImage.bind(x),seen=[];x.drawImage=function(im,...a){if(a.length===8)seen.push([Math.round(a[0]/im.width*1000),Math.round(a[2]/im.width*1000),Math.round(a[4])]);return d0(im,...a);};drawScreen(cv,s,g.songIdx||0);return seen`);
  // 자리표·조표는 첫 조각에만 (12-14 호감): 첫 조각은 줄 가운데서 시작하니 오선 맨 앞(0~cf)을 떼어 앞에 붙이고, 둘째 조각은 cf부터 · 조각 사이 회색 구분선 없음
  const cf9=await ev(`return [1,2].map(i=>Math.round(scClef(S9.result,i)*1000))`);
  is(`후렴 첫 장 띠: 자리표 + 2째 줄 뒷조각 + 3째 줄(자리표 뺌)을 틈 없이 옆으로 (자리표 끝 ${cf9} · ${JSON.stringify(draw9)})`,cf9.every(v=>v>40&&v<200)&&draw9.length===3&&draw9[0][0]===0&&Math.abs(draw9[0][1]-cf9[0])<=1&&draw9[1][0]>500&&Math.abs(draw9[2][0]-cf9[1])<=1&&Math.abs(draw9[2][0]+draw9[2][1]-1000)<=1&&draw9[1][2]>draw9[0][2]&&draw9[2][2]>draw9[1][2]);
  const div9=await ev(`const g=${G9},s=g.items[2],cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const x=cv.getContext('2d'),f0=x.fillRect.bind(x),seen=[];x.fillRect=function(...a){if(this.fillStyle==='rgba(0, 0, 0, 0.18)')seen.push(a);return f0(...a);};drawScreen(cv,s,g.songIdx||0);return seen.length`);
  is(`조각 사이 회색 구분선 없음 (${div9})`,div9===0);
  if(process.env.SHOT9){const u=await ev(`const g=${G9},s=g.items[2],cv=document.createElement('canvas');cv.width=1920;cv.height=1080;drawScreen(cv,s,g.songIdx||0);return cv.toDataURL('image/png')`);(await import('fs')).writeFileSync(process.env.SHOT9,Buffer.from(u.split(',')[1],'base64'));}
  // 한 장에 두 줄: 파트를 넘지 않고, 후렴 장은 띠 두 줄 (첫 줄은 조각 둘)
  await ev(`LOOK.song.scPer=2;scoreRebuild();await W(400);return 1`);
  const two9=await ev(`const g=${G9};return g.items.map(s=>({l:s.lines.join('/'),p:scoreRowsOf(s).map(e=>e.s+':'+e.j0+'-'+e.j1+'@'+e.line).join(',')}))`);
  is(`한 장에 두 줄: 파트 안에서만 묶음 (${two9.map(x=>x.l+' ['+x.p+']').join(' | ')})`,two9.length===4&&two9[0].l==='아침마다 새 노래로 주님 앞에 나아가네/온 맘 다해 찬양하리 나의 구주 예수님'&&two9[1].l==='할렐루야 영원토록 주를 높이리 주의 사랑 노래하리/기쁨으로 주를 따르리'&&two9[1].p==='1:15-19@0,2:0-17@0,3:0-9@1');
  await ev(`LOOK.song.scPer=1;scoreRebuild();await W(400);return 1`);
  // 띠를 끈 곡: 조각마다 한 줄, 파트를 넘지 않음
  const off9=await ev(`const r=S9.result;r.score.off=1;const o=packOf(r,FMT).map(x=>x.label+':'+x.lines.join('/'));delete r.score.off;return o`);
  is(`띠를 끈 곡도 파트를 넘지 않음 (${off9.join(' | ')})`,off9.every(t=>!/^1절.*할렐루야/.test(t)&&!/^후렴.*예수님/.test(t))&&off9.some(t=>t.startsWith('후렴:할렐루야')));
  // 가사 고치기: 후렴 첫 장 한 글자(높이리→높이네) → 같은 조각 · 띠 글자도 바뀜 / 음절 넣기 → 경고 → 고친 가사로 채우기
  const ed9=await ev(`const r=S9.result,keep=JSON.stringify(r.sections),Rk=JSON.stringify(r.score.st[2].rows[0]);r.sections[1].slides[0][0]='할렐루야 영원토록 주를 높이네';r.sections[3].slides[0][0]='할렐루야 영원토록 주를 높이네';scoreRebuild(r);await W(300);
    const g=${G9},s=g.items[2],a={l:s.lines.join('/'),p:scoreRowsOf(s).map(e=>e.s+':'+e.j0+'-'+e.j1).join(','),bad:scBad(s)};
    const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const seen=[];const x=cv.getContext('2d'),f0=x.fillText.bind(x);x.fillText=function(t,...q){if(parseFloat(this.font.match(/([0-9.]+)px/)[1])<60&&t.length===1)seen.push(t);return f0(t,...q);};drawScreen(cv,s,g.songIdx||0);a.said=seen.join('');
    r.sections[1].slides[0][0]='할렐루야 영원히 영원토록 주를 높이네';scoreRebuild(r);await W(300);const g2=${G9},s2=g2.items[2];a.l2=s2.lines.join('/');a.bad2=scBad(s2);
    scoreEdit(s2);await W(300);const b=[...document.querySelectorAll('#scDlgList [data-fill]')];a.fills=b.length;if(b[0])b[0].click();await W(200);$('scDlg').close();const g3=${G9};a.bad3=scBad(g3.items[2]);
    r.sections=JSON.parse(keep);Object.assign(r.score.st[2].rows[0],JSON.parse(Rk));scChanged();scoreRebuild(r);await W(300);return a`);
  is(`후렴 한 글자 고치기: 같은 조각 · 경고 없음 · 띠 글자 고침 (${JSON.stringify(ed9)})`,ed9.p==='1:15-19,2:0-17'&&!ed9.bad&&ed9.said.replace(/파트 ?시험 ?찬양$/,'').replace(/\s/g,'')==='할렐루야영원토록주를높이네주의사랑노래하리');
  is(`후렴에 음절 넣기: 장 그대로 · 경고 → 고친 가사로 채우면 경고 사라짐`,ed9.l2.startsWith('할렐루야 영원히 영원토록')&&ed9.bad2&&ed9.fills===1&&!ed9.bad3,JSON.stringify(ed9));
  // 못갖춘마디 (12-15 호감 '나의 등 뒤에서'): 오선 끝 음 '나'가 다음 줄 '의 인생…'의 첫 글자 → 낱말이 두 장으로 갈리면 안 돼요.
  //    '나'와 그 음표가 다음 장으로 넘어가요 (띠는 앞 오선 끝 조각 + 다음 오선)
  await ev(`LOOK.song.scPer=1;const XR=[['나의등뒤에서나를도우시는주나'],['의인생길에서지치고곤하여매'],['일처럼주저앉고싶을때']];
    const c=document.createElement('canvas');c.width=1400;c.height=900;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1400,900);x.fillStyle=x.strokeStyle='#111';
    XR.forEach((rows,s)=>{const y0=130+s*260,n=rows[0].length,xs=[...Array(n)].map((_,j)=>130+j*(1180/n));x.lineWidth=2;
      for(let l=0;l<5;l++){x.beginPath();x.moveTo(60,y0+l*12);x.lineTo(1340,y0+l*12);x.stroke();}
      xs.forEach((cx,j)=>{x.beginPath();x.ellipse(cx,y0+18+(j%4)*6,7,5,-.4,0,7);x.fill();x.fillRect(cx+6,y0-20+(j%4)*6,2,38);});
      x.font='600 26px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';x.textAlign='center';x.textBaseline='middle';[...rows[0]].forEach((ch,j)=>x.fillText(ch,xs[j],y0+88));x.textAlign='left';});
    const blob=await new Promise(r=>c.toBlob(r,'image/png'));
    ANS={title:'못갖춘마디 시험',sections:[{label:'1절',slides:[['나의 등 뒤에서 나를 도우시는 주','나의 인생 길에서 지치고 곤하여'],['매일처럼 주저앉고 싶을 때']]}],staves:XR};
    window.S12=newSong({mode:'score',pages:[{blob,url:URL.createObjectURL(blob)}]});songs.push(S12);await convertOne(S12,FMT,true);if(!S12.result.score)return JSON.stringify(S12.notes);delete S12.result.score.off;
    S12.status='done';renderSongs();orderChanged(true);setPage('slides');await W(600);await scoreReady();await W(300);return 1`);
  const G12=`songGroups().find(g=>g.type==='song'&&/못갖춘마디/.test(g.title))`;
  const pk12=await ev(`const g=${G12};return g.items.map(s=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const seen=[];const x=cv.getContext('2d'),f0=x.fillText.bind(x);
    x.fillText=function(t,...a){if(parseFloat(this.font.match(/([0-9.]+)px/)[1])<60&&t.length===1)seen.push(t);return f0(t,...a);};drawScreen(cv,s,g.songIdx||0);
    return {l:s.lines.join('/'),p:scoreRowsOf(s).map(e=>e.s+':'+e.j0+'-'+e.j1).join(','),bad:scBad(s),said:seen.join('').replace(/못갖춘마디 ?시험$/,'').replace(/\s/g,'')===scKey(s.lines.join('')),seen:seen.join('')};})`);
  const want12=[['나의 등 뒤에서/나를 도우시는 주','0:0-13'],['나의 인생 길에서/지치고 곤하여','0:13-14,1:0-12'],['매일처럼/주저앉고 싶을 때','1:12-13,2:0-10']];
  is(`못갖춘마디: 줄 끝 음 '나'·'매'는 다음 장 첫 낱말로 · 음표도 같이 (${pk12.map(x=>x.l+' ['+x.p+']').join(' | ')})`,pk12.length===3&&want12.every(([l,p],i)=>pk12[i].l===l&&pk12[i].p===p));
  if(SHOT)for(const i of [1,2]){const d=await ev(`const g=${G12},cv=document.createElement('canvas');cv.width=1920;cv.height=1080;drawScreen(cv,g.items[${i}],g.songIdx||0);return cv.toDataURL('image/png')`);fs.writeFileSync(path.join(SHOT,'못갖춘-'+i+'.png'),Buffer.from(d.split(',')[1],'base64'));}
  is('못갖춘마디: 음절 경고 없음 · 띠 작은 가사 = 큰 가사',pk12.every(x=>!x.bad&&x.said),JSON.stringify(pk12));
  is('파트 시험 뒤 콘솔 오류 없음',!errs.length,errs.join(' | '));
  // 넓어진 띠는 옮겨 둔 자리여도 화면 밖으로 안 나감 (12-14: 앞에서 왼쪽으로 옮겨 둔 띠가 넓어지며 잘렸던 것)
  const in9=await ev(`const g=songGroups().find(g=>g.type==='song'&&/파트 시험/.test(g.title)),o=LOOK.song.ox_q_score;LOOK.song.ox_q_score=-400;const r=g.items.map(s=>{const z=scoreLay(1920,1080,s,null);return[Math.round(z.X),Math.round(z.X+z.sw)];});LOOK.song.ox_q_score=o;return r`);
  is(`넓어진 띠를 왼쪽 끝으로 옮겨도 화면 안 (${JSON.stringify(in9[0])})`,in9.every(([a,b])=>a>=0&&b<=1920));
  // 10. 장을 어떻게 나눠도 띠가 그 장 가사를 따라감 (12-14 호감 '찬양 자막에서 수정했더니 악보가 사라졌어')
  //     곡 데이터·옛 장 나눔은 실제 예배 그대로 (오선 4째 줄 = 1절 끝 '생명의 주' + 후렴 첫머리 '주님만이 소망이요'). 열어도 글은 안 바뀜
  const R10={"title": "예수 열방의 소망", "sections": [{"label": "1절", "slides": [["예수 열방의 소망", "예수 우리의 위로자"], ["주는 온 땅의", "영원한 소망"], ["예수 열방의 소망", "예수 우리의 위로자"], ["주는 온 땅의", "영원한 소망"], ["우리 위해 죽으시고", "다시 사신 생명의 주"]]}, {"label": "후렴", "slides": [["주님만이 소망이요", "변함없는 반석이라", "주님만이 온 세상을 비추시네"], ["또 죽음에서 부활하신", "우리 구주 평강의 왕"], ["주를 믿는 모든 자의 소망 되신", "주를 믿네"]]}], "score": {"id": "smxk5qw32u6to", "st": [{"ar": 0.1479, "cy": 0.8, "y0": 0.2881, "rows": [{"a": 0.8095, "b": 0.9857, "k0": "예수열방의소망예수우리의위로자", "ok": true, "syl": ["예", "수", "열", "방", "의", "소", "망", "예", "수", "우", "리", "의", "위", "로", "자"], "cells": [0.1673, 0.2056, 0.2958, 0.3285, 0.3613, 0.3989, 0.4634, 0.5933, 0.6313, 0.7236, 0.7581, 0.7926, 0.831, 0.9014, 0.9655]}]}, {"ar": 0.1437, "cy": 0.7941, "y0": 0.3211, "rows": [{"a": 0.8039, "b": 0.9853, "k0": "주는온땅의영원한소망", "ok": true, "syl": ["주", "는", "온", "땅", "의", "영", "원", "한", "소", "망"], "cells": [0.1919, 0.2394, 0.3437, 0.3835, 0.4676, 0.5049, 0.606, 0.6423, 0.7356, 0.7764]}]}, {"ar": 0.1366, "cy": 0.7887, "y0": 0.3634, "rows": [{"a": 0.799, "b": 0.9845, "k0": "우리위해죽으시고다시사신", "ok": true, "syl": ["우", "리", "위", "해", "죽", "으", "시", "고", "다", "시", "사", "신"], "cells": [0.2176, 0.256, 0.357, 0.3926, 0.4845, 0.5254, 0.6236, 0.6585, 0.7493, 0.7873, 0.8838, 0.9158]}]}, {"ar": 0.1275, "cy": 0.7735, "y0": 0.3315, "rows": [{"a": 0.7845, "b": 0.9834, "k0": "생명의주주님만이소망이요", "ok": true, "syl": ["생", "명", "의", "주", "주", "님", "만", "이", "소", "망", "이", "요"], "cells": [0.0831, 0.125, 0.2243, 0.2616, 0.4835, 0.519, 0.5539, 0.5923, 0.7518, 0.7877, 0.8239, 0.8648]}]}, {"ar": 0.1289, "cy": 0.7705, "y0": 0.3279, "rows": [{"a": 0.7814, "b": 0.9836, "k0": "변함없는반석이라주님만이온세상을", "ok": true, "syl": ["변", "함", "없", "는", "반", "석", "이", "라", "주", "님", "만", "이", "온", "세", "상", "을"], "cells": [0.0827, 0.1218, 0.1606, 0.2042, 0.3556, 0.3887, 0.4215, 0.4599, 0.6077, 0.6408, 0.6739, 0.7099, 0.862, 0.8961, 0.9306, 0.9701]}]}, {"ar": 0.1275, "cy": 0.768, "y0": 0.3343, "rows": [{"a": 0.779, "b": 0.9834, "k0": "비추시네또죽음에서부활하신", "ok": true, "syl": ["비", "추", "시", "네", "또", "죽", "음", "에", "서", "부", "활", "하", "신"], "cells": [0.1327, 0.169, 0.2447, 0.2792, 0.5567, 0.5923, 0.6282, 0.6641, 0.7035, 0.8602, 0.8951, 0.9299, 0.9694]}]}, {"ar": 0.1289, "cy": 0.7705, "y0": 0.3279, "rows": [{"a": 0.7814, "b": 0.9836, "k0": "우리구주평강의왕주를믿는모든자의", "ok": true, "syl": ["우", "리", "구", "주", "평", "강", "의", "왕", "주", "를", "믿", "는", "모", "든", "자", "의"], "cells": [0.1785, 0.2081, 0.238, 0.2729, 0.4099, 0.4391, 0.469, 0.5042, 0.643, 0.6725, 0.7025, 0.7373, 0.8764, 0.907, 0.9377, 0.9718]}]}, {"ar": 0.1275, "cy": 0.7735, "y0": 0.3343, "rows": [{"a": 0.7845, "b": 0.9834, "k0": "소망되신주를믿네", "ok": true, "syl": ["소", "망", "되", "신", "주", "를", "믿", "네"], "cells": [0.143, 0.1852, 0.2926, 0.3342, 0.6102, 0.6507, 0.7525, 0.7877]}]}]}},OLD10=[["예수 열방의 소망", "예수 우리의 위로자"], ["주는 온 땅의", "영원한 소망"], ["예수 열방의 소망", "예수 우리의 위로자"], ["주는 온 땅의", "영원한 소망"], ["우리 위해 죽으시고", "다시 사신 생명의 주"], ["주님만이"], ["소망이요 변함없는 반석이라", "주님만이 온 세상을"], ["비추시네", "또 죽음에서 부활하신"], ["우리 구주 평강의 왕", "주를 믿는 모든 자의"], ["소망 되신", "주를 믿네"]];
  const mk10=`const R=${JSON.stringify(R10)},OLD=${JSON.stringify(OLD10)},f=FMT,tt=f.titleMode==='none'?'':f.titleMode==='custom'?f.customTitle:((f.numberSongs?'1. ':'')+R.title);
    const txt=sl=>sl.map((ls,i)=>{const p=[];if(tt&&(f.titleWhere==='every'||i===0))p.push(tt);const q=[...ls];if(f.endMark){if(f.endPos==='inline')q[q.length-1]+=f.endMark;else q.push(f.endMark);}p.push(...q);return p.join('\\n');}).join('\\n'+'\\n'.repeat(f.slideGap));
    const open=t=>{saveSession();const c=newSessionObj();c.text=t;c.results=[JSON.parse(JSON.stringify(R))];c.dirty=true;SESS.unshift(c);loadSession(c.id);return c;};`;
  const g10=`songGroups().find(g=>g.type==='song'&&/열방의 소망/.test(g.title))`;
  const P10=`const g=${g10};return{sl:g.items.map(s=>s.lines.join('/')),p:g.items.map(s=>scoreRowsOf(s).map(e=>e.s+':'+e.j0+'-'+e.j1+'@'+e.line).join(',')),bad:g.items.map(s=>scBad(s)),t:$('outText').value}`;
  const re10=await ev(`${mk10}LIVE=null;const t=txt(OLD);open(t);await W(300);const o=(()=>{${P10}})();o.same=o.t===t;return o`);
  const i10=re10.sl.indexOf('우리 위해 죽으시고/다시 사신 생명의 주'),j10o=re10.sl.indexOf('주님만이');
  is(`옛 나눔 예배를 열어도 글은 그대로 (${re10.sl.join(' | ')})`,re10.same&&i10>=0&&j10o===i10+1);
  is(`장마다 그 장 가사만큼 띠 (${re10.p.join(' | ')})`,re10.p.every(Boolean)&&re10.p[i10]==='2:0-12@0,3:0-4@0'&&re10.p[j10o]==='3:4-8@0'&&re10.p[j10o+1]==='3:8-12@0,4:0-16@0');
  is('옛 나눔 장 모두 음절 경고 없음',re10.bad.every(b=>!b),JSON.stringify(re10.bad));
  // 띠 아래 작은 가사 = 그 장 큰 가사
  const said10=await ev(`const g=${g10};return g.items.map(s=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const seen=[];const x=cv.getContext('2d'),f0=x.fillText.bind(x);
    x.fillText=function(t,...a){if(parseFloat(this.font.match(/([0-9.]+)px/)[1])<60&&t.length===1)seen.push(t);return f0(t,...a);};drawScreen(cv,s,g.songIdx||0);return [seen.join('').replace(/예수 ?열방의 ?소망$/,''),scKey(s.lines.join(''))];})`);
  is(`띠 아래 가사가 장마다 큰 가사와 같음 (${said10.map(x=>x[0]).join(' | ')})`,said10.every(([a,b])=>a.replace(/\s/g,'')===b),JSON.stringify(said10));
  // 옆으로 이은 줄이 있으면 띠 상자가 넓어져 오선이 덜 줄어요 (12-14 호감 '옆으로 길어져도 돼'), 한 곡 안 상자 크기는 같음
  const w10=await ev(`const g=${g10},R=g.items.map(s=>scoreRowsOf(s)[0].res)[0],L=g.items.map(s=>{const z=scoreLay(1920,1080,s,null);return z&&[Math.round(z.sw),Math.round(z.h),+z.ls[0].k.toFixed(3)];});
    const one=scLine(R,scorePlan(R).flat.find(x=>x.K===scKey('우리 위해 죽으시고 다시 사신생명의 주')).strip[0],1).k;return{L,one,u:Math.round(1920*(+LOOK.song.score_w||84)/100)}`);
  const j10=w10.L[i10];
  is(`이은 줄이 있는 곡은 띠 상자가 넓고(곡 안 같은 크기) 오선이 덜 줄어듦 (${JSON.stringify(w10)})`,w10.L.every(v=>v&&v[0]===w10.L[0][0]&&v[1]===w10.L[0][1])&&w10.L[0][0]>w10.u+20&&w10.L[0][0]<=1920*.97&&j10[2]>w10.one+.05&&w10.L[0][2]===1);
  // 호감이 찬양 자막에서 직접 나눈 꼴 그대로 (화면 98·99): 조각을 옆으로 잇고, 다시 열어도 그대로
  const MY10=[["예수 열방의 소망","예수 우리의 위로자"],["주는 온 땅의","영원한 소망"],["예수 열방의 소망","예수 우리의 위로자"],["주는 온 땅의","영원한 소망"],["우리 위해 죽으시고","다시 사신 생명의 주"],["주님만이 소망이요","변함없는 반석이라"],["주님만이","온 세상을 비추시네"],["또 죽음에서 부활하신","우리 구주 평강의 왕"],["주를 믿는 모든 자의","소망 되신 주를 믿네"]];
  const my10=await ev(`${mk10}const c=open(txt(${JSON.stringify(MY10)}));await W(300);const t0=$('outText').value;loadSession(c.id);await W(200);const o=(()=>{${P10}})();o.same=o.t===t0;
    const g=${g10};o.box=g.items.map(s=>{const z=scoreLay(1920,1080,s,null);return z&&[Math.round(z.sw),Math.round(z.h)];});return o`);
  is(`직접 나눈 장도 띠가 그 장 가사대로 (${my10.p.slice(5).join(' | ')})`,my10.same&&JSON.stringify(my10.p.slice(5))===JSON.stringify(['3:4-12@0,4:0-8@0','4:8-16@0,5:0-4@0','5:4-13@0,6:0-8@0','6:8-16@0,7:0-8@0']));
  is('직접 나눈 장도 음절 경고 없음 · 박스 크기 같음',my10.bad.every(b=>!b)&&my10.box.every(v=>v&&v[0]===my10.box[0][0]&&v[1]===my10.box[0][1]),JSON.stringify([my10.bad,my10.box]));
  // 장 가사가 오선 두 줄 가까이 걸치면 띠를 두 줄로 쌓음
  const two10=await ev(`${mk10}open(txt([["예수 열방의 소망 예수 우리의 위로자 주는 온 땅의","영원한 소망 우리 위해 죽으시고 다시 사신"]]));await W(300);const g=${g10};return scoreRowsOf(g.items[0]).map(e=>e.s+':'+e.j0+'-'+e.j1+'@'+e.line).join(',')`);
  is(`오선 세 줄에 걸친 장은 띠 두 줄 (${two10})`,/@0/.test(two10)&&/@1/.test(two10)&&two10.startsWith('0:0-15@0'));
  is('띠 따라가기 시험 뒤 콘솔 오류 없음',!errs.length,errs.join(' | '));
  // 11. 음표 머리에 맞춰 음절 그리기 (12-14 호감 '예수 열방의 소망': 가사를 한 줄에 고르게 펴 적은 악보는 글자 자리가 음표와 어긋나요)
  //     머리 8개(4째→5째 붙임줄, 6째는 속 빈 2분음표) · 가사 7음절은 음표와 상관없이 고르게 · 결과 = 붙임줄 뒤 음을 뺀 머리 7개 자리
  const hd11=await ev(`const c=document.createElement('canvas');c.width=1400;c.height=320;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1400,320);x.strokeStyle=x.fillStyle='#111';x.lineWidth=2;
    for(let l=0;l<5;l++){x.beginPath();x.moveTo(20,100+l*14);x.lineTo(1380,100+l*14);x.stroke();}
    const P=[2,3,4,5,5,3,2,4],xs=P.map((_,j)=>200+j*140);xs.forEach((cx,j)=>{const cy=156-P[j]*7;x.beginPath();x.ellipse(cx,cy,10,7.5,-.4,0,7);if(j===5){x.lineWidth=3.5;x.stroke();x.lineWidth=2;}else x.fill();x.fillRect(cx+7,cy-42,2,42);});
    x.lineWidth=2.5;x.beginPath();x.moveTo(xs[3]+4,156-5*7+11);x.quadraticCurveTo((xs[3]+xs[4])/2,156-5*7+24,xs[4]-4,156-5*7+11);x.stroke();
    x.font='600 26px sans-serif';x.textAlign='center';const T=[...'주님사랑해요오'],tx=T.map((_,j)=>230+j*170);T.forEach((t,j)=>x.fillText(t,tx[j],250));
    const id='hd11';SCI[id+'.0']={img:scClean(c)};const res={title:'머리 시험',score:{id,st:[{ar:320/1400,cy:.7,y0:.3,rows:[{syl:T,k0:T.join(''),cells:tx.map(v=>v/1400),a:.72,b:.85,ok:true}]}]}};
    const h=SCI[id+'.0'].img._heads||[];return{h:h.map(o=>[Math.round(o.x*1400),o.tie]),got:scCells(res,0,res.score.st[0].rows[0]).map(v=>Math.round(v*1400)),want:[0,1,2,3,5,6,7].map(j=>xs[j]),
      hand:(()=>{const R={...res.score.st[0].rows[0],hand:1};return scCells(res,0,R).map(v=>Math.round(v*1400));})()}`);
  is(`음표 머리 8개 · 붙임줄 1개를 찾음 (${JSON.stringify(hd11.h)})`,hd11.h.length===8&&hd11.h.filter(o=>o[1]).length===1&&hd11.h[4][1]);
  is(`음절은 글자 자리가 아니라 노래하는 음표 머리 아래 (${hd11.got} · 기대 ${hd11.want})`,hd11.got.every((v,j)=>Math.abs(v-hd11.want[j])<=4));
  is('손으로 옮긴 줄(hand)은 손 자리 그대로',hd11.hand.every((v,j)=>Math.abs(v-(230+j*170))<=1));
  // 망가진 띠 음절 되살리기: 다음 줄 첫머리가 붙어 버린 줄(옛 '고친 가사로 채우기') → 처음 읽은 줄로, 직접 고친 글자는 그대로
  const rp11=await ev(`const row=(t,k)=>({syl:[...t],k0:k||t,cells:[...t].map((_,j)=>(j+.5)/t.length),a:.8,b:.95,ok:true});const keep=results;
    const r={title:'되살리기 시험',score:{id:'rp11',st:[{ar:.15,cy:.8,rows:[row('우리위해사신생명의','우리위해사신')]},{ar:.15,cy:.8,rows:[row('생명의주')]},{ar:.15,cy:.8,rows:[row('주님만이소망','주님은소망')]}]},sections:[]};
    results=[r];const n=scoreRepair();const o={n,a:r.score.st[0].rows[0].syl.join(''),c:r.score.st[0].rows[0].cells.length,b:r.score.st[2].rows[0].syl.join('')};results=keep;return o`);
  is(`다음 줄 첫머리가 붙은 줄만 되살림 (${JSON.stringify(rp11)})`,rp11.n===1&&rp11.a==='우리위해사신'&&rp11.c===6&&rp11.b==='주님만이소망');
  // 8. 송출 준비·내려받기 그림에도 띠 (그리기 함수 하나)
  // 곡 카드 안내(보관함에 가사가 이미 있어요)가 그림 옆 좁은 칸에서 넘치던 것 (12-15 호감): 카드 너비로 그림 아래, 단추도 상자 안
  for(const th of [0,1]){const r=await ev(`setPage('song');await W(300);const s=songs[0];if(${th}&&s.mode==='lib'){const c=document.createElement('canvas');c.width=300;c.height=400;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,300,400);s.thumb0=s.thumb;s.thumb=c.toDataURL();}window.LIB0=LIB[s.title];LIB[s.title]=LIB[s.title]||{title:s.title,sections:[]};s.libClash=s.title;s.notes=['파트 표시가 없어 한 절로 묶음'];s.status='done';renderSongs();await W(200);
     const li=document.querySelector('#setlist li.song'),n=li.querySelector('.notes.clash'),q=e=>e.getBoundingClientRect(),L=q(li),N=q(n),cv=q(li.querySelector('.cover')),ok=[];
     ok.push(N.width>L.width*.8,N.top>=cv.bottom-1,[...n.querySelectorAll('button')].every(b=>{const B=q(b);return B.left>=N.left-1&&B.right<=N.right+1&&B.bottom<=N.bottom+1;}),[...li.querySelectorAll('.notes')].every(e=>q(e).right<=L.right+1));
     return JSON.stringify(ok)`);
   if(SHOT)await shot('곡카드-안내'+th+'.png');
   await ev(`const s=songs[0];if('thumb0' in s){s.thumb=s.thumb0;delete s.thumb0;}if(LIB0===undefined)delete LIB[s.title];delete s.libClash;s.notes=[];renderSongs();return 1`);
   is(`곡 카드 안내${th?' (그림 있는 카드)':''}: 카드 너비로 그림 아래 · 단추가 상자 안 (${r})`,r==='[true,true,true,true]');}
  // 12. 하단 악보를 끄고 고친 가사는 켜도 그대로 (12-16 호감 '끄고 가사를 수정했는데 켜니까 다시 다 흐트러졌어')
  await ev(`ANS={title:'고친 가사 시험',sections:[{label:'1절',slides:[['주님의 사랑 넘치네','내 맘에 기쁨 가득해']]},{label:'후렴',slides:[['할렐루야 찬양해','영원히 주를 노래해']]}],staves:ROWS.map(r=>[r])};
    window.S13=newSong({mode:'score',pages:[{blob:SC,url:URL.createObjectURL(SC)}]});songs.push(S13);await convertOne(S13,FMT,true);S13.status='done';renderSongs();orderChanged(true);setPage('song');await W(400);return 1`);
  const C13=`songChunks().findIndex(c=>c.includes('고친 가사 시험'))`;
  const e13=await ev(`const i=${C13},ch=songChunks();window.OFF13=S13.result.score.off;ch[i]=ch[i].replace('넘치네','넘쳐요');const ta=$('outText');ta.value=ch.join(gapStr());ta.dispatchEvent(new Event('input',{bubbles:true}));await W(300);
    const li=[...document.querySelectorAll('#setlist li.song')][songs.indexOf(S13)];li.querySelector('[data-sc]').click();await W(400);const on=songChunks()[${C13}];
    setPage('slides');await W(300);const g=songGroups().find(g=>g.type==='song'&&/고친 가사 시험/.test(g.title)),strip=g.items.some(s=>scoreRowsOf(s).length);setPage('song');await W(300);
    [...document.querySelectorAll('#setlist li.song')][songs.indexOf(S13)].querySelector('[data-sc]').click();await W(400);
    return{off0:OFF13,on:on.includes('넘쳐요'),strip,off:songChunks()[${C13}].includes('넘쳐요'),t:$('toast').textContent}`);
  is(`끄고 고친 가사는 켜고 다시 꺼도 그대로 · 띠는 고친 가사를 따라감 (${JSON.stringify(e13)})`,e13.off0===1&&e13.on&&e13.strip&&e13.off&&/고친 가사는 그대로/.test(e13.t));
  // 13. 곡 탭에서 ⌘A는 이 곡만 (12-16 호감 '1~6번까지 다 선택돼 복사돼')
  await ev(`selectSongTab(${'${C13}'});await W(400);$('outText').focus();return 1`.replace('${C13}',C13));
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:4},S);await z(200);
  const sa=await ev(`const ta=$('outText'),t=ta.value.slice(ta.selectionStart,ta.selectionEnd);return{t,mine:t.includes('고친 가사 시험')&&t.includes('넘쳐요'),other:t.includes('시험 찬양'),win:$('edScroll').classList.contains('win')}`);
  is(`곡 탭에서 ⌘A는 이 곡 글만 고름 (${JSON.stringify({mine:sa.mine,other:sa.other,win:sa.win})})`,sa.win&&sa.mine&&!sa.other&&!/\n\s*$/.test(sa.t));
  // 14. '아멘'은 곡 맨 끝에 한 번만 (12-16 호감 '찬송가는 마지막 절을 부르고 나서만 아멘')
  const am=await ev(`const v=amenOnce([{label:'1절',slides:[['참 반가운 성도여','다 이리 와서']]},{label:'후렴',slides:[['엎드려 절하세','구주 나셨네'],['아멘']]},{label:'2절',slides:[['저 천사여 찬송을','높이 불러서']]},{label:'후렴',slides:[['엎드려 절하세','구주 나셨네 아멘']]},{label:'후렴',slides:[['엎드려 절하세','구주 나셨네'],['아멘']]}]);
    const one=amenOnce([{label:'1절',slides:[['내 귀에 들린 말씀 중','귀하신 이름 예수 아멘']]}]);return{v:v.map(x=>x.slides.map(s=>s.join('/')).join(' | ')),one:one[0].slides[0][1],asks:LAST.includes('맨 마지막 화면에만')}`);
  is(`아멘은 마지막 파트에만 (${am.v.join(' ‖ ')})`,JSON.stringify(am.v)===JSON.stringify(['참 반가운 성도여/다 이리 와서','엎드려 절하세/구주 나셨네','저 천사여 찬송을/높이 불러서','엎드려 절하세/구주 나셨네','엎드려 절하세/구주 나셨네 | 아멘'])&&am.one==='귀하신 이름 예수 아멘'&&am.asks);
  is('송출 전 준비가 띠 그림까지 기다림',await ev(`return drawReady.toString().includes('scoreReady')`));
  is('콘솔 오류 없음',!errs.length,errs.join(' | '));
}catch(e){bad++;console.log('실패 (멈춤)',e.message);}
finally{console.log(`\n통과 ${ok} · 실패 ${bad}`);ws.close();ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);}
