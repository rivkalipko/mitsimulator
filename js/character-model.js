import * as THREE from 'three';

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
  [1.373, 0.198, 0.12, -0.007], [1.42, 0.199, 0.107, -0.011],
  [1.449, 0.184, 0.093, -0.01], [1.472, 0.151, 0.084, -0.009], [1.498, 0.091, 0.068, -0.006], [1.524, 0.052, 0.045],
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

const collar = loft([
  [torsoY(1.476), 0.097, 0.081, -0.004], [torsoY(1.497), 0.094, 0.089, -0.003],
  [torsoY(1.51), 0.078, 0.071, -0.004], [torsoY(1.519), 0.061, 0.057, 0],
  [torsoY(1.514), 0.046, 0.04, 0],
], 24, ([x, y, z], angle) => [x, y - 0.02 * Math.max(0, cos(angle)), z]);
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
const bag = loft([
  [torsoY(1.016), 0.012, 0.006, -0.172], [torsoY(1.037), 0.102, 0.049, -0.17],
  [torsoY(1.088), 0.134, 0.07, -0.179], [torsoY(1.27), 0.134, 0.069, -0.174],
  [torsoY(1.373), 0.107, 0.055, -0.151], [torsoY(1.395), 0.027, 0.015, -0.137],
], 18);
const bagZip = piping([
  [-0.112, 1.151, -0.217], [-0.103, 1.162, -0.226], [-0.059, 1.166, -0.242],
  [0, 1.168, -0.248], [0.059, 1.166, -0.242], [0.105, 1.162, -0.226], [0.113, 1.151, -0.216],
].map(([x, y, z]) => [x, torsoY(y), z]), 0.0033, 4);
const straps = [-1, 1].map((side) => piping([
  [0.112, 1.232, -0.18], [0.116, 1.392, -0.126], [0.114, 1.453, -0.048],
  [0.117, 1.466, 0.042], [0.133, 1.384, 0.084], [0.146, 1.26, 0.071], [0.145, 1.166, 0.055],
].map(([x, y, z]) => [side * x, torsoY(y), z]), 0.012, 5));

const headBase = [
  [0.047, 0.015, 0.025, 0.033], [0.054, 0.042, 0.048, 0.026],
  [0.071, 0.061, 0.066, 0.014], [0.096, 0.074, 0.077, 0.008],
  [0.12, 0.081, 0.083, 0.005], [0.138, 0.084, 0.086, 0.003],
  [0.157, 0.084, 0.087, 0.002], [0.174, 0.082, 0.086, 0.002],
  [0.192, 0.082, 0.089, -0.003], [0.214, 0.081, 0.089, -0.009],
  [0.234, 0.073, 0.079, -0.013], [0.253, 0.054, 0.059, -0.013],
  [0.264, 0.031, 0.032, -0.014], [0.268, 0.002, 0.002, -0.015],
];
const headProfile = refineProfile(headBase, (y, next) => next - y > 0.012);
function facialRelief(angle, y, x) {
  const bump = (cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
  const cheek = Math.abs(x);
  return Math.max(0, cos(angle)) ** 2 * (
    0.008 * bump(0, 0.073, 0.038, 0.016)
    + 0.006 * bump(0, 0.103, 0.044, 0.025)
    + 0.011 * bump(0, 0.15, 0.012, 0.034)
    + 0.019 * bump(0, 0.129, 0.013, 0.014)
    + 0.008 * Math.exp(-(((cheek - 0.012) / 0.008) ** 2 + ((y - 0.124) / 0.008) ** 2))
    - 0.004 * Math.exp(-(((cheek - 0.011) / 0.005) ** 2 + ((y - 0.12) / 0.0038) ** 2))
    + 0.007 * Math.exp(-(((cheek - 0.05) / 0.024) ** 2 + ((y - 0.137) / 0.021) ** 2))
    - 0.008 * Math.exp(-(((cheek - 0.037) / 0.021) ** 2 + ((y - 0.163) / 0.013) ** 2))
    - 0.003 * bump(0, 0.108, 0.006, 0.008)
  );
}
function faceFront(x, y) {
  const [rx, rz, center] = sample(headProfile, y);
  const angle = Math.asin(THREE.MathUtils.clamp(x / rx, -1, 1));
  return center + rz * cos(angle) + facialRelief(angle, y, x);
}
const faceShade = [];
const face = loft(headProfile, 40, ([x, y, z], angle) => {
  const nostril = Math.exp(-(((Math.abs(x) - 0.011) / 0.007) ** 2 + ((y - 0.12) / 0.004) ** 2));
  faceShade.push(1 - 0.34 * Math.max(0, cos(angle)) * nostril);
  return [x, y, z + facialRelief(angle, y, x)];
}, true);
face.setAttribute('shade', new THREE.Float32BufferAttribute(faceShade, 1));
const faceLow = loft(headBase.filter((_, i) => i % 2 === 0 || i === headBase.length - 1), 12, null, true);
const neckProfile = [
  [-0.051, 0.056, 0.046, -0.006], [0.007, 0.049, 0.042, -0.006],
  [0.039, 0.042, 0.043, -0.008], [0.078, 0.045, 0.042, -0.003], [0.102, 0.043, 0.04, 0],
];
const neck = loft(neckProfile, 16), neckLow = loft(neckProfile, 8);
function faceLine(coords, radius) {
  return piping(coords.map(([x, y, depth = 0.001]) => [x, y, faceFront(x, y) + depth]), radius, 5);
}
const lipShape = [
  [-0.024, 0.0979, 0.0981], [-0.016, 0.0965, 0.101], [-0.008, 0.095, 0.103],
  [0, 0.0945, 0.1015], [0.008, 0.095, 0.103], [0.016, 0.0965, 0.101], [0.024, 0.0979, 0.0981],
];
const mouth = new THREE.PlaneGeometry(1, 1, lipShape.length - 1, 4);
const lipPositions = mouth.attributes.position;
const lipTints = [];
for (let i = 0; i < lipPositions.count; i++) {
  const [x, lower, upper] = lipShape[i % lipShape.length];
  const t = Math.floor(i / lipShape.length) / 4;
  const y = THREE.MathUtils.lerp(upper, lower, t);
  lipPositions.setXYZ(i, x, y, faceFront(x, y) + 0.001 + (1 - Math.abs(x) / 0.024) * sin(Math.PI * t) * 0.0026);
  lipTints.push(t === 0.5 ? 0.61 : t === 0.75 ? 1.045 : 0.93);
}
mouth.setAttribute('shade', new THREE.Float32BufferAttribute(lipTints, 1));
mouth.computeVertexNormals();
const eyeTrim = [-1, 1].map((side) => ({
  lash: faceLine([[0.024, 0.162, 0.0015], [0.031, 0.165, 0.0042], [0.04, 0.166, 0.0047],
    [0.051, 0.163, 0.002]].map(([x, y, z]) => [side * x, y, z]), 0.001),
  brow: faceLine([[0.022, 0.1778, 0.0008], [0.032, 0.1806], [0.044, 0.181], [0.057, 0.1776]]
    .map(([x, y, z]) => [side * x, y, z]), 0.0015),
}));

function hairShell(style, detail) {
  const lift = { buzz: 0.0028, short: 0.0095, bun: 0.0075, long: 0.012, beanie: 0.014, curly: 0.021 }[style];
  const rows = detail ? 13 : 6;
  const shade = [];
  const geo = rings(rows, detail ? 36 : 12, (row, angle) => {
    const front = Math.max(0, cos(angle));
    const sideburn = (1 - front) * Math.max(0, sin(angle) ** 6);
    let edge = 0.107 + 0.096 * front ** 0.71 + 0.029 * sideburn;
    const parting = sin(2 * angle - 0.35);
    if (style === 'short' || style === 'curly') edge += 0.012 * parting * front - 0.006 * sin(6 * angle + 0.5) ** 2 * front ** 2;
    if (style === 'buzz') edge += 0.013 * front;
    if (style === 'long') {
      const aroundEar = 0.018 * Math.abs(sin(angle)) ** 8;
      edge -= 0.102 * (1 - front) ** 3 - aroundEar + 0.004 * sin(7 * angle) * (1 - front);
    }
    if (style === 'beanie') edge = 0.158 + 0.025 * front;
    const t = row / (rows - 1);
    const y = THREE.MathUtils.lerp(edge, 0.268, t);
    const [rx, rz, center] = sample(headProfile, y);
    const edgeInset = THREE.MathUtils.smoothstep(t, 0, 0.13);
    const crown = (style === 'short' || style === 'bun') ? sin(Math.PI * t) * (0.006 + 0.004 * parting) : 0;
    const comb = sin(16 * angle + 13 * t + 1.5 * sin(2 * angle)) + 0.36 * sin(32 * angle + 19 * t);
    const wave = style === 'curly'
      ? (0.004 * sin(11 * angle + 21 * t) + 0.004 * cos(17 * angle - 23 * t)) * edgeInset
      : (style === 'beanie' ? 0.0014 * cos(28 * angle) : 0.001 * comb * edgeInset);
    const longLower = style === 'long' ? 1 - THREE.MathUtils.smoothstep(y, 0.03, 0.105) : 0;
    const width = THREE.MathUtils.lerp(rx, 0.072 + 0.002 * sin(6 * angle), longLower);
    const depth = THREE.MathUtils.lerp(rz, 0.081 + 0.003 * sin(6 * angle + 8 * t), longLower);
    const back = THREE.MathUtils.lerp(center, -0.024, longLower);
    const cuff = style === 'beanie' && t < 0.26 ? 0.0065 * sin(Math.PI * t / 0.26) : 0;
    const pad = (lift * (0.62 + edgeInset * 0.38) + crown + wave + cuff) * cos(t * Math.PI / 2);
    shade.push(style === 'beanie' ? (t < 0.26 ? 0.86 : 1) * (0.98 + 0.027 * cos(28 * angle))
      : 0.98 + 0.047 * edgeInset * comb * (1 - t ** 4));
    return [(width + pad) * sin(angle), y + lift * t ** 2, back + (depth + pad) * cos(angle)];
  }, [rows - 1]);
  geo.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1));
  return geo;
}
const hairStyles = ['buzz', 'short', 'bun', 'long', 'beanie', 'curly'];
const hair = Object.fromEntries(hairStyles.map((style) => [style, [hairShell(style, true), hairShell(style, false)]]));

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
  return [x - side * shoulder * 0.091 + fabric * sin(angle), y, z + fabric * cos(angle)];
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
  const shadowSkin = skin.clone().multiply(new THREE.Color(0.74, 0.59, 0.54));
  const lip = skin.clone().multiply(new THREE.Color(0.91, 0.62, 0.56));
  const darkCloth = scaledColor(top, 0.81);
  const facialFeatures = detail ? [part(mouth, lip)] : [];
  if (detail) {
    for (const [i, side] of [-1, 1].entries()) {
      const x = side * 0.037, y = 0.162, z = faceFront(x, y), tilt = side * 0.43;
      facialFeatures.push(
        ball(sphere, '#b8b4aa', x, y, z + 0.0015, 0.013, 0.0042, 0.004, 0, tilt),
        ball(sphereLow, '#56493e', x - 0.0007, y + 0.0005, z + 0.005, 0.0038, 0.0039, 0.0017, 0, tilt),
        ball(sphereLow, '#252127', x - 0.0007, y + 0.0005, z + 0.0064, 0.0023, 0.0025, 0.0008, 0, tilt),
        ball(sphereLow, '#c7c5bd', x - 0.0018, y + 0.0017, z + 0.0071, 0.0008, 0.00085, 0.00045),
        part(eyeTrim[i].lash, scaledColor(skin, 0.44)),
        part(eyeTrim[i].brow, hairColor.clone().lerp(shadowSkin, 0.12)),
      );
    }
  }
  const ears = [-1, 1].flatMap((side) => [
    ball(detail ? sphere : sphereLow, skin, side * 0.082, 0.133, 0, 0.015, 0.024, 0.016, side * -0.18),
    ...(detail ? [ball(sphereLow, shadowSkin, side * 0.091, 0.133, 0.012, 0.006, 0.014, 0.003, side * -0.14)] : []),
  ]);
  const style = Object.hasOwn(hair, look.hairStyle) ? look.hairStyle : 'short';
  const capColor = look.hoodie === '#a31f34' ? '#d4ccbc' : '#692938';
  const head = [
    part(detail ? neck : neckLow, skin), part(detail ? face : faceLow, skin), ...ears, ...facialFeatures,
    part(hair[style][detail ? 0 : 1], style === 'beanie' ? capColor : hairColor),
  ];
  if (style === 'bun') head.push(ball(detail ? sphere : sphereLow, hairColor, 0.009, 0.238, -0.093, 0.048, 0.04, 0.048, -0.18));
  if (style === 'curly' && detail) {
    for (let i = 0; i < 9; i++) {
      const angle = 2.4 * i;
      const radius = 0.038 + (i % 3) * 0.011;
      head.push(ball(sphere, scaledColor(hairColor, 0.97 + (i % 4) * 0.028),
        radius * sin(angle), 0.251 + 0.011 * sin(1.9 * i), radius * cos(angle) - 0.015,
        0.022, 0.025 + (i % 3) * 0.004, 0.024, 0.45 * sin(angle), angle));
    }
  }

  const torso = [part(detail ? sweaterFull : sweaterLow, top)];
  if (detail) {
    torso.push(part(hood, darkCloth), part(collar, scaledColor(top, 0.88)), part(pocket, scaledColor(top, 0.72)),
      ...drawstrings.map((geo) => part(geo, '#c2b9a9')));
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
  const skinIndex = skinned ? new Uint16Array(vertexCount * 4) : null;
  const skinWeight = skinned ? new Float32Array(vertexCount * 4) : null;
  const vertex = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  let start = 0, nextIndex = 0;
  for (const part of parts) {
    const { position: srcPosition, normal: srcNormal, hipWeight, shade } = part.geo.attributes;
    const tint = part.color instanceof THREE.Color ? part.color : new THREE.Color(part.color);
    normalMatrix.getNormalMatrix(part.m);
    for (let i = 0; i < srcPosition.count; i++) {
      const offset = (start + i) * 3;
      vertex.fromBufferAttribute(srcPosition, i).applyMatrix4(part.m).toArray(position, offset);
      direction.fromBufferAttribute(srcNormal, i).applyNormalMatrix(normalMatrix).toArray(normal, offset);
      const shading = shade ? shade.getX(i) : 1;
      color[offset] = tint.r * shading;
      color[offset + 1] = tint.g * shading;
      color[offset + 2] = tint.b * shading;
      if (skinned) {
        const slot = (start + i) * 4;
        const y = srcPosition.getY(i);
        let bend = 0;
        if (part.joint) {
          bend = part.joint.forefoot ? forefootWeight(srcPosition.getZ(i))
            : 1 - THREE.MathUtils.smoothstep(y, part.joint.y - part.joint.width, part.joint.y + part.joint.width);
        }
        const parent = part.shoulder === null ? 0 : hipWeight ? hipWeight.getX(i) : THREE.MathUtils.smoothstep(y, -0.04, 0.056);
        skinIndex[slot] = part.bone;
        skinWeight[slot] = 1 - bend - parent;
        if (bend > 0) {
          skinIndex[slot + 1] = part.joint.bone;
          skinWeight[slot + 1] = bend;
        }
        if (parent > 0) {
          skinIndex[slot + 1] = part.shoulder;
          skinWeight[slot + 1] = parent;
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
    mesh.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  }
  mesh.computeBoundingSphere();
  return mesh;
}
