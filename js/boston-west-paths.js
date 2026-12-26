import * as THREE from 'three';
import { Acc, addBand, addBox, addFlatPoly, addWalls, offsetRing, pip } from './world.js';
import { textTexture } from './textures.js';

// Match survey vertices rather than indices, which change as other areas are fitted.
export function prepareBostonWestPaths(data) {
  for (const r of data.R) {
    const p = r.p;
    if (r.k === 'residential' && r.n === 'Raleigh Street' && p[0] === -232.1) {
      // The 7 m default carriageway overlaps the west building. Center two
      // narrower lanes in the roughly 9 m interval between opposite facades.
      r.w = 5.8;
      p.splice(6, 4, -232.67,1121.1, -244.9,1085.8);
      continue;
    }
    if (r.k !== 'footway' && r.k !== 'path') continue;
    switch (p.slice(0,4).join(',')) {
      case '-255.7,1078.7,-238,1126.4':
        r.w = 1.5;
        p.splice(2, 0, -252,1084.3, -247.75,1088.5, -236.1,1121.8, -236.2,1123.2);
        break;
      case '-223.2,1140,-65.1,1084.2':
        // Follow the projecting corner of the row houses opposite Bay State Road.
        p.splice(2, 0, -143,1111.3, -127,1105.05, -111.2,1099.48, -94,1094.1);
        break;
      case '-667.6,1034.9,-457.4,1057.7':
        // Round the Yawkey Center, keeping its shared alley intersection.
        if (p[4] === -441) p.splice(4, 2, -451.35,1067.45, -449.12,1071.65, -436.18,1104.1, -436.7,1106.2);
        break;
      case '-461.4,1108.9,-461,1105.8':
        p.splice(-2, 2, -460.75,1103.38);
        break;
      case '-460.6,1102.4,-441,1102.1':
        r.w = 1.7;
        p.splice(0, 4, -460.75,1103.38, -438.4,1105.7, -436.7,1106.2);
        break;
      case '-976.9,594.7,-981.7,581.6':
        // Stay behind the W91 stalls and on the aisle side of the Westgate lot.
        r.w = 1.8;
        r.raisedWalk = true;
        p.splice(2, 0, -981.7,585.75);
        break;
      case '-991.6,471.9,-956.6,449':
        r.w = 1.8;
        r.raisedWalk = true;
        p.splice(2, 0, -984.51,468.21, -976.79,464.66, -967.69,460.5, -958,455.26);
        break;
      case '-984.8,684.3,-983.8,688':
        // Pass between the end piers and bench, ending on the dry bank.
        p.splice(2, 4, -983.3,684.06, -982.3,687.45, -982.45,690.1);
        break;
    }
  }
  prepareKenmore(data.B);
}

function prepareKenmore(parts) {
  const station = parts.find(b => b.n === 'Kenmore' && b.p[0] === -310.2);
  const roof = parts.find(b => b.k === 'roof' && b.m === 4 && b.p[0] === -310.3);
  if (!station || !roof) return;
  // The station label and canopy have the same footprint in the survey.
  // The surveyed 4–5 m roof spans both the boarding area and the bus lane.
  Object.assign(roof, {ref:'Kenmore', n:'Kenmore', stationPart:'canopy'});
  station.duplicate = true;
  for (const b of parts) {
    if (b.k === 'train_station' && b.p[0] === -280.8 && b.p[1] === 1211.9)
      Object.assign(b, {ref:'Kenmore', m:3.16, stationPart:'south'});
    if (b.p[0] === -263.2 && b.p[1] === 1186.5)
      Object.assign(b, {ref:'Kenmore', m:3.16, h:3.6, stationPart:'north'});
    if (b.n === 'Information Booth' && b.p[0] === -266.7)
      Object.assign(b, {ref:'Kenmore', h:3.25, stationPart:'booth'});
  }
}

// Model the open platform and two walk-in entrances. The columns and side
// glazing have physical footprints, leaving the surveyed doorways clear.
export function buildKenmoreStation(world) {
  const parts = world.byRef.get('Kenmore')?.parts;
  if (!parts) return;
  const structure = new Acc(), glass = new Acc(), platform = new Acc(true, 3);
  const steel = new THREE.Color('#44595b'), trim = new THREE.Color('#b6bec0');
  const green = new THREE.Color('#176747'), concrete = new THREE.Color('#afadb0');
  const glazing = new THREE.Color('#76a1b1');
  const group = new THREE.Group();
  group.name = 'Kenmore Square transit shelters';
  const sign = new THREE.MeshBasicMaterial({map: textTexture('Kenmore', {
    w:512, h:96, font:'700 80px Arial, sans-serif', bg:'#105d42',
  })});
  function nameplate(x, z, y, angle, width) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width,width*96/512),sign);
    panel.position.set(x,y,z);
    panel.rotation.y = angle;
    group.add(panel);
  }
  function rail(ax, az, bx, bz, y, height, depth, color, acc=structure) {
    addBox(acc,(ax+bx)/2,y,(az+bz)/2,Math.hypot(bx-ax,bz-az),height,depth,
      Math.atan2(az-bz,bx-ax),color);
  }
  // Overhead members meet the rim at square ends. Register those exact
  // corners so the camera cannot slip through a beam or column head.
  function beam(ax,az,bx,bz,low,high,width,color) {
    rail(ax,az,bx,bz,(low+high)/2,high-low,width,color);
    const scale=width/(2*Math.hypot(bx-ax,bz-az));
    const dx=(az-bz)*scale, dz=(bx-ax)*scale;
    // Use the same precision as the rendered vertices at this distance.
    const ring=Float32Array.of(ax+dx,az+dz,bx+dx,bz+dz,bx-dx,bz-dz,ax-dx,az-dz);
    world.indexSolid({ring,holes:[],i:-1,base:low,top:high,wallTop:high,roof:'flat',
      minx:Math.fround(Math.min(ax,bx)-Math.abs(dx)),maxx:Math.fround(Math.max(ax,bx)+Math.abs(dx)),
      minz:Math.fround(Math.min(az,bz)-Math.abs(dz)),maxz:Math.fround(Math.max(az,bz)+Math.abs(dz))});
  }

  for (const b of parts) {
    const kind = world.data.B[b.i]?.stationPart;
    if (!kind) continue;
    // Fit the thin rim after the generic building pass, which otherwise
    // raises roofs less than half a metre thick above their mapped height.
    if (kind === 'canopy') b.base = b.top - .24;
    const { ring, base, top } = b;
    if (kind === 'canopy') {
      // The survey fan widens eastwards. Steel ribs carry the glazing over
      // the busway, with the columns set behind the pedestrian through-route.
      const inner = offsetRing(ring,-.16);
      addFlatPoly(glass,inner,null,top,glazing);
      addWalls(structure,ring,base,top,steel,1);
      addWalls(structure,inner,base,top,steel,-1);
      addBand(structure,inner,ring,base,steel,true);
      addBand(structure,inner,ring,top,trim);
      b.baseHeight = (x,z) => pip(x,z,inner) ? top-.035 : base;
      const south = x => 1190.5 - .6*(x+310.3)/41.7;
      // Interpolate along the actual jogs in the north rim. A straight
      // chord leaves daylight between the beam ends and the perimeter.
      function north(x) {
        for (let i=8; i<ring.length-2; i+=2) {
          if (x>=ring[i+2]) return THREE.MathUtils.lerp(ring[i+1],ring[i+3],(x-ring[i])/(ring[i+2]-ring[i]));
        }
        return ring.at(-3);
      }
      for (let i=0; i<20; i++) {
        const x = -309.2 + i*2.07;
        const z0=north(x)+.06, z1=south(x)-.06;
        const main = i%4 === 1;
        beam(x,z0,x,z1,main ? 4.21 : 4.755,top-.018,main ? .23 : .075,main ? steel : trim);
        if (!main) continue;
        const z=z1-1.74;
        addBox(structure,x,2.28,z,.23,4.5,.23,0,steel);
        addBox(structure,x,.24,z,.42,.42,.42,0,concrete);
        beam(x,z-.7,x,z+.7,4,4.48,.64,steel);
        world.addPost(x,z,0,.45,.23);
        world.addPost(x,z,.45,4.53,.16);
      }
      for (let i=1; i<5; i++) {
        const interpolate = x => THREE.MathUtils.lerp(north(x),south(x),i/5);
        const west=-310.18, east=-268.9+.30*i/5;
        const start=interpolate(west), end=interpolate(east);
        beam(west,start,east,end,4.91,4.99,.075,trim);
      }
      const edge = [-310.16,1185.08, -268.7,1183.98, -268.6,1189.9, -310.28,1190.5];
      addFlatPoly(platform,edge,null,.087,concrete);
      world.site?.add(edge,.087,'deck');
      rail(-310.12,1185.22,-268.77,1184.12,.095,.015,.23,new THREE.Color('#d9b05b'));
      for (const x of [-301,-277]) {
        const z = south(x)-1.8;
        for (const dx of [-1.72,1.72]) {
          beam(x+dx,z-.0275,x+dx,z+.0275,3.81,4.99,.055,steel);
        }
        addBox(structure,x,3.42,z,4.5,.91,.12,0,green);
        world.addRail(x-2.25,z,x+2.25,z,2.965,3.875,.12);
        nameplate(x,z+.066,3.42,0,4.46);
        nameplate(x,z-.066,3.42,Math.PI,4.46);
      }
      // Face the bus lane. Leave both station access paths unobstructed.
      for (const x of [-303,-286.43,-278.15]) {
        const z = south(x)-1.36;
        for (const dx of [-.91,.91]) addBox(structure,x+dx,.29,z,.09,.44,.52,0,steel);
        for (let i=0; i<5; i++) {
          addBox(structure,x,.53,z-.22+i*.11,2.38,.06,.091,0,steel);
          addBox(structure,x,.66+i*.092,z+.24,2.38,.07,.055,0,steel);
        }
        world.addRail(x-1.0,z,x+1.0,z,.087,.56,.54);
        world.addRail(x-1.16,z+.24,x+1.16,z+.24,.56,1.07,.06);
      }
      continue;
    }
    if (kind === 'booth') {
      addWalls(structure,ring,0,.97,steel,1);
      addWalls(glass,ring,.97,2.87,glazing,1);
      addWalls(structure,ring,2.87,top,green,1);
      for (let i=0; i<ring.length; i+=4) addBox(structure,ring[i],1.94,ring[i+1],.06,2,.06,0,steel);
      addFlatPoly(structure,ring,null,top,trim);
      continue;
    }
    addFlatPoly(structure,ring,null,base,trim,false);
    addFlatPoly(structure,ring,null,top,steel);
    addWalls(structure,ring,base,top,green,1);
    addFlatPoly(platform,ring,null,.082,concrete);
    world.site?.add(ring,.082,'deck');
    for (let i=0;i<ring.length;i+=2) {
      const j=(i+2)%ring.length;
      // The approaches meet corners in the source data. Leave both adjacent
      // panels open, with glazed returns either side of the north door.
      if (kind==='south' && (i===10 || i===12)) continue;
      let ax=ring[i], az=ring[i+1], bx=ring[j], bz=ring[j+1];
      if (kind==='north' && i===8) bx=-260.28;
      if (kind==='north' && i===10) ax=-262.32;
      rail(ax,az,bx,bz,1.67,2.98,.048,glazing,glass);
      rail(ax,az,bx,bz,.19,.26,.12,steel);
      rail(ax,az,bx,bz,1.16,.078,.085,trim);
      for (const [x,z] of [[ax,az],[bx,bz]]) addBox(structure,x,1.61,z,.082,3.1,.082,0,steel);
      world.addRail(ax,az,bx,bz,.07,base,.12);
    }
    if (kind === 'north') nameplate(-261.3,1186.49,3.38,Math.PI,2.16);
    else nameplate(-278.16,1211.44,3.38,Math.atan2(.6,-.7),1.66);
  }

  for (const [acc,label,options] of [
    [structure,'Kenmore steel frames and entrance trim',{roughness:.65,metalness:.22}],
    [glass,'Kenmore busway glazing',{roughness:.23,transparent:true,opacity:.6,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true}],
    [platform,'Kenmore loading platform',{roughness:.95,map:world.groundTex.concrete.map}],
  ]) {
    if (acc.empty) continue;
    const mesh = new THREE.Mesh(acc.geometry(),new THREE.MeshStandardMaterial({ vertexColors:true,...options }));
    mesh.name = label;
    mesh.receiveShadow = true;
    mesh.castShadow = acc===structure;
    group.add(mesh);
  }
  world.group.add(group);
}
