import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('Breakerspace recessed lab visual is bounded to existing exhibit case and not walkable',()=>{
 const source=readFileSync(new URL('../js/corridor.js',import.meta.url),'utf8');
 const start=source.indexOf('if(breakerspace) {');
 const end=source.indexOf('start=right;\n          continue;',start);
 const body=source.slice(start,end);
 assert.match(body,/const depth=3\.35/);
 assert.match(body,/face\(-depth\)/);
 assert.match(body,/face\(-1\.43\)/);
 assert.match(body,/Breakerspace corridor glass/);
 assert.match(body,/breakerStations\(left,right\)/);
 assert.match(body,/INTERACTIVE EXHIBIT  ·  ACTION \/ E/);
 assert.doesNotMatch(body,/RECTS|solidAt|groundAt|BREAKERSPACE_CASE\s*=/);
});
