/* 구름 보기 — 동작 */
{
const $=id=>document.getElementById(id);
const sky=$('sky'),cl=$('cl'),sx=sky.getContext('2d'),cx=cl.getContext('2d');
const DIRS=['북','북북동','북동','동북동','동','동남동','남동','남남동','남','남남서','남서','서남서','서','서북서','북서','북북서'];
const dirName=d=>DIRS[Math.round((((d%360)+360)%360)/22.5)%16];
const store={get(k,d){try{const v=localStorage.getItem('sky:'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('sky:'+k,JSON.stringify(v))}catch(e){}}};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const D=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sstep=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const S={fxWx:true,fxSe:true,place:store.get('place',{name:'서울',lat:37.5665,lon:126.978,pop:9.6e6}),cover:40,low:24,mid:12,high:10,wind:3,dir:290,
  mult:store.get('mult',1),tree:store.get('tree',true),time:store.get('time','auto'),live:false,err:false,sunrise:null,sunset:null,off:null,at:''};
let W=0,H=0,DPR=1,VM=1,F=1;

/* ---------- 카메라: 누워서 북쪽 하늘을 62° 올려다보는 시점 ----------
   월드 좌표(km): X=동, Y=북, Z=높이. 카메라는 원점(잔디 위 내 눈). */
const TH=62*D,FOV=72*D,cT=Math.cos(TH),sT=Math.sin(TH);
function proj(X,Y,Z){
  const z=Y*cT+Z*sT;          // 보는 방향으로의 깊이
  if(z<.0003)return null;   // 0.3m보다 가까우면 그리지 않음
  const y=-Y*sT+Z*cT;         // 화면 위쪽 성분(머리 쪽 = 천정 너머)
  return{x:W/2+X/z*F,y:H/2-y/z*F,s:F/z,z,elev:Math.atan2(Z,Math.hypot(X,Y))};
}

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
}

/* ---------- 구름 스프라이트 ---------- */
const TEXQ=1.8;   // ★ 구름 그림 해상도 배율(클수록 확대해도 선명, 대신 메모리·처음 그리는 시간 늘어남)
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]}
// 아래에서 본 구름: 두꺼운 가운데는 회색 그늘, 얇은 가장자리는 햇빛에 하얗게(실버 라이닝)
// 가장자리가 더 부드럽게 퍼지는 덩어리
function puff2(g,x,y,r,a){
  const gr=g.createRadialGradient(x,y,0,x,y,r);
  gr.addColorStop(0,`rgba(255,255,255,${a})`);gr.addColorStop(.45,`rgba(255,255,255,${a*.85})`);
  gr.addColorStop(.75,`rgba(255,255,255,${a*.35})`);gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();
}
// 작게 그린 뒤 크게 늘려서 전체를 한 번 더 흐릿하게(경계가 동글동글 끊겨 보이지 않게)
function soft(w,h,draw,k=.4){
  const[sm,sg]=canvas(Math.ceil(w*k),Math.ceil(h*k));sg.scale(k,k);draw(sg,w,h);
  const[c,g]=canvas(w,h);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(sm,0,0,w,h);return c;
}
// 그늘: 과녁처럼 한가운데만 어두운 대신 옅은 회색 얼룩 몇 개를 겹침
function shadeBlobs(g,w,h,n,a){
  const R=Math.random;g.globalCompositeOperation='source-atop';
  for(let i=0;i<n;i++){
    const x=w/2+(R()-.5)*w*.45,y=h/2+(R()-.5)*h*.4,rr=h*(.25+.2*R()),gr=g.createRadialGradient(x,y,0,x,y,rr);
    gr.addColorStop(0,`rgba(118,130,154,${a})`);gr.addColorStop(1,'rgba(118,130,154,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);
  }
  const lg=g.createLinearGradient(0,0,w,h);           // 해가 비치는 쪽 가장자리를 조금 더 밝게
  lg.addColorStop(0,'rgba(255,255,255,.22)');lg.addColorStop(.45,'rgba(255,255,255,0)');
  g.fillStyle=lg;g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';
}
/* 구름 질감 공통: 모양(마스크)을 받아서 '그 자리 두께만큼의 덩어리 + 바깥으로 부푼 가장자리 + 위는 밝고 아래는 그늘 + 뭉게뭉게 결'로 채움
   배경 구름과 도감 모양 구름이 같은 방법을 써서 질감이 똑같아요 */
function cloudTex(cw,chh,mask,o={}){
  const R=Math.random,gw=100,gh=Math.round(100*chh/cw),N=gw*gh,a0=o.alpha??1,rmax=o.rmax??15;
  const[mc,mg]=canvas(gw,gh);mask(mg,gw,gh);const px=mg.getImageData(0,0,gw,gh).data;
  const inside=new Uint8Array(N),dist=new Float32Array(N);let maxY=0,minY=gh,area=0;
  for(let i=0;i<N;i++)if(px[i*4+3]>127){inside[i]=1;area++;const y=i/gw|0;if(y>maxY)maxY=y;if(y<minY)minY=y}
  // 경계까지 거리(두께) — 앞뒤 두 번 훑는 빠른 거리 변환
  for(let i=0;i<N;i++)dist[i]=inside[i]?999:0;
  const at=(x,y)=>x<0||y<0||x>=gw||y>=gh?0:dist[y*gw+x];
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const i=y*gw+x;if(!inside[i])continue;
    dist[i]=Math.min(dist[i],at(x-1,y)+1,at(x,y-1)+1,at(x-1,y-1)+1.414,at(x+1,y-1)+1.414)}
  for(let y=gh-1;y>=0;y--)for(let x=gw-1;x>=0;x--){const i=y*gw+x;if(!inside[i])continue;
    dist[i]=Math.min(dist[i],at(x+1,y)+1,at(x,y+1)+1,at(x+1,y+1)+1.414,at(x-1,y+1)+1.414)}
  const nrm=(x,y)=>{const gx=at(x+1,y)-at(x-1,y),gy=at(x,y+1)-at(x,y-1),l=Math.hypot(gx,gy)||1;return[-gx/l,-gy/l]}; // 바깥 방향
  const pts=[];   // 격자 대신 무작위 위치에서 뽑아서 바둑판 무늬가 안 생기게
  for(let n=0;n<N/3.2;n++){const ix=1+R()*(gw-2)|0,iy=1+R()*(gh-2)|0;if(inside[iy*gw+ix])pts.push([ix+R()-.5,iy+R()-.5,dist[iy*gw+ix],ix,iy])}
  const c=soft(cw,chh,(g,w,h)=>{
    const u=w/gw,X=x=>x*u,Y=y=>y*u,flatY=Y(maxY-1.5);
    const fl=(py,r)=>o.flat&&py+r*.5>flatY?flatY-r*.5:py;                       // 바닥 평평하게
    // 1) 몸통: 덩어리 반지름 ≈ 그 자리 두께 → 윤곽은 지키면서 속은 꽉 차게
    for(const[x,y,d]of pts){if(R()>.55)continue;const r=Math.min(d*(.85+.35*R())+1.2,rmax)*u;puff2(g,X(x),fl(Y(y),r),r,.5*a0)}
    // 2) 가장자리: 작은 덩어리를 바깥으로 살짝 밀어서 몽글몽글(위쪽은 더 많이 = 햇빛 받는 뭉게뭉게)
    for(const[x,y,d,ix,iy]of pts){if(d>3.2)continue;const[nx,ny]=nrm(ix,iy);if(R()>(ny<0?.75:.45))continue;
      const r=(1.6+R()*2.4)*u*(o.small??1),push=r*(.25+.35*R());puff2(g,X(x)+nx*push,fl(Y(y)+ny*push,r),r,.62*a0)}
    // 3) 명암: 위는 밝게, 아래는 회청색 그늘
    g.globalCompositeOperation='source-atop';
    const bg=g.createLinearGradient(0,Y(minY),0,Y(maxY)),sd=o.shade??1;
    bg.addColorStop(0,'rgba(255,255,255,.2)');bg.addColorStop(.5,'rgba(255,255,255,0)');
    bg.addColorStop(.85,`rgba(118,130,154,${.18*sd})`);bg.addColorStop(1,`rgba(100,112,138,${.32*sd})`);
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    // 4) 뭉게뭉게 결: 두꺼운 곳 여기저기 '밝은 볼록 + 그 아래 그늘'을 겹쳐 콜리플라워 질감
    const thick=pts.filter(p=>p[2]>3);
    for(let i=0;i<Math.min(26,thick.length/4);i++){const[x,y,d]=thick[R()*thick.length|0],r=Math.min(d,10)*u*(.8+.5*R());
      let gr=g.createRadialGradient(X(x),Y(y)+r*.45,0,X(x),Y(y)+r*.45,r);gr.addColorStop(0,`rgba(118,130,154,${.13*sd})`);gr.addColorStop(1,'rgba(118,130,154,0)');
      g.fillStyle=gr;g.fillRect(0,0,w,h);
      gr=g.createRadialGradient(X(x),Y(y)-r*.25,0,X(x),Y(y)-r*.25,r*.75);gr.addColorStop(0,'rgba(255,255,255,.22)');gr.addColorStop(1,'rgba(255,255,255,0)');
      g.fillStyle=gr;g.fillRect(0,0,w,h)}
    if(o.deco)o.deco(g,u);
    g.globalCompositeOperation='source-over';
  },o.k??.46);
  c.area=area;return c;
}
// 무작위 뭉게구름 윤곽: 몸통 타원 + 둘레에 둥근 혹 여러 개
function blobMask(lobes,flatBase){return(g,w,h)=>{const R=Math.random;g.fillStyle='#fff';
  const cx=w/2,cy=flatBase?h*.62:h/2,bw=w*(.3+.07*R()),bh=(flatBase?h*.22:h*(.24+.05*R()));
  g.beginPath();g.ellipse(cx,cy,bw,bh,0,0,7);g.fill();
  for(let i=0;i<lobes;i++){const a=flatBase?Math.PI*(1.08+.84*R()):R()*6.283,rr=Math.min(w,h)*(.1+.13*R());
    const x=cx+Math.cos(a)*bw*(.4+.42*R()),y=cy+Math.sin(a)*bh*(.4+.42*R());   // 혹이 몸통에서 떨어져 보이지 않게 안쪽으로
    g.beginPath();g.arc(clamp(x,rr+3,w-rr-3),clamp(y,rr+3,h-rr-3),rr,0,7);g.fill()}
  if(flatBase){g.fillRect(cx-bw*.95,cy,bw*1.9,bh*.6)}}}
// 아래에서 본 구름
function below(kind){
  const R=Math.random;
  if(kind===2)return soft(420*TEXQ,120*TEXQ,(g,w,h)=>{ // 새털구름: 가늘고 길게 빗질한 듯
    const n=14+R()*8|0;
    for(let i=0;i<n;i++){const r=w*(.08+.12*R());g.save();g.translate(r+R()*(w-2*r),h*(.3+.4*R()));g.rotate((R()-.5)*.12);g.scale(1,.07+R()*.06);puff2(g,0,0,r,.32);g.restore()}
  });
  if(kind===1)return cloudTex(260*TEXQ,180*TEXQ,(g,w,h)=>{const R=Math.random;g.fillStyle='#fff';   // 중간 높이: 작은 조각들이 모인 얼룩
    for(let i=0,n=7+R()*6|0;i<n;i++){const rr=h*(.08+.08*R()),a=R()*6.283,d=Math.sqrt(R());
      g.beginPath();g.arc(w/2+Math.cos(a)*d*w*.3,h/2+Math.sin(a)*d*h*.26,rr,0,7);g.fill()}},{alpha:.62,rmax:8,small:.75,shade:.6});
  return cloudTex(340*TEXQ,250*TEXQ,blobMask(7+Math.random()*5|0,false),{rmax:16});                 // 낮은 뭉게구름
}
// 멀리 지평선 쪽에서 보이는 옆모습(바닥이 평평)
function side(){
  return cloudTex(340*TEXQ,170*TEXQ,blobMask(6+Math.random()*4|0,true),{flat:true,rmax:14,shade:1.2});
}

/* ---------- 구름 층과 움직임 ---------- */
// h: 고도(km), n: 구름 100%일 때 개수, sp: 위로 갈수록 바람이 강함
const LAY=[{h:1.5,n:64,sp:1},{h:4,n:54,sp:1.4},{h:9,n:28,sp:2}];
// 화면에 보이는 범위보다 조금 넓은 상자 안에서만 구름을 돌림(벗어나면 반대편으로)
const box=li=>{const h=LAY[li].h;return{x0:-3.2*h,x1:3.2*h,y0:-.9*h,y1:2.7*h}};
/* 구름 그림은 '시드(난수 씨앗)'로 만들어요. 같은 시드 = 같은 구름이라 지역별 하늘을 다시 불러와도 그대로.
   최근 그림 몇 장만 들고 있다가(메모리 절약), 조금씩 새 시드로 갈아 끼워서 하늘이 늘 새로운 구름으로 바뀌어요 */
function mulberry(a){return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function seeded(seed,fn){const r=Math.random;Math.random=mulberry(seed);try{return fn()}finally{Math.random=r}}
const newSeed=()=>Math.random()*4294967296>>>0;
let weirdPre=null;const TEX={},TCAP={a0:20,a1:20,a2:10,b:20},TGEN={a0:()=>below(0),a1:()=>below(1),a2:()=>below(2),b:()=>side()};
function tex(key,seed){if(seed<0){const c=weirdPre;weirdPre=null;return c||seeded(-seed,()=>weirdCloud(0))}   // 특이한 구름(시드가 음수): 돌려 쓰지 않고 그 구름 하나만
  const m=TEX[key]||(TEX[key]=new Map());let c=m.get(seed);
  if(c){m.delete(seed);m.set(seed,c);return c}
  c=seeded(seed,TGEN[key]);m.set(seed,c);if(m.size>TCAP[key])m.delete(m.keys().next().value);return c}
// 새로 생겨나는 구름에 줄 새 그림은 브라우저가 한가할 때 한 장씩 미리 만들어 둠(그 자리에서 만들면 살짝 끊김)
const NEWEVERY={a0:18,a1:14,a2:20,b:18,w:8},texReady={},texDue={};
const WEIRD=.03;   // ★ 새로 생겨나는 낮은 구름이 특이한 구름일 확률(하늘엔 한 번에 하나까지만)   // 층마다 몇 초에 한 번 새 모양을 섞을지
const idle=window.requestIdleCallback?f=>requestIdleCallback(f,{timeout:2000}):f=>setTimeout(f,50);
setInterval(()=>{if(document.hidden)return;const now=performance.now()/1000;
  for(const k of[...Object.keys(TGEN),'w']){if(texReady[k]||(texDue[k]||0)>now)continue;texDue[k]=now+NEWEVERY[k]*(.7+.6*Math.random());
    const sd=newSeed()||1;idle(()=>{texReady[k]={seed:sd,c:k==='w'?seeded(sd,()=>weirdCloud(0)):seeded(sd,TGEN[k])}});break}},2500);
// 구름 하나에 쓸 그림 고르기: 막 생겨나는 구름이면 미리 만들어 둔 새 그림을, 아니면 들고 있는 그림 중 하나를
function texFor(key,fresh){const m=TEX[key]||(TEX[key]=new Map()),r=texReady[key],w=texReady.w;
  if(key==='a0'&&fresh&&w&&Math.random()<WEIRD&&!clouds.some(o=>o.ai<0&&!o.fade)){texReady.w=null;weirdPre=w.c;return -w.seed}
  if(fresh&&r){texReady[key]=null;m.set(r.seed,r.c);if(m.size>TCAP[key])m.delete(m.keys().next().value);return r.seed}
  if(m.size<TCAP[key])return newSeed();
  const ks=[...m.keys()];return ks[Math.random()*ks.length|0]}

/* 특이한 구름: 정해진 모양이 아니라 붓질 몇 가지를 무작위로 골라 무작위 값으로 섞어 그린 윤곽.
   어떤 모양이 나올지는 만드는 사람도 몰라요 */
function weirdCloud(kind){
  const R=Math.random,rr=(a,b)=>a+(b-a)*R(),mid=kind===1;
  const cw=(mid?260:340)*TEXQ*rr(.85,1.35),chh=(mid?180:250)*TEXQ*rr(.6,1.2);
  const ops=[];   // 그릴 붓질 목록을 먼저 정해 둠(같은 시드면 같은 모양)
  const OPS=['blob','chain','scatter','fan','branch','wave','poly','ring'];
  ops.push(R()<.5?'blob':'chain');for(let i=0,n=1+R()*4|0;i<n;i++)ops.push(OPS[R()*OPS.length|0]);
  if(R()<.45)ops.push('bite');
  const mirror=R()<.25,rot=rr(-.5,.5),shear=R()<.3?rr(-.4,.4):0;
  const mask=(g0,w,h)=>{const[tc,g]=canvas(w,h);g.fillStyle=g.strokeStyle='#fff';g.lineCap=g.lineJoin='round';
    const m=Math.min(w,h),ix=w*.12,iy=h*.12,iw=w-2*ix,ih=h-2*iy,px=()=>ix+iw*rr(.15,.85),py=()=>iy+ih*rr(.15,.85);
    g.save();g.translate(w/2,h/2);g.rotate(rot*.3);g.transform(1,0,shear,1,0,0);g.translate(-w/2,-h/2);
    const dot=(x,y,r)=>{g.beginPath();g.arc(x,y,Math.max(1,r),0,7);g.fill()};
    for(const op of ops){
      if(op==='blob'){g.beginPath();g.ellipse(px(),py(),iw*rr(.12,.34),ih*rr(.12,.34),R()*3.14,0,7);g.fill()}
      else if(op==='chain'){let x=px(),y=py(),a=R()*6.283,r=m*rr(.06,.14);const n=6+R()*22|0,turn=rr(-.6,.6),jit=rr(0,.9);   // 구불구불 이어진 팔
        for(let i=0;i<n;i++){dot(x,y,r);a+=turn+(R()-.5)*jit;x=clamp(x+Math.cos(a)*r*.8,ix,ix+iw);y=clamp(y+Math.sin(a)*r*.8,iy,iy+ih);r=clamp(r*rr(.85,1.12),m*.03,m*.18)}}
      else if(op==='scatter'){const cx=px(),cy=py(),sp=m*rr(.1,.35);for(let i=0,n=5+R()*20|0;i<n;i++){const a=R()*6.283,d=Math.pow(R(),rr(.4,1.5))*sp;dot(clamp(cx+Math.cos(a)*d,ix,ix+iw),clamp(cy+Math.sin(a)*d,iy,iy+ih),m*rr(.02,.09))}}
      else if(op==='fan'){const cx=px(),cy=py(),n=2+R()*6|0,a0=R()*6.283,len=m*rr(.15,.4);   // 한 점에서 뻗어 나간 혹들
        for(let i=0;i<n;i++){const a=a0+i*6.283/n+(R()-.5)*.8,l=len*rr(.5,1.1);g.lineWidth=m*rr(.05,.13);g.beginPath();g.moveTo(cx,cy);g.lineTo(clamp(cx+Math.cos(a)*l,ix,ix+iw),clamp(cy+Math.sin(a)*l,iy,iy+ih));g.stroke()}
        dot(cx,cy,m*rr(.08,.16))}
      else if(op==='branch'){const br=(x,y,a,l,wd,d)=>{if(d<=0||l<4)return;const x2=clamp(x+Math.cos(a)*l,ix,ix+iw),y2=clamp(y+Math.sin(a)*l,iy,iy+ih);
          g.lineWidth=wd;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();const k=1+R()*2|0;for(let i=0;i<k;i++)br(x2,y2,a+rr(-.9,.9),l*rr(.55,.85),wd*.72,d-1)};
        br(px(),py(),R()*6.283,m*rr(.15,.3),m*rr(.07,.14),2+R()*3|0)}
      else if(op==='wave'){const y0=py(),amp=ih*rr(.05,.25),f=rr(.5,3),ph=R()*6.283;g.lineWidth=m*rr(.06,.16);g.beginPath();
        for(let x=ix+iw*rr(0,.3),e=ix+iw*rr(.7,1);x<=e;x+=4){const y=clamp(y0+Math.sin(x/iw*6.283*f+ph)*amp,iy,iy+ih);x===ix?g.moveTo(x,y):g.lineTo(x,y)}g.stroke()}
      else if(op==='poly'){const cx=px(),cy=py(),n=3+R()*7|0,rad=m*rr(.12,.32);g.lineWidth=m*rr(.04,.12);g.beginPath();
        for(let i=0;i<n;i++){const a=i*6.283/n+(R()-.5)*.9,d=rad*rr(.4,1.3);g.lineTo(clamp(cx+Math.cos(a)*d,ix,ix+iw),clamp(cy+Math.sin(a)*d,iy,iy+ih))}g.closePath();R()<.6?g.fill():0;g.stroke()}
      else if(op==='ring'){const cx=px(),cy=py(),r=m*rr(.12,.28);dot(cx,cy,r);g.globalCompositeOperation='destination-out';dot(cx+r*rr(-.25,.25),cy+r*rr(-.25,.25),r*rr(.3,.6));g.globalCompositeOperation='source-over'}
      else if(op==='bite'){g.globalCompositeOperation='destination-out';for(let i=0,n=1+R()*4|0;i<n;i++)dot(px(),py(),m*rr(.04,.12));g.globalCompositeOperation='source-over'}}
    g.restore();
    if(mirror){g.save();g.globalCompositeOperation='destination-over';g.translate(w,0);g.scale(-1,1);g.drawImage(tc,0,0);g.restore()}
    // 기울이고 돌리다 가장자리 밖으로 나간 부분이 잘리지 않게, 그린 모양을 안쪽 여백에 맞춰 다시 앉힘
    const d=g.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>40){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    if(x1<0){g0.fillStyle='#fff';g0.beginPath();g0.ellipse(w/2,h/2,w*.3,h*.25,0,0,7);g0.fill();return}
    const bw=x1-x0+1,bh=y1-y0+1,k=Math.min(w*.8/bw,h*.8/bh,1.15);
    g0.drawImage(tc,x0,y0,bw,bh,(w-bw*k)/2,(h-bh*k)/2,bw*k,bh*k)};
  return cloudTex(cw,chh,mask,mid?{alpha:rr(.5,.75),rmax:rr(6,10),small:rr(.6,1),shade:rr(.4,.8)}
    :{alpha:rr(.85,1),rmax:rr(10,18),small:rr(.7,1.4),shade:rr(.6,1.4),flat:R()<.2});
}
let clouds=[];
let nightOn=new Set(store.get('nightOn',[]));   // 켜 둔 밤 친구들(별똥별·반딧불이·오로라)
const noCloud=()=>S.sceneL==='starry';   // 별 가득한 밤만 구름 0 (오로라는 구름 사이로 비치게)
const targets=()=>noCloud()?[0,0,0]:[S.low,S.mid,S.high].map((v,i)=>Math.round(v/100*LAY[i].n));   // 별 가득한 밤엔 구름 0
function vel(){const to=(S.dir+180)*D;return[Math.sin(to),Math.cos(to)]} // 불어가는 방향(동, 북)
function make(li,fresh){
  const b=box(li),R=Math.random;
  const o={li,X:b.x0+R()*(b.x1-b.x0),Y:b.y0+R()*(b.y1-b.y0),size:li===0?.6+R()*1.1:li===1?1.2+R()*1.8:4+R()*6,
    age:fresh?0:15+R()*100,life:140+R()*180,j:.85+R()*.3,fade:false,fin:fresh?5:15,ai:texFor('a'+li,fresh),bi:li===0?texFor('b',fresh):0};
  o.a=tex('a'+li,o.ai);   // 어떤 시드의 구름 그림인지 기억(지역별 하늘 저장용)
  if(li===0)o.b=tex('b',o.bi);
  return o;
}
const live=li=>clouds.filter(o=>o.li===li&&!o.fade).length;
function fadeOut(o,sec){if(!o.fade)o.life0=o.life;o.fade=true;o.life=Math.min(o.life,o.age+sec)}
// 목표 개수에 맞춰 구름을 더하고 뺌. fast면 한 번에 차이의 1/3씩(지역 변경·슬라이더 조절 때 바로 티 나게)
function adjust(fast){
  const t=targets();
  for(let li=0;li<3;li++){
    const d=t[li]-live(li),k=fast?Math.ceil(Math.abs(d)/3):1;
    for(let i=0;i<k&&i<Math.abs(d);i++){
      if(d>0)clouds.push(make(li,true));
      else{const o=clouds.find(c=>c.li===li&&!c.fade);if(o)fadeOut(o,6)}
    }
  }
}
// 바로 맞춤: 모자라면 이미 다 보이는 구름으로 바로 채우고, 남으면 천천히 사라지게(지역 변경·슬라이더 조절)
function kick(){const t=targets();
  for(let li=0;li<3;li++){let d=t[li]-live(li);
    for(const o of clouds){if(d<=0)break;if(o.li===li&&o.fade&&o.age<o.life){o.fade=false;o.life=Math.max(o.life0||0,o.age+60);d--}}   // 사라지던 구름부터 되살림(왔다 갔다 해도 쌓이지 않게)
    while(d>0){clouds.push(make(li,false));d--}
    for(let i=clouds.length-1;i>=0&&d<0;i--)if(clouds[i].li===li&&!clouds[i].fade){fadeOut(clouds[i],6);d++}}}   // 줄일 땐 6초 동안 스르륵
function populate(){clouds=[];targets().forEach((n,li)=>{for(let i=0;i<n;i++)clouds.push(make(li,false))})}
/* 지역별 하늘 기억: 서울→제주→서울로 돌아오면 아까 그 서울 구름들이 그대로(떠나 있던 동안 바람에 흘러간 만큼만 이동)
   구름 1개당 숫자 9개라 지역 하나에 몇 KB 정도. 최근 12곳까지만, 6시간 지나면 새 하늘 */
const placeKey=p=>`${(+p.lat).toFixed(2)},${(+p.lon).toFixed(2)}`;
let SKIES=store.get('skies',{})||{};
function saveSky(){const k=placeKey(S.place);
  SKIES[k]={t:Date.now(),w:[S.wind,S.dir],c:clouds.filter(o=>!o.fade).map(o=>[o.li,+o.X.toFixed(3),+o.Y.toFixed(3),+o.size.toFixed(2),o.age|0,o.life|0,+o.j.toFixed(2),o.ai,o.bi])};
  const keys=Object.keys(SKIES).sort((a,b)=>SKIES[b].t-SKIES[a].t);for(const x of keys.slice(12))delete SKIES[x];
  store.set('skies',SKIES)}
function restoreSky(){const e=SKIES[placeKey(S.place)];if(!e||Date.now()-e.t>6*3600e3)return false;
  const dt=(Date.now()-e.t)/1000,to=(e.w[1]+180)*D,v0=(1+e.w[0]*1.6)*.006;
  clouds=e.c.map(([li,X,Y,size,age,life,j,ai,bi])=>{const b=box(li),v=v0*LAY[li].sp*j,bw=b.x1-b.x0,bh=b.y1-b.y0;
    X=((X+Math.sin(to)*v*dt-b.x0)%bw+bw)%bw+b.x0;Y=((Y+Math.cos(to)*v*dt-b.y0)%bh+bh)%bh+b.y0;   // 떠나 있던 시간만큼 흘려보냄
    const o={li,X,Y,size,age:Math.min(age,life-20),life,j,fade:false,fin:15,ai,bi,a:tex('a'+li,ai)};
    if(li===0)o.b=tex('b',bi);return o});
  return true}
// 지역 바꾸기: 지금 하늘은 저장하고, 새 지역은 기억해 둔 하늘이 있으면 그걸로, 없으면 새로 리셋
function switchPlace(p){saveSky();S.place=p;store.set('place',p);if(!restoreSky())clouds=[];makeStars();drawSky()}
addEventListener('pagehide',saveSky);
setInterval(saveSky,60e3);

// 바탕화면 모드(#wallpaper): 버튼 숨김, 30fps로 제한해 전력 절약
const WALL=location.hash==='#wallpaper'||document.documentElement.classList.contains('is-plash-app');
if(WALL)document.body.classList.add('wall');
let last=performance.now();
function frame(now){
  if(WALL&&now-last<32){requestAnimationFrame(frame);return}
  const dt=penOn?0:Math.min(.1,(now-last)/1000);last=now;   // 펜 쓰는 동안 하늘 멈춤
  const[ux,uy]=vel(),v0=(1+S.wind*1.6)*.006*S.mult*(RM?.5:1); // km/s, 보기 좋게 약간 빠르게
  for(let i=0;i<clouds.length;i++){
    const o=clouds[i],b=box(o.li),v=v0*LAY[o.li].sp*o.j;
    o.X+=ux*v*dt;o.Y+=uy*v*dt;o.age+=dt;
    const bw=b.x1-b.x0,bh=b.y1-b.y0;
    if(o.X>b.x1)o.X-=bw;else if(o.X<b.x0)o.X+=bw;
    if(o.Y>b.y1)o.Y-=bh;else if(o.Y<b.y0)o.Y+=bh;
    if(o.age>o.life){if(o.fade||live(o.li)>targets()[o.li])clouds.splice(i--,1);else clouds[i]=make(o.li,true)}
  }
  // 화면 배율이 바뀌었거나(모니터 이동·확대) 절전 후 캔버스가 초기화된 경우 다시 맞춤
  if(cl.width!==Math.round(innerWidth*baseDPR()*SHOTX))resize();
  else if(sx.getTransform&&sx.getTransform().a!==DPR)drawSky();
  cx.setTransform(DPR,0,0,DPR,0,0);
  cx.globalCompositeOperation='source-over';cx.globalAlpha=1;cx.clearRect(0,0,W,H);
  const vis=[];
  for(const o of clouds){
    const p=proj(o.X,o.Y,LAY[o.li].h);if(!p)continue;
    const w=o.size*p.s;if(w<3)continue;
    if(p.x+w<0||p.x-w>W||p.y+w<0||p.y-w>H)continue;
    vis.push([p.z,o,p,w]);
  }
  vis.sort((a,b)=>b[0]-a[0]); // 먼 구름부터 그리기
  for(const[,o,p,w]of vis){
    const a=clamp(Math.min(o.age/(o.fin||15),(o.life-o.age)/(o.fade?6:15)),0,1)*sstep(p.elev,9*D,34*D);
    if(a<.01)continue;
    const sq=clamp(Math.sin(p.elev)*1.05,.25,1);          // 비스듬히 볼수록 납작하게
    const sw=o.b?1-sstep(p.elev,22*D,50*D):0;             // 지평선 쪽은 옆모습으로
    const hb=w*o.a.height/o.a.width*sq;
    if(sw<.99){cx.globalAlpha=a*(1-sw);cx.drawImage(o.a,p.x-w/2,p.y-hb/2,w,hb)}
    if(sw>.01){const hs=w*o.b.height/o.b.width;cx.globalAlpha=a*sw;cx.drawImage(o.b,p.x-w/2,p.y-hs*.7,w,hs)}
  }
  cx.globalAlpha=1;
  actors=actors.filter(a=>a.capt?a.capt.k<1:a.upd(dt));             // UFO에 납치되는 중이면 제자리에 멈춘 채 끌려감
  for(const a of actors)if(!a.top){cx.save();
    if(a.capt){const c=a.capt,to=c.to(),k=c.k,tx=c.s0.x+(to.x-c.s0.x)*k,ty=c.s0.y+(to.y-c.s0.y)*k+Math.sin(k*14)*4*(1-k),sc=1-.9*k;
      cx.globalAlpha=1-sstep(k,.85,1);cx.translate(tx,ty);cx.scale(sc,sc);cx.translate(-c.s0.x,-c.s0.y)}
    a.draw(cx);cx.restore()}
  if(frame.once){const[rc,rg]=canvas(cl.width,cl.height);rg.drawImage(cl,0,0);rawL=rc}   // 찰칵용: 구름·하늘 친구들만(밤 색·별·하늘빛 입히기 전)
  if(wantMask){wantMask=false;const[mc,mg]=canvas(cl.width,cl.height);mg.drawImage(cl,0,0);cloudMask=mc;if(ink){ink.mask=mc;ink.dirty=true}}   // 펜 켠 순간의 구름 모양(크레파스용)
  cx.globalCompositeOperation='source-atop';
  const hz=cx.createLinearGradient(0,H*.45,0,H);hz.addColorStop(0,rgba(P.s[2],0));hz.addColorStop(1,rgba(P.s[2],.5));
  cx.fillStyle=hz;cx.fillRect(0,0,W,H);                   // 먼 구름은 공기에 흐려짐
  if(P.tint[3]>0){cx.fillStyle=rgba(P.tint,P.tint[3]);cx.fillRect(0,0,W,H)}
  cx.globalCompositeOperation='source-over';
  for(const a of actors){if(a.top){cx.save();a.draw(cx);cx.restore()}else if(a.drawTop){cx.save();a.drawTop(cx);cx.restore()}} // 불빛은 밤 색조 위에 그려야 빛나 보임
  for(const a of actors)if(a.under){cx.save();cx.globalCompositeOperation='destination-over';a.under(cx);cx.restore()}
  for(const a of actors)if(a.underBg){cx.save();cx.globalCompositeOperation='destination-over';a.underBg(cx);cx.restore()}   // 하늘 바탕 자체(별 가득한 밤의 까만 하늘)는 오로라 등 모든 것 뒤에   // 무지개처럼 구름 뒤에 있어야 하는 것
  if(P.star>.02){cx.save();cx.globalCompositeOperation='destination-over';drawStars(cx,now/1000);cx.restore()}   // 별은 구름·나무 뒤에(이미 그린 것 아래로)
  if(!frame.once)requestAnimationFrame(frame);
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

let SHOTX=1;   // 찰칵하는 순간만 1보다 커짐(고해상도로 한 장 그리기)
const baseDPR=()=>Math.min(devicePixelRatio||1,2);
function resize(){
  DPR=baseDPR()*SHOTX;W=innerWidth;H=innerHeight;VM=Math.max(1,Math.min(W,H));
  F=(Math.min(H,W*1.25)/2)/Math.tan(FOV/2); // 세로 화면에선 구름이 너무 커지지 않게
  for(const c of[sky,cl]){c.width=Math.round(W*DPR);c.height=Math.round(H*DPR)}
  sx.setTransform(DPR,0,0,DPR,0,0);cx.setTransform(DPR,0,0,DPR,0,0);
  drawSky();
}

/* ---------- 날씨 불러오기 ---------- */
const BLOCKED='이 화면(Claude 미리보기)은 보안 정책상 외부 서버 통신을 막아서 지금은 직접 조절만 돼요. 이 파일을 PC 브라우저에서 열거나 배포하면 실제 날씨로 움직여요.';
const note=t=>{$('note').textContent=t};
const msg=t=>{$('msg').textContent=t};
// 인구를 모르는 지역(예전에 저장된 지역, 내 위치)은 이름으로 한 번 찾아서 별 개수를 정함
const METRO={서울:9.6e6,부산:3.3e6,인천:3e6,대구:2.4e6,대전:1.45e6,광주:1.4e6,울산:1.1e6,세종:3.9e5};   // 특별·광역시는 바로
async function fillPop(){const p=S.place,t=(p.name||'').split(' '),m=METRO[(t[0]||'').replace(/(특별자치시|특별시|광역시)$/,'')];
  if(m){if(p.pop!==m){p.pop=m;store.set('place',p);makeStars()}return}            // 서울 마포구 … → 서울 인구로(예전에 잘못 저장된 값도 고침)
  if(p.pop!==undefined)return;
  const q=(t.find(w=>/[시군]$/.test(w))||t[0]||'').replace(/(특별시|광역시|시|군)$/,'');
  try{const r=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=ko`);
    const L=((await r.json()).results||[]).filter(g=>!p.mine||g.country_code==='KR').sort((a,b)=>(b.population||0)-(a.population||0));
    p.pop=L[0]?.population??null}catch(e){return}store.set('place',p);makeStars();drawSky()}
async function load(snap){
  const p=S.place;fillPop();
  const u=`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,precipitation&daily=sunrise,sunset&timezone=auto&wind_speed_unit=ms&forecast_days=1`;
  try{
    const r=await fetch(u);if(!r.ok)throw new Error(r.status);
    const j=await r.json(),c=j.current||{};
    S.cover=Math.round(c.cloud_cover??0);
    const has=c.cloud_cover_low!=null;
    S.low=has?c.cloud_cover_low:S.cover*.6;S.mid=has?c.cloud_cover_mid:S.cover*.3;S.high=has?c.cloud_cover_high:S.cover*.25;
    S.wind=c.wind_speed_10m??0;S.gust=c.wind_gusts_10m??S.wind*1.5;S.dir=c.wind_direction_10m??270;S.off=j.utc_offset_seconds??null;
    const mm=s=>{const m=/T(\d\d):(\d\d)/.exec(s||'');return m?+m[1]*60+ +m[2]:null};
    S.sunrise=mm(j.daily?.sunrise?.[0]);S.sunset=mm(j.daily?.sunset?.[0]);
    const wc=c.weather_code??0;S.wx=wc===45||wc===48?'fog':(wc>=71&&wc<=77)||wc===85||wc===86?'snow':(wc>=51&&wc<=67)||(wc>=80&&wc<=82)||wc>=95?'rain':null;S.precip=c.precipitation||0;
    S.live=true;S.err=false;S.at=String(c.time||'').slice(11,16);msg('');
    note('구름 양·바람은 Open-Meteo 실시간 날씨예요. 15분마다 새로 불러와요.');
  }catch(e){S.live=false;S.err=true;note(BLOCKED);if($('msg').textContent)msg('실시간 날씨를 불러오지 못했어요. 아래 안내를 확인해주세요.')}
  sync();info();drawSky();if(snap)kick();checkScenes();liveWeather();applyScene();if(dexEl.classList.contains('open')&&dexTab==='scene')renderDex();   // 지역을 바꾸거나 처음 켤 땐 개수를 즉시 맞춤(같은 날씨면 그대로라서 여러 번 눌러도 안 바뀜). 15분 새로고침은 천천히
}
/* 국내 지역: 한글로 쳐도 바로 찾게 시·군(+서울 구, 도 이름)을 좌표와 함께 직접 연결. '이름/다른 이름…;위도;경도;인구(만 명)'
   '제주', '제주도', 'jeju' 모두 제주로. 도 이름은 도청 있는 곳으로(경기→수원, 강원→춘천 …) */
const KR_DATA=`서울/서울특별시/seoul;37.5665;126.978;960
부산/부산광역시/busan;35.1796;129.0756;330
인천/인천광역시/incheon;37.4563;126.7052;300
대구/대구광역시/daegu;35.8714;128.6014;240
대전/대전광역시/daejeon;36.3504;127.3845;145
광주/광주광역시/gwangju;35.1595;126.8526;140
울산/울산광역시/ulsan;35.5384;129.3114;110
세종/세종특별자치시/sejong;36.48;127.289;39
제주/제주도/제주시/제주특별자치도/jeju/jejudo;33.4996;126.5312;49
서귀포;33.2541;126.56;18
수원/경기/경기도;37.2636;127.0286;119
성남/분당/판교;37.42;127.1265;92
고양/일산;37.6584;126.832;107
용인;37.2411;127.1776;108
부천;37.5034;126.766;78
안산;37.3219;126.8309;63
안양;37.3943;126.9568;54
남양주;37.636;127.2165;73
화성/동탄;37.1995;126.8312;95
평택;36.9921;127.1129;59
의정부;37.7381;127.0337;46
시흥;37.38;126.8029;52
파주;37.76;126.78;50
김포;37.6153;126.7156;48
광명;37.4786;126.8646;28
경기 광주/경기광주;37.4295;127.255;39
군포;37.3617;126.9352;26
하남;37.5393;127.2147;33
오산;37.1499;127.0773;23
이천;37.272;127.435;22
안성;37.008;127.2797;19
의왕;37.3447;126.9683;16
양주;37.7853;127.0458;25
구리;37.5943;127.1296;19
포천;37.8949;127.2003;15
동두천;37.9036;127.0606;9
과천;37.4292;126.9876;8
여주;37.2983;127.637;11
양평;37.4917;127.4876;12
가평;37.8315;127.5105;6
연천;38.0966;127.0748;4
춘천/강원/강원도/강원특별자치도;37.8813;127.7298;28
원주;37.3422;127.9202;36
강릉;37.7519;128.8761;21
동해;37.5247;129.1143;9
태백;37.1641;128.9856;4
속초;38.207;128.5918;8
삼척;37.45;129.165;6
홍천;37.697;127.8888;7
횡성;37.4917;127.985;5
영월;37.1837;128.4617;4
평창;37.3708;128.3903;4
정선;37.3807;128.6608;4
철원;38.1466;127.3132;4
화천;38.1063;127.7082;2
양구;38.1101;127.9897;2
인제;38.0697;128.1707;3
강원 고성/강원고성;38.3806;128.4679;3
양양;38.0754;128.6189;3
청주/충북/충청북도;36.6424;127.489;85
충주;36.991;127.9259;21
제천;37.1326;128.191;13
보은;36.4894;127.7295;3
옥천;36.3063;127.5714;5
영동;36.175;127.7764;5
증평;36.7853;127.5814;4
진천;36.8554;127.4356;8
괴산;36.8154;127.7866;4
음성;36.9403;127.6905;9
단양;36.9845;128.3655;3
천안;36.8151;127.1139;66
공주;36.4465;127.119;10
보령/대천;36.3334;126.6127;10
아산;36.7898;127.0019;34
서산;36.7848;126.4503;17
논산;36.1872;127.0987;11
계룡;36.2743;127.2489;4
당진;36.8898;126.6459;17
금산;36.1088;127.4882;5
부여;36.2757;126.9098;6
서천;36.0803;126.6919;5
청양;36.4593;126.8022;3
홍성/충남/충청남도;36.6013;126.6608;10
예산;36.6826;126.8449;8
태안;36.7456;126.298;6
전주/전북/전라북도/전북특별자치도;35.8242;127.148;65
군산;35.9676;126.7366;26
익산;35.9483;126.9577;27
정읍;35.5699;126.8559;10
남원;35.4164;127.3904;8
김제;35.8036;126.8809;8
완주;35.9046;127.1622;9
진안;35.7917;127.4249;2
무주;36.0068;127.6608;2
장수;35.6474;127.5212;2
임실;35.6178;127.289;3
순창;35.3744;127.1374;3
고창;35.4358;126.702;5
부안;35.7317;126.733;5
목포;34.8118;126.3922;21
여수;34.7604;127.6622;27
순천;34.9506;127.4872;28
나주;35.016;126.7108;12
광양;34.9407;127.6959;15
담양;35.3211;126.9882;5
곡성;35.282;127.292;3
구례;35.2025;127.4627;2
고흥;34.6111;127.285;6
보성;34.7715;127.08;4
화순;35.0645;126.9864;6
장흥;34.6817;126.907;3
강진;34.642;126.7672;3
해남;34.5733;126.599;7
영암;34.8001;126.6968;5
무안/전남/전라남도;34.9904;126.4817;9
함평;35.066;126.5165;3
영광;35.2772;126.512;5
장성;35.3018;126.7847;4
완도;34.311;126.7551;5
진도;34.4868;126.2635;3
신안;34.8333;126.3517;4
포항;36.019;129.3435;50
경주;35.8562;129.2247;25
김천;36.1398;128.1136;14
안동/경북/경상북도;36.5684;128.7294;15
구미;36.1195;128.3446;41
영주;36.8057;128.6241;10
영천;35.9733;128.9386;10
상주;36.411;128.159;9
문경;36.5865;128.1867;7
경산;35.8251;128.7414;27
군위;36.2428;128.5728;2
의성;36.3527;128.697;5
청송;36.4359;129.0571;2
영양;36.6667;129.1124;2
영덕;36.415;129.3653;3
청도;35.6474;128.734;4
고령;35.726;128.263;3
성주;35.919;128.2829;4
칠곡;35.9955;128.4017;11
예천;36.6577;128.4529;5
봉화;36.8931;128.7325;3
울진;36.993;129.4004;5
울릉/울릉도/독도;37.4844;130.9057;1
창원/경남/경상남도;35.228;128.6811;101
마산;35.214;128.58;101
진해;35.1333;128.71;101
진주;35.18;128.1076;34
통영;34.8544;128.4332;12
사천;35.0036;128.0643;11
김해;35.2285;128.8894;53
밀양;35.5038;128.7467;10
거제;34.8806;128.6211;24
양산;35.335;129.0373;35
의령;35.3222;128.2617;3
함안;35.2725;128.4065;6
창녕;35.5444;128.4924;6
고성/경남 고성/경남고성;34.973;128.3223;5
남해;34.8377;127.8924;4
하동;35.0674;127.7513;4
산청;35.4156;127.8734;3
함양;35.5205;127.7251;4
거창;35.6867;127.9095;6
합천;35.5666;128.1658;4
부산 해운대구/해운대;35.1631;129.1636;330
부산 기장군/기장;35.2445;129.2222;330
인천 강화군/강화/강화도;37.7473;126.4878;7
대구 달성군/달성;35.7746;128.4312;240
서울 강남구/강남;37.5172;127.0473;960
서울 강동구/강동;37.5301;127.1238;960
서울 강북구/강북;37.6396;127.0257;960
서울 강서구/강서;37.5509;126.8495;960
서울 관악구/관악;37.4784;126.9516;960
서울 광진구/광진;37.5385;127.0823;960
서울 구로구/구로;37.4954;126.8874;960
서울 금천구/금천;37.4569;126.8955;960
서울 노원구/노원;37.6542;127.0568;960
서울 도봉구/도봉;37.6688;127.0471;960
서울 동대문구/동대문;37.5744;127.0396;960
서울 동작구/동작;37.5124;126.9393;960
서울 마포구/마포/홍대;37.5663;126.9019;960
서울 서대문구/서대문/신촌;37.5791;126.9368;960
서울 서초구/서초;37.4837;127.0324;960
서울 성동구/성동/성수;37.5633;127.0371;960
서울 성북구/성북;37.5894;127.0167;960
서울 송파구/송파/잠실;37.5145;127.1059;960
서울 양천구/양천/목동;37.517;126.8665;960
서울 영등포구/영등포/여의도;37.5264;126.8962;960
서울 용산구/용산/이태원;37.5324;126.9906;960
서울 은평구/은평;37.6027;126.9291;960
서울 종로구/종로;37.5735;126.979;960
서울 중구/중구/명동;37.5641;126.9979;960
서울 중랑구/중랑;37.6066;127.0927;960`;
const KR=(()=>{const m=new Map(),nk=t=>t.toLowerCase().replace(/\s+/g,'');
  for(const line of KR_DATA.split('\n')){const[ns,la,lo,pp]=line.split(';'),names=ns.split('/'),e={name:names[0],lat:+la,lon:+lo,pop:+pp*1e4};
    for(const n of names){const k=nk(n);if(!m.has(k))m.set(k,e)}}
  for(const[k,e]of[...m])if(/^[가-힣]+$/.test(k))for(const sf of['시','군','구'])if(!m.has(k+sf))m.set(k+sf,e);   // '부산시', '양평군'처럼 붙여 써도
  return{find(q){const k=nk(q),strip=t=>t.replace(/(특별자치도|특별자치시|특별시|광역시|시|군|구|도|읍|면)$/,'');
    if(m.has(k))return m.get(k);if(m.has(strip(k)))return m.get(strip(k));
    const ws=q.trim().split(/\s+/);for(let i=ws.length-1;i>=0;i--){const w=nk(ws[i]);if(m.has(w))return m.get(w);if(m.has(strip(w)))return m.get(strip(w))}   // '경남 진주시 가좌동' → 진주
    return null}}})();
async function find(){
  const q=$('q').value.trim();if(!q)return;
  const kr=KR.find(q);if(kr){msg('');openPlace(false);$('q').value='';switchPlace({name:kr.name,lat:kr.lat,lon:kr.lon,pop:kr.pop});await load(true);return}   // 국내 지역은 표에서 바로
  msg('찾는 중…');
  try{
    const hangul=/[가-힣]/.test(q);
    const r=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=ko`);
    const L=(await r.json()).results||[],g=(hangul&&L.find(x=>x.country_code==='KR'))||L[0];   // 한글이면 국내 결과 먼저
    if(!g){msg(`'${q}'(으)로는 지역을 못 찾았어요. 시·군 이름(예: 강릉, 양평군)이나 영어 이름(예: Tokyo)으로 해보세요.`);return}
    openPlace(false);$('q').value='';switchPlace({name:g.name,lat:g.latitude,lon:g.longitude,pop:g.population??null});
    await load(true);
  }catch(e){msg('지역 검색 서버에 접속하지 못했어요.');note(BLOCKED)}
}

/* ---------- 화면 표시와 조작 ---------- */
function sync(){
  const cvv=noCloud()?0:Math.round(S.cover);$('cv').value=cvv;$('ws').value=S.wind;$('wd').value=Math.round(S.dir);$('sp').value=S.mult;
  $('cvo').textContent=cvv+'%';$('wso').textContent=(+S.wind).toFixed(1)+' m/s';
  $('wdo').textContent=dirName(S.dir)+'풍';$('spo').textContent='×'+S.mult;
  for(const b of $('seg').children)b.setAttribute('aria-pressed',b.dataset.t===S.time);
  for(const b of $('treeSeg').children)b.setAttribute('aria-pressed',(b.dataset.v==='1')===S.tree);
  document.body.classList.toggle('notree',!S.tree);
  $('vol').value=A.vol;$('volo').textContent=Math.round(A.vol*100)+'%';$('vfx').value=A.vfx;$('vfxo').textContent=Math.round(A.vfx*100)+'%';
}
function info(){
  $('ttl').textContent=`${S.place.name} 하늘`;
  $('now').textContent=`구름 ${noCloud()?0:Math.round(S.cover)}% · ${dirName(S.dir)}풍 ${(+S.wind).toFixed(1)}m/s`;
  
  $('src').textContent=S.live?`실시간 날씨${S.place.mine?' · 내 위치':''} · ${S.at} 기준`:S.err?'예시 하늘 · 실시간 날씨를 못 불러왔어요':'직접 만든 하늘';
}
function manual(){
  if(S.sceneL==='starry'){const v0=+$('cv').value;setL(null);$('cv').value=v0;toast('별 가득한 밤을 껐어요')}
  const v=+$('cv').value;
  S.live=false;S.err=false;S.cover=v;S.low=v*.85;S.mid=v*.4;S.high=v*.25;S.wind=+$('ws').value;S.gust=S.wind*1.5;S.dir=+$('wd').value;
  sync();info();kick();
}
for(const id of['cv','ws','wd'])$(id).addEventListener('input',manual);
$('sp').addEventListener('input',()=>{S.mult=+$('sp').value;store.set('mult',S.mult);sync()});
$('seg').addEventListener('click',e=>{const t=e.target.closest('button')?.dataset.t;if(!t)return;
  if(S.sceneL){const sc=SCENES.find(x=>x.id===S.sceneL);if(sc&&sc.time!==t){setL(null,true);toast(`하늘빛을 껐어요 · 시간대를 바꿔서`)}}   // 하늘빛은 제 시간대가 있어서, 다른 시간대를 고르면 꺼짐
  S.time=t;store.set('time',t);store.set('timePrev',null);sync();drawSky()});
$('treeSeg').addEventListener('click',e=>{const v=e.target.closest('button')?.dataset.v;if(v==null)return;S.tree=v==='1';store.set('tree',S.tree);sync()});
$('go').addEventListener('click',find);
$('q').addEventListener('keydown',e=>{if(e.key==='Enter')find()});
$('live').addEventListener('click',()=>{   // 실제 날씨 적용: 실시간 구름·바람 + 날씨·계절 풍경을 자동(지금 실제 날씨·계절)으로
  if(S.sceneL)setL(null,true);for(const id of[...nightOn])setNight(id,false);S.time='auto';   // 실제 날씨가 최우선: 하늘빛·밤 친구들(오로라·별똥별·반딧불이) 모두 끔
 store.set('time','auto');store.set('timePrev',null);   // 하늘빛은 끄고, 시간대도 지금 실제 낮·밤으로
  S.sceneW='auto';S.sceneS='auto';saveFx();sync();drawSky();applyScene();liveWeather();
  openPlace(false);msg('불러오는 중…');load(true).then(()=>{if(!S.err)toast('실제 날씨를 적용했어요 · 날씨·계절·시간대 자동')})});
// 좌표 → 동네 주소(BigDataCloud 무료 역지오코딩: 키 없이 브라우저에서 '지금 기기 위치'로만 쓰는 용도)
async function addrOf(lat,lon){
  try{const r=await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ko`);
    if(!r.ok)return null;const j=await r.json(),ad=(j.localityInfo?.administrative||[]).filter(a=>a.adminLevel>=4&&a.name);
    const lv=(a,b)=>ad.filter(x=>x.adminLevel>=a&&x.adminLevel<=b).sort((x,y)=>x.adminLevel-y.adminLevel)[0]?.name;
    const short=n=>n?.replace(/(특별자치시|특별자치도|특별시|광역시)$/,'').replace(/^(경기|강원|충청북|충청남|전라북|전라남|경상북|경상남|전북)도?$/,m=>m.replace(/도$/,''));
    const parts=[short(lv(4,4)||j.principalSubdivision),lv(5,7)||j.city,lv(8,10)||j.locality].filter(Boolean);
    return[...new Set(parts)].join(' ')||null}catch(e){return null}
}
$('me').addEventListener('click',()=>{
  if(!navigator.geolocation){msg('이 브라우저에서는 위치를 쓸 수 없어요. 지역 이름으로 찾아주세요.');return}
  msg('위치 확인 중…');
  navigator.geolocation.getCurrentPosition(async p=>{const lat=p.coords.latitude,lon=p.coords.longitude;
    const np={name:await addrOf(lat,lon)||'내 위치',lat,lon,mine:true};                  // '서울 마포구 합정동'처럼 동네 이름으로
    openPlace(false);if(placeKey(np)!==placeKey(S.place))switchPlace(np);else{S.place=np;store.set('place',np)}load(true)},
    ()=>msg('위치를 받지 못했어요. 지역 이름으로 찾아주세요.'),{timeout:8000});
});
const sheet=$('sheet');
// 지역 바꾸기: 왼쪽 아래 지역 카드를 누르면 바로 위로 작은 창이 열림(지역 이름이 보이는 곳에서 바로 바꾸기)
const placeBox=$('placeBox'),placeCard=$('card');
function openPlace(on){placeBox.classList.toggle('open',on);placeCard.setAttribute('aria-expanded',on);
  if(on){openSheet(false);openDex(false);placeBox.style.bottom=(innerHeight-placeCard.getBoundingClientRect().top+10)+'px';placeBox.style.width=placeCard.getBoundingClientRect().width+'px';   // 카드와 같은 너비로
    if(matchMedia('(pointer:fine)').matches)setTimeout(()=>$('q').focus(),60)}}   // 마우스로 열면 바로 입력(휴대폰은 키보드가 확 올라오지 않게)
placeCard.addEventListener('click',e=>{e.stopPropagation();openPlace(!placeBox.classList.contains('open'))});
placeCard.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openPlace(!placeBox.classList.contains('open'))}});
placeBox.addEventListener('click',e=>e.stopPropagation());
document.addEventListener('click',()=>openPlace(false));
addEventListener('resize',()=>{if(placeBox.classList.contains('open')){const r=placeCard.getBoundingClientRect();placeBox.style.bottom=(innerHeight-r.top+10)+'px';placeBox.style.width=r.width+'px'}});
function openSheet(on){if(on)openPlace(false);sheet.classList.toggle('open',on);$('adj').setAttribute('aria-expanded',on);$('adj').classList.toggle('on',on)}
$('adj').addEventListener('click',e=>{e.stopPropagation();openSheet(!sheet.classList.contains('open'))});
$('hid').addEventListener('click',e=>{e.stopPropagation();openSheet(false);document.body.classList.add('hide')});
sheet.addEventListener('click',e=>e.stopPropagation());
document.addEventListener('click',()=>document.body.classList.remove('hide'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){openSheet(false);openPlace(false);document.body.classList.remove('hide')}});
const fsBtn=$('fs');
if(!document.documentElement.requestFullscreen)fsBtn.hidden=true;
fsBtn.addEventListener('click',e=>{
  e.stopPropagation();
  try{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();p&&p.catch&&p.catch(()=>{fsBtn.hidden=true})}catch(err){fsBtn.hidden=true}
});

/* ---------- 소리: 음원 파일 없이 Web Audio로 바람·풀잎 소리 합성 ----------
   소리 크기·강약 = 풍속과 돌풍, 좌우 위치 = 풍향(서풍이면 왼쪽에서 불어옴) */
const LOUD=2.4;   // ★ 전체 소리 키우기 배율(예전 1). 더 크게 하려면 3 정도까지
const A={ctx:null,on:false,vol:store.get('vol',.6),vfx:store.get('vfx',.7)};   // vol: 배경 소리, vfx: 효과음
function noise(ctx,brown){
  const n=ctx.sampleRate*4,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);let l=0;
  for(let i=0;i<n;i++){const w=Math.random()*2-1;if(brown){l=(l+.02*w)/1.02;d[i]=l*3.5}else d[i]=w*.6}
  return b;
}
function audioInit(){
  const ctx=new(window.AudioContext||window.webkitAudioContext)();
  const white=noise(ctx,false),brown=noise(ctx,true);
  const lim=ctx.createDynamicsCompressor();lim.threshold.value=-8;lim.knee.value=6;lim.ratio.value=12;lim.attack.value=.003;lim.release.value=.25;lim.connect(ctx.destination); // 크게 키워도 찢어지지 않게
  const master=ctx.createGain();master.gain.value=0;master.connect(lim);              // 소리 켜기/끄기
  const amb=ctx.createGain(),fx=ctx.createGain();amb.gain.value=A.vol;fx.gain.value=A.vfx;amb.connect(master);fx.connect(master); // 배경 소리 / 효과음 따로
  const loop=buf=>{const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;s.start();return s};
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=400;      // 낮게 웅웅대는 바람
  const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=700;bp.Q.value=1.2; // 쉬이익 공기 소리
  const wg=ctx.createGain(),ag=ctx.createGain(),bus=ctx.createGain();wg.gain.value=ag.gain.value=0;
  loop(brown).connect(lp).connect(wg).connect(bus);
  loop(white).connect(bp).connect(ag).connect(bus);
  const pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
  if(pan)bus.connect(pan).connect(amb);else bus.connect(amb);
  Object.assign(A,{ctx,white,master,amb,fx,lp,bp,wg,ag,pan});
}
function gustAt(t){return .5+.25*Math.sin(t*.21)+.15*Math.sin(t*.53+1.7)+.1*Math.sin(t*1.31+.4)} // 0~1 천천히 출렁임
function grain(kind,lvl){ // 짧은 부스럭 한 번
  const c=A.ctx,t=c.currentTime,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  s.buffer=A.white;
  if(kind==='leaf'){f.type='highpass';f.frequency.value=3500+Math.random()*2500}
  else{f.type='bandpass';f.frequency.value=1600+Math.random()*1800;f.Q.value=.8}
  const atk=.04+Math.random()*.15,dec=.25+Math.random()*(kind==='leaf'?.5:.9),pk=(kind==='leaf'?.04:.06)*(.5+Math.random()*.5)*lvl;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(pk,t+atk);g.gain.exponentialRampToValueAtTime(.0001,t+atk+dec);
  s.connect(f).connect(g);let out=g;
  if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=kind==='leaf'?.4+Math.random()*.5:Math.random()*1.6-.8;g.connect(p);out=p}
  out.connect(A.amb);s.start(t,Math.random()*3);s.stop(t+atk+dec+.05);
}
function audioTick(){
  if(!A.on||!A.ctx)return;
  const t=A.ctx.currentTime,sp=+S.wind,gu=Math.max(+S.gust||sp*1.5,sp),g=gustAt(t);
  const depth=clamp((gu-sp)/Math.max(sp,1),.2,1);                 // 돌풍이 셀수록 강약 차이가 큼
  const lvl=clamp(.12+sp/14,.12,.75)*(1-depth*.3+depth*.3*g);     // 잔잔하게: 전체 크기와 출렁임 폭을 줄임
  A.wg.gain.setTargetAtTime(lvl*.32,t,.8);
  A.ag.gain.setTargetAtTime(lvl*.1*(.5+g*.5),t,.8);
  A.bp.frequency.setTargetAtTime(260+g*300+sp*20,t,.8);
  A.lp.frequency.setTargetAtTime(200+g*150+sp*12,t,.8);
  if(A.pan)A.pan.pan.setTargetAtTime(Math.sin(S.dir*D)*.5,t,1);
  const rate=(.25+sp*.18)*(.4+g*1.2);                              // 바람이 셀 때 더 자주 부스럭
  if(Math.random()<rate*.07)grain('grass',lvl);
  if(S.tree&&Math.random()<rate*.09)grain('leaf',lvl);
}
async function sound(on){
  try{
    if(on&&!A.ctx)audioInit();
    if(on)loadSfx();
    if(A.ctx){A.on=on;if(on)await A.ctx.resume();A.master.gain.setTargetAtTime(on?LOUD:0,A.ctx.currentTime,.8)}
  }catch(e){A.on=false;note('이 화면에서는 소리를 재생할 수 없어요.')}
  $('snd').classList.toggle('on',A.on);$('snd').setAttribute('aria-pressed',A.on);
}
$('snd').addEventListener('click',e=>{e.stopPropagation();sound(!A.on)});
$('vol').addEventListener('input',()=>{A.vol=+$('vol').value;store.set('vol',A.vol);sync();if(A.ctx)A.amb.gain.setTargetAtTime(A.vol,A.ctx.currentTime,.1)});
$('vfx').addEventListener('input',()=>{A.vfx=+$('vfx').value;store.set('vfx',A.vfx);sync();if(A.ctx)A.fx.gain.setTargetAtTime(A.vfx,A.ctx.currentTime,.1)});
document.addEventListener('visibilitychange',()=>{if(!A.ctx)return;if(document.hidden)A.ctx.suspend();else if(A.on)A.ctx.resume()});
setInterval(audioTick,120);

/* ================= 하늘 도감 =================
   켜둔 시간(화면이 보일 때만)이 쌓이면 항목이 열리고,
   열린 항목 중 하나가 6~8분마다 하늘에 나타남 */
const MON=()=>new Date().getMonth()+1,R_=Math.random;
let actors=[];

/* --- 소리 조각들 (소리가 켜져 있을 때만) --- */
function tone(f0,f1,dur,vol,type,delay){
  if(!A.on)return;const c=A.ctx,t=c.currentTime+(delay||0),o=c.createOscillator(),g=c.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g).connect(A.fx);o.start(t);o.stop(t+dur+.03);
}
function chirp(n){for(let i=0;i<n;i++){const b=2700+R_()*1300;tone(b,b*1.4,.07,.03,'sine',i*.13+R_()*.06)}}
function noiseHit(type,freq,q,vol,atk,dur,delay){
  if(!A.on)return;const c=A.ctx,t=c.currentTime+(delay||0),s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  s.buffer=A.white;s.loop=true;f.type=type;f.frequency.value=freq;f.Q.value=q;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+atk);g.gain.linearRampToValueAtTime(0,t+dur);
  s.connect(f).connect(g).connect(A.fx);s.start(t,R_()*3);s.stop(t+dur+.05);
}
function warble(dur){
  if(!A.on)return;const c=A.ctx,t=c.currentTime,o=c.createOscillator(),l=c.createOscillator(),lg=c.createGain(),g=c.createGain();
  o.frequency.value=520;l.frequency.value=7;lg.gain.value=60;l.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.012,t+.15);g.gain.exponentialRampToValueAtTime(.0001,t+dur); // 짧게 "우웅" 하고 사라짐
  o.connect(g).connect(A.fx);o.start(t);l.start(t);o.stop(t+dur);l.stop(t+dur);
}

/* --- 효과음 슬롯 ---
   sounds 폴더에 "이름.mp3" 파일을 넣고 아래 SFX_FILES에 그 이름을 적으면 그 소리를 쓰고, 없으면 합성음으로 대신함.
   쓸 수 있는 이름: SFX_NAMES (없는 파일까지 전부 찾아보면 요청이 수십 번 헛돌아서, 실제로 넣은 것만 적어 둠)
   (파일을 직접 더블클릭해 연 file:// 상태에서는 브라우저가 파일 읽기를 막아서 합성음만 나와요. Live Server나 배포 주소에서 확인) */
const SFX_NAMES=['aurora','firefly','camera','seed','sparrow','flock','balloon','balloon-pop','paper','bubble-blow','bubble-pop','kite','kite-snap','star','jet','butterfly','burner','ufo','ufo-zip','ufo-beam','ufo-catch','ufo-miss','unlock'];
const SFX_FILES=[];   // 예: ['jet','ufo'] → sounds/jet.mp3, sounds/ufo.mp3
const SFX_BUF={};let sfxTried=false;
// 같은 소리 여러 버전: sounds/이름-1.mp3 … 이름-N.mp3 를 불러와 재생할 때마다 하나씩 골라 씀
// 비눗방울: 픽사베이 bubble-pop 녹음에서 6번의 '퐁'을 잘라 낸 것
const SFX_VARIANTS={'bubble-pop':6},SFX_VAR={};
async function loadVariants(){for(const[n,cnt]of Object.entries(SFX_VARIANTS)){if(SFX_VAR[n])continue;SFX_VAR[n]=[];
  for(let i=1;i<=cnt;i++)try{const r=await fetch(`sounds/${n}-${i}.mp3`);if(r.ok)SFX_VAR[n].push(await A.ctx.decodeAudioData(await r.arrayBuffer()))}catch(e){}}}
async function loadSfx(){
  if(sfxTried||!A.ctx)return;sfxTried=true;
  if(location.protocol==='file:')return;   // 더블클릭으로 연 파일에선 브라우저가 막음 → 합성음으로 대신
  loadVariants();
  for(const n of SFX_FILES)try{const r=await fetch(`sounds/${n}.mp3`);if(r.ok)SFX_BUF[n]=await A.ctx.decodeAudioData(await r.arrayBuffer())}catch(e){}
}
function sfx(name,x,fallback,vol){
  if(!A.on)return;const vs=SFX_VAR[name],buf=SFX_BUF[name]||(vs&&vs.length?vs[R_()*vs.length|0]:null);   // sounds/ 폴더 파일이 있으면 그게 우선
  if(!buf){if(fallback)fallback();return}
  const c=A.ctx,s=c.createBufferSource(),g=c.createGain();
  s.buffer=buf;s.playbackRate.value=.94+R_()*.12;g.gain.value=.5*(vol??1);s.connect(g);let out=g;
  if(c.createStereoPanner&&x!=null){const p=c.createStereoPanner();p.pan.value=clamp((x/W*2-1)*.6,-.8,.8);g.connect(p);out=p}
  out.connect(A.fx);s.start();
}
// 파일이 없을 때 쓰는 합성음들
const syn={
  seed:()=>noiseHit('bandpass',1400,.8,.018,.3,1.2),
  paper:()=>noiseHit('bandpass',900,1.2,.025,.25,.9),
  blow:()=>{tone(380,820,.16,.016);tone(520,1050,.12,.01,'sine',.06)},
  pop:()=>{const f=1500+Math.random()*700;          // 비눗방울 '퐁': 아주 짧은 톡 + 위에서 아래로 떨어지는 맑은 음 + 물방울 튀는 소리
    noiseHit('bandpass',3800,2.2,.05,.0005,.012);tone(f,f*.42,.05,.06,'sine');tone(f*1.9,f*.9,.025,.018,'sine',.004);
    noiseHit('highpass',6500,.8,.012,.001,.03,.018);tone(2600+Math.random()*900,2200,.02,.01,'sine',.035)},
  bang:()=>{noiseHit('bandpass',1100,.6,.16,.001,.11);noiseHit('highpass',3200,.5,.08,.001,.06);noiseHit('lowpass',260,.7,.08,.002,.14)},   // 풍선 펑
  poof:()=>noiseHit('lowpass',650,.6,.05,.02,.32),                                                // 구름 푹
  flutter:()=>{for(let i=0;i<4;i++)noiseHit('bandpass',500+R_()*300,1.5,.014,.03,.15,i*.18)},
  snap:()=>noiseHit('highpass',3200,1,.03,.002,.06),
  star:()=>{tone(2400,2600,.6,.012);tone(3200,3300,.5,.008,'sine',.08)},
  jet:()=>noiseHit('lowpass',140,.7,.12,10,28),
  burner:()=>noiseHit('bandpass',380,1,.05,.15,1.2),
  unlock:()=>{tone(660,662,.6,.025);tone(990,992,.7,.02,'sine',.14)}
};

/* --- 경로 도우미: 화면 밖에서 들어와 반대편으로 나감 --- */
function path(speed,margin,ang){
  const a=ang??R_()*6.283,c=Math.cos(a),s=Math.sin(a),off=(R_()-.5)*Math.min(W,H)*.6;
  const x=W/2-s*off,y=H/2+c*off,inside=(x,y)=>x>-margin&&x<W+margin&&y>-margin&&y<H+margin;
  let back=0,fwd=0;                                  // 화면 가장자리 바로 바깥에서 출발(늦게 나타나지 않게)
  while(inside(x-c*back,y-s*back)&&back<6000)back+=8;
  while(inside(x+c*fwd,y+s*fwd)&&fwd<6000)fwd+=8;
  return{x:x-c*back,y:y-s*back,vx:c*speed,vy:s*speed,a,R2:back+fwd,d:0,speed};
}
const step=(p,dt)=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.d+=p.speed*dt;return p.d<p.R2};
const windScr=()=>vel(); // 화면에서 오른쪽=동, 아래=북

/* --- 그림 함수들 --- */
function bird(g,x,y,sz,ang,ph,col){
  g.save();g.translate(x,y);g.rotate(ang);g.fillStyle=col;
  const f=Math.sin(ph),L=sz*(.5+.12*f),fw=sz*.12*f;
  g.beginPath();g.ellipse(0,0,sz*.3,sz*.09,0,0,7);g.fill();
  g.beginPath();g.arc(sz*.3,0,sz*.08,0,7);g.fill();
  g.beginPath();g.moveTo(-sz*.26,0);g.lineTo(-sz*.44,-sz*.08);g.lineTo(-sz*.44,sz*.08);g.fill();
  for(const sd of[-1,1]){g.beginPath();g.moveTo(sz*.08,0);g.quadraticCurveTo(sz*.06+fw,sd*L*.55,-sz*.02+fw*1.4,sd*L);g.quadraticCurveTo(-sz*.1,sd*L*.45,-sz*.12,0);g.fill()}
  g.restore();
}
function seed(g,x,y,r,rot){
  g.save();g.translate(x,y);g.rotate(rot);
  g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=Math.max(.6,r*.05);g.beginPath();
  for(let i=0;i<14;i++){const a=i/14*6.283;g.moveTo(0,0);g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.stroke();
  g.fillStyle='rgba(255,255,255,.9)';for(let i=0;i<14;i++){const a=i/14*6.283;g.beginPath();g.arc(Math.cos(a)*r,Math.sin(a)*r,r*.09,0,7);g.fill()}
  g.strokeStyle='rgba(235,235,225,.85)';g.beginPath();g.moveTo(0,0);g.lineTo(0,r*1.3);g.stroke();
  g.fillStyle='rgba(115,90,65,.95)';g.beginPath();g.ellipse(0,r*1.42,r*.08,r*.18,0,0,7);g.fill();
  g.restore();
}
const BCOL=[[4,52,54],[212,46,54],[148,34,44]]; // 빨강·파랑·초록, 채도를 낮춰 쨍하지 않게
function balloon(g,x,y,r,c,sw,lag,tilt){
  const[h,sa,l]=c,kx=x-Math.sin(tilt||0)*r*1.02,ky=y+Math.cos(tilt||0)*r*1.02,L=r*3.2; // 끈은 기울어진 풍선의 매듭 위치에서 시작
  g.strokeStyle='rgba(70,70,70,.55)';g.lineWidth=Math.max(.8,r*.035);g.beginPath();g.moveTo(kx,ky); // 끈은 항상 아래로 늘어지고, 움직임 반대쪽으로 살짝 끌림
  for(let i=1;i<=10;i++){const t=i/10;g.lineTo(kx+Math.sin(sw+t*4)*r*.16*t-(lag||0)*t*t,ky+L*t)}g.stroke();
  g.save();g.translate(x,y);g.rotate(tilt||0);
  const gr=g.createRadialGradient(-r*.3,-r*.38,r*.06,0,0,r*1.1);
  gr.addColorStop(0,`hsl(${h},${sa-18}%,${l+26}%)`);gr.addColorStop(.4,`hsl(${h},${sa}%,${l}%)`);gr.addColorStop(1,`hsl(${h},${sa-6}%,${l-20}%)`);
  g.fillStyle=gr;g.beginPath();g.ellipse(0,0,r*.86,r,0,0,7);g.fill();
  g.fillStyle=`hsl(${h},${sa-6}%,${l-14}%)`;g.beginPath();g.moveTo(-r*.09,r*1.06);g.lineTo(r*.09,r*1.06);g.lineTo(0,r*.95);g.fill();
  g.restore();
}

function paper(g,x,y,sz,ang,roll){
  g.save();g.translate(x,y);g.rotate(ang);g.scale(1,.55+.45*Math.cos(roll));
  g.fillStyle='#f8f8f3';g.beginPath();g.moveTo(sz*.6,0);g.lineTo(-sz*.4,-sz*.36);g.lineTo(-sz*.24,0);g.lineTo(-sz*.4,sz*.36);g.closePath();g.fill();
  g.strokeStyle='rgba(110,120,140,.6)';g.lineWidth=sz*.025;g.beginPath();g.moveTo(sz*.6,0);g.lineTo(-sz*.24,0);g.stroke();
  g.restore();
}
function bubble(g,x,y,r,h){
  const gr=g.createLinearGradient(x-r,y-r,x+r,y+r);
  gr.addColorStop(0,`hsla(${h},90%,72%,.75)`);gr.addColorStop(.5,`hsla(${h+120},90%,80%,.5)`);gr.addColorStop(1,`hsla(${h+240},90%,72%,.75)`);
  g.lineWidth=Math.max(1,r*.07);g.strokeStyle=gr;g.fillStyle='rgba(255,255,255,.07)';
  g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();
  g.strokeStyle='rgba(255,255,255,.85)';g.beginPath();g.arc(x,y,r*.7,3.7,4.4);g.stroke();
}
function kite(g,x,y,sz,ang,t,ax,ay){
  // 줄은 연이 기울어진 각도를 반영한 몸통 중심(목줄 매는 곳)에서 시작
  const ly=sz*.08,px=x-ly*Math.sin(ang),py=y+ly*Math.cos(ang);
  g.strokeStyle='rgba(40,40,40,.45)';g.lineWidth=1;g.beginPath();g.moveTo(px,py);
  if(ax!=null)g.quadraticCurveTo((px+ax)/2+sz,(py+ay)/2+sz*2,ax,ay);
  else for(let i=1;i<=6;i++)g.lineTo(px+Math.sin(t*3+i*.9)*sz*.1*i/6,py+i*sz*.22); // 끊어진 줄 끝이 짧게 매달려 흔들림
  g.stroke();
  g.save();g.translate(x,y);g.rotate(ang);
  const P4=[[0,-sz*.6],[sz*.4,-sz*.1],[0,sz*.6],[-sz*.4,-sz*.1]],C=['#e94b3c','#f6c445','#3a86d4','#f6f1e6'];
  for(let i=0;i<4;i++){g.fillStyle=C[i];g.beginPath();g.moveTo(0,-sz*.1);g.lineTo(...P4[i]);g.lineTo(...P4[(i+1)%4]);g.fill()}
  g.strokeStyle='rgba(60,40,20,.7)';g.lineWidth=Math.max(1,sz*.03);g.beginPath();g.moveTo(...P4[0]);g.lineTo(...P4[2]);g.moveTo(...P4[3]);g.lineTo(...P4[1]);g.stroke();
  g.strokeStyle='rgba(60,60,60,.6)';g.lineWidth=1;g.beginPath();g.moveTo(0,sz*.6);
  const tx=i=>Math.sin(t*3+i*.8)*sz*.15,ty=i=>sz*.6+i*sz*.22;
  for(let i=1;i<=8;i++)g.lineTo(tx(i),ty(i));g.stroke();
  g.fillStyle='#e94b3c';for(let i=2;i<=8;i+=2){g.beginPath();g.moveTo(tx(i)-sz*.07,ty(i)-sz*.05);g.lineTo(tx(i)+sz*.07,ty(i)+sz*.05);g.lineTo(tx(i)+sz*.07,ty(i)-sz*.05);g.lineTo(tx(i)-sz*.07,ty(i)+sz*.05);g.fill()}
  g.restore();
}
function jet(g,x,y,sz,ang,dk){ // 아래에서 본 여객기. dk(0~1): 저녁·밤일수록 어두운 실루엣
  const d=dk||0,c=(r,g_,b)=>`rgb(${r+(22-r)*d|0},${g_+(25-g_)*d|0},${b+(32-b)*d|0})`;
  g.save();g.translate(x,y);g.rotate(ang);
  g.fillStyle=c(79,87,100);
  g.beginPath();g.moveTo(sz*.12,-sz*.05);g.lineTo(-sz*.16,-sz*.52);g.lineTo(-sz*.25,-sz*.52);g.lineTo(-sz*.12,-sz*.04);
  g.lineTo(-sz*.12,sz*.04);g.lineTo(-sz*.25,sz*.52);g.lineTo(-sz*.16,sz*.52);g.lineTo(sz*.12,sz*.05);g.closePath();g.fill();
  g.beginPath();g.moveTo(-sz*.34,-sz*.03);g.lineTo(-sz*.47,-sz*.19);g.lineTo(-sz*.52,-sz*.19);g.lineTo(-sz*.45,0);
  g.lineTo(-sz*.52,sz*.19);g.lineTo(-sz*.47,sz*.19);g.lineTo(-sz*.34,sz*.03);g.closePath();g.fill();
  g.fillStyle=c(59,66,77);for(const sd of[-1,1]){g.beginPath();g.ellipse(sz*.02,sd*sz*.2,sz*.08,sz*.03,0,0,7);g.fill()}
  const b=g.createLinearGradient(0,-sz*.07,0,sz*.07);b.addColorStop(0,c(82,90,103));b.addColorStop(.5,c(138,146,157));b.addColorStop(1,c(74,82,94));
  g.fillStyle=b;g.beginPath();g.ellipse(-sz*.02,0,sz*.5,sz*.068,0,0,7);g.fill();
  g.restore();
}
// 저녁·밤 불빛: 양쪽 날개에 노란 불빛 두 개만, 은은하게 번지게
function jetLights(g,x,y,sz,ang,t,k){
  if(k<.02)return;
  g.save();g.translate(x,y);g.rotate(ang);
  const a=k*(.55+.15*Math.sin(t*2));
  for(const sd of[-1,1]){const px=-sz*.19,py=sd*sz*.44,rr=sz*.1,gr=g.createRadialGradient(px,py,0,px,py,rr);
    gr.addColorStop(0,`rgba(255,226,150,${a})`);gr.addColorStop(.35,`rgba(255,205,110,${a*.55})`);gr.addColorStop(1,'rgba(255,200,100,0)');
    g.fillStyle=gr;g.beginPath();g.arc(px,py,rr,0,7);g.fill()}
  g.restore();
}
// 비행기 소리: 화면에 들어올 때부터 나갈 때까지 서서히 커졌다가 서서히 작아짐. 위치 따라 좌우 이동
function jetSound(dur){
  if(!A.on)return null;
  const c=A.ctx,t=c.currentTime,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),pan=c.createStereoPanner?c.createStereoPanner():null;
  const buf=SFX_BUF.jet,peak=buf?.35:.09;
  s.buffer=buf||A.white;s.loop=true;f.type='lowpass';f.Q.value=.7;
  f.frequency.setValueAtTime(110,t);f.frequency.linearRampToValueAtTime(buf?8000:210,t+dur*.5);f.frequency.linearRampToValueAtTime(buf?8000:120,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak*.6,t+dur*.3);g.gain.linearRampToValueAtTime(peak,t+dur*.5);
  g.gain.linearRampToValueAtTime(peak*.6,t+dur*.7);g.gain.linearRampToValueAtTime(0,t+dur);
  s.connect(f).connect(g);if(pan){g.connect(pan).connect(A.fx)}else g.connect(A.fx);
  s.start(t,R_()*2);s.stop(t+dur+.1);
  return{pan:x=>{if(pan)pan.pan.setTargetAtTime(clamp((x/W*2-1)*.6,-.8,.8),c.currentTime,.3)}};
}
function streak(g,x,y,ang,len,a){
  const ex=x-Math.cos(ang)*len,ey=y-Math.sin(ang)*len,gr=g.createLinearGradient(x,y,ex,ey);
  gr.addColorStop(0,`rgba(255,255,255,${a})`);gr.addColorStop(1,'rgba(255,255,255,0)');
  g.strokeStyle=gr;g.lineWidth=2;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(ex,ey);g.stroke();
  g.fillStyle=`rgba(255,255,255,${a})`;g.beginPath();g.arc(x,y,2,0,7);g.fill();
}
function butterfly(g,x,y,sz,ph,ang,h){
  g.save();g.translate(x,y);g.rotate(ang);const k=Math.abs(Math.sin(ph))*.85+.15;
  g.fillStyle=`hsl(${h},85%,60%)`;
  for(const sd of[-1,1]){g.save();g.scale(k,1);
    g.beginPath();g.ellipse(sd*sz*.28,-sz*.12,sz*.3,sz*.22,sd*.4,0,7);g.fill();
    g.beginPath();g.ellipse(sd*sz*.22,sz*.18,sz*.2,sz*.15,-sd*.4,0,7);g.fill();g.restore()}
  g.fillStyle='#2b2320';g.beginPath();g.ellipse(0,0,sz*.05,sz*.3,0,0,7);g.fill();
  g.restore();
}
// 열기구: 위가 둥글고 아래로 좁아지는 풍선, 세로 천 조각(고어) 무늬, 치마·줄·바구니
const HCOL=[[4,55,56],[208,50,56],[145,36,48],[42,72,58],[22,68,58]]; // 단색 후보(빨강·파랑·초록·노랑·주황), 채도 낮춤
function envPath(g,r){
  g.beginPath();g.moveTo(-.3*r,.92*r);
  g.bezierCurveTo(-.55*r,.55*r,-1.02*r,.15*r,-r,-.25*r);
  g.bezierCurveTo(-.98*r,-.78*r,-.55*r,-1.08*r,0,-1.08*r);
  g.bezierCurveTo(.55*r,-1.08*r,.98*r,-.78*r,r,-.25*r);
  g.bezierCurveTo(1.02*r,.15*r,.55*r,.55*r,.3*r,.92*r);g.closePath();
}
function taegeuk(g,cx,cy,R){ // 태극 문양: 위 빨강, 아래 파랑. 국기 작도법대로 왼쪽 반원은 대각선 아래, 오른쪽 반원은 대각선 위
  const th=Math.atan2(2,3),d=[Math.cos(th),Math.sin(th)];
  g.fillStyle='#0047a0';g.beginPath();g.arc(cx,cy,R,0,7);g.fill();
  const p1=[cx-d[0]*R/2,cy-d[1]*R/2],p2=[cx+d[0]*R/2,cy+d[1]*R/2];
  g.fillStyle='#cd2e3a';g.beginPath();
  g.arc(cx,cy,R,th+Math.PI,th+2*Math.PI,false);
  g.arc(p2[0],p2[1],R/2,th,th+Math.PI,true);
  g.arc(p1[0],p1[1],R/2,th,th+Math.PI,false);g.closePath();g.fill();
  // 4괘: 건(왼쪽 위 ☰) 곤(오른쪽 아래 ☷) 감(오른쪽 위 ☵) 리(왼쪽 아래 ☲). true=이어진 막대, false=끊어진 막대
  const T=[[-d[0],-d[1],[1,1,1]],[d[0],d[1],[0,0,0]],[d[0],-d[1],[0,1,0]],[-d[0],d[1],[1,0,1]]];
  g.fillStyle='#000';const L=R,bw=R/6,gap=R/12,dist=R*1.5+R/3; // 괘 길이=지름/2, 높이=지름/3, 태극과 간격=지름/4
  for(const[ux,uy,bars]of T){
    g.save();g.translate(cx+ux*dist,cy+uy*dist);g.rotate(Math.atan2(uy,ux)+Math.PI/2);
    bars.forEach((on,i)=>{const yy=(i-1)*(bw+gap)-bw/2;
      if(on)g.fillRect(-L/2,yy,L,bw);else{g.fillRect(-L/2,yy,L/2-gap/2,bw);g.fillRect(gap/2,yy,L/2-gap/2,bw)}});
    g.restore();
  }
}
function hotair(g,x,y,r,ang,hang,col,flag){
  g.save();g.translate(x,y);g.rotate(ang||0);hang=hang||r*1.75;
  const hs=(l,a)=>col?`hsla(${col[0]},${col[1]}%,${l}%,${a??1})`:'';
  // 줄과 바구니(풍선보다 먼저: 풍선 치마 뒤로 이어지게)
  const bw=r*.3,bh=r*.2,by=hang-bh/2;
  g.strokeStyle='rgba(70,50,40,.85)';g.lineWidth=Math.max(.7,r*.025);g.beginPath();
  for(const[a,b]of[[-.2,-.13],[-.07,-.05],[.07,.05],[.2,.13]]){g.moveTo(a*r,1.06*r);g.lineTo(b*r,by)}g.stroke();
  g.fillStyle='#8a4b2a';g.beginPath();g.roundRect?g.roundRect(-bw/2,by,bw,bh,r*.03):g.rect(-bw/2,by,bw,bh);g.fill();
  g.fillStyle='#6b3820';g.fillRect(-bw/2-r*.015,by,bw+r*.03,bh*.22);
  // 풍선
  g.save();envPath(g,r);g.clip();
  g.fillStyle=flag?'#f6f6f2':hs(col[2]);g.fillRect(-r*1.1,-r*1.2,r*2.2,r*2.4);
  const n=7,T=[0,-1.08*r];
  for(let i=0;i<n;i+=2){                                     // 고어(세로 천 조각)를 한 칸씩 살짝 밝게
    const bnd=k=>{const B=[-.3*r+k*(.6*r/n),.92*r],Mx=-r+k*(2*r/n),My=-.25*r;return[B,[2*Mx-(T[0]+B[0])/2,2*My-(T[1]+B[1])/2]]};
    const[B0,C0]=bnd(i),[B1,C1]=bnd(i+1);
    g.fillStyle=flag?'#ffffff':hs(col[2]+7);g.beginPath();g.moveTo(T[0],T[1]);g.quadraticCurveTo(C0[0],C0[1],B0[0],B0[1]);
    g.lineTo(B1[0],B1[1]);g.quadraticCurveTo(C1[0],C1[1],T[0],T[1]);g.fill();
  }
  if(flag)taegeuk(g,0,-.27*r,.25*r);
  const hl=g.createRadialGradient(-.35*r,-.55*r,r*.05,-.2*r,-.3*r,r*1.1);   // 왼쪽 위 햇빛, 오른쪽 아래 그늘
  hl.addColorStop(0,'rgba(255,255,255,.28)');hl.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=hl;g.fillRect(-r*1.1,-r*1.2,r*2.2,r*2.4);
  const sh=g.createLinearGradient(-r,0,r,0);sh.addColorStop(.45,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(0,0,0,.2)');g.fillStyle=sh;g.fillRect(-r*1.1,-r*1.2,r*2.2,r*2.4);
  g.restore();
  g.fillStyle=flag?'#d9d9d4':hs(col[2]-14);g.beginPath();      // 아래쪽 치마
  g.moveTo(-.3*r,.91*r);g.lineTo(.3*r,.91*r);g.lineTo(.22*r,1.07*r);g.lineTo(-.22*r,1.07*r);g.closePath();g.fill();
  g.restore();
}
function ufo(g,x,y,sz,t){
  g.save();g.translate(x,y);
  g.fillStyle='rgba(170,220,255,.85)';g.beginPath();g.ellipse(0,-sz*.12,sz*.22,sz*.2,0,Math.PI,0);g.fill();
  const gr=g.createLinearGradient(0,-sz*.12,0,sz*.12);gr.addColorStop(0,'#d9dde3');gr.addColorStop(1,'#6b7380');
  g.fillStyle=gr;g.beginPath();g.ellipse(0,0,sz*.5,sz*.13,0,0,7);g.fill();
  for(let i=0;i<5;i++){const a=.5+.5*Math.max(0,Math.sin(t*3-i*.9));g.fillStyle=`rgba(200,238,255,${a})`;g.beginPath();g.arc((i-2)*sz*.18,sz*.03,sz*.035,0,7);g.fill()}
  g.restore();
}

/* --- 등장하는 것들(배우) --- */
const M=.001; // 1m (월드 단위가 km라서)
// 가까운 물체도 구름과 같은 카메라로 투영 → 아래에서 올려다본 원근이 생김
function seed3(g,s){
  const p=proj(s.X,s.Y,s.Z);if(!p)return;const r=s.r*p.s;if(r<.6)return;
  const q=proj(s.X,s.Y,s.Z-s.r*1.4);                       // 씨앗은 갓털 아래에 매달려 있음
  if(q){g.strokeStyle='rgba(235,235,225,.85)';g.lineWidth=Math.max(.6,r*.05);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.stroke();
    g.fillStyle='rgba(115,90,65,.95)';g.beginPath();g.arc(q.x,q.y,Math.max(.8,r*.1),0,7);g.fill()}
  g.save();g.translate(p.x,p.y);g.scale(1,.35+.65*Math.sin(p.elev));g.rotate(s.rot); // 머리 위일수록 동그란 별 모양
  g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=Math.max(.6,r*.05);g.beginPath();
  for(let i=0;i<14;i++){const a=i/14*6.283;g.moveTo(0,0);g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.stroke();
  g.fillStyle='rgba(255,255,255,.9)';for(let i=0;i<14;i++){const a=i/14*6.283;g.beginPath();g.arc(Math.cos(a)*r,Math.sin(a)*r,r*.09,0,7);g.fill()}
  g.restore();
}
// 바람 방향과 상관없이 화면을 꼭 지나가게: 화면 안의 한 지점을 고른 뒤, 움직임(바람+상승)을 거꾸로 되감아 출발점을 정함
// 북풍이면 앞쪽 낮은 곳에서 출발해 다가오며 머리 위로 넘어가고, 남풍이면 머리 뒤쪽 위에서 들어와 지평선 쪽으로 멀어짐
function backtrack(v,maxT,pick){
  for(let n=0;n<25;n++){
    const T=pick(),p=proj(...T);if(!p||p.x<W*.12||p.x>W*.88||p.y<H*.15||p.y>H*.8)continue;
    let P=T;
    for(let t=0;t<maxT;t+=.25){
      const Q=[P[0]-v[0]*.25,P[1]-v[1]*.25,P[2]-v[2]*.25];if(Q[2]<.15*M)break;   // 땅보다 아래로는 안 감
      const q=proj(...Q);if(!q)break;P=Q;
      if(q.x<-90||q.x>W+90||q.y<-90||q.y>H+90)break;                           // 화면 밖에 나가면 거기가 출발점
    }
    return P;
  }
  return pick();
}
const nearPick=(dMin,dMax,xs)=>()=>{const Y=(dMin+R_()*(dMax-dMin))*M,X=(R_()-.5)*xs*M,el=(35+R_()*35)*D;return[X,Y,Math.hypot(X,Y)*Math.tan(el)]};
function mkSeeds(){
  const sv=()=>{const[ux,uy]=vel(),ws=(.5+S.wind*.3)*M,away=uy>0;return[ux*ws,uy*ws*(away?.4:1),(away?.6:.35)*M]},v=sv();
  const list=Array.from({length:5+R_()*4|0},()=>{const[X,Y,Z]=backtrack(v,15,nearPick(1.5,4,4));
    return{X,Y,Z,r:(.05+R_()*.03)*M,rot:R_()*6,w:R_()*6,a:0,on:true}});
  sfx('seed',W/2,syn.seed,.6);
  return{upd(dt){const v=sv();let any=false;
      for(const s of list){if(!s.on)continue;s.w+=dt;s.a+=dt;
        s.X+=(v[0]+Math.sin(s.w*1.3)*.25*M)*dt;s.Y+=v[1]*dt;s.Z+=v[2]*dt+Math.sin(s.w*.9)*.15*M*dt;s.rot+=dt*.4;
        const p=proj(s.X,s.Y,s.Z),out=!p||p.x<-160||p.x>W+160||p.y<-160||p.y>H+160;
        if(s.a>40||(p&&s.r*p.s<.6)||(s.a>5&&out))s.on=false;else any=true}
      return any},
    spos(){return(pts=>pts.length?{x:pts.reduce((a,q)=>a+q.x,0)/pts.length,y:pts.reduce((a,q)=>a+q.y,0)/pts.length}:null)(list.filter(s=>s.on).map(s=>proj(s.X,s.Y,s.Z)).filter(p=>p))},   // 홀씨 무리 한가운데
    draw(g){for(const s of list)if(s.on)seed3(g,s)}};
}
// --- 하늘을 나는 것들을 3D로: 화면의 한 점과 고도를 정해 실제 위치로 되돌리고, 수평으로 놓인 모양을 아래에서 본 원근으로 그림 ---
function unproj(sx,sy,Z){ // 화면 좌표 + 고도 → 월드 위치
  const xc=(sx-W/2)/F,yc=-(sy-H/2)/F,d=[xc,-yc*sT+cT,yc*cT+sT];if(d[2]<=.02)return null;const t=Z/d[2];return[d[0]*t,d[1]*t,Z];
}
function crossing(T,v,margin){ // T를 지나는 직선 운동: 화면 밖 출발점과 화면을 지나는 시간
  const at=a=>[T[0]+v[0]*a,T[1]+v[1]*a,T[2]+v[2]*a],off=Q=>{const q=proj(...Q);return!q||q.x<-margin||q.x>W+margin||q.y<-margin||q.y>H+margin};
  let a=0,b=0;while(a<600&&!off(at(-a)))a+=.25;while(b<600&&!off(at(b)))b+=.25;
  return{start:at(-a),dur:a+b,a};
}
function flyer(Z,speed,psi,margin=160,yb=[.2,.7]){ // 화면 안 무작위 지점을 고도 Z에서 지나가는 수평 비행
  for(let n=0;n<20;n++){
    const T=unproj(W*(.15+.7*R_()),H*(yb[0]+(yb[1]-yb[0])*R_()),Z);if(!T)continue;
    const a=psi??R_()*6.283,v=[Math.cos(a)*speed,Math.sin(a)*speed,0],c=crossing(T,v,margin);
    if(c.dur>1)return{pos:c.start,v,psi:a,dur:c.dur,pre:c.a};
  }
  return null;
}
function flat3D(X,Y,Z,psi){ // 수평면 물체(새·종이비행기·여객기)를 아래에서 본 모습으로 그리는 변환. 단위 1m
  const p=proj(X,Y,Z);if(!p)return null;const c=Math.cos(psi),s=Math.sin(psi);
  const f=proj(X+c*M,Y+s*M,Z),r=proj(X-s*M,Y+c*M,Z);if(!f||!r)return null;
  return{p,m:[f.x-p.x,f.y-p.y,r.x-p.x,r.y-p.y,p.x,p.y]};
}
const NONE={upd:()=>false,draw(){}};
const onScr=p=>p&&p.x>0&&p.x<W&&p.y>0&&p.y<H;
// 작은 새가 화면에 있는 나비를 보면 늘 쫓아감(나비는 지그재그로 도망쳐서 늘 놓침 → '짹?') — 숨겨진 조건
function mkSparrow(o={}){
  const F0=flyer((6+R_()*8)*M,7*M);if(!F0)return NONE;
  const b={P:[...F0.pos],t:0,ph:0,gl:0,v:[...F0.v],psi:F0.psi};let said=false,chase=null,decided=false,miss=null;
  return{upd(dt){b.t+=dt;
      const p=proj(...b.P);
      if(!decided&&onScr(p)&&b.t>.6){const bf=actors.find(a=>{if(!a.bfly||a.flee)return false;const q=a.spos();return onScr(q)});   // 화면에 나비가 있으면   // 화면 안에서 나비 가까이 오면
        if(bf){decided=true;{chase={bf,t:0};bf.flee={from:()=>proj(...b.P)};sfx('sparrow',p.x,()=>chirp(2),.8)}}}
      if(chase&&!miss){chase.t+=dt;const q=chase.bf.spos(),tg=unproj(q.x,q.y,b.P[2]),d=p&&Math.hypot(q.x-p.x,q.y-p.y);
        if(tg&&!chase.bf.flee.dodge){const want=Math.atan2(tg[1]-b.P[1],tg[0]-b.P[0]);let dd=want-b.psi;dd=Math.atan2(Math.sin(dd),Math.cos(dd));b.psi+=clamp(dd,-3.2*dt,3.2*dt)}   // 나비 쪽으로 휙 방향을 틂
        const sp=7*M*1.35;b.v=[Math.cos(b.psi)*sp,Math.sin(b.psi)*sp,0];
        if(d!=null&&d<VM*.21&&!chase.bf.flee.dodge)chase.bf.flee.dodge=1;                  // 거의 닿을 때 나비가 옆으로 쏙 피함
        if(chase.bf.flee.dodge&&chase.dg==null)chase.dg=chase.t;
        if(chase.t>6||(chase.dg!=null&&chase.t-chase.dg>.5)){miss={t:0,at:p?{x:p.x,y:p.y}:null};chase.bf.flee.done=true;egg('flee');b.v=[Math.cos(b.psi)*7*M,Math.sin(b.psi)*7*M,0];   // 놓침 → 그대로 지나가며 '짹?'
          sfx('sparrow-q',p&&p.x,()=>{chirp(1);tone(2400,3800,.16,.025,'sine',.2)},.7)}}
      if(miss)miss.t+=dt;
      b.P[0]+=b.v[0]*dt;b.P[1]+=b.v[1]*dt;b.P[2]+=Math.sin(b.t*3)*.4*M*dt;
      if(b.gl>0&&!chase)b.gl-=dt;else if(chase&&!miss){b.gl=0;b.ph+=30*dt}else{if(b.gl>0)b.gl-=dt;else{b.ph+=22*dt;if(R_()<.01)b.gl=.4+R_()*.5}}
      if(!said&&onScr(p)){said=true;if(!chase)sfx('sparrow',p.x,()=>chirp(3))}   // 화면에 들어올 때 짹짹
      else if(said&&p&&R_()<.004)sfx('sparrow',p.x,()=>chirp(2),.7);
      if(chase){const off=!p||p.x<-150||p.x>W+150||p.y<-150||p.y>H+150;return !(miss&&((off&&miss.t>1.7)||miss.t>9))&&b.t<40}
      return b.t<F0.dur+1},
    spos(){const p=proj(...b.P);return p&&{x:p.x,y:p.y}},
    draw(g){const f=flat3D(...b.P,b.psi);if(!f)return;g.save();g.transform(...f.m);bird(g,0,0,.9,0,b.gl>0?1.57:b.ph,'#3a332e');g.restore();
      if(miss&&miss.t<1.6&&miss.at){   // 놓친 자리에 '?'가 떠올랐다 사라짐
        const p0=proj(...b.P),p=p0&&miss.t<.35?{x:miss.at.x+(p0.x-miss.at.x)*miss.t,y:miss.at.y+(p0.y-miss.at.y)*miss.t}:miss.at;if(p){const a=Math.min(1,miss.t*4)*(1-sstep(miss.t,1.1,1.6));   // 머리 위에 '?'
        g.save();g.globalAlpha=a;g.fillStyle='#fff';g.strokeStyle='rgba(40,40,60,.45)';g.lineWidth=3;g.font=`bold ${Math.round(VM*.035)}px system-ui,sans-serif`;g.textAlign='center';
        const y=p.y-VM*.045-miss.t*VM*.01;g.strokeText('?',p.x+VM*.02,y);g.fillText('?',p.x+VM*.02,y);g.restore()}}}};
}
function mkFlock(){
  const F0=flyer((20+R_()*20)*M,8*M);if(!F0)return NONE;
  const n=8+R_()*5|0,B=Array.from({length:n},()=>({f:(R_()-.5)*12,r:(R_()-.5)*10,z:(R_()-.5)*3,ph:R_()*6,rt:16+R_()*8,w:R_()*6}));
  const c={P:[...F0.pos],t:0},c0=Math.cos(F0.psi),s0=Math.sin(F0.psi);let said=false;
  return{upd(dt){c.t+=dt;c.P[0]+=F0.v[0]*dt;c.P[1]+=F0.v[1]*dt;for(const q of B)q.ph+=q.rt*dt;
      const p=proj(...c.P);if(!said&&onScr(p)){said=true;sfx('flock',p.x,()=>chirp(4))}
      else if(said&&p&&R_()<.006)sfx('flock',p.x,()=>chirp(2),.6);
      return c.t<F0.dur+3},
    spos(){const p=proj(...c.P);return p&&{x:p.x,y:p.y}},
    draw(g){for(const q of B){const fo=q.f+Math.sin(c.t*.8+q.w)*.4,ro=q.r+Math.cos(c.t*.7+q.w)*.4;
      const f=flat3D(c.P[0]+(c0*fo-s0*ro)*M,c.P[1]+(s0*fo+c0*ro)*M,c.P[2]+q.z*M,F0.psi);if(!f)continue;
      g.save();g.transform(...f.m);bird(g,0,0,1.6,0,q.ph,'#2f2a28');g.restore()}}};
}
function mkBalloon(){
  sfx('balloon',W/2,null,.6);
  // 남풍(멀어지는 바람)일 땐 멀어지는 속도를 줄이고 더 빨리 떠올라서, 화면 위로 올라가며 멀어짐
  const bv=()=>{const[ux,uy]=vel(),ws=(.6+S.wind*.45)*M,away=uy>0;return[ux*ws,uy*ws*(away?.35:1),(away?1.6:.9)*M]};
  const[X,Y,Z]=backtrack(bv(),25,nearPick(3,7,4));
  const c=BCOL[R_()*3|0],b={X,Y,Z,w:0,lx:null,svx:0},r=.45*M;
  let pop=null;   // 누르면 펑: 고무 조각이 튀고 끈만 떨어짐
  const popNow=()=>{if(pop)return;const p=proj(b.X,b.Y,b.Z);if(!p)return;const rp=r*p.s,[wx]=windScr();
    pop={t:0,x:p.x,y:p.y+rp*1.02,vx:wx*VM*.02,vy:-VM*.02,rp,sw:b.w*2.2,
      bits:Array.from({length:9},(_,i)=>{const a=i/9*6.283+R_()*.5,v=rp*(3+R_()*3);return{x:p.x,y:p.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,s:rp*(.18+R_()*.15),rot:R_()*6}})};
    sfx('balloon-pop',p.x,syn.bang,1);egg('balloonpop')};
  return{popNow,
    tap(px,py,dry){if(pop)return false;const p=proj(b.X,b.Y,b.Z);if(!p)return false;const rp=r*p.s;
      if(Math.hypot(px-p.x,(py-p.y)*.9)>Math.max(rp*1.25,16))return false;if(!dry)popNow();return true},
    upd(dt){
      if(pop){const q=pop;q.t+=dt;q.vy=Math.min(q.vy+VM*.45*dt,VM*.32);q.x+=q.vx*dt;q.y+=q.vy*dt;q.sw+=dt*6;     // 끈은 점점 빨라지다가 공기 저항으로 일정 속도로 나풀나풀
        for(const k of q.bits){k.vy+=VM*.6*dt;k.x+=k.vx*dt;k.y+=k.vy*dt;k.vx*=.96;k.rot+=dt*8}
        return q.y<H+q.rp*4}
      const v=bv();b.w+=dt;   // 바람에 밀리는 힘을 키워 다가오거나 멀어지는 게 보이게
      b.X+=(v[0]+Math.sin(b.w*.7)*.2*M)*dt;b.Y+=v[1]*dt;b.Z+=v[2]*dt;
      const p=proj(b.X,b.Y,b.Z);
      if(p){if(b.lx!=null&&dt>0)b.svx+=((p.x-b.lx)/dt-b.svx)*.08;b.lx=p.x}   // 화면에서 옆으로 움직이는 속도(끈이 끌리는 정도)
      const out=!p||p.x<-200||p.x>W+200||p.y<-200||p.y>H+200;
      return b.w<6||(!out&&r*p.s>1.2)},
    spos(){if(pop)return null;const p=proj(b.X,b.Y,b.Z);return p&&{x:p.x,y:p.y}},
    draw(g){
      if(pop){const q=pop,L=q.rp*3.2,[h,sa,l]=c;
        if(q.t<.6)for(const k of q.bits){g.save();g.globalAlpha=1-q.t/.6;g.translate(k.x,k.y);g.rotate(k.rot);   // 고무 조각
          g.fillStyle=`hsl(${h},${sa}%,${l}%)`;g.beginPath();g.moveTo(-k.s,-k.s*.4);g.quadraticCurveTo(0,-k.s,k.s,-k.s*.2);g.lineTo(k.s*.4,k.s*.6);g.closePath();g.fill();g.restore()}
        if(q.t<.12){g.strokeStyle=`rgba(255,255,255,${.8*(1-q.t/.12)})`;g.lineWidth=2;g.beginPath();g.arc(q.x,q.y-q.rp,q.rp*(1+q.t*8),0,7);g.stroke()}   // 펑 하는 순간 원
        g.fillStyle=`hsl(${h},${sa-6}%,${l-14}%)`;g.beginPath();g.arc(q.x,q.y,Math.max(1.5,q.rp*.1),0,7);g.fill();      // 남은 매듭
        g.strokeStyle='rgba(70,70,70,.55)';g.lineWidth=Math.max(.8,q.rp*.035);g.beginPath();g.moveTo(q.x,q.y);
        for(let i=1;i<=10;i++){const t=i/10;g.lineTo(q.x+Math.sin(q.sw+t*5)*q.rp*.35*t-q.vx*.04*t,q.y-q.vy*.05*t*t+L*t*(1-Math.min(.35,q.t*.15)))}g.stroke();   // 바람에 나풀거리며 떨어지는 끈
        return}
      const p=proj(b.X,b.Y,b.Z);if(!p)return;const rp=r*p.s;
      balloon(g,p.x,p.y,rp,c,b.w*2.2,clamp(b.svx*.35,-rp*1.4,rp*1.4),clamp(b.svx*.004,-.2,.2))}};
}
// 입체 종이비행기: 좌우 날개 + 가운데 아래로 접혀 내려온 몸통(손잡이). 아래에서 보면 손잡이가 날개 앞쪽에 보임
// ax(앞)·ay(오른쪽)·az(아래) 세 방향의 화면 벡터로 그림. 단위 m
function paperShape(g,o,ax,ay,az,sz){
  const pt=(x,y,z)=>[o[0]+ax[0]*x*sz+ay[0]*y*sz+az[0]*z*sz,o[1]+ax[1]*x*sz+ay[1]*y*sz+az[1]*z*sz];
  const poly=(pts,fill,line)=>{g.beginPath();pts.forEach((q,i)=>{const[x,y]=pt(...q);i?g.lineTo(x,y):g.moveTo(x,y)});g.closePath();g.fillStyle=fill;g.fill();if(line){g.strokeStyle=line;g.stroke()}};
  g.lineWidth=Math.max(.6,Math.hypot(...ax)*sz*.012);g.lineJoin='round';
  const nose=[.62,0,0];
  poly([nose,[-.4,-.38,0],[-.4,-.08,.02]],'#dfe2e7','rgba(140,146,156,.5)');      // 왼쪽 날개(그늘)
  poly([nose,[-.4,.38,0],[-.4,.08,.02]],'#f5f6f8','rgba(140,146,156,.5)');        // 오른쪽 날개(밝음)
  poly([nose,[-.4,-.08,.02],[-.4,0,.02]],'#e8ebee');poly([nose,[-.4,.08,.02],[-.4,0,.02]],'#eef0f3');  // 날개 안쪽 접힌 띠
  poly([nose,[-.4,0,.02],[-.4,0,.2],[-.12,0,.17]],'#c3c8cf','rgba(120,126,136,.6)'); // 아래로 내려온 몸통(손잡이)
  const[a,b]=pt(...nose),[c,d]=pt(-.4,0,.02);g.strokeStyle='rgba(120,126,136,.55)';g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke(); // 가운데 접힌 선
}
function paper(g,x,y,sz,ang){ // 도감 아이콘용: 비스듬히 아래에서 본 모습
  const c=Math.cos(ang),s=Math.sin(ang);paperShape(g,[x,y],[c,s],[-s*.8,c*.8],[0,.65],sz);
}
function mkPaper(o={}){
  // 화면 옆이나 위쪽 밖에서 들어와 앞으로 곧게 날아감(손잡이는 항상 아래). 바람 쪽으로 아주 조금씩만 머리가 돌아감
  // 30%는 도중에 힘이 빠짐: 속도가 줄며 머리를 숙이고 점점 아래로 미끄러져 내려감(맞바람이면 더 빨리 힘이 빠짐)
  const Z=(8+R_()*5)*M,side=R_(),E=side<.4?[-60,H*(.12+.4*R_())]:side<.8?[W+60,H*(.12+.4*R_())]:[W*(.2+.6*R_()),-60];
  const Tg=[W*(.3+.4*R_()),H*(.22+.3*R_())],e=unproj(E[0],E[1],Z),tg=unproj(Tg[0],Tg[1],Z);if(!e||!tg)return NONE;
  const b={P:[...e],psi:Math.atan2(tg[1]-e[1],tg[0]-e[0]),t:0,air:3*M,fall:o.fall?1.5+R_():(R_()<.3?2+R_()*3:Infinity),falling:false,dive:(65+R_()*15)*D,pitch:0,roll:0,fallT:0,v0:0,seen:false,seenAt:0};
  return{upd(dt){b.t+=dt;const[ux,uy]=vel(),ws=(.15+S.wind*.12)*M,wh=Math.atan2(uy,ux);
      let d=wh-b.psi;d=Math.atan2(Math.sin(d),Math.cos(d));b.psi+=d*clamp(S.wind*.015,0,.08)*dt;   // 바람 쪽으로 아주 천천히
      let sink;
      if(b.seen&&b.t-b.seenAt>b.fall){
        if(!b.falling){b.falling=true;b.fallT=b.t;b.v0=b.air;sfx('paper',null,syn.paper,.4);egg('paperfall')}
        const u=b.t-b.fallT,k=sstep(u,0,1.6);                             // 멈추지 않고 날던 그대로 1.5초쯤에 걸쳐 머리가 숙여짐
        b.pitch=.05+(b.dive-.05)*k+Math.sin(u*5)*.04*k;                  // 65~80°(매번 랜덤)까지 + 살짝 흔들림
        const v=b.v0*(1-.25*k)+sstep(u,.6,3)*1.3*M;                        // 앞으로 가던 힘은 조금만 줄고, 숙인 머리 쪽으로 점점 빨라지며 떨어짐
        b.air=Math.max(.05*M,Math.cos(b.pitch)*v);sink=(.1*(1-k)+Math.sin(b.pitch)*v/M)*M}
      else{sink=(.1+Math.sin(b.t*.8)*.05)*M;b.pitch=Math.sin(b.t*.8)*.05}
      b.roll=Math.sin(b.t*1.1)*.06+d*.08+(b.falling?Math.sin(b.t*4.3)*.25*sstep(b.t-b.fallT,.6,1.6):0);   // 떨어질 땐 팔랑팔랑                                // 손잡이는 아래로 고정, 아주 살짝만 기울어짐
      b.P[0]+=(Math.cos(b.psi)*b.air+ux*ws)*dt;b.P[1]+=(Math.sin(b.psi)*b.air+uy*ws)*dt;b.P[2]-=sink*dt;
      const p=proj(...b.P);if(!b.seen&&onScr(p)){b.seen=true;b.seenAt=b.t;sfx('paper',p.x,syn.paper,.6)}
      const off=!p||p.x<-200||p.x>W+200||p.y<-200||p.y>H+200;
      return b.P[2]>.2*M&&b.t<90&&!(b.seen&&off)&&!(!b.seen&&b.t>8)},
    spos(){const p=proj(...b.P);return p&&{x:p.x,y:p.y}},
    draw(g){const[X,Y,Z]=b.P,p=proj(X,Y,Z);if(!p)return;const c=Math.cos(b.psi),s=Math.sin(b.psi);
      const f=proj(X+c*M,Y+s*M,Z),r=proj(X-s*M,Y+c*M,Z),d=proj(X,Y,Z-M);if(!f||!r||!d)return;
      const F1=[f.x-p.x,f.y-p.y],R1=[r.x-p.x,r.y-p.y],D1=[d.x-p.x,d.y-p.y],cr=Math.cos(b.roll),sr=Math.sin(b.roll),cp=Math.cos(b.pitch),sp=Math.sin(b.pitch);
      const R2=[R1[0]*cr+D1[0]*sr,R1[1]*cr+D1[1]*sr],D2=[D1[0]*cr-R1[0]*sr,D1[1]*cr-R1[1]*sr];
      const F2=[F1[0]*cp+D2[0]*sp,F1[1]*cp+D2[1]*sp],D3=[D2[0]*cp-F1[0]*sp,D2[1]*cp-F1[1]*sp];
      paperShape(g,[p.x,p.y],F2,R2,D3,1.4)}};
}
function mkBubbles(){
  const left=R_()<.5,n=8+R_()*7|0,list=[];let t=0,made=0;
  return{noAbduct:true, // 비눗방울은 UFO가 안 데려감
    upd(dt){t+=dt;const[ux,uy]=vel(),ws=(.2+S.wind*.15)*M;
      while(made<n&&t>made*.5){const Y=(1.5+R_()*1.5)*M;
        list.push({X:(left?-1:1)*4*M,Y,Z:Y*(.7+R_()*.9),vx:(left?1:-1)*(.5+R_()*.4)*M,r:(.08+R_()*.07)*M,h:R_()*360,life:6+R_()*8,a:0,w:R_()*6,pop:0});made++;
        sfx('bubble-blow',left?0:W,syn.blow,.5)}   // 방울이 하나 나올 때마다
      let any=made<n;
      for(const b of list){if(b.pop>.25)continue;any=true;
        if(b.pop>0){b.pop+=dt;continue}
        b.a+=dt;b.w+=dt;b.X+=(b.vx+ux*ws+Math.sin(b.w*1.7)*.1*M)*dt;b.Y+=uy*ws*dt;b.Z+=(.12+Math.sin(b.w)*.08)*M*dt;
        if(b.a>b.life){b.pop=.001;const q=proj(b.X,b.Y,b.Z);sfx('bubble-pop',q?q.x:null,syn.pop,.6)}}   // 터질 때
      return any},
    tap(px,py,dry){for(const b of list){if(b.pop)continue;const p=proj(b.X,b.Y,b.Z);if(!p)continue;const rp=b.r*p.s;   // 누르면 톡
        if(Math.hypot(px-p.x,py-p.y)<Math.max(rp*1.3,14)){if(!dry){b.pop=.001;sfx('bubble-pop',p.x,syn.pop,.8)}return true}}return false},
    spos(){return(pts=>pts.length?{x:pts.reduce((a,q)=>a+q.x,0)/pts.length,y:pts.reduce((a,q)=>a+q.y,0)/pts.length}:null)(list.filter(b=>!b.pop).map(b=>proj(b.X,b.Y,b.Z)).filter(p=>p))},
    draw(g){for(const b of list){if(b.pop>.25)continue;const p=proj(b.X,b.Y,b.Z);if(!p)continue;const rp=b.r*p.s;
      if(b.pop>0){g.strokeStyle=`rgba(255,255,255,${.6*(1-b.pop/.25)})`;g.lineWidth=1;g.beginPath();g.arc(p.x,p.y,rp*(1+b.pop*3),0,7);g.stroke()}
      else if(rp>.8)bubble(g,p.x,p.y,rp,b.h)}}};
}
function mkKite(o={}){
  const right=R_()<.5,ax=W*(right?.9:.1),ay=H+40,tx=W*(.35+.3*R_()),ty=H*(.22+.18*R_()),sz=VM*.09;
  const breakAt=o.brk?9+R_()*4:(R_()<.25?15+R_()*30:Infinity); // 25% 확률로 떠 있는 도중 줄이 끊어짐
  let t=0,broke=null;sfx('kite',ax,syn.flutter,.6);
  const at=t=>{const k=t<6?sstep(t,0,6):t>58?1-sstep(t,58,64):1,[wx]=windScr();
    return{x:ax+(tx-ax)*k+Math.sin(t*.5)*VM*.03*k,y:ay+(ty-ay)*k+Math.sin(t*.9)*VM*.02*k,ang:Math.sin(t*.9)*.15+wx*.15}};
  return{upd(dt){t+=dt;
      if(!broke&&t>=breakAt){const st=at(t),[wx]=windScr();
        broke={x:st.x,y:st.y,ang:st.ang,vx:wx*VM*.05+(R_()-.5)*VM*.02,vy:-VM*.03,s:1,bt:0,cx:st.x,cy:st.y};
        sfx('kite-snap',st.x,syn.snap);egg('kitecut')}                                   // 툭 끊어지는 소리
      if(broke){const b=broke;b.bt+=dt;b.vy-=VM*.006*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;  // 바람 타고 위로 멀어짐
        b.s=1/(1+b.bt*.07);b.ang+=(Math.sin(b.bt*1.3)*.5+.12)*dt;
        return b.bt<70&&sz*b.s>VM*.01&&b.y>-sz*2&&b.x>-sz*3&&b.x<W+sz*3}
      if(!broke&&t>8&&t<56&&R_()<.003)sfx('kite',at(t).x,syn.flutter,.4); // 바람에 펄럭
      return t<64},
    draw(g){
      if(!broke){const st=at(t);kite(g,st.x,st.y,sz,st.ang,t,ax,ay);return}
      const b=broke;
      if(b.bt<2.5){const f=b.bt/2.5,sag=f*f*H*.6;          // 남은 줄은 힘없이 아래로 처지며 사라짐
        g.strokeStyle=`rgba(40,40,40,${.45*(1-f)})`;g.lineWidth=1;g.beginPath();g.moveTo(ax,ay);
        g.quadraticCurveTo((b.cx+ax)/2,(b.cy+ay)/2+sag,b.cx+(ax-b.cx)*f*.3,b.cy+sag);g.stroke()}
      kite(g,b.x,b.y,sz*b.s,b.ang,t,null,null)}};
}
const HEART_TRAIL_CHANCE=.15,HEART_TRAIL_SIZE=.0021;   // ★ 하트 비행운 이스터에그 확률 · 하트 크기(화면 대비, 작을수록 작은 하트)
function mkJet(o={}){
  // 고도 1.4~2.4km를 가로지르는 여객기. 비행운은 실제 위치에 남겨서 원근대로 보임
  const F0=flyer(1.2+R_()*.8,.12);if(!F0)return NONE;
  const L=200,b={P:[...F0.pos]},trail=[],LIFE=30,snd=jetSound(F0.dur),c0=Math.cos(F0.psi),s0=Math.sin(F0.psi);let t=0,acc=0;
  // 하트: 비행기는 그대로 직선으로 날고, 화면 가운데쯤 지나간 구간의 비행운만 천천히 휘어서 하트 모양이 됨
  // 비행기가 화면 가운데쯤 들어오면 그때부터 잠깐 동안 남긴 비행운을 하트 자리로 옮김(하트는 화면 기준으로 그려서 어느 방향에서 봐도 하트)
  const heart=o.heart??R_()<HEART_TRAIL_CHANCE;let hs=null,heartSeen=false;
  const tailAt=P0=>[P0[0]-c0*L*.55*M,P0[1]-s0*L*.55*M,P0[2]];
  const startHeart=()=>{const p=proj(...b.P);if(!p||p.y<H*.18||p.y>H*.62||p.x<W*.15||p.x>W*.85)return;
    const p1=proj(b.P[0]+F0.v[0],b.P[1]+F0.v[1],b.P[2]);if(!p1)return;const spd=Math.hypot(p1.x-p.x,p1.y-p.y)||1,D2=clamp(VM*.1/spd,.8,5);
    const mid=proj(...tailAt([b.P[0]+F0.v[0]*D2/2,b.P[1]+F0.v[1]*D2/2,b.P[2]]));if(!mid)return;
    hs={T1:t,T2:t+D2,cx:mid.x,cy:mid.y,sc:VM*HEART_TRAIL_SIZE,rot:(R_()-.5)*.5,lob:.85+R_()*.3,ph:R_()*6,tip:unproj(mid.x,mid.y,b.P[2])}};   // 하트마다 살짝 기울고 좌우 크기·삐뚤빼뚤함이 다름
  // 직선 비행운 위 한 점에서 작은 하트 고리가 생기고 다시 직선으로 이어짐(하트 아래 꼭짓점이 비행운 위)
  const heartAt=s=>{const a=Math.PI+s*2*Math.PI;let hx=16*Math.sin(a)**3,hy=13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a);
    hx*=hx<0?hs.lob:2-hs.lob;hy+=1.3*Math.sin(3*a+hs.ph)+.8*Math.sin(5*a-hs.ph);hy+=17;                 // 비대칭 + 손으로 그린 듯한 울퉁불퉁함
    const c=Math.cos(hs.rot),sn=Math.sin(hs.rot),x=hx*c-hy*sn,y=hx*sn+hy*c;                             // 꼭짓점을 중심으로 살짝 기울임
    return unproj(hs.cx+x*hs.sc,hs.cy-y*hs.sc,b.P[2])};
  const dk=()=>clamp(Math.max(P.star,P.tint[3]*3),0,1);
  return{upd(dt){t+=dt;acc+=dt;for(const q of trail)q.a+=dt;
      const flying=t<F0.dur+1;
      if(flying){b.P[0]+=F0.v[0]*dt;b.P[1]+=F0.v[1]*dt;const p=proj(...b.P);if(snd&&p)snd.pan(p.x);
        if(acc>(hs&&t>=hs.T1-.3&&t<=hs.T2+.3?.03:.2)){acc=0;const q={P:[b.P[0]-c0*L*.55*M,b.P[1]-s0*L*.55*M,b.P[2]],a:0,n:R_()};
          if(heart&&!hs&&t>2)startHeart();
          if(hs&&t>=hs.T1&&t<=hs.T2){const H2=heartAt((t-hs.T1)/(hs.T2-hs.T1));if(H2){q.h=true;q.P0=[...q.P];q.H=H2;q.s=(t-hs.T1)/(hs.T2-hs.T1)}}trail.push(q)}}
      if(heart)for(const q of trail)if(q.h){   // 비행운에서 서서히 부풀어 오르며 하트가 됨: 꼭짓점에서 시작해 한 바퀴 순서대로 그려지고, 다 된 뒤에도 비행운처럼 천천히 퍼짐
        const m=sstep(q.a,.5+q.s*1.4,3+q.s*1.4),grow=(.3+.7*m)*(1+.18*sstep(q.a,4,14)),T=hs.tip;
        const hx=T[0]+(q.H[0]-T[0])*grow,hy=T[1]+(q.H[1]-T[1])*grow;q.P[0]=q.P0[0]+(hx-q.P0[0])*m;q.P[1]=q.P0[1]+(hy-q.P0[1])*m;
        if(!heartSeen&&q.s>.95&&m>.9){heartSeen=true;egg('heartcon')}}
      while(trail.length&&trail[0].a>LIFE)trail.shift();
      return flying||trail.length>0},
    draw(g){
      const pts=trail.map(q=>({q,p:proj(...q.P)})).filter(o=>o.p);
      g.lineCap='butt';g.lineJoin='round';
      for(let i=1;i<pts.length;i+=6){const end=Math.min(pts.length-1,i+5),Q=pts[end].q,a=Q.a,line=1-sstep(a,Q.h?7:6,Q.h?12:11);   // 하트도 비행운과 같은 순서(먼저 생긴 쪽부터)로 흩어짐if(line<.02)continue;
        g.strokeStyle=`rgba(255,255,255,${.62*(1-a/LIFE)*line})`;g.lineWidth=1.4+a*.2;g.beginPath();g.moveTo(pts[i-1].p.x,pts[i-1].p.y);
        for(let j=i;j<=end;j++)g.lineTo(pts[j].p.x,pts[j].p.y);g.stroke()}
      for(let i=0;i<pts.length;i+=2){const{q,p}=pts[i],k=q.h?sstep(q.a,6,11):sstep(q.a,5,10);if(k<.02)continue;
        const rr=(1.4+q.a*.2)*(.7+q.n*.7),al=.5*(1-q.a/LIFE)*k*(.25+.75*q.n),gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,rr);
        gr.addColorStop(0,`rgba(255,255,255,${al})`);gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.arc(p.x,p.y,rr,0,7);g.fill()}
      if(t<F0.dur+1&&dk()<.05){const f=flat3D(...b.P,F0.psi);if(f){g.save();g.transform(...f.m);jet(g,0,0,L,0,0);g.restore()}}},
    drawTop(g){const d=dk();if(t>=F0.dur+1||d<.05)return;const f=flat3D(...b.P,F0.psi);if(!f)return;  // 저녁·밤엔 어두운 실루엣 + 날개 불빛
      g.save();g.transform(...f.m);jet(g,0,0,L,0,.75+.25*d);jetLights(g,0,0,L,0,t,d);g.restore()}};
}
function mkStars(){
  const n=1+R_()*3|0,list=Array.from({length:n},(_,i)=>({x:W*(.1+.8*R_()),y:H*(.05+.35*R_()),ang:.5+R_()*.9,d:i*(1+R_()*2),t:0}));
  const head=s=>{const u=s.t-s.d,v=VM*1.1;return[s.x+Math.cos(s.ang)*v*u,s.y+Math.sin(s.ang)*v*u,u]};
  return{top:true,
    tap(px,py,dry){for(const s of list){if(s.caught)continue;const[x,y,u]=head(s);if(u<0||u>1)continue;   // 떨어지는 순간 누르면: 순발력 천재!
      const ex=x-Math.cos(s.ang)*VM*.1,ey=y-Math.sin(s.ang)*VM*.1;                                      // 머리~꼬리 앞부분까지 넉넉하게
      const d=Math.abs((px-x)*Math.sin(s.ang)-(py-y)*Math.cos(s.ang)),along=(px-ex)*Math.cos(s.ang)+(py-ey)*Math.sin(s.ang);
      if(d<26&&along>-20&&along<VM*.1+30){if(!dry){s.caught=1;actors.push(sparkFx(x,y,'#fff6c8'));egg('quickstar')}return true}}return false},
    upd(dt){let any=false;for(const s of list){s.t+=dt;if(!s.rang&&s.t>=s.d){s.rang=1;sfx('star',s.x,syn.star,.5)}if(s.t<s.d+1)any=true}return any},
    draw(g){for(const s of list){const u=s.t-s.d;if(u<0||u>1||s.caught)continue;const v=VM*1.1,x=s.x+Math.cos(s.ang)*v*u,y=s.y+Math.sin(s.ang)*v*u;
      streak(g,x,y,s.ang,VM*.22*Math.min(1,u*4),Math.sin(u*Math.PI))}}};
}
function mkButterfly(){
  let x=W*(.2+.6*R_()),y=H+30,a=-Math.PI/2,t=0,ph=0;const h=[30,45,200,0][R_()*4|0],sz=VM*.05;sfx('butterfly',x,null,.5);
  let ft=0,zz=1;
  return{bfly:1,upd(dt){t+=dt;const fl=this.flee;
      if(fl&&!fl.done){ft+=dt;const s=fl.from();ph+=30*dt;                                  // 도망: 새 반대쪽으로 지그재그
        if(s){const away=Math.atan2(y-s.y,x-s.x);let want=away+Math.sin(ft*9)*.9;if(fl.dodge===1){fl.dodge=2;zz=R_()<.5?1:-1;fl.side=.5}
          if(fl.side>0){fl.side-=dt;want=away+zz*1.5}                                        // 마지막 순간 옆으로 휙
          let d=want-a;d=Math.atan2(Math.sin(d),Math.cos(d));a+=clamp(d,-9*dt,9*dt)}
        const v=VM*(fl.side>0?.6:.3);x+=Math.cos(a)*v*dt;y+=Math.sin(a)*v*dt;x=clamp(x,-40,W+40);y=clamp(y,-40,H+40)}
      else{if(fl&&fl.done&&!fl.calm){fl.calm=t}const k=fl&&fl.calm?clamp(1-(t-fl.calm)/2,0,1):0;   // 놓친 뒤엔 2초쯤 서서히 진정
        ph+=(14+16*k)*dt;a+=(R_()-.5)*4*dt+(t>14?.4*dt:0);const v=VM*(.12+.15*k);x+=Math.cos(a)*v*dt;y+=Math.sin(a)*v*dt-VM*.01*dt}
      return t<4||(t<45&&x>-60&&x<W+60&&y>-60&&y<H+60)},
    spos(){return{x,y}},
    draw(g){butterfly(g,x,y,sz,ph,a+Math.PI/2,h)}};
}
/* 열기구를 3D로: 회전체(세로축) 풍선을 천 조각(고어)×높이 칸으로 나눠 구름과 같은 카메라로 투영.
   그래서 낮게 있을 땐 비스듬한 옆모습, 머리 위로 올라갈수록 둥근 밑면과 입구·바구니가 보임 */
const HP_H=[-1,-.85,-.6,-.3,0,.3,.55,.75,.9,1],HP_F=[.32,.4,.62,.84,.97,1,.92,.74,.48,0];
const hpF=h=>{for(let i=1;i<HP_H.length;i++)if(h<=HP_H[i]){const t=(h-HP_H[i-1])/(HP_H[i]-HP_H[i-1]);return HP_F[i-1]+(HP_F[i]-HP_F[i-1])*t}return 0};
const SUN=(()=>{const v=[-.35,.25,.9],l=Math.hypot(...v);return v.map(x=>x/l)})();
// 열기구 화면 좌표: 위치·크기는 원근 투영으로 정하되, 모양은 "세로축이 항상 화면 세로"인 카메라로 그림
// → 어느 위치에 있어도 기울지 않고 바구니는 항상 바로 아래. 올려다보는 각도(el)만큼 밑면이 보임
function hotView(b,maxEl){ // maxEl: 모양을 그릴 때 올려다보는 각도의 상한(너무 밑면만 보이지 않게)
  const p=proj(b.X,b.Y,b.Z);if(!p)return null;
  const el=Math.min(maxEl??9,Math.atan2(b.Z,Math.hypot(b.X,b.Y))),ce=Math.cos(el),se=Math.sin(el),k=p.s;
  return{p,el,map:(x,y,z)=>({x:p.x+x*k,y:p.y-(-y*se+z*ce)*k,d:y*ce+z*se}),v:[0,ce,se]};
}
function drawHot3D(g,b,Rw,col,flag){
  const V=hotView(b);if(!V)return;const{map,v,el}=V;
  const N=18,Hm=Rw*1.1,PT=(h,phi,r)=>{const rr=(r??hpF(h))*Rw;return[rr*Math.cos(phi),rr*Math.sin(phi),h*Hm]};
  const sub=(a,c)=>[a[0]-c[0],a[1]-c[1],a[2]-c[2]],cross=(a,c)=>[a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0]],dot=(a,c)=>a[0]*c[0]+a[1]*c[1]+a[2]*c[2];
  const quads=[];
  for(let k=0;k<N;k++){const pa=k/N*6.283+b.rot,pb=(k+1)/N*6.283+b.rot;
    for(let i=0;i<HP_H.length-1;i++){
      const w=[PT(HP_H[i],pa),PT(HP_H[i+1],pa),PT(HP_H[i+1],pb),PT(HP_H[i],pb)];
      const ctr=w.reduce((s,q)=>[s[0]+q[0]/4,s[1]+q[1]/4,s[2]+q[2]/4],[0,0,0]);
      let n=cross(sub(w[3],w[0]),sub(w[1],w[0]));if(dot(n,ctr)<0)n=n.map(x=>-x);
      if(dot(n,v)>=0)continue;                                   // 카메라 반대쪽 면은 안 그림
      const nl=Math.hypot(...n)||1,lam=Math.max(0,dot(n,SUN)/nl);
      quads.push({sp:w.map(q=>map(...q)),z:dot(ctr,v),br:(.56+.44*lam)*(k%2?1:1.1)});
    }}
  quads.sort((a,c)=>c.z-a.z);b.sil=quads.map(q=>q.sp);            // 밤 불빛을 풍선 모양 안에만 칠하려고 윤곽을 기억
  const fillQ=(q,c)=>{g.fillStyle=c;g.strokeStyle=c;g.lineWidth=.8;g.beginPath();g.moveTo(q.sp[0].x,q.sp[0].y);for(let j=1;j<4;j++)g.lineTo(q.sp[j].x,q.sp[j].y);g.closePath();g.fill();g.stroke()};
  for(const q of quads)fillQ(q,flag?`hsl(40,10%,${clamp(68+30*q.br,70,98)}%)`:`hsl(${col[0]},${col[1]}%,${clamp(col[2]*(.55+.6*q.br),15,85)}%)`);
  if(flag&&quads.length){                                         // 태극기: 내게 보이는 면에, 올라갈수록 아래쪽으로
    const h0=.25-.7*sstep(el,30*D,75*D),ph0=-Math.PI/2,S0=PT(h0,ph0),p0=map(...S0),pu=map(S0[0]+M,S0[1],S0[2]),pv=map(S0[0],S0[1],S0[2]+M);
    g.save();g.beginPath();for(const q of quads){g.moveTo(q.sp[0].x,q.sp[0].y);for(let j=1;j<4;j++)g.lineTo(q.sp[j].x,q.sp[j].y);g.closePath()}g.clip();
    g.transform(pu.x-p0.x,pu.y-p0.y,-(pv.x-p0.x),-(pv.y-p0.y),p0.x,p0.y);taegeuk(g,0,0,Rw/M*.3);g.restore();
  }
  // 아래쪽 입구(안쪽이 들여다보임, 버너가 켜지면 주황빛)
  const ring=[];for(let k=0;k<20;k++)ring.push(map(...PT(-1,k/20*6.283)));
  const mc=map(0,0,-Hm);b.mcs=mc;
  g.fillStyle='#2a1a13';g.beginPath();g.moveTo(ring[0].x,ring[0].y);for(const q of ring)g.lineTo(q.x,q.y);g.closePath();g.fill();
  const nk=clamp(Math.max(P.star,P.tint[3]*3),0,1);              // 저녁·밤에만 입구 안쪽이 은은하게 켜져 있음(깜빡임 없음)
  if(nk>.02){const rr=Math.max(...ring.map(q=>Math.hypot(q.x-mc.x,q.y-mc.y))),gr=g.createRadialGradient(mc.x,mc.y,0,mc.x,mc.y,rr);
    gr.addColorStop(0,`rgba(255,200,110,${.45*nk})`);gr.addColorStop(1,'rgba(255,120,40,0)');g.fillStyle=gr;g.fill()}
  // 줄과 바구니(항상 바로 아래)
  const s=.16*Rw,zt=-Hm-.55*Rw,zb=zt-.22*Rw,C=[[-s,-s],[s,-s],[s,s],[-s,s]];
  const top=C.map(([x,y])=>map(x,y,zt)),bot=C.map(([x,y])=>map(x,y,zb));
  g.strokeStyle='rgba(60,42,32,.9)';g.lineWidth=Math.max(.6,Rw*V.p.s*.012);g.beginPath();
  C.forEach(([x,y],j)=>{const r0=map(...PT(-1,Math.atan2(y,x)));g.moveTo(r0.x,r0.y);g.lineTo(top[j].x,top[j].y)});g.stroke();
  for(let j=0;j<4;j++){const j2=(j+1)%4,nrm=[C[j][0]+C[j2][0],C[j][1]+C[j2][1],0];if(dot(nrm,v)>=0)continue;
    g.fillStyle=j%2?'#8a4b2a':'#7a4224';g.beginPath();g.moveTo(top[j].x,top[j].y);g.lineTo(top[j2].x,top[j2].y);g.lineTo(bot[j2].x,bot[j2].y);g.lineTo(bot[j].x,bot[j].y);g.closePath();g.fill()}
  g.fillStyle='#5e331c';g.beginPath();g.moveTo(bot[0].x,bot[0].y);for(const q of bot)g.lineTo(q.x,q.y);g.closePath();g.fill();
}
function mkHotair(o={}){
  // 풍선처럼: 앞쪽 낮은 곳에서 떠올라 바람 따라 흘러가며, 머리 위로 높이 올라갈수록 작아지다 사라짐
  const flag=o.flag??R_()<.1,col=flag?null:HCOL[R_()*HCOL.length|0],[ux]=vel(),Rw=8*M;
  const b={X:(R_()-.5)*90*M-ux*15*M,Y:(50+R_()*20)*M,Z:0,w:0,rot:R_()*6};
  b.Z=Math.hypot(b.X,b.Y)*Math.tan(21*D);                       // 화면 아래 가장자리 밑에서 출발
  if(flag)setTimeout(()=>egg('flag'),2500);
  let burn=1+R_()*1.5;
  const burner=k=>{const v=clamp(k,.15,1);sfx('burner',null,()=>{noiseHit('bandpass',320,.9,.07*v,.06,1.7);noiseHit('lowpass',170,.7,.06*v,.08,1.9)},.7*v)};
  const alpha=()=>(1-sstep(b.Z,260*M,360*M))*Math.min(1,b.w/2);
  return{upd(dt){b.w+=dt;b.rot+=dt*.03;const[vx,vy]=vel(),ws=(.5+S.wind*.35)*M;                     // 무게가 있어서 풍선보다 덜 밀림
      b.X+=(vx*ws+Math.sin(b.w*.4)*.6*M)*dt;b.Y+=vy*ws*dt;b.Z+=4.5*M*dt; // 바람 쪽으로 조금씩, 좌우로 살짝 흔들리며 상승
      const p=proj(b.X,b.Y,b.Z);
      burn-=dt;if(burn<0){burn=8+R_()*7;burner(p?Rw*p.s/80:.3)}   // 멀수록 버너 소리 작게
      return b.w<5||(alpha()>.01&&p&&p.y>-200&&p.x>-300&&p.x<W+300)},
    draw(g){const a=alpha();if(a<.01)return;g.globalAlpha=a;drawHot3D(g,b,Rw,col,flag);g.globalAlpha=1},
    drawTop(g){const nk=clamp(Math.max(P.star,P.tint[3]*3),0,1),a=alpha();if(nk<.02||a<.01||!b.sil||!b.mcs)return;
      // 버너 불빛이 천을 안에서 비춰 풍선 전체가 등불처럼 은은하게 밝아짐(입구 쪽이 가장 밝고 위로 갈수록 옅어짐)
      const mc=b.mcs;let far=1;for(const q of b.sil)for(const v of q)far=Math.max(far,Math.hypot(v.x-mc.x,v.y-mc.y));
      g.save();g.beginPath();for(const q of b.sil){g.moveTo(q[0].x,q[0].y);for(let j=1;j<4;j++)g.lineTo(q[j].x,q[j].y);g.closePath()}g.clip();
      const gr=g.createRadialGradient(mc.x,mc.y,0,mc.x,mc.y,far);
      gr.addColorStop(0,`rgba(255,175,95,${.5*nk*a})`);gr.addColorStop(.55,`rgba(255,155,85,${.26*nk*a})`);gr.addColorStop(1,`rgba(255,140,80,${.1*nk*a})`);
      g.globalCompositeOperation='lighter';g.fillStyle=gr;g.fillRect(mc.x-far,mc.y-far,far*2,far*2);g.restore();
      const rr=far*.35,h=g.createRadialGradient(mc.x,mc.y,0,mc.x,mc.y,rr);        // 입구 둘레의 작은 빛 번짐
      h.addColorStop(0,`rgba(255,195,110,${.2*nk*a})`);h.addColorStop(1,'rgba(255,160,80,0)');
      g.globalCompositeOperation='lighter';g.fillStyle=h;g.beginPath();g.arc(mc.x,mc.y,rr,0,7);g.fill();g.globalCompositeOperation='source-over'}};
}
// 아래에서 올려다본 UFO: 높이 있을수록 바닥 원반과 가운데 빛, 테두리 불빛이 보이고, 낮게 있으면 위쪽 돔도 보임
function hull2(ps){const p=[...ps].sort((a,b)=>a.x-b.x||a.y-b.y),cr=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x),lo=[],up=[];   // 점들의 바깥 윤곽(볼록 껍질)
  for(const q of p){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],q)<=0)lo.pop();lo.push(q)}
  for(let i=p.length-1;i>=0;i--){const q=p[i];while(up.length>1&&cr(up[up.length-2],up[up.length-1],q)<=0)up.pop();up.push(q)}
  return lo.slice(0,-1).concat(up.slice(0,-1))}
function ufo3D(g,b,R,t){
  const V=hotView(b,18*D);if(!V)return;const{map,v}=V;            // 18°까지만 올려다본 각도로: 돔과 옆 테두리가 보여 UFO인 게 알아보임
  const ring=(z,r,n)=>{const a=[];for(let k=0;k<n;k++){const q=k/n*6.283;a.push(map(Math.cos(q)*r,Math.sin(q)*r,z))}return a};
  const fill=(pts,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(pts[0].x,pts[0].y);for(const q of pts)g.lineTo(q.x,q.y);g.closePath();g.fill()};
  {const P_=[];for(let i=0;i<=10;i++){const f=i/10*Math.PI/2;P_.push(...ring(.04*R+.5*R*Math.sin(f),.5*R*Math.cos(f),28))}   // 위쪽 유리 돔: 반구를 여러 겹으로 찍은 뒤 바깥 윤곽만 → 매끈한 둥근 돔
    const hull=hull2(P_);let y0=Infinity,y1=-Infinity;for(const q of hull){y0=Math.min(y0,q.y);y1=Math.max(y1,q.y)}
    const gr=g.createLinearGradient(0,y0,0,y1);gr.addColorStop(0,'rgba(222,243,255,.97)');gr.addColorStop(.55,'rgba(165,212,248,.96)');gr.addColorStop(1,'rgba(120,178,232,.96)');fill(hull,gr);
    const top=map(-.12*R,.0,.42*R),hr=Math.max(1,(y1-y0)*.28);g.fillStyle='rgba(255,255,255,.55)';g.beginPath();g.ellipse(top.x-hr*.6,top.y,hr*.9,hr*.42,-.25,0,7);g.fill()}   // 유리에 비친 빛
  fill(ring(.04*R,R,40),'#cdd2da');fill(ring(-.04*R,R,40),'#9aa1ad');
  fill(ring(-.08*R,.8*R,36),'#6c7481');
  const hatch=ring(-.1*R,.28*R,20),c=map(0,0,-.1*R);fill(hatch,'#4a5160');
  const hr=Math.max(...hatch.map(q=>Math.hypot(q.x-c.x,q.y-c.y)))*1.3,gl=g.createRadialGradient(c.x,c.y,0,c.x,c.y,hr);
  gl.addColorStop(0,'rgba(180,235,255,.75)');gl.addColorStop(1,'rgba(180,235,255,0)');g.fillStyle=gl;g.beginPath();g.arc(c.x,c.y,hr,0,7);g.fill();
  for(let k=0;k<12;k++){const q=k/12*6.283+t*.6;if(Math.cos(q)*v[0]+Math.sin(q)*v[1]-.3*v[2]>.25)continue;   // 내 쪽을 향한 불빛만
    const pt=map(Math.cos(q)*R*.98,Math.sin(q)*R*.98,-.03*R),a=.45+.55*Math.max(0,Math.sin(t*3-k*.9)),rr=Math.max(1.5,R*V.p.s*.09);
    const gr=g.createRadialGradient(pt.x,pt.y,0,pt.x,pt.y,rr);gr.addColorStop(0,`rgba(235,250,255,${a})`);gr.addColorStop(.4,`rgba(170,225,255,${a*.6})`);gr.addColorStop(1,'rgba(170,225,255,0)');
    g.fillStyle=gr;g.beginPath();g.arc(pt.x,pt.y,rr,0,7);g.fill()}   // 은은한 하늘색 불빛 한 가지가 차례로 밝아짐
}
// 저녁·밤: 밤 색조 위에 다시 그려서 테두리 불빛과 바닥의 푸른빛이 은은하게 빛나 보임
function ufoGlow(g,b,R,t,nk){
  const V=hotView(b,18*D);if(!V)return;const{map,v}=V,k=R*V.p.s;
  g.globalCompositeOperation='lighter';
  const c=map(0,0,-.1*R),hr=k*.7,h=g.createRadialGradient(c.x,c.y,0,c.x,c.y,hr);       // 바닥 가운데 빛
  h.addColorStop(0,`rgba(170,230,255,${.5*nk})`);h.addColorStop(1,'rgba(170,230,255,0)');g.fillStyle=h;g.beginPath();g.arc(c.x,c.y,hr,0,7);g.fill();
  for(let i=0;i<12;i++){const q=i/12*6.283+t*.6;if(Math.cos(q)*v[0]+Math.sin(q)*v[1]-.3*v[2]>.25)continue;
    const pt=map(Math.cos(q)*R*.98,Math.sin(q)*R*.98,-.03*R),a=(.35+.65*Math.max(0,Math.sin(t*3-i*.9)))*nk,rr=Math.max(3,k*.16);
    const gr=g.createRadialGradient(pt.x,pt.y,0,pt.x,pt.y,rr);gr.addColorStop(0,`rgba(225,248,255,${.8*a})`);gr.addColorStop(1,'rgba(170,225,255,0)');
    g.fillStyle=gr;g.beginPath();g.arc(pt.x,pt.y,rr,0,7);g.fill()}
  g.globalCompositeOperation='source-over';
}
// ★ UFO 이스터에그(납치) 확률. 0.2 = 20%. 테스트할 땐 1로 바꾸면 매번 나와요
// ★ UFO: 화면에 데려갈 수 있는 것(민들레 홀씨·새·풍선·종이비행기 등)이 있으면 늘 그걸 데려감.
//   아무것도 없으면 이 확률로 나(화면 쪽)를 비추고, 나머지는 잠깐 떠 있다가 슝 사라짐. 0.2 = 20%
const UFO_BEAM_ME_CHANCE=0.2;
function beamHum(dur){ // 낮게 웅웅대는 빛줄기 소리
  if(!A.on)return;const c=A.ctx,t=c.currentTime,g=c.createGain(),l=c.createOscillator(),lg=c.createGain();
  l.frequency.value=5;lg.gain.value=.012;l.connect(lg).connect(g.gain);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.022,t+.6);g.gain.setValueAtTime(.022,t+dur-.6);g.gain.linearRampToValueAtTime(0,t+dur);
  for(const f of[150,226]){const o=c.createOscillator();o.frequency.value=f;o.connect(g);o.start(t);o.stop(t+dur)}
  g.connect(A.fx);l.start(t);l.stop(t+dur);
}
function mkUfo(o={}){
  let H0=null;for(let n=0;n<20&&!H0;n++)H0=unproj(W*(.3+.4*R_()),H*(.2+.35*R_()),(60+R_()*50)*M);
  if(!H0)return NONE;
  const R=8*M,side=R_()<.5?-1:1,b={X:H0[0]+side*300*M,Y:H0[1],Z:H0[2]};
  const ex=-Math.PI+R_()*Math.PI;                              // 사라지는 방향: 위쪽 반원(옆~위)만
  const me=o.noTarget||(o.me??R_()<UFO_BEAM_ME_CHANCE);let TZ=9,decided=o.abd===false;   // 빛줄기를 쏘는 UFO는 조금 더 오래 머묾(10.4초)
  let t=0,zipped=false,tail=[],sp=null,beam=null;sfx('ufo',null,()=>warble(1.3),.5);
  const zipPos=()=>{const u=t-(TZ+.25),k=u>0?u*u*VM*2.2+u*VM*.6:0;return[sp.x+Math.cos(ex)*k,sp.y+Math.sin(ex)*k]};
  const mouth=()=>{const V=hotView(b,18*D);return V?V.map(0,0,-.1*R):{x:W/2,y:H/3}};     // 빛줄기가 나오는 바닥 가운데
  return{upd(dt){t+=dt;
      if(t<3){const k=sstep(t,0,3);b.X=H0[0]+side*300*M*(1-k)}             // 옆에서 쓱 날아와
      else if(t<TZ){b.X=H0[0]+Math.sin(t*2)*1.5*M;b.Z=H0[2]+Math.sin(t*3.1)*.8*M}  // 둥실둥실 떠 있다가
      else if(!zipped){zipped=true;const p=proj(b.X,b.Y,b.Z);sp=p?{x:p.x,y:p.y,s:p.s}:{x:W/2,y:H/3,s:F};
        sfx('ufo-zip',null,()=>{tone(500,2600,.45,.03,'sine');tone(800,3400,.35,.015,'triangle',.05);noiseHit('highpass',2500,.8,.03,.05,.5)})}
      if(!decided&&t>=4){decided=true;                               // 화면에 보이는 홀씨·새·풍선 등이 있으면 100% 그중 하나를 데려가고, 없으면 20%만 나를 비춤
        const cand=actors.filter(a=>a.spos&&!a.capt&&!a.noAbduct).map(a=>({a,p:a.spos()})).filter(o=>onScr(o.p));
        const pick=cand.length&&!o.noTarget?cand[R_()*cand.length|0]:null;
        if(pick||me){TZ=10.4;beam={tg:pick&&pick.a,done:false};if(pick)pick.a.capt={s0:pick.p,k:0,to:mouth};
          sfx('ufo-beam',null,()=>beamHum(4.8),.6)}}
      if(beam){if(beam.tg)beam.tg.capt.k=sstep(t,5.3,8.4)**1.3;
        if(!beam.done&&t>=8.6){beam.done=true;
          if(beam.tg){egg('abduct');sfx('ufo-catch',null,()=>{tone(500,900,.15,.03);tone(700,1300,.15,.025,'sine',.12);tone(900,1800,.25,.02,'sine',.24)})}   // 쏙 빨려 들어감
          else{egg('beamme');sfx('ufo-miss',null,()=>{tone(880,660,.18,.025);tone(660,440,.3,.02,'sine',.16)})}}}                                       // 놓침
      if(!zipped)return true;
      if(t>TZ+.25){tail.push(zipPos());if(tail.length>14)tail.shift()}
      if(t>9.9&&t-dt<=9.9)$('beamGlow').style.opacity=0;
      const[x,y]=zipPos();return t<TZ+.3||(x>-200&&x<W+200&&y>-200&&y<H+200&&t<TZ+3)},
    draw(g){if(t>=TZ+.25)return;const k=t<TZ?1:1-sstep(t,TZ,TZ+.25);if(k>.03)ufo3D(g,b,R*k,t)},   // 변신하며 작아짐
    drawTop(g){const nk=clamp(Math.max(P.star,P.tint[3]*3),0,1);
      if(t<TZ+.25&&nk>.02){const k=t<TZ?1:1-sstep(t,TZ,TZ+.25);if(k>.03)ufoGlow(g,b,R*k,t,nk)}
      if(beam&&t<9.8){                                               // 빛줄기
        const o=mouth(),len=sstep(t,4,5.2)*(1-sstep(t,8.6,9.8)),fl=.88+.12*Math.sin(t*31); // 몸체에서 아래로 뻗고, 사라질 땐 아래부터 몸체 쪽으로 걷힘
        if(len>.005){
        const V=hotView(b,18*D),wt=Math.max(6,R*(V?V.p.s:1)*.55);  // 몸체 쪽은 좁게(바닥 원반보다 작게)
        let e,wb;if(beam.tg&&beam.tg.capt){const c=beam.tg.capt,k=c.k;e={x:c.s0.x+(o.x-c.s0.x)*k,y:c.s0.y+(o.y-c.s0.y)*k};wb=Math.max(wt*2.4,VM*.1*(1-.5*k))}
        else{e={x:o.x,y:H+30};wb=W*.42}                               // 아무것도 없으면 나(화면 아래)를 향해
        wb=Math.max(wb,wt*1.8);
        const ey={x:o.x+(e.x-o.x)*len,y:o.y+(e.y-o.y)*len},we=wt+(wb-wt)*len;
        const dx=ey.x-o.x,dy=ey.y-o.y,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;
        const gr=g.createLinearGradient(o.x,o.y,ey.x,ey.y);gr.addColorStop(0,`rgba(205,250,255,${.34*fl})`);gr.addColorStop(1,`rgba(170,240,255,${.1*fl})`);
        g.globalCompositeOperation='lighter';g.fillStyle=gr;g.beginPath();
        g.moveTo(o.x+nx*wt/2,o.y+ny*wt/2);g.lineTo(ey.x+nx*we/2,ey.y+ny*we/2);g.lineTo(ey.x-nx*we/2,ey.y-ny*we/2);g.lineTo(o.x-nx*wt/2,o.y-ny*wt/2);g.closePath();g.fill();
        g.fillStyle=`rgba(230,255,255,${.6*fl})`;                     // 빛줄기 안에서 위로 떠오르는 작은 빛 알갱이
        for(let i=0;i<16;i++){const u=1-((t*.45+i/16)%1);if(u>1)continue;const w=Math.sin(i*7.3)*.45*(wt+(we-wt)*u);
          g.beginPath();g.arc(o.x+dx*u+nx*w,o.y+dy*u+ny*w,1.6,0,7);g.fill()}
        if(!beam.tg){const gk=sstep(t,5.2,6.5)*(1-sstep(t,8.2,8.8)),bg=g.createRadialGradient(o.x,H*1.2,0,o.x,H*1.2,H*.95);   // 내가 빛에 휩싸이는 느낌
          bg.addColorStop(0,`rgba(205,250,255,${.32*gk})`);bg.addColorStop(1,'rgba(205,250,255,0)');g.fillStyle=bg;g.fillRect(0,0,W,H);
          $('beamGlow').style.opacity=(gk*(.85+.15*Math.sin(t*9))).toFixed(3)}   // 화면(나) 쪽으로 실제로 빛이 비침 — 나뭇가지까지 살짝 밝아짐, 너무 밝지 않게
        g.globalCompositeOperation='source-over'}}
      if(!sp)return;const[x,y]=zipPos();
      if(t<TZ+.4){const f=sstep(t,TZ,TZ+.2)*(1-sstep(t,TZ+.25,TZ+.4)),r=Math.max(VM*.05,R*sp.s*2),gr=g.createRadialGradient(x,y,0,x,y,r); // 번쩍
        gr.addColorStop(0,`rgba(235,250,255,${f})`);gr.addColorStop(1,'rgba(170,220,255,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
      if(tail.length>1){const[tx,ty]=tail[0],gr=g.createLinearGradient(x,y,tx,ty);    // 별똥별처럼 꼬리를 끌며 사라짐
        gr.addColorStop(0,'rgba(240,252,255,.95)');gr.addColorStop(.3,'rgba(170,225,255,.6)');gr.addColorStop(1,'rgba(170,225,255,0)');
        g.strokeStyle=gr;g.lineWidth=3;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(tx,ty);g.stroke();
        g.fillStyle='rgba(255,255,255,.95)';g.beginPath();g.arc(x,y,3,0,7);g.fill()}}};
}
// 반짝 터지는 별가루(별똥별 잡기·별 따기)
function sparkFx(x,y,col){const ps=Array.from({length:14},(_,i)=>{const a=i/14*6.283+Math.random()*.4,v=VM*(.08+Math.random()*.12);return{a,v}});let t=0;
  sfx('unlock',x,syn.unlock,.5);
  return{top:true,upd(dt){t+=dt;return t<1},draw(g){const k=t;g.save();g.globalCompositeOperation='lighter';
    const gr=g.createRadialGradient(x,y,0,x,y,VM*.06*(1-k*.5));gr.addColorStop(0,`rgba(255,250,215,${.9*(1-k)})`);gr.addColorStop(1,'rgba(255,250,215,0)');g.fillStyle=gr;g.fillRect(x-VM*.07,y-VM*.07,VM*.14,VM*.14);
    g.fillStyle=col;for(const q of ps){const d=q.v*(1-(1-k)**2);g.globalAlpha=1-k;g.beginPath();g.arc(x+Math.cos(q.a)*d,y+Math.sin(q.a)*d+k*k*VM*.05,1.6*(1-k*.5),0,7);g.fill()}
    g.restore()}}}
// 밤하늘 별 따기: 별을 누르면 반짝 하고 손에 쏙. 2분 뒤 그 자리에 다시 떠요
const starAt=(px,py)=>P.star>=.5&&stars.find(st=>!st.gone&&Math.hypot(px-st.x*W,py-st.y*H)<=14);   // 누를 수 있는 별(마우스 올리면 손가락 커서)
function pluckStar(px,py){if(P.star<.5)return false;
  for(const st of stars){if(st.gone)continue;const x=st.x*W,y=st.y*H;if(Math.hypot(px-x,py-y)>14)continue;
    st.gone=1;drawSky();actors.push(sparkFx(x,y,'#fffbe0'));egg('pickstar');setTimeout(()=>{st.gone=0;drawSky()},120e3);return true}
  return false}
// 반딧불이: 저녁·밤에 바로 옆(화면 아래쪽)에서 깜빡이며 떠다님. 가까워서 크고 살짝 흐릿하게
function mkFireflies(){
  const n=7+R_()*6|0,fs=Array.from({length:n},()=>({x:W*(.05+.9*R_()),y:H*(.45+.5*R_()),a:R_()*6.283,ph:R_()*6,sp:.6+R_()*.8,z:.6+R_()*1.1,blink:R_()*3}));
  const LIFE=40;let t=0,end=LIFE,fo=3;   // ★ 반딧불이 머무는 시간(초) · fo: 사라지는 데 걸리는 시간
  sfx('firefly',null,null,.4);
  return{fly:1,stop(){fo=.6;end=Math.min(end,t+.6)},   // 끄면 바로(0.6초 만에) 사라짐
    upd(dt){t+=dt;for(const f of fs){f.a+=(Math.sin(t*.7+f.ph)*1.2+(R_()-.5))*dt;const v=VM*.03*f.sp;
      f.x+=Math.cos(f.a)*v*dt;f.y+=Math.sin(f.a)*v*dt-VM*.004*dt;if(f.y<H*.25)f.a=Math.PI/2;if(f.x<-20)f.x=W+10;if(f.x>W+20)f.x=-10}
      if(clamp(Math.max(P.star,P.tint[3]*3),0,1)<.35&&end>t+3)end=t+3;   // 낮·노을로 바뀌면 3초 안에 스르륵 사라짐
      return t<end},
    drawTop(g){const fade=clamp(Math.min(t/4,(end-t)/fo),0,1);g.save();g.globalCompositeOperation='lighter';
      for(const f of fs){const c=(t*f.sp*.7+f.blink)%3.2,on=c<1.4?Math.sin(c/1.4*Math.PI):0;if(on<.02)continue;   // 켜졌다 꺼졌다
        const r=VM*.0075*f.z,a=on*fade,gr=g.createRadialGradient(f.x,f.y,0,f.x,f.y,r);   // 별보다 조금 큰 작은 빛: 또렷한 점 + 짧게 번지는 빛
        gr.addColorStop(0,`rgba(245,255,190,${a})`);gr.addColorStop(.16,`rgba(225,255,140,${a*.9})`);gr.addColorStop(.4,`rgba(195,255,105,${a*.3})`);gr.addColorStop(1,'rgba(160,240,80,0)');
        g.fillStyle=gr;g.fillRect(f.x-r,f.y-r,r*2,r*2)}
      g.restore()},
    draw(){}};
}
// 오로라: 100km 넘는 아주 높은 곳에 걸린 빛의 커튼을 땅에서 올려다본 모습. 구름과 같은 카메라로 투영해서
// 멀리(북쪽 지평선 쪽) 있는 건 낮게 깔린 띠로, 머리 위에 가까운 건 빛줄기가 천정 쪽으로 모여드는 모양으로 보임. 구름 뒤에 그려짐
// 한 번 나올 때마다 색감 하나를 고르고(같은 색감) 커튼 1~4개가 서로 다른 거리·모양으로 걸림
const AURORA_PAL=[   // [아래 가장자리 → 위] 색. 아래쪽이 가장 밝고 위로 갈수록 옅어짐
  [[0,'170,255,200',0],[.04,'175,255,205',.95],[.16,'95,255,150',.85],[.42,'60,220,140',.42],[.72,'110,120,230',.16],[1,'150,110,255',0]],   // 초록(가장 흔한)
  [[0,'255,120,200',0],[.03,'255,115,195',.9],[.1,'160,255,175',.9],[.36,'80,230,150',.48],[.7,'200,80,150',.2],[1,'220,60,120',0]],     // 아래 분홍 테 + 초록
  [[0,'150,255,190',0],[.04,'150,255,190',.9],[.2,'90,240,150',.6],[.46,'200,130,120',.34],[.76,'230,60,95',.26],[1,'200,40,80',0]],     // 위가 붉은 오로라
  [[0,'200,180,255',0],[.04,'205,185,255',.9],[.2,'145,125,255',.6],[.5,'105,95,235',.34],[1,'185,95,245',0]],                          // 보라·파랑
  [[0,'150,255,240',0],[.04,'160,255,240',.9],[.2,'85,232,222',.6],[.5,'60,170,225',.3],[1,'120,120,255',0]]                             // 청록
];
const auroraStrips=[];
// 띠: 아래 가장자리가 확 끊기지 않고 번지게(색 단계 위치를 살짝 위로 밀어 둠)
function auroraStrip(k){if(!auroraStrips[k]){const[c,g]=canvas(1,256),gr=g.createLinearGradient(0,256,0,0);
  for(const[o,col,a]of AURORA_PAL[k])gr.addColorStop(Math.pow(o,.75),`rgba(${col},${a})`);g.fillStyle=gr;g.fillRect(0,0,1,256);auroraStrips[k]=c}return auroraStrips[k]}
let auroraBuf=null,auroraGlow=null;
function mkAurora(o={}){let t=0,end=o.sel||o.hold?Infinity:70;sfx('aurora',null,null,.4);
  const pal=R_()*AURORA_PAL.length|0,strip=auroraStrip(pal),n=1+(R_()*4|0),KM=1;
  const cs=Array.from({length:n},(_,i)=>{const arc=R_()<.22,over=R_()<.25;   // 고요한 띠(아크) / 일렁이는 커튼, 가끔은 거의 머리 위
    const d=over?25+R_()*45:80+R_()*250;
    return{arc,d,zb:95+R_()*15,h:arc?40+R_()*60:90+R_()*(pal===2?220:150),cx:(R_()-.5)*220,half:220+R_()*480,
      a1:Math.min(d*.4,arc?6+R_()*14:15+R_()*55),k1:6.283/(300+R_()*600),p1:R_()*6.3,w1:.02+R_()*.04,a2:arc?2:5+R_()*18,k2:6.283/(70+R_()*150),p2:R_()*6.3,w2:.05+R_()*.08,
      fk:6.283/(18+R_()*30),fp:R_()*6.3,fw:.4+R_()*.7,a3:3+R_()*5,k3:6.283/(25+R_()*35),w3:.6+R_()*.7,fl:2+R_()*2,iw:.05+R_()*.12,ip:R_()*6.3,amp:.75+R_()*.35}});
  return{sel:o.sel,upd(dt){t+=dt;if(o.hold){if(!o.hold()&&end===Infinity)end=t+6}else if(o.sel){if(!selOn(o.sel)&&end===Infinity)end=t+6}else if(clamp(Math.max(P.star,P.tint[3]*3),0,1)<.45&&end>t+4)end=t+4;return t<end},draw(g){const f=clamp(Math.min(t/6,(end-t)/6),0,1)*clamp(P.star*1.5,0,1);if(f<=0)return;   // 구름: 뒤의 오로라를 가리는 어두운 실루엣 + 오로라 빛이 아래쪽부터 은은하게 비침
      const col=AURORA_PAL[pal][2][1];g.save();g.globalCompositeOperation='source-atop';
      g.fillStyle=`rgba(6,10,24,${.38*f})`;g.fillRect(0,0,W,H);
      const gr=g.createLinearGradient(0,H,0,0);gr.addColorStop(0,`rgba(${col},${.13*f})`);gr.addColorStop(.6,`rgba(${col},${.05*f})`);gr.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gr;g.fillRect(0,0,W,H);g.restore()},   // 고른 동안은 계속(밤에만 보임) · 저절로 온 건 낮이 되면 사라짐
    under(g){const f=clamp(Math.min(t/6,(end-t)/6),0,1)*clamp(P.star*1.5,0,1);if(f<=0)return;
      const bw=Math.ceil(W/2),bh=Math.ceil(H/2);if(!auroraBuf||auroraBuf[0].width!==bw||auroraBuf[0].height!==bh)auroraBuf=canvas(bw,bh);   // 반 해상도 버퍼에 빛을 더해 그린 뒤 키워서 → 부드럽게 번짐
      const[bc,b]=auroraBuf;b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,bw,bh);b.setTransform(.5,0,0,.5,0,0);b.globalCompositeOperation='lighter';
      for(const c of cs){const I=f*(.7+.3*Math.sin(t*c.iw+c.ip))*c.amp*(pal===3?1.25:1),N=240;let prev=null;
        for(let k=0;k<=N;k++){const u=k/N,x=c.cx-c.half+2*c.half*u;
          const y=Math.max(15,c.d+c.a1*Math.sin(x*c.k1+c.p1+t*c.w1)+c.a2*Math.sin(x*c.k2+c.p2-t*c.w2)+c.a3*Math.sin(x*c.k3-t*c.w3));   // + 커튼을 따라 흘러가는 잔물결(일렁임)   // 너무 머리 위(뒤)로 넘어오지 않게
          const hh=c.h*(c.arc?1:.8+.25*Math.sin(x*c.fk*.37+c.fp+t*.3))*(.93+.07*Math.sin(x*c.k3*1.3+t*c.fl));   // 위 끝도 조금씩 오르내림
          const pb=proj(x*KM,y*KM,c.zb*KM),pt=proj(x*KM,y*KM,(c.zb+hh)*KM);if(!pb||!pt){prev=null;continue}
          if(prev){const off=(pb.x<-60&&prev.x<-60)||(pb.x>W+60&&prev.x>W+60)||(Math.min(pb.y,pt.y)>H+40);
            if(!off){const fold=c.arc?.75:.5+.3*Math.sin(x*c.fk+c.fp+t*c.fw+2.2*Math.sin(x*c.k2*1.7+t*.15))+.2*Math.sin(x*c.fk*2.3+c.fp*3-t*c.fw*.7),   // 세로 빛줄기(주름)
                ends=Math.pow(Math.sin(Math.PI*u),.7),a=I*ends*(c.arc?.5:.45+.55*Math.pow(clamp(fold,0,1),1.4))*.52*(.94+.06*Math.sin(t*c.fl*1.7+x*.02));   // 빛줄기는 은은하게, 밝기는 조금 낮춤
              if(a>.01){const wx=(pb.x-prev.x)*2,wy=(pb.y-prev.y)*2;b.save();b.globalAlpha=Math.min(1,a*.85);   // 이웃 띠와 정확히 두 겹씩 겹치게 → 이음매 줄무늬 없음
                b.transform(wx,wy,(pb.x-pt.x)/256,(pb.y-pt.y)/256,pt.x-wx*.5,pt.y-wy*.5);b.drawImage(strip,0,0);b.restore()}}}   // 1×256 띠를 '위 끝 → 아래 가장자리' 방향으로 늘려 붙임
          prev=pb}}
      // 번짐 두 겹: (뒤로 깔리는 그리기라 먼저 그린 게 위) 살짝 흐린 본체 → 크게 번진 빛
      g.globalAlpha=.5;g.filter='blur(6px)';g.drawImage(bc,0,0,W,H);g.filter='none';
      const gw=Math.ceil(W/12),gh=Math.ceil(H/12);if(!auroraGlow||auroraGlow[0].width!==gw||auroraGlow[0].height!==gh)auroraGlow=canvas(gw,gh);
      auroraGlow[1].clearRect(0,0,gw,gh);auroraGlow[1].drawImage(bc,0,0,gw,gh);   // 1/12로 줄였다가 다시 키우면 가볍게 크게 번짐
      g.globalAlpha=.6;g.imageSmoothingQuality='high';g.filter='blur(4px)';g.drawImage(auroraGlow[0],0,0,W,H);g.filter='none';g.globalAlpha=1}};
}
/* --- 도감 목록 --- */
const DEX=[
  {id:'seed',name:'민들레 홀씨',min:3,desc:'잔디에서 날아오른 홀씨가 바람 부는 쪽으로 흘러가요.',make:mkSeeds,icon:g=>seed(g,60,34,20,.2)},
  {id:'balloon',name:'풍선',min:6,desc:'누군가 놓친 풍선이 하늘로 멀어져요.',make:mkBalloon,icon:g=>balloon(g,60,28,18,BCOL[0],0,0,0)},
  {id:'butterfly',name:'나비',min:10,desc:'팔랑팔랑, 바로 위를 맴돌다 가요.',make:mkButterfly,icon:g=>butterfly(g,60,45,56,1.2,0,30)},
  {id:'paper',name:'종이비행기',min:15,desc:'화면 밖에서 날아와 머리 위를 가로질러요. 가끔은 힘이 빠져 천천히 미끄러지듯 떨어져요.',make:mkPaper,icon:g=>paper(g,62,40,62,-.35)},
  {id:'sparrow',name:'작은 새',min:20,desc:'작은 새 한 마리가 짹짹거리며 머리 위를 빠르게 가로질러요.',make:mkSparrow,icon:g=>bird(g,60,45,60,-.25,1.57,'#3a332e')},
  {id:'kite',name:'연',min:25,desc:'높이 뜬 연. 줄을 따라가면 어딘가에 연 날리는 사람이 있어요.',make:mkKite,icon:g=>kite(g,58,30,38,.1,0,112,92)},
  {id:'flock',name:'작은 새 무리',min:30,desc:'작은 새들이 무리 지어 지나가요.',make:mkFlock,icon:g=>{for(const[x,y,p]of[[38,40,1],[62,30,2.5],[80,52,.5],[56,60,2],[90,30,1.2]])bird(g,x,y,26,-.2,p,'#2f2a28')}},
  {id:'bubble',name:'비눗방울',min:35,desc:'근처에서 누가 분 비눗방울이 떠다니다 톡 터져요.',make:mkBubbles,icon:g=>{bubble(g,45,52,18,200);bubble(g,75,36,13,40);bubble(g,82,64,8,300)}},
  {id:'star',name:'별똥별',min:90,night:1,desc:'밤하늘을 스치고 사라지는 별똥별.',cond:'밤에만',when:()=>P.star>.5,make:mkStars,dark:true,icon:g=>streak(g,88,62,.6,60,1)},
  {id:'firefly',name:'반딧불이',min:120,night:1,desc:'밤이 되면 바로 옆 풀숲에서 반딧불이들이 깜빡이며 떠올라요.',cond:'밤에만',when:()=>P.star>.5,make:mkFireflies,dark:true,
    icon:g=>{g.globalCompositeOperation='lighter';for(const[x,y,r]of[[38,56,4.2],[72,36,4.8],[90,64,3.6],[56,24,3.2]]){const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(245,255,190,1)');gr.addColorStop(.16,'rgba(225,255,140,.9)');gr.addColorStop(.4,'rgba(195,255,105,.3)');gr.addColorStop(1,'rgba(160,240,80,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)}g.globalCompositeOperation='source-over'}},
  {id:'jet',name:'비행기',min:40,desc:'아주 높은 곳에 하얀 선을 남기고 지나가요. 선은 천천히 퍼지며 사라져요.',make:mkJet,icon:g=>{g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=3;g.beginPath();g.moveTo(8,80);g.lineTo(66,40);g.stroke();jet(g,80,32,52,-.6)}},
  {id:'hotair',name:'열기구',min:50,desc:'바람을 따라 떠올라 점점 멀어지는 열기구. 가끔 버너 소리가 나요. 아주 가끔 태극기 열기구도 와요.',make:mkHotair,icon:g=>hotair(g,60,32,22,0,38,HCOL[1],false)},
  {id:'ufo',name:'UFO',min:70,desc:'아주 가끔… 정말 아주 가끔 나타나요.',w:.3,make:mkUfo,icon:g=>ufo(g,60,45,80,.3)},
  {id:'aurora',name:'오로라',min:180,night:1,desc:'아주 높은 하늘에 걸린 빛의 커튼. 나올 때마다 색감과 개수가 달라요.',cond:'밤에만',when:()=>P.star>.5,w:.15,make:()=>mkAurora(),dark:true,
    icon:g=>{g.fillStyle='#101833';g.fillRect(0,0,120,90);for(let x=0;x<120;x+=2){const u=x/120,y=62+8*Math.sin(u*6)+4*Math.sin(u*17),h=34+14*Math.sin(u*9),f=.5+.5*Math.sin(u*40);
      const gr=g.createLinearGradient(0,y,0,y-h);gr.addColorStop(0,`rgba(120,255,170,${.3+.6*f})`);gr.addColorStop(.6,`rgba(150,110,255,${.25*f})`);gr.addColorStop(1,'rgba(190,120,255,0)');g.fillStyle=gr;g.fillRect(x,y-h,2.2,h)}}}
];

/* --- 모양 구름: 15분마다 하나씩 나타나고, 누르면 구름 도감에 기록 --- */
const SHAPE_CLOUD_EVERY=15*60;   // ★ 모양 구름 간격(초). 테스트할 땐 30 정도로 줄이면 빨리 나와요
/* 모양 정의: 100x100 칸 안의 Path2D. flat:true면 진짜 뭉게구름처럼 바닥을 평평하게 눌러요 */
const SHAPES=[
  {id:'heart',name:'하트 구름',col:'#ff9fb8',p:()=>{                                   // 사진처럼 살짝 비대칭 + 기울어진 하트
    const h=new Path2D('M47 86 C25 71 11 56 12 38 C13 23 23 14 35 15 C43 16 48 22 50 30 C53 21 60 15 69 16 C80 17 88 26 87 39 C86 55 71 70 47 86Z');
    h.moveTo(30,24);h.ellipse(24,30,11,10,0,0,7);h.moveTo(82,52);h.ellipse(74,52,8,6,.5,0,7);   // 왼쪽 볼록 + 오른쪽 아래 몽글
    const p=new Path2D();p.addPath(h,new DOMMatrix().translate(50,50).rotate(-9).translate(-50,-50));return p}},
  {id:'star',name:'별 구름',col:'#ffe08a',p:()=>{const p=new Path2D();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?21:45;
    i?p.lineTo(50+Math.cos(a)*rr,52+Math.sin(a)*rr):p.moveTo(50+Math.cos(a)*rr,52+Math.sin(a)*rr)}p.closePath();return p}},
  {id:'rabbit',name:'토끼 구름',face:{eyes:[[73,43]],nose:[82,48],mouth:[[79,52],[82,54],[85,52]]},col:'#c9b8ff',flat:true,p:()=>{const p=new Path2D();          // 옆모습: 큰 몸통 + 오른쪽 위 머리 + 뒤로 젖힌 긴 귀
    p.ellipse(42,70,32,20,-.06,0,7);p.moveTo(85,47);p.arc(69,47,16,0,7);
    p.moveTo(64,32);p.ellipse(56,19,6.5,19,-.42,0,7);p.moveTo(76,32);p.ellipse(72,17,6,18,-.08,0,7);
    p.moveTo(16,62);p.arc(10,62,6,0,7);return p}},
  {id:'cat',name:'고양이 구름',face:{eyes:[[43,37],[57,37]],nose:[50,44],mouth:[[45,47],[50,49],[55,47]],whisk:true},col:'#b8c8ff',flat:true,p:()=>{const p=new Path2D();             // 앉은 고양이: 뾰족한 큰 귀 + 몸통 + 꼬리
    p.arc(50,40,20,0,7);p.moveTo(31,34);p.lineTo(28,4);p.lineTo(49,22);p.closePath();p.moveTo(51,22);p.lineTo(72,4);p.lineTo(69,34);p.closePath();
    p.moveTo(77,74);p.ellipse(50,74,27,18,0,0,7);p.moveTo(92,74);p.ellipse(82,72,13,5,-.75,0,7);return p}},
  {id:'fish',name:'물고기 구름',face:{eyes:[[20,46]],mouth:[[11,52],[14,54]]},col:'#8fd8ff',p:()=>{const p=new Path2D();                     // 꼬리를 크고 깊게 갈라지게
    p.ellipse(38,50,28,16,0,0,7);p.moveTo(60,50);p.lineTo(94,24);p.lineTo(82,50);p.lineTo(94,76);p.closePath();
    p.moveTo(30,36);p.lineTo(44,22);p.lineTo(50,36);p.closePath();return p}},
  {id:'puppy',name:'강아지 구름',face:{eyes:[[69,28]],nose:[89,35],mouth:[[84,41],[88,42],[91,40]]},col:'#f2c48f',flat:true,p:()=>{const p=new Path2D();          // 옆모습: 큰 몸통 + 들어 올린 머리 + 앞으로 나온 주둥이
    p.ellipse(40,70,30,18,0,0,7);p.moveTo(70,52);p.ellipse(60,52,12,16,.35,0,7);
    p.moveTo(79,32);p.arc(66,32,13,0,7);p.moveTo(92,37);p.ellipse(82,37,10,6.5,.12,0,7);
    p.moveTo(58,40);p.ellipse(52,41,6,12,.55,0,7);p.moveTo(16,56);p.ellipse(13,56,4.5,10,-.5,0,7);return p}},
  {id:'duck',name:'오리 구름',face:{eyes:[[31,35]]},col:'#ffe27a',flat:true,p:()=>{const p=new Path2D();
    p.ellipse(54,62,27,17,.05,0,7);p.moveTo(46,38);p.arc(34,38,12,0,7);
    p.moveTo(25,39);p.lineTo(11,42);p.lineTo(24,46);p.closePath();p.moveTo(76,54);p.lineTo(90,44);p.lineTo(81,63);p.closePath();return p}},
  {id:'apple',name:'사과 구름',col:'#ff8c8c',p:()=>{const p=new Path2D('M50 32 C35 23 15 30 15 53 C15 76 32 88 45 86 C48 85.5 52 85.5 55 86 C68 88 85 76 85 53 C85 30 65 23 50 32Z');
    p.moveTo(48,31);p.quadraticCurveTo(49,18,55,13);p.lineTo(59,15);p.quadraticCurveTo(53,21,52,31);p.closePath();
    p.moveTo(53,22);p.ellipse(65,19,9,4.5,-.35,0,7);return p}},
  {id:'bread',name:'식빵 구름',col:'#e0b07a',p:()=>{const p=new Path2D();               // 산형 식빵: 넓은 몸통(옆면은 살짝 둥글게, 바닥도 볼록) 위에 몸통보다 좁은 봉우리 3개
    p.moveTo(10,52);p.lineTo(90,52);p.bezierCurveTo(94,64,93,78,86,84);p.quadraticCurveTo(50,90,14,84);p.bezierCurveTo(7,78,6,64,10,52);p.closePath();
    p.moveTo(37,52);p.arc(24,52,13,0,7);p.moveTo(66,44);p.arc(50,44,16,0,7);p.moveTo(89,52);p.arc(76,52,13,0,7);return p}}
];
const shapeCache={};
const shapePath=id=>shapeCache[id]||(shapeCache[id]=SHAPES.find(s=>s.id===id).p());
// 마우스를 올리면(폰은 한 번 터치하면) 아주 연하게 보이는 색 실루엣 — 가장자리는 흐릿하게
const SPAD=.12;
function shapeSil(id){const sh=SHAPES.find(s=>s.id===id),path=shapePath(id);
  return soft(340,340,(g,w)=>{const pad=w*SPAD,u=(w-pad*2)/100;g.translate(pad,pad);g.scale(u,u);g.fillStyle=sh.col||'#fff';g.fill(path)},.22)}
const [,hitG]=canvas(4,4);
/* 모양 구름 만들기: 덩어리 크기를 '그 자리 두께'에 맞춰서, 귀·꼬리 같은 얇은 부분도 안 뭉개지게 */
function shapeSprite(id){   // 모양 구름도 배경 구름과 같은 cloudTex로(100칸 모양을 여백 두고 가운데에)
  const sh=SHAPES.find(s=>s.id===id),path=shapePath(id),P=SPAD*100,Q=1-SPAD*2;
  const c=cloudTex(340*TEXQ,340*TEXQ,g=>{g.translate(P,P);g.scale(Q,Q);g.fillStyle='#fff';g.fill(path)},
    {flat:sh.flat,deco:sh.deco&&((g,cu)=>sh.deco(g,x=>(P+Q*x)*cu,y=>(P+Q*y)*cu,Q*cu))});
  c.k=clamp(Math.pow(2600/(c.area/(Q*Q)),.45),.72,1.25);   // 크기 맞추기: 면적이 큰 모양(하트·고양이)은 작게, 가는 모양은 조금 크게
  return c;
}
let shapeClouds=new Set(store.get('clouds',[]).filter(id=>SHAPES.some(s=>s.id===id))); // 없어진 모양(고래·거북이) 기록은 무시
function mkShapeCloud(id,o={}){
  // 배경 구름과 같은 높이·같은 바람으로 움직이는 월드 좌표 구름(그래서 바람 세기·방향이 똑같이 반영됨)
  const Z=LAY[0].h,spr=shapeSprite(id),sil=shapeSil(id),path=shapePath(id);
  const wv=()=>{const[ux,uy]=vel(),v=(1+S.wind*1.6)*.006*S.mult*(RM?.5:1);return[ux*v,uy*v,0]};
  const T=unproj(W*(.3+.4*R_()),H*(.28+.3*R_()),Z)||[0,Z,Z],v0=wv(),cr=crossing(T,v0,Math.min(W,H)*.3);
  // 화면 밖(바람 불어오는 쪽)에서 출발해 다른 구름들처럼 바람 속도 그대로 흘러 들어옴
  // (바람이 거의 없으면 화면 밖에서 영영 못 오니까, 최대 90초 거리까지만 뒤로 물려서 출발 → 가장자리 근처에서 스르륵 나타남)
  // 도감에서 부르면: 구름 가장자리가 바로 화면 끝에 살짝 보이는 위치에서 출발(누르자마자 들어오기 시작)
  const crE=o.enter?crossing(T,v0,Math.min(W,H)*.4*spr.k*.25):cr;
  const lead=Math.min(crE.a,90),S0=crE.a>0?[T[0]-v0[0]*lead,T[1]-v0[1]*lead,Z]:T,E=0;
  let t=0,pop=0,hv=0,tapUntil=0,drift=[0,0],x=-9999,y=-9999,seen=false,end=Infinity;
  const ww=()=>Math.min(W,H)*.40*spr.k;
  const al=()=>clamp(Math.min(t/(o.enter?1:3),(end-t)/3),0,1);
  const place=()=>{let B=S0;if(E){const k=Math.min(1,t/E),e=1-(1-k)**3;B=[S0[0]+(T[0]-S0[0])*e,S0[1]+(T[1]-S0[1])*e]}
    const p=proj(B[0]+drift[0],B[1]+drift[1],Z);if(p){x=p.x;y=p.y}};
  const toUnit=(px,py)=>{const w=ww(),pad=w*SPAD,u=(w-pad*2)/100;return[(px-(x-w/2)-pad)/u,(py-(y-w/2)-pad)/u]};
  place();
  return{shape:id,hover:false,
    upd(dt){t+=dt;if(pop>0)pop-=dt;hv+=((this.hover||t<tapUntil?1:0)-hv)*Math.min(1,dt*5);   // 실루엣 스르륵
      if(!E||t>E){const v=wv();drift[0]+=v[0]*dt;drift[1]+=v[1]*dt}                          // 바람 따라 흐름
      place();const w=ww(),on=x>-w/2&&x<W+w/2&&y>-w/2&&y<H+w/2;
      if(on)seen=true;else if(seen&&end===Infinity)end=t;                                     // 화면 밖으로 나가면 끝
      if(t>lead+150&&end===Infinity)end=t+3;                                                  // 바람이 거의 없으면 화면에 2분 반쯤 머물다 스르륵 사라짐
      return t<end},
    hit(px,py){if(al()<.3)return false;const[ux,uy]=toUnit(px,py);                         // 실제 모양 안(+조금 여유)을 눌렀는지
      return[[0,0],[5,0],[-5,0],[0,5],[0,-5]].some(([a,b])=>hitG.isPointInPath(path,ux+a,uy+b))},
    shown(){return t<tapUntil},showTap(){tapUntil=t+4},
    poke(){if(shapeClouds.has(id))return;shapeClouds.add(id);store.set('clouds',[...shapeClouds]);pop=1.2;
      toast(`구름 도감에 기록했어요 · ${SHAPES.find(s=>s.id===id).name}`);sfx('unlock',null,syn.unlock,.6)},
    draw(g){const w=ww();g.globalAlpha=al();g.drawImage(spr,x-w/2,y-w/2,w,w);g.globalAlpha=1},
    drawTop(g){const w=ww(),k=.3*hv+(pop>0?.4*pop/1.2:0),sa=al()*k;                        // 실루엣 진하기 .3 (기록하는 순간 한 번 더 진해짐)
      if(sa>.005){g.globalAlpha=sa;g.drawImage(sil,x-w/2,y-w/2,w,w);g.globalAlpha=1;
        const f=SHAPES.find(s=>s.id===id).face;
        if(f){const pad=w*SPAD,u=(w-pad*2)/100,X=a=>x-w/2+pad+a*u,Y=b=>y-w/2+pad+b*u;      // 동물이면 눈·코·입을 연필로 쓱 그린 느낌
          g.save();g.globalAlpha=clamp(sa*2.4,0,.8);g.fillStyle=g.strokeStyle='#3d3550';g.lineCap=g.lineJoin='round';g.lineWidth=Math.max(1.2,u*1.1);
          for(const[ex,ey]of f.eyes){g.beginPath();g.ellipse(X(ex),Y(ey),u*1.7,u*2.1,0,0,7);g.fill()}
          if(f.nose){g.beginPath();g.ellipse(X(f.nose[0]),Y(f.nose[1]),u*1.5,u*1.1,0,0,7);g.fill()}
          if(f.mouth){g.beginPath();f.mouth.forEach(([mx,my],i)=>i?g.lineTo(X(mx),Y(my)):g.moveTo(X(mx),Y(my)));g.stroke()}
          if(f.whisk)for(const sd of[-1,1])for(const dy of[-1.5,1.5]){g.beginPath();g.moveTo(X(50+sd*8),Y(45+dy*.6));g.lineTo(X(50+sd*17),Y(44+dy*1.6));g.stroke()}
          g.restore()}}
      if(pop<=0)return;for(let i=0;i<10;i++){const a=i/10*6.283+pop,rr=w*(.32+.25*(1.2-pop));  // 반짝
      g.fillStyle=`rgba(255,255,240,${pop/1.2})`;g.beginPath();g.arc(x+Math.cos(a)*rr,y+Math.sin(a)*rr*.8,2.5,0,7);g.fill()}}};
}
function puffFx(x,y,s){const ps=Array.from({length:8},(_,i)=>{const a=i/8*6.283+Math.random()*.6;return{a,v:s*(1.2+Math.random()),r:s*(.25+Math.random()*.25)}});let t=0;
  return{upd(dt){t+=dt;return t<1.1},draw(g){const k=t/1.1;for(const q of ps){const d=q.v*(1-(1-k)**2)*1.6;   // 하얀 김이 퍼지며 사라짐
    puff2(g,x+Math.cos(q.a)*d,y+Math.sin(q.a)*d*.8,q.r*(1+k),.55*(1-k))}}}}
// 모양 구름 누르기: 마우스는 올리면 실루엣 → 클릭하면 기록 / 폰은 첫 터치에 실루엣 → 한 번 더 누르면 기록
let lastPT='mouse';
const shapeAt=e=>{const r=cl.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;return actors.find(a=>a.shape&&a.hit(px,py))};
cl.addEventListener('pointerdown',e=>{lastPT=e.pointerType});
const tapAt=(px,py,dry)=>{for(let i=actors.length-1;i>=0;i--){const a=actors[i];if(a.tap&&!a.capt&&a.tap(px,py,dry))return true}return false};
cl.addEventListener('click',e=>{if(penOn)return;const r=cl.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,a=shapeAt(e);
  if(a){if(lastPT==='mouse'||a.shown())a.poke();else a.showTap();return}
  if(tapAt(px,py))return;                       // 풍선 펑 / 비눗방울 톡 / 별똥별 잡기
  pluckStar(px,py)});                           // 밤하늘 별 따기
cl.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||penOn)return;const h=shapeAt(e);
  for(const a of actors)if(a.shape)a.hover=a===h;const r=cl.getBoundingClientRect();
  const px=e.clientX-r.left,py=e.clientY-r.top;
  cl.style.cursor=(h&&!shapeClouds.has(h.shape))||(!h&&(tapAt(px,py,true)||starAt(px,py)))?'pointer':''});
cl.addEventListener('pointerleave',()=>{for(const a of actors)if(a.shape)a.hover=false});

/* --- 풍경(날씨·계절): 실제 날씨·날짜에 맞춰 저절로 나타나고, 한 번 보면 풍경 도감에 기록돼서 언제든 다시 불러올 수 있음 --- */
// 누워서 올려다볼 때 비·눈은 머리 위 한 점(천정)에서 나한테 쏟아지듯 퍼져 나옴
const zen=()=>{const p=proj(0,.001,30);return p?[p.x,p.y]:[W/2,-H*.3]};
let rainNode=null;
const rainLv={};function rainSnd(level,who='x'){rainLv[who]=level;level=Math.max(0,...Object.values(rainLv));if(!A.ctx)return;
  if(!rainNode){const s=A.ctx.createBufferSource();s.buffer=A.white;s.loop=true;const hp=A.ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=700;
    const lp=A.ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=5200;const g=A.ctx.createGain();g.gain.value=0;s.connect(hp).connect(lp).connect(g).connect(A.amb);s.start();rainNode=g}
  rainNode.gain.setTargetAtTime(level*.5,A.ctx.currentTime,1.2)}   // 빗소리는 배경 소리(바람·풀잎과 같은 크기 조절)
const wxOn=k=>S.live&&S.wx===k;   // 지금 실제로 그 날씨인지
const wxShow=k=>wxOn(k)&&S.fxWx&&S.sceneW==='auto';   // 하늘에 실제 날씨 효과를 띄울지(설정에서 끄거나, 날씨를 직접 고르면 안 띄움)
const RAIN_BOW_EVERY=600;   // ★ 비가 몇 초 올 때마다 무지개가 잠깐 뜰지(600 = 10분)
function mkRain(o={}){   // o.live: 실제로 비 오는 동안 계속 / o.sunny: 여름 소나기(하늘 안 어두워짐) / o.dur: 초
  const ds=[],me=Math.random();let t=0,end=o.live||o.sel?Infinity:(o.dur||60),sndT=0,nextBow=RAIN_BOW_EVERY;const amt=()=>o.live?clamp(.35+(S.precip||0)*.25,.35,1):(o.amt||.7);
  const spawn=()=>{const[zx,zy]=zen(),a=R_()*6.283,d=VM*(.02+R_()*.12);ds.push({a,d,v:VM*(.5+R_()*.5),x:zx+Math.cos(a)*d,y:zy+Math.sin(a)*d,z:.4+R_()*.8})};
  return{rainy:true,sel:o.sel,upd(dt){t+=dt;if(o.live&&!wxShow('rain')&&end===Infinity)end=t+4;if(o.sel&&!selOn(o.sel)&&end===Infinity)end=t+3;
      const fade=clamp(Math.min(t/3,(end-t)/3),0,1),n=Math.round(170*amt()*fade);while(ds.length<n)spawn();
      const[zx,zy]=zen(),[wx,wy]=windScr(),ww=VM*.015*S.wind;
      for(let i=ds.length-1;i>=0;i--){const q=ds[i];q.v*=1+dt*1.6;q.d+=q.v*dt*q.z;q.x=zx+Math.cos(q.a)*q.d+wx*ww*q.d/VM;q.y=zy+Math.sin(q.a)*q.d+wy*ww*q.d/VM;   // 가까워질수록 빨라짐
        if(q.x<-50||q.x>W+50||q.y<-50||q.y>H+50||ds.length>n)ds.splice(i,1)}
      if((sndT-=dt)<=0){rainSnd(amt()*fade,me);sndT=.5}
      if(t>=nextBow){nextBow+=RAIN_BOW_EVERY;if(P.star<.3&&!actors.some(a=>a.bow))actors.push(mkRainbow({dur:60}))}   // 비가 한참 오면 낮엔 가끔 무지개가 1분
      if(t>=end){rainSnd(0,me);delete rainLv[me];return false}return true},
    draw(g){const fade=clamp(Math.min(t/3,(end-t)/3),0,1),[zx,zy]=zen();
      if(!o.sunny){g.fillStyle=`rgba(62,70,84,${.55*fade*amt()})`;g.fillRect(0,0,W,H)}           // 비 오는 날은 하늘이 어둑
      g.lineCap='round';
      for(const q of ds){const k=Math.min(1,q.d/(VM*.8)),len=VM*(.02+.1*k)*q.z,dx=q.x-zx,dy=q.y-zy,l=Math.hypot(dx,dy)||1;
        g.strokeStyle=`rgba(232,238,248,${(.3+.5*k)*fade})`;g.lineWidth=.9+2.2*k*q.z;g.beginPath();g.moveTo(q.x,q.y);g.lineTo(q.x-dx/l*len,q.y-dy/l*len);g.stroke()}}};
}
function mkSnow(o={}){
  const fs=[];let t=0,end=o.live||o.sel?Infinity:(o.dur||60);
  const spawn=()=>{const[zx,zy]=zen(),a=R_()*6.283,d=VM*(.02+R_()*.5);fs.push({a,d,v:VM*(.03+R_()*.04),ph:R_()*6,z:.5+R_()})};
  return{sel:o.sel,upd(dt){t+=dt;if(o.live&&!wxShow('snow')&&end===Infinity)end=t+5;if(o.sel&&!selOn(o.sel)&&end===Infinity)end=t+4;
      const fade=clamp(Math.min(t/4,(end-t)/4),0,1),n=Math.round((o.amt||1)*150*fade);while(fs.length<n)spawn();
      for(let i=fs.length-1;i>=0;i--){const q=fs[i];q.v*=1+dt*.35;q.d+=q.v*dt*q.z;q.ph+=dt*1.5;if(q.d>VM*1.6||fs.length>n)fs.splice(i,1)}
      return t<end},
    draw(g){const fade=clamp(Math.min(t/4,(end-t)/4),0,1),[zx,zy]=zen(),[wx,wy]=windScr(),ww=.15*S.wind;
      g.fillStyle=`rgba(196,202,214,${.25*fade})`;g.fillRect(0,0,W,H);
      for(const q of fs){const k=Math.min(1,q.d/(VM*.9)),x=zx+Math.cos(q.a)*q.d+Math.sin(q.ph)*VM*.012*k+wx*ww*q.d*.05,y=zy+Math.sin(q.a)*q.d+wy*ww*q.d*.05,r=(1.4+5*k)*q.z;  // 가까운 눈송이는 크고 흐릿
        puff2(g,x,y,r*1.6,(.55+.4*k)*fade)}}};
}
function mkFog(o={}){
  let t=0,end=o.live||o.sel?Infinity:(o.dur||60);const bl=Array.from({length:9},()=>({x:R_(),y:R_(),r:.35+R_()*.4,v:(R_()-.5)*.01}));
  return{sel:o.sel,upd(dt){t+=dt;if(o.live&&!wxShow('fog')&&end===Infinity)end=t+6;if(o.sel&&!selOn(o.sel)&&end===Infinity)end=t+5;for(const b of bl){b.x+=b.v*dt;if(b.x<-.4)b.x=1.4;if(b.x>1.4)b.x=-.4}return t<end},
    draw(g){const fade=clamp(Math.min(t/5,(end-t)/5),0,1),gr=g.createLinearGradient(0,0,0,H);
      gr.addColorStop(0,`rgba(225,229,236,${.28*fade})`);gr.addColorStop(1,`rgba(225,229,236,${.5*fade})`);g.fillStyle=gr;g.fillRect(0,0,W,H);   // 뿌연 공기
      for(const b of bl)puff2(g,b.x*W,b.y*H,b.r*VM,.18*fade)}};                                                                             // 천천히 흐르는 안개 덩어리
}
// 무지개: 해 반대쪽(반태양점)을 중심으로 42° 원뿔 → 진짜 하늘 방향으로 계산해서 화면에 투영(누워서 보면 아래쪽으로 크게 휘어 보임)
// 구름 뒤로 그려서 구름과 겹쳐도 하얗게 번쩍이지 않음
function mkRainbow(o={}){let t=0,dur=o.sel?Infinity:(o.dur||60);
  const sa=Math.PI+(R_()-.5)*.9,se=(.5+R_()*3)*D;   // 해: 남쪽 언저리, 낮게(무지개가 보이려면 해가 낮아야 함)
  const ax=[-Math.sin(sa)*Math.cos(se),-Math.cos(sa)*Math.cos(se),-Math.sin(se)];   // 해 반대 방향(지평선 아래)
  const u0=Math.hypot(ax[0],ax[1]),u=[-ax[1]/u0,ax[0]/u0,0],v=[ax[1]*u[2]-ax[2]*u[1],ax[2]*u[0]-ax[0]*u[2],ax[0]*u[1]-ax[1]*u[0]];
  const ring=th=>{const pts=[];for(let k=0;k<=160;k++){const ph=k/160*6.283,c=Math.cos(th),s2=Math.sin(th);
      const d=[c*ax[0]+s2*(Math.cos(ph)*u[0]+Math.sin(ph)*v[0]),c*ax[1]+s2*(Math.cos(ph)*u[1]+Math.sin(ph)*v[1]),c*ax[2]+s2*(Math.cos(ph)*u[2]+Math.sin(ph)*v[2])];
      if(d[2]<.005){pts.push(null);continue}const p=proj(d[0]*60,d[1]*60,d[2]*60);pts.push(p?[p.x,p.y]:null)}return pts};
  let cache=null,cw=0,ch=0;
  const SPEC=[[255,70,70],[255,150,60],[255,225,80],[110,215,110],[80,160,255],[110,100,230],[160,90,210]];
  return{sel:o.sel,bow:true,upd(dt){t+=dt;if(o.sel&&!selOn(o.sel)&&dur===Infinity)dur=t+6;return t<dur},draw(){},
    under(g){const fade=clamp(Math.min(t/5,(dur-t)/6),0,1)*(1-clamp(P.star*2,0,1));if(fade<=0)return;
      if(!cache||cw!==W||ch!==H){cw=W;ch=H;cache={main:[]};for(let i=0;i<14;i++)cache.main.push(ring((42.3-i*.13)*D))}   // 바깥 빨강 → 안쪽 보라
      const lw=F*D*.26,line=(pts,c,a)=>{g.strokeStyle=`rgba(${c},${a})`;g.lineWidth=lw;g.beginPath();let on=false;for(const q of pts){if(!q){on=false;continue}on?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);on=true}g.stroke()};
      const col=i=>{const f=i/13*6,a=SPEC[Math.floor(f)],b=SPEC[Math.min(6,Math.floor(f)+1)],k=f%1;return a.map((x,j)=>Math.round(x+(b[j]-x)*k)).join(',')};
      g.lineCap='round';g.lineJoin='round';
      cache.main.forEach((pts,i)=>line(pts,col(i),.17*fade))}};   // ★ 무지개 진하기(하나만, 은은하게)
}
// 여름 햇살: 머리 위 높이 뜬 해가 쨍쨍하게 — 빛무리 + 천천히 도는 빛살 + 살짝 따뜻한 색감 + 은은한 렌즈 빛망울
function mkSun(o={}){let t=0,end=Infinity;   // 여름 해: 하얀 해 하나. 구름 뒤에 그려서 구름이 지나가면 가려짐
  return{sel:o.sel,upd(dt){t+=dt;if(o.sel&&!selOn(o.sel)&&end===Infinity)end=t+3;return t<end},draw(){},
    under(g){const f=clamp(Math.min(t/3,(end-t)/3),0,1)*(1-clamp(P.star*2.5,0,1));if(f<=0)return;
      const x=W*.74,y=H*.12,r=VM*.055;                                                                // ★ 해 크기(r)
      const gr=g.createRadialGradient(x,y,0,x,y,r*1.6);gr.addColorStop(0,`rgba(255,255,253,${.92*f})`);gr.addColorStop(.55,`rgba(255,255,250,${.85*f})`);
      gr.addColorStop(.65,`rgba(250,250,240,${.35*f})`);gr.addColorStop(1,'rgba(245,248,250,0)');                   // 가장자리는 아주 살짝만 번짐
      g.fillStyle=gr;g.beginPath();g.arc(x,y,r*1.6,0,7);g.fill()}};
}
// 꽃잎·낙엽: 가끔 몇 장씩 바람에 실려 와서 팔랑이며 땅(화면 아래)으로 떨어짐
function mkPetals(kind,o={}){const ps=[],leaf=kind==='leaf';let t=0,next=1+R_()*3,end=o.sel?Infinity:(o.dur||40);
  const COL=leaf?['#e0782f','#f2b63c','#c94f2c','#d99a2b']:['#ffd1dc','#ffc0cf','#ffe3ea','#f8b4c6'];
  const spawn=()=>{const[wx,wy]=windScr(),n=R_()<.7?1:2,strong=S.wind>2.5;   // 한두 장씩. 바람이 세면 바람 불어오는 쪽 가장자리에서 날아 들어옴
    for(let i=0;i<n;i++){let x,y;
      if(strong&&Math.abs(wx)>.3){x=wx>0?-30:W+30;y=H*(.05+R_()*.55)}else{x=clamp(R_()*1.1-.05-wx*.3,-.1,1.1)*W;y=-20-R_()*30}
      ps.push({x,y,r:VM*(leaf?.024:.015)*(.7+R_()*.6),rot:R_()*6,spin:(R_()-.5)*3,fl:R_()*6,c:COL[R_()*COL.length|0],w:R_()*6,g:.8+R_()*.5,vx:0,vy:0})}};
  return{sel:o.sel,upd(dt){t+=dt;if(o.sel&&!selOn(o.sel)&&end===Infinity)end=t;if(!o.sel&&!S.fxSe&&end>t)end=t;   // 계절 효과 끄면 자동 꽃잎·낙엽 멈춤
      if(t<end&&t>=next){spawn();next=t+(leaf?7+R_()*9:5+R_()*8)/(1+S.wind*.08)}                  // ★ 몇 초마다 한두 장(바람 세면 조금 더 자주)
      const[wx,wy]=windScr(),gust=1+.35*Math.sin(t*.7)+.2*Math.sin(t*1.9);                          // 바람이 셌다 약했다
      const tx=wx*VM*.011*S.wind*gust,ty=wy*VM*.004*S.wind*gust;                                     // 바람 세기·방향을 그대로 따라감
      for(let i=ps.length-1;i>=0;i--){const q=ps[i];q.w+=dt;
        q.vx+=(tx+Math.sin(q.w*1.4)*VM*.025-q.vx)*Math.min(1,dt*1.5);q.vy+=(VM*.05*q.g/(1+S.wind*.12)+ty-q.vy)*Math.min(1,dt*1.5);   // 바람 셀수록 옆으로 날리고 천천히 떨어짐
        q.x+=q.vx*dt;q.y+=(q.vy+Math.cos(q.w*1.4)*VM*.01)*dt;q.rot+=(q.spin+q.vx/VM*2)*dt;q.fl+=dt*(3+S.wind*.4);
        if(q.y>H+40||q.x<-80||q.x>W+80||q.y<-120)ps.splice(i,1)}
      return t<end||ps.length>0},
    draw(g){for(const q of ps){g.save();g.translate(q.x,q.y);g.rotate(q.rot);g.scale(1,Math.abs(Math.sin(q.fl))*.8+.2);g.fillStyle=q.c;g.beginPath();   // 뒤집히며 팔랑
      if(leaf){g.moveTo(0,-q.r);g.quadraticCurveTo(q.r*.9,-q.r*.2,0,q.r);g.quadraticCurveTo(-q.r*.9,-q.r*.2,0,-q.r)}
      else{g.moveTo(0,q.r);g.bezierCurveTo(q.r,q.r*.2,q.r*.7,-q.r,0,-q.r*.6);g.bezierCurveTo(-q.r*.7,-q.r,-q.r,q.r*.2,0,q.r)}
      g.fill();g.restore()}}};
}
// 겨울: 맑고 시린 공기 속에서 얼음 알갱이가 햇빛에 반짝이며 떠다님(다이아몬드 더스트) — 눈(날씨)과 겹치지 않는 겨울 느낌
function mkFrost(o={}){const ps=[];let t=0,end=o.sel?Infinity:(o.dur||40);
  return{sel:o.sel,upd(dt){t+=dt;if(o.sel&&!selOn(o.sel)&&end===Infinity)end=t+3;
      const n=Math.round(38*clamp(Math.min(t/3,(end-t)/3),0,1));while(ps.length<n)ps.push({x:R_()*W,y:R_()*H,v:VM*(.004+R_()*.01),ph:R_()*6,f:2+R_()*4,r:.8+R_()*1.4});
      if(ps.length>n)ps.length=n;const[wx,wy]=windScr();
      for(const q of ps){q.x+=(wx*q.v*1.5+Math.sin(t*.6+q.ph)*q.v)*dt;q.y+=(q.v*.6+wy*q.v*.5)*dt;q.ph+=dt*q.f;if(q.y>H+5)q.y=-5;if(q.x>W+5)q.x=-5;if(q.x<-5)q.x=W+5}
      return t<end},
    draw(g){const f=clamp(Math.min(t/3,(end-t)/3),0,1);g.fillStyle=`rgba(205,228,255,${.05*f})`;g.fillRect(0,0,W,H)},   // 살짝 시린 색감
    drawTop(g){const f=clamp(Math.min(t/3,(end-t)/3),0,1)*(1-.75*clamp(P.star,0,1));g.save();g.globalCompositeOperation='lighter';   // 햇빛에 반짝이는 거라 밤엔 아주 옅게
      for(const q of ps){const tw=Math.max(0,Math.sin(q.ph))**6;if(tw<.05)continue;const a=f*tw,L=q.r*(1+1.4*tw);   // 가끔 반짝 빛나는 순간에만 보임(빛살은 아주 짧게)
        g.strokeStyle=`rgba(235,245,255,${.4*a})`;g.lineWidth=.6;g.beginPath();g.moveTo(q.x-L,q.y);g.lineTo(q.x+L,q.y);g.moveTo(q.x,q.y-L);g.lineTo(q.x,q.y+L);g.stroke();
        g.fillStyle=`rgba(255,255,255,${a})`;g.beginPath();g.arc(q.x,q.y,q.r*.6,0,7);g.fill()}g.restore()}};
}
// 하늘빛: 별 가득한 밤 — 실제 밤하늘 사진처럼: 아주 작고 흐린 별 수천 개 + 조금 큰 별 수백 개 + 밝은 별 몇십 개(푸른빛·흰빛·노란빛·주황빛)
// 흐린 별들은 한 장에 미리 그려 두고(가볍게), 밝은 별만 매 순간 살짝 반짝임. 은하수 띠 쪽이 더 촘촘하고, 작은 성단 하나
function mkStarry(o={}){let t=0,end=Infinity,h=12345;const rnd=()=>{h=(h*1664525+1013904223)|0;return(h>>>0)/4294967296};
  const gauss=()=>(rnd()+rnd()+rnd()+rnd()-2)/2,band=k=>.12+k*.62;   // 은하수: 왼쪽 위 → 오른쪽 아래 대각선
  const TINT=[[255,255,255],[214,226,255],[190,205,255],[255,244,226],[255,226,190],[255,196,160]],tint=()=>{const v=rnd();return TINT[v<.45?0:v<.65?1:v<.75?2:v<.88?3:v<.96?4:5]};
  const pos=bias=>{if(rnd()<bias){const k=rnd();return[k,band(k)+gauss()*.12]}return[rnd(),rnd()]};
  const faint=[],bright=[];
  for(let i=0;i<4600;i++){const[x,y]=pos(.32),m=rnd();faint.push({x,y,r:.3+m*m*.55,a:.22+rnd()*.5,c:tint()})}            // 아주 작고 흐린 별
  for(let i=0;i<420;i++){const[x,y]=pos(.35);faint.push({x,y,r:.7+rnd()*.5,a:.5+rnd()*.45,c:tint()})}                     // 조금 큰 별
  for(let i=0;i<70;i++){const[x,y]=pos(.2),m=rnd();bright.push({x,y,r:1.1+m*m*1.4,a:.75+rnd()*.25,c:tint(),f:1.5+rnd()*3,ph:rnd()*6.3})}   // 밝은 별
  {const cx=.25+rnd()*.5,cy=band(cx)+.08;for(let i=0;i<26;i++)bright.push({x:cx+gauss()*.05,y:cy+gauss()*.04,r:1+rnd()*.9,a:.8,c:rnd()<.6?[200,212,255]:[255,255,255],f:2+rnd()*3,ph:rnd()*6.3})   // 작은 성단(별무리)
    for(let i=0;i<60;i++)faint.push({x:cx+gauss()*.07,y:cy+gauss()*.05,r:.4+rnd()*.4,a:.35+rnd()*.4,c:tint()})}
  let buf=null;
  const field=()=>{const bw=Math.round(W*DPR),bh=Math.round(H*DPR);if(buf&&buf.width===bw&&buf.height===bh)return buf;   // 흐린 별 한 장(화면 크기 바뀔 때만 다시)
    const[c,g]=canvas(bw,bh);g.scale(DPR,DPR);
    for(let i=0;i<=16;i++){const k=i/16,x=k*W,y=band(k)*H,R=VM*.24,gr=g.createRadialGradient(x,y,0,x,y,R);   // 은하수의 희뿌연 빛
      gr.addColorStop(0,'rgba(190,190,235,.055)');gr.addColorStop(1,'rgba(190,190,235,0)');g.fillStyle=gr;g.fillRect(x-R,y-R,R*2,R*2)}
    for(const s of faint){g.fillStyle=`rgba(${s.c.join(',')},${s.a})`;g.beginPath();g.arc(s.x*W,s.y*H,s.r,0,7);g.fill()}
    return buf=c};
  const vis=()=>clamp(Math.min(t/3,(end-t)/3),0,1)*clamp(P.star*1.2-.1,0,1);
  return{sel:o.sel,upd(dt){t+=dt;if(o.sel&&!selOn(o.sel)&&end===Infinity)end=t+3;return t<end},
    under(g){const f=vis();if(f<=0)return;   // (뒤로 깔리는 그리기라 먼저 그린 게 위) 밝은 별 → 흐린 별 한 장
      for(const s of bright){const tw=.78+.22*Math.sin(t*s.f+s.ph)*Math.sin(t*s.f*.43+s.ph*1.7),a=f*s.a*tw,x=s.x*W,y=s.y*H,R=s.r*4.2,c=s.c.join(',');
        g.fillStyle=`rgba(255,255,255,${Math.min(1,a*1.1)})`;g.beginPath();g.arc(x,y,s.r*.55,0,7);g.fill();
        const gr=g.createRadialGradient(x,y,0,x,y,R);gr.addColorStop(0,`rgba(${c},${.9*a})`);gr.addColorStop(.18,`rgba(${c},${.35*a})`);gr.addColorStop(1,`rgba(${c},0)`);
        g.fillStyle=gr;g.beginPath();g.arc(x,y,R,0,7);g.fill()}
      g.globalAlpha=f;g.drawImage(field(),0,0,W,H);g.globalAlpha=1},
    underBg(g){const f=vis();if(f<=0)return;g.fillStyle=`rgba(2,2,8,${.9*f})`;g.fillRect(0,0,W,H)},   // 거의 까만 하늘(모든 것 뒤)
    draw(g){const f=vis();if(f<=0)return;g.save();g.globalCompositeOperation='source-atop';g.fillStyle=`rgba(2,4,12,${.35*f})`;g.fillRect(0,0,W,H);g.restore()}};   // 구름도 조금 더 어둡게
}
// 하늘빛: 핑크빛 하늘 — 비 그친 저녁 무렵처럼 하늘 전체가 분홍·라벤더로 물들고 구름도 분홍빛(밤엔 옅어짐)
function mkPinkSky(o={}){let t=0,end=Infinity;
  const k=()=>clamp(Math.min(t/4,(end-t)/4),0,1)*(1-clamp(P.star*1.3,0,1));
  return{sel:o.sel,upd(dt){t+=dt;if(o.sel&&!selOn(o.sel)&&end===Infinity)end=t+4;return t<end},
    draw(g){const f=k();if(f<=0)return;g.save();g.globalCompositeOperation='source-atop';g.fillStyle=`rgba(255,150,190,${.32*f})`;g.fillRect(0,0,W,H);g.restore()},   // 구름에 분홍빛
    under(g){const f=k();if(f<=0)return;const gr=g.createLinearGradient(0,0,0,H);                                 // 하늘색 자체를 분홍으로(구름 뒤)
      gr.addColorStop(0,`rgba(196,160,232,${.9*f})`);gr.addColorStop(.55,`rgba(236,158,206,${.9*f})`);gr.addColorStop(1,`rgba(246,160,190,${.92*f})`);g.fillStyle=gr;g.fillRect(0,0,W,H)}};
}
// 하늘빛: 노을 — 위는 보랏빛, 지평선(화면 아래) 쪽은 주황으로 타오르고 구름 아랫부분이 주황·분홍으로 물듦
function mkSunset(o={}){let t=0,end=Infinity;
  const k=()=>clamp(Math.min(t/4,(end-t)/4),0,1)*(1-clamp(P.star*1.5,0,1));
  return{sel:o.sel,upd(dt){t+=dt;if(o.sel&&!selOn(o.sel)&&end===Infinity)end=t+4;return t<end},
    draw(g){const f=k();if(f<=0)return;g.save();g.globalCompositeOperation='source-atop';const gr=g.createLinearGradient(0,0,0,H);   // 구름: 위는 분홍, 아래로 갈수록 주황
      gr.addColorStop(0,`rgba(255,120,160,${.3*f})`);gr.addColorStop(.6,`rgba(255,140,110,${.4*f})`);gr.addColorStop(1,`rgba(255,170,80,${.5*f})`);g.fillStyle=gr;g.fillRect(0,0,W,H);g.restore()},
    under(g){const f=k();if(f<=0)return;
      const R=Math.max(W,H)*.75,gl=g.createRadialGradient(W*.5,H*1.08,0,W*.5,H*1.08,R);   // 지평선 너머 해가 남긴 빛
      gl.addColorStop(0,`rgba(255,200,120,${.55*f})`);gl.addColorStop(.5,`rgba(255,150,90,${.2*f})`);gl.addColorStop(1,'rgba(255,150,90,0)');g.fillStyle=gl;g.fillRect(0,0,W,H);
      const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,`rgba(74,60,140,${.88*f})`);gr.addColorStop(.45,`rgba(200,100,150,${.88*f})`);gr.addColorStop(.8,`rgba(250,130,100,${.9*f})`);gr.addColorStop(1,`rgba(255,160,90,${.92*f})`);
      g.fillStyle=gr;g.fillRect(0,0,W,H)}};
}
const season=()=>{const m=new Date().getMonth()+1;return m>=3&&m<=5?'spring':m<=8&&m>=6?'summer':m>=9&&m<=11?'autumn':'winter'};
const skyBg=g=>{const gr=g.createLinearGradient(0,0,0,90);gr.addColorStop(0,'#5b8fd6');gr.addColorStop(1,'#a9cbef');g.fillStyle=gr;g.fillRect(0,0,120,90)};
const SCENES=[
  {id:'rain',grp:'날씨',name:'비 오는 하늘',when:'실시간 날씨에 비가 올 때',got:()=>wxOn('rain'),on:id=>[mkRain({sel:id,amt:.6})],
    icon:g=>{g.fillStyle='#6d7a8f';g.fillRect(0,0,120,90);g.strokeStyle='rgba(230,236,246,.8)';g.lineWidth=1.4;for(let i=0;i<18;i++){const x=(i*37)%120,y=(i*53)%90;g.beginPath();g.moveTo(x,y);g.lineTo(x-4,y+12);g.stroke()}}},
  {id:'snow',grp:'날씨',name:'눈 내리는 하늘',when:'실시간 날씨에 눈이 올 때',got:()=>wxOn('snow'),on:id=>[mkSnow({sel:id})],
    icon:g=>{g.fillStyle='#8c96a8';g.fillRect(0,0,120,90);const q=rng(7);for(let i=0;i<26;i++)puff2(g,q()*120,q()*90,(1.5+q()*4)*1.4,.9)}},
  {id:'fog',grp:'날씨',name:'안개 낀 하늘',when:'실시간 날씨에 안개가 낄 때',got:()=>wxOn('fog'),on:id=>[mkFog({sel:id})],
    icon:g=>{skyBg(g);g.fillStyle='rgba(230,233,240,.75)';g.fillRect(0,0,120,90);for(const[x,y]of[[30,30],[80,50],[50,70]])puff2(g,x,y,30,.5)}},
  {id:'rainbow',grp:'날씨',name:'비 갠 뒤 무지개',when:'비가 그치고 3시간 안, 낮에',got:()=>S.live&&!S.wx&&P.star<.2&&Date.now()-(+store.get('lastRain',0))<3*3600e3,
    on:id=>[mkRainbow({sel:id})],
    icon:g=>{skyBg(g);const C=[[255,70,70],[255,150,60],[255,225,80],[110,215,110],[80,160,255],[110,100,230],[160,90,210]];   // 화면 무지개처럼 색이 부드럽게 이어지고 은은하게
      g.lineWidth=1.3;for(let i=0;i<14;i++){const f=i/13*6,a=C[Math.floor(f)],b=C[Math.min(6,Math.floor(f)+1)],k=f%1;
        g.strokeStyle=`rgba(${a.map((x,j)=>Math.round(x+(b[j]-x)*k)).join(',')},.28)`;g.beginPath();g.arc(60,104,66-i*.9,Math.PI*1.06,Math.PI*1.94);g.stroke()}}},

  {id:'spring',grp:'계절',name:'봄 · 벚꽃잎',when:'3~5월에 켜 보기',got:()=>season()==='spring',on:id=>[mkPetals('petal',{sel:id})],
    icon:g=>{skyBg(g);g.fillStyle='#ffc0cf';for(const[x,y,a]of[[30,25,.3],[70,45,1.4],[95,20,2.2],[45,65,.9],[85,72,2.8]]){g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,8);g.bezierCurveTo(8,2,6,-8,0,-5);g.bezierCurveTo(-6,-8,-8,2,0,8);g.fill();g.restore()}}},
  {id:'summer',grp:'계절',name:'여름 · 쨍쨍한 해',when:'6~8월에 켜 보기',got:()=>season()==='summer',
    on:id=>[mkSun({sel:id})],   // 쨍쨍한 여름 햇살
    icon:g=>{skyBg(g);   // 지금 하늘의 해처럼: 빛살 없이 하얗고 또렷한 해 하나
      const gr=g.createRadialGradient(80,28,0,80,28,17);gr.addColorStop(0,'rgba(255,255,253,.95)');gr.addColorStop(.55,'rgba(255,255,250,.9)');gr.addColorStop(.65,'rgba(250,250,240,.4)');gr.addColorStop(1,'rgba(245,248,250,0)');
      g.fillStyle=gr;g.beginPath();g.arc(80,28,17,0,7);g.fill()}},

  {id:'autumn',grp:'계절',name:'가을 · 낙엽',when:'9~11월에 켜 보기',got:()=>season()==='autumn',on:id=>[mkPetals('leaf',{sel:id})],
    icon:g=>{skyBg(g);for(const[x,y,a,c]of[[30,28,.4,'#e0782f'],[72,44,1.8,'#f2b63c'],[96,22,2.6,'#c94f2c'],[48,68,1.1,'#d99a2b']]){g.save();g.translate(x,y);g.rotate(a);g.fillStyle=c;g.beginPath();g.moveTo(0,-10);g.quadraticCurveTo(9,-2,0,10);g.quadraticCurveTo(-9,-2,0,-10);g.fill();g.restore()}}},
  {id:'winter',grp:'계절',name:'겨울 · 반짝이는 찬 공기',when:'12~2월에 켜 보기',got:()=>season()==='winter',on:id=>[mkFrost({sel:id})],
    icon:g=>{skyBg(g);g.fillStyle='rgba(210,230,255,.12)';g.fillRect(0,0,120,90);const q=rng(11);g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=1;
      for(let i=0;i<9;i++){const x=q()*120,y=q()*90,L=2+q()*4;g.beginPath();g.moveTo(x-L,y);g.lineTo(x+L,y);g.moveTo(x,y-L);g.lineTo(x,y+L);g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(x,y,1.1,0,7);g.fill()}}},
  {id:'sunset',grp:'하늘빛',time:'dusk',name:'노을',always:1,when:'처음부터 열려 있어요',got:()=>false,on:id=>[mkSunset({sel:id})],
    icon:g=>{const gr=g.createLinearGradient(0,0,0,90);gr.addColorStop(0,'#7d74b0');gr.addColorStop(.45,'#d496b0');gr.addColorStop(.8,'#efaa94');gr.addColorStop(1,'#f4c09a');g.fillStyle=gr;g.fillRect(0,0,120,90)}},
  {id:'starry',grp:'하늘빛',time:'night',name:'별 가득한 밤',when:'밤 친구들을 모두 만나면',got:()=>{try{return DEX.filter(d=>d.night).every(d=>got.has(d.id))}catch(e){return false}},on:id=>[mkStarry({sel:id})],
    icon:g=>{g.fillStyle='#101833';g.fillRect(0,0,120,90);const q=rng(5);const gr=g.createLinearGradient(0,10,120,80);gr.addColorStop(0,'rgba(200,210,255,0)');gr.addColorStop(.5,'rgba(200,210,255,.18)');gr.addColorStop(1,'rgba(200,210,255,0)');g.fillStyle=gr;g.fillRect(0,0,120,90);
      g.fillStyle='#fff';for(let i=0;i<70;i++){const r=q()<.15?1.3:.6;g.globalAlpha=.4+q()*.6;g.beginPath();g.arc(q()*120,q()*90,r,0,7);g.fill()}g.globalAlpha=1}},
  {id:'pink',grp:'하늘빛',time:'day',name:'핑크빛 하늘',when:'이스터에그를 모두 모으면',got:()=>{try{return EGGS.every(e=>eggs.has(e.id))}catch(e){return false}},on:id=>[mkPinkSky({sel:id})],
    icon:g=>{const gr=g.createLinearGradient(0,0,0,90);gr.addColorStop(0,'#c4a0e8');gr.addColorStop(.55,'#ec9ece');gr.addColorStop(1,'#f6a0be');g.fillStyle=gr;g.fillRect(0,0,120,90)}}
];
let scenes=new Set(store.get('scenes',[]));
function checkScenes(){if(S.live&&S.wx==='rain')store.set('lastRain',Date.now());
  for(const id of['starry','pink'])if(scenes.has(id)&&!SCENES.find(x=>x.id===id).got()){scenes.delete(id);store.set('scenes',[...scenes])}   // 예전 조건으로 열렸던 건 새 조건(밤 친구 모두·이스터에그 모두)이 될 때까지 다시 잠금
  for(const sc of SCENES)if(!sc.always&&sc.grp==='하늘빛'&&!scenes.has(sc.id)&&sc.got()){scenes.add(sc.id);store.set('scenes',[...scenes]);toast(`풍경 도감에 기록했어요 · ${sc.name}`);sfx('unlock',null,syn.unlock,.6)}}
// 풍경 고르기: 하나만 켜짐. 켜 두면 끄거나 다른 걸 고를 때까지 계속(새로 켜도 유지)
// 날씨 하나 + 계절 하나를 따로 고를 수 있음(예: 비 + 여름)
// 기본은 '자동': 날씨는 지금 실제 날씨, 계절은 지금 계절이 저절로 골라져 있음. 카드를 누르면 그걸로 직접 고정, 고정한 카드를 다시 누르면 자동으로 돌아감
S.sceneW=store.get('sceneW2','auto');if(store.get('sceneL',null)==='aurora'){store.set('sceneL',null);nightOn.add('aurora');store.set('nightOn',[...nightOn])}   // 예전 하늘빛 오로라 → 밤 친구 오로라
S.sceneS=store.get('sceneS2','auto');S.sceneL=store.get('sceneL',null);   // 하늘빛은 자동 없이 켜고 끄기
const TNAME={day:'낮',dusk:'노을 시간',night:'밤'};
if(S.time==='dusk'&&!S.sceneL){S.sceneL='sunset';store.set('sceneL','sunset')}   // 예전에 시간대 '노을'을 골라 둔 경우 → 노을 풍경으로
{const sc=SCENES.find(x=>x.id===S.sceneL);if(sc)S.time=sc.time;else S.sceneL=null;if(noCloud())kick()}   // 켜 둔 하늘빛이 있으면 시간대도 그에 맞게
const effW=()=>S.sceneW==='auto'?(S.live&&S.fxWx&&S.wx?S.wx:null):S.sceneW==='off'?null:S.sceneW;    // 지금 실제로 보이는 날씨 풍경
const effS=()=>S.sceneS==='auto'?(S.fxSe?season():null):S.sceneS==='off'?null:S.sceneS;   // 'off' = 꺼 둠              // 지금 보이는 계절 풍경
const selOn=id=>(S.sceneW!=='auto'&&S.sceneW===id)||effS()===id||S.sceneL===id;              // 자동 날씨는 '실제 날씨' 효과가 따로 그려 줌
function applyScene(){for(const id of[effW()===S.sceneW?S.sceneW:null,effS(),S.sceneL])applyOne(id)}
function applyOne(id){if(!id)return;const sc=SCENES.find(x=>x.id===id);if(!sc)return;
  if(!actors.some(a=>a.sel===id))for(const a of sc.on(id))actors.unshift(a)}
function pickScene(id){const sc=SCENES.find(x=>x.id===id);
  if(sc.grp==='하늘빛'){setL(S.sceneL===id?null:id);
    toast(S.sceneL?`하늘빛 켜짐 · ${sc.name} · ${TNAME[sc.time]}${id==='starry'?' · 구름·날씨·계절 끔':''}`:'하늘빛을 껐어요');return}
  const w=sc.grp==='날씨',k=w?'sceneW':'sceneS',showing=(w?effW():effS())===id;   // 지금 보이는 카드를 누르면 끄고, 아닌 카드를 누르면 그걸 켬
  S[k]=showing?'off':id;store.set(k+'2',S[k]);
  applyScene();liveWeather();
  toast(S[k]==='off'?`${sc.grp} 꺼짐 · 지역 카드의 '실제 날씨 적용'을 누르면 다시 자동으로`:`${sc.grp} 켜짐 · ${sc.name}`)}
// 하늘빛 바꾸기: 켜면 그 하늘에 맞는 시간대로(처음 켤 때의 시간대는 기억), 끄면 원래 시간대로. keepTime이면 시간대는 그대로(시간대를 직접 바꿔서 꺼질 때)
function setL(id,keepTime){const was=S.sceneL;S.sceneL=id;store.set('sceneL',id);
  if(!keepTime){if(id){if(!was)store.set('timePrev',S.time);S.time=SCENES.find(x=>x.id===id).time}else{S.time=store.get('timePrev',null)||'auto';store.set('timePrev',null)}store.set('time',S.time)}
  if(was==='starry'&&id!=='starry')leaveStar();else if(id==='starry'&&was!=='starry')enterStar();
  kick();   // 구름 0 ↔ 원래 구름 양
  sync();info();drawSky();applyScene()}
// 별 가득한 밤: 구름 0 · 날씨 효과 끔 · 계절 효과 끔 → 까만 하늘에 별만. 끄면 켜기 전 설정으로 돌려놓음
function saveFx(){store.set('sceneW2',S.sceneW);store.set('sceneS2',S.sceneS)}
function enterStar(){store.set('starPrev',{w:S.sceneW,s:S.sceneS});S.sceneW='off';S.sceneS='off';saveFx();kick()}
function leaveStar(){const p=store.get('starPrev',null);if(p){S.sceneW=p.w;S.sceneS=p.s;store.set('starPrev',null);saveFx()}kick();liveWeather()}
// 실제로 비·눈·안개면 그 효과를 계속 띄워 둠(그치면 스르륵 사라짐)
function liveWeather(){for(const k of['rain','snow','fog'])if(wxShow(k)&&!actors.some(a=>a.liveWx===k)){const a=(k==='rain'?mkRain:k==='snow'?mkSnow:mkFog)({live:true});a.liveWx=k;actors.unshift(a)}}

/* --- 펜: 하늘을 잠깐 멈추고 구름 위에 낙서 → '찰칵' 사진으로 구름 사진첩에 저장. 다 그리면 낙서는 그 구름에 붙어서 같이 흘러가다 사라짐 --- */
const PEN_COLS=['#2b2b3a','#ff5d73','#3d7bff','#ffd23f','#ffffff'],ALBUM_MAX=40,INK_LIFE=90;   // ★ 펜 색 · 사진첩 장수 · 낙서가 남는 시간(초)
let penOn=false,penCol=PEN_COLS[0],penW=4,ink=null,curS=null,album=[];
let penK='p',penWs={p:4,c:22};   // 도구: p 펜(선) · c 크레파스(구름 안에만 칠해짐). 도구마다 굵기 따로
const penA=.3;   // ★ 크레파스 진하기(하나로 고정, 반투명이라 구름 결이 그대로 비침)
/* 사진첩은 IndexedDB에 저장(브라우저 저장소 중 큰 것 — 고화질 사진도 넉넉히). 각 사진: {id, title, img(사진), layer(하늘 빼고 구름만), w(화면에서의 크기)} */
const photoDB=(()=>{let p;const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open('sky-album',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
  const run=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction('photos',mode),q=fn(t.objectStore('photos'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)}));
  return{all:()=>run('readonly',s=>s.getAll()),put:v=>run('readwrite',s=>s.put(v)),del:id=>run('readwrite',s=>s.delete(id))}})();
let albumOK=true;const thumbURL=new Map();
const photoURL=ph=>{if(!thumbURL.has(ph.id))thumbURL.set(ph.id,URL.createObjectURL(ph.img));return thumbURL.get(ph.id)};
(async()=>{try{
  const old=store.get('album',null);   // 예전(브라우저 작은 저장소)에 있던 사진 옮기기
  if(old&&old.length){for(const o of old){const img=await (await fetch(o.img)).blob();await photoDB.put({id:o.id,title:o.title||'',img,layer:null,w:.5})}localStorage.removeItem('sky:album')}
  album=((await photoDB.all())||[]).sort((a,b)=>a.id-b.id)}catch(e){albumOK=false}})();
async function savePhoto(ph){album.push(ph);while(album.length>ALBUM_MAX){const x=album.shift();thumbURL.delete(x.id);if(albumOK)photoDB.del(x.id).catch(()=>{})}
  if(albumOK)try{await photoDB.put(ph)}catch(e){albumOK=false}
  if(!albumOK)toast('이 화면에선 사진첩이 저장되지 않아요(새로고침하면 사라져요)')}
let grainPat=null;function crayonGrain(g){   // (소리 쪽 grain()과 이름이 겹치지 않게)
  if(!grainPat){const[c,gg]=canvas(96,96),d=gg.createImageData(96,96);for(let i=0;i<d.data.length;i+=4){const v=Math.random();d.data[i+3]=v<.1?70+v*500:v<.3?22:0}gg.putImageData(d,0,0);grainPat=c}return g.createPattern(grainPat,'repeat')}
function pathOf(g,s){g.beginPath();g.moveTo(s.p[0],s.p[1]);for(let i=2;i<s.p.length;i+=2)g.lineTo(s.p[i],s.p[i+1]);if(s.p.length<=2)g.lineTo(s.p[0]+.1,s.p[1])}
// 크레파스 한 장: 칠한 자국(불투명) → 결 → 구름 모양(mask)으로 잘라냄. 다 합친 뒤 한 번에 반투명으로 얹음
// 진하기마다 한 장씩(같은 진하기끼리는 겹쳐 칠해도 더 진해지지 않음)
function crayonLayer(strokes,w,h,sc,mask){const st=strokes.filter(s=>s.k==='c');if(!st.length||!mask)return null;
  const lv=new Map();for(const s of st){const a=s.a??.5;if(!lv.has(a))lv.set(a,[]);lv.get(a).push(s)}
  return[...lv].map(([a,list])=>({a,c:crayonOne(list,w,h,sc,mask)}))}
function crayonOne(st,w,h,sc,mask){
  const[c,g]=canvas(Math.ceil(w*sc),Math.ceil(h*sc));g.scale(sc,sc);g.lineCap=g.lineJoin='round';
  for(const s of st){g.strokeStyle=s.c;g.lineWidth=s.w;pathOf(g,s);g.stroke()}
  g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-out';g.fillStyle=crayonGrain(g);g.fillRect(0,0,c.width,c.height);
  g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0,c.width,c.height);return c}
// 크레파스 얹기: 곱하기(구름의 밝고 어두운 결이 그대로 남음) + 살짝 덮기(밝은 색도 보이게)
function drawCrayon(g,L,x,y,w,h,k=1){if(!L)return;const ga=g.globalAlpha,op=g.globalCompositeOperation;
  for(const{a,c}of L){g.globalCompositeOperation='multiply';g.globalAlpha=ga*a*k;g.drawImage(c,x,y,w,h);g.globalCompositeOperation=op;g.globalAlpha=ga*a*k*.35;g.drawImage(c,x,y,w,h)}
  g.globalAlpha=ga;g.globalCompositeOperation=op}
function penLines(g,strokes){g.lineCap=g.lineJoin='round';for(const s of strokes){if(s.k==='c')continue;g.strokeStyle=g.fillStyle=s.c;g.lineWidth=s.w;g.beginPath();g.moveTo(s.p[0],s.p[1]);for(let i=2;i<s.p.length;i+=2)g.lineTo(s.p[i],s.p[i+1]);
  if(s.p.length<=2){g.arc(s.p[0],s.p[1],s.w/2,0,7);g.fill()}else g.stroke()}}
let cloudMask=null,wantMask=false;   // 펜을 켜는 순간의 구름(+하늘 친구들) 모양 — 크레파스가 이 안에만 칠해짐
function mkInk(){   // 낙서 묶음 하나
  const G={strokes:[],t:0,end:Infinity,f:null,
    upd(dt){if(this===ink)return true;this.t+=dt;if(this.end===Infinity)this.end=INK_LIFE;
      if(this.f){const f=this.f,p=f.o?proj(f.o.X,f.o.Y,LAY[f.o.li].h):proj(f.X+f.dx,f.Y+f.dy,LAY[0].h);
        if(!f.o){const[ux,uy]=vel(),v=(1+S.wind*1.6)*.006*S.mult*(RM?.5:1);f.dx+=ux*v*dt;f.dy+=uy*v*dt}
        if(!p||(f.o&&!clouds.includes(f.o))){if(this.end>this.t+2)this.end=this.t+2}
        else{const nx=p.x-f.p0[0],ny=p.y-f.p0[1];if(Math.hypot(nx-this.ox,ny-this.oy)>W*.5){if(this.end>this.t+.3)this.end=this.t+.3}else{this.ox=nx;this.oy=ny}}}   // 구름이 반대편으로 넘어가면 끝
      return this.t<this.end},
    ox:0,oy:0,top:true,
    dirty:true,cv:null,
    draw(g){const a=clamp((this.end-this.t)/8,0,1);if(a<=0)return;
      if(this.dirty&&this.mask!==undefined){this.cv=crayonLayer(this.strokes,W,H,DPR,this.mask);this.dirty=false}
      g.save();g.globalAlpha=a;g.translate(this.ox,this.oy);
      drawCrayon(g,this.cv,0,0,W,H)
      penLines(g,this.strokes);g.restore()}};
  return G}
// 다 그리면: 낙서 가운데 아래에 있는 구름(가장 가까운 것)에 붙임. 구름이 없으면 낮은 구름 높이에서 바람 따라 흐름
// 완료: 구름 위 낙서(펜·크레파스)는 그 구름 그림 자체에 그려 넣음 → 구름이 멀어지고 커지고 납작해져도 낙서가 딱 붙어서 같이 움직임
// (구름 그림은 여러 구름이 같이 쓰는 거라 복사본에 그림) 구름 밖 하늘에 그린 선만 예전처럼 따로 흘러감
function bakeInk(G){if(!G.strokes.length)return;
  const rects=[];for(const o of clouds){const p=proj(o.X,o.Y,LAY[o.li].h);if(!p)continue;const w=o.size*p.s,sq=clamp(Math.sin(p.elev)*1.05,.25,1),hb=w*o.a.height/o.a.width*sq;
    if(1-(o.b?1-sstep(p.elev,22*D,50*D):0)<.5)continue;   // 지평선 쪽 옆모습으로 그려지는 구름은 빼기
    rects.push({o,x:p.x-w/2,y:p.y-hb/2,w,h:hb,z:p.z})}
  const own=new Map(),rest=[];
  for(const st of G.strokes){const votes=new Map();   // 선마다 가장 많이 지나간 구름(겹치면 앞쪽 구름)에 붙임
    for(let i=0;i<st.p.length;i+=2){let best=null;for(const R of rects){const u=(st.p[i]-R.x)/R.w,v=(st.p[i+1]-R.y)/R.h;if(u<.04||u>.96||v<.04||v>.96)continue;
      if(!R.al){const ax=R.o.a;R.al=ax.getContext?ax.getContext('2d').getImageData(0,0,ax.width,ax.height).data:null}   // 구름 그림의 투명도(한 번만 읽어 둠)
      if(R.al&&R.al[((v*R.o.a.height|0)*R.o.a.width+(u*R.o.a.width|0))*4+3]<30)continue;   // 실제 구름 부분 위인지
      if(!best||R.z<best.z)best=R}if(best)votes.set(best,(votes.get(best)||0)+1)}
    let win=null,n=0;for(const[R,c]of votes)if(c>n){n=c;win=R}
    if(win&&n>=st.p.length/2*.4){if(!own.has(win))own.set(win,[]);own.get(win).push(st)}else rest.push(st)}
  for(const[R,list]of own){const src=R.o.a,[T,tg]=canvas(src.width,src.height);tg.drawImage(src,0,0);
    const kx=src.width/R.w,ky=src.height/R.h;
    const cv=crayonLayer(list,W,H,DPR,G.mask);
    if(cv){const[C,cg]=canvas(src.width,src.height);cg.drawImage(src,0,0);cg.setTransform(kx,0,0,ky,-R.x*kx,-R.y*ky);drawCrayon(cg,cv,0,0,W,H);
      cg.setTransform(1,0,0,1,0,0);cg.globalCompositeOperation='destination-in';cg.drawImage(src,0,0);tg.clearRect(0,0,T.width,T.height);tg.drawImage(C,0,0)}   // 크레파스는 이 구름 모양 안에만
    tg.setTransform(kx,0,0,ky,-R.x*kx,-R.y*ky);penLines(tg,list.map(st=>({...st,w:st.w})));
    R.o.a=T;R.o.deco=1}
  G.strokes=rest;G.dirty=true}
function attachInk(G){if(!G.strokes.length)return;let sx=0,sy=0,n=0;for(const s of G.strokes)for(let i=0;i<s.p.length;i+=2){sx+=s.p[i];sy+=s.p[i+1];n++}sx/=n;sy/=n;
  let best=null;for(const o of clouds){const p=proj(o.X,o.Y,LAY[o.li].h);if(!p)continue;const w=o.size*p.s;if(Math.abs(sx-p.x)<w*.45&&Math.abs(sy-p.y)<w*.33&&(!best||p.z<best[1]))best=[o,p.z,p]}
  if(best)G.f={o:best[0],p0:[best[2].x,best[2].y]};else{const T=unproj(sx,sy,LAY[0].h)||[0,1,1];G.f={X:T[0],Y:T[1],dx:0,dy:0,p0:[sx,sy]}}}
function setPen(on){penOn=on;document.body.classList.toggle('pen',on);$('pen').setAttribute('aria-pressed',on);$('pen').textContent='꾸미기';if(!on)closeFrame();penCursor();
  if(on){ink=mkInk();ink.mask=undefined;wantMask=true;actors.push(ink);toast('하늘이 잠깐 멈췄어요. 구름 위에 꾸며 보고 찰칵!');wake()}
  else if(ink){const G=ink;ink=null;bakeInk(G);attachInk(G);if(!G.strokes.length)G.end=0}}
$('pen').addEventListener('click',()=>setPen(!penOn));
$('penDone').addEventListener('click',()=>setPen(false));
$('penUndo').addEventListener('click',()=>{if(pe.on){pe.strokes.pop();pe.dirty=true;peDraw()}else if(ink){ink.strokes.pop();ink.dirty=true}});
function setTool(k){penWs[penK]=penW;penK=k;penW=penWs[k];for(const b of $('penTool').children)b.setAttribute('aria-pressed',b.dataset.k===k);sizeLabel();penCursor()}
$('penTool').addEventListener('click',e=>{const k=e.target.closest('button')?.dataset.k;if(k)setTool(k)});
// 펜 커서: 지금 굵기만큼의 동그라미(지금 색으로 살짝 채움). 휠로 굵기를 조금씩 조절
function penCursor(){const el=pe.on?$('peC'):cl;if(!penOn&&!pe.on){cl.style.cursor='';return}const d=Math.round(clamp(penW,2,120)),R=d/2+2,S2=Math.ceil(R*2+2);
  const svg=`<svg xmlns='http://www.w3.org/2000/svg' width='${S2}' height='${S2}'><circle cx='${S2/2}' cy='${S2/2}' r='${R}' fill='${penCol}' fill-opacity='.25' stroke='#000' stroke-opacity='.55' stroke-width='1.6'/><circle cx='${S2/2}' cy='${S2/2}' r='${R}' fill='none' stroke='#fff' stroke-width='.8'/></svg>`;
  el.style.cursor=`url("data:image/svg+xml,${encodeURIComponent(svg)}") ${S2/2} ${S2/2}, crosshair`}
const sizeLabel=()=>{$('penSize').textContent=penK==='c'?(penW<=14?'가늘게':penW<=26?'보통':penW<=40?'굵게':`굵기 ${penW}`):penW<=2?'가늘게':penW<=5?'보통':penW<=10?'굵게':`굵기 ${penW}`};
$('penSize').addEventListener('click',()=>{penW=penK==='c'?(penW<16?22:penW<28?34:penW<40?50:12):(penW<3?4:penW<6?9:penW<12?18:2);sizeLabel();penCursor()});
cl.addEventListener('wheel',e=>{if(!penOn)return;e.preventDefault();const st=Math.max(1,Math.round(penW*.15));penW=clamp(penW+(e.deltaY<0?st:-st),1,penK==='c'?90:60);sizeLabel();penCursor()},{passive:false});   // 휠 위로 = 굵게
// 팔레트: 칸 수는 고정(PAL_N). 처음엔 기본 5색이 들어 있고, 새 색을 추가하면 맨 앞에 들어가고 가장 오래된 색(기본색 포함)이 밀려남
const PAL_N=8;   // ★ 팔레트 칸 수
let pal=store.get('palette',null)||[...(store.get('penCols',[])||[]).reverse(),...PEN_COLS].slice(0,PAL_N);   // 예전에 추가했던 색도 이어받기
function renderCols(){const box=$('penCols');box.innerHTML='';
  for(const c of pal){const b=document.createElement('button');b.className='sw';b.style.background=c;b.dataset.c=c;b.setAttribute('aria-label','펜 색 '+c);if(c===penCol)b.classList.add('on');box.append(b)}
  const pk=document.createElement('button');pk.className='sw pick';pk.id='pickBtn';pk.setAttribute('aria-label','색 고르기');pk.style.setProperty('--c',penCol);if(!pal.includes(penCol))pk.classList.add('on');box.append(pk)}
function setCol(c){penCol=c;penCursor();for(const x of $('penCols').children)x.classList.toggle('on',x.dataset.c===c||(x.id==='pickBtn'&&!pal.includes(c)));$('pickBtn').style.setProperty('--c',c)}
$('penCols').addEventListener('click',e=>{const b=e.target.closest('.sw');if(!b)return;if(b.id==='pickBtn'){togglePP();return}setCol(b.dataset.c)});
renderCols();
// 색 고르기 창: 누르거나 끄는 대로 바로 펜 색이 바뀜(확인 버튼 없이). '팔레트에 추가'로 자주 쓰는 색 저장
let hsv=[260,.6,.85];
const hsv2hex=([h,s2,v])=>{const f=n=>{const k=(n+h/60)%6;return v-v*s2*Math.max(0,Math.min(k,4-k,1))};return'#'+[f(5),f(3),f(1)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')};
function drawPP(){const sv=$('ppSV'),g=sv.getContext('2d'),w=sv.width,h=sv.height;g.fillStyle=hsv2hex([hsv[0],1,1]);g.fillRect(0,0,w,h);
  let gr=g.createLinearGradient(0,0,w,0);gr.addColorStop(0,'#fff');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);
  gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'#000');g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(hsv[1]*w,(1-hsv[2])*h,6,0,7);g.stroke();
  const hb=$('ppH'),gh=hb.getContext('2d');gr=gh.createLinearGradient(0,0,hb.width,0);for(let i=0;i<=6;i++)gr.addColorStop(i/6,hsv2hex([i*60,1,1]));gh.fillStyle=gr;gh.fillRect(0,0,hb.width,hb.height);
  gh.strokeStyle='#fff';gh.lineWidth=2;gh.strokeRect(hsv[0]/360*hb.width-3,1,6,hb.height-2);$('ppPrev').style.background=hsv2hex(hsv)}
function togglePP(on){const p=$('pp');on=on??!p.classList.contains('open');p.classList.toggle('open',on);if(on){drawPP();setCol(hsv2hex(hsv))}}
for(const[id,fn]of[['ppSV',(x,y)=>{hsv[1]=x;hsv[2]=1-y}],['ppH',x=>{hsv[0]=Math.min(359.9,x*360)}]]){const el=$(id);let on=false;
  const mv=e=>{const r=el.getBoundingClientRect();fn(clamp((e.clientX-r.left)/r.width,0,1),clamp((e.clientY-r.top)/r.height,0,1));drawPP();setCol(hsv2hex(hsv))};
  el.addEventListener('pointerdown',e=>{on=true;el.setPointerCapture(e.pointerId);mv(e)});el.addEventListener('pointermove',e=>{if(on)mv(e)});el.addEventListener('pointerup',()=>on=false)}
$('ppAdd').addEventListener('click',()=>{const c=hsv2hex(hsv);pal=[c,...pal.filter(x=>x!==c)].slice(0,PAL_N);store.set('palette',pal);renderCols();setCol(c);togglePP(false)});   // 이미 있던 색이면 맨 앞으로만
document.addEventListener('pointerdown',e=>{if($('pp').classList.contains('open')&&!e.target.closest('#pp,#pickBtn'))togglePP(false)});   // 바깥 누르면 닫힘(고른 색은 그대로)
cl.addEventListener('pointerdown',e=>{if(!penOn||!ink)return;cl.setPointerCapture(e.pointerId);const r=cl.getBoundingClientRect();curS={c:penCol,w:penW,k:penK,a:penA,p:[e.clientX-r.left,e.clientY-r.top]};ink.strokes.push(curS);if(penK==='c')ink.dirty=true});
cl.addEventListener('pointermove',e=>{if(!penOn||!curS)return;const r=cl.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,n=curS.p.length;
  if(Math.hypot(x-curS.p[n-2],y-curS.p[n-1])>1.5){curS.p.push(x,y);if(curS.k==='c')ink.dirty=true}});
const endS=()=>{curS=null};cl.addEventListener('pointerup',endS);cl.addEventListener('pointercancel',endS);
// 찰칵: 하늘 + 구름(낙서 포함) + 나뭇가지를 한 장으로
async function treeImg(){const sv=$('tree');if(document.body.classList.contains('notree')||!sv.firstChild)return null;
  const c=sv.cloneNode(true),src=sv.querySelectorAll('*'),dst=c.querySelectorAll('*');
  src.forEach((el,i)=>{const cs=getComputedStyle(el);for(const k of['fill','stroke','stroke-width','stroke-linecap','opacity'])dst[i].setAttribute(k,cs.getPropertyValue(k))});
  c.setAttribute('xmlns','http://www.w3.org/2000/svg');const r=sv.getBoundingClientRect();c.setAttribute('width',r.width);c.setAttribute('height',r.height);
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(c)],{type:'image/svg+xml'}));
  try{const im=new Image();im.src=url;await im.decode();return[im,r]}catch(e){return null}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}}
// 셔터음: 짧은 '찰-칵' (소리가 켜져 있을 때)
function shutter(){sfx('camera',null,()=>{noiseHit('bandpass',3200,1.2,.16,.001,.035);noiseHit('lowpass',900,.8,.12,.001,.05);
  noiseHit('bandpass',2600,1.2,.14,.001,.04,.12);noiseHit('lowpass',700,.8,.1,.001,.06,.12)},.9)}
const CROP_W=1200,CROP_H=900;   // ★ 사진첩에 저장되는 크기(4:3 고정)
let rawL=null,cr={x:0,y:0,w:0,h:0};
let shotS=1;   // 찍은 사진 픽셀 ÷ 화면 CSS 픽셀
// 찰칵 → 멈춘 하늘 위에 바로 4:3 틀이 뜸(따로 자르기 화면 없음). 저장을 누르는 순간 고해상도로 한 장 그려서 틀 안만 사진첩에
function openFrame(){document.body.classList.add('framing');frameMax(.78);frameToInk();$('crop').classList.add('open');$('cropTitle').value=''}
function closeFrame(){document.body.classList.remove('framing');$('crop').classList.remove('open')}
function frameMax(k=.92){const bw=innerWidth,bh=innerHeight;let w=bw*k,h=w*CROP_H/CROP_W;if(h>bh*k){h=bh*k;w=h*CROP_W/CROP_H}cr={x:(bw-w)/2,y:(bh-h)/2,w,h};frameDraw()}
// 꾸민 곳이 있으면 틀을 그 가운데로(꾸민 구름이 사진 가운데 오게)
function frameToInk(){const st=ink?ink.strokes:[];if(!st.length)return;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const t of st)for(let i=0;i<t.p.length;i+=2){x0=Math.min(x0,t.p[i]);y0=Math.min(y0,t.p[i+1]);x1=Math.max(x1,t.p[i]);y1=Math.max(y1,t.p[i+1])}
  let w=Math.max(cr.w*.75,(x1-x0)*2.2,(y1-y0)*2.2*CROP_W/CROP_H);w=Math.min(w,innerWidth,innerHeight*CROP_W/CROP_H);const h=w*CROP_H/CROP_W;
  cr={x:clamp((x0+x1)/2-w/2,0,innerWidth-w),y:clamp((y0+y1)/2-h/2,0,innerHeight-h),w,h};frameDraw()}
function frameDraw(){const e=$('cropR').style;e.left=cr.x+'px';e.top=cr.y+'px';e.width=cr.w+'px';e.height=cr.h+'px'}
{let drag=null;const bw=()=>innerWidth,bh=()=>innerHeight;
  $('cropR').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();$('cropR').setPointerCapture(e.pointerId);drag={mode:e.target.id==='cropH'?'size':'move',x:e.clientX,y:e.clientY,r:{...cr}}});
  $('cropR').addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,o=drag.r;
    if(drag.mode==='move'){cr.x=clamp(o.x+dx,0,bw()-o.w);cr.y=clamp(o.y+dy,0,bh()-o.h)}
    else{let w=clamp(o.w+Math.max(dx,dy*CROP_W/CROP_H),120,Math.min(bw()-o.x,(bh()-o.y)*CROP_W/CROP_H));cr.w=w;cr.h=w*CROP_H/CROP_W}   // 4:3 비율 그대로 크기만
    frameDraw()});
  const up=()=>{drag=null};$('cropR').addEventListener('pointerup',up);$('cropR').addEventListener('pointercancel',up)}
$('crop').addEventListener('pointerdown',e=>e.stopPropagation());   // 틀 맞추는 동안은 하늘에 낙서되지 않게
$('cropAll').addEventListener('click',()=>frameMax());
$('cropTitle').addEventListener('keydown',e=>{if(e.key==='Enter')$('cropOk').click();e.stopPropagation()});
$('cropCancel').addEventListener('click',closeFrame);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('crop').classList.contains('open'))closeFrame()});
// 지금 화면(멈춘 하늘)을 2배 해상도로 한 번 더 그려서 [하늘+구름+낙서+나뭇가지] 한 장과, 색 입히기 전 [구름·하늘 친구들] 한 장을 얻음
async function capture(){
  SHOTX=Math.max(1,Math.min(2,4096/(innerWidth*baseDPR())));resize();if(ink)ink.dirty=true;frame.once=true;frame(performance.now());frame.once=false;
  shotS=DPR;
  const[c,g]=canvas(W*DPR,H*DPR);g.drawImage($('sky'),0,0);g.drawImage(cl,0,0);const raw=rawL;rawL=null;
  SHOTX=1;resize();if(ink){ink.dirty=true;ink.cv=crayonLayer(ink.strokes,W,H,DPR,ink.mask);ink.dirty=false}   // 화면은 원래 해상도로(크레파스 층도 바로 다시)
  const t=await treeImg();if(t){g.save();g.filter=`blur(${3*shotS/DPR}px)`;g.drawImage(t[0],t[1].left*shotS,t[1].top*shotS,t[1].width*shotS,t[1].height*shotS);g.restore()}
  return{c,raw}}
const toBlob=(c,type,q)=>new Promise(r=>c.toBlob(r,type,q));
// 사진 속 '꾸민 구름'만 따로 떠내기: 낙서가 닿은 구름 덩어리를(겹쳐 있으면 이어진 덩어리째) 실제 모양 그대로 + 낙서 전부
// 낙서가 없으면 틀 가운데 구름. 배경 구름 텍스처뿐 아니라 모양 구름·다시 띄운 사진 구름도 그대로 들어감
function decoratedLayer(raw,rx,ry,rw,rh,fr){const st=ink?ink.strokes:[],S2=shotS,G=3;   // G: 격자 한 칸 = 화면 3px
  const gx0=Math.floor(rx/G),gy0=Math.floor(ry/G),gw=Math.ceil(rw/G),gh=Math.ceil(rh/G);
  const[sm,sg]=canvas(gw,gh);sg.drawImage(raw,rx*S2,ry*S2,rw*S2,rh*S2,0,0,gw,gh);const A=sg.getImageData(0,0,gw,gh).data,on=i=>A[i*4+3]>34;
  const seen=new Uint8Array(gw*gh),q=[];const seed=(x,y)=>{const cx=Math.floor((x-rx)/G),cy=Math.floor((y-ry)/G);if(cx<0||cy<0||cx>=gw||cy>=gh)return;const k=cy*gw+cx;if(!seen[k]&&on(k)){seen[k]=1;q.push(k)}};
  for(const t of st)for(let i=0;i<t.p.length;i+=2)seed(t.p[i],t.p[i+1]);
  const fcx=fr?fr.x+fr.w/2:rx+rw/2,fcy=fr?fr.y+fr.h/2:ry+rh/2;   // 낙서가 없으면 사진 틀 가운데 구름
  if(!st.length)for(let r=0;r<12&&!q.length;r++)for(let a=0;a<12;a++)seed(fcx+Math.cos(a/12*6.283)*r*G*2,fcy+Math.sin(a/12*6.283)*r*G*2);
  if(!q.length&&!st.length)return null;
  while(q.length){const k=q.pop(),x=k%gw,y=k/gw|0;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=gw||ny>=gh)continue;const n=ny*gw+nx;if(!seen[n]&&on(n)){seen[n]=1;q.push(n)}}}
  const k=Math.min(DPR*2.2,3),[M,mg]=canvas(Math.ceil(rw*k),Math.ceil(rh*k));   // 모양 틀(구름 덩어리 + 낙서 자국)
  {const[mc,m2]=canvas(gw,gh),md=m2.createImageData(gw,gh);for(let i=0;i<gw*gh;i++)if(seen[i])md.data[i*4+3]=255;m2.putImageData(md,0,0);
    mg.filter='blur(2px)';mg.drawImage(mc,0,0,M.width,M.height);mg.filter='none'}
  mg.setTransform(k,0,0,k,-rx*k,-ry*k);mg.lineCap=mg.lineJoin='round';mg.strokeStyle='#000';for(const t of st){mg.lineWidth=t.w+4;pathOf(mg,t);mg.stroke()}mg.setTransform(1,0,0,1,0,0);
  const[c,g]=canvas(M.width,M.height);g.drawImage(raw,rx*S2,ry*S2,rw*S2,rh*S2,0,0,c.width,c.height);   // 구름(색 입히기 전)
  g.save();g.setTransform(k,0,0,k,-rx*k,-ry*k);if(ink)drawCrayon(g,ink.cv,0,0,W,H);penLines(g,st);g.restore();   // + 크레파스·펜
  g.globalCompositeOperation='destination-in';g.drawImage(M,0,0);
  const d=g.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=-1,y1=-1;   // 실제로 남은 부분만 잘라서 작게
  for(let y=0;y<c.height;y+=2)for(let x=0;x<c.width;x+=2)if(d[(y*c.width+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0)return null;x0=Math.max(0,x0-4);y0=Math.max(0,y0-4);x1=Math.min(c.width,x1+6);y1=Math.min(c.height,y1+6);
  const[o,og]=canvas(x1-x0,y1-y0);og.drawImage(c,-x0,-y0);
  const bx0=rx+x0/k,by0=ry+y0/k,bx1=rx+x1/k,by1=ry+y1/k;
  return{c:o,w:(bx1-bx0)/VM,box:[bx0,by0,bx1,by1]}}
$('cropOk').addEventListener('click',async()=>{const btn=$('cropOk');if(btn.disabled)return;btn.disabled=true;
  try{const title=$('cropTitle').value.trim().slice(0,30);$('crop').classList.remove('open');   // 틀은 사진에 안 찍히게 먼저 숨김
    const{c,raw}=await capture(),[o,g]=canvas(CROP_W,CROP_H);g.imageSmoothingQuality='high';
    g.drawImage(c,cr.x*shotS,cr.y*shotS,cr.w*shotS,cr.h*shotS,0,0,CROP_W,CROP_H);
    document.body.classList.remove('flash');void document.body.offsetWidth;document.body.classList.add('flash');setTimeout(()=>document.body.classList.remove('flash'),650);shutter();
    const dl=raw&&decoratedLayer(raw,0,0,innerWidth,innerHeight,cr);
    let layer,w,lb;
    if(dl){layer=await toBlob(dl.c,'image/webp',.92)||await toBlob(dl.c,'image/png');w=dl.w;lb=[(dl.box[0]-cr.x)/cr.w*CROP_W,(dl.box[1]-cr.y)/cr.h*CROP_H,(dl.box[2]-dl.box[0])/cr.w*CROP_W,(dl.box[3]-dl.box[1])/cr.h*CROP_H]}
    else{const[l,gl]=canvas(CROP_W,CROP_H);if(raw)gl.drawImage(raw,cr.x*shotS,cr.y*shotS,cr.w*shotS,cr.h*shotS,0,0,CROP_W,CROP_H);layer=await toBlob(l,'image/webp',.92);w=cr.w/VM;lb=[0,0,CROP_W,CROP_H]}
    const img=await toBlob(o,'image/jpeg',.92);
    let mask=null;if(raw){const[mc,mg]=canvas(600,450);mg.drawImage(raw,cr.x*shotS,cr.y*shotS,cr.w*shotS,cr.h*shotS,0,0,600,450);mask=await toBlob(mc,'image/png')}   // 구름 모양(투명도만 씀)
    await savePhoto({id:Date.now(),title,img,layer,w,lb,mask});closeFrame();
    toast('구름 사진첩에 저장했어요 · 계속 꾸미거나 또 찍어도 돼요')}
  finally{btn.disabled=false}});
$('penShot').addEventListener('click',openFrame);
// 사진 속 그 구름(낙서 포함)을 다시 하늘로: 바람 불어오는 쪽 화면 끝에서 들어와 다른 구름처럼 흘러감
async function mkPhotoCloud(ph){
  let src=ph.layer?await createImageBitmap(ph.layer):null;
  if(!src){const im=await createImageBitmap(ph.img),[c,g]=canvas(im.width,im.height);g.drawImage(im,0,0);   // 예전 사진: 파란 하늘만 빼고 구름 부분만 남기기
    const d=g.getImageData(0,0,c.width,c.height),a=d.data;for(let i=0;i<a.length;i+=4){const mn=Math.min(a[i],a[i+1],a[i+2]),sat=Math.max(a[i],a[i+1],a[i+2])-mn;a[i+3]=clamp((mn-120)/90,0,1)*255*(sat>90&&mn<120?0:1)}
    g.putImageData(d,0,0);src=c}
  {const[c,g]=canvas(src.width,src.height);g.drawImage(src,0,0);const a=g.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=0,y1=0;   // 빈 하늘 부분은 잘라내고 구름만
    for(let y=0;y<c.height;y+=3)for(let x=0;x<c.width;x+=3)if(a[(y*c.width+x)*4+3]>25){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    if(x1>x0&&y1>y0){x0=Math.max(0,x0-6);y0=Math.max(0,y0-6);x1=Math.min(c.width,x1+6);y1=Math.min(c.height,y1+6);const[t2,g2]=canvas(x1-x0,y1-y0);g2.drawImage(c,x0,y0,x1-x0,y1-y0,0,0,x1-x0,y1-y0);
      ph={...ph,w:(ph.w||.5)*(x1-x0)/c.width};src=t2}}
  const Z=LAY[0].h,ww=()=>(ph.w||.5)*VM,hh=()=>ww()*src.height/src.width;
  const wv=()=>{const[ux,uy]=vel(),v=(1+S.wind*1.6)*.006*S.mult*(RM?.5:1);return[ux*v,uy*v]};
  const T=unproj(W*(.3+.4*R_()),H*(.25+.3*R_()),Z)||[0,Z,Z],v0=wv(),cr2=crossing(T,[v0[0],v0[1],0],ww()*.25),lead=Math.min(cr2.a,90);   // 화면 끝에 살짝 걸친 채로 바로 들어오기 시작
  const S0=[T[0]-v0[0]*lead,T[1]-v0[1]*lead];let t=0,x=-9999,y=-9999,drift=[0,0],seen=false,end=lead+150;
  const place=()=>{const p=proj(S0[0]+drift[0],S0[1]+drift[1],Z);if(p){x=p.x;y=p.y}};place();
  return{upd(dt){t+=dt;const v=wv();drift[0]+=v[0]*dt;drift[1]+=v[1]*dt;place();const w=ww();
      const on=x>-w/2&&x<W+w/2&&y>-w/2&&y<H+w/2;if(on)seen=true;else if(seen&&end>t+.1)end=t;return t<end},
    draw(g){const w=ww(),h=hh();g.globalAlpha=Math.min(1,t)*clamp((end-t)/8,0,1);g.drawImage(src,x-w/2,y-h/2,w,h);g.globalAlpha=1}};
}
// 내려받기: Claude 미리보기 안에서는 downloads 기능으로, 그 밖(Live Server 등)에서는 일반 다운로드 링크로
/* 찍은 사진 다시 꾸미기: 처음 찍은 사진(base) 위에 펜·크레파스. 꾸민 선은 따로 저장해 두어서 나중에 다시 열면 그것까지 되돌릴 수 있음
   크레파스는 사진 속 구름(하얗고 채도 낮은 부분) 안에만 칠해짐. 찍을 때 구름 레이어 위치(lb)를 아는 사진은 다시 띄우는 구름에도 반영 */
const pe={on:false,ph:null,base:null,mask:null,strokes:[],cv:null,dirty:true,cur:null};
async function photoMask(im,ph){const[c,g]=canvas(1200,900);
  if(ph&&ph.mask){const m=await createImageBitmap(ph.mask);g.filter='blur(1px)';g.drawImage(m,0,0,1200,900);return c}   // 찍을 때 떠 둔 구름 모양 그대로
  // 예전 사진: 하늘은 넓게 부드럽게 변하는 바탕(그라데이션 + 은은한 빛)이고 구름은 그 위에 도드라진 덩어리.
  // → 하늘 밝기를 매끈한 곡면(3차 다항식)으로 맞추고, 그보다 확실히 밝은 곳 = 구름. 구름은 튀는 값이라 몇 번 빼고 다시 맞춤
  g.drawImage(im,0,0,1200,900);const d=g.getImageData(0,0,1200,900),a=d.data,L=new Float32Array(1200*900);
  for(let i=0,k=0;i<a.length;i+=4,k++)L[k]=.3*a[i]+.59*a[i+1]+.11*a[i+2];
  const terms=(u,v)=>[1,u,v,u*u,u*v,v*v,u*u*u,u*u*v,u*v*v,v*v*v],N=10,S2=6,smp=[];
  for(let y=0;y<900;y+=S2)for(let x=0;x<1200;x+=S2)smp.push([x/1200-.5,y/900-.5,L[y*1200+x]]);
  let coef=null,use=smp.map(()=>true);const fit=(u,v)=>{const t=terms(u,v);let z=0;for(let i=0;i<N;i++)z+=coef[i]*t[i];return z};
  for(let it=0;it<4;it++){const A=Array.from({length:N},()=>new Float64Array(N+1));
    smp.forEach(([u,v,l],n)=>{if(!use[n])return;const t=terms(u,v);for(let i=0;i<N;i++){for(let j=0;j<N;j++)A[i][j]+=t[i]*t[j];A[i][N]+=t[i]*l}});
    for(let i=0;i<N;i++){let m=i;for(let r=i+1;r<N;r++)if(Math.abs(A[r][i])>Math.abs(A[m][i]))m=r;[A[i],A[m]]=[A[m],A[i]];const pv=A[i][i]||1e-9;   // 가우스 소거
      for(let r=0;r<N;r++)if(r!==i){const f=A[r][i]/pv;for(let c=i;c<=N;c++)A[r][c]-=f*A[i][c]}}
    coef=A.map((row,i)=>row[N]/(row[i]||1e-9));
    smp.forEach(([u,v,l],n)=>{use[n]=l<fit(u,v)+(it?6:14)})}   // 하늘보다 밝은 점(구름)은 빼고 다시
  const bg=new Float32Array(1200*900);for(let y=0;y<900;y+=4)for(let x=0;x<1200;x+=4){const z=fit(x/1200-.5,y/900-.5);for(let yy=y;yy<y+4;yy++)for(let xx=x;xx<x+4;xx++)bg[yy*1200+xx]=z}
  for(let k=0;k<L.length;k++)a[k*4+3]=clamp((L[k]-bg[k]-9)/24,0,1)*255;
  g.putImageData(d,0,0);const[c2,g2]=canvas(1200,900);g2.filter='blur(1.5px)';g2.drawImage(c,0,0);return c2}
// 꾸민 사진에서 '꾸민 구름'만 다시 떠내기(예전 사진용): 낙서가 닿은 구름 덩어리 + 낙서
function photoCloudLayer(src,mask,strokes){const G=4,gw=300,gh=225;
  const[sm,sg]=canvas(gw,gh);sg.drawImage(mask,0,0,gw,gh);const A=sg.getImageData(0,0,gw,gh).data,on=i=>A[i*4+3]>60;
  const seen=new Uint8Array(gw*gh),q=[];const seed=(x,y)=>{const cx=x/G|0,cy=y/G|0;if(cx<0||cy<0||cx>=gw||cy>=gh)return;const k=cy*gw+cx;if(!seen[k]&&on(k)){seen[k]=1;q.push(k)}};
  for(const t of strokes)for(let i=0;i<t.p.length;i+=2)seed(t.p[i],t.p[i+1]);
  while(q.length){const k=q.pop(),x=k%gw,y=k/gw|0;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=gw||ny>=gh)continue;const n=ny*gw+nx;if(!seen[n]&&on(n)){seen[n]=1;q.push(n)}}}
  if(!seen.some(v=>v)){let a=1e9,b=1e9,e=-1,f=-1;for(const t of strokes)for(let i=0;i<t.p.length;i+=2){a=Math.min(a,t.p[i]);e=Math.max(e,t.p[i]);b=Math.min(b,t.p[i+1]);f=Math.max(f,t.p[i+1])}
    for(let y=Math.max(0,(b-60)/G|0);y<Math.min(gh,(f+60)/G);y++)for(let x=Math.max(0,(a-60)/G|0);x<Math.min(gw,(e+60)/G);x++)seen[y*gw+x]=1}
  const[M,mg]=canvas(1200,900);{const[mc,m2]=canvas(gw,gh),md=m2.createImageData(gw,gh);for(let i=0;i<gw*gh;i++)if(seen[i])md.data[i*4+3]=255;m2.putImageData(md,0,0);mg.drawImage(mc,0,0,1200,900)}
  mg.globalCompositeOperation='destination-in';mg.drawImage(mask,0,0);mg.globalCompositeOperation='source-over';   // 덩어리 안에서도 실제 구름 투명도 그대로
  mg.lineCap=mg.lineJoin='round';mg.strokeStyle='#000';for(const t of strokes){if(t.k==='c')continue;mg.lineWidth=t.w+3;pathOf(mg,t);mg.stroke()}
  const[c,g]=canvas(1200,900);g.drawImage(src,0,0);g.globalCompositeOperation='destination-in';g.drawImage(M,0,0);
  const d=g.getImageData(0,0,1200,900).data;let x0=1200,y0=900,x1=-1,y1=-1;for(let y=0;y<900;y+=2)for(let x=0;x<1200;x+=2)if(d[(y*1200+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0)return null;x0=Math.max(0,x0-4);y0=Math.max(0,y0-4);x1=Math.min(1200,x1+6);y1=Math.min(900,y1+6);
  const[o,og]=canvas(x1-x0,y1-y0);og.drawImage(c,-x0,-y0);return{c:o,box:[x0,y0,x1,y1]}}
async function openEdit(ph){const base=await createImageBitmap(ph.base||ph.img),mask=await photoMask(base,ph);
  Object.assign(pe,{on:true,ph,base,mask,strokes:JSON.parse(JSON.stringify(ph.edits||[])),dirty:true,cur:null});
  closePhoto();$('pe').classList.add('open');document.body.classList.add('pedit');
  $('penShot').hidden=$('penDone').hidden=true;$('peSave').hidden=$('peCancel').hidden=false;penCursor();peDraw();
  toast('다시 꾸며 보세요 · 크레파스는 구름 안에만 칠해져요')}
function peRender(g){g.drawImage(pe.base,0,0,1200,900);if(pe.dirty){pe.cv=crayonLayer(pe.strokes,1200,900,1,pe.mask);pe.dirty=false}
  drawCrayon(g,pe.cv,0,0,1200,900);penLines(g,pe.strokes)}
function peDraw(){const g=$('peC').getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,1200,900);peRender(g)}
function closeEdit(reopen){pe.on=false;$('pe').classList.remove('open');document.body.classList.remove('pedit');$('penShot').hidden=$('penDone').hidden=false;$('peSave').hidden=$('peCancel').hidden=true;
  togglePP(false);const ph=pe.ph;pe.base=pe.mask=pe.cv=null;if(reopen&&ph)openPhoto(ph)}
{const C=$('peC'),pt=e=>{const r=C.getBoundingClientRect();return[(e.clientX-r.left)*1200/r.width,(e.clientY-r.top)*900/r.height,1200/r.width]};
  C.addEventListener('pointerdown',e=>{if(!pe.on)return;C.setPointerCapture(e.pointerId);const[x,y,k]=pt(e);pe.cur={c:penCol,w:penW*k,k:penK,a:penA,p:[x,y]};pe.strokes.push(pe.cur);if(penK==='c')pe.dirty=true;peDraw()});
  C.addEventListener('pointermove',e=>{if(!pe.cur)return;const[x,y,k]=pt(e),q=pe.cur.p,n=q.length;if(Math.hypot(x-q[n-2],y-q[n-1])>1.5*k){q.push(x,y);if(pe.cur.k==='c')pe.dirty=true;peDraw()}});
  const up=()=>{pe.cur=null};C.addEventListener('pointerup',up);C.addEventListener('pointercancel',up);
  C.addEventListener('wheel',e=>{e.preventDefault();const st=Math.max(1,Math.round(penW*.15));penW=clamp(penW+(e.deltaY<0?st:-st),1,penK==='c'?90:60);sizeLabel();penCursor()},{passive:false})}
$('peCancel').addEventListener('click',()=>closeEdit(true));
$('peSave').addEventListener('click',async()=>{const ph=pe.ph;if(!ph)return;$('peSave').disabled=true;
  try{const[c,g]=canvas(1200,900);peRender(g);
    if(!ph.base)ph.base=ph.img;ph.img=await toBlob(c,'image/jpeg',.92);ph.edits=pe.strokes;
    if(ph.lb&&(ph.layerBase||ph.layer)){if(!ph.layerBase)ph.layerBase=ph.layer;   // 다시 띄우는 구름에도 같은 꾸밈을
      const lb=await createImageBitmap(ph.layerBase),[L,gl]=canvas(lb.width,lb.height),[M,gm]=canvas(lb.width,lb.height),k=lb.width/ph.lb[2];
      gl.drawImage(lb,0,0);gm.drawImage(lb,0,0);
      const st=pe.strokes.map(s=>({...s,w:s.w*k,p:s.p.map((v,i)=>(v-ph.lb[i%2])*k)})),cv=crayonLayer(st,lb.width,lb.height,1,M);
      drawCrayon(gl,cv,0,0,lb.width,lb.height);penLines(gl,st);
      ph.layer=await toBlob(L,'image/webp',.92)||await toBlob(L,'image/png')}
    else if(pe.strokes.length){const pl=photoCloudLayer(c,pe.mask,pe.strokes);   // 예전 사진: 꾸민 사진에서 꾸민 구름을 다시 떠냄
      if(pl){ph.layer=await toBlob(pl.c,'image/webp',.92)||await toBlob(pl.c,'image/png');ph.w=clamp((pl.box[2]-pl.box[0])/1200*.8*innerWidth/VM,.12,.9)}}
    const u=thumbURL.get(ph.id);if(u)URL.revokeObjectURL(u);thumbURL.delete(ph.id);
    if(albumOK)await photoDB.put(ph).catch(()=>{});renderDex();closeEdit(true);toast('다시 꾸민 사진을 저장했어요')}
  finally{$('peSave').disabled=false}});
document.addEventListener('keydown',e=>{if(pe.on&&e.key==='Escape'&&!$('pp').classList.contains('open'))closeEdit(true)});
/* 구름 사진 보기: 인화한 즉석 사진처럼 크게. 위쪽 여백에 [구름 띄우기·이름 바꾸기·내려받기·지우기] */
let pvPh=null;const pvEl=$('pv');
function openPhoto(ph){pvPh=ph;const d=new Date(ph.id);
  $('pvimg').src=photoURL(ph);$('pvt').value=ph.title||'';$('pvt').readOnly=true;
  $('pvd').textContent=`${d.getFullYear()}. ${d.getMonth()+1}. ${d.getDate()}  ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`;
  $('pvbar').classList.remove('asking');const i=album.indexOf(ph);
  pvEl.querySelector('.prev').hidden=i>=album.length-1;pvEl.querySelector('.next').hidden=i<=0;   // 사진첩은 최근 것부터 보여서 '다음' = 더 예전 사진
  const f=$('pvf');f.style.animation='none';f.offsetWidth;f.style.animation='';pvEl.classList.add('open')}
function closePhoto(){saveTitle();pvEl.classList.remove('open');pvPh=null}
function saveTitle(){const t=$('pvt');if(!pvPh||t.readOnly)return;t.readOnly=true;const v=t.value.trim().slice(0,30);if(v!==(pvPh.title||'')){pvPh.title=v;if(albumOK)photoDB.put(pvPh).catch(()=>{});renderDex()}}
pvEl.addEventListener('click',e=>{e.stopPropagation();const a=e.target.closest('[data-a]')?.dataset.a;if(!a||!pvPh)return;const ph=pvPh;
  if(a==='close')closePhoto();
  else if(a==='cloud'){closePhoto();openDex(false);mkPhotoCloud(ph).then(x=>{actors.unshift(x);toast(`${ph.title?`'${ph.title}'`:'그'} 구름이 다시 하늘로 흘러와요`)})}
  else if(a==='redo')openEdit(ph);
  else if(a==='edit'){const t=$('pvt');if(t.readOnly){t.readOnly=false;t.focus();t.select()}else saveTitle()}
  else if(a==='dl')downloadPhoto(ph);
  else if(a==='del')$('pvbar').classList.add('asking');
  else if(a==='delno')$('pvbar').classList.remove('asking');
  else if(a==='delyes'){album=album.filter(d=>d.id!==ph.id);thumbURL.delete(ph.id);if(albumOK)photoDB.del(ph.id).catch(()=>{});closePhoto();renderDex();toast('사진을 지웠어요')}
  else if(a==='prev'||a==='next'){saveTitle();const i=album.indexOf(ph),j=i+(a==='prev'?1:-1);if(album[j])openPhoto(album[j])}});
$('pvt').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveTitle()}else if(e.key==='Escape'){e.stopPropagation();$('pvt').value=pvPh?.title||'';$('pvt').readOnly=true}});
$('pvt').addEventListener('blur',()=>setTimeout(saveTitle,150));
$('pvt').addEventListener('dblclick',()=>{const t=$('pvt');if(t.readOnly){t.readOnly=false;t.select()}});
document.addEventListener('keydown',e=>{if(!pvEl.classList.contains('open')||!$('pvt').readOnly)return;
  if(e.key==='Escape')closePhoto();else if(e.key==='ArrowLeft')pvEl.querySelector('.prev').hidden||pvEl.querySelector('.prev').click();else if(e.key==='ArrowRight')pvEl.querySelector('.next').hidden||pvEl.querySelector('.next').click()});
async function downloadPhoto(p){const d=new Date(p.id),name=`${p.title?p.title.replace(/[\\/:*?"<>|]/g,'')+'-':''}구름사진-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}-${String(d.getHours()).padStart(2,'0')}${String(d.getMinutes()).padStart(2,'0')}.jpg`;
  let data=p.img;try{data=await framedPhoto(p)}catch(e){}   // 화면에서 보는 것처럼 사진 테두리·제목·날짜까지 넣어서
  const dl=window.claude?.use?await window.claude.use('downloads').catch(()=>null):null;
  if(dl){try{await dl.save({filename:name,data})}catch(e){if(e?.code&&e.code!=='declined')toast('여기서는 사진을 내려받을 수 없어요')}return}
  downloadLink(data,name)}
function downloadLink(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),4000)}
// 인화 사진 모양으로 합치기: 사진 둘레 테두리 + 아래 여백 가운데 제목, 오른쪽 날짜 (사진 보기 화면과 같은 비율·색·글꼴)
async function framedPhoto(p){
  const im=await createImageBitmap(p.img),pw=im.width,ph=im.height,k=pw/528;   // 화면 테두리(사진 폭 528px 기준)를 사진 크기에 맞춰 키움
  const pad=Math.round(16*k),cap=Math.round(54*k),W2=pw+pad*2,H2=ph+pad+cap;
  try{await Promise.all([document.fonts.load(`${Math.round(21*k)}px Jua`),document.fonts.load(`${Math.round(14*k)}px Jua`)])}catch(e){}
  const[c,g]=canvas(W2,H2);g.fillStyle='#f2f1ee';g.fillRect(0,0,W2,H2);g.drawImage(im,pad,pad,pw,ph);
  g.strokeStyle='rgba(0,0,0,.08)';g.lineWidth=Math.max(1,k*.5);g.strokeRect(pad,pad,pw,ph);
  const d=new Date(p.id),cy=pad+ph+cap*.52,ff="Jua,'Gowun Dodum',sans-serif";g.textBaseline='middle';
  if(p.title){g.fillStyle='#5a554f';g.font=`${Math.round(21*k)}px ${ff}`;g.textAlign='center';g.fillText(p.title,W2/2,cy)}
  g.fillStyle='#9a958d';g.font=`${Math.round(14*k)}px ${ff}`;g.textAlign='right';
  g.fillText(`${d.getFullYear()}. ${d.getMonth()+1}. ${d.getDate()}  ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`,W2-pad-Math.round(4*k),cy+Math.round(2*k));
  return await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(),'image/jpeg',.93))}

/* --- 이스터에그: 일어나면 기록, 도감에서 확률과 장면을 보여줌 --- */
const EGGS=[   // 하늘 도감 순서(풍선→종이비행기→연→별똥별·밤하늘→비행기→열기구→UFO)대로
  {id:'balloonpop',name:'펑! 터진 풍선',cat:'act',pct:()=>null,when:'풍선에게 무언가 해 보세요',
    play:()=>{const b=mkBalloon();actors.push(b);setTimeout(()=>b.popNow(),3200)},
    icon:g=>{g.strokeStyle='rgba(70,70,70,.6)';g.lineWidth=1.2;g.beginPath();g.moveTo(60,40);for(let i=1;i<=10;i++){const t=i/10;g.lineTo(60+Math.sin(t*5)*5*t,40+t*42)}g.stroke();
      const[h,sa,l]=BCOL[0];g.fillStyle=`hsl(${h},${sa}%,${l}%)`;for(const[x,y,a]of[[40,22,.4],[80,20,-.6],[34,44,1.2],[86,42,2],[60,12,.1]]){g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(-6,-2);g.quadraticCurveTo(0,-6,6,-1);g.lineTo(2,4);g.closePath();g.fill();g.restore()}
      g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=2;g.beginPath();g.arc(60,30,16,0,7);g.stroke()}},
  {id:'paperfall',name:'추락하는 종이비행기',pct:()=>30,when:'종이비행기가 날 때',play:()=>actors.push(mkPaper({fall:true})),
    icon:g=>{paper(g,64,54,58,1.4);g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=2;for(const[a,b]of[[50,8],[62,4],[74,10]]){g.beginPath();g.moveTo(a,b);g.lineTo(a,b+14);g.stroke()}}},
  {id:'kitecut',name:'끊어진 연',pct:()=>25,when:'연이 떠 있을 때',play:()=>actors.push(mkKite({brk:true})),
    icon:g=>{kite(g,66,30,32,.6,1.2,null,null);g.strokeStyle='rgba(60,60,60,.5)';g.lineWidth=1;g.beginPath();g.moveTo(14,88);g.quadraticCurveTo(22,72,20,62);g.stroke()}},
  {id:'quickstar',name:'순발력 천재!',cat:'act',pct:()=>null,when:'별똥별이 떨어지는 그 순간…',play:()=>actors.push(mkStars()),
    icon:g=>{streak(g,84,58,.6,62,1);g.globalCompositeOperation='lighter';const gr=g.createRadialGradient(84,58,0,84,58,18);gr.addColorStop(0,'rgba(255,250,215,.9)');gr.addColorStop(1,'rgba(255,250,215,0)');g.fillStyle=gr;g.fillRect(60,34,48,48);
      g.fillStyle='#fff6c8';for(let i=0;i<8;i++){const a=i/8*6.283;g.beginPath();g.arc(84+Math.cos(a)*14,58+Math.sin(a)*14,1.6,0,7);g.fill()}g.globalCompositeOperation='source-over'}},
  {id:'pickstar',name:'별도 따줄게!',cat:'act',pct:()=>null,when:'밤하늘에 떠 있는 별을…',play:()=>actors.push(sparkFx(W*(.3+.4*Math.random()),H*.25,'#fffbe0')),
    icon:g=>{g.fillStyle='#fff6c8';g.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?7:17;i?g.lineTo(60+Math.cos(a)*rr,40+Math.sin(a)*rr):g.moveTo(60+Math.cos(a)*rr,40+Math.sin(a)*rr)}g.closePath();g.fill();
      g.fillStyle='rgba(255,246,200,.8)';for(const[x,y]of[[34,24],[88,22],[30,58],[92,60],[60,74]]){g.beginPath();g.arc(x,y,2,0,7);g.fill()}}},
  {id:'heartcon',name:'하트 비행운',pct:()=>Math.round(HEART_TRAIL_CHANCE*100),when:'비행기가 지나갈 때',play:()=>actors.push(mkJet({heart:true})),
    icon:g=>{const T=[48,64],A=[4,88],B=[106,30],rot=.08,sc=1.05;   // 화면 속 하트처럼: 비행기는 곧게 가고, 비행운 한 점(아래 꼭짓점)에서 작은 하트가 피어남
      g.lineCap='round';g.lineJoin='round';g.lineWidth=1.8;
      const ln=(a,b,al0,al1)=>{const gr=g.createLinearGradient(a[0],a[1],b[0],b[1]);gr.addColorStop(0,`rgba(255,255,255,${al0})`);gr.addColorStop(1,`rgba(255,255,255,${al1})`);g.strokeStyle=gr;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()};
      ln(A,T,.15,.75);ln(T,B,.85,.95);   // 먼저 생긴 쪽(왼쪽 아래)이 더 옅게 흩어짐
      g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=2;g.beginPath();
      for(let i=0;i<=60;i++){const a=Math.PI+i/60*6.283;let hx=16*Math.sin(a)**3,hy=13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a);
        hx*=hx<0?.93:1.07;hy+=.8*Math.sin(3*a+1)+.4*Math.sin(5*a-1);hy+=17;const x=hx*Math.cos(rot)-hy*Math.sin(rot),y=hx*Math.sin(rot)+hy*Math.cos(rot);
        i?g.lineTo(T[0]+x*sc,T[1]-y*sc):g.moveTo(T[0]+x*sc,T[1]-y*sc)}g.stroke();
      jet(g,B[0],B[1],22,Math.atan2(B[1]-A[1],B[0]-A[0]),0)}},
  {id:'flee',name:'아슬아슬 나비',cat:'cond',pct:()=>null,when:'나비가 날고 있을 때 작은 새가 온다면…',
    play:()=>{actors.push(mkButterfly());setTimeout(()=>actors.push(mkSparrow()),2500)},
    icon:g=>{g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=1.6;g.setLineDash([3,4]);g.beginPath();g.moveTo(30,70);g.bezierCurveTo(50,40,62,74,80,42);g.stroke();g.setLineDash([]);   // 지그재그 도망 길
      butterfly(g,84,36,40,1,.4,30);bird(g,30,66,30,-.7,1.57,'#3a332e');
      g.fillStyle='#fff';g.font='bold 16px system-ui,sans-serif';g.textAlign='center';g.fillText('?',22,52)}},
  {id:'flag',name:'태극기 열기구',pct:()=>10,when:'열기구가 나타날 때',play:()=>actors.push(mkHotair({flag:true})),
    icon:g=>hotair(g,60,30,20,0,36,null,true)},
  {id:'abduct',name:'너, 납치된 거야',cat:'cond',pct:()=>null,when:'UFO가 나타났을 때 하늘에 누군가 있다면…',
    play:()=>{const k=R_()*3|0;   // 민들레 홀씨·작은 새·풍선 중 하나(같은 확률). 작은 새는 금방 지나가서 UFO가 먼저 오고 새가 뒤따라옴
      if(k===1){actors.push(mkUfo());setTimeout(()=>actors.push(mkSparrow()),2000)}
      else{actors.push(k?mkBalloon():mkSeeds());setTimeout(()=>actors.push(mkUfo()),1200)}},
    icon:g=>{g.fillStyle='rgba(215,250,255,.55)';g.beginPath();g.moveTo(54,30);g.lineTo(66,30);g.lineTo(78,86);g.lineTo(42,86);g.closePath();g.fill();
      g.fillStyle='rgba(255,255,255,.95)';g.font='bold 26px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('?',60,62);ufo(g,60,26,60,.3)}},
  {id:'beamme',name:'UFO 납치',pct:()=>Math.round(UFO_BEAM_ME_CHANCE*100),when:'UFO가 나타날 때(하늘이 비어 있으면)',
    play:()=>actors.push(mkUfo({abd:true,noTarget:true})),
    icon:g=>{const gr=g.createLinearGradient(0,30,0,90);gr.addColorStop(0,'rgba(215,250,255,.6)');gr.addColorStop(1,'rgba(215,250,255,.2)');g.fillStyle=gr;
      g.beginPath();g.moveTo(54,30);g.lineTo(66,30);g.lineTo(112,90);g.lineTo(8,90);g.closePath();g.fill();ufo(g,60,24,60,.3)}}
];
let eggs=new Set(store.get('eggs',[]));
function egg(id){if(eggs.has(id))return;eggs.add(id);store.set('eggs',[...eggs]);
  const e=EGGS.find(x=>x.id===id);toast(`이스터에그 발견! · ${e.name}`);sfx('unlock',null,syn.unlock,.7)}

/* --- 켜둔 시간 세기와 등장 예약 --- */
let watch=+store.get('watch',0)||0,nextAt=watch+360+R_()*120,nextShape=watch+SHAPE_CLOUD_EVERY,nextSeason=watch+300;
// 한 번 열린 항목은 기록해 둠(열리는 순서·시간을 바꿔도 다시 잠기지 않게)
const OLD_MIN={seed:3,sparrow:6,balloon:10,flock:15,paper:20,bubble:25,kite:30,star:35,jet:40,butterfly:45,geese:50,hotair:60,ufo:120};
const got=new Set(store.get('got',null)??Object.keys(OLD_MIN).filter(id=>watch>=OLD_MIN[id]*60));
store.set('got',[...got]);
// ★ 테스트용: true면 도감 3개 탭이 전부 열려요(기록은 안 남음). 배포 전에 false로!
const DEX_TEST=false;
/* 밤 친구들(별똥별·반딧불이·오로라): 카드를 눌러 켜 두면 밤마다 계속 나옴, 다시 누르면 꺼짐 */
let nextShoot=0;
const isNight=()=>P.star>.5,isEve=()=>clamp(Math.max(P.star,P.tint[3]*3),0,1)>.45;
function setNight(id,on){on?nightOn.add(id):nightOn.delete(id);if(!on&&id==='firefly')for(const a of actors)if(a.fly)a.stop();store.set('nightOn',[...nightOn]);nightTick()}
function nightTick(){
  if(nightOn.has('aurora')&&isNight()&&!actors.some(a=>a.nightAur))actors.push(Object.assign(mkAurora({hold:()=>nightOn.has('aurora')&&P.star>.3}),{nightAur:1}));
  if(nightOn.has('firefly')&&isNight()&&!actors.some(a=>a.nightFly))actors.push(Object.assign(mkFireflies(),{nightFly:1}));
  if(nightOn.has('star')&&isNight()&&watch>=nextShoot){nextShoot=watch+6+R_()*10|0;actors.push(mkStars())}   // 6~16초마다 별똥별
}
const isOpen=d=>DEX_TEST||got.has(d.id)||watch>=d.min*60;
const canShow=d=>!d.when||d.when();
function spawn(d){actors.push(d.make())}
function fmtTime(sec){const h=sec/3600|0,m=(sec%3600)/60|0;return h?`${h}시간 ${m}분`:`${m}분`}
const toastEl=$('toast');let toastT;
function toast(t){toastEl.textContent=t;toastEl.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove('show'),4500)}
setInterval(()=>{
  if(document.hidden)return;
  const before=watch;watch++;
  if(watch%10===0)store.set('watch',watch);
  for(const d of DEX)if(!got.has(d.id)&&watch>=d.min*60){got.add(d.id);store.set('got',[...got]);toast(`도감이 열렸어요 · ${d.name}`);sfx('unlock',null,syn.unlock,.6);if(canShow(d))spawn(d)}
  if(watch>=nextAt){
    nextAt=watch+360+R_()*120;
    const pool=DEX.filter(d=>isOpen(d)&&canShow(d));
    if(pool.length){let r=R_()*pool.reduce((s,d)=>s+(d.w??1),0);for(const d of pool){r-=d.w??1;if(r<=0){spawn(d);break}}}
  }
  if(watch%60===0)checkScenes();
  if(watch%60===0)applyScene();
  nightTick();   // 밤 친구들(켜 둔 것) 계속 띄우기   // 계절·설정 맞추기 + 아주 드물게(밤 4시간에 한 번꼴) 오로라가 저절로
  if(watch>=nextShape){nextShape=watch+SHAPE_CLOUD_EVERY;            // 모양 구름: 아직 못 모은 걸 더 자주
    const left=SHAPES.filter(s=>!shapeClouds.has(s.id)),pool=left.length&&R_()<.7?left:SHAPES;actors.unshift(mkShapeCloud(pool[R_()*pool.length|0].id))}
  if(dexEl.classList.contains('open')&&watch%5===0)renderDex();
},1000);

/* --- 도감 화면 --- */
const dexEl=$('dex');
let dexTab='sky';
const iconCache={};
function card(kind,id,open,name,status,draw,dark){
  const b=document.createElement('button');b.className='entry'+(dark?' dark':'');b.dataset.kind=kind;b.dataset.id=id;b.disabled=!open;
  const c=document.createElement('canvas');c.width=120;c.height=90;const g=c.getContext('2d');draw(g,open);
  if(!open){g.globalCompositeOperation='source-atop';g.fillStyle=dark?'#000':'#1b2230';g.fillRect(0,0,120,90)}
  const nm=document.createElement('b');nm.textContent=open?name:'???';const st=document.createElement('small');st.textContent=status;
  b.append(c,nm,st);return b;
}
// 도감 안내: 탭마다 처음 열 때 한 번만 위쪽에 보여 주고, ×를 누르면 다시 안 나옴
const DEX_TIPS={
  sky:['하늘 친구들','화면을 켜 둔 시간이 쌓이면 하나씩 열려요. 열린 친구는 가끔 하늘에 저절로 나타나고, 카드를 누르면 바로 불러올 수 있어요.'],
  cloud:['구름','가끔 동물이나 하트·별 모양 구름이 지나가요. 지나갈 때 눌러야 모여요. 펜으로 꾸며 찍은 사진도 여기 모이고, 누르면 그 구름이 다시 떠요.'],
  scene:['풍경','날씨·계절은 처음엔 자동(지금 실제 날씨·계절)이에요. 카드를 누르면 켜지고, 켜진 카드를 다시 누르면 꺼져요. 지역 카드의 \'실제 날씨 적용\'을 누르면 다시 자동으로 돌아가요. 하늘빛은 켜면 시간대도 그 하늘에 맞춰 바뀌어요.'],
  egg:['이스터에그','숨겨진 행동은 직접 해 봐야, 숨겨진 우연은 가끔 확률로, 숨겨진 조건은 조건이 맞으면 꼭 일어나요. 한 번 보면 기록되고, 그다음부터는 눌러서 다시 볼 수 있어요.']};
let tipsSeen=new Set(store.get('tipsSeen',[]));
function showTip(){const t=DEX_TIPS[dexTab],on=t&&!tipsSeen.has(dexTab);$('dexTip').hidden=!on;if(on){$('dexTipT').textContent=t[0];$('dexTipB').textContent=t[1]}}
$('dexTipX').addEventListener('click',e=>{e.stopPropagation();tipsSeen.add(dexTab);store.set('tipsSeen',[...tipsSeen]);$('dexTip').hidden=true});
// 누른 카드 바로 아래 줄에 짧은 안내(예: '별똥별은 밤에만 나타나요')
function hintAt(card,text){const grid=$('grid');grid.querySelector('.hint')?.remove();
  let last=card;for(let n=card.nextElementSibling;n&&n.classList.contains('entry')&&n.offsetTop===card.offsetTop;n=n.nextElementSibling)last=n;   // 같은 줄의 마지막 카드 뒤에 끼움
  const h=document.createElement('p');h.className='hint';h.textContent=text;last.after(h);h.scrollIntoView({block:'nearest',behavior:'smooth'})}   // 아래에 가려 있으면 보이게 살짝 스크롤
const NIGHT_SEC='밤 친구들 · 켜 두면 밤마다 계속 나와요';let nightWarnT=0;
function nightWarn(d){const el=$('nightSec');if(!el)return;el.textContent=`밤 친구들 · ${d.cond} 볼 수 있어요!`;el.classList.remove('warn');void el.offsetWidth;el.classList.add('warn');   // 제목 줄이 잠깐 바뀌었다 돌아옴
  clearTimeout(nightWarnT);nightWarnT=setTimeout(()=>{const e2=$('nightSec');if(e2){e2.textContent=NIGHT_SEC;e2.classList.remove('warn')}},2600)}
function renderDex(){
  showTip();
  for(const t of $('dexTabs').children)t.setAttribute('aria-pressed',t.dataset.tab===dexTab);
  const grid=$('grid');grid.innerHTML='';
  if(dexTab==='sky'){
    $('dexSum').textContent=`${DEX.filter(isOpen).length} / ${DEX.length} · 함께 본 시간 ${fmtTime(watch)}`;
    const left=d=>`${Math.ceil((d.min*60-watch)/60)}분 남았어요`;
    for(const d of DEX.filter(d=>!d.night)){const open=isOpen(d);
      grid.append(card('sky',d.id,open,d.name,open?'눌러서 부르기':left(d),g=>d.icon(g),d.dark))}
    const sec=document.createElement('p');sec.className='sec';sec.id='nightSec';sec.textContent=NIGHT_SEC;grid.append(sec);
    for(const d of DEX.filter(d=>d.night)){const open=isOpen(d),on=nightOn.has(d.id);
      const c=card('sky',d.id,open,d.name,open?(on?'켜져 있어요 · 누르면 꺼져요':canShow(d)?'눌러서 켜기':`${d.cond} 켤 수 있어요`):`${left(d)} · ${d.cond}`,g=>d.icon(g),d.dark);if(on)c.classList.add('sel');grid.append(c)}
  }else if(dexTab==='cloud'){
    $('dexSum').textContent=`${shapeClouds.size} / ${SHAPES.length} · 다음 모양 구름까지 ${Math.max(1,Math.ceil((nextShape-watch)/60))}분`;
    for(const sh of SHAPES){const open=DEX_TEST||shapeClouds.has(sh.id);
      grid.append(card('cloud',sh.id,open,sh.name,open?'눌러서 띄우기':'하늘에 나타나면 눌러서 모으기',g=>{
        if(open){let im=iconCache[sh.id];if(!im){im=new Image();im.src=shapeSprite(sh.id).toDataURL();iconCache[sh.id]=im}   // 캔버스로 두면 브라우저가 메모리 정리하며 비워 버릴 수 있어서 그림으로 보관
          const dr=()=>g.drawImage(im,15,0,90,90);im.complete&&im.naturalWidth?dr():im.addEventListener('load',dr,{once:true})}
        else{g.save();g.translate(17,2);g.scale(.86,.86);g.fillStyle='#fff';g.fill(shapePath(sh.id));g.restore()}}))}
    const sec=document.createElement('p');sec.className='sec';sec.textContent=`구름 사진첩 ${album.length} / ${ALBUM_MAX}`;grid.append(sec);
    if(!album.length){const p=document.createElement('p');p.className='sec';p.style.opacity=.6;p.textContent='아래 \'펜\'을 눌러 구름을 꾸미고 \'찰칵\' 해 보세요.';grid.append(p)}
    album.slice().reverse().forEach(ph=>{const d=new Date(ph.id),date=`${d.getMonth()+1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`;
      const c=card('photo',ph.id,true,ph.title||'제목 없음',date,g=>{const im=new Image();im.onload=()=>{const k=Math.max(120/im.width,90/im.height);g.drawImage(im,(120-im.width*k)/2,(90-im.height*k)/2,im.width*k,im.height*k)};im.src=photoURL(ph)});
      c.title='눌러서 사진 크게 보기';
      grid.append(c)});
  }else if(dexTab==='scene'){
    $('dexSum').textContent=`${SCENES.filter(x=>scenes.has(x.id)||x.always||x.grp!=='하늘빛').length} / ${SCENES.length} · 지금 계절: ${{spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'}[season()]}`;
    for(const gname of['날씨','계절','하늘빛']){const sec=document.createElement('p');sec.className='sec';sec.textContent=gname;grid.append(sec);
      for(const sc of SCENES.filter(x=>x.grp===gname)){const open=DEX_TEST||scenes.has(sc.id)||sc.always||sc.grp!=='하늘빛';   // 날씨·계절은 처음부터 열려 있음
        const isW=sc.grp==='날씨',isL=sc.grp==='하늘빛',slot=isL?S.sceneL:isW?S.sceneW:S.sceneS,auto=!isL&&slot==='auto'&&(isW?effW():effS())===sc.id,fixed=slot===sc.id;
        const c=card('scene',sc.id,open,sc.name,isL?(fixed?'켜져 있어요 · 누르면 꺼져요':open?'눌러서 켜기':sc.when):auto?(isW?'자동 · 지금 실제 날씨':'자동 · 지금 계절'):fixed?'켜져 있어요 · 누르면 꺼져요':open?'눌러서 켜기':sc.when,g=>sc.icon(g));if(auto||fixed)c.classList.add('sel');grid.append(c)}}
  }else{
    $('dexSum').textContent=`${eggs.size} / ${EGGS.length} 발견`;
    for(const[cat,title,sub]of[['act','숨겨진 행동','내가 직접 해 보면'],['luck','숨겨진 우연','가끔 확률로 일어나요'],['cond','숨겨진 조건','조건이 맞으면 꼭 일어나요']]){   // 이스터에그 세 갈래
      const sec=document.createElement('p');sec.className='sec';sec.textContent=`${title} · ${sub}`;grid.append(sec);
      for(const e of EGGS.filter(e=>(e.cat||'luck')===cat)){const open=DEX_TEST||eggs.has(e.id);
        const pc=cat==='luck'?`확률 ${e.pct()}%`:title;
        grid.append(card('egg',e.id,open,e.name,open?`${pc} · 눌러서 다시 보기`:`${pc} · ${e.when}`,g=>e.icon(g)))}}
  }
}
function openDex(on){dexEl.classList.toggle('open',on);$('dexBtn').classList.toggle('on',on);$('dexBtn').setAttribute('aria-expanded',on);if(on){openSheet(false);renderDex()}}
$('dexBtn').addEventListener('click',e=>{e.stopPropagation();openDex(!dexEl.classList.contains('open'))});
$('dexClose').addEventListener('click',()=>openDex(false));
dexEl.addEventListener('click',e=>{
  e.stopPropagation();
  const tab=e.target.closest('#dexTabs button');if(tab){dexTab=tab.dataset.tab;renderDex();return}
  const b=e.target.closest('.entry');if(!b||b.disabled)return;const id=b.dataset.id;
  if(b.dataset.kind==='scene'){pickScene(id);renderDex();return}
  if(b.dataset.kind==='photo'){const ph=album.find(d=>String(d.id)===id);if(ph)openPhoto(ph);return}   // 사진을 누르면 인화한 사진처럼 크게
  if(b.dataset.kind==='cloud'){actors.unshift(mkShapeCloud(id,{enter:true}));openDex(false);return}
  if(b.dataset.kind==='egg'){EGGS.find(x=>x.id===id).play();openDex(false);return}
  const d=DEX.find(x=>x.id===id);
  if(d.night){const on=!nightOn.has(id);   // 밤 친구는 켜고 끄기(밤이 아닐 땐 켜지지 않음 — 끄기는 언제든)
    if(on&&!canShow(d)){nightWarn(d);return}
    setNight(id,on);renderDex();toast(on?`${d.name} 켜짐 · 밤마다 계속 나와요`:`${d.name} 꺼짐`);return}
  if(!canShow(d)){const c=d.name.charCodeAt(d.name.length-1),jo=c>=0xAC00&&c<=0xD7A3&&(c-0xAC00)%28?'은':'는';hintAt(b,`${d.name}${jo} ${d.cond} 나타나요.`);return}
  spawn(d);openDex(false);
});
$('adj').addEventListener('click',()=>openDex(false));

// 8초 동안 아무 입력이 없으면 버튼과 카드가 사라지고, 마우스를 움직이거나 탭하면 다시 나타남
let idleT;
function wake(){document.body.classList.remove('idle');clearTimeout(idleT);idleT=setTimeout(()=>{if(!penOn&&!pe.on&&!pvEl.classList.contains('open')&&!sheet.classList.contains('open')&&!placeBox.classList.contains('open')&&!$('dex').classList.contains('open')&&document.activeElement?.tagName!=='INPUT')document.body.classList.add('idle')},8000)}
for(const ev of['mousemove','pointerdown','keydown','touchstart'])addEventListener(ev,wake,{passive:true});
wake();

addEventListener('resize',resize);
// 오래 켜두면 브라우저가 캔버스 메모리를 비웠다가 되살릴 수 있음(context lost). 되살아나면 구름 그림까지 새로 만듦
for(const c of[sky,cl])c.addEventListener('contextrestored',()=>{for(const k in TEX)delete TEX[k];for(const k in texReady)texReady[k]=null;resize();populate()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resize()});
makeStars();tree();resize();sync();info();setTimeout(applyScene,0);if(!restoreSky())populate();   // 다시 켜도 아까 보던 그 하늘
setInterval(adjust,1500);
setInterval(drawSky,30000);
setInterval(()=>{if(S.live)load()},15*60*1000);
load(true);
requestAnimationFrame(frame);
}
