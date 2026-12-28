import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTACT_LIMIT,CONTACT_RADIUS,contactGrid,nearbyContacts,contactSupport,contactStrength} from '../js/contact-grounding.mjs';
import {readFileSync} from 'node:fs';
const a={x:0,z:0,feet:0,width:1,depth:1,yaw:0};
test('contact patch is supported at center and all corners; discontinuity, water and solids reject',()=>{
  const dry=()=>false,flat=()=>0;
  assert.equal(contactSupport(a,flat,dry,dry),.008);
  assert.equal(contactSupport(a,x=>x>.3?.10:0,dry,dry),null);
  assert.equal(contactSupport(a,flat,x=>x>.3,dry),null);
  assert.equal(contactSupport(a,flat,dry,x=>x>.3),null);
  assert.equal(contactSupport({...a,feet:1},flat,dry,dry),null);
  assert.equal(contactSupport(a,()=>NaN,dry,dry),null);
  assert.equal(contactSupport(a,flat,dry,(x,y,z)=>x===0&&z===0),.008);
});
test('spatial grid is local and accepts only finite fixture points',()=>{
  const grid=contactGrid([a,{...a,x:99},{...a,z:-33},{...a,x:NaN}]);
  const found=nearbyContacts(grid,{x:0,z:0});
  assert.equal(found.length,2);
  assert.ok(found.every(x=>x.d<=CONTACT_RADIUS));
});
test('distance and weather attenuate patch without negative opacity',()=>{
  assert.equal(contactStrength(0,0,0),1);assert.equal(contactStrength(CONTACT_RADIUS,0,0),0);
  assert.ok(contactStrength(0,1,1)<contactStrength(0,0,0));
  assert.ok(contactStrength(CONTACT_RADIUS-2,0,0)<1);
  assert.equal(CONTACT_LIMIT,32);
});
test('actual render uses low-only layer1 single instance batch, without a new cast shadow',()=>{
  const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  const render=readFileSync(new URL('../js/contact-grounding-render.js',import.meta.url),'utf8');
  assert.match(main,/settings\.quality==='low'&&view==='play'&&!inside&&!flight/);
  assert.match(main,/player\.onGround&&!player\.riding&&!player\.swimming&&!player\.climbing/);
  assert.match(render,/new THREE\.InstancedMesh\(geometry,material,CONTACT_LIMIT\)/);
  assert.match(render,/mesh\.layers\.set\(1\)/);
  assert.match(render,/depthWrite:false/);
  assert.doesNotMatch(render,/castShadow\s*=\s*true/);
});
