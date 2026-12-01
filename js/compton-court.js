import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, hash1, pip } from './world.js';

const color = value => new THREE.Color(value);
const mix = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const pavingLevel = .12;

// City basemap, USGS ground returns, and OLIN's built landscape photographs.
const swaleX = 134.37, swaleZ = -128.93;
const eastX = .91136, eastZ = -.41160, southX = -eastZ, southZ = eastX;
const swalePoint = (east, south) => [swaleX + east * eastX + south * southX, swaleZ + east * eastZ + south * southZ];
const eastAt = (x, z) => (x - swaleX) * eastX + (z - swaleZ) * eastZ;
const southAt = (x, z) => (x - swaleX) * southX + (z - swaleZ) * southZ;
const banks = [[0, 10.8], [8, 15.1], [20, 13.7], [35, 12.6], [50, 8.7], [58, 5.6], [62, 4.6]];
const swale = [...swalePoint(0, 0), ...swalePoint(62, 0), ...banks.slice().reverse().flatMap(([u, v]) => swalePoint(u, v))];
const court = [93.7,-141.3, 103.9,-147.1, 115.0,-148.5, 127.4,-151.2, 133.4,-157.1,
  135.9,-170, 140.7,-165.6, 149,-150.4, 194,-167.8, 204.5,-171, 216.4,-162.1, 219.5,-146,
  216,-140, 156.5,-112.9, 107.3,-91.1, 102.4,-91.8, 108.4,-101.8, 132.4,-112.2, 124,-134.9,
  117.0,-134.3, 111.5,-133.9, 102.7,-130.5, 95.8,-126.6];

function southBank(east) {
  for (let i = 1; i < banks.length; i++) {
    const [lo, v0] = banks[i - 1], [hi, v1] = banks[i];
    if (east <= hi) return mix(v0, v1, clamp((east - lo) / (hi - lo), 0, 1));
  }
  return banks.at(-1)[1];
}

const edgeTaper = east => clamp(Math.min(east / 3.8, (62 - east) / 12), 0, 1);
const tiers = [[0, pavingLevel], [.79, -.23], [1.62, -.60], [2.46, -.98], [3.30, -1.49]];
const basinHeight = (east, south) => mix(pavingLevel,
  mix(-1.49, pavingLevel, clamp((south - 3.3) / (southBank(east) - 3.3), 0, 1) ** 1.45), edgeTaper(east));

function swaleHeight(x, z) {
  const east = eastAt(x, z), south = southAt(x, z);
  if (south < 3.3) {
    const index = tiers.findLastIndex(([start]) => start <= south);
    return mix(pavingLevel, tiers[Math.max(0, index)][1], edgeTaper(east));
  }
  return basinHeight(east, south);
}

export const comptonCourtCuts = [{ ring: swale, height: swaleHeight }];

export function registerComptonCourtPaving(site) {
  site.add(court, pavingLevel, 'deck', [swale]);
}

const bridgeStart = [144.1, -134.4], bridgeEnd = [155.4, -119.6];
const bridgeLength = Math.hypot(bridgeEnd[0] - bridgeStart[0], bridgeEnd[1] - bridgeStart[1]);
const bridgeX = (bridgeEnd[0] - bridgeStart[0]) / bridgeLength, bridgeZ = (bridgeEnd[1] - bridgeStart[1]) / bridgeLength;
const bridgeHalfWidth = 1.17;
const bridgeY = along => pavingLevel + .13 * Math.sin(Math.PI * clamp(along / bridgeLength, 0, 1));
const bridgeVertex = (along, across, height = 0) => [bridgeStart[0] + along * bridgeX + across * bridgeZ,
  bridgeY(along) + height, bridgeStart[1] + along * bridgeZ - across * bridgeX];

// The mapped Building 26 connector previously descended to the ground and
// occupied the full building height. LiDAR resolves two separate crossings.
export function prepareComptonCourt(data) {
  data.B = data.B.flatMap(part => {
    if (part.ref !== '26' || part.p.length !== 10 || part.p[0] !== 98.7 || part.p[1] !== -97) return [part];
    return [[1.99, 4.17], [5.93, 8.16]].map(([m, h]) => ({ ...part, m, h, mat: 'glass', rc: '#aaaa9e', comptonLink: true }));
  });
  const approach = data.R.find(road => road.k === 'pedestrian' && road.p[0] === 101.5 && road.p.at(-2) === 203.5);
  if (approach) approach.k = 'footway';
}

function addGroundMesh(group, surface, name, options = {}) {
  const mesh = new THREE.Mesh(surface.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .92, ...options,
  }));
  mesh.name = name;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function buildGrading(group) {
  const apron = new Acc(true, .78), treads = new Acc(true, 1.15), banksMesh = new Acc();
  addFlatPoly(apron, court, [swale], pavingLevel, color('#dedbd4'));
  addGroundMesh(group, apron, 'Granite plaza and Whitaker walkway', { map: graniteTexture() });

  const vertex = (u, v, y) => { const [x, z] = swalePoint(u, v); return [x, y, z]; };
  const stations = [0, 3.8, 8, 12, 16, 20, 24, 28, 32, 35, 39, 43, 47, 50, 54, 58, 62];
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i], f0 = edgeTaper(a), f1 = edgeTaper(b);
    for (let j = 1; j < tiers.length; j++) {
      const [v0, y0] = tiers[j - 1], [v1, y1] = tiers[j];
      const ya = mix(pavingLevel, y0, f0), yb = mix(pavingLevel, y0, f1);
      const [ac, bc] = [vertex(a, v1, ya), vertex(b, v1, yb)];
      const c = vertex(a, v1, mix(pavingLevel, y1, f0)), d = vertex(b, v1, mix(pavingLevel, y1, f1));
      treads.quad(vertex(a, v0, ya), ac, bc, vertex(b, v0, yb), color('#c1bcae'));
      const stone = color('#aaa79a');
      for (const [p,u] of [[ac,a],[c,a],[d,b],[ac,a],[d,b],[bc,b]]) {
        treads.v(...p, southX, 0, southZ, stone, u / 1.15, p[1] / 1.15);
      }
    }
    for (let j = 0; j < 5; j++) {
      const at = (u, row) => {
        const s = mix(3.3, southBank(u), row / 5);
        return vertex(u, s, basinHeight(u, s));
      };
      const tint = color(j < 2 ? '#657647' : '#797356').multiplyScalar(.86 + hash1(a + j * 19) * .23);
      banksMesh.quad(at(a, j), at(a, j + 1), at(b, j + 1), at(b, j), tint);
    }
  }
  addGroundMesh(group, treads, 'Terraced gabion edge', { map: gabionTexture() });
  addGroundMesh(group, banksMesh, 'Recessed stormwater garden floor');
}

function graniteTexture() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const ctx = tile.getContext('2d');
  ctx.fillStyle = '#62645f';
  ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 3; row++) {
    for (let col = -1; col < 4; col++) {
      const g = Math.round(168 + hash1(row * 31 + ((col + 3) % 3) * 11) * 22);
      ctx.fillStyle = `rgb(${g},${g},${g - 4})`;
      ctx.fillRect(col * 128 / 3 + row % 2 * 21.3 + 1.1, row * 128 / 3 + 1.25, 40.7, 40.4);
    }
  }
  for (let p = 0; p < 950; p++) {
    ctx.fillStyle = p % 2 ? '#edebdb29' : '#171a1a21';
    ctx.fillRect(hash1(p * 2.18) * 128, hash1(p * 5.61) * 128, 1 + p % 3, 1);
  }
  const texture = new THREE.CanvasTexture(tile);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function gabionTexture() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const ctx = tile.getContext('2d');
  ctx.fillStyle = '#666356';
  ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row++) for (let col = -1; col < 9; col++) {
    const seed = row * 7 + (col + 8) % 8;
    const x = col * 16 + (row % 2) * 8, y = row * 16;
    const g = 138 + Math.round(hash1(seed) * 62), cut = 1 + hash1(seed + 2) * 5;
    ctx.fillStyle = `rgb(${g},${g - 4},${g - 12})`;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + cut);
    ctx.lineTo(x + 7, y + 1);
    ctx.lineTo(x + 14, y + 2);
    ctx.lineTo(x + 15, y + 9);
    ctx.lineTo(x + 10, y + 15);
    ctx.lineTo(x + 2, y + 14);
    ctx.fill();
  }
  ctx.fillStyle = '#94948e';
  for (let i = 0; i < 128; i += 16) {
    ctx.fillRect(i, 0, 1, 128);
    ctx.fillRect(0, i, 128, 1);
  }
  const texture = new THREE.CanvasTexture(tile);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function trussMember(acc, a, b, width, tint) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const nx = (b[1] - a[1]) * width / (2 * length), ny = (a[0] - b[0]) * width / (2 * length);
  const edge = ([u, y], sign, inset) => bridgeVertex(u + nx * sign, a[2] + inset, y + ny * sign);
  const p = [.038, -.038].flatMap(inset => [edge(a, -1, inset), edge(b, -1, inset), edge(b, 1, inset), edge(a, 1, inset)]);
  for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) acc.quad(p[j], p[i], p[i + 4], p[j + 4], tint);
  acc.quad(p[0], p[1], p[2], p[3], tint);
  acc.quad(p[7], p[6], p[5], p[4], tint);
}

function buildSwaleBridge(world, group) {
  const steel = new Acc(), deck = new Acc(true, .21), abutments = new Acc(), railMesh = new Acc(true);
  const railColor = color('#b4bbb6'), fascia = color('#626d6d'), tread = color('#959d9c');
  const panels = 12;
  for (let i = 0; i < panels; i++) {
    const a = i * bridgeLength / panels, b = (i + 1) * bridgeLength / panels;
    const lo = -bridgeHalfWidth, hi = bridgeHalfWidth;
    deck.quad(bridgeVertex(a, lo), bridgeVertex(a, hi), bridgeVertex(b, hi), bridgeVertex(b, lo), tread);
    deck.quad(bridgeVertex(b, lo, -.13), bridgeVertex(b, hi, -.13), bridgeVertex(a, hi, -.13), bridgeVertex(a, lo, -.13), fascia);
    for (const side of [-1, 1]) {
      const s = bridgeHalfWidth * side;
      trussMember(steel, [a, -.115, s], [b, -.115, s], .24, fascia);
      trussMember(steel, [a, .10, s], [b, .10, s], .075, railColor);
      trussMember(steel, [a, 1.03, s], [b, 1.03, s], .078, railColor);
      trussMember(steel, [a, .071, s], [a, 1.07, s], .057, railColor);
      trussMember(steel, [a, i % 2 ? .16 : .98, s], [b, i % 2 ? .98 : .16, s], .078, railColor);
      const da = bridgeVertex(a, s), db = bridgeVertex(b, s);
      world.addRail(da[0], da[2], db[0], db[2], Math.min(da[1], db[1]) + .045, Math.max(da[1], db[1]) + 1.07, .085);
      // Fine safety mesh inside the diagonal bracing, using an alpha-tested tile.
      const corners = [[a,.13],[b,.13],[b,1.01],[a,1.01]];
      for (const k of [0,1,2,0,2,3]) {
        const [u, y] = corners[k];
        railMesh.v(...bridgeVertex(u, s - side * .025, y), bridgeZ * side, 0, -bridgeX * side, railColor, u * 19, y * 19);
      }
      if (i === panels - 1) trussMember(steel, [b, .07, s], [b, 1.07, s], .057, railColor);
    }
  }
  const skew = Math.atan2(-bridgeZ, bridgeX);
  for (const end of [0, bridgeLength]) {
    addBox(abutments, ...bridgeVertex(end, 0, -.24), .80, .45, 2.55, skew, color('#aaa698'));
  }
  const grateTile = document.createElement('canvas');
  grateTile.width = grateTile.height = 16;
  const ctx = grateTile.getContext('2d');
  ctx.fillStyle = '#787e7b';
  ctx.fillRect(0,0,16,16);
  ctx.fillStyle = '#aab2ad';
  ctx.fillRect(0,0,2,16);
  ctx.fillRect(0,0,16,2);
  const grate = new THREE.CanvasTexture(grateTile);
  grate.colorSpace = THREE.SRGBColorSpace;
  grate.wrapS = grate.wrapT = THREE.RepeatWrapping;
  addGroundMesh(group, deck, 'Stata Swale steel-grate deck', { map: grate, roughness: .66, metalness: .23, side: THREE.DoubleSide });
  addGroundMesh(group, steel, 'Stata Swale silver truss', { roughness: .55, metalness: .26 }).castShadow = true;
  addGroundMesh(group, abutments, 'Footbridge abutments');

  const netTile = document.createElement('canvas');
  netTile.width = netTile.height = 16;
  const netCtx = netTile.getContext('2d');
  netCtx.fillStyle = '#c9d1cb';
  netCtx.fillRect(0,0,2,16);
  netCtx.fillRect(0,0,16,2);
  const net = new THREE.CanvasTexture(netTile);
  net.colorSpace = THREE.SRGBColorSpace;
  net.wrapS = net.wrapT = THREE.RepeatWrapping;
  addGroundMesh(group, railMesh, 'Stata Swale guardrail mesh', { map: net, alphaTest: .43, alphaToCoverage: true, side: THREE.DoubleSide });

  (world.extraGround ??= []).push((x, z) => {
    const dx = x - bridgeStart[0], dz = z - bridgeStart[1];
    const along = dx * bridgeX + dz * bridgeZ;
    if (along < 0 || along > bridgeLength || Math.abs(dx * bridgeZ - dz * bridgeX) >= bridgeHalfWidth) return null;
    return bridgeY(along);
  });
}

function buildLandscape(world, group) {
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), 220);
  const rockColors = ['#aba095', '#89867a', '#b4b3a6', '#a19a84', '#969489'].map(color);
  const transform = new THREE.Object3D();
  for (let i = 0; i < rocks.count; i++) {
    const seed = i * 11.13;
    const east = .6 + hash1(seed + 2.5) * 60.8, bank = southBank(east);
    const south = mix(3.8, bank - .25, .46 + hash1(seed + 3.7) * .52);
    const [x, z] = swalePoint(east, south);
    const radius = .18 + hash1(seed + 1.26) ** 1.65 * 1.24;
    const h = radius * (.55 + hash1(seed + 7.17) * .36);
    const distanceFromSpan = Math.abs((x - bridgeStart[0]) * bridgeZ - (z - bridgeStart[1]) * bridgeX);
    const y = swaleHeight(x, z) - h * .42;
    const headroom = distanceFromSpan > bridgeHalfWidth + radius + .10 || y + h < pavingLevel - .20;
    transform.position.set(x, y, z);
    const grow = headroom ? 1 : 0;
    transform.scale.set(grow * radius, grow * h, grow * radius * (.73 + hash1(seed + 3.31) * .47));
    transform.rotation.set(hash1(seed + 19) * .64, hash1(seed + 87) * 6.28, hash1(seed + 72) * .31);
    transform.updateMatrix();
    rocks.setMatrixAt(i, transform.matrix);
    rocks.setColorAt(i, rockColors[i % rockColors.length]);
  }
  rocks.name = 'Glacial boulders and gabion stone';
  rocks.receiveShadow = true;
  group.add(rocks);

  const bollards = new Acc();
  for (const [x, z] of [[129.4,-141.2],[131.0,-142.0],[132.7,-142.7],[195.6,-156.4],[197.3,-157.2],[199.0,-158]]) {
    addBox(bollards, x, .41, z, .165, .58, .165, .43, color('#929488'));
    world.addRail(x - .08, z, x + .08, z, pavingLevel, .71, .16);
  }
  addGroundMesh(group, bollards, 'Compton Court granite bollards');
}

export function buildComptonCourt(world) {
  const group = new THREE.Group();
  group.name = 'Compton Court and Stata Swale';
  buildGrading(group);
  buildSwaleBridge(world, group);
  buildLandscape(world, group);
  world.group.add(group);
}
