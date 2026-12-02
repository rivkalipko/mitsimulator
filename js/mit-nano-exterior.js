import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1 } from './world.js';
import { exposedFaces } from './west-campus-buildings.js';

const originX = 11.3, originZ = -82.4;
const ux = 0.9134, uz = -0.407;
const siteYaw = Math.atan2(-uz, ux);
const at = (u, v) => [originX + ux * u - uz * v, originZ + uz * u + ux * v];
const outline = (points) => points.flatMap(([u, v]) => at(u, v));
const rectangle = (a, b, c, d) => outline([[a, c], [b, c], [b, d], [a, d]]);

// The open passage is confined to the west edge. The survey's roof and raised
// glass skins omit the lower academic volume behind them.
const lowerEnvelope = outline([
  [7.17, 0.38], [63.29, 0.38], [63.29, 24.91], [61.84, 24.91], [61.84, 51.46],
  [62.72, 51.46], [62.72, 56.94], [11.42, 56.94], [11.42, 45.86], [7.62, 45.86],
  [7.62, 32.85], [7.39, 32.85], [7.39, 26.18], [7.26, 26.18],
]);

export function prepareMitNanoExterior(data) {
  const original = data.B.find(({ n, ref }) => ref === '12' || n?.startsWith('12 Su Building'));
  if (original && !data.B.some(({ nanoLowerEnvelope }) => nanoLowerEnvelope)) {
    data.B.push({ p: lowerEnvelope, h: 14.4, part: 1, ref: '12', n: original.n,
      mat: 'glass', rc: '#84939a', nanoLowerEnvelope: true });
  }
}

const C = (hex) => new THREE.Color(hex);
const charcoal = C('#3f494b'), joint = C('#465255'), soffit = C('#adb2ad');
const coat = C('#6f787a'), roofCoat = C('#8c989a'), pale = C('#b7b6a8');
const glassBlue = C('#779da7'), glassGreen = C('#92a8a0');
const tiers = [.14, 2.64, 4.49, 7.16, 9.29, 11.71, 14.40, 16.77, 18.98, 21.30, 23.08, 24.85];

function facePoint(f, u, y, d) {
  return [f.x + f.tx * u + f.nx * d, y, f.z + f.tz * u + f.nz * d];
}

function panel(acc, f, a, b, low, high, tone, depth = 0) {
  if (b - a < .008 || high - low < .008) return;
  for (const [u, y] of [[a, low], [b, low], [b, high], [a, low], [b, high], [a, high]]) {
    acc.v(...facePoint(f, u, y, depth), f.nx, 0, f.nz, tone, f.offset + u, y);
  }
}

function sash(acc, f, a, b, low, high, depth = .014) {
  if (b - a < .008 || high - low < .008) return;
  const [x, y, z] = facePoint(f, (a + b) / 2, (low + high) / 2, depth);
  addBox(acc, x, y, z, b - a, high - low, .062, Math.atan2(-f.tz, f.tx), charcoal);
}

function divisions(low, high, breaks) {
  return [low, ...breaks.filter((value) => value > low + .035 && value < high - .035), high];
}

function curtainWall(meshes, f, low, high, { shadow = false, entry = false } = {}) {
  if (high - low < .028) return;
  const bays = Math.max(1, Math.round(f.L / 1.58)), pitch = f.L / bays;
  const across = divisions(f.lo, f.hi, Array.from({ length: bays - 1 }, (_, i) => pitch * (i + 1)));
  const levels = divisions(low, high, tiers);
  const { wall, glass, frame } = meshes;
  // The glazing reads as one continuous screen. Dark back walls and slab edges
  // give it depth without opening sightlines through the solid academic block.
  for (let i = 1; i < across.length; i++) {
    const a = across[i - 1], b = across[i];
    for (let j = 1; j < levels.length; j++) {
      const y0 = levels[j - 1], y1 = levels[j];
      const floorStrip = y0 > 4.45 && tiers.some((y) => Math.abs(y0 - y) < .04);
      const tone = (y0 < 4.49 ? glassGreen : glassBlue).clone()
        .multiplyScalar(.89 + .14 * hash1(f.x + a * 4.5 + y0 * 3.1));
      const interior = C(y0 < 4.49 ? '#81877c' : '#6c8084').multiplyScalar(.78 + .20 * hash1(f.z + a * 5.3));
      panel(wall, f, a, b, y0, y1, shadow ? interior.clone().multiplyScalar(.71) : interior, -.55);
      panel(glass, f, a, b, y0, y1, tone);
      if (i % 3 === 1 && b - a > .65) panel(wall, f, a + .07, a + .25, y0, y1, pale, -.33);
      if (floorStrip) panel(wall, f, a, b, y0, Math.min(y1, y0 + .32), pale, -.18);
    }
  }
  // Join the vertical mullions against the rails. Keeping the rail ends clear of
  // the slab planes also prevents their thin faces from fighting the soffit and roof.
  const railHalf = .029, edgeClearance = .006;
  for (let j = 1; j < levels.length; j++) {
    const bottom = levels[j - 1] + railHalf, top = levels[j] - railHalf;
    for (const u of across) {
      sash(frame, f, Math.max(f.lo, u - .023), Math.min(f.hi, u + .023), bottom, top);
    }
  }
  for (const [j, y] of levels.entries()) {
    const bottom = j === 0 ? low + edgeClearance : Math.max(y - railHalf, (levels[j - 1] + y) * .5);
    const top = j === levels.length - 1 ? high - edgeClearance : Math.min(y + railHalf, (levels[j + 1] + y) * .5);
    sash(frame, f, f.lo, f.hi, bottom, top);
  }
  if (entry && low < .45 && high > 2.64) {
    const u = THREE.MathUtils.clamp(f.L * .45, f.lo + .85, f.hi - .85);
    for (const a of [u - .80, u, u + .80]) sash(frame, f, a - .033, a + .033, .09, 2.57, .039);
    sash(frame, f, u - .75, u - .13, 1.03, 1.073, .057);
    sash(frame, f, u + .13, u + .75, 1.03, 1.073, .057);
  }
}

function metalWall(acc, f, low, high, tone, a = f.lo, b = f.hi) {
  if (high - low < .01 || b - a < .01) return;
  panel(acc, f, a, b, low, high, joint, -.016);
  const pitch = f.L / Math.max(1, Math.round(f.L / 1.80));
  const across = divisions(a, b, Array.from({ length: Math.floor(f.L / pitch) }, (_, i) => (i + 1) * pitch));
  const levels = divisions(low, high, [4.5, 8.8, 13.1, 17.4, 21.3, 24.9, 27.1]);
  for (let i = 1; i < across.length; i++) for (let j = 1; j < levels.length; j++) {
    const t = tone.clone().multiplyScalar(.92 + .13 * hash1(f.x + f.z + across[i] * 5.1 + levels[j]));
    panel(acc, f, across[i - 1], across[i] - (i === across.length - 1 ? 0 : .013),
      levels[j - 1], levels[j] - (j === levels.length - 1 ? 0 : .014), t);
  }
}

function drawFace(meshes, f, src) {
  if (src.mat === 'glass' || src.h <= 4.1 && !src.mat) {
    const entry = f.hi - f.lo > 4 && f.L < 9 && f.part.base === 0;
    if (f.low < .14) panel(meshes.wall, f, f.lo, f.hi, f.low, Math.min(f.high, .14), joint);
    curtainWall(meshes, f, Math.max(.14, f.low), f.high, { shadow: src.nanoLowerEnvelope, entry });
    return;
  }
  if (src.m === 14.4 && src.h === 26.5) {
    metalWall(meshes.wall, f, Math.max(f.low, 24.85), f.high, roofCoat);
    curtainWall(meshes, f, Math.max(f.low, 21.3), Math.min(f.high, 24.85));
    metalWall(meshes.wall, f, f.low, Math.min(f.high, 21.3), coat);
    return;
  }
  // The two cores have vertically aligned stair slots in their darker metal walls.
  const shaft = src.h >= 28.5 && !src.m && f.L >= 3.25 && f.L <= 9;
  const left = Math.max(f.lo, f.L * .36), right = Math.min(f.hi, f.L * .36 + .73);
  const slotLow = Math.max(f.low, 1.15), slotHigh = Math.min(f.high, 24.65);
  const shade = src.m >= 26.5 ? roofCoat : coat;
  if (!shaft || right - left < .20 || slotHigh - slotLow < .6) {
    metalWall(meshes.wall, f, f.low, f.high, shade);
    return;
  }
  metalWall(meshes.wall, f, f.low, slotLow, shade);
  metalWall(meshes.wall, f, slotHigh, f.high, shade);
  metalWall(meshes.wall, f, slotLow, slotHigh, shade, f.lo, left);
  metalWall(meshes.wall, f, slotLow, slotHigh, shade, right, f.hi);
  curtainWall(meshes, { ...f, lo: left, hi: right }, slotLow, slotHigh);
}

function addPlanting(world, mesh) {
  const mulch = C('#45483b'), planter = C('#a29f92'), leaf = C('#7c9550'), stem = C('#6d7d46');
  const timber = C('#786956'), soil = C('#5f654a');
  for (const [a, b, c, d] of [[13.4, 29.9, 57.78, 59.34], [32.7, 46.1, 57.82, 59.43], [49.0, 61.3, 57.82, 59.47],
    [12.0, 25.4, 63.72, 65.18], [28.4, 40.1, 63.72, 65.26], [50.0, 61.9, 63.66, 65.22]]) {
    const ring = rectangle(a, b, c, d);
    addFlatPoly(mesh, ring, [rectangle(a + .094, b - .094, c + .094, d - .094)], .197, planter);
    addWalls(mesh, ring, .055, .197, planter, 1);
    addFlatPoly(mesh, rectangle(a + .094, b - .094, c + .094, d - .094), null, .152, mulch);
    for (let u = a + .53; u < b - .37; u += 1.47) for (let shoot = 0; shoot < 5; shoot++) {
      const seed = u * 11.3 + c + shoot * 29.7;
      const along = u + .61 * (hash1(seed + 3.5) - .5);
      const across = c + .24 + hash1(seed) * .94;
      const [x, z] = at(along, across);
      const height = 1.37 + 3.36 * hash1(seed + 12.1);
      addBox(mesh, x, height / 2 + .15, z, .019, height, .020, siteYaw, stem);
      for (let branch = 0; branch < 13; branch++) {
        const dir = branch * 2.3999 + seed, sideX = Math.cos(dir), sideZ = Math.sin(dir);
        const y = .15 + height * (.41 + .043 * branch), reach = .13 + .23 * hash1(seed + branch * 3.8);
        const tone = leaf.clone().lerp(soil, .42 * hash1(seed + 9.3 * branch));
        for (const offset of [-1, .7]) {
          mesh.tri(x + sideZ * offset * .056, y - .041, z - sideX * offset * .056,
            x + sideX * reach + sideZ * offset * .12, y + .046, z + sideZ * reach - sideX * offset * .12,
            x + sideX * reach * .35, y + .032, z + sideZ * reach * .35, tone);
        }
      }
    }
  }
  for (const [u, v] of [[18.8, 63.56], [34.3, 63.56], [54.6, 63.52]]) {
    const [x, z] = at(u, v);
    addBox(mesh, x, .43, z, 2.45, .11, .48, siteYaw, timber);
    for (const du of [-.84, .84]) {
      const [sx, sz] = at(u + du, v);
      addBox(mesh, sx, .237, sz, .119, .32, .35, siteYaw, charcoal);
    }
    world.addRail(...at(u - 1.15, v), ...at(u + 1.15, v), .04, .48, .48);
  }
}

function addBreezewayLights(building, ceiling) {
  const gold = new THREE.MeshStandardMaterial({ color: '#e0b43c', metalness: .48, roughness: .24,
    emissive: '#ad7814', emissiveIntensity: .52 });
  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .82, roughness: .23 });
  const mirrors = new Acc(), support = C('#8a908d'), mirrorTone = C('#c3c8c7');
  const ringGeometry = new THREE.TorusGeometry(1, .028, 8, 28, Math.PI);
  const artwork = new THREE.Group();
  artwork.name = 'Northwest Passage suspended mirrors and half-rings';
  building.add(artwork);
  // The panels hang at staggered heights. Each semicircle terminates inside its mirror.
  const panels = [
    [3.7, 2.3, .83, .94, .43], [5.5, 4.8, .64, .98, 0], [4.3, 6.6, .92, 1.11, .55],
    [3.3, 9.5, .69, 1.26, 0], [5.1, 11.1, 1.04, 1.26, .61], [4.0, 14.4, .98, 1.10, .55],
    [5.3, 16.6, .64, .88, 0], [3.75, 18.7, .72, 1.30, .44], [5.5, 21.5, .94, 1.32, .61],
    [3.85, 24.45, .76, 1.25, 0], [4.55, 26.7, .87, 1.34, .51], [5.55, 29.5, .62, .99, 0],
    [3.85, 31.5, .84, 1.39, .49], [4.85, 34.9, 1.12, 1.29, .64], [3.7, 37.4, .59, 1.20, .37],
  ];
  for (const [index, [u, v, width, length, radius]] of panels.entries()) {
    const [x, z] = at(u, v), height = 4.16 + .18 * hash1(index * 5.2);
    const yaw = siteYaw + .25 * Math.sin(index * 2.4), c = Math.cos(yaw), s = Math.sin(yaw);
    const shape = Array.from({ length: 24 }, (_, i) => {
      const angle = 2 * Math.PI * i / 24;
      const r = 1 + .15 * Math.sin(angle * 3 + index) + .065 * Math.cos(angle * 5 - index);
      const a = Math.cos(angle) * width * r, b = Math.sin(angle) * length * r;
      return [x + a * c + b * s, z - a * s + b * c];
    }).flat();
    addFlatPoly(mirrors, shape, null, height + .06, support);
    addWalls(mirrors, shape, height, height + .06, support, 1);
    addFlatPoly(mirrors, shape, null, height, mirrorTone, false);
    const soffitAnchor = 4.51, stem = soffitAnchor - height - .03;
    for (const offset of [-.32, .32]) {
      addBox(mirrors, x + offset * s, soffitAnchor - stem / 2, z + offset * c, .021, stem, .021, yaw, support);
    }
    if (radius > 0) {
      const ring = new THREE.Mesh(ringGeometry, gold);
      ring.position.set(x, height + .006, z);
      ring.rotation.set(0, yaw + .55 * Math.sin(index), Math.PI, 'YXZ');
      ring.scale.setScalar(radius);
      artwork.add(ring);
    }
  }
  mesh(artwork, 'Polished steel panels and suspension rods', mirrors, steel, false);
  for (const [a, b] of [[1.2, 7.0], [8.7, 12.4], [15.0, 20.3], [22.2, 28.4]]) {
    const [x, z] = at(1.88, (a + b) / 2);
    addBox(ceiling, x, 4.465, z, 1.56, .038, b - a, siteYaw, joint);
    for (let u = 1.19; u < 2.64; u += .105) {
      const [sx, sz] = at(u, (a + b) / 2);
      addBox(ceiling, sx, 4.443, sz, .038, .034, b - a, siteYaw, coat);
    }
  }
}

function mesh(group, name, acc, material, cast = true) {
  if (acc.empty) return;
  const object = new THREE.Mesh(acc.geometry(), material);
  object.name = name;
  object.castShadow = cast;
  object.receiveShadow = true;
  group.add(object);
}

export function buildMitNanoExterior(world, building, parts) {
  const accumulators = { wall: new Acc(), frame: new Acc(), glass: new Acc() };
  const ground = new Acc();
  const roof = new Acc(true, world.groundTex?.roof?.size ?? 12);
  for (const f of exposedFaces(world, parts, '12')) drawFace(accumulators, f, world.data.B[f.part.i]);
  for (const p of parts) {
    const source = world.data.B[p.i];
    if (!source.nanoLowerEnvelope) addFlatPoly(roof, p.ring, p.holes, p.top, roofCoat);
    if (p.base > .20 && !source.nanoLowerEnvelope) addFlatPoly(accumulators.wall, p.ring, p.holes, p.base, soffit, false);
  }
  addPlanting(world, ground);
  addBreezewayLights(building, accumulators.wall);
  mesh(building, 'MIT.nano metal panels, backing and soffits', accumulators.wall,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }));
  mesh(building, 'MIT.nano charcoal mullions and door frames', accumulators.frame,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .18 }));
  mesh(building, 'MIT.nano continuous curtain glazing', accumulators.glass,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .20, metalness: .30, opacity: .54,
      transparent: true, depthWrite: false }), false);
  mesh(building, 'MIT.nano roof terraces', roof,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, map: world.groundTex?.roof?.map ?? null }));
  mesh(building, 'Improbability Walk bamboo, stone beds and seats', ground,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .87, side: THREE.DoubleSide }));
}
