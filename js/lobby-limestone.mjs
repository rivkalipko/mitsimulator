// Indiana limestone is documented on MIT's core and Massachusetts Avenue facade:
// https://news.mit.edu/1997/windows-0129
// https://news.mit.edu/2001/construction-1114
// The Indiana Limestone Institute describes muted natural grain/fossils, not
// prominent veining. This is a representative original microtexture, not a survey.
// https://www.indianalimestonecompany.com/Indiana_Limestone_Institute_of_America_ILIA_Handbook.pdf#page=12
export const STONE_TILE_METRES=1.5;
export function limestoneUV(positions,normals){
  const uv=[];
  // A single planar projection per triangle; adjacent co-planar stone
  // panels share world-space scale and orientation, not per-box stretching.
  for(let i=0;i<positions.length;i+=3){
    const nx=normals[i],ny=normals[i+1],nz=normals[i+2];
    const x=positions[i],y=positions[i+1],z=positions[i+2];
    if(Math.abs(ny)>=Math.max(Math.abs(nx),Math.abs(nz)))uv.push(x/STONE_TILE_METRES,-z/STONE_TILE_METRES);
    else if(Math.abs(nx)>=Math.abs(nz))uv.push(z/STONE_TILE_METRES,y/STONE_TILE_METRES);
    else uv.push(x/STONE_TILE_METRES,y/STONE_TILE_METRES);
  }
  return uv;
}
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
function hash(x,y){
  let n=Math.imul(x+11,0x45d9f3b)^Math.imul(y+17,0x27d4eb2d);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967295;
}
function tileNoise(u,v,frequency){
  const x=u*frequency,y=v*frequency,ix=Math.floor(x),iy=Math.floor(y);
  const a=((ix%frequency)+frequency)%frequency,b=((iy%frequency)+frequency)%frequency;
  const nextA=(a+1)%frequency,nextB=(b+1)%frequency;
  const s=smooth(x-ix),t=smooth(y-iy);
  return mix(mix(hash(a,b),hash(nextA,b),s),mix(hash(a,nextB),hash(nextA,nextB),s),t);
}
export function limestoneSample(u,v){
  const cloudy=tileNoise(u,v,6),grain=tileNoise(u,v,67),fine=tileNoise(u,v,191);
  const tiny=tileNoise(u,v,311),pits=Math.max(0,(tiny-.87)/.13);
  // Neutral grayscale map modulates existing limestone tints subtly.
  // No faux masonry seam grid or dark marble veins.
  const tone=.975+.018*(cloudy-.5)+.018*(grain-.5)+.013*(fine-.5)-.008*pits;
  const relief=.5+.05*(grain-.5)+.065*(fine-.5)-.024*pits;
  return {tone,relief};
}
export function limestoneTile(size){
  const albedo=new Uint8Array(size*size),height=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const s=limestoneSample(x/size,y/size),i=y*size+x;
    albedo[i]=Math.round(255*s.tone);height[i]=s.relief;
  }
  // Small finite-difference normal from periodic height field, already
  // at texture resolution so no additional image resampling is needed.
  const normal=new Uint8Array(size*size*4);
  const at=(x,y)=>height[((y+size)%size)*size+(x+size)%size];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(at(x-1,y)-at(x+1,y))*1.2,dy=(at(x,y+1)-at(x,y-1))*1.2;
    const l=Math.hypot(dx,dy,1),i=(y*size+x)*4;
    normal[i]=Math.round((dx/l*.5+.5)*255);
    normal[i+1]=Math.round((dy/l*.5+.5)*255);
    normal[i+2]=Math.round((1/l*.5+.5)*255);
    normal[i+3]=255;
  }
  return {albedo,normal};
}
