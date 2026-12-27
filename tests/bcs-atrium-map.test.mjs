import { test } from 'node:test';
import assert from 'node:assert/strict';
import {ATRIUM_MAP_GALLERY,ATRIUM_BOUNDS,ATRIUM_GALLERY_DECKS,ATRIUM_STAIRS,atriumMapLevel,atriumMapLayout,atriumMapHeading,drawAtriumMap} from '../js/bcs-atrium-map.mjs';
test('diagram matches modeled gallery and stair coordinates',()=>{
 assert.equal(atriumMapLevel(0),3);
 assert.equal(atriumMapLevel(ATRIUM_MAP_GALLERY),4);
 assert.equal(atriumMapLevel(ATRIUM_MAP_GALLERY-.06),3);
 assert.ok(ATRIUM_GALLERY_DECKS.every(r=>r[0]>=ATRIUM_BOUNDS[0]&&r[1]<=ATRIUM_BOUNDS[1]&&r[2]>=ATRIUM_BOUNDS[2]&&r[3]<=ATRIUM_BOUNDS[3]));
 assert.ok(ATRIUM_GALLERY_DECKS.every(r=>!(r[0]<0&&r[1]>0&&r[2]<0&&r[3]>0)));
 assert.deepEqual(ATRIUM_STAIRS,[-17,-14,-5.4,6.10]);
 assert.equal(atriumMapHeading(.584,.584),0);
});
test('compact and high-DPI maps fit the room while retaining header/footer',()=>{
 for(const [w,h] of [[128,128],[176,176],[352,352],[128,110]]){
   const {unit,s,ox,oy}=atriumMapLayout(w,h);
   assert.ok(s>0&&ox-17*s>=8*unit&&ox+17*s<=w-8*unit);
   assert.ok(oy-13*s>17*unit&&oy+12*s<h-15*unit);
 }
});
test('floor-specific labels and player arrow are drawn using canvas operations',()=>{
 for(const floor of [3,4]) {
   const labels=[], rotations=[];
   const g=new Proxy({fillText(t){labels.push(t)},rotate(a){rotations.push(a)}},{get(t,k){return k in t?t[k]:(()=>{})}});
   drawAtriumMap(g,128,128,{x:0,y:floor===4?4.95:0,z:0,heading:Math.PI/2});
   assert.ok(labels.includes('46 · FLOOR '+floor));
   assert.ok(labels.includes('L'));
   assert.equal(labels.includes('E'),floor===3);
   assert.equal(labels.includes('OPEN'),floor===4);
   assert.deepEqual(rotations,[-Math.PI/2]);
 }
});
