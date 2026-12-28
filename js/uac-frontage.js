import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { UAC_FRONTAGE, uacVaults, uacArch } from './uac-frontage-layout.mjs';

// Geometry is an original procedural illustration of the documented blue
// vaults rather than a surveyed renovation model. The front glazing is a
// schematic viewing boundary; all furnishings stay behind the corridor's
// existing collision wall and the normal pedestrian width is unchanged.
export function buildUacFrontage(scene,{floor,ceil,wallX,add}) {
  const {left,right,front,back,top}=UAC_FRONTAGE, width=right-left, mid=(left+right)/2;
  const material=(color,opts={})=>new THREE.MeshStandardMaterial({color,roughness:.72,...opts});
  const m={
    wood:material('#ccb88d'), edge:material('#b6a27d'), blue:material('#176186'),
    back:material('#17516f'), cushions:material('#1e6a8e'), seam:material('#164f6c'),
    walls:material('#eeeae3',{emissive:'#bdb7ad',emissiveIntensity:.18}),
    floor:material('#b6b4ad',{roughness:.51}), frame:material('#717b77',{metalness:.24}),
    table:material('#d2c5a7'), metal:material('#4b5050'),
    lights:material('#fcf5de',{emissive:'#fff2df',emissiveIntensity:1.5}),
    orange:material('#cf6438')
  };
  const bins=new Map();
  const queue=(mat,g)=>{if(!bins.has(mat))bins.set(mat,[]);bins.get(mat).push(g);};
  const box=(mat,x,y,z,w,h,d)=>queue(mat,new THREE.BoxGeometry(w,h,d).translate(x,y,z));
  const cylinder=(mat,x,y,z,r,h)=>queue(mat,new THREE.CylinderGeometry(r,r,h,24).translate(x,y,z));
  const strip=(mat,a,b,za,zb,x,reverse=false)=>{
    const points=[];
    for(let i=1;i<a.length;i++){
      const A=[a[i-1][0]+x,a[i-1][1],za], B=[a[i][0]+x,a[i][1],za];
      const C=[b[i][0]+x,b[i][1],zb], D=[b[i-1][0]+x,b[i-1][1],zb];
      points.push(...(reverse?[A,C,B,A,D,C]:[A,B,C,A,C,D]).flat());
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.computeVertexNormals();
    // Match attributes of primitive boxes/cylinders before batching.
    g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(points.length/3*2),2));
    queue(mat,g);
  };
  const archBack=(mat,v,curve,z)=>{
    const shape=new THREE.Shape();shape.moveTo(...curve[0]);for(const p of curve.slice(1))shape.lineTo(...p);shape.closePath();
    // Face toward corridor (+z).
    queue(mat,new THREE.ShapeGeometry(shape).translate(v.x,0,z));
  };
  floor(left,right,back,front,0,m.floor);
  ceil(left,right,back,front,top,m.walls);
  wallX(left,right,back,1,top,m.walls);
  // Recess end caps and a wide, pale lintel visible from the main spine.
  box(m.walls,left+.04,top/2,(front+back)/2,.08,top,front-back);
  box(m.walls,right-.04,top/2,(front+back)/2,.08,top,front-back);
  for(const v of uacVaults()){
    const z=front-.48, far=z-v.depth;
    const inside=uacArch(v,0),outside=uacArch(v,.09);
    // Inside face follows the bent blue surface; outer shell and front
    // blond rim are continuous across the arch, not a billboard.
    strip(m.blue,inside,inside,z,far,v.x,true);
    strip(m.wood,outside,outside,z,far,v.x);
    // At the front the visible radial rim faces +z.
    strip(m.wood,inside,outside,z,z,v.x);
    strip(m.edge,inside,outside,far,far,v.x,true);
    archBack(m.back,v,inside,far+.015);
    const seatW=v.width-.18;
    box(m.wood,v.x,.19,far+.40,seatW,.34,.78);
    box(m.cushions,v.x,.43,far+.40,seatW-.08,.17,.70);
    box(m.cushions,v.x,.82,far+.10,seatW-.09,.64,.15);
    for(let j=1;j<Math.round(seatW/.52);j++){
      const x=v.x-seatW/2+j*seatW/Math.round(seatW/.52);
      box(m.seam,x,.82,far+.181,.014,.62,.012);
    }
    for(const s of [-1,1]){
      const x=v.x+s*(v.width/2-.34);
      box(m.wood,x,.19,far+.99,.57,.34,1.3);
      box(m.cushions,x,.43,far+.99,.53,.17,1.25);
      box(m.cushions,x+s*.25,.79,far+.99,.11,.57,1.25);
    }
    const tableZ=z-.93;
    cylinder(m.metal,v.x,.052,tableZ,.24,.052);
    cylinder(m.metal,v.x,.37,tableZ,.026,.64);
    cylinder(m.table,v.x,.70,tableZ,.46,.048);
    // Small circular light set into the blue backing; illustrative rather
    // than copying an exact decorative arrangement from the photograph.
    const rim=new THREE.TorusGeometry(.22,.025,8,32).translate(v.x+.47,2.15,far+.042);
    queue(m.edge,rim);
    queue(m.lights,new THREE.CircleGeometry(.185,24).translate(v.x+.47,2.15,far+.037));
  }
  // Warm accent recalls the Pi lounge but does not assign it a false
  // measured room location. No reproduced wallpaper or exact digits.
  box(m.orange,right-1.26,.49,back+.58,1.7,.34,.69);
  box(m.orange,right-1.26,.88,back+.32,1.7,.55,.19);
  for(const x of [left+1.2,right-1.2]) {
    box(m.frame,x,3.48,back+.95,.06,.24,.06);
    box(m.lights,x,3.32,back+.95,1.1,.061,.10);
  }
  // Distinct visual divider at the same existing collision line prevents
  // an open-looking path that stops at an invisible wall. Wide low-contrast
  // panes keep the pods recognizable from the walking line.
  const lintel=.39;
  box(m.walls,mid,top-lintel/2,front-.03,width,lintel,.10);
  box(m.frame,mid,.055,front-.018,width,.11,.08);
  for(const x of [left,right,39.7,44.15,48.35,52.4]){
    box(m.frame,x,(top-lintel)/2,front-.015,.053,top-lintel,.066);
  }
  const glass=new THREE.MeshStandardMaterial({color:'#e4eeeb',transparent:true,opacity:.095,metalness:.07,roughness:.19,depthWrite:false});
  const glazing=add(new THREE.PlaneGeometry(width-.10,top-lintel-.11),glass,mid,(top-lintel+.11)/2,front-.05,0,0,false);
  glazing.name='Building 11 schematic frontage viewing glazing';
  const c=document.createElement('canvas');c.width=1024;c.height=96;
  const ctx=c.getContext('2d');ctx.fillStyle='#ece8df';ctx.fillRect(0,0,1024,96);
  ctx.font='600 38px Arial';ctx.fillStyle='#475459';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('UNDERGRADUATE ADVISING CENTER  ·  11-101',512,49,1000);
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;
  const title=add(new THREE.PlaneGeometry(7.7,.33),new THREE.MeshStandardMaterial({map:texture,roughness:.9}),mid,top-.195,front+.025,0,0,false);
  title.name='Building 11 UAC frontage title';
  for(const [mat,geos] of bins) {
    const expanded=geos.map(g=>g.index?g.toNonIndexed():g);
    const mesh=new THREE.Mesh(mergeGeometries(expanded),mat);
    mesh.name='Building 11 UAC vault frontage';mesh.receiveShadow=true;scene.add(mesh);
    for(const g of new Set([...geos,...expanded]))g.dispose();
  }
}
