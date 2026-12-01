import * as THREE from 'three';
import { FacadeAcc, MAT, T } from './facade.js';
import { Acc, addBox } from './world.js';
import { STATA_WALL_PLANES } from './stata-geometry.js';

// Cambridge's OBJ supplies the surveyed plan and crowns. The paired "Twins"
// use fitted curved sections to reproduce the changes in profile between them.
// See MIT's 2024 facade renewal and Zahner's photographed panel installation.
const twinPlanes = STATA_WALL_PLANES.flatMap(([ids], i) => (
  i <= 19 || (i >= 111 && i <= 140) || (i >= 184 && i <= 196) ||
  (i >= 516 && i <= 526) || i === 558 || i === 615 ? ids : []
));
export const stataTwinTriangles = new Set(twinPlanes);

export const stataGiraffeFaces = new Set([503, 504, 508, 509, 510, 511, 512, 513, 515]);
export const stataVassarBrickFaces = new Set([470, 471, 484, 485]);
export const stataVassarCurtainFaces = new Set([339, 545]);

const C = hex => new THREE.Color(hex);
const cladding = {
  wall: C('#c8ccca'), frame: C('#cbd0cc'), type: T.PLAIN, mat: MAT.FLATSEAM,
  bayW: 1.5, floorH: 3.6, winW: 0, winH: 0, mcols: 1, mrows: 1,
  seed: 5, top: 37, tint: 1, plinth: 0, attic: 0, ground: 0, pil: 0,
};
const returnMetal = C('#9eaaa9');
const frame = C('#ccd0c9');
const seal = C('#363d3a');
const roof = C('#a2a7a5');
const glass = ['#4b646c', '#536b71', '#455759', '#586a69'].map(C);
const twinCladding = [
  {
    x: 114.55, z: -251.5, tilt: [-0.23, -0.17],
    // Heights, radii along X and Z, and drift of the centre along X and Z.
    profile: [
      [-0.25, 5.35, 5.04, 0, 0], [1.55, 5.27, 4.97, 0, 0],
      [4.35, 4.74, 4.74, .12, .12], [7.1, 4.25, 4.39, .30, .28],
      [9.04, 4.16, 4.26, .39, .37], [9.22, 5.48, 5.29, .32, .21],
      [12.45, 5.16, 5.13, .28, .24], [15.9, 4.57, 4.70, .31, .28],
      [19.3, 4.03, 4.26, .47, .31], [23.65, 3.75, 3.93, .65, .39],
      [27.5, 3.52, 3.62, .89, .42], [29.5, 3.38, 3.45, 1.03, .49],
    ],
    rows: [
      [2.65, [-3.42, -2.84, -2.25, -1.66, -1.07], .22],
      [7.15, [-3.32, -2.64, -1.96, -1.28], .25],
      [12.94, [-3.25, -2.62, -1.99, -1.36], .46],
      [17.8, [-2.95, -2.17, -1.40], .49],
    ],
  },
  {
    x: 99.25, z: -247.75, tilt: [.14, .13],
    profile: [
      [-0.25, 5.37, 5.74, 0, 0], [1.55, 5.18, 5.6, 0, 0],
      [4.15, 4.93, 5.35, .04, .16], [7.25, 4.67, 5.08, .11, .25],
      [10.88, 4.45, 4.78, .15, .36], [11.06, 3.94, 4.26, .15, .39],
      [14.82, 4.19, 4.48, .22, .38], [18.35, 4.58, 4.89, .28, .34],
      [22.1, 4.95, 5.26, .34, .28], [23.3, 5.03, 5.34, .36, .27],
    ],
    rows: [
      [2.65, [-3.36, -2.74, -2.14, -1.53, -.91], .24],
      [7.15, [-3.35, -2.66, -1.98, -1.29, -.65], .29],
    ],
  },
];

function sectionAt(profile, height) {
  const end = profile.findIndex(row => row[0] >= height);
  if (end === 0) return profile[0];
  if (end < 0) return profile.at(-1);
  const lower = profile[end - 1], upper = profile[end];
  const t = (height - lower[0]) / (upper[0] - lower[0]);
  return lower.map((value, i) => THREE.MathUtils.lerp(value, upper[i], t));
}

function shellPoint(twin, [height, rx, rz, dx, dz], angle) {
  const x = dx + rx * Math.cos(angle), z = dz + rz * Math.sin(angle);
  const top = twin.profile.at(-1)[0];
  const tiltRamp = THREE.MathUtils.smoothstep(height, top - 5, top);
  const [tiltX, tiltZ] = twin.tilt;
  return new THREE.Vector3(twin.x + x, height + tiltRamp * (tiltX * x + tiltZ * z), twin.z + z);
}

export function fitStataTwinCollision(surveySections) {
  const shortTwin = twinCladding[1];
  // The original short Twin is an isolated volume with a void in its extracted sections.
  const sections = surveySections.filter(([, , ring]) => !ring.every((value, i) => (
    i % 2 === 0 ? value > 92 && value < 106 : value > -255 && value < -241
  )));
  for (let i = 1; i < shortTwin.profile.length; i++) {
    const low = Math.max(0, shortTwin.profile[i - 1][0]), high = shortTwin.profile[i][0];
    const section = sectionAt(shortTwin.profile, (low + high) / 2);
    const ring = Array.from({ length: 28 }, (_, point) => {
      const { x, z } = shellPoint(shortTwin, section, point * Math.PI / 14);
      return [x, z];
    }).flat();
    sections.push([low, high, ring, []]);
  }
  return sections;
}

function buildTwins(clad, caps, trim) {
  const segments = 64;
  for (const twin of twinCladding) {
    const { profile } = twin;
    const crown = profile.at(-1);
    const center = shellPoint(twin, [crown[0], 0, 0, crown[3], crown[4]], 0);
    const avgRadius = .5 * (profile[0][1] + profile[0][2]);
    for (let i = 0; i < segments; i++) {
      const a = i * Math.PI * 2 / segments, b = (i + 1) * Math.PI * 2 / segments;
      const hiA = shellPoint(twin, crown, a), hiB = shellPoint(twin, crown, b);
      caps.tri(...center, ...hiB, ...hiA, roof);
      for (let j = 0; j + 1 < profile.length; j++) {
        const low = profile[j], high = profile[j + 1];
        const A = shellPoint(twin, low, a), B = shellPoint(twin, low, b);
        const U = shellPoint(twin, high, a), V = shellPoint(twin, high, b);
        const rise = U.clone().sub(A).add(V.clone().sub(B));
        const diagonal = (p, angle, row) => {
          const tangent = new THREE.Vector3(-row[1] * Math.sin(angle), 0, row[2] * Math.cos(angle));
          const n = rise.clone().cross(tangent).normalize();
          const u = angle * avgRadius;
          clad.vert(p.x, p.y, p.z, n.x, n.y, n.z, (u + p.y) * .707, (p.y - u) * .707, cladding);
        };
        diagonal(A, a, low); diagonal(U, a, high); diagonal(V, b, high);
        diagonal(A, a, low); diagonal(V, b, high); diagonal(B, b, low);
      }
    }
    for (const [row, [y, angles, projection]] of twin.rows.entries()) {
      for (const [i, angle] of angles.entries()) {
        const section = sectionAt(profile, y);
        const p = shellPoint(twin, section, angle);
        const outward = new THREE.Vector3(Math.cos(angle) / section[1], 0, Math.sin(angle) / section[2]).normalize();
        const yaw = Math.atan2(outward.x, outward.z), w = 1.29, h = 1.67;
        const detail = (offset, width, height, depth, color) => {
          addBox(trim, p.x + outward.x * offset, p.y, p.z + outward.z * offset, width, height, depth, yaw, color);
        };
        detail(projection * .5 - .23, w, h, projection + .46, returnMetal);
        detail(projection + .009, w - .064, h - .064, .028, frame);
        detail(projection + .026, w - .15, h - .15, .025, seal);
        detail(projection + .039, w - .204, h - .205, .023, glass[(row + i * 3) % glass.length]);
        detail(projection + .053, .055, h - .15, .032, frame);
      }
    }
  }
}

function buildWindbreak(world, solid) {
  // The upper windbreak closes the view between the two terraced tower cores.
  // The opening under it remains glazed at the walkway and courtyard levels.
  const [ax, az] = [101.6, -238.54];
  const [bx, bz] = [121.2, -249.55];
  const width = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(az - bz, bx - ax);
  const base = 20.6, top = 35.55, x = (ax + bx) / 2, z = (az + bz) / 2;
  addBox(solid, x, (base + top) / 2, z, width, top - base, .45, yaw, C('#c4c8c3'));
  addBox(solid, x, top + .008, z, width + .05, .045, .59, yaw, C('#adb3b0'));
  addBox(solid, x, base + .06, z, width, .12, .54, yaw, C('#a9b0ad'));
  world.addRail(ax, az, bx, bz, base, top, .45);
}

export function buildStataVassarFacades(world, group) {
  const clad = new FacadeAcc(), caps = new Acc(), trim = new Acc();
  buildTwins(clad, caps, trim);
  buildWindbreak(world, caps);
  for (const [acc, name, material] of [
    [clad, 'Twins curved stainless steel façades', world.facadeMat],
    [caps, 'Twins roof caps and windbreak', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .30 })],
    [trim, 'Twins fitted window boxes', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .44, metalness: .19 })],
  ]) {
    const mesh = new THREE.Mesh(acc.geometry(), material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
}
