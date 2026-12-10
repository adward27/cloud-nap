/* 구름멍 — 이스터에그 · 켜둔 시간 · 밤 친구들 */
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
  const e=EGGS.find(x=>x.id===id);toast(`이스터에그 발견! · ${e.name}`,{tab:'egg',id});sfx('unlock',null,syn.unlock,.7)}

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
const toastEl=$('toast');let toastT,toastGo=null;
// 알림 띄우기. go({tab,id})를 같이 주면 '발견' 알림 — 누르면 도감의 그 카드로 바로 감
function toast(t,go){toastEl.textContent=t;toastGo=go||null;toastEl.classList.toggle('go',!!go);toastEl.tabIndex=go?0:-1;
  if(go)toastEl.title='눌러서 도감에서 보기';else toastEl.removeAttribute('title');
  toastEl.classList.add('show');clearTimeout(toastT);toastT=setTimeout(hideToast,4500)}
function hideToast(){toastEl.classList.remove('show','go');toastGo=null;toastEl.tabIndex=-1}
function goToast(e){e.stopPropagation();const g=toastGo;
  if(!g||penOn||pe.on||document.body.classList.contains('framing'))return;   // 꾸미는 중·사진 고르는 중엔 화면을 바꾸지 않음
  clearTimeout(toastT);hideToast();
  if(pvEl.classList.contains('open'))closePhoto();
  dexTab=g.tab;openDex(true);   // 그 탭으로 도감 열기(열면서 다시 그림)
  dexFlash={kind:g.tab,id:String(g.id),until:performance.now()+2400};renderDex();   // 찾은 카드는 잠깐 반짝(도감이 5초마다 다시 그려져도 유지)
  $('grid').querySelector('.entry.found')?.scrollIntoView({block:'center',behavior:'smooth'})}
toastEl.addEventListener('click',goToast);
toastEl.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();goToast(e)}});
setInterval(()=>{
  if(document.hidden)return;
  const before=watch;watch++;
  if(watch%10===0)store.set('watch',watch);
  for(const d of DEX)if(!got.has(d.id)&&watch>=d.min*60){got.add(d.id);store.set('got',[...got]);toast(`도감이 열렸어요 · ${d.name}`,{tab:'sky',id:d.id});sfx('unlock',null,syn.unlock,.6);if(canShow(d))spawn(d)}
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
