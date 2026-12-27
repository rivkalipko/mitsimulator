import test from 'node:test';
import assert from 'node:assert/strict';
import { createPhotoCapture } from '../js/photo-capture.mjs';

function fixture() {
  let done, calls=0, serial=0;
  const frames=[], revoked=[];
  const canvas={toBlob(callback,type){calls++; assert.equal(type,'image/png'); done=callback;}};
  const url={createObjectURL(){ return 'blob:'+ ++serial; },revokeObjectURL(v){revoked.push(v);}};
  const capture=createPhotoCapture(canvas,url,(...args)=>frames.push(args));
  return {canvas,capture,frames,revoked, finish:(blob={})=>done(blob), count:()=>calls};
}
test('capture only follows an explicit request after rendering; never downloads',()=>{
  const f=fixture();
  f.capture.afterRender(); assert.equal(f.count(),0);
  assert.equal(f.capture.request(),true); assert.equal(f.capture.request(),false);
  assert.equal(f.count(),0);
  f.capture.afterRender(); f.capture.afterRender(); assert.equal(f.count(),1);
  f.finish();
  assert.deepEqual(f.frames,[['pending',null],['ready','blob:1']]);
});
test('replacing or leaving the current photo releases local URLs',()=>{
  const f=fixture();
  f.capture.request(); f.capture.afterRender(); f.finish();
  f.capture.request(); assert.deepEqual(f.revoked,['blob:1']);
  f.capture.afterRender(); f.finish();
  f.capture.cancel(); assert.deepEqual(f.revoked,['blob:1','blob:2']);
});
test('leaving while encoding ignores late results and allows a fresh capture',()=>{
  const f=fixture();
  f.capture.request(); f.capture.afterRender(); f.capture.cancel(); f.finish();
  assert.deepEqual(f.frames,[['pending',null],['idle',null]]);
  assert.equal(f.capture.request(),true);
});
test('null or security-error capture reports failure and can retry',()=>{
  const f=fixture();
  f.capture.request(); f.capture.afterRender(); f.finish(null);
  assert.deepEqual(f.frames.at(-1),['error',null]);
  f.canvas.toBlob=()=>{throw Error('tainted');};
  f.capture.request(); f.capture.afterRender();
  assert.deepEqual(f.frames.at(-1),['error',null]);
  assert.equal(f.capture.request(),true);
});
