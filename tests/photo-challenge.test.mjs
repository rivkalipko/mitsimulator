import test from 'node:test';
import assert from 'node:assert/strict';
import {PHOTO_STOPS,photoCount,photoAnchor,challengeFrame,stampPhoto} from '../js/photo-challenge.mjs';
import {createPhotoCapture} from '../js/photo-capture.mjs';
const a={x:20,y:5,z:0},o={x:0,y:5,z:0},p={x:0,y:0,z:.6};
test('frame qualification is finite, centered, bounded-distance and sampled visibility',()=>{
  assert.equal(challengeFrame(a,o,p,()=>false),true);
  assert.equal(challengeFrame(a,o,{...p,x:.71},()=>false),false);
  assert.equal(challengeFrame(a,o,{...p,z:1.1},()=>false),false);
  assert.equal(challengeFrame(a,o,{...p,z:-1.1},()=>false),false);
  assert.equal(challengeFrame(a,o,p,x=>x>9&&x<11),false);
  assert.equal(challengeFrame({x:8,y:5,z:0},o,p,()=>false),false);
  assert.equal(challengeFrame({x:200,y:5,z:0},o,p,()=>false),false);
  assert.equal(challengeFrame(a,o,{...p,y:NaN},()=>false),false);
});
test('anchors derive only from actual modeled roof parts; no invented missing landmarks',()=>{
  const dome={cx:1,cz:2,top:10,roof:'dome'},shell={cx:4,cz:5,top:12,roof:'shell'};
  const world={greatDome:dome,byRef:new Map([['W16',{parts:[shell]}]]),roofAt:r=>r.top};
  assert.deepEqual(photoAnchor(PHOTO_STOPS[0],world),{x:1,y:10.35,z:2});
  assert.deepEqual(photoAnchor(PHOTO_STOPS[1],world),{x:4,y:12.35,z:5});
  assert.equal(photoAnchor(PHOTO_STOPS[2],world),null);
});
test('stamps only once for known subjects; completion uses current keys',()=>{
  const stamps={old:true,dome:1};
  assert.equal(photoCount(stamps),0);assert.equal(stampPhoto(stamps,'unknown'),'none');
  for(const [i,s] of PHOTO_STOPS.entries()){
    assert.equal(stampPhoto(stamps,s.id),i===2?'complete':'stamped');
    assert.equal(stampPhoto(stamps,s.id),'none');
  }
  assert.equal(photoCount(stamps),3);
});
test('capture metadata sampled on render only and delivered only on successful PNG, late cancel ignored',()=>{
  let done,samples=0;const statuses=[];
  const cap=createPhotoCapture({toBlob:cb=>done=cb},{createObjectURL:()=> 'blob:x',revokeObjectURL:()=>{}},(...args)=>statuses.push(args));
  const sample=()=>{samples++;return {subject:'dome',valid:true};};
  cap.afterRender(sample);assert.equal(samples,0);
  cap.request();assert.equal(samples,0);cap.afterRender(sample);assert.equal(samples,1);
  done(null);assert.deepEqual(statuses.at(-1),['error',null]);
  cap.request();cap.afterRender(sample);cap.cancel();done({});
  assert.deepEqual(statuses.at(-1),['idle',null]);
  cap.request();cap.afterRender(sample);done({});
  assert.deepEqual(statuses.at(-1),['ready','blob:x',{subject:'dome',valid:true}]);
});
