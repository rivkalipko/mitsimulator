import * as THREE from 'three';

const TAU = Math.PI * 2;
const sin = Math.sin, cos = Math.cos;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const scaledColor = (color, scale) => new THREE.Color(color).multiplyScalar(scale);

export const PERSON_RIG = {
  hip: 0.95, thigh: 0.44, shin: 0.43, sole: 0.075, upper: 0.28, fore: 0.3,
  torsoOffset: 0.04, head: 1.52, shoulderY: 1.43, shoulderX: 0.214,
};
const R = PERSON_RIG;
const torsoY = (y) => y - R.hip - R.torsoOffset;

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

const sweater = [
  [0.924, 0.01, 0.01], [0.94, 0.141, 0.088, -0.005], [0.963, 0.158, 0.1],
  [0.992, 0.16, 0.101], [1.035, 0.164, 0.105], [1.122, 0.158, 0.102],
  [1.201, 0.16, 0.101, -0.003], [1.302, 0.184, 0.12, -0.003],
  [1.383, 0.193, 0.119, -0.008], [1.431, 0.194, 0.105, -0.011],
  [1.456, 0.185, 0.09, -0.01], [1.481, 0.141, 0.078, -0.009], [1.502, 0.094, 0.068, -0.006], [1.522, 0.051, 0.043],
];
const sweaterRipple = (angle, y) => {
  const waist = Math.exp(-((y - 1.04) ** 2) / 0.012);
  return waist * (cos(7 * angle + 32 * y) * 0.0032 + sin(11 * angle - 38 * y) * 0.0015);
};
const sweaterFull = loft(sweater, 28, ([x, y, z], angle) => [x, torsoY(y), z + sweaterRipple(angle, y) * cos(angle)]);
const sweaterLow = loft(sweater.filter((_, i) => i === 0 || i % 2 === 1 || i === sweater.length - 1)
  .map(([y, ...rest]) => [torsoY(y), ...rest]), 10);
function sweaterFront(x, y) {
  const [rx, rz, center] = sample(sweater, y);
  const theta = Math.asin(THREE.MathUtils.clamp(x / rx, -1, 1));
  return center + (rz + sweaterRipple(theta, y)) * cos(theta);
}

const pelvis = [
  [-0.136, 0.018, 0.02], [-0.11, 0.116, 0.082], [-0.075, 0.153, 0.098, -0.014],
  [-0.027, 0.161, 0.108, -0.017], [0.033, 0.155, 0.105, -0.012], [0.087, 0.141, 0.086], [0.104, 0.027, 0.024],
];
const hipsFull = loft(pelvis, 20);
const hipsLow = loft(pelvis.filter((_, i) => i % 2 === 0), 10);
const collar = loft([
  [torsoY(1.476), 0.097, 0.081, -0.004], [torsoY(1.497), 0.094, 0.089, -0.003],
  [torsoY(1.521), 0.077, 0.068, -0.002], [torsoY(1.531), 0.06, 0.054, 0],
  [torsoY(1.528), 0.047, 0.04, 0],
], 22, ([x, y, z], angle) => [x, y - 0.017 * Math.max(0, cos(angle)), z]);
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

const headProfile = [
  [0.047, 0.008, 0.012, 0.048], [0.055, 0.043, 0.046, 0.025],
  [0.073, 0.064, 0.066, 0.013], [0.097, 0.072, 0.075, 0.01],
  [0.119, 0.082, 0.083, 0.006], [0.138, 0.087, 0.087, 0],
  [0.157, 0.086, 0.089, 0.001], [0.173, 0.083, 0.087, 0.003],
  [0.193, 0.086, 0.089, -0.003], [0.216, 0.085, 0.089, -0.009],
  [0.239, 0.072, 0.077, -0.013], [0.259, 0.045, 0.05, -0.014], [0.268, 0.002, 0.002, -0.015],
];
function facialRelief(angle, y, x) {
  const bump = (cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
  return Math.max(0, cos(angle)) ** 2 * (
    0.006 * bump(0, 0.067, 0.039, 0.024)
    + 0.009 * bump(0, 0.102, 0.045, 0.028)
    + 0.014 * bump(0, 0.144, 0.015, 0.042)
    + 0.021 * bump(0, 0.126, 0.016, 0.017)
    + 0.008 * bump(Math.sign(x) * 0.045, 0.136, 0.022, 0.018)
    - 0.009 * bump(Math.sign(x) * 0.039, 0.165, 0.026, 0.013)
  );
}
function faceFront(x, y) {
  const [rx, rz, center] = sample(headProfile, y);
  const angle = Math.asin(THREE.MathUtils.clamp(x / rx, -1, 1));
  return center + rz * cos(angle) + facialRelief(angle, y, x);
}
const face = loft(headProfile, 40, ([x, y, z], angle) => [x, y, z + facialRelief(angle, y, x)], true);
const faceLow = loft(headProfile.filter((_, i) => i % 2 === 0), 12, null, true);
const neckProfile = [
  [-0.051, 0.056, 0.046, -0.006], [0.007, 0.049, 0.042, -0.006],
  [0.039, 0.042, 0.043, -0.008], [0.078, 0.045, 0.042, -0.003], [0.102, 0.043, 0.04, 0],
];
const neck = loft(neckProfile, 16), neckLow = loft(neckProfile, 8);
function faceLine(coords, radius) {
  return piping(coords.map(([x, y, depth = 0.001]) => [x, y, faceFront(x, y) + depth]), radius, 4);
}
const lipLine = faceLine([[-0.023, 0.098], [-0.012, 0.099], [0, 0.098, 0.003], [0.012, 0.099], [0.023, 0.098]], 0.00135);
const eyeTrim = [-1, 1].map((side) => ({
  lash: faceLine([[0.023, 0.163, 0.004], [0.034, 0.167, 0.009], [0.043, 0.167, 0.009],
    [0.052, 0.164, 0.005]].map(([x, y, z]) => [side * x, y, z]), 0.0012),
  brow: faceLine([[0.022, 0.179, 0.0015], [0.032, 0.181], [0.043, 0.182], [0.058, 0.178]]
    .map(([x, y, z]) => [side * x, y, z]), 0.002),
}));

function hairShell(style, detail) {
  const lift = { buzz: 0.003, short: 0.01, bun: 0.008, long: 0.012, beanie: 0.014, curly: 0.02 }[style];
  const rows = detail ? 12 : 6;
  return rings(rows, detail ? 32 : 12, (row, angle) => {
    const front = Math.max(0, cos(angle));
    const sideburn = (1 - front) * Math.max(0, sin(angle) ** 6);
    let edge = 0.104 + 0.097 * front ** 0.67 + 0.025 * sideburn;
    if (style === 'short' || style === 'curly') edge += 0.006 * sin(2 * angle) * front - 0.012 * sin(3 * angle + 0.5) ** 2 * front ** 3;
    if (style === 'buzz') edge += 0.013 * front;
    if (style === 'long') {
      const aroundEar = 0.034 * Math.abs(sin(angle)) ** 8;
      edge -= 0.102 * (1 - front) ** 3 - aroundEar;
    }
    if (style === 'beanie') edge = 0.158 + 0.025 * front;
    const t = row / (rows - 1);
    const y = THREE.MathUtils.lerp(edge, 0.268, t);
    const [rx, rz, center] = sample(headProfile, y);
    const wave = style === 'curly'
      ? 0.005 * sin(10 * angle + 19 * t) + 0.004 * cos(16 * angle - 27 * t)
      : style === 'beanie' ? 0.0015 * cos(30 * angle) : 0.0016 * sin(10 * angle + t * 8);
    const lowerWidth = style === 'long' ? Math.max(rx, 0.083 * (1 - front) * (1 - t)) : rx;
    const longBack = style === 'long' ? -0.067 * (1 - front) ** 1.7 * (1 - t) : 0;
    const pad = (lift + wave) * cos(t * Math.PI / 2);
    return [(lowerWidth + pad) * sin(angle), y + lift * t ** 2, center + (rz + pad) * cos(angle) + longBack];
  }, [rows - 1]);
}
const hairStyles = ['buzz', 'short', 'bun', 'long', 'beanie', 'curly'];
const hair = Object.fromEntries(hairStyles.map((style) => [style, [hairShell(style, true), hairShell(style, false)]]));
const beanieCuff = rings(5, 32, (row, angle) => {
  const t = row / 4;
  const y = 0.1575 + 0.025 * Math.max(0, cos(angle)) + 0.023 * t;
  const [rx, rz, center] = sample(headProfile, y);
  const pad = 0.013 + sin(Math.PI * t) * 0.006;
  return [(rx + pad) * sin(angle), y, center + (rz + pad) * cos(angle)];
});

const trousers = [
  [-0.851, 0.04, 0.038, -0.005], [-0.814, 0.046, 0.048, -0.004], [-0.764, 0.048, 0.048, -0.006],
  [-0.659, 0.052, 0.055, -0.012], [-0.572, 0.057, 0.057, -0.013], [-0.505, 0.058, 0.057, -0.004],
  [-0.45, 0.06, 0.058, 0.006], [-0.401, 0.063, 0.064, 0.005], [-0.335, 0.065, 0.062],
  [-0.251, 0.073, 0.072, -0.006], [-0.131, 0.084, 0.088, -0.008], [-0.022, 0.091, 0.096],
  [0.049, 0.078, 0.079], [0.079, 0.022, 0.024],
];
const pantsFull = loft(trousers, 16, ([x, y, z], angle) => {
  const fabric = (0.0024 * sin(23 * y + 5 * angle) + 0.0021 * cos(29 * y - 3 * angle));
  return [x + fabric * sin(angle), y, z + fabric * cos(angle)];
});
const pantsLow = loft(trousers.filter((_, i) => i % 2 === 0 || i === trousers.length - 1), 7);
const sleeveProfile = [
  [-0.516, 0.033, 0.031], [-0.487, 0.037, 0.034], [-0.456, 0.041, 0.04],
  [-0.412, 0.043, 0.047, 0.008], [-0.362, 0.045, 0.051, 0.009], [-0.324, 0.046, 0.049, 0.002],
  [-0.281, 0.045, 0.048], [-0.241, 0.048, 0.051, -0.005], [-0.181, 0.052, 0.052, -0.003],
  [-0.104, 0.058, 0.058], [-0.035, 0.064, 0.074], [0.014, 0.057, 0.071], [0.038, 0.044, 0.055],
  [0.058, 0.024, 0.039], [0.063, 0.002, 0.002],
];
const sleeve = (side, detail) => loft(detail ? sleeveProfile : sleeveProfile.filter((_, i) => i % 2 === 0), detail ? 14 : 7, ([x, y, z], angle) => {
  const shoulder = THREE.MathUtils.smoothstep(y, -0.057, 0.062);
  const fabric = detail ? sin(57 * y + 4 * angle) * 0.0023 : 0;
  return [x - side * shoulder * 0.071 + fabric * sin(angle), y, z + fabric * cos(angle)];
});
const sleeves = [1, -1].map((side) => [sleeve(side, true), sleeve(side, false)]);
const cuff = loft([[-0.248, 0.028, 0.026], [-0.244, 0.034, 0.033], [-0.22, 0.036, 0.035], [-0.21, 0.034, 0.033]], 14);
const hand = loft([
  [-0.324, 0.005, 0.006, 0.02], [-0.31, 0.022, 0.017, 0.015], [-0.284, 0.032, 0.021, 0.012],
  [-0.252, 0.029, 0.022, 0.005], [-0.229, 0.024, 0.021, 0.001],
], 14);
const handLow = loft([[-0.314, 0.011, 0.012, 0.014], [-0.291, 0.031, 0.022, 0.009], [-0.237, 0.024, 0.024]], 7);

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
const upperShoe = shoe(shoeUpper, 18), upperShoeLow = shoe(shoeUpper.filter((_, i) => i % 2 === 0 || i === shoeUpper.length - 1), 8);
const outsole = shoe(shoeSole, 16, 0.45), outsoleLow = shoe(shoeSole.filter((_, i) => i % 2 === 0 || i === 7), 8, 0.45);
const laces = [0.032, 0.046, 0.059, 0.072].map((z) => {
  const [, ry, center] = sample(shoeUpper, z);
  return piping([[-0.022, ry * 0.9 - center + 0.003, z], [0, ry - center + 0.002, z + 0.002],
    [0.022, ry * 0.9 - center + 0.003, z + 0.006]], 0.0017, 4);
});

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
  const shadowSkin = scaledColor(skin, 0.61);
  const lip = skin.clone().multiply(new THREE.Color(0.89, 0.54, 0.53));
  const darkCloth = scaledColor(top, 0.81);
  const facialFeatures = detail ? [
    part(lipLine, scaledColor(lip, 0.77)),
    ball(sphere, lip, 0, 0.0955, faceFront(0, 0.0955) + 0.0007, 0.019, 0.0031, 0.0027),
  ] : [];
  if (detail) {
    for (const [i, side] of [-1, 1].entries()) {
      const x = side * 0.037, y = 0.163, z = faceFront(x, y), tilt = side * -0.38;
      facialFeatures.push(
        ball(sphere, '#c3bdb4', x, y, z + 0.003, 0.013, 0.0045, 0.006, 0, tilt),
        ball(sphereLow, '#494940', x, y, z + 0.0081, 0.0042, 0.0042, 0.0017),
        ball(sphereLow, '#202024', x, y, z + 0.0095, 0.0024, 0.0024, 0.0009),
        ball(sphereLow, '#c7c5bd', x - 0.0014, y + 0.0017, z + 0.0101, 0.001, 0.001, 0.0006),
        part(eyeTrim[i].lash, scaledColor(skin, 0.43)),
        part(eyeTrim[i].brow, scaledColor(hairColor, 0.74)),
        ball(sphereLow, shadowSkin, side * 0.0105, 0.121, faceFront(side * 0.0105, 0.121) + 0.0002, 0.0053, 0.0022, 0.0014, side * 0.23),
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
  if (style === 'beanie' && detail) head.push(part(beanieCuff, scaledColor(capColor, 0.86)));
  if (style === 'curly') {
    for (let i = 0; i < 11; i++) {
      const angle = 2.4 * i;
      const radius = 0.048 + (i % 3) * 0.012;
      head.push(ball(sphereLow, scaledColor(hairColor, 0.95 + (i % 4) * 0.038),
        radius * sin(angle), 0.234 + 0.012 * sin(1.9 * i), radius * cos(angle) - 0.018,
        0.026, 0.026 + (i % 3) * 0.004, 0.026));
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
    torso, head, hips: [part(detail ? hipsFull : hipsLow, trousersColor)],
    thigh: [part(detail ? pantsFull : pantsLow, trousersColor)],
    foot: [
      part(detail ? upperShoe : upperShoeLow, look.shoes), part(detail ? outsole : outsoleLow, '#c1c0b8'),
      ...(detail ? laces.map((geo) => part(geo, '#e2dfd4')) : []),
    ],
    upper: (side) => [part(sleeves[side === 1 ? 0 : 1][detail ? 0 : 1], top)],
    fore: (side) => detail ? [
      part(cuff, darkCloth), part(hand, skin),
      ball(sphere, skin, side * -0.027, -0.266, 0.023, 0.011, 0.025, 0.012, side * -0.45),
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
    const { position: srcPosition, normal: srcNormal } = part.geo.attributes;
    const tint = part.color instanceof THREE.Color ? part.color : new THREE.Color(part.color);
    normalMatrix.getNormalMatrix(part.m);
    for (let i = 0; i < srcPosition.count; i++) {
      const offset = (start + i) * 3;
      vertex.fromBufferAttribute(srcPosition, i).applyMatrix4(part.m).toArray(position, offset);
      direction.fromBufferAttribute(srcNormal, i).applyNormalMatrix(normalMatrix).toArray(normal, offset);
      tint.toArray(color, offset);
      if (skinned) {
        const slot = (start + i) * 4;
        const y = srcPosition.getY(i);
        const bend = part.joint ? 1 - THREE.MathUtils.smoothstep(y, part.joint.y - part.joint.width, part.joint.y + part.joint.width) : 0;
        const shoulder = part.shoulder === null ? 0 : THREE.MathUtils.smoothstep(y, -0.04, 0.056);
        skinIndex[slot] = part.bone;
        skinWeight[slot] = 1 - bend - shoulder;
        if (bend > 0) {
          skinIndex[slot + 1] = part.joint.bone;
          skinWeight[slot + 1] = bend;
        }
        if (shoulder > 0) {
          skinIndex[slot + 1] = part.shoulder;
          skinWeight[slot + 1] = shoulder;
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
