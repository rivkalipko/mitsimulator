import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
test('atrium soffit finish applies to underside only',()=>{
 const s=readFileSync(new URL('../js/bcs-atrium.js',import.meta.url),'utf8');
 assert.match(s,/float soffitY = mod\(h.y \+ .45 \+ 4.95 \* .5, 4.95\)/);
 assert.match(s,/smoothstep\(.98,1.,-N.y\)/);
 assert.match(s,/mix\(vec3\(1.\),vec3\(.36,.33,.30\),soffit\)/);
 assert.match(s,/wall\(x,z,w,d,y-.45,y\)/);
});
