import * as THREE from 'three';
import { Acc, addFlatPoly, addWalls } from './world.js';

// Cambridge stair polygon 1395 defines the court axis. Ground returns put the
// entrance about 0.75 m above the sidewalk, with a gentler approach to the east.
const angle = Math.atan2(6.36, 14.33);
const cos = Math.cos(angle), sin = Math.sin(angle);
const at = (u, v) => [1.17 + u * cos + v * sin, -190.81 - u * sin + v * cos];
const depth = (x, z) => (x - 1.17) * sin + (z + 190.81) * cos;
const ring = (...points) => points.flatMap(([u, v]) => at(u, v));
const rect = (a, b, c, d) => ring([a, c], [b, c], [b, d], [a, d]);
const { clamp, lerp } = THREE.MathUtils;

export const fairchildLanding = 0.83;
export const fairchildVestibuleCenter = at(8.12, 9.63);
const sidewalk = 0.08, stairRun = 1.30, stairWidth = 15.68, rampStart = -6.6, rampEnd = 3.4;
const rampHeight = (x, z) => lerp(sidewalk, fairchildLanding, clamp((depth(x, z) - rampStart) / (rampEnd - rampStart), 0, 1));
const trees = [[5.5, 4.0, 2.45, 2.20], [3.0, 7.0, 2.34, 2.10]];
const planter = (u, v, w, d, inset = 0) => rect(u - w / 2 + inset, u + w / 2 - inset, v - d / 2 + inset, v + d / 2 - inset);

export function prepareFairchildEntrance(data) {
  // Replace the two plaza tree points with their positions in the raised beds.
  const kept = [];
  for (let i = 0; i < data.T.length; i += 2) {
    const x = data.T[i], z = data.T[i + 1];
    if ((x === 7 && z === -193.1) || (x === 5.5 && z === -189.3)) continue;
    kept.push(x, z);
  }
  data.T = kept;
}

export function registerFairchildEntrance(site) {
  const landing = ring([0, 0], [stairWidth, 0], [17.2, 3.4], [16.42, 4.13], [16.39, 14.34],
    [9.24, 10.59], [9.24, 10.75], [7.00, 10.75], [7.00, 10.52], [-0.30, 13.72],
    [-0.33, 6.50], [-2.85, 6.50], [-2.85, 2.25], [0, 2.25]);
  site.add(landing, fairchildLanding, 'granite');
  site.add(ring([0, -2.35], [stairWidth, -5.8], [stairWidth, -stairRun], [0, -stairRun]), sidewalk, 'plaza');
  site.steps(rect(0, stairWidth, -stairRun, 0), at(0, -stairRun), at(0, 0), sidewalk, fairchildLanding, 4, 'granite');

  // MIT's accessibility plan places the step-free route on the Building 36 side.
  site.add(ring([16.05, rampStart], [19.45, rampStart], [19.45, -0.12], [17.2, rampEnd],
    [stairWidth, rampEnd], [stairWidth, -1.30]), rampHeight, 'plaza');
  site.add(ring([19.45, rampStart], [25.19, -8.35], [22.94, -2.76], [16.45, 4.10],
    [17.2, rampEnd], [19.45, -0.12]), rampHeight, 'garden');
  for (const [u, v, w, d] of trees) {
    const inner = planter(u, v, w, d, 0.18);
    site.add(planter(u, v, w, d), fairchildLanding + 0.39, 'granite', [inner]);
    site.add(inner, fairchildLanding + 0.33, 'mulch');
    site.trees.push(...at(u, v));
  }
}

export function drawFairchildEntranceFixtures(world, group) {
  const rods = [];
  const vector = (u, v, y) => {
    const [x, z] = at(u, v);
    return new THREE.Vector3(x, y, z);
  };
  const handrail = (u, from, to, low, high, posts) => {
    const a = vector(u, from, low + 0.89), b = vector(u, to, high + 0.89);
    rods.push([a, b]);
    for (let i = 0; i <= posts; i++) {
      const p = a.clone().lerp(b, i / posts);
      rods.push([new THREE.Vector3(p.x, world.gradeAt(p.x, p.z), p.z), p]);
      if (!i) continue;
      const prev = a.clone().lerp(b, (i - 1) / posts);
      world.addRail(prev.x, prev.z, p.x, p.z, prev.y - 0.89, p.y + 0.024, 0.065);
    }
  };
  for (const u of [0.24, 5.55, 15.48]) handrail(u, -1.47, 0.32, sidewalk, fairchildLanding, 2);

  for (let i = 0; i < 6; i++) {
    const v = 6.0 + i * 0.75, y = fairchildLanding;
    const a = vector(14.86, v, y), b = vector(14.86, v, y + 0.76);
    const c = vector(15.48, v, y + 0.76), d = vector(15.48, v, y);
    rods.push([a, b], [b, c], [c, d]);
    world.addRail(a.x, a.z, d.x, d.z, y, y + 0.76, 0.08);
  }

  const rails = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.024, 0.024, 1, 8),
    new THREE.MeshStandardMaterial({ color: '#878a82', roughness: 0.49, metalness: 0.32 }), rods.length);
  rails.name = 'Fairchild entrance handrails and bicycle racks';
  rails.castShadow = rails.receiveShadow = true;
  const up = new THREE.Vector3(0, 1, 0), dummy = new THREE.Object3D();
  for (const [i, [a, b]] of rods.entries()) {
    const direction = b.clone().sub(a);
    dummy.position.copy(a).lerp(b, 0.5);
    dummy.quaternion.setFromUnitVectors(up, direction.clone().normalize());
    dummy.scale.set(1, direction.length(), 1);
    dummy.updateMatrix();
    rails.setMatrixAt(i, dummy.matrix);
  }
  group.add(rails);
}

// The round entrance vestibule projects from the apex of the two glass walls.
export function drawFairchildVestibule(world, group, trim) {
  const y = fairchildLanding;
  const center = fairchildVestibuleCenter, radius = 1.1;
  const roof = [], steps = 18, top = y + 2.50;
  const steel = new THREE.Color('#999e98');
  const dark = new THREE.Color('#343d3a');
  const glass = new Acc(), tint = new THREE.Color('#64837f');
  for (let i = 0; i < steps; i++) {
    const theta = Math.PI * 2 * i / steps;
    roof.push(center[0] + radius * Math.cos(theta), center[1] + radius * Math.sin(theta));
  }
  addFlatPoly(trim, roof, null, top + 0.17, steel);
  addFlatPoly(trim, roof, null, top, dark, false);
  addWalls(trim, roof, top, top + 0.17, steel, 1);
  addWalls(trim, roof, y + 0.015, y + 0.065, steel, 1);
  addWalls(trim, roof, y + 0.98, y + 1.025, steel, 1);
  addWalls(glass, roof, y + 0.060, top, tint, 1);
  for (let i = 0; i < steps; i += 3) {
    const x = roof[i * 2], z = roof[i * 2 + 1];
    const mullion = [];
    for (let n = 0; n < 4; n++) {
      const theta = Math.PI * 2 * n / 4 + Math.PI / 4;
      mullion.push(x + 0.055 * Math.cos(theta), z + 0.055 * Math.sin(theta));
    }
    addWalls(trim, mullion, y + 0.06, top, steel, 1);
  }
  const entryWall = rect(7.03, 9.23, 10.54, 10.63);
  addWalls(trim, entryWall, y + 0.001, top - 0.08, new THREE.Color('#69756b'), 1);
  const pane = new THREE.Mesh(glass.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0.42, roughness: 0.31, metalness: 0.12, depthWrite: false,
  }));
  pane.name = 'Fairchild revolving vestibule glass';
  group.add(pane);
  for (let i = 0; i < steps; i++) {
    const next = (i + 1) % steps;
    world.addRail(roof[i * 2], roof[i * 2 + 1], roof[next * 2], roof[next * 2 + 1], y, top, 0.10);
  }
}
