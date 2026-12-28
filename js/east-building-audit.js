import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1, offsetRing, pip } from './world.js';
import { campusBrickMaterial, exposedFaces } from './west-campus-buildings.js';
import { textTexture } from './textures.js';
import { mediaAt, mediaEntryHeight, mediaOrigin, mediaU, mediaV } from './east-grade-details.js';
import { buildMemorialApartments, prepareMemorialApartments } from './memorial-apartments.js';
import { prepareKendallOpenSpace } from './kendall-open-space.js';
import { buildKendallTransit, KENDALL_TRANSIT_REF, prepareKendallTransit } from './kendall-transit.js';
import { buildKendallMuseum } from './kendall-museum.js';

export const EAST_BUILDING_AUDIT_REFS = ['E1', 'E2', 'E14', 'E15', 'E17', 'E18', 'E19', 'E23', 'E25', 'E28', 'E37', 'E38', 'E40', 'E48', 'E70',
  'NE18', 'NE36', 'NE45', 'NE47', 'NE48', 'NE49', KENDALL_TRANSIT_REF];
const color = (value) => new THREE.Color(value);
const bronze = ['#675344','#705945','#795e44','#897053','#957a59','#a08565','#a4937e','#aba395','#b7b1a7'];
const stone = color('#c3bba8'), lighterStone = color('#dfd7c8'), grayRoof = color('#a4a5a2');
const dark = color('#465457'), silver = color('#adb7b8'), seam = color('#627073');
const towerGlass = color('#303e43'), historicGlass = color('#667e8a');

const mediaAlong = (x, z) => [(x - mediaOrigin[0]) * mediaU[0] + (z - mediaOrigin[1]) * mediaU[1], (x - mediaOrigin[0]) * mediaV[0] + (z - mediaOrigin[1]) * mediaV[1]];
const mediaCompass = Math.atan2(-mediaU[1], mediaU[0]);
const mediaRing = (points) => points.flatMap(([u, v]) => mediaAt(u, v));
const mediaCrown = mediaRing([[3.2,12.2],[13.6,12.8],[13.7,18.65],[28.6,18.65],[31.6,15.5],[31.9,23.8],[35.9,23.8],[35.9,6.0],[38.8,6.0],
  [38.8,2.6],[8.6,2.6],[6.5,2.9],[4.8,3.7],[3.7,4.9],[2.9,6.8],[2.7,9.1]]);
const mediaCylinder = mediaRing(Array.from({length: 48}, (_, i) => {
  const angle = i * Math.PI / 24;
  return [46.94 + 7.72 * Math.cos(angle), 11.7 + 8.05 * Math.sin(angle)];
}));
const mediaSkylight = mediaRing([[14.8,7.05],[27.1,7.05],[27.1,17.8],[14.8,17.8]]);
// The upper glass wall is set back. The eave sweeps past both screens and
// turns the Ames/Amherst corner on a much larger radius than the glazing.
// https://news.mit.edu/2019/e14-fund-media-lab-0725
const mediaEave = mediaRing([[-1,13.5],[13,13.5],[13.1,19.3],[28.9,19.3],[31,17.1],
  [31.3,24.4],[36.5,24.4],[36.5,6.6],[39.4,6.6],[39.4,-1.2],
  ...Array.from({length:17}, (_,i) => [8.6-9.6*Math.sin(i*Math.PI/32),8.4-9.6*Math.cos(i*Math.PI/32)])]);
const mediaBackRoof = [402.34,-107.01, 401.27,-106.53, 407.17,-93.41, 424.78,-101.23, 416.65,-119.41, 400.08,-112.04];
const mediaMechanical = [397.53,-117.73, 382.18,-110.91, 386.98,-100.18, 402.34,-107.01];
const whitakerWest = [[445.98,23.50,-193.56], [446.40,27.73,-198.01], [446.88,23.50,-202.51]];
const whitakerEast = [[471.90,23.50,-203.58], [472.60,25.35,-204.89], [473.20,23.50,-206.17]];
const whitakerSlopes = [[whitakerWest[0],whitakerEast[0],whitakerEast[1],whitakerWest[1]],
  [whitakerEast[2],whitakerWest[2],whitakerWest[1],whitakerEast[1]]];
const site4Tower = [560.27,-286.17, 551.96,-286.28, 544.58,-287.64, 538.0,-249.54, 537.36,-220.08,
  545.41,-219.97, 553.21,-218.34, 559.01,-247.69];
const site4Mechanical = [555.67,-239.49, 547.81,-241.33, 545.48,-241.31, 545.29,-232.14,
  539.46,-232.27, 539.35,-223.63, 552.29,-222.45];
const site4UpperConnector = [545.4,-285.9, 539.2,-286.5, 536.7,-260.1, 540.5,-259.8];
const oneBroadwayTower = [695.22,-386.95, 665.81,-335.98, 690.94,-321.58, 720.36,-372.55];
const commercialRoofs = {
  E70: [
    { p:[699.26,-375.39,696.65,-370.74,705.58,-365.76,708.19,-370.42], m:70.5, h:73.75 },
    { p:[697.77,-323.45,704.48,-319.69,712.08,-316.23,719.78,-313.42,727.33,-311.05,735.54,-308.79,
      742.99,-307.48,751.65,-306.23,755.55,-345.36,734.66,-347.61,716.4,-358.24], m:14.25, h:19.625, eastAudit:'glazed addition' },
  ],
  NE18: [{ p:[562.84,-336.76,561.54,-323.76,592.62,-320.67,593.92,-333.67], m:55.125,h:60.0 }],
  NE45: [{ p:[44.27,-411.02,58.87,-409.67,60.65,-428.77,46.05,-430.11],m:35.875,h:40.75 }],
  NE47: [{ p:[-43.8,-445.3,-22.4,-442.3,-26.1,-403.8,-47.3,-406.2],m:43.125,h:45.375 },
    { p:[-34.19,-430.22,-34.65,-425.7,-34.24,-424.51,-28.97,-423.99,-28.37,-424.48,-27.89,-429.82,-28.36,-430.34,-33.63,-430.86],m:45.375,h:46.75 }],
  NE49: [{ p:[-65.76,-420.66,-64.71,-432.28,-75.5,-433.28,-78.55,-407.49,-70.98,-406.27,-69.62,-420.93],m:22.625,h:27.125 }],
};

export function prepareEastBuildingAudit(data) {
  prepareMemorialApartments(data);
  prepareKendallOpenSpace(data);
  prepareKendallTransit(data);
  // Deacon Street's original north curb almost touches the Museum glazing.
  // Reserve a sidewalk alongside E28, retaining both lanes, the two end
  // junctions and the connection from the south side of the street.
  for (const route of data.R ?? []) {
    const p = route.p;
    // End the approaches on the landings. Turn onto the centre of Dewey's
    // stair before the handrails, keeping the shared plaza path in place.
    if (route.k === 'footway' && p.at(-2) === 690.5 && p.at(-1) === -166.8) {
      p.splice(-2, 2, 686.81, -166.20, 689.32, -167.33);
    } else if (route.k === 'steps' && p.at(-2) === 709.3 && p.at(-1) === -111.3) {
      p.splice(-2, 2, 709.66, -110.49);
    } else if (route.n === 'Deacon Street') {
      for (let i=0; i<p.length; i+=2) {
        if (p[i] === 419.1 && p[i+1] === -251.1) p[i+1] = -249.7;
        if (p[i] === 476.4 && p[i+1] === -245.2) p[i+1] = -243.8;
        if (p[i] === 480.5 && p[i+1] === -244.8) p[i+1] = -243.4;
      }
    } else if (route.k === 'footway' && p[14] === 476.7 && p[15] === -248.9) {
      p.splice(12, 6, 480.8,-247.7, 476.7,-248.1, 419.6,-254.2);
    } else if (route.k === 'footway' && p[0] === 480 && p[1] === -240 && p[2] === 480.5) {
      p.splice(2, 4, 480.5,-243.4, 480.8,-247.7);
    }
  }
  const pergola = data.B.find(({p,k,m,h}) => k==='roof' && m===2.5 && h===2.5 &&
    p.length===8 && p[0]===435.8 && p[1]===-20.1);
  if (pergola) {
    pergola.duplicate = true;
    data.seniorHousePergola = pergola;
  }
  const e14 = data.B.find((b) => b.ref === 'E14' && !b.part);
  if (e14) {
    e14.h = 22.875;
    e14.part = 1;
    for (const [p, h, eastAudit] of [[mediaCrown,26.875,'crown'],[mediaCylinder,28.75,'cylinder'],
      [mediaBackRoof,30.125,'mechanical'],[mediaMechanical,32.375,'mechanical']]) {
      data.B.push({ p, h, m: e14.h, k: e14.k, n: e14.n, ref: 'E14', part: 1, eastAudit });
    }
  }
  // The 2021 Site 3 addition is part of 238 Main Street (E48). Assign its
  // four existing survey footprints before the generic building pass, but
  // preserve every ring, base, height and collision record.
  const site3Pieces = new Set(['639.8,-247.1','603.6,-250.8','608.5,-239.7']);
  for (const piece of data.B) {
    if (piece.k==='commercial' && site3Pieces.has(piece.p.slice(0,2).join(',')) &&
        (piece.c==='#23acc4'||piece.h===78&&piece.m===76)) {
      piece.ref='E48';
      piece.n='E48 238 Main Street';
      piece.eastAudit=piece.h===78?'site3 plant':'site3 lab';
    }
    if(piece.ref==='E48')piece.n='E48 238 Main Street';
  }
  const officialNames = { E17: 'E17 Mudd Building', E18: 'E18 Ford Building', E19: 'E19 Ford Building',
    E37: 'E37 Graduate Tower at Site 4', E38: 'E38 MIT Welcome Center and Innovation HQ' };
  for (const piece of data.B) {
    if (!piece.ref && piece.n === 'E23') piece.ref='E23';
    if (!piece.ref && piece.n === 'E25 Whitaker College') piece.ref='E25';
    if (piece.ref==='E23') piece.n='E23 MIT Health';
    if (piece.ref==='E25' && piece.mat==='glass' && piece.p[0]===446.9) {
      piece.h=23.50;
      piece.eastAudit='atrium';
    }
    if (officialNames[piece.ref]) piece.n = officialNames[piece.ref];
    if (piece.ref === 'E17' && piece.m === 22 && piece.h === 26.2) piece.m = 23;
    if (piece.ref === 'E1' && piece.m) piece.h = 15.75;
    if (piece.ref === 'E2' && piece.h === 15) piece.h = 14.5;
    if (piece.ref === 'E2' && piece.h > 20) piece.h = 20.5;
    if (piece.part && piece.h===14 && piece.m===13.5 && piece.p[0]===355.1 && piece.p[1]===-158.2) {
      Object.assign(piece,{ref:'E15',eastAudit:'gateway roof'});
    }
    if (piece.part && piece.h===14 && !piece.m && piece.p[0]===347.2 && piece.p[1]===-171.2) {
      Object.assign(piece,{ref:'E15',eastAudit:'gateway pier',h:13.52});
    }
    if (piece.k==='roof' && piece.p[0]===784.8 && piece.p[1]===-199.1) {
      piece.duplicate = true;
      data.sloanGardenVestibule = piece;
    }
    if (piece.ref === 'E18' && piece.m === 22) piece.h = 27.5;
    if (piece.ref === 'E19' && piece.h === 29.2) piece.h = 29.75;
    // The western span already extends all the way to the roof in its own footprint.
    // Keep only the eastern extension in the raised connector to give the glazing one surface.
    if (piece.ref === 'E38' && piece.mat === 'metal' && piece.m === 12.5 && piece.h === 25) piece.p = site4UpperConnector;
    if ((!piece.ref || piece.ref==='NE18') && piece.p[0]===552.3 && piece.p[1]===-363.8) {
      piece.ref='NE18';
      piece.n='NE18 255 Main Street';
      piece.h=piece.h>20?55.125:13.25;
    }
    if (piece.ref==='NE45' && piece.h===32.4) piece.h=35.875;
    if (piece.ref==='NE36') piece.n='NE36 105 Broadway';
    if (piece.ref==='NE47' && piece.h===39.6) piece.h=43.125;
    if (piece.ref==='NE49' && piece.h===18) { piece.h=22.625;piece.n='NE49 600 Technology Square'; }
    if (piece.ref==='E70') piece.n='E70 Badger Building / One Broadway';
  }
  if (data.B.some(p=>p.eastAudit==='atrium') && !data.B.some(p=>p.eastAudit==='atrium glass')) {
    for (const [a,b,c,d] of whitakerSlopes) for (const triangle of [[a,b,c],[a,c,d]]) {
      const plane = new THREE.Plane().setFromCoplanarPoints(...triangle.map(p=>new THREE.Vector3(...p)));
      data.B.push({ p:triangle.flatMap(([x,,z])=>[x,z]), m:23.50, h:Math.max(...triangle.map(p=>p[1])),
        ref:'E25', n:'Whitaker atrium skylight', part:1, eastAudit:'atrium glass',
        roofHeight:(x,z)=>-(plane.constant+plane.normal.x*x+plane.normal.z*z)/plane.normal.y });
    }
  }
  const one = data.B.find((p)=>p.ref==='E70'&&p.h>90);
  if(one){
    one.p=oneBroadwayTower;
    one.m=19.625;
    one.h=70.5;
    data.B.push({ ...one, h:14.25, m:0, eastAudit:'tower plinth' });
  }
  for(const [ref,pieces] of Object.entries(commercialRoofs)){
    const building=data.B.find((p)=>p.ref===ref);
    if(!building || data.B.some((p)=>p.ref===ref&&p.eastAudit==='roof plant'))continue;
    for(const piece of pieces)data.B.push({eastAudit:'roof plant',...piece,n:building.n,ref,part:1});
  }
  const graduate = data.B.find((p) => p.ref === 'E37' && p.h > 100 && !p.eastAudit);
  if (graduate) {
    graduate.p = site4Tower;
    graduate.h = 96;
    for (const [p,m,h] of [[site4Mechanical,96,97.875],
      [[545.29,-232.14,545.48,-241.31,539.19,-241.44,538.94,-221.49,539.33,-221.49,539.46,-232.26],96,102.125]]) {
      data.B.push({ p, m, h, mat:'metal', ref:'E37', n:officialNames.E37, part:1, eastAudit:'roof plant' });
    }
  }
}

const xyz = (f, t, y, d = 0) => [f.x + f.tx * t + f.nx * d, y, f.z + f.tz * t + f.nz * d];

function plane(acc, f, a, b, h0, h1, c, depth = 0) {
  if (b - a < 0.013 || h1 - h0 < 0.013) return;
  for (const [t, y] of [[a,h0],[b,h0],[b,h1],[a,h0],[b,h1],[a,h1]]) {
    acc.v(...xyz(f, t, y, depth), f.nx, 0, f.nz, c, f.offset + t, y);
  }
}

function block(acc, f, t, y, w, h, depth, out, c) {
  if (w < 0.013 || h < 0.013) return;
  const [x, , z] = xyz(f, t, y, out);
  addBox(acc, x, y, z, w, h, depth, Math.atan2(-f.tz,f.tx), c);
}

function glassPane(buffers, f, a, b, bottom, top, number, shade, base = 0.026, cross = 0.52, litFraction = 0) {
  if (f.part) {
    a = Math.max(a, f.lo + 0.041); b = Math.min(b, f.hi - 0.041);
    bottom = Math.max(bottom, f.low + 0.031); top = Math.min(top, f.high - 0.031);
    base = Math.min(base, 0.039);
  }
  if (b - a < 0.17 || top - bottom < 0.17) return;
  const { trim, glass } = buffers;
  plane(trim, f, a, b, bottom, top, dark, base);
  number = Math.max(1, Math.min(number, Math.floor((b - a) / 0.16)));
  const unit = (b - a) / number;
  for (let i = 0; i < number; i++) {
    const lo = a + i * unit + 0.036, hi = lo + unit - 0.070;
    const n = hash1(f.x * 7.71 + f.z * 3.81 + i * 1.417 + top * 2.105);
    const c = shade.clone().multiplyScalar(0.81 + 0.29 * n);
    const mid = bottom + (top - bottom) * cross;
    const glazing = n < litFraction ? buffers.glow : glass;
    plane(glazing, f, lo, hi, mid + 0.022, top - 0.039, c, base + 0.008);
    plane(glazing, f, lo, hi, bottom + 0.040, mid - 0.023, c.clone().multiplyScalar(0.80 + n * 0.13), base + 0.008);
  }
}

function layer(group, acc, name, options, cast = true, material = null) {
  if (acc.empty) return;
  const mesh = new THREE.Mesh(acc.geometry(), material ?? new THREE.MeshStandardMaterial({ vertexColors: true, ...options }));
  mesh.name = name;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  group.add(mesh);
}

function newBuffers(world) {
  return { wall: new Acc(), brick: new Acc(true), trim: new Acc(), metal: new Acc(), glass: new Acc(),
    roof: new Acc(true, world.groundTex?.roof?.size ?? 7.8), ground: new Acc(true, 3.6), glow: new Acc() };
}

function mediaScreenMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.70, metalness: 0.16,
    transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMediaScreen;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMediaScreen = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMediaScreen;')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        vec2 screenCell = vMediaScreen / vec2(0.177, 0.26);
        vec2 footprint = fwidth(screenCell);
        vec2 lineDistance = abs(fract(screenCell + 0.5) - 0.5);
        float slat = 1.0 - smoothstep(0.11 - min(0.11, footprint.x * 0.70), 0.19 + footprint.x * 0.70, lineDistance.x);
        float wire = 1.0 - smoothstep(0.015, 0.035 + footprint.y * 0.60, lineDistance.y);
        slat = mix(slat, 0.28, smoothstep(0.12, 0.50, footprint.x));
        wire = mix(wire, 0.055, smoothstep(0.12, 0.50, footprint.y));
        diffuseColor.a *= mix(0.06, 0.93, max(slat, wire * 0.71));`);
  };
  material.customProgramCacheKey = () => 'media-screen-filter-v2';
  return material;
}

function finish(world, group, b) {
  layer(group, b.wall, 'Exterior walls and floor slabs', { roughness: 0.85 });
  layer(group, b.brick, 'Masonry infill and parapets', {}, true, campusBrickMaterial());
  layer(group, b.trim, 'Window surrounds and masonry trim', { roughness: 0.78 });
  layer(group, b.roof, 'Roof terraces and caps', { map: world.groundTex?.roof?.map ?? null, roughness: 0.89 });
  layer(group, b.metal, 'Metal screens, fins and curtain wall frames', { metalness: 0.26, roughness: 0.57 });
  layer(group, b.glass, 'Measured glazing pattern', { metalness: 0.25, roughness: 0.38 }, false);
  layer(group, b.ground, 'Paving and approaches', { map: world.groundTex?.concrete?.map ?? null, roughness: 0.91 }, false);
  const ambient = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: '#e9b67c', emissiveIntensity: 0.035 });
  layer(group, b.glow, 'Interior faces behind the glazed entrance', {}, false, ambient);
  return ambient;
}

function cap(buffers, part, roofColor = grayRoof, trimColor = null, eaves = 0.21) {
  addFlatPoly(buffers.roof, part.ring, part.holes, part.top, roofColor);
  if (part.base > 0.18) addFlatPoly(buffers.wall, part.ring, part.holes, part.base, roofColor.clone().multiplyScalar(0.76), false);
  if (!trimColor) return;
  const outer = offsetRing(part.ring, eaves);
  addWalls(buffers.trim, outer, part.top - 0.12, part.top + 0.13, trimColor, 1);
  addFlatPoly(buffers.trim, outer, [Array.from(part.ring)], part.top + 0.13, trimColor);
}

function indexCanopy(world,ring,base,top) {
  const xs = ring.filter((_,i)=>i%2===0), zs = ring.filter((_,i)=>i%2===1);
  world.indexSolid({ring,holes:[],i:-1,roof:'flat',base,top,wallTop:top,
    minx:Math.min(...xs),maxx:Math.max(...xs),minz:Math.min(...zs),maxz:Math.max(...zs)});
}

function mediaBand(world, b, f, a, z, screen, yMax = f.high, entry) {
  const hi = Math.min(f.high, yMax), low = f.low;
  plane(b.wall, f, a, z, low, hi, color('#899699'));
  if (z - a < 0.19) return;
  const levels = [0.26, 4.51, 8.41, 12.30, 16.33, 20.33, 23.45, 27.35, 30.08];
  for (let k = 1; k < levels.length; k++) {
    const bottom = Math.max(low + 0.03, levels[k - 1] + 0.08), top = Math.min(hi - 0.04, levels[k] - 0.12);
    if (top - bottom < 0.28) continue;
    const tone = screen ? color(k < 2 ? '#52676b' : '#354147')
      : f.part.ref === 'E14' ? color('#70817d') : color(k < 2 ? '#889797' : '#a7b4b1');
    const bays = Math.max(1,Math.round((z-a)/(screen ? 1.46 : 1.27)));
    const lit = f.part.ref === 'E14' ? (screen ? 0.52 : 1.0) : k===1 ? 0.35 : 0.17;
    const openRow = k===1 && entry && entry.left>a && entry.right<z;
    if (openRow) {
      for (const [lo,hi] of [[a+0.028,entry.left-0.05],[entry.right+0.05,z-0.028]]) {
        glassPane(b,f,lo,hi,bottom,top,Math.max(1,Math.round((hi-lo)/1.4)),tone,0.022,0.74,0.35);
      }
      glassPane(b,f,entry.left,entry.right,entry.grade+0.026,top,4,color('#6c8588'),0.035,0.73,0.23);
      const mid = (entry.left+entry.right)*0.5;
      for (const u of [mid-0.22, mid+0.22]) block(b.trim,f,u,entry.grade+0.93,0.045,0.34,0.035,0.069,silver);
    } else glassPane(b, f, a + 0.028, z - 0.028, bottom, top, bays, tone, 0.022, k <= 1 ? 0.74 : 0.27, lit);
    if (top < hi - 0.25) block(b.metal,f,(a+z)/2,top + 0.05,z-a,screen ? 0.13 : 0.075,0.13,0.097,silver);
  }
  const y0 = Math.max(low,4.64), y1 = hi - 0.03;
  if (!screen || y1 - y0 < 0.15 || z - a < 0.48) return;
  // The aluminum mesh hangs off the slab edges. Keep the shadow of
  // the dark spandrels visible through it, including in distant views.
  const left = a + 0.10, right = z - 0.10;
  plane(b.screen, f, left, right, y0, y1, color('#929694'), 0.46);
  for (const level of levels.slice(2,6)) {
    if (level-0.65 < y0 || level+0.22 > y1) continue;
    plane(b.metal,f,left,right,level-0.65,level+0.22,color('#252f33'),0.18);
  }
  const panels = Math.max(1,Math.round((right-left)/2.7));
  for(let i=1; i<panels; i++) {
    const t = left+(right-left)*i/panels;
    block(b.metal,f,t,(y0+y1)/2,0.062,y1-y0,0.09,0.48,seam);
  }
  for (const level of [y0+0.06,(y0+y1)/2,y1-0.06]) {
    block(b.metal,f,(a+z)/2,level,right-left,0.105,0.55,0.28,silver);
  }
  for (const u of [a + 0.10,z - 0.10]) {
    block(b.metal,f,u,(y0+y1)/2,0.13,y1-y0,0.13,0.44,seam);
    for (const level of [y0+0.06,...levels.filter(h=>h>y0+0.18 && h<y1-0.18),y1-0.06]) {
      block(b.metal,f,u,level,0.11,0.095,0.45,0.21,seam);
    }
  }
  const [ax,,az] = xyz(f,a+0.10,y0,0.44), [bx,,bz] = xyz(f,z-0.10,y0,0.44);
  world.addRail(ax,az,bx,bz,y0,y1,0.13);
}

function mediaStairHall(b,f,a,z) {
  // Street-facing glazed slot. The red stringer and handrail lie behind
  // the continuous curtain-wall posts, between the two exposed landings.
  const width = z-a;
  if (width < 10 || f.low > 4.5 || f.high < 21) return;
  const post = color('#434d4e'), landing = color('#c6beb1');
  const run = (y,h,shade) => {
    const x0 = a+1.06, x1 = z-0.94;
    b.glass.quad(xyz(f,x0,y,0.052),xyz(f,x1,y+3.90,0.052),
      xyz(f,x1,y+3.90+h,0.052),xyz(f,x0,y+h,0.052),shade);
  };
  run(4.36,0.39,color('#ac4d3a'));
  run(5.50,0.067,post);
  for (let j=0; j<=8; j++) {
    block(b.metal,f,a+1.06+(width-2)*j/8,5.15+3.90*j/8,0.035,0.76,0.023,0.055,seam);
  }
  for (const level of [4.51,8.41,12.30,16.33,20.33]) {
    block(b.trim,f,(a+z)/2,level,width,level===16.33 ? 1.05 : 0.26,0.055,0.06,landing);
    plane(b.glow,f,a+0.08,z-0.08,level-0.27,level-0.20,landing,0.046);
  }
  for (let j=0; j<=8; j++) {
    block(b.metal,f,a+0.06+(width-0.12)*j/8,11.61,0.075,22.18,0.088,0.135,post);
  }
}

function buildMedia(world, group) {
  const parts = world.byRef.get('E14')?.parts || [];
  if (!parts.length) return null;
  const b = newBuffers(world);
  b.screen = new Acc(true);
  const pale = color('#c2c8c7');
  const mediaEntry = (a,b) => ({ left:Math.min(a,b),right:Math.max(a,b),grade:mediaEntryHeight });
  for (const f of exposedFaces(world,parts)) {
    const src = world.data.B[f.part.i];
    if (src.eastAudit === 'cylinder') {
      plane(b.metal, f,f.lo,f.hi,f.low,f.high,color('#a4adaf').multiplyScalar(0.94+0.07*hash1(f.x*1.1+f.z)));
      block(b.metal,f,(f.lo+f.hi)/2,f.high-0.01,f.hi-f.lo,0.09,0.09,0.025,silver);
      continue;
    }
    if (src.eastAudit === 'crown') {
      mediaBand(world,b,f,f.lo,f.hi,false);
      continue;
    }
    if (src.eastAudit === 'mechanical') {
      plane(b.metal,f,f.lo,f.hi,f.low,f.high,color('#a7abab'));
      const y = f.low + (f.high-f.low)*0.72;
      for (let k=0;k<5;k++) block(b.metal,f,(f.lo+f.hi)/2,y+k*0.11,f.hi-f.lo,0.035,0.058,0.025,seam);
      continue;
    }
    const isFront = f.nx * -mediaV[0] + f.nz * -mediaV[1] > 0.94 && f.L > 50;
    if (!isFront) {
      const [baseU,baseV] = mediaAlong(f.x, f.z);
      const u = baseU+(f.lo+f.hi)*0.5*(f.tx*mediaU[0]+f.tz*mediaU[1]);
      const shared = f.nx * mediaV[0] + f.nz * mediaV[1] > 0.85 && u < 42;
      const frontReturn = f.nx*mediaU[0]+f.nz*mediaU[1]>0.94 && u>59.3 && u<60.3;
      const vRate = f.tx*mediaV[0]+f.tz*mediaV[1];
      const entry = frontReturn ? mediaEntry((3.68-baseV)/vRate, (7.22-baseV)/vRate) : null;
      if (shared) plane(b.metal, f,f.lo,f.hi,f.low,f.high,pale);
      else mediaBand(world,b,f,f.lo,f.hi,true,f.high,entry);
      continue;
    }
    const [u0] = mediaAlong(f.x, f.z);
    const sign = f.tx * mediaU[0] + f.tz * mediaU[1];
    for (const [umin,umax,type] of [[0,21.9,'screen'],[21.9,32.6,'glass'],[32.6,39.0,'frame'],[39.0,60.2,'screen']]) {
      const uA = (umin-u0)/sign, uB = (umax-u0)/sign;
      const a = Math.max(f.lo,Math.min(uA,uB)), z = Math.min(f.hi,Math.max(uA,uB));
      if (z-a < 0.05) continue;
      if (type === 'frame') {
        plane(b.metal,f,a,z,f.low,f.high,pale,0.018);
        const win0 = a + (z-a)*0.27, win1 = z - (z-a)*0.12;
        for (const [y0,y1] of [[0.48,4.39],[6.51,9.65],[11.89,14.81],[16.83,19.65]]) {
          glassPane(b,f,win0,win1,y0,y1,2,color('#8e9b9a'),0.099,0.82);
        }
      } else {
        const entry = umin===0 ? mediaEntry((0.67-u0)/sign, (4.91-u0)/sign) : null;
        mediaBand(world,b,f,a,z,type === 'screen',type === 'screen' ? 22.98 : f.high,entry);
        if (type === 'glass') mediaStairHall(b,f,a,z);
      }
    }
    block(b.metal,f,f.L/2,22.68,f.L,0.37,0.25,0.07,pale);
  }
  for (const part of parts) {
    const src = world.data.B[part.i];
    if (src.eastAudit === 'crown') {
      const outer = mediaEave;
      addFlatPoly(b.roof,outer,[mediaSkylight],part.top+0.16,color('#d1d3cf'));
      addFlatPoly(b.wall,outer,null,part.top-0.14,color('#d2cec2'),false);
      addWalls(b.trim,outer,part.top-0.14,part.top+0.16,color('#d8dcda'),1);
      indexCanopy(world,outer,part.top-0.14,part.top+0.16);
      // The roof is supported outside the recessed sixth-floor curtain wall.
      // https://web.mit.edu/campus-map/objimgs/object-E14.jpg
      for (const [u,v] of [[1.04,6.32],[8.8,0.76],[22.9,0.76]]) {
        const [x,z] = mediaAt(u,v);
        const h = part.top-0.14-part.base;
        addBox(b.trim,x,part.base+h/2,z,0.235,h,0.235,mediaCompass,pale);
        world.addPost(x,z,part.base,part.base+h,0.13);
      }
      const lamp = color('#f5ebd2');
      for (let i=0; i<23; i++) {
        const d = i*1.95, angle = Math.min(Math.PI/2,d/8.48);
        const [x,z] = mediaAt(8.6-8.48*Math.cos(angle)+Math.max(0,d-8.48*Math.PI/2),8.4-8.48*Math.sin(angle));
        addBox(b.glow,x,part.top-0.15,z,0.18,0.035,0.18,mediaCompass,lamp);
      }
      addFlatPoly(b.glass,mediaSkylight,null,part.top+0.145,color('#8eacb3'));
      for (let i = 0; i < 9; i++) {
        const [x,z] = mediaAt(14.87+1.52*i,12.42);
        addBox(b.metal,x,part.top+0.179,z,0.064,0.040,10.70,mediaCompass,silver);
      }
      for (let i = 0; i < 8; i++) {
        const [x,z] = mediaAt(21.0,7.08+1.53*i);
        addBox(b.metal,x,part.top+0.179,z,12.25,0.040,0.064,mediaCompass,silver);
      }
    } else if (src.eastAudit === 'cylinder') cap(b,part,color('#bcc2c2'),color('#b1babb'),0.04);
    else cap(b,part,color('#bbbeba'),pale,0.04);
  }
  layer(group, b.screen, 'Filtered aluminum mesh sun screen', {}, false, mediaScreenMaterial());
  return finish(world,group,b);
}

function towerCurtain(b,f) {
  const tone = color('#443c35');
  plane(b.wall,f,f.lo,f.hi,f.low,f.high,color('#262525'));
  const span = f.part.top - f.part.base - 0.76, floors = 27;
  const count = Math.max(1, Math.round(f.L / 2.23));
  const step = f.L / count, rise = span / floors;
  for(let course = 0; course < Math.ceil(floors / 3); course++) {
    const y0 = f.part.base + rise * course * 3;
    const y1 = Math.min(f.part.base + span,y0 + rise*3);
    const bottom = Math.max(f.low,y0), top = Math.min(f.high,y1);
    if (top-bottom < 0.08) continue;
    const shift = (course % 4 === 1 ? 0.13 : course % 4 === 3 ? -0.11 : 0) * step;
    for(let col = 0; col < count; col++) {
      const left = col * step, right = (col+1)*step;
      const split = Math.min(right - 0.48,left + step*(0.48 + hash1(col*1.53+f.x)*0.09)+shift);
      const a = Math.max(f.lo,left+0.02), z = Math.min(f.hi,right-0.02);
      const edge = Math.min(z, split);
      if (z-a < 0.08) continue;
      const lower = Math.min(8,Math.max(0,course + (hash1(col*1.31+course*0.23+f.z)>0.65 ? 1 : 0)));
      const c = color(bronze[lower]);
      // Site 4's bronze rainscreen projects beyond the dark ribbon windows.
      // https://www.wsp.com/en-us/projects/site-4-mit-kendall-square
      block(b.metal,f,(a+edge)/2,(bottom+top)/2,edge-a,top-bottom-0.09,0.21,0.123,c);
      for (const rat of [0.31,0.69]) {
        const u = a + (edge-a)*rat;
        if (edge-a > 0.20) block(b.metal,f,u,(bottom+top)*0.5,0.043,top-bottom-0.09,0.082,0.26,c.clone().multiplyScalar(0.79));
      }
      for (let k = 0; k < 3; k++) {
        const sill = Math.max(bottom,y0+k*rise), next = Math.min(top,y0+(k+1)*rise);
        glassPane(b,f,Math.max(a,split+0.028),z,sill+0.067,next-0.12,1,towerGlass,0.062,0.24);
      }
    }
    if (Math.abs(top-y1) < 0.011) block(b.metal,f,(f.lo+f.hi)/2,top-0.03,f.hi-f.lo,0.13,0.36,0.17,tone);
  }
  plane(b.metal,f,f.lo,f.hi,Math.max(f.low,f.part.top-0.86),f.high,color('#a9a399'),0.07);
}

function gridMasonry(b,f,profile) {
  const masonry = color(profile.brick), grid = color(profile.frame);
  plane(b.brick,f,f.lo,f.hi,f.low,f.high,masonry);
  const base = f.part.base;
  const width = profile.n ?? Math.max(1,Math.round(f.L / profile.bay));
  const step = f.L / width, initial = profile.first ?? 0.25;
  const floors = Math.max(1,Math.round((f.part.wallTop-base-initial) / profile.storey));
  const rise = (f.part.wallTop-base-initial-0.06)/floors;
  const pier = profile.pier ?? 0.42;
  for (let n=0;n<=width;n++) {
    const u = step*n;
    const a = Math.max(f.lo,u-pier/2), z = Math.min(f.hi,u+pier/2);
    if (z>a) block(b.trim,f,(a+z)/2,(f.high+f.low)/2,z-a,f.high-f.low,0.15,0.052,grid);
  }
  for (let k=0;k<=floors;k++) {
    const bottom = base+initial+k*rise;
    const railBottom = Math.max(f.low,bottom-profile.beam/2), railTop = Math.min(f.high,bottom+profile.beam/2);
    if (railTop > railBottom) block(b.trim,f,(f.lo+f.hi)/2,(railBottom+railTop)/2,f.hi-f.lo,railTop-railBottom,0.18,0.065,grid);
    if (k===floors) continue;
    const y0 = Math.max(f.low+0.02,bottom+(profile.sill ?? 0.91)), y1 = Math.min(f.high-0.02,bottom+rise-(profile.header ?? 0.28));
    if(y1-y0<0.4) continue;
    for(let n=0;n<width;n++) {
      const gap = profile.side ?? 0.12;
      let a = Math.max(f.lo+0.055,n*step+pier/2+gap), z = Math.min(f.hi-0.055,(n+1)*step-pier/2-gap);
      // Mudd's solid corner bay returns onto the lawn with a narrow stair light.
      if (f.part.ref==='E17') {
        if (f.nx< -0.95 && f.L>18 && n===width-1) continue;
        if (f.nz>0.95 && f.L>40) {
          if(n===0){ a=Math.max(a,step*0.59); z=Math.min(z,step*0.74); }
          else if(k===floors-1){
            if (n>2) continue;
            if (n===2) z=Math.min(z,step*2.55);
          }
        }
      }
      if(z-a<0.40) continue;
      if (profile.arch && k > 0) {
        const mid = (a+z)/2, half=(z-a)/2, rad=y1-y0;
        const head = (u) => y1-rad*0.16*((u-mid)/half)**2;
        const tint=color('#344447').multiplyScalar(0.81+0.23*hash1(n*2.1+k));
        for(let j=0;j<12;j++){
          const s=a+(z-a)*j/12, t=a+(z-a)*(j+1)/12;
          const p=xyz(f,s,head(s),0.041), q=xyz(f,t,head(t),0.041);
          b.glass.quad(xyz(f,s,y0,0.041),xyz(f,t,y0,0.041),q,p,tint);
          b.trim.quad(p,q,xyz(f,t,head(t)+0.10,0.041),xyz(f,s,head(s)+0.10,0.041),grid);
        }
        for(let j=1;j<6;j++) {
          const u=a+(z-a)*j/6;
          plane(b.metal,f,u-0.024,u+0.024,y0,head(u),dark,0.064);
        }
        for(let j=1;j<=3;j++)plane(b.metal,f,a,z,y0+rad*j/4,y0+rad*j/4+0.047,dark,0.064);
        block(b.trim,f,mid,y0-0.065,z-a+0.21,0.13,0.22,0.09,stone);
      } else {
        const count = z-a<1.55 ? 1 : (profile.divisions ?? (z-a>3.1?4:2));
        glassPane(b,f,a,z,y0,y1,count,profile.glass ?? historicGlass,0.043,profile.cross ?? 0.64);
        if (profile.soffit) {
          plane(b.metal,f,a,z,y1-0.18,y1,profile.soffit,0.057);
          plane(b.trim,f,a,z,y0,y0+0.072,grid,0.057);
        }
      }
    }
  }
}

function frameFacade(b,f,baySize,glassColor) {
  const shell = color('#a9a9a3'), trim = color('#cbcac0');
  plane(b.wall,f,f.lo,f.hi,f.low,f.high,shell);
  const floor = 4.02, count = Math.max(1,Math.round(f.L/baySize));
  for(let k=0;k<Math.ceil(f.part.top/floor);k++) {
    const y0=Math.max(f.low,k*floor+0.63),y1=Math.min(f.high,(k+1)*floor-0.13);
    if(y1-y0<0.27)continue;
    for (let i=0;i<count;i++) {
      const a=Math.max(f.lo,f.L*i/count+0.29),z=Math.min(f.hi,f.L*(i+1)/count-0.28);
      glassPane(b,f,a,z,y0,y1,Math.max(1,Math.round((z-a)/1.49)),glassColor,0.056,0.76);
    }
    if(y1<f.high-0.06) block(b.trim,f,(f.lo+f.hi)/2,y1+0.111,f.hi-f.lo,0.22,0.13,0.075,trim);
  }
}

function site4RoofPlay(b, part) {
  const dry = color('#abb7a5');
  addFlatPoly(b.roof,part.ring,null,part.top + 0.014,color('#78a7ad'));
  const shapes = [
    [[506.1,-254.6],[509.0,-256.8],[512.3,-255.5],[513.0,-252.3],[510.0,-250.4],[507.2,-251.5]],
    [[516.3,-249.7],[519.0,-249.0],[520.3,-246.3],[518.1,-243.3],[513.8,-243.7],[513.1,-247.4]],
    [[511.4,-242.6],[513.6,-241.6],[513.8,-238.6],[508.8,-241.1],[507.1,-244.5],[508.2,-245.1]],
    [[511.0,-260.8],[516.5,-260.2],[518.7,-257.4],[516.3,-252.9],[513.7,-253.5]],
  ];
  for (const ring of shapes) addFlatPoly(b.roof,ring.flat(),null,part.top+0.041,dry);
}

function innovationFrames(b,f) {
  const masonry=color('#b4ab94'), frame=color('#424947'), sash=color('#697270'), tint=color('#53696b');
  const limit=25.0, bays=Math.max(2,Math.round(f.L/4.12));
  const storeys=6, bay=f.L/bays, rise=limit/storeys;
  for(let k=0;k<storeys;k++){
    const bottom=k*rise, top=bottom+rise;
    const sill=Math.max(f.low,bottom+(k===0?.20:.52));
    const lintel=Math.min(f.high,top-.39);
    const lower=Math.max(f.low,bottom), upper=Math.min(f.high,top);
    plane(b.wall,f,f.lo,f.hi,lower,Math.min(sill,upper),masonry);
    plane(b.wall,f,f.lo,f.hi,Math.max(lintel,lower),upper,masonry);
    if(lintel<sill+.16) continue;
    let previous=f.lo;
    for(let i=0;i<bays;i++){
      const a=Math.max(f.lo,i*bay+(i===0?.32:.24));
      const c=Math.min(f.hi,(i+1)*bay-(i===bays-1?.32:.24));
      if(c<a+.28) continue;
      plane(b.wall,f,previous,a,sill,lintel,masonry);
      previous=c;
      const depth=k===0?-.09:-.23;
      const front=[xyz(f,a,sill),xyz(f,c,sill),xyz(f,c,lintel),xyz(f,a,lintel)];
      const reveal=[xyz(f,a+.04,sill+.035,depth),xyz(f,c-.04,sill+.035,depth),
        xyz(f,c-.04,lintel-.025,depth),xyz(f,a+.04,lintel-.025,depth)];
      for(let j=0;j<4;j++)b.wall.quad(front[j],front[(j+1)%4],reveal[(j+1)%4],reveal[j],
        masonry.clone().multiplyScalar(j===0?.89:.78));
      plane(b.trim,f,a+.037,c-.037,sill+.028,lintel-.018,frame,depth+.002);
      const nx=k===0?3:6, ny=k===0?3:4;
      const from=a+.08,to=c-.08, y0=sill+.073,y1=lintel-.066;
      // Keep the narrow sash legible from the opposite sidewalk and at oblique angles.
      const paneInset = 0.033;
      for(let row=0;row<ny;row++)for(let col=0;col<nx;col++){
        const x0=from+(to-from)*col/nx, x1=from+(to-from)*(col+1)/nx;
        const h0=y0+(y1-y0)*row/ny,h1=y0+(y1-y0)*(row+1)/ny;
        const glassTone=tint.clone().multiplyScalar(.72+.32*hash1(f.x*2.71+i*7.1+k*3.3+row*.96+col*.69));
        plane(b.glass,f,x0+paneInset,x1-paneInset,h0+paneInset,h1-paneInset,glassTone,depth+.012);
      }
      block(b.trim,f,(a+c)/2,sill-.018,c-a+.13,.062,.31,-.078,sash);
      if(k===0 && i%3===1){
        const u=(a+c)/2, y=Math.min(lintel-.05,2.72);
        for(const off of [-.77,0,.77])block(b.trim,f,u+off,(sill+y)/2,.059,y-sill,.05,depth+.033,frame);
        block(b.trim,f,u,y,1.57,.055,.048,depth+.033,frame);
        block(b.metal,f,u-.21,1.08,.035,.26,.068,depth+.062,sash);
        block(b.metal,f,u+.21,1.08,.035,.26,.068,depth+.062,sash);
      }
    }
    plane(b.wall,f,previous,f.hi,sill,lintel,masonry);
    if(k===0 && f.high>top) {
      block(b.wall,f,(f.lo+f.hi)/2,top+.10,f.hi-f.lo,.17,.25,.092,masonry);
      block(b.wall,f,(f.lo+f.hi)/2,top-.02,f.hi-f.lo,.08,.23,.068,masonry);
    }
  }
  if(f.high>limit)plane(b.wall,f,f.lo,f.hi,Math.max(limit,f.low),f.high,masonry);
}

// Cambridge PB #303 Site 3 design submission (2016), pp. 20–25,
// confirmed by Turner as-built photography and Lam Partners' lobby photography.
// https://www.cambridgema.gov/-/media/files/cdd/zoningdevel/specialpermitsadvisory/sp302_303_mit/sp303_bldg3_design_plans1.pdf
// https://www.turnerconstruction.com/projects/mitimco-mit-south-of-main-soma-site-3-lab-building
// https://www.lampartners.com/projects/soma-site-3-lab-building/
const site3FinPitch = 0.8382, site3FinDepth = 0.2286;

function site3Clock(b,f) {
  plane(b.brick,f,f.lo,f.hi,f.low,f.high,color('#76554e'));
  for (const y of [20.35,31.03,31.66]) {
    if(y>=f.low+0.10 && y<=f.high-0.10)block(b.trim,f,(f.lo+f.hi)/2,y,f.hi-f.lo,0.16,0.11,0.062,color('#c9c4b8'));
  }
  // The four long inset faces of the mapped tower carry large circular
  // clock dials; leave its short stepped corner pilasters intact.
  if(f.L<4.8||f.high<29.6||f.low>25.9)return;
  const u=f.L/2,y=27.6,r=1.40;
  if(u-r<f.lo||u+r>f.hi)return;
  const point=(angle,radius,depth)=>xyz(f,u+Math.cos(angle)*radius,y+Math.sin(angle)*radius,depth);
  for(let n=0;n<48;n++){
    const a=n*Math.PI/24,z=(n+1)*Math.PI/24;
    b.glass.tri(...xyz(f,u,y,0.023),...point(a,r,0.023),...point(z,r,0.023),color('#547277'));
    b.trim.quad(point(a,r-0.06,0.049),point(a,r+0.11,0.049),point(z,r+0.11,0.049),point(z,r-0.06,0.049),color('#e0dbca'));
  }
  // Pale spokes, inner ring and dark clock hands read at street distance.
  for(let n=0;n<12;n++){
    const a=n*Math.PI/6;
    b.trim.quad(point(a-0.028,0.71,0.052),point(a-0.028,r-0.12,0.052),point(a+0.028,r-0.12,0.052),point(a+0.028,0.71,0.052),color('#d8dfce'));
  }
  for(let n=0;n<32;n++){
    const a=n*Math.PI/16,z=(n+1)*Math.PI/16;
    b.trim.quad(point(a,0.68,0.054),point(a,0.73,0.054),point(z,0.73,0.054),point(z,0.68,0.054),color('#d8dfce'));
  }
  for(const [a,len] of [[Math.PI*0.25,0.83],[Math.PI*1.21,0.49]]){
    const p=(length,offset)=>xyz(f,u+Math.cos(a)*length-Math.sin(a)*offset,y+Math.sin(a)*length+Math.cos(a)*offset,0.059);
    b.trim.quad(p(0,-0.038),p(len,-0.030),p(len,0.030),p(0,0.038),color('#e4ddcd'));
  }
}

function site3Historic(b,f) {
  const brick=color('#80564f'), cream=color('#d0c6b3');
  plane(b.brick,f,f.lo,f.hi,f.low,f.high,brick);
  const north=f.nz< -0.85, bays=Math.max(1,Math.round(f.L/2.95)),step=f.L/bays;
  const storeys=[[0.08,3.55],[4.4,7.36],[8.23,11.00],[12.0,14.75],[15.93,18.56]];
  for(const [row,[bottom,top]] of storeys.entries()){
    const low=Math.max(f.low+0.03,bottom),high=Math.min(f.high-0.03,top);
    if(high-low<0.26)continue;
    for(let n=0;n<bays;n++){
      const t=(n+0.5)*step;
      const [x]=xyz(f,t,0);
      const entry=north&&Math.abs(x-611.5)<3.2&&row<2;
      if(entry)continue;
      const half=step*(row===0?0.42:0.28);
      const a=Math.max(f.lo+0.10,t-half),right=Math.min(f.hi-0.10,t+half);
      if(right-a<0.30)continue;
      glassPane(b,f,a,right,low,high,row===0?3:1,color(row===0?'#52635e':'#414d51'),0.028,row===0?0.81:0.53,row===0?0.37:0.10);
      if(row>0){
        // Original factory-style sash remains visibly divided, even in the
        // part-aware glazing pass which reduces pane depth.
        for(const u of [a+(right-a)/3,a+2*(right-a)/3])
          plane(b.metal,f,u-0.025,u+0.025,low+0.04,high-0.04,color('#a1a7a1'),0.052);
        for(const y of [low+(high-low)/3,low+2*(high-low)/3])
          plane(b.metal,f,a+0.04,right-0.04,y-0.022,y+0.022,color('#a1a7a1'),0.052);
        block(b.trim,f,(a+right)/2,low-0.075,right-a+0.20,0.15,0.13,0.071,cream);
        if(row===4)block(b.brick,f,(a+right)/2,high+0.11,right-a+0.17,0.19,0.12,0.06,brick.clone().multiplyScalar(1.12));
      }
    }
  }
  for(const [y,h,d] of [[4.05,0.15,0.18],[7.82,0.40,0.30],[11.62,0.18,0.16],[19.78,0.23,0.19]]){
    if(y-h/2>f.low&&y+h/2<f.high)block(b.trim,f,(f.lo+f.hi)/2,y,f.hi-f.lo,h,d,0.075,cream);
  }
  if(north&&f.L>25){
    const t=(611.5-f.x)/f.tx;
    if(t-3.2>f.lo&&t+3.2<f.hi){
      plane(b.wall,f,t-3.10,t+3.10,0.02,7.75,cream,0.12);
      // This portal trim is 0.12m proud of the masonry wall; draw its
      // closed glazing explicitly beyond that plane (glassPane limits
      // depth on mapped part footprints).
      for(const [bottom,top,cols,tint] of [[0.08,4.17,3,'#738681'],[4.38,6.71,2,'#617274']]){
        plane(b.metal,f,t-1.73,t+1.73,bottom,top,color('#444d4e'),0.135);
        for(let j=0;j<cols;j++){
          const a=t-1.58+j*3.16/cols,right=t-1.58+(j+1)*3.16/cols;
          const mid=bottom+(top-bottom)*0.72;
          plane(b.glass,f,a+0.035,right-0.035,bottom+0.04,mid-0.035,color(tint),0.147);
          plane(b.glass,f,a+0.035,right-0.035,mid+0.035,top-0.04,color(tint).multiplyScalar(0.90),0.147);
        }
      }
      for(const u of [t-2.73,t+2.73])block(b.trim,f,u,3.90,0.65,7.58,0.22,0.18,cream);
      block(b.trim,f,t,7.43,6.38,0.46,0.33,0.23,cream);
      block(b.trim,f,t,4.28,3.70,0.21,0.22,0.22,cream);
    }
  }
}

function site3Curtain(b,f) {
  const base=f.part.base,top=f.part.top;
  const north=f.nz< -0.85, verticalSide=Math.abs(f.nx)>0.85;
  const sideZ=f.z+f.tz*(f.lo+f.hi)/2;
  const atrium=base<1 && f.high<=24.001 && (north||(verticalSide&&sideZ<-241));
  const glazing=color('#596f77'), fascia=color('#a7aaa7');
  plane(b.wall,f,f.lo,f.hi,f.low,f.high,color('#505c5f'));
  const pitch=atrium?2*site3FinPitch:site3FinPitch;
  const n=Math.max(1,Math.round(f.L/pitch)),step=f.L/n;
  const retail=base<1 && f.low<4.55;
  const retailTop=4.55;
  const louver=top>50?top-11.1:Infinity;
  const glassBottom=Math.max(f.low+0.04,retail?retailTop:base+0.04);
  const glassTop=Math.min(f.high-0.04,louver);
  if(retail){
    const y0=Math.max(f.low+0.04,0.08),y1=Math.min(f.high-0.04,retailTop-0.15);
    if(y1>y0+0.25){
      // Continuous shopfront band; closed glazing, not an enterable lobby.
      glassPane(b,f,f.lo+0.03,f.hi-0.03,y0,y1,Math.max(1,Math.round((f.hi-f.lo)/1.67)),color('#6a7976'),0.037,0.78,0.55);
      if(!atrium&&retailTop<f.high)block(b.metal,f,(f.lo+f.hi)/2,retailTop-0.06,f.hi-f.lo,0.33,0.19,0.08,fascia);
    }
  }
  for(let j=0;j<n;j++){
    const a=Math.max(f.lo+0.022,j*step+0.035),z=Math.min(f.hi-0.022,(j+1)*step-0.035);
    if(z-a<0.11)continue;
    const variant=hash1(f.offset*0.37+j*2.23);
    // Gray/blue vision glass and scattered pale shadowboxes, not saturated cyan.
    for(let y=retail?retailTop:base;y<glassTop;y+=4.65){
      const low=Math.max(glassBottom,y+0.11),high=Math.min(glassTop,y+4.51);
      if(high-low<0.12)continue;
      const light=!atrium&&hash1(j*1.7+y*2.13+f.offset)<0.14;
      const shade=light?color('#aab1ae'):glazing.clone().multiplyScalar(0.79+0.31*variant);
      plane(b.glass,f,a,z,low,high,shade,0.026);
      if(atrium)plane(b.trim,f,a,z,low,low+0.09,fascia,0.042);
    }
    if(louver<f.high){
      plane(b.metal,f,a,z,Math.max(f.low,louver),f.high-0.02,color('#949c9c'),0.025);
      for(let y=Math.max(f.low,louver)+0.23;y<f.high-0.09;y+=0.34)plane(b.trim,f,a,z,y,y+0.064,color('#535b5c'),0.031);
    }
  }
  const finBottom=Math.max(f.low+0.03,retail&&!atrium?retailTop:base+0.03),finTop=f.high-0.03;
  if(finTop-finBottom>0.10){
    for(let j=1;j<n;j++){
      const t=j*step;
      if(t<f.lo+0.10||t>f.hi-0.10)continue;
      const depth=atrium?0.072:site3FinDepth;
      block(b.metal,f,t,(finBottom+finTop)/2,atrium?0.084:0.071,finTop-finBottom,depth,0.03+depth/2,
        color(j%5===0?'#c4c6c1':'#727c7c'));
    }
  }
}

function buildSite3(world,group) {
  const parts=world.byRef.get('E48')?.parts??[];
  if(!parts.length)return;
  const b=newBuffers(world);
  for(const f of exposedFaces(world,parts,'E48')){
    const src=world.data.B[f.part.i];
    if(src.eastAudit==='site3 plant')plane(b.metal,f,f.lo,f.hi,f.low,f.high,color('#8c9695'));
    else if(src.eastAudit==='site3 lab'){
      if(f.part.base<1&&f.low<24&&f.high>24){
        site3Curtain(b,{...f,high:24});site3Curtain(b,{...f,low:24});
      } else site3Curtain(b,f);
    }
    else if(f.part.base>10)site3Clock(b,f);
    else site3Historic(b,f);
  }
  for(const part of parts){
    const src=world.data.B[part.i];
    cap(b,part,color(src.eastAudit==='site3 lab'?'#a3a7a4':'#b2b0a7'),
      src.eastAudit==='site3 lab'?null:color('#c4b9a7'),0.045);
  }
  finish(world,group,b);
}

function buildSite4(world,group) {
  const parts=['E37','E38'].flatMap(ref=>world.byRef.get(ref)?.parts || []);
  if (!parts.length) return;
  const b=newBuffers(world);
  const historic = { brick:'#9e6e52',frame:'#9a735b',bay:4.7,storey:4.2,beam:0.22,pier:0.53,side:0.19,sill:0.82,arch:true,glass:color('#37484d') };
  for (const f of exposedFaces(world,parts)) {
    const src=world.data.B[f.part.i];
    if (src.eastAudit === 'roof plant') {
      plane(b.metal,f,f.lo,f.hi,f.low,f.high,color('#a1a39e'));
      continue;
    }
    if(f.part.ref==='E37' && f.part.top>40){towerCurtain(b,f);continue;}
    if(f.part.ref==='E37' && src.mat==='brick'){gridMasonry(b,f,historic);continue;}
    if (f.part.ref==='E38' && src.mat==='concrete') {innovationFrames(b,f);continue;}
    if (f.part.top<6) {
      frameFacade(b,f,3.6,color('#789091'));
      continue;
    }
    mediaBand(world,b,f,f.lo,f.hi,false);
    const course = f.part.ref === 'E37' ? '#a6a398' : '#778080';
    const density = f.part.ref === 'E37' ? 0.375 : 1.18;
    for(let x=f.lo+0.22;x<f.hi-0.12;x+=density) block(b.metal,f,x,(f.low+f.high)/2,0.056,f.high-f.low-0.07,0.16,0.20,color(course));
  }
  for (const part of parts) {
    const src=world.data.B[part.i];
    cap(b,part,part.top>40?color('#c7c7c0'):grayRoof,part.ref==='E37' && src.mat==='brick'?color('#9e7c68'):null);
    if(part.ref==='E38'&&part.top<6) site4RoofPlay(b,part);
  }
  // The two historic buildings meet at the Welcome Center. Center the
  // canopy on the existing passage and keep its full width unobstructed.
  // https://web.mit.edu/campus-map/objimgs/object-E38.jpg
  const main = { x:538.95,z:-290.51,tx:0.995,tz:0.100,nx:0.100,nz:-0.995,offset:0 };
  const header=color('#322f30'), fin=color('#454443'), bronzeTrim=color('#81705c');
  block(b.wall,main,0,5.68,7.40,2.30,1.96,0.91,header);
  const awning = [[-3.7,-0.07],[3.7,-0.07],[3.7,1.89],[-3.7,1.89]]
    .flatMap(([u,d])=>{const [x,,z]=xyz(main,u,0,d);return [x,z];});
  indexCanopy(world,awning,4.53,6.83);
  for(let j=-11;j<=11;j++) {
    block(b.metal,main,j*0.32,6.26,0.276,3.46,0.23,1.97,fin);
    block(b.metal,main,j*0.32,4.51,0.276,0.05,2.07,1.04,fin);
  }
  for (const side of [-1,1]) {
    const u=side*2.19;
    block(b.metal,main,u,2.29,3.02,4.53,0.33,0.11,header);
    glassPane(b,main,u-1.30,u+1.30,0.09,4.26,3,color('#556665'),0.29,0.64,0.25);
    for (const jamb of [u-1.3,u+1.3]) block(b.metal,main,jamb,2.18,0.084,4.22,0.12,0.32,bronzeTrim);
    block(b.metal,main,u,2.76,2.65,0.082,0.12,0.32,bronzeTrim);
    for (const handle of [-0.50,0.50]) block(b.trim,main,u+handle,1.18,0.04,0.62,0.13,0.38,silver);
  }
  if(typeof document!=='undefined'){
    const label='MIT WELCOME CENTER';
    const lettering=new THREE.Mesh(new THREE.PlaneGeometry(6.97,0.88),new THREE.MeshBasicMaterial({
      map:textTexture(label,{w:1024,h:112,font:'600 88px Arial',color:'#eceee9'}),transparent:true,depthWrite:false,
    }));
    lettering.position.set(...xyz(main,0,5.40,2.115));
    lettering.rotation.y=Math.atan2(main.nx,main.nz);
    group.add(lettering);
  }
  finish(world,group,b);
}

// https://capitalprojects.mit.edu/projects/buildings-e17-and-e18
const factoryProfiles = {
  E17:{brick:'#81574f',frame:'#baae97',bay:7.4,storey:3.87,beam:0.55,pier:0.68,side:0.05,sill:0.52,header:0.42,divisions:4,cross:0.74,glass:color('#343b41'),soffit:color('#24282a')},
  E18:{brick:'#865f54',frame:'#b5aa94',bay:6.6,storey:3.69,beam:0.53,pier:0.62,side:0.05,sill:0.54,header:0.40,divisions:4,cross:0.73,glass:color('#364047'),soffit:color('#272b2f')},
  E19:{brick:'#875d50',frame:'#686e69',bay:6.3,storey:3.62,beam:0.46,pier:0.62,side:0.18,sill:0.94,divisions:4,cross:0.24,glass:color('#667475'),soffit:color('#3e4341')},
};

function buildFactories(world,group) {
  const parts=['E17','E18','E19'].flatMap((ref) => world.byRef.get(ref)?.parts || []);
  if (!parts.length) return;
  const b = newBuffers(world);
  for(const f of exposedFaces(world,parts)){
    const profile = factoryProfiles[f.part.ref];
    if(f.part.base>10) {
      plane(b.brick,f,f.lo,f.hi,f.low,f.high,color(profile.brick).lerp(color('#8a8c86'),0.37));
      const stripBase=f.low+1.30;
      for(let n=f.lo+0.66;n<f.hi-1.12;n+=3.1) glassPane(b,f,n,n+0.89,stripBase,stripBase+0.89,1,color('#596362'));
    } else gridMasonry(b,f,profile);
  }
  for(const part of parts) cap(b,part,part.ref==='E19'?color('#707473'):color('#babcb7'),color(factoryProfiles[part.ref].frame),0.075);
  finish(world,group,b);
}

function sash(b,f,center,y0,y1,width,depth,door=false) {
  const rim=door?0.19:0.13, a=center-width/2, z=center+width/2;
  const margin=door?0.31:rim+0.018;
  if(a-margin<f.lo||z+margin>f.hi||y0-rim-0.062<f.low||y1+(door?0.37:rim)>f.high)return;
  const facing=Math.min(depth,0.026);
  plane(b.wall,f,a-rim,z+rim,y0-rim,y1+rim,lighterStone,facing);
  block(b.trim,f,center,y0-rim,width+rim*2,0.12,0.12,0.036,stone);
  glassPane(b,f,a,z,y0,y1,door?2:1,color('#495556'),0.037,door?0.76:0.44);
  for(const offset of [-1,1]) {
    block(b.trim,f,center+offset*(width/2+rim/2),(y0+y1)/2,rim,y1-y0+rim*1.5,0.06,0.033,stone);
  }
  if (door) {
    const leafTop = Math.min(y0+2.33,y1-0.41);
    for (const t of [a,center,z]) block(b.trim,f,t,(y0+y1)/2,0.084,y1-y0,0.082,0.09,lighterStone);
    for (const level of [y0+0.10,leafTop,y1]) block(b.trim,f,center,level,width,0.10,0.08,0.092,lighterStone);
    for (const sign of [-1,1]) {
      block(b.metal,f,center+sign*0.12,y0+0.99,0.041,0.32,0.075,0.11,color('#a6894e'));
      block(b.trim,f,center+sign*(width/2+0.11),y1-0.07,0.23,0.55,0.31,0.16,stone);
    }
    block(b.trim,f,center,y1+0.24,width+0.84,0.26,0.53,depth+0.25,lighterStone);
    block(b.trim,f,center,y1+0.11,width+0.66,0.093,0.45,depth+0.19,stone);
    return;
  }
  for (const r of [0.26,0.66,0.86]) block(b.trim,f,center,y0+(y1-y0)*r,width*0.97,0.043,0.021,0.054,color('#b5b5ac'));
  block(b.trim,f,center,(y0+y1)/2,0.044,y1-y0-0.10,0.025,0.054,color('#c0bfaf'));
}

function entryApron(world,b,f,center,width,height,steps,depth) {
  const stepH=height/steps;
  for(let k=0;k<steps;k++){
    const run=depth*(1-k/steps), top=stepH*(k+1);
    const a=center-width/2+0.07*k,z=center+width/2-0.07*k;
    const ring=[xyz(f,a,0,-0.03),xyz(f,z,0,-0.03),xyz(f,z,0,run),xyz(f,a,0,run)].flatMap(([x,,z])=>[x,z]);
    addFlatPoly(b.ground,ring,null,top,lighterStone);
    addWalls(b.trim,ring,top-stepH,top,stone,1);
    (world.extraGround??=[]).push((x,z)=>pip(x,z,ring)?top:null);
  }
}

function builderStone(b,f) {
  plane(b.wall,f,f.lo,f.hi,f.low,f.high,color('#c4bcaa'));
  // Shallow recessed joints must exceed the minimum drawable strip width.
  for(let row=Math.ceil(f.low/0.73);row<(f.high-0.021)/0.73;row++){
    const y=row*0.73;
    plane(b.wall,f,f.lo,f.hi,y,y+0.020,color('#a99f8e'),0.014);
    for(let t=(row%2)*0.82+0.78;t<f.L-0.15;t+=1.64){
      if(t<f.lo||t+0.016>f.hi)continue;
      plane(b.wall,f,t,t+0.016,y+0.020,Math.min(y+0.73,f.high),color('#aba08f'),0.014);
    }
  }
}

function grayHouse(world,group) {
  const parts=world.byRef.get('E1')?.parts || [];
  if(!parts.length)return;
  const b=newBuffers(world);
  const faces=exposedFaces(world,parts);
  const front=faces.filter((f)=>f.part.base<0.1&&f.part.top>7&&f.nz>0.80&&f.L>20)
    .sort((a,z)=>z.hi-z.lo-a.hi+a.lo)[0];
  for(const f of faces){
    if(f.part.top<6) {
      plane(b.wall,f,f.lo,f.hi,f.low,f.high,color('#a29681'));
      if(f.L>2.5 && f.nz>0.16)glassPane(b,f,f.lo+0.32,f.hi-0.32,f.low+0.39,Math.min(f.high-0.28,2.57),2,historicGlass);
      continue;
    }
    builderStone(b,f);
    const isMain=f.part.base<1;
    const count=f.L>23?7:Math.max(1,Math.round(f.L/(isMain?3.35:4.40)));
    const step=f.L/count;
    for(let j=0;j<count;j++){
      const u=(j+0.5)*step, w=Math.min(isMain?1.58:1.83,step*0.57);
      if(u-w/2<f.lo+0.03||u+w/2>f.hi-0.03)continue;
      if (!isMain) {
        sash(b,f,u,f.part.base+2.68,f.part.base+3.86,w,0.03);
        continue;
      }
      if(f.x===front?.x&&f.z===front.z&&j===(count-1)/2) sash(b,f,u,0.72,4.83,1.93,0.06,true);
      else sash(b,f,u,1.35,4.60,w,0.04);
      sash(b,f,u,5.93,7.96,w*0.91,0.04);
    }
    // A single exterior wall may be sliced vertically at adjoining rooflines.
    // Its continuous cornice and pilasters belong to the top slice only.
    if (f.high < f.part.wallTop - 0.01) continue;
    const bandY=f.part.top-0.99;
    for(const [y,depth] of [[bandY,0.14],[bandY+0.19,0.24],[f.part.top-0.06,0.19]]) {
      block(b.trim,f,(f.lo+f.hi)/2,y,f.hi-f.lo,0.12,depth,depth/2,lighterStone);
    }
    for(let t=f.lo+0.17;t<f.hi-0.12;t+=0.33) {
      block(b.trim,f,t,bandY-0.12,0.12,0.13,0.15,0.109,lighterStone);
    }
    if (isMain && f.L>23) for (const ratio of [0.29,0.71]) {
      const t=f.L*ratio;
      if(t<f.lo+0.32||t>f.hi-0.32)continue;
      block(b.trim,f,t,4.92,0.61,8.35,0.26,0.125,lighterStone);
      for(let l=-2;l<=2;l++)block(b.trim,f,t+l*0.10,4.92,0.046,8.30,0.033,0.26,stone);
      block(b.trim,f,t,9.10,0.84,0.25,0.35,0.17,lighterStone);
      block(b.trim,f,t,0.63,0.79,0.46,0.35,0.17,stone);
    }
  }
  for(const part of parts)cap(b,part,grayRoof,part.top>7?stone:null,0.12);
  if (front) {
    const m=front.L*0.5;
    entryApron(world,b,front,m,3.15,0.72,4,1.54);
    for(const t of [m-1.93,m+1.93]) {
      const [x,,z]=xyz(front,t,0,1.32);
      addBox(b.trim,x,0.55,z,0.49,0.77,0.49,0,stone);
    }
    const urn=new THREE.LatheGeometry([[0.0,0],[0.30,0],[0.24,0.10],[0.22,0.24],[0.36,0.39],
      [0.44,0.61],[0.38,0.84],[0.47,0.93],[0.46,1.00],[0.41,1.02],[0.29,0.87]].map(([x,y])=>new THREE.Vector2(x,y)),20);
    const material=new THREE.MeshStandardMaterial({color:'#a39884',roughness:0.84});
    for(const t of [m-6.34,m+6.34]) {
      const container=new THREE.Mesh(urn,material);
      container.position.set(...xyz(front,t,front.part.top+0.10,-0.37));
      container.castShadow=container.receiveShadow=true;
      group.add(container);
    }
  }
  finish(world,group,b);
}

function seniorHousePergola(world,group) {
  const surveyed=world.data.seniorHousePergola;
  if (!surveyed) return;
  // OSM 212292107 and MIT Admissions' courtyard photo show an open trellis on masonry piers.
  const [x,z,bx,bz,,,dx,dz]=surveyed.p;
  const length=Math.hypot(dx-x,dz-z), width=Math.hypot(bx-x,bz-z);
  const tx=(dx-x)/length,tz=(dz-z)/length,nx=-tz,nz=tx;
  const point=(u,v)=>[x+tx*u+nx*v,z+tz*u+nz*v];
  const grade=world.gradeAt(...point(length/2,width/2));
  const top=grade+surveyed.h, beamBottom=top-.28;
  const yaw=Math.atan2(-tz,tx), geometry=new Acc();
  const pier=color('#b9af98'), plinth=color('#c3b9a3');
  const beam=color('#38585e'), rafter=color('#4a6970');
  const timber=(u,v,y,w,h,d,shade)=>{
    const [px,pz]=point(u,v);
    addBox(geometry,px,y,pz,w,h,d,yaw,shade);
  };
  for(const u of [.43,length-.43]) for(const v of [.33,width-.33]) {
    const ground=world.gradeAt(...point(u,v));
    timber(u,v,(ground+beamBottom)/2,.41,beamBottom-ground,.41,pier);
    timber(u,v,ground+.086,.53,.17,.53,plinth);
    timber(u,v,beamBottom-.062,.49,.12,.49,plinth);
    world.addRail(...point(u-.02,v),...point(u+.02,v),ground,beamBottom,.46);
  }
  for(const v of [.33,width-.33]) {
    timber(length/2,v,top-.18,length-.26,.20,.20,beam);
    world.addRail(...point(.13,v),...point(length-.13,v),beamBottom,top-.08,.20);
  }
  const rafters=Math.ceil(length/.56);
  for(let i=0;i<rafters;i++) {
    const u=(i+.5)*length/rafters;
    timber(u,width/2,top-.04,.095,.08,width,rafter);
    world.addRail(...point(u,.061),...point(u,width-.061),top-.08,top,.095);
  }
  const mesh=new THREE.Mesh(geometry.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86}));
  mesh.name='70 Amherst courtyard pergola';
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
}

function seniorHouse(world,group) {
  const parts=world.byRef.get('E2')?.parts || [];
  if(!parts.length)return;
  const b=newBuffers(world);
  // The wings split an otherwise unbroken facade at 14.5 m, right through
  // the fifth-floor windows. Join only spans with identical exposed edges.
  const facing=[];
  for (const f of exposedFaces(world,parts)) {
    const prev=facing.at(-1);
    if(prev && prev.part===f.part && prev.x===f.x && prev.z===f.z &&
       prev.lo===f.lo && prev.hi===f.hi && prev.high===f.low) prev.high=f.high;
    else facing.push(f);
  }
  const historicEntry=facing.find((f)=>f.part.top>19&&f.nz < -0.84&&f.L>12 && f.low<1);
  const brick=color('#bbac9b'), base=color('#b5afa1'), joint=color('#766e64');
  for(const f of facing){
    plane(b.brick,f,f.lo,f.hi,f.low,f.high,brick);
    const endPavilion=f.part.top===11.5 && f.L>8 && f.L<9.5 &&
      ((f.nz>0.90 && f.x>460) || (f.nx< -0.90 && f.x<394));
    const storeys=f.part.top>19?6:f.part.top<13?3:4;
    const rise=(f.part.top-0.65)/storeys;
    const count=f===historicEntry ? 5 : Math.max(1,Math.round(f.L/2.98)), step=f.L/count;
    const yBase=3.54;
    if(f.low<0.08) {
      plane(b.wall,f,f.lo,f.hi,f.low,Math.min(f.high,yBase),base,0.018);
      for(let y=0.38;y<Math.min(f.high,yBase)-0.03;y+=0.42) plane(b.trim,f,f.lo,f.hi,y,y+0.025,joint,0.03);
    }
    if (f===historicEntry) {
      for (const y of [13.82,14.48]) block(b.trim,f,f.L/2,y,f.L,0.19,0.27,0.114,lighterStone);
    }
    // The three-storey end walls have blind stone niches flanking the
    // center sash. The long dormitory wings use regular windows instead.
    if(endPavilion) {
      plane(b.wall,f,0,f.L,yBase,f.high,stone,0.016);
      for(const t of [0.46,f.L-0.46])block(b.trim,f,t,7.07,0.62,6.96,0.24,0.095,lighterStone);
      for(const level of [3.82,10.57])block(b.trim,f,f.L/2,level,f.L,0.22,0.23,0.098,lighterStone);
      for(const level of [4.28,7.74])block(b.trim,f,f.L/2,level,1.95,0.18,0.26,0.13,lighterStone);
    }
    for(const y of [yBase,f.part.top-0.62,f.part.top+0.02]){
      if(y<f.low+0.03||y>f.high+0.035)continue;
      block(b.trim,f,(f.lo+f.hi)/2,y,f.hi-f.lo,0.15,0.18,0.09,lighterStone);
    }
    for(let row=0;row<storeys;row++){
      const bottom=row*rise+(row===4?1.22:0.94),top=bottom+(row===5 ? 1.00 : Math.min(1.62,rise*0.62));
      if(bottom<f.low+0.058||top>f.high-0.12)continue;
      for(let q=0;q<count;q++){
        const u=(q+0.5)*step;
        if(u-0.72<f.lo||u+0.72>f.hi)continue;
        if(endPavilion && row>0 && q!==1) {
          if(row===2)continue;
          const shadow=color('#918473');
          const arch=(t)=>xyz(f,u+0.58*Math.cos(t),6.44+0.58*Math.sin(t),0.041);
          plane(b.wall,f,u-0.58,u+0.58,4.07,6.44,color('#a9a08d'),0.041);
          for(let i=0;i<12;i++)b.trim.tri(...xyz(f,u,6.44,0.041),...arch(i*Math.PI/12),...arch((i+1)*Math.PI/12),shadow);
          continue;
        }
        if(f===historicEntry&&row===0&&q===Math.floor(count/2)){
          sash(b,f,u,0.63,2.96,1.68,0.073,true);
        } else {
          const w=f.L<7?1.11:1.16;
          glassPane(b,f,u-w/2,u+w/2,bottom,top,1,color('#444b50'),0.037,0.47);
          block(b.trim,f,u,bottom-0.05,w+0.21,0.10,0.21,0.095,lighterStone);
          plane(b.trim,f,u-w/2,u+w/2,bottom+0.46*(top-bottom),bottom+0.50*(top-bottom),color('#2d2929'),0.056);
          if (f===historicEntry || row===0) {
            block(b.trim,f,u,top+0.055,w+0.21,0.11,0.135,0.061,stone);
          }
        }
      }
    }
    if(f.high>f.part.top-0.08){
      // Recessed grilles below the cornice on the two end pavilions and
      // the raised center of the Amherst Street facade.
      const y=f.part.top-0.37;
      for (let q=0;q<count;q++) {
        const u=(q+0.5)*step;
        if(u-0.66<f.lo||u+0.66>f.hi)continue;
        plane(b.trim,f,u-0.63,u+0.63,y-0.15,y+0.15,joint,0.033);
        for(let j=-4;j<=4;j++)plane(b.trim,f,u+j*0.14-0.024,u+j*0.14+0.024,y-0.15,y+0.15,lighterStone,0.055);
      }
    }
  }
  for(const part of parts)cap(b,part,color('#babcb3'),lighterStone,0.11);
  if (historicEntry) {
    const f=historicEntry,m=(f.lo+f.hi)/2;
    const roof=[xyz(f,m-4.70,0,-0.08), xyz(f,m+4.70,0,-0.08), xyz(f,m+4.70,0,2.31), xyz(f,m-4.70,0,2.31)]
      .flatMap(([x,,z])=>[x,z]);
    addFlatPoly(b.roof,roof,null,7.6,grayRoof);
    addFlatPoly(b.trim,roof,null,7.13,stone,false);
    addWalls(b.trim,roof,7.13,7.60,lighterStone,1);
    indexCanopy(world,roof,7.13,7.60);
    block(b.trim,f,m,7.46,9.60,0.16,2.52,1.19,stone);
    block(b.trim,f,m,7.86,9.36,0.12,0.19,2.17,lighterStone);
    for(let i=-21;i<=21;i++)block(b.trim,f,m+i*0.216,7.70,0.096,0.21,0.15,2.17,lighterStone);
    entryApron(world,b,f,m,8.60,0.63,4,2.88);
    const geometry=new THREE.CylinderGeometry(0.262,0.325,6.39,16);
    const material=new THREE.MeshStandardMaterial({color:'#b8aa90',roughness:0.84});
    for(const t of [-3.47,-1.20,1.20,3.47]){
      const column=new THREE.Mesh(geometry,material), [x,y,z]=xyz(f,m+t,3.95,1.99);
      column.position.set(x,y,z);
      column.castShadow=column.receiveShadow=true;
      group.add(column);
      addBox(b.trim,x,0.77,z,0.73,0.34,0.66,Math.atan2(-f.tz,f.tx),stone);
      addBox(b.trim,x,7.11,z,0.69,0.29,0.60,Math.atan2(-f.tz,f.tx),lighterStone);
    }
  }
  seniorHousePergola(world,group);
  finish(world,group,b);
}

export function buildEastBuildingAudit(world) {
  const root=new THREE.Group();
  root.name='East Campus reference exteriors';
  world.group.add(root);
  let mediaGlow, gatewayGlow;
  for(const [name,build] of [['E14 Media Lab',buildMedia],['E37–E38 Kendall Gateway',buildSite4],
    ['E48 238 Main Street and SoMa Site 3',buildSite3],['E28 MIT Museum at the Gambrill Center',buildKendallMuseum],['Kendall/MIT South Headhouse',buildKendallTransit],
    ['E17–E19 Ames and Main Street',buildFactories],['E1 Gray House',grayHouse],['E2 70 Amherst',seniorHouse],
    ['E15 Wiesner Building',wiesner],['E23–E25 Whitaker and MIT Health',whitaker],['E40 Muckley Building',muckley],
    ['E62 North Garden entrance',sloanGardenEntry],['One Broadway and Northeast offices',eastOffices],
    ['100 Memorial Drive Apartments',buildMemorialApartments]]){
    const group=new THREE.Group();
    group.name=name;
    root.add(group);
    const lighting=build(world,group);
    if(name==='E14 Media Lab')mediaGlow=lighting;
    if(name==='E15 Wiesner Building')gatewayGlow=lighting;
  }
  return { update(night) {
    if(mediaGlow)mediaGlow.emissiveIntensity=0.012+night*0.39;
    if(gatewayGlow)gatewayGlow.emissiveIntensity=0.012+night*0.49;
  } };
}

function sloanGardenEntry(world,group) {
  const roof=world.data.sloanGardenVestibule;
  if (!roof) return;
  // The North Garden's glazed entry fills the level below the projecting metal roof.
  const top=6.05, soffit=5.77, floor=2.13;
  const ring=roof.p, b=newBuffers(world);
  const limestone=color('#bcb6a8'), fascia=color('#a7ada9');
  const mullion=color('#485c5c'), glass=color('#81a3a4'), interior=color('#a8a392');
  addFlatPoly(b.trim,ring,null,top,fascia);
  addFlatPoly(b.trim,ring,null,soffit,fascia.clone().multiplyScalar(.79),false);
  addWalls(b.trim,ring,soffit,top,fascia,1);
  (world.extraGround??=[]).push((x,z)=>pip(x,z,ring)?top:null);
  for(let i=0;i<ring.length;i+=2){
    const j=(i+2)%ring.length;
    world.addRail(ring[i],ring[i+1],ring[j],ring[j+1],soffit,top,.08);
  }
  const walls=[790.48,-210.11,789.39,-210.01,786.05,-206.27,771.48,-202.00,773.11,-195.81];
  addFlatPoly(b.wall,[...walls,784.62,-198.97,783.6,-203.4,784.5,-204.6,788.9,-203.5],
    null,floor,interior);
  for(let i=0;i<walls.length-2;i+=2){
    const [x,z,px,pz]=walls.slice(i,i+4), L=Math.hypot(px-x,pz-z);
    const tx=(px-x)/L,tz=(pz-z)/L;
    const f={x,z,tx,tz,nx:-tz,nz:tx,offset:0};
    const bottom=Math.min(floor,world.gradeAt(x,z),world.gradeAt(px,pz))-.03;
    plane(b.wall,f,0,L,bottom,floor+.07,limestone);
    world.addRail(x,z,px,pz,bottom,soffit,.095);
    const bays=Math.max(1,Math.round(L/1.23)), step=L/bays;
    for(let k=0;k<bays;k++){
      const a=k*step, c=glass.clone().multiplyScalar(.88+.14*hash1(i*2.17+k*3.41));
      for(const [lo,hi] of [[floor+.094,4.49],[4.55,soffit-.035]]) {
        plane(b.glass,f,a+.029,a+step-.028,lo,hi,c);
      }
      block(b.metal,f,a,(floor+soffit)/2,.052,soffit-floor,.072,0,mullion);
      if(i===4&&k===Math.floor(bays/2)){
        block(b.metal,f,a+step/2,3.31,.045,2.37,.082,0,mullion);
        for(const side of [-1,1]) block(b.metal,f,a+step/2+side*.085,3.18,.028,.27,.052,.055,fascia);
      }
    }
    block(b.metal,f,L,(floor+soffit)/2,.052,soffit-floor,.072,0,mullion);
    for(const y of [floor+.075,4.52,soffit-.018]) block(b.metal,f,L/2,y,L,.055,.082,0,mullion);
  }
  layer(group,b.trim,'North Garden entrance roof and soffit',{roughness:.68});
  layer(group,b.wall,'Raised entrance threshold and lobby floor',{roughness:.88});
  layer(group,b.metal,'North Garden curtain wall frames',{roughness:.57,metalness:.30});
  layer(group,b.glass,'North Garden vestibule glazing',
    {roughness:.33,metalness:.20,transparent:true,opacity:.52,depthWrite:false,side:THREE.DoubleSide},false);
}

function panelJoints(b,f,spacing,course,tone,width=0.022) {
  for(let y=Math.ceil(f.low/course)*course;y<f.high-width;y+=course) {
    plane(b.trim,f,f.lo,f.hi,y,y+width,tone,0.028);
  }
  for(let t=Math.ceil(f.lo/spacing)*spacing;t<f.hi-width;t+=spacing) {
    plane(b.trim,f,t,t+width,f.low,f.high,tone,0.028);
  }
}

function wiesnerPanels() {
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.72,metalness:0.13});
  material.onBeforeCompile=(shader)=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec2 wiesnerUv;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nwiesnerUv=uv;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec2 wiesnerUv;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 panel = wiesnerUv / vec2(0.73,0.86);
        vec2 joint = abs(fract(panel + 0.5) - 0.5);
        vec2 jointAA = max(fwidth(panel), vec2(0.008));
        vec2 seam = 1.0 - smoothstep(vec2(0.012), vec2(0.012) + jointAA, joint);
        diffuseColor.rgb *= 1.0 - 0.34 * max(seam.x, seam.y);`);
  };
  return material;
}

function wiesner(world,group) {
  const complete=world.byRef.get('E15')?.parts || [];
  const kind=p=>world.data.B[p.i].eastAudit;
  const gatewayRoof=complete.find(p=>kind(p)==='gateway roof');
  const gatewayPier=complete.find(p=>kind(p)==='gateway pier');
  const parts=complete.filter(p=>p!==gatewayRoof&&p!==gatewayPier);
  if(!parts.length)return;
  const b=newBuffers(world), panels=new Acc(true);
  const pale=color('#d8d9d5'), slate=color('#293a44');
  for(const f of exposedFaces(world,parts)){
    const service=f.part.base > 18;
    const low=f.part.top<10;
    plane(low?b.wall:panels,f,f.lo,f.hi,f.low,f.high,low?stone:pale);
    if(service)continue;
    if(low) {
      if(f.L>2.4&&f.nz>-0.80)glassPane(b,f,f.lo+0.36,f.hi-0.34,f.low+0.43,f.high-0.38,Math.max(1,Math.round((f.hi-f.lo)/1.50)),color('#56646a'),0.038,0.83);
      continue;
    }
    // Pei's corner overhang wraps around a recessed, glazed lobby.
    // https://listart.mit.edu/art-artists/wiesner-building-1985
    if (f.low<0.5 && f.nz< -0.89 && f.L>18 && f.L<19 && f.x>360) {
      glassPane(b,f,f.lo+0.17,f.hi-0.19,1.22,5.37,11,color('#4e5751'),0.036,0.68,0.53);
      for (let i=0;i<=11;i++){
        const t=f.lo+0.17+(f.hi-f.lo-0.36)*i/11;
        block(b.metal,f,t,3.29,0.074,4.15,0.107,0.094,seam);
      }
    }
    for(const [y0,y1] of [[5.75,6.89],[10.15,11.29],[14.55,15.67]]){
      if(f.low>y0+0.07||f.high<y1-0.06)continue;
      const continuous=f.L<1.3;
      const a=continuous?f.lo:Math.max(f.lo,0.12),z=continuous?f.hi:Math.min(f.hi,f.L-0.11);
      // Wrap the tinted ribbon across the little facets of the rounded corner.
      // Only the long straight bays have window frames.
      plane(b.glass,f,f.lo,f.hi,Math.max(y0,f.low),Math.min(y1,f.high),slate,0.007);
      if(!continuous)glassPane(b,f,a,z,y0,y1,Math.max(1,Math.round((z-a)/1.8)),slate,0.054,0.27);
    }
  }
  for(const part of parts)cap(b,part,color('#c2c2bd'),part.top>16?pale:null,0.050);
  const ames = { x:344.7, z:-140.7, tx:0.406, tz:0.914, nx:-0.914, nz:0.406, offset:0 };
  glassPane(b,ames,0.66,10.16,1.08,4.05,7,color('#586963'),0.036,0.77);
  glassPane(b,ames,1.28,4.53,1.10,3.46,2,color('#6c7c78'),0.091,0.69);
  for (const u of [1.85,4.01]) block(b.trim,ames,u,2.19,0.23,0.031,0.064,0.125,silver);
  for (const [i,j,shade] of [[0,0,'#9d9c80'],[1,0,'#b2a884'],[3,0,'#253842'],[4,0,'#b04b3d'],
    [0,1,'#c4b789'],[2,1,'#96988d'],[3,1,'#a1a59a'],[4,1,'#a73d34']]) {
    plane(b.trim,ames,11.0+i*0.56,11.50+i*0.56,1.34+j*0.53,1.83+j*0.53,color(shade),0.048);
  }
  entryApron(world,b,ames,4.95,9.1,0.91,6,3.75);
  const frontCap = [xyz(ames,0.32,0,0.02),xyz(ames,10.48,0,0.02),xyz(ames,10.48,0,1.45),xyz(ames,0.32,0,1.45)]
    .flatMap(([x,,z])=>[x,z]);
  addFlatPoly(b.ground,frontCap,null,0.91,stone);
  (world.extraGround??=[]).push((x,z)=>pip(x,z,frontCap)?0.91:null);

  // Pei's courtyard gateway has one curved lintel on a round pier and a rectangular entrance pier.
  if (gatewayRoof && gatewayPier) {
    const concrete=color('#b4a68a'), joint=color('#a5967c');
    addFlatPoly(b.trim,gatewayRoof.ring,null,gatewayRoof.top,concrete);
    addFlatPoly(b.glow,gatewayRoof.ring,null,gatewayRoof.base,joint,false);
    addWalls(b.trim,gatewayRoof.ring,gatewayRoof.base,gatewayRoof.top,concrete,1);
    addWalls(b.trim,gatewayPier.ring,gatewayPier.base,gatewayPier.top,concrete,1);
    addFlatPoly(b.trim,gatewayPier.ring,null,gatewayPier.top,concrete);
    for(const y of [2.75,5.42,8.06,10.72]) {
      addWalls(b.trim,offsetRing(gatewayPier.ring,.006),y,y+.052,joint,1);
    }
    const x=354.95,z=-155.33,angle=Math.atan2(-.914,.406);
    const base=world.gradeAt(x,z);
    addBox(b.trim,x,(base+gatewayRoof.base)/2,z,1.50,gatewayRoof.base-base,1.24,angle,concrete);
    world.addRail(x-.406*.38,z-.914*.38,x+.406*.38,z+.914*.38,base,gatewayRoof.base,1.24);
  }
  layer(group,panels,'Rounded white aluminum curtain wall panels',{},true,wiesnerPanels());
  const glow=finish(world,group,b);
  glow.emissive.set('#ed9b40');
  return glow;
}

function muckley(world,group) {
  const parts=world.byRef.get('E40')?.parts || [];
  if(!parts.length)return;
  const b=newBuffers(world);
  const brick=color('#845744'), reveal=color('#b8a586');
  for(const f of exposedFaces(world,parts)){
    if(f.part.base>10) {
      plane(b.metal,f,f.lo,f.hi,f.low,f.high,color('#788181'));
      for(let y=f.low+0.42;y<f.high-0.15;y+=0.19)plane(b.trim,f,f.lo,f.hi,y,y+0.038,grayRoof,0.039);
      continue;
    }
    plane(b.brick,f,f.lo,f.hi,f.low,f.high,brick);
    const count=Math.max(1,Math.round(f.L/4.73)); const unit=f.L/count;
    for(let k=0;k<4;k++){
      const y0=0.91+k*3.32,y1=y0+1.49;
      if(y0<f.low || y1>f.high)continue;
      for(let j=0;j<count;j++){
        const a=Math.max(f.lo+0.07,j*unit+0.27),z=Math.min(f.hi-0.06,(j+1)*unit-0.24);
        if(z-a<0.65)continue;
        const count=Math.max(1,Math.round((z-a)/1.15));
        glassPane(b,f,a,z,y0,y1,count,color(k===0?'#383637':'#384044'),0.052,0.21);
        for(let n=1;n<count;n++){
          const t=a+(z-a)*n/count;
          plane(b.trim,f,t-0.047,t+0.047,y0,y1,reveal,0.071);
        }
        block(b.trim,f,(a+z)/2,y0-0.049,z-a+0.07,0.098,0.13,0.046,reveal);
      }
    }
  }
  for(const part of parts)cap(b,part,color('#747c79'),part.base<1?color('#9b7461'):null,0.09);
  finish(world,group,b);
}

const officeProfiles = {
  NE18:{ wall:'#834e48', glazing:'#424b4f', roof:'#a3a6a1', count:13, bay:2.84, ratio:0.60 },
  NE36:{ wall:'#845749', glazing:'#506b77', roof:'#a4a5a1', count:6, bay:4.83, ratio:0.83 },
  NE45:{ wall:'#baa382', glazing:'#536f76', roof:'#a3a9a6', count:8, bay:2.32, ratio:0.71 },
  NE47:{ wall:'#b7b3a9', glazing:'#293439', roof:'#96988d', count:10, bay:3.09, ratio:0.49 },
  NE48:{ wall:'#c3bdad', glazing:'#384e52', roof:'#687071', count:5, bay:3.0, ratio:0.62 },
  NE49:{ wall:'#c7c2b9', glazing:'#394f50', roof:'#646e70', count:6, bay:3.20, ratio:0.61 },
};

function broadway105(b,f,profile) {
  plane(b.brick,f,f.lo,f.hi,f.low,f.high,color(profile.wall));
  const h=f.part.top-f.part.base,n=Math.max(1,Math.round(f.L/profile.bay)),step=f.L/n,span=h/6;
  const concrete=color('#b5afa1'), glass=color(profile.glazing);
  for(let row=0;row<6;row++){
    const a0=row*span, slab=row<2 ? 0.46 : 0.21;
    const bottom=Math.max(f.low+0.06,a0+0.43),top=Math.min(f.high-0.07,a0+span-0.26);
    if(top-bottom<0.46)continue;
    for(let i=0;i<n;i++){
      const a=Math.max(f.lo+0.06,i*step+0.36),z=Math.min(f.hi-0.06,(i+1)*step-0.36);
      if(z-a<0.21)continue;
      glassPane(b,f,a,z,bottom,top,Math.max(1,Math.round((z-a)/1.31)),row<2?color('#546b70'):glass,0.044,row<2?0.71:0.36);
      if (row < 2 && i > 0) {
        const u=i*step;
        if(u>f.lo+0.36&&u<f.hi-0.36) {
          block(b.brick,f,u,(bottom+top)/2,0.70,top-bottom,0.41,0.14,color('#825440'));
          block(b.trim,f,u,bottom+0.69,0.72,0.18,0.42,0.15,concrete);
        }
      }
    }
    if(top<f.high-0.08)block(b.trim,f,(f.lo+f.hi)/2,top+0.17,f.hi-f.lo,slab,0.20,0.106,concrete);
  }
}

// 300 Technology Square: a glass prow wraps the splayed Main Street corner.
// https://commons.wikimedia.org/wiki/File:300_Technology_Square_(MIT_Building_NE45),_Cambridge,_Massachusetts.jpg
function techSquareCorner(world,b,f) {
  const frame=color('#7c959b'), glazing=color('#456d80');
  const count=Math.max(1,Math.round(f.L/1.33)), rise=f.part.wallTop/8;
  plane(b.metal,f,f.lo,f.hi,f.low,f.high,frame);
  for(let row=0;row<8;row++){
    const y0=rise*row, y1=y0+rise;
    glassPane(b,f,f.lo,f.hi,y0+0.08,y1-0.07,count,glazing,0.034,0.72);
    plane(b.metal,f,f.lo,f.hi,y1-0.97,y1-0.04,color('#60767e'),0.061);
    block(b.trim,f,f.L/2,y1-0.095,f.L,0.12,0.24,0.067,frame);
  }
  for(let i=0;i<=count;i++){
    block(b.metal,f,f.L*i/count,f.high/2,0.068,f.high,0.14,0.103,silver);
  }
  if(f.nz<0.95)return;
  const y=f.high+0.77, mid=f.L/2;
  const roof=[[-0.68,-5.0],[f.L+0.68,-5.0],[f.L+0.68,2.40],[-0.68,2.40]]
    .flatMap(([t,d])=>{const [x,,z]=xyz(f,t,0,d);return [x,z];});
  indexCanopy(world,roof,y-0.13,y+0.15);
  block(b.metal,f,mid,y+0.05,f.L+1.36,0.20,7.4,-1.30,frame);
  for(let i=0;i<=6;i++){
    const u=-0.57+i*(f.L+1.14)/6;
    block(b.trim,f,u,y-0.12,0.16,0.17,7.40,-1.30,seam);
    if (i===1||i===5) for(const d of [-0.41,-4.47]){
      block(b.metal,f,u,y-0.47,0.19,0.64,0.19,d,seam);
    }
  }
  for(let i=0;i<=5;i++)block(b.trim,f,mid,y-0.11,f.L+1.36,0.16,0.16,2.30-i*1.44,seam);
}

function officeMassing(b,f,profile) {
  const height=f.part.wallTop-f.part.base;
  const rows=f.part.top<16?Math.max(1,Math.round(height/4.5)):profile.count;
  const t0=f.part.base, rise=height/rows, w=profile.bay, n=Math.max(1,Math.round(f.L/w)), unit=f.L/n;
  const shell=f.part.ref==='NE18'?b.brick:b.wall;
  plane(shell,f,f.lo,f.hi,f.low,f.high,color(profile.wall));
  if(f.part.ref!=='NE18')panelJoints(b,f,unit,0.83,color(profile.wall).multiplyScalar(0.67));
  const mainStreet = f.part.ref==='NE18' && f.nz>0.95 && f.L>40;
  for(let k=0;k<rows;k++) {
    const a0=t0+k*rise;
    const lower=Math.max(f.low+0.04,a0+(k===0?0.40:0.73)),top=Math.min(f.high-0.07,a0+rise-0.51);
    if(top-lower<0.44)continue;
    const ratio=k===0 && f.part.ref!=='NE18'?0.87:profile.ratio;
    for (let j=0;j<n;j++){
      const a=Math.max(f.lo+0.05,(j+(1-ratio)/2)*unit),z=Math.min(f.hi-0.05,(j+(1+ratio)/2)*unit);
      if(z-a<0.34)continue;
      const tone=color(profile.glazing).multiplyScalar(0.92+0.16*hash1(f.x*7.3+j*7.7+k));
      const lobby=k===0 && mainStreet && j>=1 && j<=4;
      const span=lobby ? unit*0.17 : 0;
      glassPane(b,f,a-span,z+span,lobby?0.08:lower,top,lobby || ratio>0.78?2:1,tone,0.045,k===0?0.81:0.28);
      if(lobby) {
        for(const side of [-1,1])block(b.metal,f,(a+z)/2+side*0.11,1.10,0.04,0.45,0.072,0.092,silver);
      } else if(f.part.ref==='NE18') {
        plane(b.trim,f,a,z,lower+0.10,lower+0.19,color('#ba9381'),0.061);
        plane(b.trim,f,(a+z)/2-0.036,(a+z)/2+0.036,lower,top,seam,0.068);
      }
      if(k===0 && f.part.ref!=='NE18' && j>0 && j*unit>f.lo+0.14 && j*unit<f.hi-0.14) {
        block(b.wall,f,j*unit,(lower+top)/2,0.28,top-lower,0.21,0.082,color(profile.wall));
      }
    }
    if(k>0 && f.part.ref==='NE18')plane(b.trim,f,f.lo,f.hi,lower-0.18,lower-0.125,color('#956c5c'),0.055);
  }
}

function broadwayWall(b,f,src) {
  if(f.part.base>=17.0) {
    const concrete=color('#aea18a');
    plane(b.wall,f,f.lo,f.hi,f.low,f.high,concrete);
    const floors=13, rise=(f.part.top-f.part.base)/floors;
    const n=Math.max(1,Math.round(f.L/1.08)),step=f.L/n;
    for(let j=0;j<n;j++){
      const t=(j+0.5)*step;
      const a=Math.max(f.lo+0.03,t-step*0.31),z=Math.min(f.hi-0.03,t+step*0.31);
      if(z-a<0.19)continue;
      for(let k=0;k<floors;k++){
        const low=Math.max(f.low+0.04,f.part.base+k*rise+0.36), high=Math.min(f.high-0.04,f.part.base+(k+1)*rise-0.33);
        glassPane(b,f,a,z,low,high,1,color('#4c5756'),0.045,0.69);
      }
    }
    for(let k=0;k<=floors;k++){
      const y=f.part.base+k*rise;
      if(y<f.low+0.01||y>f.high+0.01)continue;
      block(b.trim,f,(f.lo+f.hi)/2,y,f.hi-f.lo,(k%3===0)?0.42:0.30,0.30,0.114,concrete);
    }
    return;
  }
  const addition=src.eastAudit==='glazed addition';
  plane(b.wall,f,f.lo,f.hi,f.low,f.high,color('#aeb2b0'));
  const levels=addition?[14.25,16.77,19.625]:[0,5.36,9.8,14.25];
  const frame=color('#425459'), pane=color('#48616e');
  const left=f.lo+0.09, right=f.hi-0.09;
  const bays=Math.max(1,Math.round((right-left)/1.23)), pitch=(right-left)/bays;
  for(let k=1;k<levels.length;k++){
    const y0=Math.max(f.low+0.06,levels[k-1]+(addition||k===1?0.26:1.16)),y1=Math.min(f.high-0.03,levels[k]-0.23);
    if(y1-y0<0.42||right-left<0.21)continue;
    const transom=y0+(y1-y0)*(k===1?0.73:0.38);
    plane(b.trim,f,left,right,y0,y1,frame,0.021);
    for(let j=0;j<bays;j++){
      const a=left+j*pitch+0.045,z=left+(j+1)*pitch-0.045;
      const tint=pane.clone().multiplyScalar(0.96+0.08*hash1(f.offset+j*17.7+k*3.4));
      plane(b.glass,f,a,z,y0+0.045,transom-0.043,tint,0.039);
      plane(b.glass,f,a,z,transom+0.043,y1-0.045,tint.clone().multiplyScalar(0.92),0.039);
    }
    if(y1<f.high-0.04)block(b.metal,f,(f.lo+f.hi)/2,y1+0.10,f.hi-f.lo,0.22,0.35,0.134,silver);
  }
}

function eastOffices(world,group) {
  const refs=['E70',...Object.keys(officeProfiles)];
  const parts=refs.flatMap((ref)=>world.byRef.get(ref)?.parts||[]);
  if(!parts.length)return;
  const b=newBuffers(world);
  for(const f of exposedFaces(world,parts)){
    const src=world.data.B[f.part.i];
    if (src.eastAudit==='roof plant') {
      plane(b.wall,f,f.lo,f.hi,f.low,f.high,color('#95988f'));
      if(f.L>3.5) {
        for(let y=f.low+0.33;y<f.high-0.19;y+=0.20)plane(b.trim,f,f.lo+0.28,f.hi-0.28,y,y+0.033,seam,0.037);
      }
    } else if(f.part.ref==='E70')broadwayWall(b,f,src);
    else if(f.part.ref==='NE36')broadway105(b,f,officeProfiles.NE36);
    else if(f.part.ref==='NE45' && f.z>=-381.71 && f.x>=43.39 && (f.z> -381 || f.z+f.tz*f.L> -381))techSquareCorner(world,b,f);
    else officeMassing(b,f,officeProfiles[f.part.ref]);
  }
  for(const part of parts){
    const p=officeProfiles[part.ref],src=world.data.B[part.i];
    cap(b,part,p?color(p.roof):color('#9d9d92'),part.base<1?color(p?.wall??'#afb3b1'):null,0.075);
    if(part.ref==='E70'&&part.top>40&&src.eastAudit!=='roof plant'){
      const r=offsetRing(part.ring,-0.57), sandstone=color('#a09276');
      for(let i=0;i<r.length;i+=2){
        const j=(i+2)%r.length;
        const dx=r[j]-r[i],dz=r[j+1]-r[i+1],n=Math.max(1,Math.round(Math.hypot(dx,dz)/6.2));
        for(let k=0;k<n;k++){
          const t=k/n,x=r[i]+dx*t,z=r[i+1]+dz*t;
          addBox(b.wall,x,(14.25+part.base)/2,z,1.13,part.base-14.25,1.04,Math.atan2(-dz,dx),sandstone);
          world.addRail(x-0.52,z,x+0.52,z,14.25,part.base,1.0);
        }
      }
    }
  }
  finish(world,group,b);
}

function whitaker(world,group) {
  const records=['E23','E25'].flatMap((ref)=>world.byRef.get(ref)?.parts||[]);
  const parts=records.filter(part=>world.data.B[part.i].eastAudit!=='atrium glass');
  for (const part of records) {
    const src=world.data.B[part.i];
    if (src.eastAudit==='atrium glass') part.roofHeight=src.roofHeight;
  }
  if(!parts.length)return;
  const b=newBuffers(world);
  const atrium=parts.find((p)=>world.data.B[p.i].eastAudit==='atrium');
  const faces=exposedFaces(world,parts);
  let portholeWall = null;
  for(const f of faces){
    if(f.part===atrium){
      if(f.nx<-0.77){
        const m=(f.lo+f.hi)/2;
        const [gx,,gz] = xyz(f,m,0,0.25);
        const grade = Math.max(0.27,world.gradeAt(gx,gz));
        mediaBand(world,b,f,f.lo,f.hi,false,f.high,{left:m-1.67,right:m+1.67,grade});
        if (world.gradeAt(gx,gz)<0.20) entryApron(world,b,f,m,3.76,0.27,2,0.93);
      }else{
        plane(b.metal,f,f.lo,f.hi,f.low,f.high,color('#aaadaa'));
        glassPane(b,f,f.lo+0.15,f.hi-0.15,f.low+0.60,f.high-0.54,4,color('#729497'),0.068,0.52);
      }
      continue;
    }
    const targeted=f.part.ref==='E25' && f.nx < -0.74 && f.x>448 && f.x<452 && f.z>=-214 && f.z<-193 && f.L>8;
    if(targeted&&(!portholeWall||f.hi-f.lo>portholeWall.hi-portholeWall.lo))portholeWall=f;
    plane(b.brick,f,f.lo,f.hi,f.low,f.high,color('#805448'));
    const rows=Math.max(1,Math.round(f.part.top/3.91)), step=Math.max(1,Math.round(f.L/3.44));
    const w=f.L/step;
    for(let k=0;k<rows;k++){
      const y0=k*3.91+1.10,y1=y0+1.64;
      if(y1>f.high-0.10||y0<f.low+0.06)continue;
      for(let i=0;i<step;i++){
        const t=(i+0.5)*w;
        if(targeted && Math.abs(t-f.L*0.63)<2.27)continue;
        const a=Math.max(f.lo+0.09,t-w*0.34),z=Math.min(f.hi-0.09,t+w*0.34);
        if(z-a<0.30)continue;
        const c=color(k===0?'#455152':'#383f41');
        const sill = k===0 ? Math.max(y0,...[a,(a+z)/2,z].map((u)=>{
          const [gx,,gz]=xyz(f,u,0,0.19);
          return world.gradeAt(gx,gz)+0.19;
        })) : y0;
        if (y1-sill<0.66) continue;
        const count=(z-a)>1.75?2:1;
        glassPane(b,f,a,z,sill,y1,count,c,0.052,0.42);
        for (let n=0;n<=count;n++){
          const t=a+(z-a)*n/count;
          plane(b.trim,f,t-0.068,t+0.068,sill,y1,stone,0.074);
        }
        block(b.trim,f,(a+z)/2,sill-0.067,z-a+0.26,0.134,0.24,0.095,stone);
      }
    }
    if(f.high>f.part.top-0.07)block(b.trim,f,(f.lo+f.hi)/2,f.part.top-0.20,f.hi-f.lo,0.18,0.16,0.068,color('#986e52'));
  }
  for(const part of parts){
    if(part!==atrium)cap(b,part,color(part.ref==='E23'?'#c9c9c0':'#777a76'),color('#a37964'),0.07);
  }
  if(atrium){
    const coord=(A,B,t)=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t];
    const skylight=color('#87a7a6');
    for(const [a,d,e,h] of whitakerSlopes) {
      b.glass.tri(...a,...d,...e,skylight); b.glass.tri(...a,...e,...h,skylight);
      for(let k=0;k<=7;k++){
        const A=coord(a,d,k/7), B=coord(h,e,k/7);
        const L=Math.hypot(A[0]-B[0],A[2]-B[2]);
        const c=coord(A,B,0.5),angle=Math.atan2(A[2]-B[2],B[0]-A[0]);
        const per=0.034/(L||1);
        const P=coord(A,B,-per),Q=coord(A,B,1+per);
        const along=[Math.cos(angle)*0.07,0,-Math.sin(angle)*0.07];
        const PA=[P[0]-along[2],P[1]+0.012,P[2]+along[0]];
        const PB=[P[0]+along[2],P[1]+0.012,P[2]-along[0]];
        const QA=[Q[0]-along[2],Q[1]+0.012,Q[2]+along[0]];
        const QB=[Q[0]+along[2],Q[1]+0.012,Q[2]-along[0]];
        b.trim.tri(...PA,...PB,...QB,silver);b.trim.tri(...PA,...QB,...QA,silver);
        if(k===0||k===7)addBox(b.trim,c[0],c[1],c[2],0.07,0.09,0.07,angle,silver);
      }
    }
    const [westLo,westRidge,westHi]=whitakerWest, [eastLo,eastRidge,eastHi]=whitakerEast;
    b.glass.tri(...westHi,...westLo,...westRidge,color('#92aaaa'));
    // Carry the curtain-wall mullions up to the sloping edge of the gable.
    for(let i=1;i<8;i++){
      const P=coord(westHi,westLo,i/8);
      const height=(westRidge[1]-P[1])*(1-Math.abs(1-i/4));
      addBox(b.metal,P[0]-0.065,P[1]+height/2,P[2],0.12,height,0.115,0,seam);
    }
    b.glass.tri(...eastLo,...eastHi,...eastRidge,color('#a7bbb3'));
  }
  if(portholeWall){
    const circle=new THREE.CircleGeometry(1.00,32), lip=new THREE.TorusGeometry(1.025,0.079,8,32);
    const portalMaterial=new THREE.MeshStandardMaterial({color:'#505b59',metalness:0.23,roughness:0.33});
    const rimMaterial=new THREE.MeshStandardMaterial({color:'#b9a78b',roughness:0.81});
    const u=Math.min(portholeWall.hi-1.1,Math.max(portholeWall.lo+1.1,portholeWall.L*0.63));
    const rotation=Math.atan2(portholeWall.nx,portholeWall.nz);
    for(const y of [8.42,12.44,16.46]){
      const window=new THREE.Mesh(circle,portalMaterial), molding=new THREE.Mesh(lip,rimMaterial);
      window.position.set(...xyz(portholeWall,u,y,0.099));molding.position.copy(window.position);
      window.rotation.y=molding.rotation.y=rotation;
      group.add(window,molding);
    }
  }
  finish(world,group,b);
}
