/* 구름멍 — 구름 그림(질감·시드·특이한 구름) · 구름 층과 움직임 · 지역별 하늘 기억 */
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
    // 3) 명암: 햇빛은 왼쪽 위에서. 위는 밝게, 아래는 회청색 그늘(빛 개선 '중간 세기')
    g.globalCompositeOperation='source-atop';
    const bg=g.createLinearGradient(0,Y(minY),0,Y(maxY)),sd=o.shade??1;
    bg.addColorStop(0,'rgba(255,253,246,.25)');bg.addColorStop(.48,'rgba(255,255,255,0)');
    bg.addColorStop(.8,`rgba(120,132,160,${.2*sd})`);bg.addColorStop(1,`rgba(88,100,130,${.4*sd})`);
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    const dg=g.createLinearGradient(0,0,w,h);dg.addColorStop(0,'rgba(255,252,240,.08)');dg.addColorStop(.55,'rgba(255,255,255,0)');dg.addColorStop(1,`rgba(96,108,138,${.08*sd})`);
    g.fillStyle=dg;g.fillRect(0,0,w,h);
    // 4) 뭉게뭉게 결: 덩어리마다 '왼쪽 위 밝은 볼록 + 오른쪽 아래 그늘'을 겹쳐 입체감
    const thick=pts.filter(p=>p[2]>3);
    const lobe=(x,y,r)=>{let gr=g.createRadialGradient(X(x)+r*.35,Y(y)+r*.6,r*.2,X(x)+r*.35,Y(y)+r*.6,r*1.1);
        gr.addColorStop(0,`rgba(100,112,142,${.15*sd})`);gr.addColorStop(1,'rgba(100,112,142,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);
        gr=g.createRadialGradient(X(x)-r*.25,Y(y)-r*.3,0,X(x)-r*.25,Y(y)-r*.3,r*.85);gr.addColorStop(0,'rgba(255,254,246,.26)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)};
    for(let i=0;i<Math.min(33,thick.length/4);i++){const[x,y,d]=thick[R()*thick.length|0];lobe(x,y,Math.min(d,11)*u*(.75+.55*R()))}
    // 5) 윗가장자리 은빛 테(햇빛 받는 쪽)
    for(const[x,y,d,ix,iy]of pts){if(d>2.2)continue;const[nx,ny]=nrm(ix,iy);if(ny>-.35||R()>.45)continue;
      const gr=g.createRadialGradient(X(x),Y(y),0,X(x),Y(y),2.6*u);gr.addColorStop(0,'rgba(255,255,255,.15)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(X(x)-3*u,Y(y)-3*u,6*u,6*u)}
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
  c=seeded(seed,TGEN[key]);m.delete(seed);m.set(seed,c);if(m.size>TCAP[key])m.delete(m.keys().next().value);return c}
// 새로 생겨나는 구름에 줄 새 그림은 브라우저가 한가할 때 한 장씩 미리 만들어 둠(그 자리에서 만들면 살짝 끊김)
const NEWEVERY={a0:18,a1:14,a2:20,b:18,w:8},texReady={},texDue={};   // 층마다 몇 초에 한 번 새 모양을 섞을지
const WEIRD=.03;   // ★ 새로 생겨나는 낮은 구름이 특이한 구름일 확률(하늘엔 한 번에 하나까지만)
const idle=window.requestIdleCallback?f=>requestIdleCallback(f,{timeout:2000}):f=>setTimeout(f,50);
setInterval(()=>{if(document.hidden)return;const now=performance.now()/1000;
  for(const k of[...Object.keys(TGEN),'w']){if(texReady[k]||(texDue[k]||0)>now)continue;texDue[k]=now+NEWEVERY[k]*(.7+.6*Math.random());
    const sd=newSeed()||1;idle(()=>{texReady[k]={seed:sd,c:k==='w'?seeded(sd,()=>weirdCloud(0)):seeded(sd,TGEN[k])}});break}},2500);
// 구름 하나에 쓸 그림 고르기: 막 생겨나는 구름이면 미리 만들어 둔 새 그림을, 아니면 들고 있는 그림 중 하나를
function texFor(key,fresh){const m=TEX[key]||(TEX[key]=new Map()),r=texReady[key],w=texReady.w;
  if(key==='a0'&&fresh&&w&&Math.random()<WEIRD&&!clouds.some(o=>o.ai<0&&!o.fade)){texReady.w=null;weirdPre=w.c;return -w.seed}
  if(fresh&&r){texReady[key]=null;m.set(r.seed,r.c);if(m.size>TCAP[key])m.delete(m.keys().next().value);return r.seed}
  if(m.size<TCAP[key]){const s=newSeed();m.set(s,null);return s}   // 자리만 잡아 두고 그림은 나중에(ensureTex)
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
  // ai·bi: 어떤 시드의 구름 그림인지 기억(지역별 하늘 저장용)
  if(fresh)ensureTex(o);   // 새로 생겨나는 구름은 미리 만들어 둔 그림이라 바로. 처음 켤 때 깔리는 구름들은 나중에(아래)
  return o;
}
/* 처음 켤 때 구름 수십 개의 그림을 한꺼번에 만들면 첫 화면이 1초 가까이 멈춤.
   그래서 그림 없이 자리만 깔아 두고, 화면에 보이는 구름부터 한 프레임에 조금씩(loop.js), 안 보이는 건 한가할 때 만듦 */
function ensureTex(o){if(!o.a)o.a=tex('a'+o.li,o.ai);if(o.li===0&&!o.b)o.b=tex('b',o.bi)}
let pumping=false;
function texPump(){if(pumping)return;pumping=true;
  const run=dl=>{const o=clouds.find(o=>!o.a);if(!o){pumping=false;return}
    if(!dl||dl.timeRemaining()>8||dl.didTimeout){ensureTex(o);o.tA=performance.now()}idle(run)};
  idle(run)}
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
    const o={li,X,Y,size,age:Math.min(age,life-20),life,j,fade:false,fin:15,ai,bi,a:null};return o});   // 그림은 나중에(ensureTex)
  return true}
// 지역 바꾸기: 지금 하늘은 저장하고, 새 지역은 기억해 둔 하늘이 있으면 그걸로, 없으면 새로 리셋
function switchPlace(p){saveSky();S.place=p;store.set('place',p);if(!restoreSky())clouds=[];makeStars();drawSky()}
addEventListener('pagehide',saveSky);
setInterval(saveSky,60e3);
