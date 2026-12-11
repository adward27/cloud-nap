/* 구름멍 — 찍은 사진 다시 꾸미기 · 사진 크게 보기 */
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
  Object.assign(pe,{on:true,ph,base,mask,strokes:JSON.parse(JSON.stringify(ph.edits||[])),dirty:true,cur:null});ambDuck();
  closePhoto();$('pe').classList.add('open');document.body.classList.add('pedit');
  $('penShot').hidden=$('penDone').hidden=true;$('peSave').hidden=$('peCancel').hidden=false;penCursor();peDraw();
  toast('다시 꾸며 보세요 · 크레파스는 구름 안에만 칠해져요')}
function peRender(g){g.drawImage(pe.base,0,0,1200,900);if(pe.dirty){pe.cv=crayonLayer(pe.strokes,1200,900,1,pe.mask);pe.dirty=false}
  drawCrayon(g,pe.cv,0,0,1200,900);penLines(g,pe.strokes)}
function peDraw(){const g=$('peC').getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,1200,900);peRender(g)}
function closeEdit(reopen){pe.on=false;ambDuck();$('pe').classList.remove('open');document.body.classList.remove('pedit');$('penShot').hidden=$('penDone').hidden=false;$('peSave').hidden=$('peCancel').hidden=true;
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
