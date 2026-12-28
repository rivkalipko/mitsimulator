// A schematic anamorphic neuroscience installation inspired by the optical
// principle documented at https://mcgovern.mit.edu/2016/05/23/schwerpunkt/.
// Original procedural geometry, not a survey or reproduction of the sculpture.
export const BRAIN_VIEW=Object.freeze({x:0,y:1.62,z:7.6});
const TAU=2*Math.PI;
const fract=x=>x-Math.floor(x);
const rand=n=>fract(Math.sin(n*127.1+19.7)*43758.5453);
export function brainNodes() {
  const result=[];
  // Two elliptical hemispheres with scalloped outer edges. Keep a subtle
  // central fissure; a golden-angle fill distributes the rest of the forms.
  for(const side of [-1,1]) for(let i=0;i<50;i++){
    const j=result.length,a=i*2.39996323,r=Math.sqrt((i+.5)/50);
    const edge=1+.07*Math.sin(5*a)+.04*Math.cos(9*a);
    const u=side*(.022+.21*(1+r*edge*Math.cos(a)));
    const v=.64+.235*r*edge*Math.sin(a)-.025*Math.abs(u);
    // Different depths make the projected outline dissolve when walking away.
    const depth=5.8+6.0*rand(j+12);
    const x=BRAIN_VIEW.x+u*depth,y=BRAIN_VIEW.y+v*depth,z=BRAIN_VIEW.z-depth;
    result.push({x,y,z,u,v,depth,radius:depth*.009,azimuth:TAU*rand(j+73)});
  }
  return result;
}
export function projectBrainNode(node,view=BRAIN_VIEW){
  const d=view.z-node.z;
  if(d<=0)return null;
  return [(node.x-view.x)/d,(node.y-view.y)/d];
}
