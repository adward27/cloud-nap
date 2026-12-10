/* 구름멍 — 도감 화면 */
/* --- 도감 화면 --- */
const dexEl=$('dex');
let dexTab='sky',dexFlash=null;   // dexFlash: 알림을 눌러 찾아온 카드(잠깐 반짝)
const iconCache={};
function card(kind,id,open,name,status,draw,dark){
  const b=document.createElement('button');b.className='entry'+(dark?' dark':'');b.dataset.kind=kind;b.dataset.id=id;b.disabled=!open;
  const c=document.createElement('canvas');c.width=120;c.height=90;const g=c.getContext('2d');draw(g,open);
  if(!open){g.globalCompositeOperation='source-atop';g.fillStyle=dark?'#000':'#1b2230';g.fillRect(0,0,120,90)}
  const nm=document.createElement('b');nm.textContent=open?name:'???';const st=document.createElement('small');st.textContent=status;
  b.append(c,nm,st);
  if(dexFlash&&dexFlash.kind===kind&&dexFlash.id===String(id)&&performance.now()<dexFlash.until)b.classList.add('found');
  return b;
}
// 도감 안내: 탭마다 처음 열 때 한 번만 위쪽에 보여 주고, ×를 누르면 다시 안 나옴
const DEX_TIPS={
  sky:['하늘 친구들','화면을 켜 둔 시간이 쌓이면 하나씩 열려요. 열린 친구는 가끔 하늘에 저절로 나타나고, 카드를 누르면 바로 불러올 수 있어요.'],
  cloud:['구름','가끔 동물이나 하트·별 모양 구름이 지나가요. 지나갈 때 눌러야 모여요. 펜으로 꾸며 찍은 사진도 여기 모이고, 누르면 그 구름이 다시 떠요.'],
  scene:['풍경','날씨·계절은 처음엔 자동(지금 실제 날씨·계절)이에요. 카드를 누르면 켜지고, 켜진 카드를 다시 누르면 꺼져요. 설정의 \'↺ 실제 날씨\'를 누르면 다시 자동으로 돌아가요. 하늘빛은 켜면 시간대도 그 하늘에 맞춰 바뀌어요.'],
  egg:['이스터에그','숨겨진 행동은 직접 해 봐야, 숨겨진 우연은 가끔 확률로, 숨겨진 조건은 조건이 맞으면 꼭 일어나요. 한 번 보면 기록되고, 그다음부터는 눌러서 다시 볼 수 있어요.']};
let tipsSeen=new Set(store.get('tipsSeen',[]));
function showTip(){const t=DEX_TIPS[dexTab],on=t&&!tipsSeen.has(dexTab);$('dexTip').hidden=!on;if(on){$('dexTipT').textContent=t[0];$('dexTipB').textContent=t[1]}}
$('dexTipX').addEventListener('click',e=>{e.stopPropagation();tipsSeen.add(dexTab);store.set('tipsSeen',[...tipsSeen]);$('dexTip').hidden=true});
// 누른 카드 바로 아래 줄에 짧은 안내(예: '별똥별은 밤에만 나타나요')
function hintAt(card,text){const grid=$('grid');grid.querySelector('.hint')?.remove();
  let last=card;for(let n=card.nextElementSibling;n&&n.classList.contains('entry')&&n.offsetTop===card.offsetTop;n=n.nextElementSibling)last=n;   // 같은 줄의 마지막 카드 뒤에 끼움
  const h=document.createElement('p');h.className='hint';h.textContent=text;last.after(h);h.scrollIntoView({block:'nearest',behavior:'smooth'})}   // 아래에 가려 있으면 보이게 살짝 스크롤
const NIGHT_SEC='밤 친구들 · 켜 두면 밤마다 계속 나와요';let nightWarnT=0;
function nightWarn(d){const el=$('nightSec');if(!el)return;el.textContent=`밤 친구들 · ${d.cond} 볼 수 있어요!`;el.classList.remove('warn');void el.offsetWidth;el.classList.add('warn');   // 제목 줄이 잠깐 바뀌었다 돌아옴
  clearTimeout(nightWarnT);nightWarnT=setTimeout(()=>{const e2=$('nightSec');if(e2){e2.textContent=NIGHT_SEC;e2.classList.remove('warn')}},2600)}
function renderDex(){
  showTip();
  for(const t of $('dexTabs').children)t.setAttribute('aria-pressed',t.dataset.tab===dexTab);
  const grid=$('grid');grid.innerHTML='';
  if(dexTab==='sky'){
    $('dexSum').textContent=`${DEX.filter(isOpen).length} / ${DEX.length} · 함께 본 시간 ${fmtTime(watch)}`;
    const left=d=>`${Math.ceil((d.min*60-watch)/60)}분 남았어요`;
    for(const d of DEX.filter(d=>!d.night)){const open=isOpen(d);
      grid.append(card('sky',d.id,open,d.name,open?'눌러서 부르기':left(d),g=>d.icon(g),d.dark))}
    const sec=document.createElement('p');sec.className='sec';sec.id='nightSec';sec.textContent=NIGHT_SEC;grid.append(sec);
    for(const d of DEX.filter(d=>d.night)){const open=isOpen(d),on=nightOn.has(d.id);
      const c=card('sky',d.id,open,d.name,open?(on?'켜져 있어요 · 누르면 꺼져요':canShow(d)?'눌러서 켜기':`${d.cond} 켤 수 있어요`):`${left(d)} · ${d.cond}`,g=>d.icon(g),d.dark);if(on)c.classList.add('sel');grid.append(c)}
  }else if(dexTab==='cloud'){
    $('dexSum').textContent=`${shapeClouds.size} / ${SHAPES.length} · 다음 모양 구름까지 ${Math.max(1,Math.ceil((nextShape-watch)/60))}분`;
    for(const sh of SHAPES){const open=DEX_TEST||shapeClouds.has(sh.id);
      grid.append(card('cloud',sh.id,open,sh.name,open?'눌러서 띄우기':'하늘에 나타나면 눌러서 모으기',g=>{
        if(open){let im=iconCache[sh.id];if(!im){im=new Image();im.src=shapeSprite(sh.id).toDataURL();iconCache[sh.id]=im}   // 캔버스로 두면 브라우저가 메모리 정리하며 비워 버릴 수 있어서 그림으로 보관
          const dr=()=>g.drawImage(im,15,0,90,90);im.complete&&im.naturalWidth?dr():im.addEventListener('load',dr,{once:true})}
        else{g.save();g.translate(17,2);g.scale(.86,.86);g.fillStyle='#fff';g.fill(shapePath(sh.id));g.restore()}}))}
    const sec=document.createElement('p');sec.className='sec';sec.textContent=`구름 사진첩 ${album.length} / ${ALBUM_MAX}`;grid.append(sec);
    if(!album.length){const p=document.createElement('p');p.className='sec';p.style.opacity=.6;p.textContent='아래 \'펜\'을 눌러 구름을 꾸미고 \'찰칵\' 해 보세요.';grid.append(p)}
    album.slice().reverse().forEach(ph=>{const d=new Date(ph.id),date=`${d.getMonth()+1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`;
      const c=card('photo',ph.id,true,ph.title||'제목 없음',date,g=>{const im=new Image();im.onload=()=>{const k=Math.max(120/im.width,90/im.height);g.drawImage(im,(120-im.width*k)/2,(90-im.height*k)/2,im.width*k,im.height*k)};im.src=photoURL(ph)});
      c.title='눌러서 사진 크게 보기';
      grid.append(c)});
  }else if(dexTab==='scene'){
    $('dexSum').textContent=`${SCENES.filter(x=>scenes.has(x.id)||x.always||x.grp!=='하늘빛').length} / ${SCENES.length} · 지금 계절: ${{spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'}[season()]}`;
    for(const gname of['날씨','계절','하늘빛']){const sec=document.createElement('p');sec.className='sec';sec.textContent=gname;grid.append(sec);
      for(const sc of SCENES.filter(x=>x.grp===gname)){const open=DEX_TEST||scenes.has(sc.id)||sc.always||sc.grp!=='하늘빛';   // 날씨·계절은 처음부터 열려 있음
        const isW=sc.grp==='날씨',isL=sc.grp==='하늘빛',slot=isL?S.sceneL:isW?S.sceneW:S.sceneS,auto=!isL&&slot==='auto'&&(isW?effW():effS())===sc.id,fixed=slot===sc.id;
        const c=card('scene',sc.id,open,sc.name,isL?(fixed?'켜져 있어요 · 누르면 꺼져요':open?'눌러서 켜기':sc.when):auto?(isW?'자동 · 지금 실제 날씨':'자동 · 지금 계절'):fixed?'켜져 있어요 · 누르면 꺼져요':open?'눌러서 켜기':sc.when,g=>sc.icon(g));if(auto||fixed)c.classList.add('sel');grid.append(c)}}
  }else{
    $('dexSum').textContent=`${eggs.size} / ${EGGS.length} 발견`;
    for(const[cat,title,sub]of[['act','숨겨진 행동','내가 직접 해 보면'],['luck','숨겨진 우연','가끔 확률로 일어나요'],['cond','숨겨진 조건','조건이 맞으면 꼭 일어나요']]){   // 이스터에그 세 갈래
      const sec=document.createElement('p');sec.className='sec';sec.textContent=`${title} · ${sub}`;grid.append(sec);
      for(const e of EGGS.filter(e=>(e.cat||'luck')===cat)){const open=DEX_TEST||eggs.has(e.id);
        const pc=cat==='luck'?`확률 ${e.pct()}%`:title;
        grid.append(card('egg',e.id,open,e.name,open?`${pc} · 눌러서 다시 보기`:`${pc} · ${e.when}`,g=>e.icon(g)))}}
  }
}
function openDex(on){dexEl.classList.toggle('open',on);$('dexBtn').classList.toggle('on',on);$('dexBtn').setAttribute('aria-expanded',on);if(on){openSheet(false);renderDex()}}
$('dexBtn').addEventListener('click',e=>{e.stopPropagation();openDex(!dexEl.classList.contains('open'))});
$('dexClose').addEventListener('click',()=>openDex(false));
dexEl.addEventListener('click',e=>{
  e.stopPropagation();
  const tab=e.target.closest('#dexTabs button');if(tab){dexTab=tab.dataset.tab;renderDex();return}
  const b=e.target.closest('.entry');if(!b||b.disabled)return;const id=b.dataset.id;
  if(b.dataset.kind==='scene'){pickScene(id);renderDex();return}
  if(b.dataset.kind==='photo'){const ph=album.find(d=>String(d.id)===id);if(ph)openPhoto(ph);return}   // 사진을 누르면 인화한 사진처럼 크게
  if(b.dataset.kind==='cloud'){actors.unshift(mkShapeCloud(id,{enter:true}));openDex(false);return}
  if(b.dataset.kind==='egg'){EGGS.find(x=>x.id===id).play();openDex(false);return}
  const d=DEX.find(x=>x.id===id);
  if(d.night){const on=!nightOn.has(id);   // 밤 친구는 켜고 끄기(밤이 아닐 땐 켜지지 않음 — 끄기는 언제든)
    if(on&&!canShow(d)){nightWarn(d);return}
    setNight(id,on);renderDex();toast(on?`${d.name} 켜짐 · 밤마다 계속 나와요`:`${d.name} 꺼짐`);return}
  if(!canShow(d)){const c=d.name.charCodeAt(d.name.length-1),jo=c>=0xAC00&&c<=0xD7A3&&(c-0xAC00)%28?'은':'는';hintAt(b,`${d.name}${jo} ${d.cond} 나타나요.`);return}
  spawn(d);openDex(false);
});
$('adj').addEventListener('click',()=>openDex(false));
