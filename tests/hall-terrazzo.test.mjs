import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hallTerrazzoTile, HALL_TILE_METRES,HALL_TILE_PIXELS,HALL_LAMP,hallFixtureAt,hallReflectionWidths,HALL_FLOOR_SHADER} from '../js/hall-terrazzo.mjs';
test('original corridor terrazzo is a stable power-of-two, physically scaled fine aggregate',()=>{
  const {rgba,width,height,repeat}=hallTerrazzoTile();
  assert.equal(width,HALL_TILE_PIXELS);assert.equal(height,width);
  assert.equal(width&(width-1),0);
  assert.equal(rgba.length,width*height*4);
  assert.equal(repeat,4/HALL_TILE_METRES);
  let min=255,max=0,sum=0,n=0;
  for(let i=0;i<rgba.length;i+=4){assert.equal(rgba[i+3],255);min=Math.min(min,rgba[i]);max=Math.max(max,rgba[i]);sum+=rgba[i];n++;}
  assert.ok(max-min>65);assert.ok(sum/n>150&&sum/n<161);
  assert.ok(rgba.some((r,i)=>i%4===0&&r!==rgba[i+4]));
});
test('reflection uses existing fixture station centers, size and narrow cross-axis scatter',()=>{
  assert.equal(HALL_LAMP.spacing,4.4);
  assert.ok(Math.abs(hallFixtureAt(24.2)-24.2)<1e-9);
  assert.ok(Math.abs(hallFixtureAt(126.2)-126.2)<1e-9);
  assert.equal(hallFixtureAt(111),null);
  assert.equal(hallFixtureAt(100),null);
  assert.equal(hallFixtureAt(247),null);
  const near=hallReflectionWidths(4,.6),far=hallReflectionWidths(25,.15);
  assert.ok(near.x>near.z&&far.x>far.z);
  assert.ok(near.z<.065&&far.z<.235);
  assert.ok(far.x>near.x);
  assert.match(HALL_FLOOR_SHADER,/vec2\(\.675,\.0345\)/);
  assert.match(HALL_FLOOR_SHADER,/float image=exp\(-dot\(core,core\)\)/);
  assert.match(HALL_FLOOR_SHADER,/smoothstep\(45\.,105\.,travel\)/);
});
test('only active ordinary hall floor uses filtered texture and revised strip reflection, not lobby physics',()=>{
  const source=readFileSync(new URL('../js/corridor.js',import.meta.url),'utf8');
  assert.match(source,/const hallFloor = floorM\.clone\(\)/);
  assert.match(source,/const aggregate=hallTerrazzoTile\(\)/);
  assert.match(source,/THREE\.LinearMipmapLinearFilter/);
  assert.match(source,/tile\.generateMipmaps=true/);
  assert.match(source,/hallFloor\.map=tile/);
  assert.match(source,/HALL_FLOOR_SHADER\+'/);
  assert.match(source,/floor\(a,b,-wallZ,wallZ,0,hallFloor\)/);
  assert.match(source,/const RECTS = \[\[0, CORRIDOR_LEN, -W \/ 2, W \/ 2\]/);
  assert.match(source,/box\(lightM,x,3\.393,0,1\.35,\.042,\.069\)/);
});
