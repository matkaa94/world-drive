// Mileage merge rules of cloud.js (keepParts). Run: node cloud/firebase/test-mileage.cjs
const s=require('node:fs').readFileSync(require('node:path').join(__dirname, '../../cloud.js'), 'utf8');
const a=s.indexOf('  const xpNeed'),b=s.indexOf('  const SAVE_KEYS');
const {keepParts:k}=new Function(s.slice(a,b)+';return {keepParts}')();
const A=require('assert');
const S=(o)=>({v:1,cars:['hop36'],stats:{km:0},up:{},...o});
let w=S({odo:{hop36:{a:5,b:2}},odo0:0,idle:{seen:1,odo:{1:10,2:4}}}), l=S({odo:{hop36:{a:3,b:9},way47:{b:1}},odo0:60,cars:['hop36','way47'],idle:{seen:9,odo:{1:8,2:6,3:1}}});
let m=k(w,l);
A.deepEqual(m.odo,{hop36:{a:5,b:9},way47:{b:1}});A.deepEqual(m.idle,{seen:1,odo:{1:10,2:6,3:1}});A.equal(m.odo0,60);A.deepEqual(m.cars,['hop36','way47']);
A.deepEqual(w.odo,{hop36:{a:5,b:2}});
A.deepEqual(k(m,l),m); A.strictEqual(k(m,w),m);
A.deepEqual(k(S({stats:{km:9}}),w).odo,w.odo); const o=S({}); A.strictEqual(k(o,S({})),o);
// km per day
w=S({days:{'2026-12-23':{m:{a:5},x:{1:3}}}}); l=S({days:{'2026-12-23':{m:{a:4,b:7},x:{1:2,2:6}},'2026-12-24':{m:{b:1}}}}); m=k(w,l);
A.deepEqual(m.days,{'2026-12-23':{m:{a:5,b:7},x:{1:3,2:6}},'2026-12-24':{m:{b:1}}}); A.deepEqual(w.days,{'2026-12-23':{m:{a:5},x:{1:3}}}); A.strictEqual(k(m,l),m);
A.deepEqual(k(S({}),l).days,l.days);
console.log('merge ok');
