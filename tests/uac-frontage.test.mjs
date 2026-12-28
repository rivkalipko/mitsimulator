import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { UAC_FRONTAGE, isUacFrontage, uacVaults, uacArch } from '../js/uac-frontage-layout.mjs';
test('source-supported north frontage confined to modeled west hallway with its existing boundary',()=>{
  const {left,right,side,front,back,top}=UAC_FRONTAGE;
  assert.equal(side,-1);assert.equal(front,-3.7/2);assert.ok(back<front);
  assert.ok(left>22&&right<58);
  assert.equal(top,3.9);
  assert.ok(isUacFrontage(22,98,-1));
  assert.ok(!isUacFrontage(22,98,1));
  assert.ok(!isUacFrontage(124,245,-1));
});
test('four curved timber vaults fit behind the frontage without encroaching on hallway',()=>{
  const vaults=uacVaults(),bounds=UAC_FRONTAGE;
  assert.equal(vaults.length,4);
  for(let i=0;i<vaults.length;i++){
    const v=vaults[i],r=v.width/2+.09;
    assert.ok(v.x-r>bounds.left && v.x+r<bounds.right);
    assert.ok(v.height+.09<bounds.top);
    assert.ok(bounds.front-.48-v.depth>=bounds.back);
    const a=uacArch(v),b=uacArch(v,.09);
    assert.equal(a.length,b.length);
    assert.deepEqual(a[0],[-v.width/2,0]);
    assert.deepEqual(a.at(-1),[v.width/2,0]);
    assert.ok(Math.abs(Math.max(...a.map(p=>p[1]))-v.height)<1e-10);
    assert.ok(Math.abs(Math.max(...b.map(p=>p[1]))-v.height-.09)<1e-10);
    if(i>0)assert.ok(vaults[i-1].x+vaults[i-1].width/2+.09<v.x-r);
  }
});
test('active hallway renderer replaces generic wall bays, retaining its existing physics and avoiding a false entrance',()=>{
  const corridor=readFileSync(new URL('../js/corridor.js',import.meta.url),'utf8');
  const render=readFileSync(new URL('../js/uac-frontage.js',import.meta.url),'utf8');
  assert.match(corridor,/import \{ buildUacFrontage \} from '\.\/uac-frontage\.js'/);
  assert.match(corridor,/cases = advising \? \[\[UAC_FRONTAGE\.left,UAC_FRONTAGE\.right\]\]/);
  assert.match(corridor,/if\(advising\) \{ buildUacFrontage\(scene,\{floor,ceil,wallX,add\}\); start=right; continue; \}/);
  assert.match(corridor,/const RECTS = \[\[0, CORRIDOR_LEN, -W \/ 2, W \/ 2\]/);
  assert.match(render,/Building 11 schematic frontage viewing glazing/);
  assert.match(render,/strip\(m\.blue,inside,inside,z,far,v\.x,true\)/);
  assert.match(render,/mesh\.name='Building 11 UAC vault frontage'/);
  assert.doesNotMatch(render,/addRail|addWalkSurface|teleport|actionKey|player\./);
});
