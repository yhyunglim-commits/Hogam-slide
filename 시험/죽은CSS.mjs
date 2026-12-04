// 확실히 안 쓰이는 CSS 줄 찾기·지우기: node 시험/죽은CSS.mjs [--fix]
// '죽었다' = 어떤 상태·화면 폭에서도 다른 줄이 이기는 줄. 규칙만 보고 확실한 경우만 쳐요 (아래 beats 1~3).
// 'a,b{..}' 같은 줄은 a·b 모두에서, padding 같은 묶음 속성은 낱속성(padding-top…) 모두에서 졌을 때만.
// 뒤 줄은 크롬에 물어 '규칙도 값도 정말 먹히는' 경우만 쳐요 (선택자 하나가 틀리면 규칙 전체가 버려지니까).
// 지운 뒤엔 꼭 node 시험/스타일비교.mjs 로 화면이 그대로인지 봐요.
import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const F=path.join(path.dirname(fileURLToPath(import.meta.url)),'..','index.html'),FIX=process.argv.includes('--fix');
const src=fs.readFileSync(F,'utf8'),S0=src.indexOf('<style>')+7,S1=src.indexOf('</style>',S0),css=src.slice(S0,S1);

// 글자 하나씩 읽으며 규칙·선언의 자리를 모아요 (문자열·주석·괄호 안의 ; { } 는 건너뜀)
const rules=[],stack=[];let i=0,depth=0,head=0;
const skipStr=q=>{i++;while(i<css.length&&css[i]!==q){if(css[i]==='\\')i++;i++;}};
while(i<css.length){const c=css[i];
  if(c==='/'&&css[i+1]==='*'){const e=css.indexOf('*/',i+2);i=e<0?css.length:e+2;continue;}
  if(c==='"'||c==="'"){skipStr(c);i++;continue;}
  if(c==='{'){const sel=css.slice(head,i).replace(/\/\*[\s\S]*?\*\//g,'').trim();stack.push({sel,open:i});i++;head=i;continue;}
  if(c==='}'){const t=stack.pop();if(t&&!t.sel.startsWith('@'))rules.push({sel:t.sel,open:t.open,close:i,ctx:stack.map(x=>x.sel.replace(/\s+/g,' ')).join(' | ')});i++;head=i;continue;}
  if(c===';'&&!stack.length){i++;head=i;continue;}
  i++;}
// 규칙 안의 선언 나누기
const decls=[];
for(const r of rules){if(/@keyframes/.test(r.ctx))continue;const body=css.slice(r.open+1,r.close);if(body.includes('{'))continue;
  let p=0,st=r.open+1,par=0;const push=end=>{const raw=css.slice(st,end);const t=raw.replace(/\/\*[\s\S]*?\*\//g,'').trim().replace(/;$/,'').trim();if(t){const k=t.indexOf(':');if(k>0){const prop=t.slice(0,k).trim().toLowerCase(),val=t.slice(k+1).trim();decls.push({r,prop,imp:/!\s*important\s*$/i.test(val),val,start:st,end});}}};
  for(p=r.open+1;p<r.close;p++){const c=css[p];if(c==='/'&&css[p+1]==='*'){p=css.indexOf('*/',p+2)+1;continue;}if(c==='"'||c==="'"){const q=c;p++;while(p<r.close&&css[p]!==q){if(css[p]==='\\')p++;p++;}continue;}if(c==='(')par++;else if(c===')')par--;else if(c===';'&&!par){push(p+1);st=p+1;}}
  push(r.close);}
// 선택자 하나 × 속성마다 순서대로: 뒤에 '이기는' 선언이 있으면 앞 것은 그 선택자에서 죽음
const norm=s=>s.replace(/\s+/g,' ').replace(/\s*([>+~,])\s*/g,'$1').trim();
const splitTop=s=>{const o=[];let dep=0,st=0;for(let i=0;i<s.length;i++){const c=s[i];if(c==='('||c==='[')dep++;else if(c===')'||c===']')dep--;else if(c===','&&!dep){o.push(s.slice(st,i));st=i+1;}}o.push(s.slice(st));return o;}; // :is(a,b) 안의 쉼표는 안 나눠요
for(const d of decls)d.sels=splitTop(d.r.sel).map(norm);
// 뒤 값이 최신 문법이면 옛 브라우저(사파리 등)는 그 줄을 버리고 앞 줄을 써요 → 앞 줄은 대비책이라 남겨요
const NEW=/\b\d*\.?\d+(dvh|svh|lvh|dvw|svw|lvw|cqw|cqh|cqi|cqb)\b|color-mix\(|oklch\(|oklab\(|\blab\(|\blch\(|light-dark\(|anchor|round\(|rem\(|mod\(|subgrid|text-wrap|:has\(|(^|[\s(,])-(webkit|moz)-/i;
// 크롬이 그 규칙·값을 받아들이는지 + 그 선언이 실제로 정하는 낱속성들(padding → padding-top…)
const chk=await chromeCheck(decls.map(d=>[d.r.sel,d.prop,d.val]));decls.forEach((d,j)=>{d.ok=chk[j][0];d.lh=chk[j][1];});
// 선택자 맨 오른쪽 덩어리를 낱조건으로 (.a#b[x]:hover…). 괄호가 겹친 복잡한 건 null(→ 2번 규칙은 안 씀)
const lastCompound=p=>{const m=p.match(/[^\s>+~]+$/);return m&&!/\([^)]*\(/.test(m[0])?m[0]:null;};
const tokens=c=>{if(c==null)return null;const t=c.match(/::?[\w-]+(\([^()]*\))?|\.[\w-]+|#[\w-]+|\[[^\]]*\]|\*|^[a-zA-Z][\w-]*/g)||[];return t.join('')===c?t.filter(x=>x!=='*'):null;};
const PSEUDO_EL=/^(::|:(before|after|first-line|first-letter)$)/;
// W가 D의 선택자 조각 p에서 '언제나' 이기는지: 조건(@media 등)은 W가 없거나 D와 같아야 해요
//  1) 같은 선택자: 뒤에 있거나(중요도가 안 밀리면), W만 !important
//  2) html·body·:root 를 앞에 붙인 같은 선택자: 더 구체적이라 순서 상관없이 (중요도가 안 밀리면)
//  3) W가 조건이 더 적은 한 덩어리 선택자(.x ⊂ .y.x)이고 W만 !important
// 이름이 다른 속성끼리는 오래된 묶음 속성(padding 등)이 낱속성을 덮을 때만. -webkit- 같은 옛 이름은 같은 이름한테 질 때만 (옛 사파리는 그 줄만 읽으니까)
const SHORT=new Set(['margin','padding','border','border-top','border-right','border-bottom','border-left','border-color','border-width','border-style','border-radius','background','font','flex','flex-flow','grid-template','grid-area','grid-row','grid-column','gap','overflow','outline','transition','animation','list-style','text-decoration']);
const beats=(w,d,p)=>{if(w.prop!==d.prop&&(d.prop.startsWith('-')||!SHORT.has(w.prop)))return false;if(w===d||!w.ok||NEW.test(w.val)||NEW.test(w.r.sel)||!(w.r.ctx===''||w.r.ctx===d.r.ctx)||/@keyframes/.test(w.r.ctx))return false;
  const notWeaker=w.imp||!d.imp;
  return w.sels.some(q=>{
    if(q===p)return w.start>d.start?notWeaker:(w.imp&&!d.imp);
    if(notWeaker&&!/(^|[\s>+~])(html|body|:root)\b/.test(p)&&['html ','body ',':root ','html body '].some(x=>q===x+p))return true;
    if(w.imp&&!d.imp&&!/[\s>+~]/.test(q)){const tq=tokens(q),tp=tokens(lastCompound(p));
      if(tq&&tp&&tq.every(x=>tp.includes(x))&&tp.filter(x=>PSEUDO_EL.test(x)).every(x=>tq.includes(x)))return true;}
    return false;});};
const byLh=new Map();for(const d of decls)if(d.ok)for(const l of d.lh)(byLh.get(l)||byLh.set(l,[]).get(l)).push(d);
const why=new Map(); // 죽은 줄 → 이기는 줄 하나
const dead=decls.filter(d=>{if(/@keyframes/.test(d.r.ctx)||!d.lh.length)return false;
  return d.sels.every(p=>d.lh.every(l=>{const w=(byLh.get(l)||[]).find(w=>beats(w,d,p));if(w)why.set(d,w);return !!w;}));});
console.log(`크롬이 버리는 선언 ${decls.filter(d=>!d.ok).length}개 (이 줄들은 뒤에 있어도 앞 줄을 못 이겨요)`);
// 틀린 문법(예: font:600 13px inherit)은 어느 브라우저에서도 안 먹혀요. -webkit-·-moz- 옛 이름은 다른 브라우저용이라 빼요 (2026-12-04)
const wrong=decls.filter(d=>!d.ok&&!d.prop.startsWith('-')&&!NEW.test(d.val));
for(const d of wrong)console.log(`  실패 틀린 선언 ${src.slice(0,S0+d.start).split('\n').length}줄 ${d.r.sel.slice(0,40)} { ${d.prop}: ${d.val.slice(0,60)} }`);
if(wrong.length)process.exitCode=1;else console.log('통과 틀린 선언 0개');
const lineOf=o=>src.slice(0,S0+o).split('\n').length;
console.log(`CSS 선언 ${decls.length}개 중 확실히 안 쓰이는 줄 ${dead.length}개`);
// --merge: 같은 조건·같은 선택자 규칙이 여러 번 나오면 앞 규칙의 줄들을 다음 규칙 맨 앞으로 옮겨 하나로 (node 시험/죽은CSS.mjs --merge [--fix])
// 둘 사이에 같은 속성(낱속성 포함)을 정하는 줄이 하나도 없을 때만: 그러면 어떤 요소·상태에서도 이기고 지는 게 그대로예요
if(process.argv.includes('--merge')){
// 선택자 구체성 (id·class·태그 수). 구체성이나 !important가 다르면 순서와 상관없이 승패가 정해지니, 같을 때만 '사이에 걸린 줄'로 쳐요
  const spec=sel=>{let a=0,b=0,c=0,i=0;const S=sel.trim();const group=j=>{let d=0,k=j;for(;k<S.length;k++){if(S[k]==='(')d++;else if(S[k]===')'&&--d===0)break;}return k;};
    while(i<S.length){const ch=S[i];
      if(ch==='#'){a++;i++;while(i<S.length&&/[\w-]/.test(S[i]))i++;}
      else if(ch==='.'){b++;i++;while(i<S.length&&/[\w-]/.test(S[i]))i++;}
      else if(ch==='['){b++;while(i<S.length&&S[i]!==']'){if(S[i]==='"'||S[i]==="'"){const q=S[i++];while(i<S.length&&S[i]!==q)i++;}i++;}i++;}
      else if(ch===':'){const el=S[i+1]===':';i+=el?2:1;let nm='';while(i<S.length&&/[\w-]/.test(S[i]))nm+=S[i++];let arg=null;if(S[i]==='('){const e=group(i);arg=S.slice(i+1,e);i=e+1;}
        if(el||/^(before|after|first-line|first-letter)$/.test(nm))c++;
        else if(nm==='where');else if(/^(is|not|has|matches|-webkit-any)$/.test(nm)){const m=Math.max(0,...splitTop(arg||'').map(spec));a+=Math.floor(m/10000);b+=Math.floor(m/100)%100;c+=m%100;}
        else b++;}
      else if(/[a-zA-Z]/.test(ch)){c++;while(i<S.length&&/[\w-]/.test(S[i]))i++;}
      else i++;}
    return a*10000+b*100+c;};
  const specCache=new Map(),specs=r=>specCache.get(r)||specCache.set(r,splitTop(r.sel).map(spec)).get(r);
  const keys=d=>new Set([d.prop,...d.lh]),byRule=new Map();for(const d of decls)(byRule.get(d.r)||byRule.set(d.r,[]).get(d.r)).push(d);
  const groups=new Map();for(const r of rules){if(/@keyframes/.test(r.ctx)||css.slice(r.open+1,r.close).includes('{')||!byRule.has(r))continue;const k=r.ctx+'\u0000'+splitTop(r.sel).map(norm).join(',');(groups.get(k)||groups.set(k,[]).get(k)).push(r);}
  const moves=[];
  for(const g of groups.values())for(let a=0;a<g.length-1;a++){const A=g[a],B=g[a+1],ks=new Set(byRule.get(A).flatMap(d=>[...keys(d)]));
    const sa=specs(A),ad=byRule.get(A).map(d=>[d,keys(d)]);
    const clash=decls.find(x=>x.start>A.close&&x.start<B.open&&x.r!==B&&ad.some(([d,k])=>d.imp===x.imp&&[...keys(x)].some(y=>k.has(y)))&&specs(x.r).some(v=>sa.includes(v)));
    if(clash)console.log(`  못 합침 ${lineOf(A.open)}줄 → ${lineOf(B.open)}줄 ${A.sel.trim().slice(0,40)} (사이 ${lineOf(clash.start)}줄 ${clash.r.sel.trim().slice(0,30)} { ${clash.prop} })`);
    else moves.push([A,B]);}
  console.log(`같은 선택자 규칙 ${moves.length}쌍을 합칠 수 있어요`);
  if(!FIX){for(const[A,B]of moves)console.log(`  ${lineOf(A.open)}줄 → ${lineOf(B.open)}줄 ${A.sel.trim().slice(0,60)}`);process.exit(process.exitCode||0);}
  // 앞 규칙의 몸통을 뒤 규칙의 { 바로 뒤에 넣고, 앞 규칙(선택자 포함, 앞 주석은 남김)은 지워요.
  // 같은 규칙이 '받는 쪽'이자 '옮겨지는 쪽'이면, 받은 글이 함께 옮겨지도록 앞쪽 규칙부터 차례로 처리해요
  let out=css;const order=[...moves].sort((x,y)=>x[0].open-y[0].open);const shift=[];const pos=p=>shift.reduce((q,s)=>p>=s.at?q+s.d:q,p);
  for(const[A,B]of order){const a0=pos(A.open-css.slice(0,A.open).match(/[^{};\/]*$/)[0].length),a1=pos(A.close+1),ob=pos(B.open),oa=pos(A.open),oc=pos(A.close);
    let body=out.slice(oa+1,oc).trim();if(body&&!body.endsWith(';'))body+=';';
    out=out.slice(0,ob+1)+body+out.slice(ob+1);shift.push({at:B.open+1,d:body.length});
    out=out.slice(0,a0)+out.slice(a1);shift.push({at:A.close+1,d:-(a1-a0)});}
  out=out.replace(/@media[^{;}]*\{\s*\}/g,'');
  fs.writeFileSync(F,src.slice(0,S0)+out+src.slice(S1));console.log(`합쳤어요: ${moves.length}쌍`);process.exit(process.exitCode||0);}
if(!FIX){const all=process.argv.includes('--all');for(const d of all?dead:dead.slice(0,60)){const w=why.get(d);console.log(`  ${lineOf(d.start)}줄 ${d.r.sel.slice(0,50)} { ${d.prop}: ${d.val.slice(0,40)}${d.imp?' !important':''} }`+(w&&w.r!==d.r?`  ← ${lineOf(w.start)}줄 ${w.r.sel.slice(0,40)} { ${w.prop}${w.imp?' !important':''} }${w.r.ctx?' ['+w.r.ctx.slice(0,30)+']':''}`:''));}if(!all&&dead.length>60)console.log('  … (--all 로 전부)');process.exit(process.exitCode||0);}
// 뒤에서부터 지우고, 그 때문에 비게 된 규칙도 지워요
let out=css;const emptied=new Set();
for(const d of [...dead].sort((x,y)=>y.start-x.start))out=out.slice(0,d.start)+out.slice(d.end);
// 비게 된 규칙: 원래 선언이 있었는데 지금은 공백·주석만 남은 것
const wasEmpty=new Set((css.match(/[^{}@;]+\{\s*\}/g)||[]).map(m=>m.replace(/[\s\S]*\*\//,'').replace(/\{[\s\S]*/,'').trim()));
out=out.replace(/([^{}@;]+)\{(\s*)\}/g,(m,sel)=>{const c=sel.lastIndexOf('*/'),keep=c<0?sel.match(/^\s*/)[0]:sel.slice(0,c+2),s=sel.slice(c<0?0:c+2).trim();if(wasEmpty.has(s))return m;emptied.add(s);return keep;}); // 주석은 남겨요
out=out.replace(/@media[^{;}]*\{\s*\}/g,''); // 안이 다 비게 된 @media 묶음
fs.writeFileSync(F,src.slice(0,S0)+out+src.slice(S1));
console.log(`지웠어요: 선언 ${dead.length}개 · 비게 된 규칙 ${emptied.size}개`);

async function chromeCheck(items){
  const CH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hogam-deadcss-'));
  const ch=spawn(CH,['--headless=new','--remote-debugging-port=0',`--user-data-dir=${tmp}`,'--no-first-run','about:blank'],{stdio:['ignore','ignore','pipe']});
  const url=await new Promise(r=>{let b='';ch.stderr.on('data',d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0]);});});
  const ws=new WebSocket(url);await new Promise(r=>ws.onopen=r);let n=0;const wait={};ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){wait[d.id]?.(d);delete wait[d.id];}};
  const send=(method,params={},sessionId)=>new Promise(r=>{const id=++n;wait[id]=r;ws.send(JSON.stringify({id,method,params,sessionId}));});
  const t=(await send('Target.getTargets')).result.targetInfos.find(x=>x.type==='page');const s=(await send('Target.attachToTarget',{targetId:t.targetId,flatten:true})).result.sessionId;
  const r=await send('Runtime.evaluate',{expression:`(()=>{const sh=new CSSStyleSheet();return ${JSON.stringify(items)}.map(([s,p,v])=>{try{sh.replaceSync(s+'{'+p+':'+v+'}');const r=sh.cssRules[0];return r&&r.style&&r.style.getPropertyValue(p)!==''?[true,[...r.style]]:[false,[]];}catch(e){return [false,[]];}});})()`,returnByValue:true},s);
  ch.kill();ws.close();try{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:200});}catch(e){}return r.result.result.value;}
