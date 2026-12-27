import * as THREE from 'three';
import { buildKendallCafe } from './kendall-cafe.js';
import { Acc, addFlatPoly, addWalls, hash1 } from './world.js';

// Hargreaves Jones' plaza photographs show contrasting long paver bands and
// a low timber platform. The ends and crossing are traced from the orthophoto.
const angle = 0.073;
const alongX = Math.cos(angle), alongZ = Math.sin(angle);
const at = (u, v) => [489.7 + u * alongX - v * alongZ, -211.84 + u * alongZ + v * alongX];
const rectangle = (u0, u1, v0, v1) => [...at(u0, v0), ...at(u1, v0), ...at(u1, v1), ...at(u0, v1)];
const palette = ['#ad9491', '#9d7474', '#cebfba', '#a8a6a3', '#c1b8b1'].map((c) => new THREE.Color(c));
const ribbons = [
  [-5.12, -4.38, 1, 3, 1, 2, 0, 1, 3, 0],
  [-4.38, -3.62, 2, 2, 0, 3, 3, 2, 2, 1],
  [-3.62, -2.72, 1, 4, 3, 2, 1, 2, 3, 0],
  [-2.72, -1.37, 3, 0, 2, 1, 1, 0, 0, 1],
  [-1.37, -0.37, 1, 1, 4, 3, 2, 0, 1, 1],
  [-0.37, 0.38, 4, 3, 2, 0, 2, 1, 4, 3],
  [0.38, 1.72, 1, 0, 3, 3, 1, 1, 0, 1],
  [1.72, 2.71, 0, 2, 1, 4, 2, 2, 1, 2],
  [2.71, 3.93, 3, 2, 1, 0, 3, 1, 3, 1],
  [3.93, 5.00, 1, 1, 2, 3, 0, 2, 1, 0],
];

const platform = [503.8,-226.3, 509.8,-225.7, 510.1,-226.7, 521.8,-225.6, 521.2,-219.5, 503.2,-221.2];
const treeWells = [[511.6,-224.65,1.48], [518.4,-222.45,1.13]];
const openings = treeWells.map(([x,z,r]) =>
  Array.from({ length: 20 }, (_, i) => {
    const a = -i * Math.PI / 10;
    return [x + r * Math.cos(a), z + r * Math.sin(a)];
  }).flat());
const platformY = 0.31;

function surfaceTexture(valueAt) {
  const size = 64, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const value = valueAt(x, y);
    pixels.set([value,value,value,255],(y * size + x) * 4);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function prepareKendallOpenSpace(data) {
  const formerLawn = data.G.findIndex((ring) => ring.length === 8 && ring[0] === 504.1 && ring[1] === -228.6);
  if (formerLawn < 0) return;
  data.G[formerLawn] = [504.1,-228.6, 503.8,-226.3, 509.8,-225.7, 510.1,-226.7, 520.8,-225.7, 521.5,-226.6];
  data.G.push(...openings);
}

export function addKendallOpenSpace(site) {
  site.add(platform, platformY, 'deck', openings);
  site.trees.push(...treeWells.flatMap(([x,z]) => [x,z]));
}

export function buildKendallOpenSpace(world, group) {
  const paving = new Acc(true, 0.81), timber = new Acc(true, 0.57), boards = new Acc();
  for (const [row, [v0,v1,...indices]] of ribbons.entries()) {
    // Match the interruption across Hayward Street and end at the building walk.
    for (const [start,end] of [[0,72.9], [83.5,106.6]]) {
      let u = start, n = 0;
      while (u < end) {
        const next = Math.min(end, u + 4.8 + 11.1 * hash1(row * 31 + n * 5 + start));
        const col = palette[indices[n++ % indices.length]];
        addFlatPoly(paving, rectangle(u, next, v0, v1), null, 0.087, col);
        u = next;
      }
    }
  }
  const wood = new THREE.Color('#a58d73'), fascia = new THREE.Color('#736a5e');
  addFlatPoly(timber, platform, openings, platformY, wood);
  addWalls(boards, platform, 0.03, platformY, fascia, 1);
  for (const opening of openings) addWalls(boards, opening, 0.03, platformY, fascia, -1);
  const root = new THREE.Group();
  root.name = 'Kendall Open Space promenade and timber platform';
  const pavers = surfaceTexture((x,y) => {
    const course = Math.floor(y / 8), offset = x + (course % 2) * 8;
    if (y % 8 === 0 || offset % 16 === 0) return 184;
    return 233 + 13 * hash1(course * 19 + Math.floor(offset / 16)) + 7 * hash1(y * 64 + x);
  });
  const planks = surfaceTexture((x,y) => {
    if (x % 16 === 0) return 135;
    return 211 + 20 * hash1(Math.floor(x / 16)) + 17 * hash1(x * 2) + 5 * hash1(x + y * 64);
  });
  for (const [acc,map] of [[paving,pavers], [timber,planks], [boards,null]]) {
    const geometry = acc.geometry();
    if (acc === paving) world.lawnPlacement.addGround(geometry, true);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.93,
      polygonOffset: acc === paving, polygonOffsetUnits: -16 }));
    mesh.receiveShadow = true;
    mesh.castShadow = acc === boards;
    root.add(mesh);
  }
  buildKendallCafe(world, root);
  group.add(root);
}
