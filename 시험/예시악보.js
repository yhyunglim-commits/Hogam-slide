// 소개 그림용 예시 악보: 호감슬라이드가 직접 지은 가락·가사를 코드로 그려요 (실제 곡은 저작권 때문에 안 써요, 12-12 호감)
// 브라우저에서 window.sampleScore(곡) → {blob, staves}. 시험/소개찍기.mjs 가 페이지에 넣어 써요.
// 음 높이: 오선 맨 아래 줄(미)=0, 한 칸 오를 때마다 +1 (도=-2 덧줄). 길이: 8=8분 · 4=4분 · 2=2분음표. 다장조 4/4.
window.SAMPLE_SONGS={
  // 샘플 예배 '아침 햇살 같은 은혜 (예시 찬양)': 1절·2절이 같은 가락 (한 오선 아래 가사 두 줄)
  grace:{title:'아침 햇살 같은 은혜',credit:'글 · 곡 호감슬라이드 (예시곡)',staves:[
    {ch:['C','F','Am','G'],m:[[[2,8],[2,8],[3,8],[2,8],[5,4],[4,4]],[[3,8],[3,8],[2,8],[1,8],[2,2]],[[2,8],[2,8],[3,8],[4,8],[5,4],[6,4]],[[5,8],[4,8],[3,8],[4,8],[5,2]]],
      rows:['아침햇살처럼내게오신주어두운마음을밝혀주셨네','흔들리는날에손내미신주넘어진나를일으키셨네']},
    {ch:['F','G','Am','G'],m:[[[5,8],[5,8],[6,8],[5,8],[4,4],[3,4]],[[4,8],[4,8],[3,8],[2,8],[3,2]],[[2,8],[3,8],[4,8],[5,8],[6,4],[5,4]],[[3,8],[4,8],[3,4],[2,2]]],
      rows:['지친나의발걸음붙드시고오늘도새힘을주시네','두려운밤에도함께하시니내맘에평안이넘치네']},
    {ch:['F','G','Am','G'],m:[[[5,8],[6,8],[7,8],[7,8],[6,4],[5,4]],[[6,8],[6,8],[5,8],[4,8],[5,2]],[[3,8],[4,8],[5,8],[5,8],[4,4],[3,4]],[[4,4],[3,4],[2,2]]],
      rows:['주님의은혜날마다새로워내삶을노래로채우네']},
    {ch:['F','G','Am','C'],m:[[[5,8],[6,8],[7,8],[7,8],[6,4],[5,4]],[[6,8],[5,8],[4,4],[5,2]],[[3,8],[4,8],[5,8],[6,8],[5,4],[4,4]],[[1,4],[-1,4],[-2,2]]],
      rows:['주님의사랑끝이없으니내모든날주를찬양해']}]},
  // 첫 화면 '찬양' 그림의 '아침 햇살' (시안/앱화면-만든코드/tex.mjs 와 같은 가락)
  morning:{title:'아침 햇살',credit:'글 · 곡 호감',staves:[[4,3,2,3,4,5,4],[2,3,4,5,4,3,2],[1,2,3,4,5,4,3],[5,4,3,4,2,1,2],[4,5,6,5,4,3,4],[3,2,1,2,3,2,1]].map((n,i)=>({
      ch:[['C','G'],['Am','F'],['F','C'],['G','C'],['C','F'],['G','C']][i],m:[n.slice(0,4).map(v=>[v,4]),[[n[4],4],[n[5],4],[n[6],2]]],
      rows:[['아침햇살비추듯','주님사랑내게와','나의작은노래로','주를높이찬양해','오늘도주와함께','기쁨으로걸어가'][i]]}))}};
window.sampleScore=async song=>{
  const S=SAMPLE_SONGS[song],sp=13,W=1400,top=230,gap=270,H=top+S.staves.length*gap+40,c=document.createElement('canvas');c.width=W;c.height=H;
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.fillStyle=x.strokeStyle='#161616';
  x.textAlign='center';x.font='700 52px "AppleMyungjo", serif';x.fillText(S.title,W/2,100);x.textAlign='right';x.font='22px "AppleMyungjo", serif';x.fillText(S.credit,W-60,170);
  const L=60,R=W-60;
  S.staves.forEach((st,s)=>{const y0=top+s*gap,y4=y0+4*sp,Y=v=>y4-v*sp/2;
    x.lineWidth=1.6;for(let k=0;k<5;k++){x.beginPath();x.moveTo(L,y0+k*sp);x.lineTo(R,y0+k*sp);x.stroke();}
    x.textAlign='left';x.font='124px "Apple Symbols", "Noto Music", serif';x.fillText('𝄞',L+4,y4+22);
    if(!s){x.font='700 27px "Times New Roman", serif';x.fillText('4',L+62,y0+2*sp-3);x.fillText('4',L+62,y4-3);}
    else{x.font='17px "Times New Roman", serif';x.fillText(String(1+s*st.m.length),L-2,y0-14);}
    const x0=L+(s?80:110),mw=(R-x0)/st.m.length,pos=[];
    const U={8:1,4:1.45,2:2.1};st.m.forEach((ms,mi)=>{const tot=ms.reduce((a,[,d])=>a+U[d],0);let t=0,u=0;
      x.font='700 25px "Helvetica Neue", Arial, sans-serif';x.textAlign='left';
      const chs=Array.isArray(st.ch[mi])?st.ch[mi]:[st.ch[mi]];chs.forEach((cn,k)=>x.fillText(cn,x0+mi*mw+14+k*mw/2,y0-30));
      ms.forEach(([v,d])=>{pos.push({x:x0+mi*mw+24+(u/tot)*(mw-30),v,d,beat:t});t+=4/d;u+=U[d];});
      x.lineWidth=mi===st.m.length-1&&s===S.staves.length-1?5:2;const bx=mi===st.m.length-1?R:x0+(mi+1)*mw;x.beginPath();x.moveTo(bx,y0);x.lineTo(bx,y4);x.stroke();});
    // 음표: 머리 · 덧줄 · 기둥 · 8분음표는 박마다 둘씩 묶음
    pos.forEach((p,i)=>{const y=Y(p.v);p.up=p.v<4;
      if(p.v<=-2){x.lineWidth=1.6;for(let v=-2;v>=p.v;v-=2){x.beginPath();x.moveTo(p.x-13,Y(v));x.lineTo(p.x+13,Y(v));x.stroke();}}
      x.save();x.translate(p.x,y);x.rotate(-.38);x.beginPath();x.ellipse(0,0,8.2,5.8,0,0,7);if(p.d===2){x.lineWidth=2.2;x.stroke();}else x.fill();x.restore();});
    for(let i=0;i<pos.length;i++){const p=pos[i],q=pos[i+1],pair=p.d===8&&q&&q.d===8&&p.beat%1===0&&q.beat===p.beat+.5;const g=pair?[p,q]:[p],up=g.reduce((a,o)=>a+o.v,0)/g.length<4;
      const sx=o=>o.x+(up?7.6:-7.6),end=up?Math.min(...g.map(o=>Y(o.v)))-3.3*sp:Math.max(...g.map(o=>Y(o.v)))+3.3*sp;
      x.lineWidth=2;g.forEach(o=>{x.beginPath();x.moveTo(sx(o),Y(o.v)+(up?-2:2));x.lineTo(sx(o),end);x.stroke();});
      if(pair){x.lineWidth=6;x.beginPath();x.moveTo(sx(p),end+(up?3:-3));x.lineTo(sx(q),end+(up?3:-3));x.stroke();i++;}
      else if(p.d===8){x.lineWidth=2;x.beginPath();x.moveTo(sx(p),end);x.quadraticCurveTo(sx(p)+14,end+(up?14:-14),sx(p)+9,end+(up?30:-30));x.stroke();}}
    // 가사: 음표마다 한 음절 (2절처럼 음절이 모자라면 끝 음표는 비워요)
    x.textAlign='center';x.font='600 28px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    st.rows.forEach((r,ri)=>[...r].forEach((ch,j)=>pos[j]&&x.fillText(ch,pos[j].x,y4+62+ri*40)));});
  return{blob:await new Promise(r=>c.toBlob(r,'image/png')),staves:S.staves.map(st=>st.rows),url:c.toDataURL('image/png')};};
