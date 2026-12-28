import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fairchildStairFace,stairHallLevels} from '../js/fairchild-stair-plan.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
test('Fairchild stair hall replaces exactly one mapped eight-storey facade return',()=>{
 const selected=[];
 for(const b of data.B){
   // The active campus survey replaces raw 33.7m with 32.25m on these two B36 parts.
   const building={ref:b.ref,ring:b.p,wallTop:b.ref==='36'&&b.h===33.7?32.25:b.h};
   for(let k=0;k<b.p.length/2;k++)if(fairchildStairFace(building,k))selected.push([b.ref,b.h,k,b.p.slice(k*2,k*2+4)]);
 }
 assert.deepEqual(selected,[['36',33.7,1,[20.8,-208.6,23,-203.4]]]);
 const levels=stairHallLevels(32.25);
 assert.equal(levels.length,8);
 assert.equal(levels[0].low,.83);
 assert.ok(Math.abs(levels.at(-1).high-31.95)<.000001);
 for(let i=1;i<levels.length;i++)assert.equal(levels[i].low,levels[i-1].high);
});
