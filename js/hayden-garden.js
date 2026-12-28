import * as THREE from 'three';
import { Acc, addFlatPoly, addBox } from './world.js';
import { haydenGarden,haydenBenchSections,HAYDEN_BENCH_PATHS,HAYDEN_BENCH_WIDTH,haydenPlants } from './hayden-garden-layout.mjs';

// Paving, woodland planting and edge seating share a common mapped garden.
// Do not change entrance navigation, existing tree positions or building mass.
export function buildHaydenGarden(world) {
  const g=haydenGarden(world.data);
  if(!g||!world.byRef.has('14'))return;
  const C=hex=>new THREE.Color(hex);
  const paving=new Acc(true,world.groundTex.concrete.size), seats=new Acc(), foliage=new Acc();
  addFlatPoly(paving,g.outer,g.beds,.045,C('#c9c3b6'));
  if(paving.empty)return;
  const pg=paving.geometry();
  world.lawnPlacement.addGround(pg,true);
  const pmesh=new THREE.Mesh(pg,new THREE.MeshStandardMaterial({
    vertexColors:true,map:world.groundTex.concrete.map,normalMap:world.groundTex.concrete.normalMap,roughness:.92,
    polygonOffset:true,polygonOffsetUnits:-3,
  }));
  pmesh.name='Hayden Library courtyard paved garden walk';
  pmesh.receiveShadow=true;world.group.add(pmesh);
  // The actual backless bench is a curved seat of dark narrow timber slats.
  // The trim and supports are schematic. Collider follows the exact rendered
  // centerline, not an approximate bounding box that could block the crossing.
  const shades=['#45423a','#4d483c','#403e37','#575044'].map(C);
  const shade=C('#343430'), edge=HAYDEN_BENCH_WIDTH/2;
  for(const path of HAYDEN_BENCH_PATHS){
    const sections=haydenBenchSections(path);
    const at=(s,d,y)=>[s.x+s.nx*d,y,s.z+s.nz*d];
    const level=.46;
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      // Narrow 10mm gaps between continuous slats.
      for(let k=0;k<6;k++){
        const d=-edge+k*(2*edge)/6,e=d+2*edge/6-.01,col=shades[k%4];
        seats.quad(at(a,d,level),at(b,d,level),at(b,e,level),at(a,e,level),col);
        seats.quad(at(a,d,level-.045),at(a,d,level),at(b,d,level),at(b,d,level-.045),shade);
        seats.quad(at(a,e,level-.045),at(b,e,level-.045),at(b,e,level),at(a,e,level),shade);
      }
      world.addRail(a.x,a.z,b.x,b.z,.02,level,HAYDEN_BENCH_WIDTH);
      if(i%5===0||i===1||i===sections.length-1)
        addBox(seats,a.x,.235,a.z,.045,.38,.38,Math.atan2(a.nx,a.nz),shade);
    }
  }
  const evergreen=[C('#52683a'),C('#687c41'),C('#3e603d'),C('#7e8c4a')],shadows=[C('#35452f'),C('#455733')];
  const winter=world.season==='winter',spring=world.season==='spring';
  const detail=world.quality==='low'?6:9;
  for(const {x,z,r,kind,seed} of haydenPlants()){
    if(!world.isLand(x,z)||world.solidAt(x,.25,z))continue;
    const base=world.groundSurfaceAt(x,z)+.025;
    const leaf=evergreen[seed%evergreen.length].clone().multiplyScalar(winter?.78:1);
    const dark=shadows[seed%2], h=kind==='shrub'?.49:kind==='fern'?.32:.18;
    const height=h*(winter&&kind==='fern'?.35:1);
    for(let k=0;k<detail;k++){
      const a=k*Math.PI*2/detail+seed*.61,dx=Math.cos(a),dz=Math.sin(a);
      const b=a+Math.PI*2/detail,ex=Math.cos(b),ez=Math.sin(b);
      if(kind==='shrub'){
        const p=[x+r*dx,base+.08,z+r*dz],q=[x+r*ex,base+.08,z+r*ez],
          u=[x+r*.73*dx,base+height*.77,z+r*.73*dz],v=[x+r*.73*ex,base+height*.77,z+r*.73*ez];
        foliage.quad(p,u,v,q,dark);
        foliage.tri(...u,x,base+height,z,...v,leaf);
      }else{
        const tip=[x+r*dx,base+height*.34,z+r*dz],mid=[x+r*.58*dx,base+height,z+r*.58*dz],w=kind==='fern'?.08:.10;
        const a1=[mid[0]-dz*w,mid[1]-.045,mid[2]+dx*w],a2=[mid[0]+dz*w,mid[1]-.045,mid[2]-dx*w];
        foliage.tri(x,base,z,...a1,...mid,leaf);foliage.tri(x,base,z,...mid,...a2,dark);
        foliage.tri(...mid,...a1,...tip,leaf);foliage.tri(...mid,...tip,...a2,dark);
      }
      if(spring&&kind==='shrub'&&k%3===0){
        const a=[x+r*.5*dx,base+height*.95,z+r*.5*dz],pink=C('#b7789a');
        foliage.tri(a[0]-.045,a[1],a[2],a[0]+.045,a[1],a[2],a[0],a[1]+.022,a[2]+.075,pink);
      }
    }
  }
  for(const [acc,name,material]of [
    [seats,'Hayden courtyard curved slatted benches',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,side:THREE.DoubleSide})],
    [foliage,'Hayden courtyard woodland understory',new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide})],
  ])if(!acc.empty){
    const mesh=new THREE.Mesh(acc.geometry(),material);mesh.name=name;mesh.layers.set(1);mesh.receiveShadow=true;world.group.add(mesh);
  }
}
