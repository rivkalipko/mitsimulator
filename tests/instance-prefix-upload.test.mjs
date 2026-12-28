import test from 'node:test';
import assert from 'node:assert/strict';
import {uploadInstancePrefix} from '../js/instance-prefix-upload.mjs';

class Attribute{
  constructor(itemSize,capacity){
    this.itemSize=itemSize;this.array=new Float32Array(itemSize*capacity);
    this.gpu=new Float32Array(itemSize*capacity);this.updateRanges=[];this.version=0;
    this.sent=0;this.uploadedVersion=-1;
  }
  clearUpdateRanges(){this.updateRanges.length=0;}
  addUpdateRange(start,count){this.updateRanges.push({start,count});}
  set needsUpdate(value){if(value)this.version++;}
  upload(){
    if(this.uploadedVersion===this.version)return;
    // Match the r160 initial full bufferData and later bufferSubData contract.
    if(this.uploadedVersion<0||this.updateRanges.length===0){
      this.gpu.set(this.array);this.sent+=this.array.byteLength;
    }else{
      for(const {start,count} of this.updateRanges){
        this.gpu.set(this.array.subarray(start,start+count),start);this.sent+=count*4;
      }
      this.clearUpdateRanges();
    }
    this.uploadedVersion=this.version;
  }
}
const mesh=capacity=>({count:0,instanceMatrix:new Attribute(16,capacity),instanceColor:new Attribute(3,capacity)});
function rewrite(m,count,seed){
  for(const a of [m.instanceMatrix,m.instanceColor]){
    for(let i=0;i<count*a.itemSize;i++)a.array[i]=seed+i;
  }
  uploadInstancePrefix(m,count);
}
function render(m){
  for(const a of [m.instanceMatrix,m.instanceColor]){
    a.upload();
    assert.deepEqual(a.gpu.slice(0,m.count*a.itemSize),a.array.slice(0,m.count*a.itemSize));
  }
}
test('active vegetation prefixes match CPU state through growth, shrink, skipped render and restore',()=>{
  const m=mesh(16000);
  rewrite(m,1500,11);render(m);
  assert.equal(m.instanceMatrix.sent+m.instanceColor.sent,16000*19*4);
  rewrite(m,3000,22);
  rewrite(m,20,33);
  assert.deepEqual(m.instanceMatrix.updateRanges,[{start:0,count:320}]);
  assert.deepEqual(m.instanceColor.updateRanges,[{start:0,count:60}]);
  render(m);
  assert.equal(m.instanceMatrix.sent+m.instanceColor.sent,(16000+20)*19*4);
  rewrite(m,100,44);
  uploadInstancePrefix(m,0);
  // Keep the queued range until the render; no full-capacity fallback.
  assert.deepEqual(m.instanceMatrix.updateRanges,[{start:0,count:1600}]);
  render(m);
  const version=m.instanceMatrix.version;
  uploadInstancePrefix(m,0);assert.equal(m.instanceMatrix.version,version);
  rewrite(m,12000,55);render(m);
  assert.equal(m.count,12000);
  // New GPU after context restoration receives all CPU data, even when
  // no update is scheduled; after restore subsequent prefix uploads work.
  for(const a of [m.instanceMatrix,m.instanceColor])a.uploadedVersion=-1;
  render(m);rewrite(m,640,66);render(m);
});

test('post-initial transfer scales with active vegetation rather than capacity',()=>{
  for(const [capacity,count] of [[16000,5000],[2400,640]]){
    const m=mesh(capacity);
    rewrite(m,count,1);render(m);
    const before=m.instanceMatrix.sent+m.instanceColor.sent;
    rewrite(m,count,2);render(m);
    assert.equal(m.instanceMatrix.sent+m.instanceColor.sent-before,count*19*4);
    assert.ok(count*19*4<capacity*19*4);
  }
});
