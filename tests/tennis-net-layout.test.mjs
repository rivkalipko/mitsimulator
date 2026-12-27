import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { tennisNetLayout, tennisNetSegments } from '../js/tennis-net-layout.mjs';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url)));
const courts=data.P.filter(({s,p})=>s==='tennis'&&p.length===8&&(p[0]+p[4])/2>=-483&&(p[0]+p[4])/2<=-290&&(p[1]+p[5])/2>=250&&(p[1]+p[5])/2<=360);
test('all twelve mapped du Pont courts have correctly centered sagging doubles nets',()=>{
 assert.equal(courts.length,12);
 const posts=[];
 for (const {p} of courts) {
   const layout=tennisNetLayout(p); assert.ok(layout);
   const {at,half,height}=layout;
   assert.deepEqual(at(0),[(p[0]+p[4])/2,(p[1]+p[5])/2]);
   assert.ok(Math.abs(height(half)-1.07)<1e-9);
   assert.equal(height(0),.914);
   for (const side of [-1,1]) {
     const post=at(side*half);
     assert.ok(posts.every(other=>Math.hypot(other[0]-post[0],other[1]-post[1])>.10));
     posts.push(post);
   }
 }
});
test('quality bounds mesh detail and rejects unrelated malformed court shapes',()=>{
 assert.equal(tennisNetLayout([0,0,1,0,1,1,0,1]),null);
 const layout=tennisNetLayout(courts[0].p);
 const low=tennisNetSegments(layout,'low'), high=tennisNetSegments(layout,'high');
 assert.equal(low.length,121*4);assert.equal(high.length,385*4);
 for(const segments of [low,high])for(let i=0;i<segments.length;i+=2){
  const u=segments[i],h=segments[i+1];
  assert.ok(Math.abs(u)<=layout.half+1e-9 && h>=.04-1e-9 && h<=layout.height(u)+1e-9);
 }
});
