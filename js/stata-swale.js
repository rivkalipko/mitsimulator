import * as THREE from 'three';
import { Acc } from './world.js';
import { swalePlants } from './stata-swale-layout.mjs';

// Schematic planted biofilter, not a hydraulic or surveyed topographic model.
// Ground, footbridge and collision remain the existing mapped surfaces.
export function buildStataSwale(world) {
  const acc=new Acc(), winter=world.season==='winter', spring=world.season==='spring', fall=world.season==='fall';
  const soil=new THREE.Color(winter?'#71675b':'#554736');
  const reed=new THREE.Color(winter||fall?'#ad9860':'#668548'), dark=new THREE.Color('#3a593a');
  const leaf=new THREE.Color(winter?'#777b54':'#618343'), iris=new THREE.Color(spring?'#776da8':'#788653');
  const n=world.quality==='low'?5:8;
  for(const {x,z,r,kind} of swalePlants(world.data)){
    const y=world.gradeAt(x,z)+.055;
    if(!world.isLand(x,z)||world.isWater(x,z)||world.solidAt(x,y+.2,z))continue;
    // A shallow irregular earth patch avoids an implausible uniform green lawn.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=(i+1)*Math.PI/4;
      acc.tri(x,y,z,x+r*Math.cos(b),y,z+r*Math.sin(b),x+r*Math.cos(a),y,z+r*Math.sin(a),soil);
    }
    if(kind==='inkberry') {
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
        acc.quad([x+r*Math.cos(a),y+.08,z+r*Math.sin(a)],[x+r*.7*Math.cos(a),y+.46,z+r*.7*Math.sin(a)],
          [x+r*.7*Math.cos(b),y+.46,z+r*.7*Math.sin(b)],[x+r*Math.cos(b),y+.08,z+r*Math.sin(b)],dark);
        acc.tri(x+r*.7*Math.cos(a),y+.46,z+r*.7*Math.sin(a),x,y+.57,z,x+r*.7*Math.cos(b),y+.46,z+r*.7*Math.sin(b),leaf);
      }
      continue;
    }
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n+Math.sin(x+z)*.7, dx=Math.cos(a),dz=Math.sin(a);
      const h=kind==='oats'?(winter?.56:.92):kind==='iris'?(winter?.12:.53):winter?.13:.36;
      const w=kind==='fern'?.085:.028, spread=kind==='fern'?1:.68;
      const mid=[x+dx*r*.3,y+h*.77,z+dz*r*.3], tip=[x+dx*r*spread,y+h,z+dz*r*spread];
      const l=[mid[0]-dz*w,mid[1],mid[2]+dx*w],q=[mid[0]+dz*w,mid[1],mid[2]-dx*w];
      acc.tri(x,y,z,...l,...tip,kind==='oats'?reed:leaf);
      acc.tri(x,y,z,...tip,...q,dark);
      if(kind==='iris'&&spring&&i%2===0){
        const cy=tip[1]+.035;
        acc.tri(tip[0]-.06,cy,tip[2],tip[0],cy+.055,tip[2]+.04,tip[0]+.06,cy,tip[2],iris);
        acc.tri(tip[0],cy,tip[2]-.06,tip[0]+.04,cy+.055,tip[2],tip[0],cy,tip[2]+.06,iris);
      }
      if(kind==='oats'&&i%2===0&&!spring){
        const cy=tip[1]+.025,w=.036;
        acc.tri(tip[0]-w,cy,tip[2],tip[0],cy+.12,tip[2],tip[0]+w,cy,tip[2],reed);
      }
    }
  }
  if(acc.empty)return;
  const mesh=new THREE.Mesh(acc.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.95}));
  mesh.name='Stata Center bioswale plantings';mesh.layers.set(1);mesh.receiveShadow=true;world.group.add(mesh);
}