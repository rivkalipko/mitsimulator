// Three r160 supports update ranges in scalar components, not byte offsets.
// https://github.com/mrdoob/three.js/blob/r160/src/renderers/webgl/WebGLAttributes.js
// Vegetation rewrites the entire visible prefix when regenerated. Discard an
// earlier pending range when shrinking before a render: nothing in the inactive
// tail can be drawn, and any subsequent growth rewrites that tail.
export function uploadInstancePrefix(mesh,count) {
  mesh.count=count;
  // A zero-instance draw cannot read stale data. Do not clear a previously
  // queued nonempty range: r160 would treat an empty list as a full upload.
  if(count<=0)return;
  for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
    if(!attr)continue;
    attr.clearUpdateRanges();
    attr.addUpdateRange(0,count*attr.itemSize);
    attr.needsUpdate=true;
  }
}
