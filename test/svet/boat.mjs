import { W, T, col } from './lib.mjs'; import { stepVehicle, newVehicle } from '../../src/shared/vehicle.js';
const s=W.vehicles.find(v=>v.k==='boat'&&Math.abs(v.x-350)<2);
// proti obali
let best; for(let a=0;a<6.28;a+=0.1){ for(let d=5;d<120;d+=1){ if(T.h(s.x-Math.sin(a)*d, s.z-Math.cos(a)*d)>0.6){ if(!best||d<best.d) best={a,d}; break; } } }
const v=newVehicle(0,'boat',s.x,0,s.z,best.a); const run=(thr,sec,label)=>{ for(let i=0;i<sec*60;i++) stepVehicle(W,v,{thr,steer:0},1/60); console.log(label,'po',sec,'s: teren',T.h(v.x,v.z).toFixed(2),'y',v.y.toFixed(2),'sp',v.sp.toFixed(2),'od obale',(Math.hypot(v.x-s.x,v.z-s.z)-best.d).toFixed(1)); };
console.log('obala na',best.d,'m'); run(1,8,'W'); run(1,60,'W'); run(1,120,'W'); run(-1,10,'S'); run(-1,60,'S');
