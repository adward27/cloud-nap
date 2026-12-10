/* 구름멍 — 하늘 친구들(배우) · 3D 비행 · 열기구 · 도감 목록 */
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
