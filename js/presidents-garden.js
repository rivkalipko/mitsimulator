import * as THREE from 'three';
import { Acc } from './world.js';
import { presidentsGardenPlants } from './presidents-garden-layout.mjs';

// Low, seasonally changing schematic plantings. They are not trees or solid
// obstacles, so the garden's existing ground and walking routes stay intact.
export function buildPresidentsGarden(world) {
  const acc = new Acc();
  const winter=world.season==='winter', spring=world.season==='spring', fall=world.season==='fall';
  const leaf=new THREE.Color(winter?'#73733e':fall?'#998b35':'#608044');
  const shadow=new THREE.Color(winter?'#514c39':'#354e30');
  const blossom=new THREE.Color(spring?'#d591b1':fall?'#ca9351':'#e5bb55');
  const bark=new THREE.Color('#695742');
  const detail=world.quality==='low'?6:10;
  const pt=(x,y,z)=>[x,y,z];
  for(const {x,z,r,kind} of presidentsGardenPlants(world.data)) {
    if (!world.isLand(x,z)||world.isWater(x,z))continue;
    const y=world.gradeAt(x,z)+.045;
    if(world.solidAt(x,y+.2,z))continue;
    if(kind==='shrub') {
      // Rounded evergreen mound with faceted lobes rather than a solid cube.
      for(let i=0;i<detail;i++) {
        const a=2*Math.PI*i/detail,b=2*Math.PI*(i+1)/detail;
        const p=pt(x+r*Math.cos(a),y+.16,z+r*Math.sin(a));
        const q=pt(x+r*Math.cos(b),y+.16,z+r*Math.sin(b));
        const u=pt(x+r*.73*Math.cos(a),y+.48,z+r*.73*Math.sin(a));
        const v=pt(x+r*.73*Math.cos(b),y+.48,z+r*.73*Math.sin(b));
        acc.quad(p,u,v,q,shadow);
        acc.tri(...u,...[x,y+.68,z],...v,leaf);
      }
      continue;
    }
    for(let i=0;i<detail;i++) {
      const a=i*(Math.PI*2/detail), dx=Math.cos(a), dz=Math.sin(a);
      const h=winter?.09:kind==='hosta'?.34:.48;
      const tip=pt(x+dx*r,y+h*.45,z+dz*r);
      const mid=pt(x+dx*r*.55,y+h,z+dz*r*.55);
      const w=kind==='hosta'?.12:.055;
      const l=pt(mid[0]-dz*w,mid[1]-.06,mid[2]+dx*w);
      const t=pt(mid[0]+dz*w,mid[1]-.06,mid[2]-dx*w);
      const base=pt(x,y,z);
      acc.tri(...base,...l,...mid,leaf);acc.tri(...base,...mid,...t,shadow);
      acc.tri(...mid,...l,...tip,leaf);acc.tri(...mid,...tip,...t,shadow);
      if(!winter&&kind==='flower'&&i%2===0) {
        const cx=x+dx*r*.65,cz=z+dz*r*.65,cy=y+h+.14;
        acc.tri(cx-.012,y,cz,cx+.012,y,cz,cx,cy,cz,bark);
        for(let k=0;k<5;k++){
          const v=k*Math.PI*2/5,b=(k+1)*Math.PI*2/5;
          acc.tri(cx,cy,cz,cx+.085*Math.cos(v),cy+.025,cz+.085*Math.sin(v),cx+.085*Math.cos(b),cy+.025,cz+.085*Math.sin(b),blossom);
        }
      }
    }
  }
  if(acc.empty)return;
  const m=new THREE.Mesh(acc.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1}));
  m.name="President's Garden seasonal plantings";m.layers.set(1);m.receiveShadow=true;world.group.add(m);
}
