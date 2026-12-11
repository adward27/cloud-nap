/* 구름멍 — 공통 도구 · 상태(S) · 카메라(투영) · 화면 크기 */
const $=id=>document.getElementById(id);
const sky=$('sky'),cl=$('cl'),sx=sky.getContext('2d'),cx=cl.getContext('2d');
const DIRS=['북','북북동','북동','동북동','동','동남동','남동','남남동','남','남남서','남서','서남서','서','서북서','북서','북북서'];
const dirName=d=>DIRS[Math.round((((d%360)+360)%360)/22.5)%16];
const store={get(k,d){try{const v=localStorage.getItem('sky:'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('sky:'+k,JSON.stringify(v))}catch(e){}}};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const D=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sstep=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const S={fxWx:true,fxSe:true,place:store.get('place',{name:'서울',lat:37.5665,lon:126.978,pop:9.6e6}),cover:40,low:24,mid:12,high:10,wind:3,dir:290,
  mult:store.get('mult',1),tree:store.get('tree',true),time:store.get('time','auto'),live:false,err:false,sunrise:null,sunset:null,off:null,at:''};
let W=0,H=0,DPR=1,VM=1,F=1;

/* ---------- 카메라: 누워서 북쪽 하늘을 62° 올려다보는 시점 ----------
   월드 좌표(km): X=동, Y=북, Z=높이. 카메라는 원점(잔디 위 내 눈). */
const TH=62*D,FOV=72*D,cT=Math.cos(TH),sT=Math.sin(TH);
function proj(X,Y,Z){
  const z=Y*cT+Z*sT;          // 보는 방향으로의 깊이
  if(z<.0003)return null;   // 0.3m보다 가까우면 그리지 않음
  const y=-Y*sT+Z*cT;         // 화면 위쪽 성분(머리 쪽 = 천정 너머)
  return{x:W/2+X/z*F,y:H/2-y/z*F,s:F/z,z,elev:Math.atan2(Z,Math.hypot(X,Y))};
}

let SHOTX=1;   // 찰칵하는 순간만 1보다 커짐(고해상도로 한 장 그리기)
const baseDPR=()=>Math.min(devicePixelRatio||1,2);
function resize(){
  DPR=baseDPR()*SHOTX;W=innerWidth;H=innerHeight;VM=Math.max(1,Math.min(W,H));
  F=(Math.min(H,W*(H>W?.85:1.25))/2)/Math.tan(FOV/2); // 세로 화면(휴대폰)은 더 넓게 보여서 구름이 너무 크지 않고 여러 개 보이게
  for(const c of[sky,cl]){c.width=Math.round(W*DPR);c.height=Math.round(H*DPR)}
  sx.setTransform(DPR,0,0,DPR,0,0);cx.setTransform(DPR,0,0,DPR,0,0);
  drawSky();
}
