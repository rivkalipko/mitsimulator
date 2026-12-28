import * as THREE from 'three';
import { loftSection } from './stata-profiles.js';
import { FacadeAcc, MAT, T, makeFacadeMaterial } from './facade.js';
import { stataFacadeFinish, STATA_FINISH } from './stata-finish.mjs';
import { Acc, addBox } from './world.js';
import { STATA_POINTS, STATA_WALL_PLANES } from './stata-geometry.js';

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
const twinSegments = 64;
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
  // Preserve the joined base of the taller Twin and replace the separate surveyed volumes.
  const exposedTallBase = 17.05;
  const sections = surveySections.filter(([base, , ring]) => {
    const short = ring.every((v, i) => i % 2 === 0 ? v > 92 && v < 106 : v > -255 && v < -241);
    const tall = base >= exposedTallBase && ring.every((v, i) => i % 2 === 0 ? v > 108 && v < 121.5 : v > -258 && v < -245);
    return !short && !tall;
  });
  for (const [index, twin] of twinCladding.entries()) {
    const crown = twin.profile.at(-1), first = index === 0 ? exposedTallBase : 0;
    const levels = [first, ...twin.profile.map(row => row[0]).filter(y => y > first)];
    for (let i = 1; i < levels.length; i++) {
      const base = levels[i - 1], high = levels[i], roof = i === levels.length - 1;
      const section = roof ? crown : sectionAt(twin.profile, (base + high) / 2);
      const segments = roof ? twinSegments : 32;
      const points = Array.from({ length: segments }, (_, p) => shellPoint(twin, section, p * 2 * Math.PI / segments));
      const ring = points.flatMap(({ x, z }) => [x, z]);
      // The map uses the band outline. The player uses the full loft below.
      sections.push([base, roof ? Math.max(...points.map(p => p.y)) : high, ring, [], true]);
    }
  }
  return sections;
}

export function twinShells() {
  const shells = [];
  for (const twin of twinCladding) {
    const rings = twin.profile.map(row => Array.from({ length:twinSegments }, (_, i) =>
      shellPoint(twin, row, i*2*Math.PI/twinSegments)));
    for (let i=1; i<rings.length; i++) shells.push(loftSection(rings[i-1],rings[i]));
  }
  return shells;
}

function buildTwins(clad, caps, trim, glazing) {
  const segments = twinSegments;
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
        const detail = (offset, width, height, depth, color, target=trim) => {
          addBox(target, p.x + outward.x * offset, p.y, p.z + outward.z * offset, width, height, depth, yaw, color);
        };
        detail(projection * .5 - .23, w, h, projection + .46, returnMetal);
        detail(projection + .009, w - .064, h - .064, .028, frame);
        detail(projection + .026, w - .15, h - .15, .025, seal);
        detail(projection + .039, w - .204, h - .205, .023, glass[(row + i * 3) % glass.length],glazing);
        detail(projection + .053, .055, h - .15, .032, frame);
      }
    }
  }
}

function buildWindbreak(clad, solid) {
  // The upper windbreak closes the view between the two terraced tower cores.
  // The opening under it remains glazed at the walkway and courtyard levels.
  const [ax, az] = [101.6, -238.54];
  const [bx, bz] = [121.2, -249.55];
  const width = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(az - bz, bx - ax);
  const base = 20.6, top = 35.55, x = (ax + bx) / 2, z = (az + bz) / 2;
  // Carry the folded metal finish across both sides and close the ends.
  const normal = new THREE.Vector3((az-bz)/width,0,(bx-ax)/width);
  const corners = (y,half=.225) => [[ax,az,-1],[bx,bz,-1],[bx,bz,1],[ax,az,1]].map(([px,pz,s]) =>
    new THREE.Vector3(px,y,pz).addScaledVector(normal,s*half));
  const bottom = corners(base), upper = corners(top);
  for (let i=0; i<4; i++) {
    const j=(i+1)%4;
    clad.quad(bottom[i].toArray(),bottom[j].toArray(),upper[j].toArray(),upper[i].toArray(),cladding,[x,base,z]);
  }
  addBox(solid, x, top + .008, z, width + .05, .045, .59, yaw, C('#adb3b0'));
  addBox(solid, x, base + .06, z, width, .12, .54, yaw, C('#a9b0ad'));
  return [loftSection(bottom,upper),loftSection(corners(top-.0145,.295),corners(top+.0305,.295))];
}

export function buildStataVassarFacades(world, group) {
  const clad = new FacadeAcc(), caps = new Acc(), trim = new Acc(), glazing = new Acc();
  buildTwins(clad, caps, trim, glazing);
  // The curved lower Twin pulls away from the straight edge of surveyed
  // terrace 1505. Close the exposed reveal up to the wall on that terrace.
  clad.quad([110.674,5.686,-246.851], [109.96,5.686,-247.72],
    [109.96,16.799,-247.72], [110.674,16.799,-246.851], cladding, [106.067,6,-240.679]);
  // At the narrow waist the steel pulls back from the straight roof
  // edge on both sides. Continue the backing all the way into the shell.
  for (const [i,j] of [[150,148],[146,155]]) {
    const a = STATA_POINTS.slice(i*3,i*3+3), b = STATA_POINTS.slice(j*3,j*3+3);
    clad.quad([a[0],5.686,a[2]], [b[0],5.686,b[2]], b,a,cladding,[116,8,-239]);
  }
  const windbreak = buildWindbreak(clad, caps);
  for (const [acc, name, material] of [
    [clad, 'Twins curved stainless steel façades', stataFacadeFinish(world.facadeMat,makeFacadeMaterial)],
    [caps, 'Twins roof caps and windbreak', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .30 })],
    [trim, 'Twins fitted window boxes', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .44, metalness: .19 })],
    [glazing, 'Twins fitted glazing', new THREE.MeshStandardMaterial({vertexColors:true,...STATA_FINISH.glass})],
  ]) {
    const mesh = new THREE.Mesh(acc.geometry(), material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return windbreak;
}
