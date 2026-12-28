import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STATA_FINISH,stataFacadeFinish} from '../js/stata-finish.mjs';
test('brushed, polished, painted and glass finish are separate bounded materials',()=>{
 assert.ok(STATA_FINISH.polished.roughness<STATA_FINISH.brushed.roughness);
 assert.ok(STATA_FINISH.brushed.metalness<STATA_FINISH.polished.metalness);
 assert.ok(STATA_FINISH.painted.metalness<.2);
 assert.ok(STATA_FINISH.glass.metalness<.25);
 for(const f of Object.values(STATA_FINISH))for(const [k,v] of Object.entries(f))
   assert.ok(Number.isFinite(v)&&v>=0&&v<=(k==='envMapIntensity'?1.5:1));
});
test('Stata-only facade material hook preserves shared base and reuses a single custom material',()=>{
 const base={};let made=0;
 const make=()=>{made++;return {onBeforeCompile(shader){shader.uniforms.previous={value:true}},customProgramCacheKey:()=> 'base'};};
 const mat=stataFacadeFinish(base,make);
 assert.equal(stataFacadeFinish(base,make),mat);assert.equal(made,1);
 const shader={uniforms:{},fragmentShader:'  // ---------------- window geometry'};
 mat.onBeforeCompile(shader);
 assert.equal(shader.uniforms.previous.value,true);
 assert.match(shader.fragmentShader,/if \(fmat == 3.0 \|\| fmat == 7.0\)/);
 assert.match(shader.fragmentShader,/paintedStata/);
 assert.match(shader.fragmentShader,/stataJoint/);
 assert.equal(mat.customProgramCacheKey(),'base-stata-finish-v1');
});
test('active Stata custom renderer separates pane geometry from existing frame/steel batches',()=>{
 const read=p=>readFileSync(new URL('../js/'+p,import.meta.url),'utf8');
 const main=read('main.js'),audit=read('stata-audit.js'),vassar=read('stata-vassar-facades.js');
 assert.match(main,/'32', '45'/);assert.match(main,/buildStataBuilding\(world\)/);
 assert.match(audit,/windowBays\(ids,wallFront,surface,trim,glazing\)/);
 assert.match(audit,/addBox\(glazing, x\+ax\*\(projection\+\.016\)/);
 assert.match(audit,/\[glazing, 'Fitted storefront and bay glazing'/);
 assert.match(vassar,/buildTwins\(clad, caps, trim, glazing\)/);
 assert.match(vassar,/\[glazing, 'Twins fitted glazing'/);
 assert.match(audit,/stataFacadeFinish\(world.facadeMat,makeFacadeMaterial\)/);
 assert.match(read('stata-dreyfoos-bays.js'),/stataFacadeFinish\(world.facadeMat,makeFacadeMaterial\)/);
 assert.match(read('stata-east-facades.js'),/glazing, STATA_FINISH.glass/);
 assert.match(read('stata-passage.js'),/Dreyfoos lobby and corridor glazing', STATA_FINISH.glass/);
});
