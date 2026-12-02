// 확실히 안 쓰이는 CSS 줄 찾기·지우기: node 시험/죽은CSS.mjs [--fix]
// '죽었다' = 같은 조건(@media 등) 안에서 같은 선택자·같은 속성을 뒤에서 다시 정해서, 어떤 상태에서도 뒤 것이 이기는 줄.
// 앞 줄에 !important가 있고 뒤 줄엔 없으면 앞 줄이 이기니까 빼요. 'a,b{..}' 같은 줄은 a·b 모두에서 죽었을 때만.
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
const bySel=new Map();for(const d of decls){d.sels=d.r.sel.split(',').map(norm);for(const s of d.sels){const k=d.r.ctx+'\u0000'+s+'\u0000'+d.prop;(bySel.get(k)||bySel.set(k,[]).get(k)).push(d);}}
// 뒤 값이 최신 문법이면 옛 브라우저(사파리 등)는 그 줄을 버리고 앞 줄을 써요 → 앞 줄은 대비책이라 남겨요
const NEW=/\b\d*\.?\d+(dvh|svh|lvh|dvw|svw|lvw|cqw|cqh|cqi|cqb)\b|color-mix\(|oklch\(|oklab\(|\blab\(|\blch\(|light-dark\(|anchor|round\(|rem\(|mod\(|subgrid|text-wrap|:has\(|(^|[\s(,])-(webkit|moz)-/i;
// 크롬이 그 규칙·값을 받아들이는지: 받아들이지 않으면 그 줄은 없는 셈이라 앞 줄을 못 이겨요
const valid=new Map(await chromeCheck(decls.map(d=>[d.r.sel,d.prop,d.val])).then(v=>decls.map((d,j)=>[d,v[j]])));
const deadFor=new Map();
for(const list of bySel.values())for(let a=0;a<list.length;a++){const d=list[a];if(list.slice(a+1).some(e=>(e.imp||!d.imp)&&!NEW.test(e.val)&&valid.get(e)))deadFor.set(d,(deadFor.get(d)||0)+1);}
console.log(`크롬이 버리는 선언 ${decls.filter(d=>!valid.get(d)).length}개 (이 줄들은 뒤에 있어도 앞 줄을 못 이겨요)`);
const dead=decls.filter(d=>deadFor.get(d)===d.sels.length);
const lineOf=o=>src.slice(0,S0+o).split('\n').length;
console.log(`CSS 선언 ${decls.length}개 중 확실히 안 쓰이는 줄 ${dead.length}개`);
if(!FIX){for(const d of dead.slice(0,60))console.log(`  ${lineOf(d.start)}줄 ${d.r.sel.slice(0,50)} { ${d.prop}: ${d.val.slice(0,40)} }`);if(dead.length>60)console.log('  …');process.exit(0);}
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
  const r=await send('Runtime.evaluate',{expression:`(()=>{const sh=new CSSStyleSheet();return ${JSON.stringify(items)}.map(([s,p,v])=>{try{sh.replaceSync(s+'{'+p+':'+v+'}');const r=sh.cssRules[0];return !!(r&&r.style&&r.style.getPropertyValue(p)!=='');}catch(e){return false;}});})()`,returnByValue:true},s);
  ch.kill();ws.close();fs.rmSync(tmp,{recursive:true,force:true});return r.result.result.value;}
