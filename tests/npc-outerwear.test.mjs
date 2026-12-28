import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {npcOuterwear,garmentKind,CREW_NECKLINE,JACKET_COLLAR,ZIPPER_HEIGHTS} from '../js/npc-outerwear.mjs';
test('deterministic NPC-only garments include all three types throughout existing corridor population',()=>{
  const variants=Array.from({length:26},(_,i)=>npcOuterwear(500+i));
  assert.equal(variants[0],'crewneck');
  assert.equal(variants[2],'jacket');
  assert.equal(variants[3],'hoodie');
  assert.equal(variants.filter(v=>v==='crewneck').length,7);
  assert.equal(variants.filter(v=>v==='jacket').length,7);
  assert.equal(variants.filter(v=>v==='hoodie').length,12);
  assert.deepEqual(variants,Array.from({length:26},(_,i)=>npcOuterwear(500+i)));
  assert.equal(garmentKind(), 'hoodie');
  assert.equal(garmentKind('unknown'), 'hoodie');
  assert.equal(garmentKind('crewneck'), 'crewneck');
});
test('outerwear dimensions fit existing torso and neck range, and zip remains on torso',()=>{
  assert.ok(CREW_NECKLINE.front<CREW_NECKLINE.back);
  assert.ok(CREW_NECKLINE.thickness<.012);
  assert.ok(JACKET_COLLAR.at(-1)[0]<1.56);
  for(const [y,rx,rz] of JACKET_COLLAR){assert.ok(y>1.44&&rx<.10&&rz<.08);}
  assert.ok(ZIPPER_HEIGHTS[0]>.94&&ZIPPER_HEIGHTS.at(-1)<=1.487);
  assert.ok(ZIPPER_HEIGHTS.every((y,i)=>i===0||y>ZIPPER_HEIGHTS[i-1]));
});
test('active player fallback still hoodie, NPCs derived separately and single skinned/low meshes untouched',()=>{
  const a=readFileSync(new URL('../js/actors.js',import.meta.url),'utf8');
  const c=readFileSync(new URL('../js/character-model.js',import.meta.url),'utf8');
  assert.match(a,/outerwear: npcOuterwear\(seed\)/);
  assert.match(a,/const L = \{ \.\.\.randomLook\(1\), outerwear: 'hoodie', \.\.\.look \}/);
  assert.match(a,/const skinned = new THREE\.SkinnedMesh\(makeMesh\(true\), personSkinMat\)/);
  assert.match(a,/const low = new THREE\.Mesh\(makeMesh\(false\), personMat\)/);
  assert.match(c,/const garment = garmentKind\(look\.outerwear\)/);
  assert.match(c,/const torso = \[part\(detail \? sweaterFull : sweaterLow, top\)\]/);
  assert.match(c,/if \(garment === 'hoodie'\) \{\s*if \(detail\) torso\.push\(part\(hood, darkCloth\)/);
  assert.match(c,/else if \(garment === 'crewneck'\)/);
  assert.match(c,/part\(detail\?jacketCollar:jacketCollarLow,binding\)/);
  assert.match(c,/if \(look\.backpack\)/);
});
