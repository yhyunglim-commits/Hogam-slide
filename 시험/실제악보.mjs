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

let ok=0,bad=0;const is=(name,v,why='')=>{v?ok++:bad++;console.log(v?'통과':'실패',name,!v&&why?'— '+why:'');};
// 실제 악보 시험: node 시험/실제악보.mjs  (시안/실제악보/*.json + 그림이 있을 때만. 실제 악보·가사는 저작권 때문에 저장소에 안 둬요)
// 곡마다: 악보 그림 → 띠 자르기 → 음표 머리 찾기 → 장마다 띠 음절이 음표 머리 바로 아래인지 · 기대값(want)과 같은지. OUT=폴더 주면 장 그림 저장
const CASES=path.join(ROOT,'시안','실제악보'),OUT=process.env.OUT;
const list=fs.existsSync(CASES)?fs.readdirSync(CASES).filter(f=>f.endsWith('.json')):[];
if(!list.length){console.log('시안/실제악보 에 곡이 없어 건너뛰어요');process.exit(0);}
try{
  await send('Page.navigate',{url:base},S);await z(2500);await ev(`sessionStorage.setItem('cj_church','test-church')`);
  await send('Page.navigate',{url:base},S);await until(`document.readyState==='complete'&&typeof convertOne==='function'&&LOOK`);await z(1500);
  await ev(`$('gate').classList.remove('on');saveToLib=async()=>{};window.W=ms=>new Promise(r=>setTimeout(r,ms));LOOK.song.scPer=1;songs.length=0;$('outText').value='';results=[];return 1`);
  for(const f of list){const C=JSON.parse(fs.readFileSync(path.join(CASES,f),'utf8'));
    const r=await ev(`const C=${JSON.stringify(C)};const blob=await (await fetch('/시안/실제악보/'+encodeURIComponent(C.img))).blob();
      window.ANS={title:C.title,sections:C.sections,staves:C.staves,notes:[]};askJSON=async()=>JSON.parse(JSON.stringify(ANS));
      const s=newSong({mode:'score',pages:[{blob,url:URL.createObjectURL(blob)}]});songs.push(s);await convertOne(s,FMT,true);if(s.result&&s.result.score)delete s.result.score.off;if(!s.result||!s.result.score)return {err:JSON.stringify(s.notes||s.msg)};
      s.status='done';renderSongs();orderChanged(true);setPage('slides');await W(500);await scoreReady();await W(300);
      const res=s.result,g=songGroups().find(g=>g.type==='song'&&g.title.includes(C.title));
      const st=res.score.st.map((S0,i)=>{const im=scoreImg(res.score.id,i),R=S0.rows[0];if(!R)return{skip:1,heads:0,ties:0,syl:0,cells:[],text:[],hx:[]};return{low:im&&im._sp?+((S0.cy-S0.y0)*S0.ar/im._sp).toFixed(2):9,heads:(im&&im._heads||[]).length,ties:(im&&im._heads||[]).filter(h=>h.tie).length,syl:R.syl.length,cells:((typeof scCells==="function"?scCells(res,i,R):R.cells)||[]).map(v=>+v.toFixed(3)),text:(R.cells||[]).map(v=>+v.toFixed(3)),hx:(im&&(R.hp?scClean(im,2.5)._heads:im._heads)||[]).map(h=>h.x)}; /* 머리로 고른 줄(hp, 찬송가)은 음자리표 쪽 못갖춘마디 첫 음까지 본 머리 */});
      const shots=g.items.map(it=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;drawScreen(cv,it,g.songIdx||0);return cv.toDataURL('image/png');});
      // 장마다 띠에 쓴 작은 글자(음절) = 그 장 가사 (12-16 찬송가: 띠가 그 장 가사 부분만) · 띠 조각의 오선 안 자리(x0~x1)
      const said=g.items.map(it=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const seen=[],x=cv.getContext('2d'),f0=x.fillText.bind(x);
        x.fillText=function(t,...a){if(parseFloat(this.font.match(/([0-9.]+)px/)[1])<60&&t.length===1)seen.push(t);return f0(t,...a);};drawScreen(cv,it,g.songIdx||0);
        const hs=scoreRowsOf(it),ls=[];hs.forEach(e=>(ls[e.line]=ls[e.line]||[]).push(e));
        return{K:scKey(it.lines.join('')),s:seen.join('').replace(new RegExp(C.title.replace(/ /g,' ?')+'$'),'').replace(/\s/g,''),n:hs.length,ps:ls.filter(Boolean).flatMap(l=>scLine(res,l,1e9).ps.map(p=>({t:scKey(p.txt||''),x0:+p.x0.toFixed(3),x1:+p.x1.toFixed(3)})))};});
      const slides=g.items.map(it=>({l:it.lines.join('/'),bad:scBad(it)}));
      songs.length=0;results=[];$('outText').value='';return {st,shots,slides,said}`);
    if(r.err){is(C.title+': 띠 만들기',false,r.err);continue;}
    // 찬양 자막에서 직접 나눈 꼴(splits): 장마다 띠가 있고, 띠 음절이 그 장 가사와 같고, 음표 머리 아래
    for(const [si,SP] of (C.splits||[]).entries()){const q=await ev(`const C=${JSON.stringify(C)},SP=${JSON.stringify(SP)};const blob=await (await fetch('/시안/실제악보/'+encodeURIComponent(C.img))).blob();
      window.ANS={title:C.title,sections:C.sections,staves:C.staves,notes:[]};const s=newSong({mode:'score',pages:[{blob,url:URL.createObjectURL(blob)}]});await convertOne(s,FMT,true);if(s.result&&s.result.score)delete s.result.score.off;
      const R=s.result,f=FMT,tt=f.titleMode==='none'?'':f.titleMode==='custom'?f.customTitle:((f.numberSongs?'1. ':'')+R.title);
      const t=SP.map((ls,i)=>{const p=[];if(tt&&(f.titleWhere==='every'||i===0))p.push(tt);const q=[...ls];if(f.endMark){if(f.endPos==='inline')q[q.length-1]+=f.endMark;else q.push(f.endMark);}p.push(...q);return p.join('\\n');}).join('\\n'+'\\n'.repeat(f.slideGap));
      results=[R];songs=[newSong({mode:'lib',title:R.title,result:R,status:'done'})];setOutput(t);setPage('slides');await W(400);await scoreReady();await W(300);
      const g=songGroups().find(g=>g.type==='song'),out=g.items.map(it=>{const cv=document.createElement('canvas');cv.width=1920;cv.height=1080;const seen=[];const x=cv.getContext('2d'),f0=x.fillText.bind(x);
        x.fillText=function(t,...a){if(parseFloat(this.font.match(/([0-9.]+)px/)[1])<60&&t.length===1)seen.push(t);return f0(t,...a);};drawScreen(cv,it,g.songIdx||0);
        const hs=scoreRowsOf(it);return{img:cv.toDataURL('image/png'),n:hs.length,bad:scBad(it),said:seen.join('').replace(new RegExp(C.title.replace(/ /g,' ?')+'$'),'').replace(/\\s/g,''),K:scKey(it.lines.join(''))};});
      songs.length=0;results=[];$('outText').value='';return out`);
      if(OUT)q.forEach((o,i)=>fs.writeFileSync(path.join(OUT,f.replace('.json','')+'-나눔'+(si+1)+'-'+String(i+1).padStart(2,'0')+'.png'),Buffer.from(o.img.split(',')[1],'base64')));
      is(`${C.title}: 직접 나눈 꼴 ${si+1} — 장마다 띠 · 띠 가사 = 장 가사 · 경고 없음`,q.every(o=>o.n&&!o.bad&&o.said===o.K),JSON.stringify(q.map(o=>[o.n,o.bad,o.said,o.K])));}
    // 예배에 저장된 망가진 줄(다음 줄 첫머리가 붙은 것): 보관함이 있을 때·없을 때 모두 되살아나고 음표 머리 아래
    if(C.broken)for(const withLib of [true,false]){const q=await ev(`const C=${JSON.stringify(C)};const blob=await (await fetch('/시안/실제악보/'+encodeURIComponent(C.img))).blob();
      window.ANS={title:C.title,sections:C.sections,staves:C.staves,notes:[]};const s=newSong({mode:'score',pages:[{blob,url:URL.createObjectURL(blob)}]});await convertOne(s,FMT,true);if(s.result&&s.result.score)delete s.result.score.off;
      const good=JSON.parse(JSON.stringify(s.result));if(${withLib})LIB[C.title]={result:good};else delete LIB[C.title];
      const bad=JSON.parse(JSON.stringify(s.result));for(const b of C.broken){const R=bad.score.st[b.s].rows[b.r];R.syl=[...b.syl];R.cells=b.cells;}
      results=[bad];songs=[newSong({mode:'lib',title:C.title,result:bad,status:'done'})];setOutput(songText(bad,FMT,0));saveSession();loadSession(curSess);await W(200);setPage('slides');await W(400);await scoreReady();await W(300);
      const res=results[0],st=C.broken.map(b=>{const R=res.score.st[b.s].rows[b.r],im=scoreImg(res.score.id,b.s);return{syl:R.syl.join(''),k0:R.k0,cells:scCells(res,b.s,R),want:scCells(good,b.s,good.score.st[b.s].rows[b.r]),hx:(im&&im._heads||[]).map(h=>h.x)};});
      const g=songGroups().find(g=>g.type==='song');delete LIB[C.title];return{st,bad:g.items.map(it=>scBad(it)),sl:g.items.map(it=>it.lines.join('/'))}`);
      const okSyl=q.st.every(x=>x.syl===x.k0&&x.cells.length===x.want.length&&x.cells.every((c,j)=>Math.abs(c-x.want[j])<.006)),far=q.st.flatMap(x=>{const gs=x.hx.slice(1).map((v,j)=>v-x.hx[j]).sort((a,b)=>a-b),gm=gs[gs.length>>1];return x.cells.filter(c=>Math.min(...x.hx.map(h=>Math.abs(h-c)))>gm*.25);});
      is(`${C.title}: 망가진 줄 되살림 (보관함 ${withLib?'있음':'없음'}) · 음표 머리 아래 · 경고 없음 (${q.sl.join(' | ')})`,okSyl&&!far.length&&q.bad.every(b=>!b),JSON.stringify(q.st.map(x=>[x.syl,x.cells]))+' '+JSON.stringify(q.bad));}
    if(OUT)r.shots.forEach((u,i)=>fs.writeFileSync(path.join(OUT,f.replace('.json','')+'-'+String(i+1).padStart(2,'0')+'.png'),Buffer.from(u.split(',')[1],'base64')));
    r.st.forEach((s,i)=>console.log(`  ${C.title} 오선 ${i+1}: 머리 ${s.heads} · 붙임 ${s.ties} · 음절 ${s.syl}`));
    // 음절마다 가장 가까운 음표 머리까지 거리가 머리 간격의 1/4 안
    // 사진에서 음표 머리를 음절보다 적게 찾은 줄은 글자 자리를 그대로 써요(맞대기 안 함) → 이 검사에서 빼고 알려요
    const few=r.st.map((s,i)=>!s.skip&&s.hx.length&&s.heads<s.syl?i+1:0).filter(Boolean);if(few.length)console.log('  머리가 음절보다 적어 글자 자리 그대로인 오선:',few.join(' '));
    const far=r.st.flatMap((s,i)=>{if(s.skip||few.includes(i+1))return[];if(!s.hx.length)return[`${i+1}: 머리 없음`];const gs=s.hx.slice(1).map((v,j)=>v-s.hx[j]).sort((a,b)=>a-b),gm=gs[gs.length>>1];return s.cells.map((c,j)=>[j,Math.min(...s.hx.map(h=>Math.abs(h-c)))]).filter(([j,d])=>d>gm*.25&&!(C.want&&C.want[i]&&Math.abs(C.want[i][j]-s.cells[j])<.006)).map(([j])=>`${i+1}-${j}`);});
    // 머리를 못 찾은 음(흐린 사진)은 사람이 그림으로 확인한 자리(want)와 같으면 통과 (12-28)
    is(`${C.title}: 음절이 모두 음표 머리 아래 (${far.join(' ')})`,!far.length);
    if(C.want)is(`${C.title}: 음절 자리가 사람이 확인한 자리와 같음`,C.want.every((w,i)=>w.length===r.st[i].cells.length&&w.every((v,j)=>Math.abs(v-r.st[i].cells[j])<.006)),JSON.stringify(r.st.map(s=>s.cells)));
    else console.log('  기대값 없음 — 확인 뒤 want에 넣을 자리:',JSON.stringify(r.st.map(s=>s.cells)));
    is(`${C.title}: 음절 경고 없음`,r.slides.every(x=>!x.bad),JSON.stringify(r.slides));
    is(`${C.title}: 장마다 띠 · 띠 글자 = 장 가사`,r.said.every(o=>o.n&&o.s===o.K),JSON.stringify(r.said.filter(o=>!o.n||o.s!==o.K).map(o=>[o.K,o.s])));
    // 오선 다섯 줄이 다 보이게 잘림: 첫 줄에서 4칸 + 여유 (12-28 250장 첫 줄은 3.9칸에서 잘렸어요)
    is(`${C.title}: 오선 아래가 안 잘림`,r.st.every(s=>s.skip||s.low>=4.5),JSON.stringify(r.st.map(s=>s.low)));
    // 장은 소절 끝에서만 나뉨 (12-28: '…베들레헴 / 성안에…'처럼 오선 끝에서 끊기던 것)
    {const K=t=>t.toLowerCase().replace(/[^\p{L}\p{N}]/gu,''),ends=new Set();let o=0;for(const x of C.sections)for(const l of x.slides.flat())ends.add(o+=K(l).length);let p=0;const cut=r.slides.filter(x=>!ends.has(p+=K(x.l).length)).map(x=>x.l);
      is(`${C.title}: 장이 소절 끝에서만 나뉨`,!cut.length,JSON.stringify(cut));}
    // edges: [{t:'조각 글자',x0:[가장 작게,가장 크게],x1:[..]}] — 오선 일부만 부르는 조각이 마디에서 잘렸는지 (12-16 122장 '아기를 보고' · 후렴 '엎드려…')
    for(const E of C.edges||[]){const ps=r.said.flatMap(o=>o.ps).filter(p=>p.t===E.t),inr=(v,a)=>!a||v>=a[0]&&v<=a[1];
      is(`${C.title}: '${E.t}' 띠는 오선 ${E.x0?E.x0.join('~'):''}${E.x1?' ~ '+E.x1.join('~'):''}`,ps.length&&ps.every(p=>inr(p.x0,E.x0)&&inr(p.x1,E.x1)),JSON.stringify(ps));}}
  is('콘솔 오류 없음',!errs.length,errs.join(' | '));
}catch(e){bad++;console.log('실패 (멈춤)',e.message);}
finally{console.log(`\n통과 ${ok} · 실패 ${bad}`);ws.close();ch.kill();srv.close();await z(500);try{fs.rmSync(tmp,{recursive:true,force:true});}catch(e){}process.exit(bad?1:0);}
