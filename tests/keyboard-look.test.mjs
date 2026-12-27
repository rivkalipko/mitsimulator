import test from 'node:test';
import assert from 'node:assert/strict';
import {keyboardLookAxes,lookVerticalDelta} from '../js/movement-input.mjs';
import {readFileSync} from 'node:fs';
const keys=(...codes)=>new Set(codes);
test('keyboard look leaves ground J menu and WASD movement untouched',()=>{
 assert.deepEqual(keyboardLookAxes(keys('KeyJ','KeyW'),false,false,false),{x:0,y:0});
 assert.deepEqual(keyboardLookAxes(keys('KeyU','KeyI','KeyW'),false,false,false),{x:-1,y:-1});
 assert.deepEqual(keyboardLookAxes(keys('KeyO','KeyK'),false,false,false),{x:1,y:1});
 assert.deepEqual(keyboardLookAxes(keys('KeyU','KeyO','KeyI','KeyK'),false,false,false),{x:0,y:0});
});
test('flight retains prior axes and invert flips vertical only',()=>{
 assert.deepEqual(keyboardLookAxes(keys('KeyJ','KeyK'),true,true,false),{x:-1,y:-1});
 assert.deepEqual(keyboardLookAxes(keys('KeyL','KeyI'),true,false,false),{x:1,y:-1});
 assert.deepEqual(keyboardLookAxes(keys('KeyO','KeyK'),false,true,false),{x:1,y:-1});
 assert.equal(lookVerticalDelta(3,false),3); assert.equal(lookVerticalDelta(3,true),-3);
});
test('modal suppresses held look, real settings persist and X levels the ground camera',()=>{
 assert.deepEqual(keyboardLookAxes(keys('KeyJ','KeyK'),true,false,true),{x:0,y:0});
 assert.deepEqual(keyboardLookAxes(keys('KeyO','KeyI'),false,false,true),{x:0,y:0});
 const s=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 assert.match(s,/if \(state === 'play' && !flight && !overlay\) \{\n    const turn = keyboardLookAxes/);
 assert.match(s,/case 'KeyX': cam\.pitch = 0; cam\.lastLook = time;/);
 assert.match(s,/case 'KeyJ': openPanel\('missions'\)/);
 assert.match(s,/settings\.invertLookY = e\.target\.checked; saveSettings\(\)/);
});
