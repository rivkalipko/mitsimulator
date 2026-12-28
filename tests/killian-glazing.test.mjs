import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {killianSashBays,KILLIAN_DOOR,killianGlassSurface,killianGridOpacity,KILLIAN_GRID_NEAR,KILLIAN_GRID_FAR} from '../js/killian-glazing.mjs';
const campus=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const part=campus.B.find(b=>b.ref==='10'&&b.h===21&&b.p.length===8);
const p=part.p, lengths=[];
for(let i=0;i<p.length;i+=2){const j=(i+2)%p.length;lengths.push(Math.hypot(p[j]-p[i],p[j+1]-p[i+1]));}
const pitch=(Math.max(...lengths)-4.8)/9, bottom=.9,top=15.5;
test('mapped Building 10 glazing preserves five tall and four split outer bays',()=>{
  const bays=killianSashBays(pitch,bottom,top);
  assert.equal(bays.length,13);
  assert.deepEqual(bays.filter(b=>b.door).map(b=>b.i),[-1,0,1]);
  assert.equal(bays.filter(b=>Math.abs(b.i)<3).length,5);
  assert.equal(bays.filter(b=>Math.abs(b.i)>=3).length,8);
  assert.equal(KILLIAN_DOOR.width,2.44);
  assert.ok(bays.reduce((n,b)=>n+b.panes.length,0)<700);
});
test('all reflective panes fit the existing sash and exclude the wooden door frame',()=>{
  for(const b of killianSashBays(pitch,bottom,top)){
    assert.ok(b.width<pitch);
    for(const p of b.panes){
      assert.ok(p.left<p.right&&p.bottom<p.top);
      assert.ok(p.left>=b.t-b.width/2&&p.right<=b.t+b.width/2);
      assert.ok(p.bottom>=b.lo&&p.top<=b.hi);
      if(b.door)assert.ok(p.left>=b.t+1.39-1e-8||p.right<=b.t-1.39+1e-8||p.bottom>=bottom+KILLIAN_DOOR.crestHeight-1e-8);
    }
  }
  assert.deepEqual(killianSashBays(2,bottom,top),[]);
});
test('active portico uses dedicated reflective standard material and preserves entry model',()=>{
  const a=readFileSync(new URL('../js/landmarks.js',import.meta.url),'utf8');
  assert.match(a,/killianGlazing\(stone, killianGlass, killianGrid, centralWindows, F,/);
  const i=a.indexOf('if(!killianGlass.empty)'), e=a.indexOf('eastCampusEntrances(stone, centralWindows, world);',i);
  const block=a.slice(i,e);
  assert.match(block,/MeshStandardMaterial\(\{vertexColors:true,roughness:\.19,metalness:\.36,envMapIntensity:1\.1\}\)/);
  assert.match(block,/killianGlass\.geometry\(\)/);
  assert.doesNotMatch(block,/PMREMGenerator|CubeCamera|RenderTarget/);
  assert.match(a,/F\.at\(0, 5\.5\); out\.lobby10 =/);
  const functionBlock=a.slice(a.indexOf('function killianGlazing('),a.indexOf('// Draw the bronze tracery'));
  assert.match(functionBlock,/wallPanel\(glass,F,pane.left,pane.right,\.102/);
  assert.doesNotMatch(functionBlock,/synthetic\(|solidFacadeBox\(|addBuilding\(/);
});

test('continuous underlying glass covers every bay except exact door cutout, no subpixel gaps',()=>{
  let total=0;
  for(const b of killianSashBays(pitch,bottom,top)){
    const surfaces=killianGlassSurface(b,bottom);
    total+=surfaces.length;
    assert.equal(surfaces.length,b.door?3:1);
    let area=0;
    for(const s of surfaces){
      assert.ok(s.left>=b.t-b.width/2&&s.right<=b.t+b.width/2);
      assert.ok(s.bottom>=b.lo&&s.top<=b.hi);
      if(b.door)assert.ok(s.left>=b.t+1.39-1e-8||s.right<=b.t-1.39+1e-8||s.bottom>=bottom+KILLIAN_DOOR.crestHeight-1e-8);
      area+=(s.right-s.left)*(s.top-s.bottom);
    }
    let expected=b.width*(b.hi-b.lo)-(b.door?2*1.39*(bottom+KILLIAN_DOOR.crestHeight-b.lo):0);
    assert.ok(Math.abs(area-expected)<1e-8);
  }
  assert.equal(total,19);
});
test('fine grid retains near look and disappears smoothly before distant court view',()=>{
  assert.equal(killianGridOpacity(17),1);
  assert.equal(killianGridOpacity(KILLIAN_GRID_NEAR),1);
  assert.equal(killianGridOpacity((KILLIAN_GRID_NEAR+KILLIAN_GRID_FAR)/2),.5);
  assert.equal(killianGridOpacity(KILLIAN_GRID_FAR),0);
  assert.equal(killianGridOpacity(70),0);
  const s=readFileSync(new URL('../js/landmarks.js',import.meta.url),'utf8');
  assert.match(s,/fbox\(grid,F,t-w\/2\+col\*dx/);
  assert.match(s,/fbox\(grid,F,t,\.13,lo\+row\*dy/);
  assert.match(s,/for\(const pane of killianGlassSurface\(bay,bottom\)\)/);
  assert.match(s,/diffuseColor\.a \*= 1\.0-smoothstep\(uGridNear,uGridFar,length\(vViewPosition\)\)/);
  assert.match(s,/killianGrid\.geometry\(\)/);
  assert.match(s,/transparent:true,depthWrite:false,alphaTest:\.005/);
});
