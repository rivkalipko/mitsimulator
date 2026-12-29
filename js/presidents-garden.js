import * as THREE from 'three';
import { Acc, hash1 } from './world.js';
import { presidentsGardenPlants, presidentsGardenMulch } from './presidents-garden-layout.mjs';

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
  const plants=presidentsGardenPlants(world.data);
  // Site reference: MIT Facilities plant list; July 2024 garden photographs
  // by Kenneth C. Zirkel, https://commons.wikimedia.org/wiki/File:Newton%27s_Apple_Tree_at_MIT,_Cambridge_MA.jpg
  // No image asset is reused or exact bed outline asserted.
  const mulch=new Acc(true,1.45);
  for(const tri of presidentsGardenMulch(world.data,plants)) {
    const v=tri.map(([x,z])=>[x,world.groundSurfaceAt(x,z)+.012,z]);
    if(v.some(([x,y,z])=>world.solidAt(x,y+.2,z)||!world.isLand(x,z)||world.isWater(x,z)))continue;
    const c=new THREE.Color('#ffffff');
    if(Math.max(...v.map(q=>q[1]))-Math.min(...v.map(q=>q[1]))>.035)continue;
    mulch.ftri(...tri.flat(),Math.max(...v.map(q=>q[1])),c);
  }
  if(!mulch.empty){
    const geom=mulch.geometry();
    // Mask grass blades but not feet; the original support surface remains.
    world.lawnPlacement.addPaving(geom);
    const tile=document.createElement('canvas');tile.width=tile.height=256;
    const ctx=tile.getContext('2d');
    ctx.fillStyle='#654a36';ctx.fillRect(0,0,256,256);
    const tones=['#70523a','#815c40','#523e30','#906c4c','#5d4435','#79543a'];
    for(let i=0;i<3600;i++){
      const x=hash1(i*13.7)*256,z=hash1(i*17.1)*256;
      const l=2+hash1(i*19.1)*8,w=.8+hash1(i*12.1)*2.4,a=hash1(i*3.87)*Math.PI;
      ctx.strokeStyle=tones[i%tones.length];ctx.lineWidth=w;
      for(const dx of [-256,0,256])for(const dz of [-256,0,256]){
        ctx.beginPath();ctx.moveTo(x+dx,z+dz);ctx.lineTo(x+dx+l*Math.cos(a),z+dz+l*Math.sin(a));ctx.stroke();
      }
    }
    const map=new THREE.CanvasTexture(tile);
    map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.anisotropy=4;map.minFilter=THREE.LinearMipmapLinearFilter;
    const bed=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:1}));
    bed.name="President's Garden mulch beds";bed.receiveShadow=true;world.group.add(bed);
  }
  const hostaColors=['#3f6445','#456c57','#5e8050','#506e5b','#698850'].map(k=>new THREE.Color(k));
  for(const {x,z,r,kind} of plants) {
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
    if(kind==='hosta'&&!winter){
      // Broad ovate leaves arch up and out, with a central rib and a tapered 
      // tip. Layer a ring of leaves at different elevations, preserving the
      // planting footprint rather than placing new obstacles on the footpath.
      const seed=x*12.75+z*7.41;
      const count=world.quality==='low'?8:12;
      for(let i=0;i<count;i++){
        const a=i*2.39996+hash1(seed)*6.283, dx=Math.cos(a),dz=Math.sin(a);
        const inner=i%3===0,len=r*(inner?.74:1)*(0.87+.13*hash1(seed+i*9.1));
        const h=(inner?.44:.29)+hash1(seed+i*7.1)*.10,w=len*(.30+.10*hash1(seed+i*2.7));
        const p=(t,lift,s)=>[x+dx*len*t-dz*w*s,y+lift,z+dz*len*t+dx*w*s];
        const mid0=p(.23,h*.67,0),mid1=p(.53,h,0),mid2=p(.78,h*.83,0);
        const root=p(0,.015,0),tip=p(1,h*.39,0);
        const col=hostaColors[Math.floor(hash1(seed+i*4.6)*hostaColors.length)];
        for(const sign of [-1,1]){
          const a0=p(.23,h*.57,sign*.60),a1=p(.53,h*.82,sign),a2=p(.78,h*.69,sign*.56);
          const tone=col.clone().multiplyScalar(sign===1?.83:1.04);
          acc.tri(...root,...a0,...mid0,tone);
          acc.quad(mid0,a0,a1,mid1,tone);
          acc.quad(mid1,a1,a2,mid2,tone);
          acc.tri(...mid2,...a2,...tip,tone);
        }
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
