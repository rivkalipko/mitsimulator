import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const texture=readFileSync(new URL('../js/textures.js',import.meta.url),'utf8');
const world=readFileSync(new URL('../js/world.js',import.meta.url),'utf8');
test('mapped sidewalk UV repeats its authored six-metre tile, giving 1.5m slabs',()=>{
  const scale=Number(texture.match(/res\.concrete = \{[^\n]*size: (\d+)/)[1]);
  const joints=Number(texture.match(/const n = (\d+), step = S \/ n/)[1]);
  assert.equal(scale/joints,1.5);
  assert.match(world,/walks = new Acc\(true, GT\.concrete\.size\)/);
  assert.match(world,/u = x \/ this\.uvs; w = -z \/ this\.uvs/);
  // City of Cambridge typical spacing is 5 feet (1.524m); texture approximation is within 2%.
  assert.ok(Math.abs(scale/joints-1.524)/1.524<.02);
});
test('unclassified terrain derives a jointless map before any slab paint and has no joint normal',()=>{
  const i=texture.indexOf('res.concreteFallback =');
  assert.ok(i>texture.indexOf('speckle(g, S, S, 30000')&&i<texture.indexOf('const n = 4, step = S / n'));
  assert.match(texture,/fg\.drawImage\(c, 0, 0, S \/ 2, S \/ 2\)/);
  const base=world.match(/const groundMat = [^\n]+/)[0];
  assert.match(base,/map: GT\.concreteFallback\.map/);
  assert.doesNotMatch(base,/normalMap/);
  assert.match(world,/\[unpavedPaths, pathMat\]/);
  assert.match(world,/const pathMat = [^\n]*GT\.concreteFallback\.map/);
});
test('mapped footways retain slab relief, custom pavements and wet response',()=>{
  assert.match(world,/const walkMat = [^\n]*map: GT\.concrete\.map, normalMap: GT\.concrete\.normalMap/);
  assert.match(world,/const brickMat = [^\n]*GT\.pavers\.map/);
  assert.match(world,/const hockfieldMat = [^\n]*GT\.hockfieldPavers\.map/);
  assert.match(world,/\[hockfield, hockfieldMat\], \[bricks, brickMat\]/);
  assert.match(world,/wetMaterials = \[groundMat, roadMat, walkMat, pathMat, brickMat, hockfieldMat\]/);
});
test('grass macroscopic variations are subtle and all authored edges wrap in a consistent quality scale',()=>{
  const grass=texture.slice(texture.indexOf('// Grass, 5 m repeat'),texture.indexOf('// brick pavers, 3 m tile'));
  assert.match(grass,/const R=1024, scale=S\/R/);
  assert.match(grass,/g\.scale\(scale,scale\)/);
  assert.match(grass,/tilePaint\(x,y,r,R/);
  assert.match(grass,/tilePaint\(x,y,l\+3,R/);
  assert.doesNotMatch(grass,/blotches\(/);
  assert.match(grass,/\.075/);assert.match(grass,/\.05/);
});
