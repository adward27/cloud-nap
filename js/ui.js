/* 구름멍 — 화면 표시와 조작(설정 패널·버튼·지역 카드) */
/* ---------- 화면 표시와 조작 ---------- */
// 지금 하늘이 실제 날씨 그대로인지(직접 바꾼 게 하나도 없는지)
const isLive=()=>S.live&&S.time==='auto'&&!S.sceneL&&S.sceneW==='auto'&&S.sceneS==='auto'&&!(typeof nightOn!=='undefined'&&nightOn.size);
function sync(){
  const cvv=noCloud()?0:Math.round(S.cover);$('cv').value=cvv;$('ws').value=S.wind;$('wd').value=Math.round(S.dir);$('sp').value=S.mult;
  $('cvo').textContent=cvv+'%';$('wso').textContent=(+S.wind).toFixed(1)+' m/s';
  $('wdo').textContent=dirName(S.dir)+'풍';$('spo').textContent='×'+S.mult;
  for(const b of $('seg').children)b.setAttribute('aria-pressed',b.dataset.t===S.time);
  for(const b of $('treeSeg').children)b.setAttribute('aria-pressed',(b.dataset.v==='1')===S.tree);
  document.body.classList.toggle('notree',!S.tree);
  const lv=isLive();$('live').classList.toggle('dim',lv);$('live').textContent=lv?'✓ 실제 날씨':'↺ 실제 날씨';   // 이미 실제 날씨면 흐리게, 직접 바꿨으면 진하게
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
$('live').addEventListener('click',()=>{   // ↺ 실제 날씨(설정 맨 위): 직접 바꾼 구름·바람·시간대·풍경을 모두 지금 실제 날씨로 되돌림
  if(S.sceneL)setL(null,true);for(const id of[...nightOn])setNight(id,false);S.time='auto';   // 실제 날씨가 최우선: 하늘빛·밤 친구들(오로라·별똥별·반딧불이) 모두 끔
 store.set('time','auto');store.set('timePrev',null);   // 하늘빛은 끄고, 시간대도 지금 실제 낮·밤으로
  S.sceneW='auto';S.sceneS='auto';saveFx();sync();drawSky();applyScene();liveWeather();
  load(true).then(()=>{sync();toast(S.err?'실시간 날씨를 불러오지 못했어요':'실제 날씨로 되돌렸어요 · 날씨·계절·시간대 자동')})});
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
function openSheet(on){if(on){openPlace(false);sync()}sheet.classList.toggle('open',on);$('adj').setAttribute('aria-expanded',on);$('adj').classList.toggle('on',on)}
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
