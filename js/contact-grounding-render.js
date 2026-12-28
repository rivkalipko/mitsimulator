import * as THREE from 'three';
import { CONTACT_LIMIT, CONTACT_RADIUS, contactGrid, nearbyContacts, contactSupport, contactStrength } from './contact-grounding.mjs';

// One small instanced batch; layer 1 excludes it from distant, reflection,
// and shadow-camera passes. No real shadow map or extra light is enabled.
export function createContactGrounding(scene,world){
  const material=new THREE.MeshBasicMaterial({color:0x332e27,transparent:true,depthWrite:false,opacity:1});
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'rgba(255,255,255,0.20)');
  gradient.addColorStop(.45,'rgba(255,255,255,0.13)');
  gradient.addColorStop(.78,'rgba(255,255,255,0.04)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  material.map=new THREE.CanvasTexture(canvas);
  material.map.colorSpace=THREE.NoColorSpace;
  material.map.generateMipmaps=true;material.map.minFilter=THREE.LinearMipmapLinearFilter;
  const geometry=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  // Custom per-instance opacity is tiny (one float), allows smooth fades
  // without multiplying draw calls or changing the geometry each frame.
  const fade=new THREE.InstancedBufferAttribute(new Float32Array(CONTACT_LIMIT),1);
  geometry.setAttribute('contactFade',fade);
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float contactFade; varying float vContactFade;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvContactFade=contactFade;');
    shader.fragmentShader='varying float vContactFade;\n'+shader.fragmentShader
      .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\ndiffuseColor.a*=vContactFade;');
  };
  const mesh=new THREE.InstancedMesh(geometry,material,CONTACT_LIMIT);
  mesh.name='Low quality local contact grounding';
  mesh.layers.set(1);mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);fade.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);
  const fixtures=[];
  for(const b of world.benches||[]){
    // Soft occlusion below the seat, with no invented cast shadow length.
    fixtures.push({x:b.x,z:b.z,feet:b.low,width:b.length+.20,depth:b.depth+.20,yaw:Math.atan2(-b.tz,b.tx),kind:'bench'});
  }
  const tree=world.drawnTrees||[];
  for(let i=0;i<tree.length;i+=2){
    const x=tree[i],z=tree[i+1],cut=world.terrainCutAt(x,z);
    const feet=cut?.planting?.(x,z)??world.gradeAt(x,z);
    fixtures.push({x,z,feet,width:.86,depth:.86,yaw:0,kind:'tree'});
  }
  const grid=contactGrid(fixtures);
  const dummy=new THREE.Object3D();
  const ground=(x,z)=>world.groundSurfaceAt(x,z);
  const water=(x,z,y)=>world.waterAtHeight(x,z,y);
  const solid=(x,y,z)=>world.solidAt(x,y,z);
  const cache=new WeakMap();
  function placement(item){
    if(item.kind==='actor')return contactSupport(item,ground,water,solid);
    if(!cache.has(item))cache.set(item,contactSupport(item,ground,water,solid));
    return cache.get(item);
  }
  function hide(){mesh.visible=false;mesh.count=0;}
  return {mesh,hide,update(center,actors,night,wet){
    if(![center.x,center.y,center.z,night,wet].every(Number.isFinite)||center.y>12){hide();return;}
    const candidates=nearbyContacts(grid,center);
    for(const actor of actors){
      const d=Math.hypot(actor.x-center.x,actor.z-center.z);
      if(d<=CONTACT_RADIUS)candidates.push({item:{...actor,kind:'actor',width:.82,depth:.64},d});
    }
    candidates.sort((a,b)=>a.d-b.d);
    let count=0,attempts=0;
    for(const {item,d} of candidates){
      if(count===CONTACT_LIMIT||attempts++>=CONTACT_LIMIT*2)break;
      const y=placement(item), strength=contactStrength(d,night,wet);
      if(y===null||strength<.025)continue;
      dummy.position.set(item.x,y,item.z);dummy.rotation.set(0,item.yaw,0);
      dummy.scale.set(item.width,1,item.depth);dummy.updateMatrix();
      mesh.setMatrixAt(count,dummy.matrix);fade.array[count]=strength*(item.kind==='tree'?.80:item.kind==='bench'?.82:1);
      count++;
    }
    mesh.count=count;mesh.visible=count>0;mesh.instanceMatrix.needsUpdate=true;fade.needsUpdate=true;
  }};
}
