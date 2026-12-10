/* 구름멍 — 풍경: 날씨 · 계절 · 하늘빛 */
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
  for(const sc of SCENES)if(!sc.always&&sc.grp==='하늘빛'&&!scenes.has(sc.id)&&sc.got()){scenes.add(sc.id);store.set('scenes',[...scenes]);toast(`풍경 도감에 기록했어요 · ${sc.name}`,{tab:'scene',id:sc.id});sfx('unlock',null,syn.unlock,.6)}}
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
  toast(S[k]==='off'?`${sc.grp} 꺼짐 · 설정의 '↺ 실제 날씨'를 누르면 다시 자동으로`:`${sc.grp} 켜짐 · ${sc.name}`)}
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
