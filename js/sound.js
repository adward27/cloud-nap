/* 구름멍 — 소리: 바람·풀잎 합성 · 효과음 */
/* ---------- 소리: 음원 파일 없이 Web Audio로 바람·풀잎 소리 합성 ----------
   소리 크기·강약 = 풍속과 돌풍, 좌우 위치 = 풍향(서풍이면 왼쪽에서 불어옴) */
const LOUD=2.4;   // ★ 전체 소리 키우기 배율(예전 1). 더 크게 하려면 3 정도까지
// 휴대폰 스피커는 낮은 소리(웅웅대는 바람)를 거의 못 내서, 휴대폰에선 '쉬이익' 공기 소리를 키우고 음을 조금 올림
const MOBILE=matchMedia('(pointer:coarse)').matches,MB=MOBILE?{loud:1.35,air:2.6,up:260,grain:1.7}:{loud:1,air:1,up:0,grain:1};
const A={ctx:null,on:false,vol:store.get('vol',.6),vfx:store.get('vfx',.7)};   // vol: 배경 소리, vfx: 효과음
function noise(ctx,brown){
  const n=ctx.sampleRate*4,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);let l=0;
  for(let i=0;i<n;i++){const w=Math.random()*2-1;if(brown){l=(l+.02*w)/1.02;d[i]=l*3.5}else d[i]=w*.6}
  return b;
}
function audioInit(){
  const ctx=new(window.AudioContext||window.webkitAudioContext)();
  const white=noise(ctx,false),brown=noise(ctx,true);
  const lim=ctx.createDynamicsCompressor();lim.threshold.value=-8;lim.knee.value=6;lim.ratio.value=12;lim.attack.value=.003;lim.release.value=.25;lim.connect(ctx.destination); // 크게 키워도 찢어지지 않게
  const master=ctx.createGain();master.gain.value=0;master.connect(lim);              // 소리 켜기/끄기
  const amb=ctx.createGain(),fx=ctx.createGain();amb.gain.value=ambTarget();fx.gain.value=A.vfx;amb.connect(master);fx.connect(master); // 배경 소리 / 효과음 따로
  const loop=buf=>{const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;s.start();return s};
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=400;      // 낮게 웅웅대는 바람
  const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=700;bp.Q.value=1.2; // 쉬이익 공기 소리
  const wg=ctx.createGain(),ag=ctx.createGain(),bus=ctx.createGain();wg.gain.value=ag.gain.value=0;
  loop(brown).connect(lp).connect(wg).connect(bus);
  loop(white).connect(bp).connect(ag).connect(bus);
  const pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
  if(pan)bus.connect(pan).connect(amb);else bus.connect(amb);
  Object.assign(A,{ctx,white,master,amb,fx,lp,bp,wg,ag,pan});
}
function gustAt(t){return .5+.25*Math.sin(t*.21)+.15*Math.sin(t*.53+1.7)+.1*Math.sin(t*1.31+.4)} // 0~1 천천히 출렁임
function grain(kind,lvl){ // 짧은 부스럭 한 번
  const c=A.ctx,t=c.currentTime,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  s.buffer=A.white;
  if(kind==='leaf'){f.type='highpass';f.frequency.value=3500+Math.random()*2500}
  else{f.type='bandpass';f.frequency.value=1600+Math.random()*1800;f.Q.value=.8}
  const atk=.04+Math.random()*.15,dec=.25+Math.random()*(kind==='leaf'?.5:.9),pk=(kind==='leaf'?.04:.06)*(.5+Math.random()*.5)*lvl*MB.grain;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(pk,t+atk);g.gain.exponentialRampToValueAtTime(.0001,t+atk+dec);
  s.connect(f).connect(g);let out=g;
  if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=kind==='leaf'?.4+Math.random()*.5:Math.random()*1.6-.8;g.connect(p);out=p}
  out.connect(A.amb);s.start(t,Math.random()*3);s.stop(t+atk+dec+.05);
}
function audioTick(){
  if(!A.on||!A.ctx)return;
  const t=A.ctx.currentTime,sp=+S.wind,gu=Math.max(+S.gust||sp*1.5,sp),g=gustAt(t);
  const depth=clamp((gu-sp)/Math.max(sp,1),.2,1);                 // 돌풍이 셀수록 강약 차이가 큼
  const lvl=clamp(.12+sp/14,.12,.75)*(1-depth*.3+depth*.3*g);     // 잔잔하게: 전체 크기와 출렁임 폭을 줄임
  A.wg.gain.setTargetAtTime(lvl*.32,t,.8);
  A.ag.gain.setTargetAtTime(lvl*.1*MB.air*(.5+g*.5),t,.8);
  A.bp.frequency.setTargetAtTime(260+MB.up+g*300+sp*20,t,.8);
  A.lp.frequency.setTargetAtTime(200+MB.up*.5+g*150+sp*12,t,.8);
  if(A.pan)A.pan.pan.setTargetAtTime(Math.sin(S.dir*D)*.5,t,1);
  const rate=(.25+sp*.18)*(.4+g*1.2);                              // 바람이 셀 때 더 자주 부스럭
  if(Math.random()<rate*.07)grain('grass',lvl);
  if(S.tree&&Math.random()<rate*.09)grain('leaf',lvl);
}
async function sound(on){
  try{
    if(on&&!A.ctx)audioInit();
    if(on)loadSfx();
    if(A.ctx){A.on=on;if(on)await A.ctx.resume();A.master.gain.setTargetAtTime(on?LOUD*MB.loud:0,A.ctx.currentTime,.8)}
  }catch(e){A.on=false;note('이 화면에서는 소리를 재생할 수 없어요.')}
  $('snd').classList.toggle('on',A.on);$('snd').setAttribute('aria-pressed',A.on);
}
$('snd').addEventListener('click',e=>{e.stopPropagation();sound(!A.on)});
$('vol').addEventListener('input',()=>{A.vol=+$('vol').value;store.set('vol',A.vol);sync();ambDuck(.1)});
// 꾸미는 동안(펜·크레파스, 사진 다시 꾸미기)은 배경 소리(바람·풀잎·빗소리)를 잠깐 멈춤. 효과음은 그대로
const ambTarget=()=>(typeof penOn!=='undefined'&&penOn)||(typeof pe!=='undefined'&&pe.on)?0:A.vol;
function ambDuck(t=.4){if(A.ctx)A.amb.gain.setTargetAtTime(ambTarget(),A.ctx.currentTime,t)}
$('vfx').addEventListener('input',()=>{A.vfx=+$('vfx').value;store.set('vfx',A.vfx);sync();if(A.ctx)A.fx.gain.setTargetAtTime(A.vfx,A.ctx.currentTime,.1)});
document.addEventListener('visibilitychange',()=>{if(!A.ctx)return;if(document.hidden)A.ctx.suspend();else if(A.on)A.ctx.resume()});
setInterval(audioTick,120);

/* --- 소리 조각들 (소리가 켜져 있을 때만) --- */
function tone(f0,f1,dur,vol,type,delay){
  if(!A.on)return;const c=A.ctx,t=c.currentTime+(delay||0),o=c.createOscillator(),g=c.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g).connect(A.fx);o.start(t);o.stop(t+dur+.03);
}
function chirp(n){for(let i=0;i<n;i++){const b=2700+R_()*1300;tone(b,b*1.4,.07,.03,'sine',i*.13+R_()*.06)}}
function noiseHit(type,freq,q,vol,atk,dur,delay){
  if(!A.on)return;const c=A.ctx,t=c.currentTime+(delay||0),s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  s.buffer=A.white;s.loop=true;f.type=type;f.frequency.value=freq;f.Q.value=q;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+atk);g.gain.linearRampToValueAtTime(0,t+dur);
  s.connect(f).connect(g).connect(A.fx);s.start(t,R_()*3);s.stop(t+dur+.05);
}
function warble(dur){
  if(!A.on)return;const c=A.ctx,t=c.currentTime,o=c.createOscillator(),l=c.createOscillator(),lg=c.createGain(),g=c.createGain();
  o.frequency.value=520;l.frequency.value=7;lg.gain.value=60;l.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.012,t+.15);g.gain.exponentialRampToValueAtTime(.0001,t+dur); // 짧게 "우웅" 하고 사라짐
  o.connect(g).connect(A.fx);o.start(t);l.start(t);o.stop(t+dur);l.stop(t+dur);
}

/* --- 효과음 슬롯 ---
   sounds 폴더에 "이름.mp3" 파일을 넣고 아래 SFX_FILES에 그 이름을 적으면 그 소리를 쓰고, 없으면 합성음으로 대신함.
   쓸 수 있는 이름: SFX_NAMES (없는 파일까지 전부 찾아보면 요청이 수십 번 헛돌아서, 실제로 넣은 것만 적어 둠)
   (파일을 직접 더블클릭해 연 file:// 상태에서는 브라우저가 파일 읽기를 막아서 합성음만 나와요. Live Server나 배포 주소에서 확인) */
const SFX_NAMES=['aurora','firefly','camera','seed','sparrow','flock','balloon','balloon-pop','paper','bubble-blow','bubble-pop','kite','kite-snap','star','jet','butterfly','burner','ufo','ufo-zip','ufo-beam','ufo-catch','ufo-miss','unlock'];
const SFX_FILES=[];   // 예: ['jet','ufo'] → sounds/jet.mp3, sounds/ufo.mp3
const SFX_BUF={};let sfxTried=false;
// 같은 소리 여러 버전: sounds/이름-1.mp3 … 이름-N.mp3 를 불러와 재생할 때마다 하나씩 골라 씀
// 비눗방울: 픽사베이 bubble-pop 녹음에서 6번의 '퐁'을 잘라 낸 것
const SFX_VARIANTS={'bubble-pop':6},SFX_VAR={};
async function loadVariants(){for(const[n,cnt]of Object.entries(SFX_VARIANTS)){if(SFX_VAR[n])continue;SFX_VAR[n]=[];
  for(let i=1;i<=cnt;i++)try{const r=await fetch(`sounds/${n}-${i}.mp3`);if(r.ok)SFX_VAR[n].push(await A.ctx.decodeAudioData(await r.arrayBuffer()))}catch(e){}}}
async function loadSfx(){
  if(sfxTried||!A.ctx)return;sfxTried=true;
  if(location.protocol==='file:')return;   // 더블클릭으로 연 파일에선 브라우저가 막음 → 합성음으로 대신
  loadVariants();
  for(const n of SFX_FILES)try{const r=await fetch(`sounds/${n}.mp3`);if(r.ok)SFX_BUF[n]=await A.ctx.decodeAudioData(await r.arrayBuffer())}catch(e){}
}
function sfx(name,x,fallback,vol){
  if(!A.on)return;const vs=SFX_VAR[name],buf=SFX_BUF[name]||(vs&&vs.length?vs[R_()*vs.length|0]:null);   // sounds/ 폴더 파일이 있으면 그게 우선
  if(!buf){if(fallback)fallback();return}
  const c=A.ctx,s=c.createBufferSource(),g=c.createGain();
  s.buffer=buf;s.playbackRate.value=.94+R_()*.12;g.gain.value=.5*(vol??1);s.connect(g);let out=g;
  if(c.createStereoPanner&&x!=null){const p=c.createStereoPanner();p.pan.value=clamp((x/W*2-1)*.6,-.8,.8);g.connect(p);out=p}
  out.connect(A.fx);s.start();
}
// 파일이 없을 때 쓰는 합성음들
const syn={
  seed:()=>noiseHit('bandpass',1400,.8,.018,.3,1.2),
  paper:()=>noiseHit('bandpass',900,1.2,.025,.25,.9),
  blow:()=>{tone(380,820,.16,.016);tone(520,1050,.12,.01,'sine',.06)},
  pop:()=>{const f=1500+Math.random()*700;          // 비눗방울 '퐁': 아주 짧은 톡 + 위에서 아래로 떨어지는 맑은 음 + 물방울 튀는 소리
    noiseHit('bandpass',3800,2.2,.05,.0005,.012);tone(f,f*.42,.05,.06,'sine');tone(f*1.9,f*.9,.025,.018,'sine',.004);
    noiseHit('highpass',6500,.8,.012,.001,.03,.018);tone(2600+Math.random()*900,2200,.02,.01,'sine',.035)},
  bang:()=>{noiseHit('bandpass',1100,.6,.16,.001,.11);noiseHit('highpass',3200,.5,.08,.001,.06);noiseHit('lowpass',260,.7,.08,.002,.14)},   // 풍선 펑
  poof:()=>noiseHit('lowpass',650,.6,.05,.02,.32),                                                // 구름 푹
  flutter:()=>{for(let i=0;i<4;i++)noiseHit('bandpass',500+R_()*300,1.5,.014,.03,.15,i*.18)},
  snap:()=>noiseHit('highpass',3200,1,.03,.002,.06),
  star:()=>{tone(2400,2600,.6,.012);tone(3200,3300,.5,.008,'sine',.08)},
  jet:()=>noiseHit('lowpass',140,.7,.12,10,28),
  burner:()=>noiseHit('bandpass',380,1,.05,.15,1.2),
  unlock:()=>{tone(660,662,.6,.025);tone(990,992,.7,.02,'sine',.14)}
};
