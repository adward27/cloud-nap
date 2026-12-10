/* 구름멍 — 시작: 화면 준비 → 하늘 그리기 → 날씨 불러오기 */

// 8초 동안 아무 입력이 없으면 버튼과 카드가 사라지고, 마우스를 움직이거나 탭하면 다시 나타남
let idleT;
function wake(){document.body.classList.remove('idle');clearTimeout(idleT);idleT=setTimeout(()=>{if(!penOn&&!pe.on&&!pvEl.classList.contains('open')&&!sheet.classList.contains('open')&&!placeBox.classList.contains('open')&&!$('dex').classList.contains('open')&&document.activeElement?.tagName!=='INPUT')document.body.classList.add('idle')},8000)}
for(const ev of['mousemove','pointerdown','keydown','touchstart'])addEventListener(ev,wake,{passive:true});
wake();

addEventListener('resize',resize);
// 오래 켜두면 브라우저가 캔버스 메모리를 비웠다가 되살릴 수 있음(context lost). 되살아나면 구름 그림까지 새로 만듦
for(const c of[sky,cl])c.addEventListener('contextrestored',()=>{for(const k in TEX)delete TEX[k];for(const k in texReady)texReady[k]=null;resize();populate()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resize()});
load(true);   // 날씨 요청부터 먼저 보내 둠 — 응답을 기다리는 동안 아래 준비를 같이 함(예전엔 준비가 다 끝난 뒤에야 요청이 나갔음)
makeStars();tree();resize();sync();info();setTimeout(applyScene,0);if(!restoreSky())populate();   // 다시 켜도 아까 보던 그 하늘
setInterval(adjust,1500);
setInterval(drawSky,30000);
setInterval(()=>{if(S.live)load()},15*60*1000);
requestAnimationFrame(frame);
