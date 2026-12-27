import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {volleyballLayout,volleyballNet} from '../js/sand-volleyball.js';
const campus=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url)));
const court=campus.P.find(p=>p.s==='volleyball'&&p.sf==='sand');
function inside(x,z,p) { let yes=false; for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)
 if((p[i+1]>z)!==(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i]) yes=!yes;
 return yes;
}
test('sand court boundaries and both net posts lie in mapped East Campus polygon',()=>{
 const l=volleyballLayout(court.p); assert.ok(l);
 for(let i=0;i<l.lines.length;i+=2) assert.ok(inside(l.lines[i],l.lines[i+1],court.p));
 for(const s of [-1,1]){ const [x,z]=l.at(0,s*l.posts); assert.ok(inside(x,z,court.p)); assert.ok(!campus.B.some(b=>inside(x,z,b.p))); for(const r of campus.R)for(let i=0;i<r.p.length-2;i+=2){ const [ax,az,bx,bz]=r.p.slice(i,i+4), dx=bx-ax,dz=bz-az, d=dx*dx+dz*dz; if(!d)continue; const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/d)); assert.ok(Math.hypot(x-ax-dx*t,z-az-dz*t)>(r.w??0)/2+.05); } }
 assert.equal(Math.round(Math.hypot(l.lines[2]-l.lines[0],l.lines[3]-l.lines[1])),16);
 assert.equal(Math.round(Math.hypot(l.lines[4]-l.lines[2],l.lines[5]-l.lines[3])),8);
 assert.equal(volleyballLayout([0,0,1,0,1,1,0,1]),null);
});
test('volleyball net has bounded deterministic quality-scaled finite segments',()=>{
 const l=volleyballLayout(court.p), low=volleyballNet(l,'low'), high=volleyballNet(l,'high');
 assert.ok(low.length<high.length && high.length<600 && high.length%6===0);
 assert.deepEqual(low,volleyballNet(l,'low'));
 assert.ok(high.every(Number.isFinite));
 for(let i=0;i<high.length;i+=3) { assert.ok(inside(high[i],high[i+2],court.p)); assert.ok(high[i+1]>=l.height-l.depth && high[i+1]<=l.height); }
});