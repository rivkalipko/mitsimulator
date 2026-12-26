import * as THREE from 'three';
import { Acc, projectedHeight } from './world.js';
import { FacadeAcc, MAT, T } from './facade.js';
import { STATA_POINTS, STATA_TRIANGLES, STATA_WALL_PLANES } from './stata-geometry.js';
import { cutStataGarageWall, garageSide, stataGaragePortal } from './central-campus-grades.js';

// The Vassar survey joins the folded Giraffe eaves to solid walls below.
// Street View shows visible soffits, leaning supports and brick set behind the steel.
const canopyIds = [101, 102, 103, 104, 105, 106, 107, 108, 109, 1665, 1666, 1667];
const wallPlanes = [448, 449, 450, 451, 452, 453, 454];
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
export const deckThickness = .205;

function vertex(i) { return new THREE.Vector3().fromArray(STATA_POINTS, i * 3); }

// Recess the two brick returns along the folds. A corner moved sideways
// independently of its roof triangle can land completely outside the eave.
const corner = (a, b, t) => vertex(a).lerp(vertex(b), t);
const east = corner(161,160,.56), middle = corner(162,160,.44), west = corner(167,166,.76);
const wall = [vertex(30), vertex(161), east, middle, vertex(158), vertex(164), vertex(165), west, vertex(166)];
const plan = p => [p.x, p.z];

// The ramp splits the ground floor in two. Keep the wall above the lintel
// continuous at each split, right up to the underside of the metal.
export function fitStataVassarCanopyCollision(sections) {
  const split = (a,b,side) => {
    const distance = p => garageSide(p.x,p.z) - side;
    return a.clone().lerp(b, distance(a)/(distance(a)-distance(b)));
  };
  const { halfWidth, lintel } = stataGaragePortal;
  const right = split(middle,wall[4],halfWidth), left = split(wall[6],west,-halfWidth);
  return sections.map(([base,top,ring,holes,...rest]) => {
    const back = [...ring];
    if (base === 0 && ring.length > 100) {
      const start = back.indexOf(142.17), end = back.indexOf(127.65,start);
      if (start >= 0 && end > start) {
        back.splice(start, end+2-start, ...[wall[0],wall[1],east,middle,right].flatMap(plan),
          141.435,-260.658,134.133,-256.386, ...[left,west,wall[8]].flatMap(plan));
      }
    } else if (base === lintel && ring[0] === 132.22) {
      back.splice(0,8,...[right,wall[4],wall[5],wall[6],left].flatMap(plan));
      back.splice(-2);
    }
    return [base,top,back,holes,...rest];
  });
}

// Only the cantilever is thin. The enclosed space behind the brick must
// remain solid up to the same sloping face, including over the garage.
export const vassarEaves = new Map([
  [102, [vertex(160),east,middle]],
  [103, [vertex(160),middle,vertex(158)]],
  [107, [vertex(166),vertex(165),west]],
]);

const canopyPlanes = canopyIds.map(id => STATA_TRIANGLES.slice(id * 3, id * 3 + 3).map(vertex));

const canopyHeight = projectedHeight(canopyPlanes, Infinity);

function addTube(group, start, end, radius, material, sides, meetSoffit = false) {
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end), direction = b.clone().sub(a);
  const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), sides);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
  geometry.translate(...a.lerp(b, .5));
  if (meetSoffit) {
    const p = geometry.attributes.position;
    // CylinderGeometry puts the top ring first. Fit every point on its
    // rim and cap to the inclined soffit, even on the uphill side.
    const position = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      position.fromBufferAttribute(p,i);
      if (position.y < (start[1]+end[1])*.5) continue;
      const height = canopyHeight(position.x,position.z) - deckThickness;
      if (Number.isFinite(height)) p.setY(i, height + .012);
    }
  }
  geometry.computeVertexNormals();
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

  for (let i=1; i<wall.length; i++) {
    const a = wall[i-1], b = wall[i];
    const at = (p, y) => new THREE.Vector3(p.x,y,p.z);
    const cap = p => at(p, p.y - deckThickness + .012);
    const normal = new THREE.Vector3(a.z-b.z,0,b.x-a.x).normalize();
    const finish = i === 7 ? wallBrick : brickBase;
    const vertices = [at(a,-.25),at(b,-.25),cap(b),cap(a)];
    // Clip the entire wall as one polygon so neither triangle can leave a
    // hairline crack in the portal. Give the reveal a folded drip edge.
    for (const face of cutStataGarageWall(vertices)) for (let j=1; j<face.length-1; j++) {
      for (const p of [face[0],face[j],face[j+1]]) {
        const u = p.z * normal.x - p.x * normal.z;
        brick.vert(p.x,p.y,p.z,...normal,u,p.y,finish);
      }
    }
    const reveal = (p,d) => cap(p).addScaledVector(normal,.024).add(new THREE.Vector3(0,-d,0));
    sheet.quad(reveal(a,.115),reveal(b,.115),reveal(b,0),reveal(a,0),edgeMetal);
    sheet.quad(reveal(a,.115),at(a,a.y-deckThickness-.103),at(b,b.y-deckThickness-.103),reveal(b,.115),fascia);
  }

  const steelSupport = new THREE.MeshStandardMaterial({ color: 0xbabeba, metalness: .61, roughness: .36 });
  const steelBrace = new THREE.MeshStandardMaterial({ color: 0x626b6b, metalness: .42, roughness: .53 });
  const supports = [
    [[137.15, -275.14], [136.17, 6.92, -273.74], .58],
    [[125.56, -267.65], [126.65, 5.99, -267.22], .41],
  ];
  for (const [[x, z], top, radius] of supports) {
    const y = world.gradeAt(x, z);
    addTube(group, [x, y, z], top, radius, steelSupport, 16, true);
    const at = f => [THREE.MathUtils.lerp(x,top[0],f), THREE.MathUtils.lerp(z,top[2],f)];
    const n = Math.ceil((top[1]-y)/.45);
    for (let i=0; i<n; i++) {
      world.addRail(...at(i/n), ...at((i+1)/n), THREE.MathUtils.lerp(y,top[1],i/n),
        THREE.MathUtils.lerp(y,top[1],(i+1)/n), radius*2);
    }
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
    geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = mesh.castShadow = true;
    gate.add(mesh);
  }
  group.add(gate);
}
