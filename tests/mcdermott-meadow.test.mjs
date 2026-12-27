import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {mcdermottDrifts,meadowClear,MEADOW_CENTER,DOT_RADIUS} from '../js/mcdermott-meadow-layout.mjs';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
test('McDermott drifts preserve all surveyed footways, building setbacks, Dot and Big Sail',()=>{
 const d=mcdermottDrifts(data);assert.ok(d.length>60&&d.length<120);
 for(const {x,z,r} of d){assert.ok(meadowClear(data,x,z,r));assert.ok(Math.hypot(x-MEADOW_CENTER[0],z-MEADOW_CENTER[1])>DOT_RADIUS+r);assert.ok(x>220&&x<286&&z> -70&&z< -8);}
 assert.deepEqual(d,mcdermottDrifts(data));
 assert.equal(new Set(d.map(p=>p.kind)).size,4);
});