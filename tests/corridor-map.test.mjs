import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CORRIDOR_ROOMS,CORRIDOR_STOPS,corridorGuideWalkable,corridorRoute,corridorGuideStep,drawCorridorMap} from '../js/corridor-map.mjs';
test('map uses existing modeled building sequence and every destination is walkable',()=>{
  assert.deepEqual(CORRIDOR_ROOMS.map(r=>r.id),['7','3','10','4','8']);
  assert.equal(CORRIDOR_STOPS.filter(s=>s.kind==='exit').length,3);
  for(const s of CORRIDOR_STOPS)assert.ok(corridorGuideWalkable(s));
});
test('routes avoid modeled lobby pillars, walls and case and follow centerline when needed',()=>{
  for(const p of [{x:-8,z:0},{x:5,z:8},{x:111,z:9.75},{x:243,z:0}])for(const s of CORRIDOR_STOPS){
    const route=corridorRoute(p,s.id);assert.ok(route&&route.metres>=Math.hypot(p.x-s.x,p.z-s.z)-1e-6);
    for(let i=1;i<route.path.length;i++){
      const a=route.path[i-1],b=route.path[i],n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*4));
      for(let j=0;j<=n;j++)assert.ok(corridorGuideWalkable({x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n}));
    }
  }
  assert.equal(corridorRoute({x:80,z:10},'west'),null);
  assert.equal(corridorRoute({x:-6.75,z:6.6},'west'),null);
  const r=corridorGuideStep({x:111,z:9.75},'east');assert.ok(r.next.z===0);
});
test('map renders both layouts, marks current heading and labels the modeled route',()=>{
  for(const compact of [false,true]){
    const labels=[],rotations=[],ctx=new Proxy({fillText(t){labels.push(t)},rotate(v){rotations.push(v)}},{get(t,k){return k in t?t[k]:()=>{};}});
    drawCorridorMap(ctx,compact?176:720,compact?176:320,{x:111,z:0,heading:1.4},'east',compact);
    assert.ok(labels.includes('WEST')&&labels.includes('EAST'));
    assert.ok(labels.includes(compact?'M · Indoor map':'Game layout · 251 m spine'));
    assert.deepEqual(rotations,[-1.4]);
  }
});
test('indoor map chooses existing modal and mark cannot invoke travel',()=>{
  const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  assert.match(main,/openPanel\('corridorMap'\); return;/);
  const branch=main.slice(main.indexOf("if (panelKind === 'corridorMap')"),main.indexOf("else if (panelKind === 'breaker')"));
  assert.match(branch,/if \(!inside \|\| timedTravelLocked\(run\)\) return;/);
  assert.match(branch,/corridorGuide=btn.dataset.corridorStop/);
  assert.doesNotMatch(branch,/teleport\(|leaveCorridor\(/);
  assert.match(main,/else \{ mithengePreview = null; corridorGuide = null; \}/);
});
