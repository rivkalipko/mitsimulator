import { CAFE_GROUPS, CHAIR_OFFSETS, UMBRELLA_RADIUS, cafeFootprints } from './kendall-cafe-layout.mjs';
import * as THREE from 'three';
import { Acc, addBox } from './world.js';

export function buildKendallCafe(world, root) {
  if (!world.byRef.has('E38')) return;
  const meshAcc = new Acc(), dark=new THREE.Color('#4c4543'), red=new THREE.Color('#b63938'),
    top=new THREE.Color('#bd4440'), alternate=new THREE.Color('#a92f32');
  const sideCount=world.quality==='low'?8:12;
  const p=(x,z,y,a,r)=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
  for(const [x,z] of CAFE_GROUPS) {
    // Thin tabletops and stems; slight height matches existing plaza grade.
    const grade=world.surfaceGradeAt(x,z), y=grade+.075;
    addBox(meshAcc,x,y+.36,z,.065,.72,.065,0,dark);
    addBox(meshAcc,x,y+.04,z,.64,.065,.055,0,dark);
    addBox(meshAcc,x,y+.04,z,.055,.065,.64,0,dark);
    for(let j=0;j<sideCount;j++) {
      const a=j*2*Math.PI/sideCount,b=(j+1)*2*Math.PI/sideCount;
      // Upward top of circular table and shaded umbrella; alternate
      // canopy panels emphasize the red fabric without a separate texture.
      meshAcc.tri(x,y+.745,z,...p(x,z,y+.745,b,.42),...p(x,z,y+.745,a,.42),top);
      meshAcc.quad(p(x,z,y+.705,a,.42),p(x,z,y+.745,a,.42),p(x,z,y+.745,b,.42),p(x,z,y+.705,b,.42),dark);
      const e=UMBRELLA_RADIUS;
      meshAcc.tri(x,y+2.50,z,...p(x,z,y+2.23,b,e),...p(x,z,y+2.23,a,e),j%2?red:alternate);
      meshAcc.tri(x,y+2.50,z,...p(x,z,y+2.23,a,e),...p(x,z,y+2.23,b,e),j%2?red:alternate);
    }
    addBox(meshAcc,x,y+1.61,z,.045,1.73,.045,0,dark);
    for(const [dx,dz] of CHAIR_OFFSETS) {
      const xx=x+dx, zz=z+dz, a=Math.atan2(-dx,-dz);
      const ux=Math.cos(a),uz=-Math.sin(a),vx=Math.sin(a),vz=Math.cos(a);
      addBox(meshAcc,xx,y+.44,zz,.43,.055,.43,a,red);
      addBox(meshAcc,xx-.19*vx,y+.68,zz-.19*vz,.43,.44,.04,a,red);
      for(const i of [-1,1])for(const j of [-1,1])
        addBox(meshAcc,xx+i*.18*ux+j*.18*vx,y+.22,zz+i*.18*uz+j*.18*vz,.035,.44,.035,a,dark);
    }
  }
  for(const f of cafeFootprints()){
    const grade=world.surfaceGradeAt(f.x,f.z)+.075;
    world.addPost(f.x,f.z,grade,grade+f.top,f.r);
  }
  const mesh=new THREE.Mesh(meshAcc.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86}));
  mesh.name='Kendall Open Space movable red cafe tables, chairs and umbrellas';
  mesh.receiveShadow=mesh.castShadow=true;
  root.add(mesh);
}
