// Original procedural representation of MIT Chapel's rough waterstruck clinker.
// Source: https://listart.mit.edu/art-artists/mit-chapel-1954
// Close archival restoration: https://news.mit.edu/2016/mit-receives-six-historical-preservation-awards-0527
// The module uses the existing mapped geometry; brick/door dimensions are illustrative.
export const CHAPEL_BRICK = Object.freeze({ width: .202, height: .068, mortar: .008, columns: 24, rows: 24, pixelsX: 1024, pixelsY: 512 });
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const hash=(x,y,k=0)=>{const h=Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453;return h-Math.floor(h);};
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const mod=(x,n)=>((x%n)+n)%n;
export const CHAPEL_ARCH_COURSES=3;
export const CHAPEL_ARCH_COURSE=.054;
// Preserve the existing arch dimensions, symmetric arrangement and springline.
export const CHAPEL_ARCHES=Object.freeze([[0,.82,.96],...[-1,1].flatMap(sign=>
  [[3.40,2.13,2.04],[7.45,1.58,.49],[11.1,1.47,.86],[14.53,1.53,1.32],
    [18.32,1.84,1.71],[21.85,1.25,.85]].map(([u,w,h])=>[sign*u,w,h]))].sort((a,b)=>a[0]-b[0]).map(Object.freeze));
export function chapelArchHeight(arch,s,offset=0) {
  const [center,half,rise]=arch;
  return .32+(rise+offset)*Math.sqrt(Math.max(0,1-((s-center)/(half+offset))**2));
}
export function chapelArchUV(arch,s,offset) {
  const [center,half,rise]=arch;
  const theta=Math.asin(clamp((s-center)/(half+offset),-1,1));
  // Mean radius gives continuous metre-scale joints along the curved courses.
  return [theta*(half+rise)/2,offset*CHAPEL_BRICK.height/CHAPEL_ARCH_COURSE];
}
export function chapelClinkerTile() {
  const {width,height,mortar,columns,rows,pixelsX,pixelsY}=CHAPEL_BRICK;
  const rgba=new Uint8Array(pixelsX*pixelsY*4), elev=new Float32Array(pixelsX*pixelsY);
  for(let py=0;py<pixelsY;py++) {
    const Y=(py+.5)*rows/pixelsY,row=Math.floor(Y),fy=Y-row;
    for(let px=0;px<pixelsX;px++) {
      const X=(px+.5)*columns/pixelsX+.5*(row%2),col=Math.floor(X),fx=X-col;
      const c=mod(col,columns),r=mod(row,rows),variation=hash(c,r,1);
      const burnt=hash(c,r,2)<.12, fleck=hash(px,py,4)-.5;
      const warpX=(hash(c,r,3)-.5)*.019*Math.sin(fy*Math.PI);
      const warpY=(hash(c,r,5)-.5)*.085*Math.sin(fx*Math.PI);
      const edge=Math.min((.5-Math.abs(fx-.5+warpX))*width,(.5-Math.abs(fy-.5+warpY))*height);
      const body=smooth(mortar*.43,mortar*.77,edge);
      // Small overlapping color grains rather than contrast-heavy artificial dash marks.
      const fine=hash(Math.floor(px/2),Math.floor(py/2),6)-.5;
      const shade=(variation-.5)*30+fine*9+fleck*5;
      const brick=burnt?[107,76,68]:[158+shade,90+shade*.75,72+shade*.67];
      const grout=[145+fine*9,131+fine*9,116+fine*8];
      const i=py*pixelsX+px;
      for(let k=0;k<3;k++)rgba[i*4+k]=Math.round(clamp(mix(grout[k],brick[k],body),0,255));
      rgba[i*4+3]=255;
      elev[i]=body*(.65+hash(c,r,7)*.34)+fine*.045;
    }
  }
  const normals=new Uint8Array(rgba.length);
  const get=(x,y)=>elev[mod(y,pixelsY)*pixelsX+mod(x,pixelsX)];
  for(let y=0;y<pixelsY;y++)for(let x=0;x<pixelsX;x++){
    const nx=(get(x-1,y)-get(x+1,y))*.65,ny=(get(x,y-1)-get(x,y+1))*.46,n=Math.hypot(nx,ny,1);
    const i=(y*pixelsX+x)*4;
    normals[i]=Math.round(127.5*(1+nx/n));normals[i+1]=Math.round(127.5*(1+ny/n));
    normals[i+2]=Math.round(127.5*(1+1/n));normals[i+3]=255;
  }
  return {rgba,normals,width:pixelsX,height:pixelsY,repeatX:1/(width*columns),repeatY:1/(height*rows)};
}
// The opposite long faces of the mapped narthex intersect these existing
// approach footways. The pair of warm timber doors is visual only, not a new entrance.
export const CHAPEL_DOOR_APPROACHES=Object.freeze([[-147.5,135.2],[-144.8,141.3]].map(Object.freeze));
export function chapelDoorOnFace(f) {
  if(f.L<2.4 || Math.abs(f.nx)>.8 || f.low>.1 || f.high<2.5)return null;
  for(const [x,z] of CHAPEL_DOOR_APPROACHES){
    const dx=x-f.x,dz=z-f.z,u=dx*f.tx+dz*f.tz,d=dx*f.nx+dz*f.nz;
    if(d<-.15||d>4.2||u-.86<f.lo||u+.86>f.hi)continue;
    return {left:u-.86,right:u+.86,top:Math.min(f.high-.22,2.39)};
  }
  return null;
}
