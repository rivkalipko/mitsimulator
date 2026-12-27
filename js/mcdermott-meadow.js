import * as THREE from 'three';
import { Acc } from './world.js';
import { mcdermottDrifts } from './mcdermott-meadow-layout.mjs';
const col=h=>new THREE.Color(h);
export function buildMcDermottMeadow(world){
 const acc=new Acc(), winter=world.season==='winter', spring=world.season==='spring', fall=world.season==='fall';
 const soil=col(winter?'#c0b7a5':'#93836d'), edge=col(winter?'#b4ad96':'#82735e');
 const greens=[col(winter?'#b59c79':fall?'#a99565':'#78924e'),col(winter?'#927c5f':fall?'#9a8652':'#546a40')];
 const colors=[col('#ddb342'),col('#dec551'),col('#ad7277'),col('#c99cab')]; // representative native drifts
 const quality=world.quality==='low'?5:8;
 for(const {x,z,r,kind,seed} of mcdermottDrifts(world.data)){
  if(!world.isLand(x,z)||world.isWater(x,z))continue;
  const y=world.gradeAt(x,z)+.09;
  if(world.solidAt(x,y+.25,z))continue;
  // Each small mound blends into the established open landscape; decorative
  // only, no collision or physics/routing changes. Sparse first-year growth.
  const n=12;
  for(let j=0;j<n;j++){
   const a=j*Math.PI*2/n,b=(j+1)*Math.PI*2/n;
   const p=[x+r*Math.cos(a),y,z+r*Math.sin(a)],q=[x+r*Math.cos(b),y,z+r*Math.sin(b)];
   const u=[x+r*.6*Math.cos(a),y+.13,z+r*.6*Math.sin(a)],v=[x+r*.6*Math.cos(b),y+.13,z+r*.6*Math.sin(b)];
   acc.quad(p,u,v,q,edge);acc.tri(...u,x,y+.2,z,...v,soil);
  }
  for(let j=0;j<quality;j++){
   const a=(j*2.399+seed)*2.1, dist=r*(.15+.55*((j+1)/quality));
   const px=x+Math.cos(a)*dist,pz=z+Math.sin(a)*dist;
   const h=(winter?.25:spring?.35:fall?.49:.57)*(.74+.24*Math.sin(seed+j*2.71));
   const base=[px,y+.12,pz],tip=[px+.075*Math.cos(a),y+.13+h,pz+.075*Math.sin(a)];
   for(const angle of [a,a+Math.PI/2]){
    const dx=Math.cos(angle)*.046,dz=Math.sin(angle)*.046;
    acc.tri(px-dx,y+.12,pz-dz,px+dx,y+.12,pz+dz,...tip,greens[j%2]);
    const mid=[px+.05*Math.cos(angle),y+.14+h*.52,pz+.05*Math.sin(angle)];
    acc.tri(...base,...mid,px+.16*Math.cos(angle),y+.14+h*.31,pz+.16*Math.sin(angle),greens[(j+1)%2]);
   }
   if(!winter&&!spring&&j%3===0){
    // Differing summer/fall bloom palettes suggest goldenrod, black-eyed
    // Susan, bee balm and milkweed; not individual botanical replicas.
    const [tx,ty,tz]=tip, bloom=colors[fall&&kind>1?kind%2:kind];
    for(let k=0;k<5;k++){const p=k*Math.PI*2/5,q=(k+1)*Math.PI*2/5;
     acc.tri(tx,ty,tz,tx+.065*Math.cos(p),ty+.025,tz+.065*Math.sin(p),tx+.065*Math.cos(q),ty+.025,tz+.065*Math.sin(q),bloom);
    }
   }
  }
 }
 if(acc.empty)return;
 const mesh=new THREE.Mesh(acc.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1}));
 mesh.name='McDermott Court meadow, establishment-stage native drifts';mesh.layers.set(1);mesh.receiveShadow=true;world.group.add(mesh);
}
