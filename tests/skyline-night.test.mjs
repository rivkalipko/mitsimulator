import test from 'node:test';
import assert from 'node:assert/strict';
import { skylineLateMix, skylineSuites } from '../js/skyline-night.mjs';
const hash=(i)=>{const x=Math.sin(i*12.9898+78.233)*43758.5453;return x-Math.floor(x);};
test('office suite atlas is deterministic, nonoverlapping and shared late subset',()=>{
 const suites=skylineSuites(hash);
 assert.deepEqual(skylineSuites(hash),suites);
 const panes=new Set();let late=0;
 for(const r of suites) for(const p of r.panes){
   assert.ok(r.floor>=0&&r.floor<64&&p.bay>=0&&p.bay<64&&p.alpha>=0&&p.alpha<=1);
   assert.ok(r.tone>=0&&r.tone<5);
   const key=r.floor*64+p.bay;assert.ok(!panes.has(key));panes.add(key);
   if(r.late) late++;
 }
 assert.ok(late>0&&late<panes.size*.5);
});
test('late skyline fade is continuous through midnight and all times bounded',()=>{
 assert.equal(skylineLateMix(19*60),0);
 assert.equal(skylineLateMix(2*60),1);
 assert.ok(Math.abs(skylineLateMix(1440-.001)-skylineLateMix(.001))<1e-4);
 assert.equal(skylineLateMix(8*60),0);
 for(let t=-1440;t<=2880;t+=5){ const a=skylineLateMix(t);assert.ok(a>=0&&a<=1);assert.ok(Math.abs(a-skylineLateMix(t+1440))<1e-10); }
});

test('all skyline materials share the evening/late map uniform and time clock',async()=>{
 const {readFile}=await import('node:fs/promises');
 const sky=await readFile(new URL('../js/skyline.js',import.meta.url),'utf8');
 const facade=await readFile(new URL('../js/facade.js',import.meta.url),'utf8');
 assert.match(sky,/sh\.uniforms\.uLateSkylineMix = skylineLateUniform/);
 assert.match(sky,/mix\(evening, texture2D\(uLateSkyline, vEmissiveMapUv\)\.rgb, uLateSkylineMix\)/);
 assert.match(facade,/skylineLateUniform\.value = skylineLateMix\(minutes\)/);
});
