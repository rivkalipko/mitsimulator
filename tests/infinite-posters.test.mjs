import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BOARD_PROFILES,boardProfile,boardPosterLayout} from '../js/infinite-posters.mjs';
test('multiple board proportions remain within ordinary corridor wall bays',()=>{
  assert.equal(BOARD_PROFILES.length,4);
  for(const {width,height} of BOARD_PROFILES){
    assert.ok(width>1.5&&width<3.5);
    assert.ok(height<=1.3);
    // Existing door centers separated by 6.9m, boards 3.18m after preceding.
    assert.ok(3.18-width/2>.7 && 6.9-3.18-width/2>.7);
  }
  const p=Array.from({length:12},(_,i)=>boardProfile(i+66,-1));
  assert.equal(new Set(p).size,4);
  assert.deepEqual(p,Array.from({length:12},(_,i)=>boardProfile(i+66,-1)));
});
test('four distinct original fictional board layouts retain paper inside edges',()=>{
  const layouts=[0,1,2,3].map(boardPosterLayout);
  assert.deepEqual(layouts.map(l=>l.length),[27,14,25,1]);
  for(const layout of layouts)for(const p of layout){
    assert.ok(p.x-p.w/2>.005&&p.x+p.w/2<.995);
    assert.ok(p.y-p.h/2>.005&&p.y+p.h/2<.995);
    assert.ok(Math.abs(p.angle)<.05);
    assert.ok(p.design>=0&&p.design<6);
  }
});
test('active hallway uses original boards only in free walls; no physics or room changes',()=>{
  const c=readFileSync(new URL('../js/corridor.js',import.meta.url),'utf8');
  assert.match(c,/paintBoard\(g,c\.width,c\.height,seed\)/);
  assert.match(c,/const \{width,height\}=BOARD_PROFILES\[profile\]/);
  assert.match(c,/if \(free\(bx,width\/2\+\.06\)\)/);
  assert.match(c,/instance\(boardG,notices\[profile\]/);
  assert.match(c,/const RECTS = \[\[0, CORRIDOR_LEN, -W \/ 2, W \/ 2\]/);
  assert.match(c,/const bx=x\+3\.18/);
  assert.match(c,/const notices = \[0,1,2,3\]/);
});
