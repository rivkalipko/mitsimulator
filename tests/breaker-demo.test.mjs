import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEMOS,breakerDemoNear,demoValue,demoReading,tensileStress,drawBreakerDemo} from '../js/breaker-demo.mjs';
test('only grounded player near the north display case can open the corresponding exhibit',()=>{
  for(const [i,x] of [207.5,210.5,213.5].entries())assert.equal(breakerDemoNear({x,y:0,z:-1.2,onGround:true}).id,DEMOS[i].id);
  for(const player of [{x:205.8,y:0,z:-1},{x:215.2,y:0,z:-1},{x:210.5,y:0,z:1.2},{x:210.5,y:0,z:-2},{x:210.5,y:.6,z:-1.2}])assert.equal(breakerDemoNear({...player,onGround:true}),null);
  assert.equal(breakerDemoNear({x:210.5,y:0,z:-1.3,onGround:false}),null);
});
test('slider values clamp and distinctive tensile stages are illustrative',()=>{
  assert.equal(demoValue('fibres',100),8);
  assert.equal(demoValue('lattice',-2),1);
  assert.equal(demoValue('fracture','foo'),4);
  assert.equal(tensileStress(0),0);
  assert.ok(tensileStress(.15)>tensileStress(.025));
  assert.ok(tensileStress(.26)<tensileStress(.18));
  assert.equal(tensileStress(.29),0);
  assert.match(demoReading('fracture',0),/elastic/);
  assert.match(demoReading('fracture',30),/fracture/);
  assert.match(demoReading('fibres',8),/not higher optical resolution/);
});
test('all three canvas renderers respond to valid slider endpoints',()=>{
  for(const d of DEMOS)for(const value of [d.min,d.max]) {
    let labels=[],strokes=0;
    const ctx=new Proxy({fillText:t=>labels.push(t),stroke:()=>strokes++,createRadialGradient:()=>({addColorStop(){}})},{get:(t,k)=>k in t?t[k]:()=>{}});
    drawBreakerDemo(ctx,640,350,d.id,value);
    assert.ok(labels.includes('SIMULATED ILLUSTRATION'));
    if(d.id==='fracture')assert.ok(labels.includes('Relative stress'));
    if(d.id==='fibres')assert.ok(strokes>30);
  }
});
test('active UI has accessible controls; timed activities never open demo',()=>{
  const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8'),corridor=readFileSync(new URL('../js/corridor.js',import.meta.url),'utf8');
  assert.match(main,/!run && !flight && !photo && breakerDemoNear\(player\)/);
  assert.match(main,/openPanel\('breaker',exhibit.tab\)/);
  assert.match(main,/type="range"/);
  assert.match(main,/aria-live="polite"/);
  assert.match(main,/breakerReturn/);
  assert.match(corridor,/INTERACTIVE EXHIBIT  ·  ACTION \/ E/);
});
