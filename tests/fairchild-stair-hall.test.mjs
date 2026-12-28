import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fairchildStairFace,stairHallLevels} from '../js/fairchild-stair-plan.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
test('Fairchild stair hall replaces exactly one mapped eight-storey facade return',()=>{
 const selected=[];
 for(const b of data.B){
   const building={ref:b.ref,ring:b.p,wallTop:b.h};
   for(let k=0;k<b.p.length/2;k++)if(fairchildStairFace(building,k))selected.push([b.ref,b.h,k,b.p.slice(k*2,k*2+4)]);
 }
 assert.deepEqual(selected,[['36',33.7,1,[20.8,-208.6,23,-203.4]]]);
 const levels=stairHallLevels(33.7);
 assert.equal(levels.length,8);
 assert.equal(levels[0].low,.83);
 assert.ok(Math.abs(levels.at(-1).high-33.4)<.000001);
 for(let i=1;i<levels.length;i++)assert.equal(levels[i].low,levels[i-1].high);
});
