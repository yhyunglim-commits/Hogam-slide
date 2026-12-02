// 로고 C안(지금 로고를 옆으로 돌리고 빛을 더함)을 진짜 SVG로 그려요: node 시안/로고-C/만들기.mjs
// 브라우저 3D 없이 원근을 계산해서 점으로 그려서, 탭 아이콘·홈 화면 아이콘에도 그대로 쓸 수 있어요.
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const DIR=path.dirname(fileURLToPath(import.meta.url));
const f=n=>+n.toFixed(2);

// 둥근 네모 테두리 점들 (시계 방향)
function rrect(x,y,w,h,r,n=10){const p=[],arc=(cx,cy,a0)=>{for(let i=0;i<=n;i++){const a=(a0+90*i/n)*Math.PI/180;p.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}};
  arc(x+w-r,y+r,-90);arc(x+w-r,y+h-r,0);arc(x+r,y+h-r,90);arc(x+r,y+r,180);return p;}

function make({deg=24,beams=2,name,gap=7,rx=19,sw=42,sh=9,sy=95,glow=1}){
  const sx=60-sw/2,g=gap/2;
  const t=deg*Math.PI/180,d=277,C=60;
  // 오른쪽이 앞으로 나오게 돌림
  const P=([x,y])=>{const X=(x-C)*Math.cos(t),Z=(x-C)*Math.sin(t),s=d/(d-Z);return [C+X*s,C+(y-C)*s];};
  // 다 그린 뒤 가운데로 옮기고 120 칸을 꽉 채우게
  const all=[...rrect(8,16,104,72,rx),...rrect(sx,sy,sw,sh,sh/2)].map(P);
  const minX=Math.min(...all.map(p=>p[0])),maxX=Math.max(...all.map(p=>p[0])),minY=Math.min(...all.map(p=>p[1])),maxY=Math.max(...all.map(p=>p[1]));
  const k=Math.min(104/(maxX-minX),96/(maxY-minY)),ox=60-(minX+maxX)/2*k,oy=60-(minY+maxY)/2*k;
  const Q=pt=>{const [x,y]=P(pt);return [f(x*k+ox),f(y*k+oy)];};
  const poly=pts=>'M'+pts.map(Q).map(p=>p.join(' ')).join('L')+'Z';
  const xy=(pt,a,b)=>{const [x,y]=Q(pt);return `${a}="${x}" ${b}="${y}"`;};
  const screen=poly(rrect(8,16,104,72,rx)),rim=poly(rrect(8.6,16.6,102.8,70.8,rx-.6)),stand=poly(rrect(sx,sy,sw,sh,sh/2));
  const vgap=poly([[60-g,0],[60+g,0],[60+g,120],[60-g,120]]),hgap=poly([[0,44-g],[120,44-g],[120,44+g],[0,44+g]]);
  const [lx,ly]=Q([60,44]),lr=f(38*k);
  const sheen=beams===2?'<stop offset=".18" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".38"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".56" stop-color="#fff" stop-opacity=".18"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/>'
    :beams===1?'<stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".34" stop-color="#fff" stop-opacity=".42"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>':'';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <title>호감슬라이드</title>
  <defs>
    <linearGradient id="hg-b" gradientUnits="userSpaceOnUse" ${xy([30,16],'x1','y1')} ${xy([88,104],'x2','y2')}><stop offset="0" stop-color="#6EB1FF"/><stop offset=".5" stop-color="#3586F7"/><stop offset="1" stop-color="#1B57D6"/></linearGradient>
    <linearGradient id="hg-s" gradientUnits="userSpaceOnUse" ${xy([8,52],'x1','y1')} ${xy([112,52],'x2','y2')}><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0A2A7A" stop-opacity=".22"/></linearGradient>
    <linearGradient id="hg-r" gradientUnits="userSpaceOnUse" ${xy([60,16],'x1','y1')} ${xy([60,88],'x2','y2')}><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="hg-l" gradientUnits="userSpaceOnUse" cx="${lx}" cy="${ly}" r="${lr}"><stop offset="0" stop-color="#FFFBEF" stop-opacity="${f(Math.min(1,glow))}"/><stop offset=".12" stop-color="#FFF4D6" stop-opacity="${f(.9*glow)}"/><stop offset=".4" stop-color="#FFE9B0" stop-opacity="${f(.28*glow)}"/><stop offset="1" stop-color="#FFE9B0" stop-opacity="0"/></radialGradient>
    ${sheen?`<linearGradient id="hg-h" gradientUnits="userSpaceOnUse" ${xy([8,16],'x1','y1')} ${xy([112,88],'x2','y2')}>${sheen}</linearGradient>`:''}
    <mask id="hg-m" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120"><rect width="120" height="120" fill="#fff"/><path d="${vgap}" fill="#000"/><path d="${hgap}" fill="#000"/></mask>
  </defs>
  <g mask="url(#hg-m)">
    <path d="${screen}" fill="url(#hg-b)"/>
    <path d="${screen}" fill="url(#hg-s)"/>
    <path d="${screen}" fill="url(#hg-l)"/>
    ${sheen?`<path d="${screen}" fill="url(#hg-h)"/>`:''}
    <path d="${rim}" fill="none" stroke="url(#hg-r)" stroke-width="1.2"/>
  </g>
  <path d="${stand}" fill="url(#hg-b)"/>
</svg>
`;
  fs.writeFileSync(path.join(DIR,name+'.svg'),svg);return name;
}

// 다듬기 (2026-12-02): 24° 빛줄기 한 줄을 바탕으로 세부만 바꿈
make({deg:24,beams:1,name:'d-1'});                                   // 그대로
make({deg:24,beams:1,name:'d-2',gap:5,sw:34,sh:8,sy:96});              // 십자 틈 가늘게 · 받침 짧게
make({deg:24,beams:1,name:'d-3',gap:6,rx:24,glow:.6,sw:36,sh:8,sy:96}); // 모서리 더 둥글게 · 빛 번짐 덜 · 받침 짧게
const out=[];
for(const deg of [14,20,24,26])for(const beams of [2,1,0])out.push(make({deg,beams,name:`c-${deg}-${beams}`}));
console.log(out.join(' '));
