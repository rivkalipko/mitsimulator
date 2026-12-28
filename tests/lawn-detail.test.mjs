import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LAWN_DETAIL_SIZE,LAWN_DETAIL_NEAR,LAWN_DETAIL_FAR,lawnDetailFade,applyLawnDetail} from '../js/lawn-detail.mjs';
import {applySnowCover} from '../js/snow-cover.mjs';
test('world detail fades by distance and projected footprint to avoid far shimmer',()=>{
  assert.equal(lawnDetailFade(2,.01),1);
  assert.equal(lawnDetailFade(LAWN_DETAIL_FAR,.01),0);
  assert.equal(lawnDetailFade(2,.11),0);
  assert.ok(lawnDetailFade((LAWN_DETAIL_NEAR+LAWN_DETAIL_FAR)/2,.04)>0);
  assert.ok(lawnDetailFade((LAWN_DETAIL_NEAR+LAWN_DETAIL_FAR)/2,.04)<.5);
  assert.notEqual(5/LAWN_DETAIL_SIZE,Math.round(5/LAWN_DETAIL_SIZE));
});
test('material hooks compose with snow and earlier shaders; only one explicit mip gradient sample',()=>{
  const material={onBeforeCompile(s){s.uniforms.previous={value:1}},customProgramCacheKey:()=> 'base'};
  const detail={},snow={value:.2};
  applyLawnDetail(material,detail);applySnowCover(material,snow);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>\n#include <color_fragment>'};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uLawnDetail.value,detail);
  assert.equal(shader.uniforms.uGroundSnow,snow);
  assert.equal(shader.uniforms.previous.value,1);
  assert.match(material.customProgramCacheKey(),/base-lawn-detail-v1-snow-cover-v1/);
  assert.equal((shader.fragmentShader.match(/textureGrad\(/g)||[]).length,1);
  assert.ok(shader.fragmentShader.indexOf('textureGrad')<shader.fragmentShader.indexOf('if (uGroundSnow'));
  assert.ok(shader.fragmentShader.indexOf('dFdx')<shader.fragmentShader.indexOf('if(lawnDetailFade'));
  assert.match(shader.vertexShader,/modelMatrix\*vec4\(transformed,1.0\)/);
});
test('only existing lawn material attaches fine detail, preserving terrain and wet response',()=>{
  const world=readFileSync(new URL('../js/world.js',import.meta.url),'utf8');
  const textures=readFileSync(new URL('../js/textures.js',import.meta.url),'utf8');
  assert.match(world,/applyLawnDetail\(lawnMat, GT\.grass\.detail\);\n    applySnowCover\(lawnMat/);
  assert.match(textures,/res\.grass\.detail=tex\(detail,\{srgb:false\}\)/);
  assert.match(textures,/tilePaint\(x,y,len\+2,D/);
  assert.match(world,/this\.wetMaterials = \[groundMat, roadMat, walkMat, pathMat, brickMat, hockfieldMat\]/);
});
