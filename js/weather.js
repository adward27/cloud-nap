/* 구름멍 — 날씨 불러오기 · 지역 검색 */
/* ---------- 날씨 불러오기 ---------- */
const BLOCKED='이 화면(Claude 미리보기)은 보안 정책상 외부 서버 통신을 막아서 지금은 직접 조절만 돼요. 이 파일을 PC 브라우저에서 열거나 배포하면 실제 날씨로 움직여요.';
const note=t=>{$('note').textContent=t};
const msg=t=>{$('msg').textContent=t};
// 인구를 모르는 지역(예전에 저장된 지역, 내 위치)은 이름으로 한 번 찾아서 별 개수를 정함
const METRO={서울:9.6e6,부산:3.3e6,인천:3e6,대구:2.4e6,대전:1.45e6,광주:1.4e6,울산:1.1e6,세종:3.9e5};   // 특별·광역시는 바로
async function fillPop(){const p=S.place,t=(p.name||'').split(' '),m=METRO[(t[0]||'').replace(/(특별자치시|특별시|광역시)$/,'')];
  if(m){if(p.pop!==m){p.pop=m;store.set('place',p);makeStars()}return}            // 서울 마포구 … → 서울 인구로(예전에 잘못 저장된 값도 고침)
  if(p.pop!==undefined)return;
  const q=(t.find(w=>/[시군]$/.test(w))||t[0]||'').replace(/(특별시|광역시|시|군)$/,'');
  try{const r=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=ko`);
    const L=((await r.json()).results||[]).filter(g=>!p.mine||g.country_code==='KR').sort((a,b)=>(b.population||0)-(a.population||0));
    p.pop=L[0]?.population??null}catch(e){return}store.set('place',p);makeStars();drawSky()}
async function load(snap){
  const p=S.place;fillPop();
  const u=`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,precipitation&daily=sunrise,sunset&timezone=auto&wind_speed_unit=ms&forecast_days=1`;
  try{
    const r=await fetch(u);if(!r.ok)throw new Error(r.status);
    const j=await r.json(),c=j.current||{};
    S.cover=Math.round(c.cloud_cover??0);
    const has=c.cloud_cover_low!=null;
    S.low=has?c.cloud_cover_low:S.cover*.6;S.mid=has?c.cloud_cover_mid:S.cover*.3;S.high=has?c.cloud_cover_high:S.cover*.25;
    S.wind=c.wind_speed_10m??0;S.gust=c.wind_gusts_10m??S.wind*1.5;S.dir=c.wind_direction_10m??270;S.off=j.utc_offset_seconds??null;
    const mm=s=>{const m=/T(\d\d):(\d\d)/.exec(s||'');return m?+m[1]*60+ +m[2]:null};
    S.sunrise=mm(j.daily?.sunrise?.[0]);S.sunset=mm(j.daily?.sunset?.[0]);
    const wc=c.weather_code??0;S.wx=wc===45||wc===48?'fog':(wc>=71&&wc<=77)||wc===85||wc===86?'snow':(wc>=51&&wc<=67)||(wc>=80&&wc<=82)||wc>=95?'rain':null;S.precip=c.precipitation||0;
    S.live=true;S.err=false;S.at=String(c.time||'').slice(11,16);msg('');
    note('구름 양·바람은 Open-Meteo 실시간 날씨예요. 15분마다 새로 불러와요.');
  }catch(e){S.live=false;S.err=true;note(BLOCKED);if($('msg').textContent)msg('실시간 날씨를 불러오지 못했어요. 아래 안내를 확인해주세요.')}
  sync();info();drawSky();if(snap)kick();checkScenes();liveWeather();applyScene();if(dexEl.classList.contains('open')&&dexTab==='scene')renderDex();   // 지역을 바꾸거나 처음 켤 땐 개수를 즉시 맞춤(같은 날씨면 그대로라서 여러 번 눌러도 안 바뀜). 15분 새로고침은 천천히
}
async function find(){
  const q=$('q').value.trim();if(!q)return;
  const kr=KR.find(q);if(kr){msg('');openPlace(false);$('q').value='';switchPlace({name:kr.name,lat:kr.lat,lon:kr.lon,pop:kr.pop});await load(true);return}   // 국내 지역은 표에서 바로
  msg('찾는 중…');
  try{
    const hangul=/[가-힣]/.test(q);
    const r=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=ko`);
    const L=(await r.json()).results||[],g=(hangul&&L.find(x=>x.country_code==='KR'))||L[0];   // 한글이면 국내 결과 먼저
    if(!g){msg(`'${q}'(으)로는 지역을 못 찾았어요. 시·군 이름(예: 강릉, 양평군)이나 영어 이름(예: Tokyo)으로 해보세요.`);return}
    openPlace(false);$('q').value='';switchPlace({name:g.name,lat:g.latitude,lon:g.longitude,pop:g.population??null});
    await load(true);
  }catch(e){msg('지역 검색 서버에 접속하지 못했어요.');note(BLOCKED)}
}
