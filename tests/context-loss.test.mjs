import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
const handler = source.slice(source.indexOf('let graphicsLost = false;'), source.indexOf('const scene = new THREE.Scene();'));
const setup = Function('canvas', 'document', '$', 'window', 'sfx', 'initialState', 'let state=initialState;' + handler + 'return () => ({graphicsLost,state});');

test('graphics-loss event disables play, audio and pointer lock; reveals recovery', () => {
  let lost, prevented = 0, exited = 0, muted = false;
  const screens = { title: { hidden:false }, loading: { hidden:true } };
  const msg = [];
  const canvas = { inert:false, addEventListener(name, callback) { assert.equal(name, 'webglcontextlost'); lost = callback; }};
  const status = setup(canvas, {pointerLockElement:canvas, exitPointerLock(){exited++;}},
    id=>screens[id], {showSimulatorLoadError:m=>msg.push(m)}, {setEnabled:v=>{muted=v===false;}},'play');
  assert.equal(status().graphicsLost, false);
  lost({preventDefault(){prevented++;}});
  assert.deepEqual(status(), {graphicsLost:true,state:'graphics-lost'});
  assert.equal(prevented,1);
  assert.equal(exited,1);
  assert.equal(muted,true);
  assert.equal(canvas.inert,true);
  assert.equal(screens.title.hidden,true);
  assert.equal(screens.loading.hidden,false);
  assert.match(msg[0], /Reload/);
});

test('frame loop does not schedule further work after graphics loss', () => {
  const start = source.slice(source.indexOf('function loop(t)'),source.indexOf('  const frameSeconds',source.indexOf('function loop(t)')));
  const loopOnce = Function('graphicsLost','requestAnimationFrame',start+'\n}\nloop(0);');
  let scheduled=0;
  loopOnce(true,()=>scheduled++);
  assert.equal(scheduled,0);
  loopOnce(false,()=>scheduled++);
  assert.equal(scheduled,1);
});

test('loss during boot is left to the startup retry handler', () => {
  let lost;
  let prevented=0;
  const canvas={addEventListener(_event, cb){lost=cb;}};
  const status=setup(canvas,{},()=>{throw Error('Unexpected screen change');},{},{setEnabled(){throw Error('Unexpected audio update');}},'loading');
  lost({preventDefault(){prevented++;}});
  assert.equal(prevented,1);
  assert.deepEqual(status(),{graphicsLost:false,state:'loading'});
});
