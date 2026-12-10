/* 구름멍 — 모양 구름(동물·하트 등) */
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
      toast(`구름 도감에 기록했어요 · ${SHAPES.find(s=>s.id===id).name}`,{tab:'cloud',id});sfx('unlock',null,syn.unlock,.6)},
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
