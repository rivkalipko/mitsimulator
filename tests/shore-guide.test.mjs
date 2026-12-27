import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {nearbyShore,isShoreLand}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('../js/shore-guide.js',import.meta.url))).toString('base64'));
test('samples nearby dry ground and refines the closest sample',()=>{
 const p=nearbyShore({x:0,z:0},(x,z)=>x>=31&&Math.abs(z)<10);
 assert.ok(p.x>=31&&p.x<=34); assert.ok(Math.abs(p.z)<4);
});
test('search is finite and returns nothing when no mapped ground exists',()=>{
 let n=0; assert.equal(nearbyShore({x:0,z:0},()=>{n++;return false}),null); assert.ok(n<=5000);
 assert.equal(nearbyShore({x:NaN,z:0},()=>true),null);
});
test('shore candidate rejects water, bridges, obstacles and outside bounds',()=>{
 const fake={bounds:{x0:-100,x1:100,z0:-100,z1:100},isLand:(x,z)=>x>5,bridge:{onDeck:x=>x>20&&x<30},groundSurfaceAt:()=>0,waterAtHeight:()=>false,solidAt:x=>x>40&&x<50};
 assert.equal(isShoreLand(fake,10,0),true); for(const x of [0,5.1,25,45,98]) assert.equal(isShoreLand(fake,x,0),false);
});
