/* 구름멍 — 매 프레임 그리기(구름 → 친구들 → 색조 → 별) */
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
  const t0=performance.now();let made=0;
  for(const[,o,p,w]of vis){
    if(!o.a){if(made&&performance.now()-t0>10)continue;o.a=tex('a'+o.li,o.ai);o.tA=now;made++}   // 보이는 구름인데 그림이 아직이면 지금 만듦(한 프레임에 10ms까지만)
    if(o.li===0&&!o.b&&p.elev<50*D&&!(made&&performance.now()-t0>10)){o.b=tex('b',o.bi);made++}   // 지평선 쪽 옆모습 그림은 필요할 때
    const a=clamp(Math.min(o.age/(o.fin||15),(o.life-o.age)/(o.fade?6:15)),0,1)*sstep(p.elev,9*D,34*D)*(o.tA?clamp((now-o.tA)/900,0,1):1);   // 막 그려진 구름은 스르륵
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
  if(!pumping&&clouds.some(o=>!o.a))texPump();   // 안 보이는 구름 그림은 한가할 때
  if(!frame.once)requestAnimationFrame(frame);
}
