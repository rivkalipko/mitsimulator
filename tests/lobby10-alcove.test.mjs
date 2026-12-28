import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MEMORIAL_ALCOVE as a, MEMORIAL_ALCOVE_RECTS as rects, MEMORIAL_CASE as display, memorialCeiling } from '../js/lobby10-alcove.mjs';
const inside=(x,z,pad=.34)=>[[98,124,-6,14],...rects].some(([x0,x1,z0,z1])=>x>=x0+pad&&x<=x1-pad&&z>=z0+pad&&z<=z1-pad);
test('north alcove and short central portal are continuously walkable at avatar radius',()=>{
  for(let z=0;z>=a.portalBack+.34;z-=.05)assert(inside(111,z), 'blocked at '+z);
  for(let z=a.portalBack-.01;z>=a.portalBack-1;z-=.1)assert(!inside(111,z));
  assert(!inside(104,-8));assert(!inside(118,-8));
  assert(!inside(108,a.back-.4));assert(!inside(114,a.back-.4)); // closed lift doors
});
test('alcove is capped, closed, and leaves existing Lobby 10 room ceiling intact',()=>{
  assert.equal(memorialCeiling(111,0),15);
  assert.equal(memorialCeiling(108,-8),a.height);
  assert.equal(memorialCeiling(111,-12),a.portalHeight);
  assert(a.portalHeight>2.0&&a.height>a.portalHeight);
});
test('relocated case remains inside the room and off the central approach',()=>{
  assert(inside(display.x,display.z));assert(display.x+2<=a.x0);
  assert.equal(display.y,2.3);assert.equal(display.z,-3.8);
  const geometry=readFileSync(new URL('../js/corridor-lobbies.js',import.meta.url),'utf8');
  const item=readFileSync(new URL('../js/collectibles.js',import.meta.url),'utf8');
  const corridor=readFileSync(new URL('../js/corridor.js',import.meta.url),'utf8');
  assert(geometry.includes('b.box(dark,MEMORIAL_CASE.x,.50,MEMORIAL_CASE.z,4,1,1.2)'));
  assert(item.includes('pos = { ...MEMORIAL_CASE }'));
  assert(corridor.includes('...MEMORIAL_ALCOVE_RECTS')&&corridor.includes('memorialCeiling(x,z)'));
  assert(geometry.includes('wallX(a.portalX0,a.portalX1,a.portalBack,1,a.portalHeight,portalEnd)'));
});
