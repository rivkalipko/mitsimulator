import * as THREE from 'three';
import { makeHairstyles } from './character-hair.js';
import { garmentKind, CREW_NECKLINE, JACKET_COLLAR, ZIPPER_HEIGHTS } from './npc-outerwear.mjs';

const TAU = Math.PI * 2;
const sin = Math.sin, cos = Math.cos;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const scaledColor = (color, scale) => new THREE.Color(color).multiplyScalar(scale);

export const PERSON_RIG = {
  hip: 0.95, thigh: 0.44, shin: 0.43, sole: 0.075, upper: 0.28, fore: 0.3, wrist: 0.24,
  torsoOffset: 0.04, head: 1.52, shoulderY: 1.43, shoulderX: 0.214,
  forefootZ: 0.095, forefootDepth: 0.053,
};
const R = PERSON_RIG;
const torsoY = (y) => y - R.hip - R.torsoOffset;
const forefootWeight = (z) => THREE.MathUtils.smoothstep(z, R.forefootZ - 0.025, R.forefootZ + 0.025);

function matrix(x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  return new THREE.Matrix4().compose(v(x, y, z), rotation, v(sx, sy, sz));
}

// Wrap rings around the standing Y axis. Each ring shares vertices with its neighbors.
function rings(rows, segments, xyz, caps = []) {
  const positions = [];
  const indices = [];
  for (let row = 0; row < rows; row++) {
    for (let segment = 0; segment < segments; segment++) {
      positions.push(...xyz(row, segment * TAU / segments));
      if (row === rows - 1) continue;
      const a = row * segments + segment;
      const b = row * segments + (segment + 1) % segments;
      indices.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  for (const row of caps) {
    const start = row * segments;
    for (let i = 1; i < segments - 1; i++) {
      if (row === 0) indices.push(start, start + i + 1, start + i);
      else indices.push(start, start + i, start + i + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function loft(profile, segments, sculpt = null, closed = false) {
  return rings(profile.length, segments, (row, angle) => {
    const [y, rx, rz, center = 0] = profile[row];
    const point = [rx * sin(angle), y, center + rz * cos(angle)];
    return sculpt ? sculpt(point, angle, row) : point;
  }, closed ? [0, profile.length - 1] : []);
}

function refineProfile(profile, refine = () => true) {
  const last = profile.length - 1;
  return profile.flatMap((row, i) => {
    if (i === last) return [row];
    const [y, ...values] = row;
    const next = profile[i + 1];
    if (!refine(y, next[0])) return [row];
    const before = profile[Math.max(0, i - 1)];
    const after = profile[Math.min(last, i + 2)];
    const rise = next[0] - y;
    const middle = [(y + next[0]) * 0.5];
    for (let j = 1; j <= 3; j++) {
      const from = values[j - 1] ?? 0;
      const to = next[j] ?? 0;
      const low = Math.min(from, to), high = Math.max(from, to);
      const incoming = (to - (before[j] ?? 0)) / (next[0] - before[0]);
      const outgoing = ((after[j] ?? 0) - from) / (after[0] - y);
      middle.push(THREE.MathUtils.clamp((from + to) * 0.5 + (incoming - outgoing) * rise * 0.125, low, high));
    }
    return [row, middle];
  });
}

function sample(profile, y) {
  const found = profile.findIndex(([height]) => height >= y);
  const end = found === -1 ? profile.length - 1 : Math.max(1, found);
  const [ay, ax, az, ac = 0] = profile[end - 1];
  const [by, bx, bz, bc = 0] = profile[end];
  const t = THREE.MathUtils.clamp((y - ay) / (by - ay), 0, 1);
  return [THREE.MathUtils.lerp(ax, bx, t), THREE.MathUtils.lerp(az, bz, t), THREE.MathUtils.lerp(ac, bc, t)];
}

const sphere = new THREE.SphereGeometry(1, 10, 6);
const sphereLow = new THREE.SphereGeometry(1, 7, 4);
const ball = (geo, color, x, y, z, sx, sy, sz, rz = 0, ry = 0) =>
  ({ geo, color, m: matrix(x, y, z, sx, sy, sz, 0, ry, rz) });
const part = (geo, color, x = 0, y = 0, z = 0) => ({ geo, color, m: matrix(x, y, z) });

function piping(points, radius, segments = 6) {
  const path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => v(x, y, z)));
  return new THREE.TubeGeometry(path, points.length + 2, radius, segments, false);
}

const sweaterBase = [
  [0.94, 0.14, 0.09, -0.01], [0.948, 0.163, 0.112, -0.01], [0.968, 0.166, 0.114, -0.009],
  [0.985, 0.169, 0.116, -0.007], [1.031, 0.178, 0.117, -0.005], [1.105, 0.173, 0.107, -0.004],
  [1.201, 0.173, 0.111, -0.004], [1.295, 0.187, 0.121, -0.004],
  [1.373, 0.198, 0.12, -0.007], [1.42, 0.204, 0.107, -0.011],
  [1.449, 0.196, 0.096, -0.01], [1.47, 0.169, 0.086, -0.009], [1.487, 0.125, 0.077, -0.007],
  [1.503, 0.081, 0.063, -0.004], [1.524, 0.052, 0.045],
];
const sweater = refineProfile(sweaterBase, (y, next) => next - y > 0.04);
const sweaterRipple = (angle, y) => {
  const waist = Math.exp(-((y - 1.04) ** 2) / 0.009);
  const underarm = Math.abs(sin(angle)) ** 3 * Math.exp(-((y - 1.315) ** 2) / 0.004);
  return waist * (cos(3 * angle + 39 * y) * 0.0038 + sin(7 * angle - 24 * y) * 0.0018)
    + underarm * cos(54 * y + 2 * angle) * 0.003;
};
const sweaterFull = loft(sweater, 24, ([x, y, z], angle) => [x, torsoY(y), z + sweaterRipple(angle, y) * cos(angle)], true);
const sweaterLow = loft(sweaterBase.filter((_, i) => i === 0 || i % 2 === 1 || i === sweaterBase.length - 1)
  .map(([y, ...rest]) => [torsoY(y), ...rest]), 10, null, true);
function sweaterFront(x, y) {
  const [rx, rz, center] = sample(sweater, y);
  const theta = Math.asin(THREE.MathUtils.clamp(x / rx, -1, 1));
  return center + (rz + sweaterRipple(theta, y)) * cos(theta);
}

function sweaterSurface(angle, y) {
  const [rx, rz, center] = sample(sweater, y);
  return v(rx * sin(angle), torsoY(y), center + (rz + sweaterRipple(angle, y)) * cos(angle));
}

// The soft edge of the hood crosses the front lower than the nape.
const collarRows = [[0, -0.002], [0.003, 0.003], [0.011, 0.005], [0.016, 0.003], [0.018, -0.002]];
const collar = rings(collarRows.length, 36, (i, angle) => {
  const [rise, thickness] = collarRows[i];
  const y = 1.496 - 0.031 * Math.max(0, cos(angle)) ** 2 + rise;
  const p = sweaterSurface(angle, y);
  return [p.x + thickness * sin(angle), p.y, p.z + thickness * cos(angle)];
});
const hood = loft([
  [torsoY(1.288), 0.004, 0.006, -0.105], [torsoY(1.325), 0.066, 0.039, -0.114],
  [torsoY(1.389), 0.107, 0.069, -0.126], [torsoY(1.447), 0.095, 0.049, -0.097],
  [torsoY(1.492), 0.057, 0.037, -0.047], [torsoY(1.516), 0.015, 0.017, -0.045],
], 18, ([x, y, z], angle) => [x, y, z + cos(angle) * sin(5 * angle + 12 * y) * 0.004]);

const drawstrings = [-1, 1].map((side) => piping([
  [side * 0.038, 1.47], [side * 0.042, 1.435], [side * 0.053, 1.393], [side * 0.054, 1.354 + side * 0.007],
].map(([x, y]) => [x, torsoY(y), sweaterFront(x, y) + 0.004]), 0.0028, 4));
const pocket = piping([
  [-0.107, 1.069], [-0.078, 1.133], [-0.035, 1.139], [0.035, 1.139], [0.078, 1.133], [0.107, 1.069],
].map(([x, y]) => [x, torsoY(y), sweaterFront(x, y) + 0.002]), 0.0022, 4);

// The new garment shapes use the same body profile as the existing hoodie.
// Crew neckline follows the torso surface; jacket collar is raised at the
// nape, open at the center front. All parts bind to the existing torso bone.
const crewCollar = rings(4,24,(i,a)=>{
  const [rise,thick]=[[0,.002],[.006,.006],[.014,.008],[.02,.002]][i];
  const y=CREW_NECKLINE.back-(CREW_NECKLINE.back-CREW_NECKLINE.front)*Math.max(0,cos(a))**2+rise;
  const p=sweaterSurface(a,y);
  return [p.x+thick*sin(a),p.y,p.z+thick*cos(a)];
});
const crewHem = rings(3,24,(i,a)=>{
  const y=[.949,.970,.989][i],d=[.001,.006,.001][i],p=sweaterSurface(a,y);
  return [p.x+d*sin(a),p.y,p.z+d*cos(a)];
});
const jacketCollar = rings(JACKET_COLLAR.length,24,(i,a)=>{
  const [y,rx,rz]=JACKET_COLLAR[i];
  // Fold down toward zipper center; neck width remains tied to head/jaw rig.
  const frontDrop=.042*Math.max(0,cos(a))**6;
  return [rx*sin(a),torsoY(y-frontDrop),rz*cos(a)-.003];
});
const jacketCollarLow = rings(JACKET_COLLAR.length,10,(i,a)=>{
  const [y,rx,rz]=JACKET_COLLAR[i];
  return [rx*sin(a),torsoY(y-.042*Math.max(0,cos(a))**6),rz*cos(a)-.003];
});
function jacketZipSurface(y) {
  return sweaterFront(0,y)+.010;
}
function jacketZipRibbon(half,offset=0) {
  const pos=[],idx=[];
  const heights=ZIPPER_HEIGHTS.filter(y=>y<=1.487);
  for(const y of heights){
    const z=jacketZipSurface(y)+offset;
    pos.push(-half,torsoY(y),z,half,torsoY(y),z);
    if(pos.length>6){const a=pos.length/3-4;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const mesh=new THREE.BufferGeometry();
  mesh.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  mesh.setIndex(idx);mesh.computeVertexNormals();return mesh;
}
const jacketPlacket=jacketZipRibbon(.013),jacketZip=jacketZipRibbon(.0033,.0019);
// Wrist/shoulder attachments don't move, but broad diagonal pocket seams
// give the jacket a recognizable side-panel cut without extra draws.
const jacketPocket = [-1,1].map(s=>piping([
  [s*.071,1.064],[s*.090,1.096],[s*.115,1.143],[s*.130,1.165]
].map(([x,y])=>[x,torsoY(y),sweaterFront(x,y)+.004]),.003,4));
const jacketPull = new THREE.BoxGeometry(.017,.031,.008).translate(0,torsoY(1.43),jacketZipSurface(1.43)+.008);

const bag = loft([
  [torsoY(1.016), 0.012, 0.006, -0.172], [torsoY(1.037), 0.102, 0.049, -0.17],
  [torsoY(1.088), 0.134, 0.07, -0.179], [torsoY(1.27), 0.134, 0.069, -0.174],
  [torsoY(1.373), 0.107, 0.055, -0.151], [torsoY(1.395), 0.027, 0.015, -0.137],
], 18);
const bagZip = piping([
  [-0.112, 1.151, -0.217], [-0.103, 1.162, -0.226], [-0.059, 1.166, -0.242],
  [0, 1.168, -0.248], [0.059, 1.166, -0.242], [0.105, 1.162, -0.226], [0.113, 1.151, -0.216],
].map(([x, y, z]) => [x, torsoY(y), z]), 0.0033, 4);
function backpackStrap(side) {
  // Trace the garment from the back of the shoulder, across the chest and under the arm.
  const path = new THREE.CatmullRomCurve3([
    [2.72, 1.335], [2.38, 1.404], [2.26, 1.452], [1.83, 1.479],
    [1.42, 1.48], [1.02, 1.46], [0.73, 1.405], [0.69, 1.32],
    [0.84, 1.237], [1.16, 1.181], [1.65, 1.147], [2.24, 1.117],
    [2.69, 1.102],
  ].map(([angle, y]) => v(side * angle * 0.12, y, 0)));
  const rows = 46;
  const frames = Array.from({ length: rows }, (_, i) => {
    const t = i / (rows - 1), p = path.getPointAt(t), angle = p.x / 0.12;
    const around = sweaterSurface(angle + 0.006, p.y).sub(sweaterSurface(angle - 0.006, p.y)).divideScalar(0.012);
    const up = sweaterSurface(angle, p.y + 0.001).sub(sweaterSurface(angle, p.y - 0.001)).divideScalar(0.002);
    const normal = v().crossVectors(around, up).normalize();
    const at = (u) => { const q = path.getPointAt(u); return sweaterSurface(q.x / 0.12, q.y); };
    const tangent = at(Math.min(1, t + 0.002)).sub(at(Math.max(0, t - 0.002))).normalize();
    const width = v().crossVectors(tangent, normal).normalize();
    const pad = 1 - THREE.MathUtils.smoothstep(t, 0.66, 0.78);
    width.multiplyScalar(0.009 + 0.012 * pad);
    const dy = width.y;
    const da = width.addScaledVector(up, -dy).dot(around) / around.lengthSq();
    // The webbing is sewn into the pack at both ends.
    const tuck = 0.035 * (1 - THREE.MathUtils.smoothstep(t, 0, 0.09) + THREE.MathUtils.smoothstep(t, 0.89, 1));
    return { angle, y: p.y, da, dy, normal, thickness: 0.0018 + 0.0022 * pad, tuck };
  });
  return rings(rows, 8, (i, a) => {
    const { angle, y, da, dy, normal, thickness, tuck } = frames[i];
    const edge = sweaterSurface(angle + da * sin(a), y + dy * sin(a));
    edge.z -= tuck;
    return edge.addScaledVector(normal, 0.0008 + thickness * cos(a)).toArray();
  }, [0, rows - 1]);
}
const straps = [-1, 1].map(backpackStrap);

const headBase = [
  [0.049, 0.014, 0.015, 0.041], [0.051, 0.032, 0.030, 0.040], [0.056, 0.045, 0.047, 0.031],
  [0.070, 0.061, 0.062, 0.020], [0.086, 0.070, 0.073, 0.009],
  [0.103, 0.076, 0.080, 0.005], [0.119, 0.081, 0.083, 0.005],
  [0.1245, 0.082, 0.084, 0.0045], [0.1295, 0.0828, 0.0847, 0.004], [0.134, 0.0834, 0.0853, 0.0035],
  [0.139, 0.084, 0.086, 0.003], [0.157, 0.084, 0.087, 0.002],
  [0.174, 0.082, 0.086, 0.002], [0.192, 0.082, 0.089, -0.003],
  [0.214, 0.081, 0.089, -0.009], [0.234, 0.073, 0.079, -0.013],
  [0.253, 0.054, 0.059, -0.013], [0.264, 0.031, 0.032, -0.014],
  [0.268, 0.002, 0.002, -0.015],
];
const headProfile = refineProfile(headBase, (y, next) => next - y > 0.012);
function facialRelief(angle, y, x) {
  const bump = (cx, cy, sx, sy) => Math.exp(-(((Math.abs(x) - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
  return Math.max(0, cos(angle)) ** 2 * (
    0.0068 * bump(0, 0.069, 0.033, 0.014)        // chin and the hollow below the lower lip
    - 0.0015 * bump(0, 0.083, 0.023, 0.007)
    + 0.009 * bump(0, 0.100, 0.034, 0.019)
    - 0.002 * bump(0, 0.108, 0.005, 0.008)
    + 0.013 * bump(0, 0.148, 0.012, 0.032)      // nasal bridge, tip, and wings
    + 0.014 * bump(0, 0.130, 0.014, 0.011)
    + 0.009 * bump(0.0115, 0.125, 0.007, 0.006)
    - 0.002 * bump(0.009, 0.121, 0.004, 0.003)
    + 0.010 * bump(0.052, 0.140, 0.023, 0.018)  // cheekbones, sockets, and brow shelf
    - 0.0053 * bump(0.034, 0.159, 0.022, 0.012)
    + 0.0046 * bump(0.031, 0.176, 0.023, 0.011)
  );
}
// Sweep from the collar around the underside of the chin into the mandible.
// The nape rises continuously behind the ears as the jaw turns toward the mouth.
const jawProfile = [
  // Front, side and rear heights, half-width, then front, side and rear depths.
  [-0.051, -0.051, -0.051, 0.059, 0.043, -0.007, -0.058],
  [0.003, 0.010, 0.015, 0.050, 0.037, -0.009, -0.060],
  [0.030, 0.040, 0.046, 0.045, 0.034, -0.012, -0.064],
  [0.049, 0.060, 0.065, 0.045, 0.035, -0.013, -0.068],
  [0.057, 0.070, 0.076, 0.049, 0.046, -0.012, -0.070],
  [0.054, 0.076, 0.084, 0.055, 0.062, -0.011, -0.071],
  [0.0545, 0.080, 0.090, 0.060, 0.072, -0.008, -0.0725],
  [0.061, 0.084, 0.094, 0.065, 0.078, -0.005, -0.0735],
  [0.072, 0.0885, 0.0975, 0.068, 0.081, -0.002, -0.074],
  [0.087, 0.096, 0.100, 0.073, 0.082, 0.001, -0.0745],
];
const jawTop = jawProfile[jawProfile.length - 1];
const jawJoin = 0.103;

function faceFront(x, y) {
  if (y < jawJoin) {
    // The lower lip sits across the sloping top ring of the jaw.
    const [fy, sy, , rx, fz, sz] = jawTop;
    const angle = Math.asin(THREE.MathUtils.clamp(x / rx, -1, 1));
    const front = cos(angle), bottomY = THREE.MathUtils.lerp(sy, fy, front * front);
    const bottomZ = THREE.MathUtils.lerp(sz, fz, front) + facialRelief(angle, bottomY, x);
    return THREE.MathUtils.lerp(bottomZ, faceFront(x, jawJoin), (y - bottomY) / (jawJoin - bottomY));
  }
  const [rx, rz, center] = sample(headProfile, y);
  const angle = Math.asin(THREE.MathUtils.clamp(x / rx, -1, 1));
  return center + rz * cos(angle) + facialRelief(angle, y, x);
}
function faceGeometry(detail) {
  const jaw = detail ? jawProfile : jawProfile.filter((_, i) => i % 2 === 0 || i === jawProfile.length - 1);
  const scalp = (detail ? headProfile : headBase).filter(([y]) => y >= jawJoin);
  const shades = [];
  const rows = jaw.length + scalp.length;
  const geometry = rings(rows, detail ? 56 : 16, (row, longitude) => {
    const angle = detail ? longitude - 0.52 * sin(longitude) : longitude;
    const front = cos(angle);
    let y, rx, z;
    if (row < jaw.length) {
      const [fy, sy, by, radius, fz, sz, bz] = jaw[row];
      y = THREE.MathUtils.lerp(sy, front >= 0 ? fy : by, front * front);
      z = THREE.MathUtils.lerp(sz, front >= 0 ? fz : bz, Math.abs(front));
      rx = radius;
    } else {
      const section = scalp[row - jaw.length];
      [y, rx] = section;
      z = section[3] + section[2] * front;
    }
    const x = rx * sin(angle);
    const nostril = Math.exp(-(((Math.abs(x) - 0.0105) / 0.005) ** 2 + ((y - 0.123) / 0.0036) ** 2));
    shades.push(1 - 0.32 * Math.max(0, front) * nostril);
    return [x, y, z + facialRelief(angle, y, x)];
  }, [0, rows - 1]);
  geometry.setAttribute('shade', new THREE.Float32BufferAttribute(shades, 1));
  return geometry;
}
const face = faceGeometry(true), faceLow = faceGeometry(false);

// A relief laid along the skin. Rows run from top to bottom so both sides wind outward.
function facePatch(cols, rows, left, right, surface) {
  const geo = new THREE.PlaneGeometry(1, 1, cols, rows);
  const positions = geo.attributes.position;
  const shades = [], blend = [];
  for (let i = 0; i < positions.count; i++) {
    const u = (i % (cols + 1)) / cols, t = Math.floor(i / (cols + 1)) / rows;
    const x = THREE.MathUtils.lerp(left, right, u);
    const [y, depth, shade = 1, skinBlend = 0] = surface(x, t);
    positions.setXYZ(i, x, y, faceFront(x, y) + depth);
    shades.push(shade);
    blend.push(skinBlend);
  }
  geo.setAttribute('shade', new THREE.Float32BufferAttribute(shades, 1));
  geo.computeVertexNormals();
  const normals = geo.attributes.normal, normal = v(), skinNormal = v();
  for (let i = 0; i < positions.count; i++) {
    normal.fromBufferAttribute(normals, i);
    const weight = normal.lengthSq() > 0.01 ? blend[i] : 1;
    if (!weight) continue;
    const x = positions.getX(i), y = positions.getY(i), e = 0.0003;
    skinNormal.set(faceFront(x - e, y) - faceFront(x + e, y), faceFront(x, y - e) - faceFront(x, y + e), 2 * e).normalize();
    normal.lerp(skinNormal, weight).normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return geo;
}
const mouth = facePatch(16, 6, -0.024, 0.024, (x, t) => {
  const u = Math.abs(x) / 0.024, width = 1 - u ** 1.6;
  const seam = 0.098 - 0.0007 * Math.exp(-(((u - 0.38) / 0.22) ** 2)) + 0.0009 * u * u;
  const cupid = 0.0034 + 0.0022 * Math.exp(-(((u - 0.30) / 0.20) ** 2));
  const y = seam + width * (t < 0.5 ? cupid * (1 - 2 * t) : -0.0052 * (2 * t - 1));
  const roll = sin(Math.PI * (2 * t % 1));
  return [y, 0.00035 + width * (0.0005 + 0.00145 * roll), t === 0.5 ? 0.68 : t < 0.5 ? 0.91 : 1.08, 0.28 + 0.27 * u];
});
function eyeFeatures(side) {
  const center = 0.034, halfWidth = 0.0136;
  const edges = (x) => {
    const u = THREE.MathUtils.clamp((Math.abs(x) - center) / halfWidth, -1, 1);
    const arch = Math.max(0, 1 - u * u), line = 0.1595 + 0.0014 * u;
    return { top: line + 0.0038 * arch * (1 - 0.18 * u), bottom: line - 0.0035 * arch, arch };
  };
  const eyeDepth = (x, y) => 0.00085 + 0.0017 * Math.max(0, 1 - ((Math.abs(x) - center) / halfWidth) ** 2 - ((y - 0.160) / 0.012) ** 2);
  const left = side * center - halfWidth, right = side * center + halfWidth;
  const sclera = facePatch(12, 3, left, right, (x, t) => {
    const { top, bottom } = edges(x);
    const y = THREE.MathUtils.lerp(top, bottom, t);
    return [y, eyeDepth(x, y), 0.81 + t * 0.19];
  });
  const disc = (radius, lift) => facePatch(12, 4, side * center - radius, side * center + radius, (x, t) => {
    const { top, bottom } = edges(x);
    const dy = Math.sqrt(Math.max(0, radius ** 2 - (x - side * center) ** 2));
    const y = THREE.MathUtils.lerp(Math.min(top, 0.1604 + dy), Math.max(bottom, 0.1604 - dy), t);
    return [y, eyeDepth(x, y) + lift, 0.88 + 0.12 * t];
  });
  const lid = (upper) => facePatch(12, 3, left, right, (x, t) => {
    const { top, bottom, arch } = edges(x);
    const edge = upper ? top : bottom;
    const intoSkin = upper ? 1 - t : t;
    const spread = upper ? 0.0084 : -0.0068;
    const y = edge + spread * (0.14 + 0.86 * arch) * intoSkin;
    return [y, THREE.MathUtils.lerp(eyeDepth(x, edge) + 0.0003, -0.0007, intoSkin)
      + 0.0004 * arch * sin(Math.PI * intoSkin), upper ? 0.89 + 0.11 * intoSkin : 1, 0.20 + 0.80 * intoSkin];
  });
  const brow = facePatch(14, 2, side * 0.035 - 0.018, side * 0.035 + 0.018, (x, t) => {
    const u = (Math.abs(x) - 0.017) / 0.036;
    const width = Math.max(0, sin(Math.PI * u)) ** 0.42 * (0.0043 - 0.0027 * u);
    const line = 0.1755 + 0.0028 * sin(Math.PI * u) - 0.0016 * u * u;
    return [line + (0.45 - t) * width, 0.0007 + 0.0005 * sin(Math.PI * t), 0.90 + 0.10 * (1 - t)];
  });
  return { sclera, iris: disc(0.0059, 0.00018), pupil: disc(0.0024, 0.00029), upper: lid(true), lower: lid(false), brow };
}
const eyes = [-1, 1].map(eyeFeatures);
function earGeometry(side, detail) {
  // Out from the bowl, over the helix, then back into the head.
  const lobes = [[0.01, 0.089], [0.27, 0.0885], [0.48, 0.0920], [0.63, 0.0908], [0.84, 0.0954], [1, 0.092], [1.03, 0.080]];
  const rows = detail ? lobes : [lobes[0], lobes[4], lobes[6]];
  const shades = [];
  const geo = rings(rows.length, detail ? 18 : 8, (row, angle) => {
    const [r, depth] = rows[row], vertical = r * cos(angle), forward = -side * sin(angle);
    const z = -0.004 - 0.005 * vertical + 0.016 * r * forward * (1 + 0.23 * vertical);
    const y = 0.1465 + 0.0265 * vertical;
    const cupping = (0.0024 * Math.max(0, -forward) - 0.0034 * vertical * vertical) * r;
    shades.push(0.76 + 0.24 * Math.min(1, r + 0.12 * forward));
    return [side * (depth + cupping + 0.0018 * vertical), y, z];
  }, [0]);
  geo.setAttribute('shade', new THREE.Float32BufferAttribute(shades, 1));
  return geo;
}
const ears = [-1, 1].map((side) => [earGeometry(side, true), earGeometry(side, false)]);

const hair = makeHairstyles((y) => sample(headProfile, y), rings);

const trousers = [
  [-0.851, 0.041, 0.041, -0.005], [-0.829, 0.047, 0.049, -0.005], [-0.788, 0.045, 0.046, -0.006],
  [-0.71, 0.047, 0.05, -0.009], [-0.645, 0.052, 0.057, -0.012], [-0.579, 0.055, 0.06, -0.013],
  [-0.518, 0.055, 0.057, -0.005], [-0.461, 0.058, 0.059, 0.003], [-0.416, 0.06, 0.061, 0.004],
  [-0.354, 0.064, 0.066, -0.002], [-0.286, 0.069, 0.075, -0.005], [-0.212, 0.078, 0.083, -0.01],
];

// Each leg opens into half the waist with a shared seam from the front to the back of the crotch.
// Vertices on that seam follow the pelvis, including when the legs move in opposite directions.
function trouserLeg(side, detail) {
  const segments = detail ? 14 : 8;
  const half = segments / 2;
  const hipX = side * 0.097;
  const positions = [], indices = [], hipWeights = [], seam = [];
  const profile = detail ? refineProfile(trousers, (y, end) => y < -0.326 && end > -0.54)
    : trousers.filter((_, i) => i % 2 === 0 || i === trousers.length - 1);
  const add = (x, y, z, hipWeight) => {
    const index = hipWeights.length;
    positions.push(x - hipX, y, z);
    hipWeights.push(hipWeight);
    return index;
  };
  const stitch = (lower, upper) => {
    for (let i = 0; i < lower.length - 1; i++) {
      indices.push(lower[i], lower[i + 1], upper[i], lower[i + 1], upper[i + 1], upper[i]);
    }
  };
  const cap = (row, upper) => {
    for (let i = 1; i < row.length - 2; i++) {
      if (upper) indices.push(row[0], row[i], row[i + 1]);
      else indices.push(row[0], row[i + 1], row[i]);
    }
  };
  const closedRing = (points) => [...points, points[0]];
  let previous;
  for (const [y, rx, rz, center] of profile) {
    const row = Array.from({ length: segments }, (_, i) => {
      const a = i * TAU / segments;
      const nearJoint = Math.exp(-((y + 0.43) ** 2) / 0.012);
      const hem = Math.exp(-((y + 0.82) ** 2) / 0.007);
      const fold = detail ? (nearJoint * 0.0019 + hem * 0.0017) * sin(57 * y + 3 * a) : 0;
      return add(hipX + (rx + fold) * sin(a), y, center + (rz + fold) * cos(a), 0);
    });
    if (previous) stitch(closedRing(previous), closedRing(row));
    else cap(closedRing(row), false);
    previous = row;
  }
  const [baseY, baseX, baseZ, center] = profile[profile.length - 1];
  for (const t of detail ? [0.3, 0.62, 0.84, 1] : [0.52, 1]) {
    const row = Array.from({ length: segments }, (_, i) => {
      const a = i * TAU / segments;
      const x = i % half === 0 ? 0 : sin(a);
      const z = cos(a);
      const outward = Math.max(0, x * side);
      const inward = Math.max(0, -x * side);
      const y = THREE.MathUtils.lerp(baseY, -0.073 + 0.012 * outward - 0.067 * inward ** 0.85, t);
      const targetX = side * 0.17 * outward;
      const hipWeight = t ** (1.24 + 1.9 * outward) * (1 - 0.38 * outward);
      const index = add(THREE.MathUtils.lerp(hipX + baseX * x, targetX, t), y,
        THREE.MathUtils.lerp(center + baseZ * z, -0.013 + 0.095 * z, t), hipWeight);
      if (t === 1 && outward === 0) seam.push(index);
      return index;
    });
    stitch(closedRing(previous), closedRing(row));
    previous = row;
  }
  const start = side === 1 ? 0 : half;
  previous = Array.from({ length: half + 1 }, (_, i) => previous[(start + i) % segments]);
  for (const [y, rx, rz, center, joint] of [
    [-0.033, 0.17, 0.103, -0.013, 0.79], [0.008, 0.167, 0.104, -0.012, 0.95], [0.068, 0.158, 0.099, -0.009, 1],
  ]) {
    const row = previous.map((_, i) => {
      const angle = (start + i) * TAU / segments;
      const edge = i === 0 || i === half;
      const index = add(edge ? 0 : rx * sin(angle), y, center + rz * cos(angle), edge ? 1 : joint);
      if (edge) seam.push(index);
      return index;
    });
    stitch(previous, row);
    previous = row;
  }
  cap(closedRing(previous), true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('hipWeight', new THREE.Float32BufferAttribute(hipWeights, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const normals = geo.attributes.normal;
  for (const i of seam) {
    const y = normals.getY(i), z = normals.getZ(i), length = Math.hypot(y, z);
    normals.setXYZ(i, 0, y / length, z / length);
  }
  return geo;
}
const pants = [1, -1].map((side) => [trouserLeg(side, true), trouserLeg(side, false)]);
const sleeveProfile = [
  [-0.525, 0.032, 0.03], [-0.506, 0.034, 0.033], [-0.487, 0.037, 0.035], [-0.456, 0.04, 0.04],
  [-0.412, 0.043, 0.047, 0.008], [-0.362, 0.045, 0.051, 0.009], [-0.324, 0.046, 0.049, 0.002],
  [-0.281, 0.044, 0.049], [-0.241, 0.048, 0.051, -0.005], [-0.181, 0.053, 0.054, -0.003],
  [-0.104, 0.057, 0.061], [-0.035, 0.063, 0.072, -0.004], [0.011, 0.061, 0.069, -0.005],
  [0.039, 0.049, 0.062, -0.005], [0.063, 0.037, 0.045, -0.007], [0.081, 0.012, 0.025, -0.007],
];
const sleeveDetail = refineProfile(sleeveProfile, (y, end) => y < -0.215 && end > -0.35 || y > -0.105);
const sleeveLow = sleeveProfile.filter((_, i) => i % 2 === 0 || i === sleeveProfile.length - 1);
const sleeve = (side, detail) => loft(detail ? sleeveDetail : sleeveLow, detail ? 14 : 8, ([x, y, z], angle) => {
  const shoulder = THREE.MathUtils.smoothstep(y, -0.085, 0.077);
  const fold = Math.exp(-((y + 0.27) ** 2) / 0.019);
  const fabric = detail ? (0.0009 + fold * 0.0016) * sin(61 * y + 4 * angle) : 0;
  return [x - side * shoulder * 0.096 + fabric * sin(angle), y - 0.032 * shoulder, z + fabric * cos(angle)];
}, true);
const sleeves = [1, -1].map((side) => [sleeve(side, true), sleeve(side, false)]);
const cuff = loft([[-0.252, 0.027, 0.025], [-0.247, 0.033, 0.031], [-0.227, 0.035, 0.034], [-0.216, 0.035, 0.033]], 18);
const palms = [1, -1].map((side) => loft(refineProfile([
  [-0.069, 0.016, 0.012, 0.013], [-0.061, 0.023, 0.016, 0.011], [-0.044, 0.025, 0.02, 0.006],
  [-0.025, 0.026, 0.019, 0.003], [-0.008, 0.021, 0.017, 0.001], [0.016, 0.023, 0.019],
]), 12, ([x, y, z]) => [x - side * THREE.MathUtils.smoothstep(-y, 0.005, 0.066) * 0.004, y, z], true));
const handLow = loft([[-0.107, 0.01, 0.008, 0.025], [-0.085, 0.024, 0.016, 0.018],
  [-0.048, 0.028, 0.021, 0.007], [0.002, 0.023, 0.019]], 8, null, true);
const digit = loft([[-1, 0.2, 0.18, 0.65], [-0.91, 0.68, 0.59, 0.61], [-0.73, 0.9, 0.74, 0.49],
  [-0.48, 0.83, 0.8, 0.23], [-0.23, 1, 0.92, 0.08], [0, 1, 0.92]], 8, null, true);
const fingerLengths = [0.045, 0.05, 0.047, 0.037];

function shoe(profile, segments, edge = 1) {
  return loft(profile, segments, ([x, y], angle, row) => {
    const [, , radius, center] = profile[row];
    const vertical = cos(angle);
    return [x, y, center + radius * Math.sign(vertical) * Math.abs(vertical) ** edge];
  }, true).rotateX(Math.PI / 2);
}
// Z is heel-to-toe. The center and second radius control the upper and lower edges of each section.
const shoeUpper = [
  [-0.071, 0.006, 0.015, 0.034], [-0.062, 0.034, 0.037, 0.029], [-0.039, 0.048, 0.049, 0.023],
  [0.004, 0.052, 0.062, 0.004], [0.044, 0.053, 0.054, 0.011], [0.078, 0.055, 0.043, 0.024],
  [0.113, 0.053, 0.032, 0.027], [0.151, 0.043, 0.024, 0.036], [0.172, 0.022, 0.015, 0.038],
  [0.179, 0.003, 0.006, 0.041],
];
const shoeSole = [
  [-0.074, 0.006, 0.004, 0.059], [-0.067, 0.037, 0.012, 0.061], [-0.046, 0.052, 0.012, 0.063],
  [0.042, 0.056, 0.012, 0.063], [0.1, 0.057, 0.012, 0.063], [0.145, 0.052, 0.009, 0.062],
  [0.167, 0.029, 0.007, 0.057], [0.177, 0.002, 0.002, 0.056],
];
export const shoeContactEdge = shoeSole.map(([z, , radius, center]) => [z, center + radius, forefootWeight(z)]);
const shoeProfile = refineProfile(shoeUpper);
const upperShoe = shoe(shoeProfile, 18), upperShoeLow = shoe(shoeUpper.filter((_, i) => i % 2 === 0 || i === shoeUpper.length - 1), 8);
const outsole = shoe(shoeSole, 16, 0.45), outsoleLow = shoe(shoeSole.filter((_, i) => i % 2 === 0 || i === shoeSole.length - 1), 8, 0.45);
const midsoleDetail = shoe([
  [-0.069, 0.007, 0.0028, 0.064], [-0.055, 0.046, 0.0035, 0.068], [-0.028, 0.054, 0.0032, 0.069],
  [0.08, 0.0577, 0.0034, 0.07], [0.128, 0.0555, 0.003, 0.069], [0.161, 0.035, 0.0028, 0.062], [0.172, 0.011, 0.0023, 0.06],
], 12, 0.5);
function shoeSurface(x, z) {
  const [rx, ry, center] = sample(shoeProfile, z);
  const ellipse = Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
  return ry * ellipse - center;
}
const laces = [0.032, 0.046, 0.059, 0.072].map((z) => {
  return piping([[-0.022, z], [-0.011, z + 0.002], [0.011, z + 0.004], [0.022, z + 0.006]]
    .map(([x, depth]) => [x, shoeSurface(x, depth) + 0.0018, depth]), 0.00155, 5);
});
const toeSeam = piping([
  [-0.046, 0.105], [-0.035, 0.117], [-0.019, 0.127], [0, 0.131], [0.019, 0.127], [0.035, 0.117], [0.046, 0.105],
].map(([x, z]) => [x, shoeSurface(x, z) + 0.0009, z]), 0.00085, 4);

export function clothingPrint() {
  const geo = new THREE.PlaneGeometry(0.22, 0.105, 12, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = 1.284 + pos.getY(i);
    pos.setXYZ(i, x, torsoY(y), sweaterFront(x, y) + 0.003);
  }
  geo.computeVertexNormals();
  return geo;
}

export function personParts(look, detail) {
  const skin = new THREE.Color(look.skin), top = new THREE.Color(look.hoodie);
  const hairColor = new THREE.Color(look.hair), trousersColor = new THREE.Color(look.pants);
  const lip = skin.clone().multiply(new THREE.Color(0.91, 0.66, 0.65)).lerp(new THREE.Color('#9c6561'), 0.18);
  const darkCloth = scaledColor(top, 0.81);
  const facialFeatures = ears.map((ear) => part(ear[detail ? 0 : 1], skin));
  if (detail) {
    facialFeatures.push(part(mouth, lip));
    const browColor = hairColor.clone().lerp(scaledColor(skin, 0.22), 0.24);
    for (const eye of eyes) {
      facialFeatures.push(part(eye.sclera, '#afa99e'), part(eye.iris, '#584a3b'), part(eye.pupil, '#221f1d'),
        part(eye.upper, skin), part(eye.lower, skin), part(eye.brow, browColor));
    }
  }
  const style = Object.hasOwn(hair, look.hairStyle) ? look.hairStyle : 'short';
  const capColor = look.hoodie === '#a31f34' ? '#d4ccbc' : '#692938';
  const dyes = {
    hair: hairColor, stubble: hairColor.clone().lerp(skin, 0.065),
    hat: capColor, cuff: scaledColor(capColor, 0.81), tie: '#343039',
  };
  const head = [
    part(detail ? face : faceLow, skin), ...facialFeatures,
    ...hair[style][detail ? 0 : 1].map(({ geo, dye }) => ({
      ...part(geo, dyes[dye]), scalpColor: geo.hasAttribute('hairFade') ? skin : undefined,
    })),
  ];

  const garment = garmentKind(look.outerwear);
  const torso = [part(detail ? sweaterFull : sweaterLow, top)];
  if (garment === 'hoodie') {
    if (detail) torso.push(part(hood, darkCloth), part(collar, scaledColor(top, 0.88)), part(pocket, scaledColor(top, 0.72)),
      ...drawstrings.map((geo) => part(geo, '#c2b9a9')));
  } else if (garment === 'crewneck') {
    if(detail) torso.push(part(crewCollar,scaledColor(top,.76)),part(crewHem,scaledColor(top,.81)));
  } else {
    const binding=top.clone().lerp(new THREE.Color('#282a2c'),.32);
    torso.push(part(detail?jacketCollar:jacketCollarLow,binding));
    if(detail)torso.push(part(jacketPlacket,binding),part(jacketZip,'#92918a'),part(jacketPull,'#858681'),
      ...jacketPocket.map(geo=>part(geo,binding)));
  }
  if (look.backpack) {
    torso.push(detail ? part(bag, '#282c31') : ball(sphereLow, '#282c31', 0, torsoY(1.211), -0.171, 0.135, 0.19, 0.078));
    if (detail) torso.push(part(bagZip, '#575c60'), ...straps.map((geo) => part(geo, '#282c31')));
  }
  return {
    torso, head, hips: [],
    thigh: (side) => [part(pants[side === 1 ? 0 : 1][detail ? 0 : 1], trousersColor)],
    foot: [
      part(detail ? upperShoe : upperShoeLow, look.shoes), part(detail ? outsole : outsoleLow, '#c3c0b6'),
      ...(detail ? [
        part(midsoleDetail, '#98968c'), part(toeSeam, scaledColor(look.shoes, 0.79)),
        ...laces.map((geo) => part(geo, new THREE.Color(look.shoes).lerp(new THREE.Color('#b4b1a5'), 0.25))),
      ] : []),
    ],
    upper: (side) => [part(sleeves[side === 1 ? 0 : 1][detail ? 0 : 1], top)],
    fore: detail ? [part(cuff, darkCloth)] : [],
    hand: (side) => detail ? [
      part(palms[side === 1 ? 0 : 1], skin),
      ...fingerLengths.map((length, i) => ({
        geo: digit, color: skin,
        m: matrix(side * (0.015 - i * 0.012), -0.047 + i * 0.0016, 0.012, 0.0066 - i * 0.0004,
          length, 0.008 - i * 0.00047, -0.23 + i * 0.045, 0, side * (i * 0.035 - 0.08)),
      })),
      {
        geo: digit, color: skin,
        m: matrix(side * 0.014, -0.013, 0.012, 0.0096, 0.043, 0.009,
          -0.42, 0, side * 0.36),
      },
    ] : [part(handLow, skin)],
  };
}

export function mergePersonParts(parts, skinned = false) {
  const vertexCount = parts.reduce((total, part) => total + part.geo.attributes.position.count, 0);
  const indexCount = parts.reduce((total, part) => total + (part.geo.index?.count ?? part.geo.attributes.position.count), 0);
  const position = new Float32Array(vertexCount * 3);
  const normal = new Float32Array(vertexCount * 3);
  const color = new Float32Array(vertexCount * 3);
  const index = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  // The shared student rig has 17 bones. Byte indices and normalized weights
  // keep the denser close model affordable for a whole campus of people.
  const skinIndex = skinned ? new Uint8Array(vertexCount * 4) : null;
  const skinWeight = skinned ? new Uint8Array(vertexCount * 4) : null;
  const fibers = skinned ? new Int8Array(vertexCount * 3) : null;
  const vertex = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const vertexColor = new THREE.Color();
  let start = 0, nextIndex = 0;
  for (const part of parts) {
    const { position: srcPosition, normal: srcNormal, hipWeight, shade, fiber, hairFade } = part.geo.attributes;
    const tint = part.color instanceof THREE.Color ? part.color : new THREE.Color(part.color);
    normalMatrix.getNormalMatrix(part.m);
    for (let i = 0; i < srcPosition.count; i++) {
      const offset = (start + i) * 3;
      vertex.fromBufferAttribute(srcPosition, i).applyMatrix4(part.m).toArray(position, offset);
      direction.fromBufferAttribute(srcNormal, i).applyNormalMatrix(normalMatrix).toArray(normal, offset);
      vertexColor.copy(tint).multiplyScalar(shade ? shade.getX(i) : 1);
      if (hairFade && part.scalpColor) vertexColor.lerp(part.scalpColor, hairFade.getX(i));
      vertexColor.toArray(color, offset);
      if (skinned) {
        if (fiber) {
          fibers[offset] = Math.round(127 * fiber.getX(i));
          fibers[offset + 1] = Math.round(127 * fiber.getY(i));
          fibers[offset + 2] = Math.round(127 * fiber.getZ(i));
        }
        const slot = (start + i) * 4;
        const y = srcPosition.getY(i);
        let bend = 0;
        if (part.joint) {
          bend = part.joint.forefoot ? forefootWeight(srcPosition.getZ(i))
            : 1 - THREE.MathUtils.smoothstep(y, part.joint.y - part.joint.width, part.joint.y + part.joint.width);
        }
        const parent = part.shoulder === null ? 0 : hipWeight ? hipWeight.getX(i) : THREE.MathUtils.smoothstep(y, -0.04, 0.056);
        const bendWeight = Math.round(255 * bend);
        const parentWeight = Math.min(255 - bendWeight, Math.round(255 * parent));
        skinIndex[slot] = part.bone;
        skinWeight[slot] = 255 - bendWeight - parentWeight;
        if (bendWeight > 0) {
          skinIndex[slot + 1] = part.joint.bone;
          skinWeight[slot + 1] = bendWeight;
        }
        if (parentWeight > 0) {
          skinIndex[slot + 2] = part.shoulder;
          skinWeight[slot + 2] = parentWeight;
        }
      }
    }
    const srcIndex = part.geo.index;
    for (let i = 0; i < (srcIndex?.count ?? srcPosition.count); i++) index[nextIndex++] = start + (srcIndex ? srcIndex.getX(i) : i);
    start += srcPosition.count;
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setIndex(new THREE.BufferAttribute(index, 1));
  mesh.setAttribute('position', new THREE.BufferAttribute(position, 3));
  mesh.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  mesh.setAttribute('color', new THREE.BufferAttribute(color, 3));
  if (skinned) {
    mesh.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
    mesh.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4, true));
    mesh.setAttribute('fiber', new THREE.BufferAttribute(fibers, 3, true));
  }
  mesh.computeBoundingSphere();
  return mesh;
}
