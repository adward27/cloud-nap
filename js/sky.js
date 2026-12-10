/* 구름멍 — 하늘 색 · 밤하늘 별 · 구석 나뭇가지 */
/* ---------- 하늘 색 ---------- */
const PAL={
  day:{s:[[38,112,196],[92,160,224],[176,212,240]],tint:[0,0,0,0],star:0,leaf:[44,92,40],leaf2:[78,128,50],leaf3:[30,66,32],bark:[62,44,30],glow:[255,250,232,.32,.04]},
  dusk:{s:[[46,58,120],[196,128,134],[250,190,138]],tint:[255,150,110,.3],star:.15,leaf:[34,44,34],leaf2:[52,58,38],leaf3:[24,32,28],bark:[36,28,24],glow:[255,178,120,.5,1]},
  night:{s:[[5,9,24],[12,20,46],[28,40,72]],tint:[18,26,58,.74],star:1,leaf:[7,12,10],leaf2:[10,16,12],leaf3:[5,9,8],bark:[6,7,8],glow:[170,190,255,.1,.1]}
};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const mixP=(a,b,t)=>({s:a.s.map((c,i)=>mix(c,b.s[i],t)),tint:mix(a.tint,b.tint,t),star:a.star+(b.star-a.star)*t,leaf:mix(a.leaf,b.leaf,t),leaf2:mix(a.leaf2,b.leaf2,t),leaf3:mix(a.leaf3,b.leaf3,t),bark:mix(a.bark,b.bark,t),glow:mix(a.glow,b.glow,t)});
const rgb=c=>`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`,rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
function phase(){
  if(S.time!=='auto')return PAL[S.time];
  let m;
  if(S.off!=null){const t=new Date(Date.now()+S.off*1000);m=t.getUTCHours()*60+t.getUTCMinutes()}
  else{const t=new Date();m=t.getHours()*60+t.getMinutes()}
  const sr=S.sunrise??450,ss=S.sunset??1040;
  const seg=(d,a,b,c)=>d<-40?a:d<0?mixP(a,b,(d+40)/40):d<40?mixP(b,c,d/40):c;
  return Math.abs(m-sr)<=Math.abs(m-ss)?seg(m-sr,PAL.night,PAL.dusk,PAL.day):seg(m-ss,PAL.day,PAL.dusk,PAL.night);
}
let P=PAL.day;
/* 밤하늘 별: 도시가 클수록(빛공해) 적게 — 서울 같은 대도시는 2~3개, 시골일수록 많이. 사용자가 조절하는 값은 없음
   위치는 지역마다 고정(같은 지역은 늘 같은 자리에 별) */
let stars=[];
// 별 그리기: 천천히 반짝임 + 점 둘레에만 아주 살짝 번지는 빛(테두리 느낌). 색은 흰색·푸른빛·노란빛 살짝씩
function drawStars(g,T){for(const st of stars){if(st.gone)continue;const x=st.x*W,y=st.y*H;
  const tw=.75+.25*Math.sin(T*st.f+st.ph)*Math.sin(T*st.f*.37+st.ph*2),a=P.star*st.a*tw*(1-st.y*.35);if(a<.02)continue;
  const r0=st.r*.7,R=st.r*4.0,gr=g.createRadialGradient(x,y,r0,x,y,R);   // 점 바로 바깥에서 시작해 금방 사라지는 얇은 빛
  gr.addColorStop(0,`rgba(${st.c},${.22*a})`);gr.addColorStop(1,`rgba(${st.c},0)`);g.fillStyle=gr;g.beginPath();g.arc(x,y,R,0,7);g.fill();
  g.fillStyle=`rgba(255,255,255,${Math.min(1,a*1.1)})`;g.beginPath();g.arc(x,y,r0,0,7);g.fill()}}
function starCount(pop){if(pop===undefined)return 6;if(pop==null)return 70;   // 아직 모르면 도시 기준, 찾아봐도 정보 없으면(작은 마을) 많게
  return pop>=5e6?3:pop>=1e6?6:pop>=3e5?14:pop>=1e5?28:pop>=2e4?55:110}
function makeStars(){const p=S.place,n=starCount(p.pop);let h=0;for(const ch of placeKey(p))h=(h*31+ch.charCodeAt(0))|0;
  const rnd=()=>{h=(h*1664525+1013904223)|0;return(h>>>0)/4294967296};   // 지역 좌표로 정해지는 난수 → 같은 지역은 같은 별자리
  const big=n<=14;   // 도시에선 밝은 별만 보이니까 크고 또렷하게
  const cols=['255,255,255','215,230,255','255,240,210','200,220,255'];
  stars=Array.from({length:n},(_,i)=>{const r=big?1.5+rnd()*.7:.5+rnd()*1.1;
    return{x:.04+rnd()*.92,y:.03+rnd()*(big?.5:.85),r,a:big?.9+rnd()*.1:.35+rnd()*.65,gone:0,f:1.2+rnd()*2.2,ph:rnd()*6.283,c:cols[rnd()*4|0]}})}
function drawSky(){
  P=phase();
  sx.setTransform(DPR,0,0,DPR,0,0);sx.globalAlpha=1;sx.globalCompositeOperation='source-over';
  const g=sx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,rgb(P.s[0]));g.addColorStop(.6,rgb(P.s[1]));g.addColorStop(1,rgb(P.s[2]));
  sx.fillStyle=g;sx.fillRect(0,0,W,H);
  const gl=P.glow,gx=W*.18,gy=H*gl[4],gr=sx.createRadialGradient(gx,gy,0,gx,gy,VM*.95);
  gr.addColorStop(0,rgba(gl,gl[3]));gr.addColorStop(1,rgba(gl,0));sx.fillStyle=gr;sx.fillRect(0,0,W,H);
  document.body.classList.toggle('night',P.star>.5);
  for(const k of['leaf','leaf2','leaf3','bark'])document.documentElement.style.setProperty('--'+k,rgb(P[k]));
  store.set('bg',{t:Date.now(),fx:S.time!=='auto',c:P.s.map(rgb),n:P.star>.5});   // 다음에 켤 때 JS가 뜨기 전 첫 화면 색(index.html 맨 위 스크립트가 씀)
}

/* ---------- 구석의 흐릿한 나뭇가지 ---------- */
function rng(seed){return()=>(seed=seed*16807%2147483647)/2147483647}
function tree(){
  const R=rng(11);let br='';const lv=['','',''];
  const limbs=[[440,-10,300,60,140,150,10],[344,34,320,150,262,250,6],[261,81,190,62,96,60,4],[202,115,140,175,64,226,3]];
  for(const[x0,y0,qx,qy,x1,y1,w]of limbs){
    br+=`<path d="M${x0} ${y0}Q${qx} ${qy} ${x1} ${y1}" stroke-width="${w}"/>`;
    for(let t=.3;t<=1.001;t+=.07){
      const u=1-t,x=u*u*x0+2*u*t*qx+t*t*x1,y=u*u*y0+2*u*t*qy+t*t*y1;
      for(let k=0;k<3;k++){const ex=(x+(R()-.5)*36).toFixed(1),ey=(y+(R()-.5)*30).toFixed(1),grp=R()<.45?0:R()<.6?1:2;
        lv[grp]+=`<ellipse cx="${ex}" cy="${ey}" rx="${(10+R()*9).toFixed(1)}" ry="${(4+R()*4).toFixed(1)}" transform="rotate(${(R()*360)|0} ${ex} ${ey})"/>`}
    }
  }
  // 가지(어두운 나무색) 위에 잎(초록 세 가지 톤)을 겹침
  $('tree').innerHTML=`<g class="br">${br}</g><g class="l3">${lv[2]}</g><g class="l1">${lv[0]}</g><g class="l2">${lv[1]}</g>`;
}
