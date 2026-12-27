import test from 'node:test';
import assert from 'node:assert/strict';
import {bindTouchButton} from '../js/movement-input.mjs';
import {readFileSync} from 'node:fs';
function button() {
 const events = {};
 return { addEventListener(t,f){events[t]=f}, setPointerCapture(){},
   fire(t, props={}){events[t]({button:0,pointerId:1,detail:1,preventDefault(){},...props})} };
}
test('hold owned by one pointer, with native accessibility click separate',()=>{
 const el=button();let down=0,up=0,tap=0;
 const reset=bindTouchButton(el,{enabled:()=>true,down:()=>down++,up:()=>up++,activate:()=>tap++});
 el.fire('pointerdown');el.fire('pointerdown',{pointerId:2});
 el.fire('pointerup',{pointerId:2});assert.equal(up,0);assert.equal(down,1);
 el.fire('lostpointercapture'); assert.equal(up,1);
 el.fire('click');assert.equal(tap,0);
 el.fire('click',{detail:0});assert.equal(tap,1);
 el.fire('pointerdown');reset();el.fire('pointerup');assert.equal(up,2);assert.equal(down,2);
});
test('toggle pointer/native activation each occur once and respect disabled state',()=>{
 const el=button();let count=0;let enabled=true;
 bindTouchButton(el,{enabled:()=>enabled,down:()=>count++});
 el.fire('pointerdown');el.fire('click');assert.equal(count,1);
 el.fire('click',{detail:0});assert.equal(count,2);
 el.fire('pointerdown',{button:2});assert.equal(count,2);
 enabled=false;el.fire('click',{detail:0});el.fire('pointerdown');assert.equal(count,2);
});
test('native jump and flight pulses, run pressed state and modal reset are wired',()=>{
 const s=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 const h=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(s,/tb\('tJump'.*touch\.jumpPressed = true; \}\);/);
 assert.match(s,/flightPulse\[direction\] = \.24/);
 assert.match(s,/for \(const release of touchButtonReleases\) release\(\)/);
 assert.match(s,/tRun'\)\.setAttribute\('aria-pressed', String\(touch\.run\)\)/);
 assert.match(h,/id="tRun" aria-pressed="false"/);
});
