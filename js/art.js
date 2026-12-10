/* 구름멍 — 하늘 친구 그림 함수들 · 등장 경로 도우미 */
/* ================= 하늘 도감 =================
   켜둔 시간(화면이 보일 때만)이 쌓이면 항목이 열리고,
   열린 항목 중 하나가 6~8분마다 하늘에 나타남 */
const MON=()=>new Date().getMonth()+1,R_=Math.random;
let actors=[];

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
