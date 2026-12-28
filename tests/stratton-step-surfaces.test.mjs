import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { STRATTON_STEP_LEVEL, STRATTON_RISE, STRATTON_STEP_TILE_METRES, strattonFrontStep,strattonStepTones,strattonStepCourses,strattonStoneUV,strattonStoneTile } from '../js/stratton-step-surfaces.mjs';
test('all six existing approach levels and restrained step tones preserved',()=>{
  for(let k=0;k<6;k++){
    assert.equal(strattonFrontStep(STRATTON_STEP_LEVEL,k),.96-.145*(k+1));
    const t=strattonStepTones(k);
    assert.ok(t.tread>.97&&t.tread<1.03&&t.riser>.90&&t.riser<.96);
  }
  assert.equal(STRATTON_RISE,.145);
});
test('fine planar vertical riser UVs do not stretch the ground texture',()=>{
  const uv=strattonStoneUV([0,0,0,0,.145,0,1,0,0,0,0,.52],[0,0,1,0,0,1,0,1,0,0,1,0]);
  assert.equal(uv[3],.145/STRATTON_STEP_TILE_METRES);
  assert.equal(uv[4],1/STRATTON_STEP_TILE_METRES);
  assert.equal(uv[7],.52/STRATTON_STEP_TILE_METRES);
  for(const size of [128,256]){
    const a=strattonStoneTile(size),b=strattonStoneTile(size);
    assert.deepEqual(a,b);
    assert.equal(a.length,size*size*4);
    let min=255,max=0;
    for(let i=0;i<a.length;i+=4){assert.equal(a[i],a[i+1]);assert.equal(a[i],a[i+2]);assert.equal(a[i+3],255);min=Math.min(min,a[i]);max=Math.max(max,a[i]);}
    assert.ok(min>=218&&max<=248&&max-min>=10);
  }
});
test('joints partition exact mapped strips; no irregular broad color blocks',()=>{
  for(const [lo,hi] of [[.65,79.85],[22.45,60.43],[.9,47.35]]){
    const joints=strattonStepCourses(lo,hi);
    assert.equal(joints[0].a,lo);assert.ok(Math.abs(joints.at(-1).b-hi)<1e-8);
    for(let i=0;i<joints.length;i++){assert.ok(joints[i].b-joints[i].a>1.5&&joints[i].b-joints[i].a<1.8);if(i)assert.equal(joints[i-1].b,joints[i].a);}
  }
});
test('active W20 custom geometry uses dedicated stair material and unchanged walk support, other buildings untouched',()=>{
  const a=readFileSync(new URL('../js/west-site-details.js',import.meta.url),'utf8');
  const f=a.slice(a.indexOf('function studFront'),a.indexOf('function stratton'));
  assert.match(f,/studStep\(m,stud,\.65,79\.85,start,start\+\.52,\.015,y,k\);\s+walkable\(world,r,y\)/);
  assert.match(f,/studStep\(m,stud,22\.45,60\.43,v,v\+\.42,\.015,y,k\);\s+walkable\(world,ring,y\)/);
  assert.match(f,/studStep\(m,east,\.9,47\.35,end-\.49,end,\.016,y,k\);\s+walkable\(world,ring,y\)/);
  assert.match(f,/const count=19, width=\(u1-u0\)\/count/);
  const model=a.slice(a.indexOf('function stratton('),a.indexOf('function dormWall'));
  assert.match(model,/glazing\(m\.studGlass,m\.trim/);
  assert.doesNotMatch(model,/glazing\(m\.glass/);
  assert.match(a,/\['studStone','Stratton front stair stone'/);
  assert.match(a,/if\(key==='studStone'\)geometry.setAttribute\('uv'/);
  assert.match(a,/\['studGlass','Stratton reflective glazing'/);
  assert.doesNotMatch(a.slice(a.indexOf('function dormWall'),a.indexOf('export function buildWestSiteDetails')),/m\.studStone|m\.studGlass/);
});
