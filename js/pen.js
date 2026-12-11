/* 구름멍 — 꾸미기(펜·크레파스) · 찰칵 · 사진첩 저장 */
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
  const rects=[];for(const o of clouds){if(!o.a)continue;const p=proj(o.X,o.Y,LAY[o.li].h);if(!p)continue;const w=o.size*p.s,sq=clamp(Math.sin(p.elev)*1.05,.25,1),hb=w*o.a.height/o.a.width*sq;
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
function setPen(on){penOn=on;ambDuck();document.body.classList.toggle('pen',on);$('pen').setAttribute('aria-pressed',on);$('pen').textContent='꾸미기';if(!on)closeFrame();penCursor();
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
