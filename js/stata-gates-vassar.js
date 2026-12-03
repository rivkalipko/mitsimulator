import * as THREE from 'three';
import { Acc } from './world.js';
import { FacadeAcc, MAT, T } from './facade.js';
import { STATA_POINTS, STATA_TRIANGLES, STATA_WALL_PLANES } from './stata-geometry.js';
import { cutStataGarageWall } from './central-campus-grades.js';

// The Vassar survey joins the folded Giraffe eaves to solid walls below.
// Street View shows visible soffits, leaning supports and brick set behind the steel.
const canopyIds = [101, 102, 103, 104, 105, 106, 107, 108, 109, 1665, 1666, 1667];
const wallPlanes = [448, 449, 450, 451, 452, 453];
const wallIds = wallPlanes.flatMap(plane => STATA_WALL_PLANES[plane][0]);
export const stataVassarCanopyTriangles = new Set([...canopyIds, ...wallIds]);

const C = value => new THREE.Color(value);
const roofTints = ['#aeb5b5', '#96aeb7', '#868e90', '#bfcbca', '#9fadb2'].map(C);
const panelFinish = [0, 1, 2, 4, 4, 2, 3, 1, 0, 1, 1, 1];
const underside = C('#555e61'), fascia = C('#89918f'), edgeMetal = C('#bcc2be');
const wallBrick = {
  wall: C('#a37351'), frame: C('#bac0b6'), type: T.PLAIN, mat: MAT.BRICK,
  bayW: 2.7, floorH: 3.6, winW: 0, winH: 0, mcols: 1, mrows: 1,
  seed: 23, top: 12, tint: 1, plinth: 0, attic: 0, ground: 0, pil: 0,
};
const brickBase = { ...wallBrick, wall: C('#805f49') };
const deckThickness = .205;

function recess(x, z) {
  if (x > 133.5 && x < 139 && z < -274.85) return [x + 1.11, z + 2.28];
  if (x > 123.8 && x < 127 && z < -267.5) return [x + .81, z + 1.65];
  return [x, z];
}

export function fitStataVassarCanopyCollision(sections) {
  return sections.map((section) => {
    const [base, top, ring, holes] = section;
    if (base > 0 || ring.length < 100) return section;
    const back = [];
    for (let i = 0; i < ring.length; i += 2) back.push(...recess(ring[i], ring[i + 1]));
    return [base, top, back, holes];
  });
}

function vertex(i) { return new THREE.Vector3().fromArray(STATA_POINTS, i * 3); }

const canopyPlanes = canopyIds.map(id => STATA_TRIANGLES.slice(id * 3, id * 3 + 3).map(vertex));

function canopyHeight(x, z) {
  for (const [a, b, c] of canopyPlanes) {
    const dx = x - a.x, dz = z - a.z;
    const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (Math.abs(area) < .001) continue;
    const u = (dx * (c.z - a.z) - dz * (c.x - a.x)) / area;
    const v = (dz * (b.x - a.x) - dx * (b.z - a.z)) / area;
    if (u >= -.001 && v >= -.001 && u + v <= 1.001) return a.y + u * (b.y - a.y) + v * (c.y - a.y);
  }
  return Infinity;
}

function addTube(group, start, end, radius, material, sides, meetSoffit = false) {
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end), direction = b.clone().sub(a);
  const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), sides);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
  geometry.translate(...a.lerp(b, .5));
  if (meetSoffit) {
    const p = geometry.attributes.position;
    const defaultSoffit = canopyHeight(end[0], end[2]) - deckThickness;
    for (let i = 0; i < p.count; i++) {
      const height = Math.min(canopyHeight(p.getX(i), p.getZ(i)) - deckThickness, defaultSoffit + .42);
      p.setY(i, Math.min(p.getY(i), height + .015));
    }
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}

function buildCanopies(world, group, sheet, brick) {
  const below = p => p.clone().add(new THREE.Vector3(0, -deckThickness, 0));
  const edges = new Map();
  for (const [index, id] of canopyIds.entries()) {
    const corners = STATA_TRIANGLES.slice(id * 3, id * 3 + 3);
    const [a, b, c] = corners.map(vertex);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.lengthSq() < .0025) continue;
    sheet.tri(...a, ...b, ...c, roofTints[panelFinish[index]]);
    sheet.tri(...below(a), ...below(c), ...below(b), underside);
    for (let k = 0; k < 3; k++) {
      const j = (k + 1) % 3, key = [corners[k], corners[j]].sort((a, b) => a - b).join(',');
      if (edges.has(key)) edges.delete(key);
      else edges.set(key, [corners[k], corners[j]]);
    }
  }
  for (const [a, b] of edges.values()) {
    const A = vertex(a), B = vertex(b);
    if (A.distanceTo(B) < .03) continue;
    const lip = p => p.clone().add(new THREE.Vector3(0, -.048, 0));
    sheet.quad(A, B, lip(B), lip(A), edgeMetal);
    sheet.quad(lip(A), lip(B), below(B), below(A), fascia);
  }

  for (const id of wallIds) {
    const positions = STATA_TRIANGLES.slice(id * 3, id * 3 + 3).map(vertex);
    for (const p of positions) {
      const [x, z] = recess(p.x, p.z);
      if (p.y > 0) {
        const moved = p.x !== x || p.z !== z;
        const undersideY = canopyHeight(x, z) - deckThickness - .035;
        p.y = moved && Number.isFinite(undersideY) ? undersideY : Math.min(p.y, undersideY);
      }
      p.x = x;
      p.z = z;
    }
    const normal = positions[1].clone().sub(positions[0]).cross(positions[2].clone().sub(positions[0])).normalize();
    if (normal.lengthSq() < .98) continue;
    const xzLength = Math.hypot(normal.x, normal.z) || 1;
    for (const face of cutStataGarageWall(positions)) for (let i = 1; i < face.length - 1; i++) {
      for (const p of [face[0], face[i], face[i + 1]]) {
        const u = (p.z * normal.x - p.x * normal.z) / xzLength;
        brick.vert(p.x, p.y, p.z, ...normal, u, p.y, id === 993 || id === 994 ? wallBrick : brickBase);
      }
    }
  }

  const steelSupport = new THREE.MeshStandardMaterial({ color: 0xbabeba, metalness: .61, roughness: .36 });
  const steelBrace = new THREE.MeshStandardMaterial({ color: 0x626b6b, metalness: .42, roughness: .53 });
  const supports = [
    [[137.15, -275.14], [136.17, 7.53, -273.74], .58],
    [[125.56, -267.65], [126.87, 6.54, -267.22], .41],
  ];
  for (const [[x, z], top, radius] of supports) {
    const y = world.gradeAt(x, z);
    addTube(group, [x, y, z], top, radius, steelSupport, 16, true);
    const k = Math.min(1, 2.1 / (top[1] - y));
    world.addRail(x, z, THREE.MathUtils.lerp(x, top[0], k), THREE.MathUtils.lerp(z, top[2], k), y, y + 2.1, radius * 2);
  }
  addTube(group, [136.67, 3.46, -274.46], [133.78, 5.99, -274.91], .078, steelBrace, 7);
}

export function buildStataGatesVassar(world, group) {
  const gate = new THREE.Group();
  gate.name = 'Stata Vassar Gates canopy and garage recesses';
  const sheet = new Acc(), brick = new FacadeAcc();
  buildCanopies(world, gate, sheet, brick);
  const foldedMetal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .44, roughness: .47, side: THREE.DoubleSide });
  for (const [geometry, material] of [[sheet.geometry(), foldedMetal], [brick.geometry(), world.facadeMat]]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = mesh.castShadow = true;
    gate.add(mesh);
  }
  group.add(gate);
}
