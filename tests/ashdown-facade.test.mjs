import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {ashdownFacade} from '../js/ashdown-facade.mjs';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
test('Ashdown material follows the recorded wings, floor count and glass bridge',()=>{
 const parts=data.B.filter(b=>b.ref==='NW35');
 const specs=parts.map(b=>ashdownFacade(b));
 assert.ok(parts.length>=20);
 assert.equal(specs.filter(s=>s.role==='brick').length,3);
 assert.equal(specs.filter(s=>s.role==='glass').length,1);
 for(let i=0;i<parts.length;i++){
  const b=parts[i],s=specs[i];assert.equal(s.floorH,3.6);
  if(!b.m)assert.ok(Math.abs(b.h/s.floorH-Math.round(b.h/s.floorH))<.001);
  if(b.mat==='metal')assert.equal(s.role,'aluminum');
 }
 assert.equal(ashdownFacade({mat:'glass'}).winW,1);
});
test('material role invariant to vertex ordering',()=>{
 const b=data.B.find(b=>b.ref==='NW35'&&b.mat==='metal');
 assert.deepEqual(ashdownFacade(b),ashdownFacade({...b,p:[...b.p].reverse()}));
});
