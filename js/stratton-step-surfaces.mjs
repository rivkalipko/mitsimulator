// Stratton Student Center's broad granite/concrete forecourt and steps.
// MIT List (mass/terraces): https://listart.mit.edu/art-artists/stratton-student-center-1963
// Close photo: https://culturenow.org/site/4f0656c1-3240-41a7-829b-a2b787880c3d
// Approximate aggregate and restrained block seams from the photographs,
// not surveyed paver dimensions. The six legacy stair surfaces remain exact.
export const STRATTON_STEP_TILE_METRES=.85;
export const STRATTON_STEP_LEVEL=.96;
export const STRATTON_RISE=.145;
export function strattonFrontStep(level,k){return level-STRATTON_RISE*(k+1)}
export function strattonStepTones(k) {
  // Small variation between stone courses, not alternating painted stripes.
  return {tread:1+((k*7)%5-2)*.009,riser:.93+((k*3)%5-2)*.006};
}
export function strattonStepCourses(u0,u1) {
  const count=Math.max(1,Math.round((u1-u0)/1.64)),w=(u1-u0)/count;
  return Array.from({length:count},(_,i)=>({a:u0+i*w,b:u0+(i+1)*w}));
}
export function strattonStoneUV(positions,normals) {
  const uv=[];
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i],y=positions[i+1],z=positions[i+2],nx=normals[i],ny=normals[i+1],nz=normals[i+2];
    // Orient each planar side in its own actual tangent plane, rather than
    // mapping vertical faces with the ground plane x/z coordinates.
    if(Math.abs(ny)>.75)uv.push(x/STRATTON_STEP_TILE_METRES,z/STRATTON_STEP_TILE_METRES);
    else uv.push((-nz*x+nx*z)/STRATTON_STEP_TILE_METRES,y/STRATTON_STEP_TILE_METRES);
  }
  return uv;
}
const hash=(x,y)=>{
  let n=Math.imul(x+239,0x45d9f3b)^Math.imul(y+173,0x27d4eb2d);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967295;
};
export function strattonStoneTile(size) {
  const rgba=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const grain=hash(x,y),cluster=hash(Math.floor(x/2),Math.floor(y/2));
    // Light gray fine aggregate flecks, no macro grid. Mips fade naturally.
    const p=x+y*size, tone=Math.round(248-12*grain-11*cluster-(grain>.95?6:0));
    rgba.set([tone,tone,tone,255],p*4);
  }
  return rgba;
}
