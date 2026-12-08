import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, pip } from './world.js';
import { textTexture } from './textures.js';

export const KENDALL_TRANSIT_REF = 'Kendall/MIT Station';
const color = (hex) => new THREE.Color(hex);
const graphite = color('#4a4c4b');
const steel = color('#b7b6a9');
const stone = color('#66645f');
const tint = color('#627779');
const soffitHeight = 7.62;

// Outline registered to the aerial and the architect's canopy plan. The underside
// stays level while the fiberglass roof sheds water from a low ridge.
const canopy = [
  [-296.10,499.39,499.82],[-295.65,499.00,499.95],[-294.45,498.24,499.99],
  [-292.80,497.25,499.85],[-289.80,495.49,499.62],[-287.40,494.10,499.36],
  [-284.00,492.09,499.03],[-280.80,490.13,498.73],[-278.20,488.62,498.44],
  [-275.30,487.25,498.06],[-272.20,486.42,497.13],[-269.70,485.91,495.88],
  [-266.20,485.51,494.02],[-263.00,485.15,492.12],[-260.50,484.89,490.63],
  [-256.60,484.49,488.23],[-252.10,484.04,485.39],[-250.43,483.91,484.26],
];
const wingOutline = [
  ...canopy.flatMap(([z, west]) => [west,z]),
  ...[...canopy].reverse().flatMap(([z, , east]) => [east,z]),
];
const plaza = [484.85,-304.15,504.93,-301.75,501.02,-265.40,498.85,-249.16,480.00,-251.30];
const liftCorners = [[495.34,-274.70,4.67],[498.80,-274.34,4.39],[499.32,-279.64,3.84],[495.83,-279.98,4.90]];
const elevator = liftCorners.flatMap(([x,z])=>[x,z]);

function stairHouse(label, mouth, back, frontWidth, backWidth) {
  const [x, z] = mouth, [ex, ez] = back;
  const distance = Math.hypot(ex - x, ez - z);
  const dx = (ex - x) / distance, dz = (ez - z) / distance;
  const half = (s) => (frontWidth + (backWidth - frontWidth) * s / distance) / 2;
  const point = (u, s, y) => [x + dz * u + dx * s, y, z - dx * u + dz * s];
  const plan = (inset) => [[-half(0)+inset,0],[half(0)-inset,0],[half(distance)-inset,distance],[-half(distance)+inset,distance]]
    .flatMap(([u,s]) => { const [px,,pz]=point(u,s,0); return [px,pz]; });
  const rise = 0.151, firstStep = 0.68, tread = 0.379, stepCount = 12;
  const level = (s) => -rise * THREE.MathUtils.clamp(Math.floor((s - firstStep) / tread + 1.00001),0,stepCount);
  return { label, distance, dx, dz, half, point, plan, level, firstStep, tread, stepCount,
    cut: { ring:plan(0.16), height:(px,pz) => level((px - x) * dx + (pz - z) * dz) } };
}

const north = stairHouse('Main Street stair', [499.18,-294.84], [498.56,-288.36], 3.55, 3.17);
const south = stairHouse('Campus side escalator', [487.75,-264.55], [488.54,-272.33], 4.35, 3.38);
export const kendallTransitCuts = [north.cut,south.cut];

export function prepareKendallTransit(data) {
  // Keep the survey records in place for code that uses stable raw building indices.
  // The northern headhouse was also exported as a partial outline inside its main footprint.
  const repeatedOutline = data.B.find(({ k, h, p }) => k === 'train_station' && h === 12 && p.length === 10 && p[0] === 482.7 && p[1] === -339);
  if (repeatedOutline) repeatedOutline.duplicate = true;
  const recorded = data.B.filter((part) => part.k === 'train_station' && part.p[0] > 480 && part.p[0] < 501 && part.p[1] > -296 && part.p[1] < -263);
  for (const part of recorded) {
    const northern = part.p[1] < -286;
    const center = !northern && part.p[1] < -273;
    Object.assign(part,{ ref:KENDALL_TRANSIT_REF, n:KENDALL_TRANSIT_REF, part:1,
      p:center ? elevator : (northern ? north.plan(0) : south.plan(0)), h:center ? 4.90 : 3.52,
      kendallTransit: center ? 'lift' : 'opening' });
  }
  const priorCanopy = data.B.find((part) => part.k === 'roof' && part.p[0] === 497.9 && part.p[1] === -276.7);
  if (priorCanopy) {
    Object.assign(priorCanopy,{ ref:KENDALL_TRANSIT_REF, n:KENDALL_TRANSIT_REF,
      m:soffitHeight, h:Math.max(...canopy.map(([,west,east])=>soffitHeight+.095+(east-west)*.031)), p:wingOutline, part:1, kendallTransit:'canopy' });
    (data.lampKeepouts??=[]).push(plaza);
  }
}

function mesh(group, acc, name, extra = {}, cast = true) {
  if (acc.empty) return;
  const result = new THREE.Mesh(acc.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,...extra}));
  result.name = name;
  result.castShadow = cast;
  result.receiveShadow = true;
  group.add(result);
  return result;
}

function beam(acc, a, b, radius, shade) {
  const axis = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
  const tangent = new THREE.Vector3().crossVectors(axis,Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0,1,0) : new THREE.Vector3(1,0,0)).normalize();
  const normal = new THREE.Vector3().crossVectors(tangent,axis);
  const section = (p) => Array.from({length:6},(_,i) => {
    const angle = Math.PI * i / 3;
    return new THREE.Vector3().fromArray(p).addScaledVector(tangent,Math.cos(angle)*radius)
      .addScaledVector(normal,Math.sin(angle)*radius).toArray();
  });
  const ringA = section(a), ringB = section(b);
  for (let i=0;i<6;i++) {
    const j = (i+1)%6;
    acc.quad(ringA[j],ringA[i],ringB[i],ringB[j],shade);
  }
}

function sign(group, label, position, heading, width, height, background) {
  if (typeof document === 'undefined') return;
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({
    map:textTexture(label,{w:1024,h:Math.round(1024*height/width),font:`700 ${Math.round(680*height/width)}px Arial,sans-serif`,
      color:background === '#f1efdf' ? '#a8292f' : '#fff5ea',bg:background}), toneMapped:false,
  }));
  plate.position.set(...position);
  plate.rotation.y=heading;
  group.add(plate);
}

function stairGlazing(world, group, b, house, isEscalator) {
  const { point, distance, half, firstStep, tread, stepCount, level, dx, dz } = house;
  const pitch = (s) => THREE.MathUtils.lerp(3.86,1.05,s/distance);
  const roofPoint = (side,s) => point(side*(half(s)-0.21),s,pitch(s));
  const wallPoint = (side,s,y) => point(side*half(s),s,y);
  const frame = (a,c,r=0.041) => beam(b.metal,a,c,r,steel);
  const n = 7;
  const stepStart = (k) => firstStep + (k-1)*tread;
  for (let k=0;k<=stepCount;k++) {
    const s = k ? stepStart(k) : 0;
    const e = k < stepCount ? stepStart(k+1) : distance;
    const y = level((s+e)/2) + 0.006;
    const treadColor = k ? (k%3 === 0 ? stone : graphite) : stone;
    const P = (side,s,py) => point(side*(half(s)-0.16),s,py);
    b.masonry.quad(P(1,s,y),P(-1,s,y),P(-1,e,y),P(1,e,y),treadColor);
    if (k) {
      b.masonry.quad(P(1,s,y),P(-1,s,y),P(-1,s,y+0.151),P(1,s,y+0.151),graphite);
      b.metal.quad(P(1,s,y+.013),P(-1,s,y+.013),P(-1,s+.039,y+.013),P(1,s+.039,y+.013),isEscalator?color('#aa8544'):steel);
    }
  }
  for (let k=0;k<n;k++) {
    const a = k/n*distance, c = (k+1)/n*distance;
    for (const side of [-1,1]) {
      const A=wallPoint(side,a,.27), B=wallPoint(side,c,.27), C=roofPoint(side,c), D=roofPoint(side,a);
      b.glass.quad(A,B,C,D,tint);
      b.masonry.quad(wallPoint(side,a,level(a)-.015),wallPoint(side,c,level(c)-.015),B,A,stone);
      frame(A,D); frame(D,C,0.047);
      frame(A,B,0.026);
      frame(wallPoint(side,a,0.29),wallPoint(side,c,0.29),0.043);
      const U=(s) => point(side*(half(s)-0.36),s,0.93 + Math.max(-1.21,level(s)));
      frame(U(a),U(c),0.033);
      if(k%2===0) frame(U(a),point(side*(half(a)-.36),a,level(a)+.026),.023);
    }
    b.glass.quad(roofPoint(1,a),roofPoint(-1,a),roofPoint(-1,c),roofPoint(1,c),tint);
    frame(roofPoint(-1,a),roofPoint(1,a),0.039);
  }
  const W=half(0);
  const heading=Math.atan2(-dx,-dz);
  const [mx,,mz] = point(0,-.028,0);
  addBox(b.metal,mx,3.525,mz,2*W-0.46,.66,.23,heading,steel);
  addBox(b.metal,mx,3.04,mz,2*W-0.59,.21,.23,heading,steel);
  for(const side of [-1,1]){
    const A=point(side*(W-.018),-.075,.012), B=point(side*(W-.21),-.072,3.85);
    beam(b.metal,A,B,.131,steel);
    const [ax,,az]=point(side*W,0,0);
    const [bx,,bz]=point(side*half(distance),distance,0);
    world.addRail(ax,az,bx,bz,-1.85,1.20,.14);
  }
  const q=distance-.02;
  const Q=(u,y)=>point(u,q,y);
  b.masonry.quad(Q(half(q),level(q)),Q(-half(q),level(q)),Q(-half(q),pitch(q)),Q(half(q),pitch(q)),graphite);
  const [left,,leftZ]=Q(-half(q),0), [right,,rightZ]=Q(half(q),0);
  world.addRail(left,leftZ,right,rightZ,-1.86,1.14,.16);
  sign(group,'KENDALL / MIT',point(0,-.158,3.26),heading,2*W-.57,.37,'#c5302a');
  sign(group,'RED LINE  ·  ASHMONT / BRAINTREE',point(0,-.16,2.98),heading,2*W-.57,.18,'#f1efdf');
}

function elevatorHouse(b, lift) {
  addWalls(b.masonry,elevator,0,0.27,stone,1);
  for(let i=0;i<4;i++){
    const [x,z,top]=liftCorners[i], [xx,zz,nextTop]=liftCorners[(i+1)%4];
    const edge = Math.hypot(xx-x,zz-z);
    const panes = Math.max(2,Math.round(edge/1.18));
    const P=(u,y)=>[x+(xx-x)*u,y,z+(zz-z)*u];
    const height=(u)=>top+(nextTop-top)*u;
    b.glass.quad(P(0,.27),P(1,.27),P(1,nextTop),P(0,top),tint);
    for(let j=0;j<panes;j++){
      const u=j/panes;
      beam(b.metal,P(u,.25),P(u,height(u)),.039,graphite);
    }
    beam(b.metal,P(0,top),P(1,nextTop),.064,graphite);
    beam(b.metal,P(0,2.32),P(1,2.32),.032,graphite);
  }
  const roof = liftCorners.map(([x,z,y])=>[x,y,z]);
  if (lift) {
    // The glass folds along the diagonal from corner 3 to corner 1.
    const planes = [[3,2,1],[3,1,0]].map(indices => new THREE.Plane().setFromCoplanarPoints(
      ...indices.map(i=>new THREE.Vector3(...roof[i]))));
    lift.roofHeight = (x,z) => Math.min(...planes.map(({normal,constant})=>
      -(normal.x*x+normal.z*z+constant)/normal.y));
  }
  b.glass.quad(roof[3],roof[2],roof[1],roof[0],tint);
  addBox(b.metal,497.64,2.26,-277.30,1.93,4.00,1.75,-.10,steel);
  addBox(b.metal,497.40,1.15,-276.40,1.09,2.30,.05,-.10,graphite);
  addBox(b.metal,497.40,1.15,-276.36,.019,2.30,.018,-.10,steel);
}

function crossSection(z) {
  for(let i=1;i<canopy.length;i++){
    const [za,west,east]=canopy[i-1], [zb,nextWest,nextEast]=canopy[i];
    if(z<=zb){
      const t=(z-za)/(zb-za);
      return [THREE.MathUtils.lerp(west,nextWest,t),THREE.MathUtils.lerp(east,nextEast,t)];
    }
  }
  return canopy.at(-1).slice(1);
}

function wing(world, group, b) {
  const enamel=color('#7f8582'), aluminum=color('#b4b5a7'), seam=color('#505658');
  const Y=soffitHeight;
  const top=([z,west,east])=>{
    const mid=(west+east)/2;
    return [[west,Y+.095,z],[mid,Y+.095+(east-west)*.031,z],[east,Y+.095,z]];
  };
  for(let i=1;i<canopy.length;i++){
    const A=top(canopy[i-1]), B=top(canopy[i]);
    for(let j=0;j<2;j++) b.shell.quad(A[j],B[j],B[j+1],A[j+1],enamel);
    for(const j of [0,2]) {
      const a=A[j],c=B[j],d=[c[0],Y,c[2]],e=[a[0],Y,a[2]];
      if(j===0)b.shell.quad(e,d,c,a,seam);
      else b.shell.quad(a,c,d,e,seam);
    }
  }
  for (const section of [top(canopy[0]),top(canopy.at(-1)).reverse()]) {
    for (let j=1;j<section.length;j++) {
      const a=section[j-1], c=section[j];
      b.shell.quad(a,c,[c[0],Y,c[2]],[a[0],Y,a[2]],seam);
    }
  }
  addFlatPoly(b.soffit,wingOutline,null,Y,aluminum,false);
  for(let z=-295;z<-250.5;z+=.82){
    const [a,c]=crossSection(z);
    if(c-a<.34) continue;
    addBox(b.metal,(a+c)/2,Y-.006,z,c-a-.075,.011,.019,0,seam);
    if(Math.floor((z+296)/.82)%3!==1 && c-a>1.3){
      addBox(b.light,(a+c)/2,Y-.016,z,Math.min(c-a-.31,(c-a)*.67),.018,.034,0,color('#d4e3e1'));
    }
  }
  // The published reflected ceiling plan redistributes columns to keep the
  // two approaches and the central lift landing clear.
  const posts=[[-295.68,.96],[-292.93,.89],[-290.10,.92],[-287.27,.89],[-284.48,.91],
    [-282.32,.67],[-281.19,.28],[-279.67,.13],[-277.18,.07],[-274.29,.06],
    [-271.67,.09],[-270.06,.86],[-267.29,.83],[-264.35,.80],[-261.06,.73],
    [-259.65,.38],[-259.13,.14],[-256.73,.12],[-253.89,.19],[-251.29,.30]];
  const poleGeometry = new THREE.CylinderGeometry(.075,.067,Y,12);
  const poleMaterial = new THREE.MeshStandardMaterial({color:'#b5aca1',roughness:.32,metalness:.63});
  const columns = new THREE.InstancedMesh(poleGeometry,poleMaterial,posts.length);
  columns.name='Kendall transit stainless canopy columns';
  columns.castShadow=columns.receiveShadow=true;
  const frame=new THREE.Object3D();
  posts.forEach(([z,t],i)=>{
    const [west,east]=crossSection(z),x=THREE.MathUtils.lerp(west+.075,east-.075,t);
    // Several architectural rods above the openings hang from the soffit and
    // carry lights without obstructing the stair/escalator paths below.
    const aboveStairs=kendallTransitCuts.some(({ring})=>pip(x,z,ring));
    const base=aboveStairs?Y-1.65:0;
    frame.position.set(x,(base+Y)/2,z);
    frame.scale.y=(Y-base)/Y;
    frame.updateMatrix();
    columns.setMatrixAt(i,frame.matrix);
    world.addRail(x-.034,z,x+.034,z,base,Y,.15);
  });
  columns.computeBoundingSphere();
  group.add(columns);
}

function stripedPavers() {
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,
    polygonOffset:true,polygonOffsetUnits:-16});
  material.onBeforeCompile=(shader)=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 plazaXY;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nplazaXY = position.xz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 plazaXY;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 aligned = vec2(dot(plazaXY, vec2(0.995, 0.100)), dot(plazaXY, vec2(-0.100, 0.995)));
        vec2 tile = aligned * vec2(1.78, 6.25);
        tile.x += floor(tile.y) * 0.57;
        vec2 cell = floor(tile);
        float variation = fract(sin(dot(cell, vec2(15.14, 68.58))) * 191.37);
        float stripe = fract(sin(dot(floor(vec2(cell.x * .14, cell.y)), vec2(35.17, 101.54))) * 348.97);
        vec2 joint = abs(fract(tile + 0.5) - 0.5);
        vec2 aa = min(fwidth(tile), vec2(0.44));
        vec2 seam = 1.0 - smoothstep(vec2(0.019), vec2(0.019) + aa, joint);
        diffuseColor.rgb *= mix(.61, .89, variation) * mix(0.53, 1.19, step(0.29, stripe));
        diffuseColor.rgb *= 1.0 - 0.49 * max(seam.x, seam.y) * (1.0 - max(aa.x, aa.y));`);
  };
  material.customProgramCacheKey=()=> 'kendall-station-striped-pavers';
  return material;
}

export function buildKendallTransit(world, group) {
  const records = world.byRef.get(KENDALL_TRANSIT_REF)?.parts;
  const roof = records?.find(part=>world.data.B[part.i]?.kendallTransit==='canopy');
  if(!roof) return;
  roof.roofHeight = (x,z) => {
    const [west,east] = crossSection(z);
    return soffitHeight + .095 + .062 * Math.max(0,Math.min(x-west,east-x));
  };
  world.removeBuildings(part=>world.data.B[part.i]?.kendallTransit==='opening');
  const b = {masonry:new Acc(),glass:new Acc(),metal:new Acc(),shell:new Acc(),soffit:new Acc(),light:new Acc()};
  const stones=new Acc();
  addFlatPoly(stones,plaza,kendallTransitCuts.map(({ring})=>ring),.113,color('#b1ada2'));
  const geometry = stones.geometry();
  world.lawnPlacement.addGround(geometry, true);
  const paving = new THREE.Mesh(geometry,stripedPavers());
  paving.name='Kendall gateway striped paving';
  paving.receiveShadow=true;
  group.add(paving);
  stairGlazing(world,group,b,north,false);
  stairGlazing(world,group,b,south,true);
  elevatorHouse(b,records.find(part=>world.data.B[part.i]?.kendallTransit==='lift'));
  wing(world,group,b);
  mesh(group,b.masonry,'Kendall transit stair treads and stone plinths',{roughness:.88,side:THREE.DoubleSide});
  mesh(group,b.glass,'Kendall transit raked glass kiosks',{roughness:.28,metalness:.33,transparent:true,
    opacity:.43,depthWrite:false,side:THREE.DoubleSide},false);
  mesh(group,b.metal,'Kendall transit stainless entrance frames',{roughness:.38,metalness:.63});
  mesh(group,b.shell,'Kendall transit continuous composite canopy',{roughness:.43,metalness:.31});
  mesh(group,b.soffit,'Kendall transit stainless canopy soffit',{roughness:.28,metalness:.70});
  mesh(group,b.light,'Kendall transit soffit lights',{roughness:.42,emissive:'#d7e7e6',emissiveIntensity:.83},false);
}
