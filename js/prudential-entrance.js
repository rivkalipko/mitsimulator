import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1 } from './world.js';
import { textTexture } from './textures.js';

export const PRUDENTIAL_ENTRANCE_REF = 'Prudential Boylston entrance';

// Boylston is past the short edge of the mapped canopy. Its longer leg
// returns alongside the retail arcade, while the tall entry hall is inset.
const length = Math.hypot(8.3, 23.1);
const ux = 8.3 / length, uz = 23.1 / length;
const point = (u, v, y) => [778.1 + ux * u + uz * v, y, 1225.9 + uz * u - ux * v];
const plan = (u, v) => { const [x, , z] = point(u, v, 0); return [x, z]; };
const frame = Math.atan2(-uz, ux);
const doorLine = 3.36, sideLine = 1.03, hallTop = 14.13, canopyTop = 14.65;
const lobby = [[doorLine, sideLine], [24.55, sideLine], [24.55, 3.95], [6.36, 3.95],
  [6.36, 14.75], [doorLine, 14.75]].flatMap(p => plan(...p));

export function preparePrudentialEntrance(data) {
  const canopy = data.B.find(part => part.n === 'Prudential Center' && part.k === 'retail' &&
    part.m === 15 && part.h === 15 && part.p[0] === 794.2 && part.p[1] === 1226.8);
  if (!canopy) return;
  canopy.ref = PRUDENTIAL_ENTRANCE_REF;
  canopy.m = hallTop;
  canopy.h = canopyTop;
  data.B.push({ n: canopy.n, ref: canopy.ref, k: 'retail', p: lobby, h: hallTop, part: 1 });
}

export function buildPrudentialEntrance(world) {
  const canopy = world.byRef.get(PRUDENTIAL_ENTRANCE_REF)?.parts.find(part => part.base === hallTop);
  if (!canopy) return;
  const group = new THREE.Group();
  group.name = 'Prudential Center Boylston Street atrium';
  const metal = new Acc(), wall = new Acc(), glass = new Acc(), roof = new Acc();
  const paving = new Acc(true, world.groundTex.concrete.size);
  const color = value => new THREE.Color(value);
  const white = color('#dbdfdc'), aluminum = color('#596566'), bronze = color('#494f49');
  const box = (acc, u, v, y, along, across, high, tint) =>
    addBox(acc, ...point(u, v, y), along, high, across, frame, tint);
  const forecourt = [[-2.77, -.62], [doorLine + .08, -.62], [doorLine + .08, 14.77], [-2.77, 14.77]]
    .flatMap(p => plan(...p));
  world.site?.add(forecourt, .075, 'deck');
  addFlatPoly(paving, forecourt, null, .075, color('#c6c5bb'));

  // The glass sits on an open grid. Use the glass, edge trim, and beams as
  // separate collision surfaces so the space between the joists stays open.
  canopy.base = canopyTop - .08;
  canopy.roofHeight = () => canopyTop - .045;
  for (let i = 0; i < canopy.ring.length; i += 2) {
    const j = (i + 2) % canopy.ring.length;
    world.addRail(canopy.ring[i],canopy.ring[i+1],canopy.ring[j],canopy.ring[j+1],canopyTop-.24,canopyTop,.06);
  }
  addFlatPoly(roof, canopy.ring, null, canopyTop - .045, color('#a8c7d1'));
  addWalls(metal, canopy.ring, canopyTop - .24, canopyTop, white, 1);
  for (const v of [.18, 2.02, 3.82, 5.77, 7.64, 9.50, 11.36, 13.23, 14.62]) {
    const end = v <= 3.82 ? 24.55 : 6.28;
    box(metal, end / 2, v, 14.34, end, .18, .47, white);
    world.addRail(...plan(.09,v),...plan(end-.09,v),14.105,14.575,.18);
  }
  for (const u of [.45, 1.56, 2.66, 3.76, 4.88, 6.16, 9.25, 12.30, 15.35, 18.40, 21.45, 24.49]) {
    const span = u < 6.28 ? 14.67 : 3.90;
    box(metal, u, span / 2, 14.54, .13, span, .18, white);
    world.addRail(...plan(u,.065),...plan(u,span-.065),14.45,14.63,.13);
  }
  box(metal, doorLine, 7.88, 13.88, .35, 13.72, .58, white);
  box(metal, 13.93, sideLine, 13.88, 21.19, .30, .58, white);

  const courses = [.12, 3.05, 4.48, 5.95, 7.41, 8.87, 10.34, 11.80, 13.56];
  const faces = [
    { a:1.03, b:14.75, bays:8, put:(acc, v, y, w, h, d, tint) => box(acc, doorLine, v, y, d, w, h, tint) },
    { a:3.36, b:24.55, bays:11, put:(acc, u, y, w, h, d, tint) => box(acc, u, sideLine, y, w, d, h, tint) },
  ];
  for (const [face, { a, b, bays, put }] of faces.entries()) {
    const step = (b - a) / bays;
    for (let row = 1; row < courses.length; row++) {
      const low = courses[row - 1], high = courses[row];
      for (let k = 0; k < bays; k++) {
        if (face === 0 && row === 1 && k > 0 && k < 7) continue;
        const tint = color('#5f898c').lerp(color('#9bb5ac'), hash1(13 * k + row * 6 + face) * .45);
        put(glass, a + (k + .5) * step, (low + high) / 2, step - .043, high - low, .038, tint);
      }
      put(metal, (a + b) / 2, high, b - a, .047, .09, aluminum);
    }
    for (let k = 0; k <= bays; k++) {
      const low = face === 0 && k > 1 && k < 7 ? 3.05 : .12;
      put(metal, a + k * step, (low + 13.58) / 2, .065, 13.58 - low, .11, aluminum);
    }
    put(metal, (a + b) / 2, .075, b - a, .15, .14, bronze);
  }

  // The two short returns close the ends of the L-shaped hall below the canopy.
  box(wall, 24.54, 2.49, hallTop/2, .14, 2.92, hallTop, aluminum);
  box(wall, 4.86, 14.74, hallTop/2, 3.00, .14, hallTop, aluminum);
  box(wall, 6.35, 9.32, hallTop/2, .18, 10.76, hallTop, color('#697472'));
  box(wall, 15.46, 3.94, hallTop/2, 18.16, .17, hallTop, color('#56645f'));
  box(metal, 3.17, 7.90, 3.10, 1.45, 10.44, .16, aluminum);
  for (let door = 0; door < 6; door++) {
    const v = 3.60 + door * 1.72;
    box(glass, doorLine + .12, v, 1.54, .04, 1.65, 2.88, color('#517375'));
    box(metal, doorLine + .10, v - .84, 1.55, .21, .07, 2.99, bronze);
    box(metal, doorLine + .072, v, 1.18, .09, 1.64, .047, aluminum);
  }

  for (const [acc, label, material] of [
    [metal, 'Boylston canopy structural grid and entrance frames', { roughness:.49, metalness:.23 }],
    [wall, 'Boylston atrium interior returns', { roughness:.83 }],
    [glass, 'Boylston blue-green curtain walls and doors', { roughness:.29, metalness:.28, transparent:true, opacity:.81, depthWrite:false, forceSinglePass:true }],
    [roof, 'Boylston blue glass canopy', { roughness:.32, metalness:.18, transparent:true, opacity:.61, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true }],
    [paving, 'Boylston shaded entrance paving', { roughness:.90, map:world.groundTex.concrete.map }],
  ]) {
    const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors:true, ...material }));
    mesh.name = label;
    mesh.receiveShadow = true;
    mesh.castShadow = acc === metal;
    group.add(mesh);
  }
  const lettering = new THREE.Mesh(new THREE.PlaneGeometry(11.04, 1.03),
    new THREE.MeshBasicMaterial({ map:textTexture('PRUDENTIAL CENTER', {
      w:1024, h:105, font:'700 77px Arial, sans-serif', color:'#e1e5e0',
    }), transparent:true, alphaTest:.12 }));
  lettering.position.set(...point(doorLine - .075, 7.89, 4.22));
  lettering.rotation.y = Math.atan2(-ux, -uz);
  group.add(lettering);
  world.group.add(group);
}
