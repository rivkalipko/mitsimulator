import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { atriumLiftNear,atriumExitNear,atriumRoute,floorWalkable,LIFT_APPROACH,EXIT_APPROACH,GALLERY_Y } from '../js/bcs-atrium-navigation.mjs';

test('both grounded lift arrivals activate return, not airborne or beyond lobby',()=>{
  for(const y of [0,GALLERY_Y]){
    assert.ok(atriumLiftNear(-9,y,-8.95));
    assert.ok(atriumLiftNear(-9,y,-10.6));
    assert.ok(!atriumLiftNear(-9,y+.5,-8.95));
    assert.ok(!atriumLiftNear(-5,y,-8.95));
    assert.ok(!atriumLiftNear(-9,y,0));
    assert.ok(floorWalkable(-9,-8.95,y?4:3));
  }
  assert.ok(atriumExitNear(0,0,10.7));
  assert.ok(!atriumExitNear(0,GALLERY_Y,10.7));
  assert.ok(!atriumExitNear(4,0,10.7));
});
test('actual atrium approach routes avoid modeled obstacles and void on each floor',()=>{
  for(const [x,z,floor,target] of [[2,6.6,3,LIFT_APPROACH],[-9,-8.95,3,EXIT_APPROACH],[-9,-8.95,4,LIFT_APPROACH],[14.5,8,4,LIFT_APPROACH],[-13,3,4,LIFT_APPROACH]]) {
    const path=atriumRoute(x,z,floor,target);
    assert.ok(path.length>=2);
    for(let i=1;i<path.length;i++){
      const [ax,az]=path[i-1],[bx,bz]=path[i],n=Math.ceil(Math.hypot(bx-ax,bz-az)*4);
      for(let j=0;j<=n;j++)assert.ok(floorWalkable(ax+(bx-ax)*j/n,az+(bz-az)*j/n,floor));
    }
  }
  assert.deepEqual(atriumRoute(0,0,4,LIFT_APPROACH),[]);
  assert.ok(!floorWalkable(-1,-8.2,3));
  assert.ok(!floorWalkable(8.1,1.1,3));
  assert.ok(!floorWalkable(0,0,4));
});
test('active transfer uses grounded safe lobby and explicit dashed target state',()=>{
  const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  const scene=readFileSync(new URL('../js/bcs-atrium.js',import.meta.url),'utf8');
  const map=readFileSync(new URL('../js/bcs-atrium-map.mjs',import.meta.url),'utf8');
  assert.match(main,/!run && !flight && !photo && !player.swimming && player.onGround && world.bcsAtrium\?\.interaction\(player\)/);
  assert.match(main,/world.bcsAtrium.guideTarget=transfer.guideTarget/);
  assert.match(scene,/const lookout = destination\(-9, -8.95, gallery/);
  assert.match(scene,/const lobby = destination\(-9, -8.95, 0/);
  assert.match(scene,/if \(atriumLiftNear\(x,y,z\)\)/);
  assert.match(map,/atriumRoute\(actor.x,actor.z,level,target\)/);
});
