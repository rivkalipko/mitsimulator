// People, Tim the Beaver, bikes, and the crowd of students that walk the footpaths.
import * as THREE from 'three';
import { hash1 } from './world.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));

export const personMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });

function mergeColored(parts) {
  let total = 0;
  const prepared = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    g.applyMatrix4(p.m); total += g.attributes.position.count;
    return [g, p.color instanceof THREE.Color ? p.color : new THREE.Color(p.color)];
  });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const [g, c] of prepared) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < n; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
    o += n; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 14, 10),
  hemi: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
  hemiLow: new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.45),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  rbox: new RoundedBoxGeometry(1, 1, 1, 3, 0.18),
  leg: (() => { const g = new THREE.CapsuleGeometry(0.074, 0.72, 4, 10); g.translate(0, -0.43, 0); return g; })(),
  arm: (() => { const g = new THREE.CapsuleGeometry(0.058, 0.44, 4, 10); g.translate(0, -0.27, 0); return g; })(),
  hood: (() => { const g = new THREE.TorusGeometry(0.135, 0.05, 8, 18); g.rotateX(Math.PI / 2); return g; })(),
};

export const LOOK_OPTIONS = {
  skin: ['#f3d6c1', '#e4b994', '#c99266', '#a06a43', '#76492c', '#4d301f'],
  hoodie: ['#a31f34', '#8a8b8c', '#1f2a44', '#2f5d50', '#e7e2d6', '#232427', '#d27a2c', '#5b4290', '#3f7bb6'],
  pants: ['#2b3242', '#1c1d20', '#6d665a', '#4b5a3f', '#8a8f96', '#5a3a2e'],
  hair: ['#1b1613', '#3b2618', '#6b4423', '#b5874e', '#dcc28c', '#8c2f1e', '#d2d2d2', '#2f3d6b'],
  hairStyle: ['short', 'long', 'bun', 'beanie', 'buzz', 'curly'],
  chest: ['6-3', '18', '8', '2', '6-14', '20', '15', '10', 'IHTFP', '∑', ''],
};

export function randomLook(seed) {
  const pick = (arr, k) => arr[Math.floor(hash1(seed * 13.7 + k) * arr.length)];
  return {
    skin: pick(LOOK_OPTIONS.skin, 1), hoodie: pick(LOOK_OPTIONS.hoodie, 2), pants: pick(LOOK_OPTIONS.pants, 3),
    hair: pick(LOOK_OPTIONS.hair, 4), hairStyle: pick(LOOK_OPTIONS.hairStyle, 5), backpack: hash1(seed * 3.3) < 0.7,
    shoes: hash1(seed * 5.1) < 0.5 ? '#eeeeea' : '#2a2b2e', chest: '',
  };
}

function chestTexture(text, hoodie) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  const dark = new THREE.Color(hoodie).getHSL({}).l < 0.55;
  g.fillStyle = dark ? '#f4f0e6' : '#1d1f24';
  g.font = `700 ${text.length > 4 ? 64 : 92}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// A person, rigged like a simple skeleton so the gait can be animated joint by joint.
// root (at the feet, faces +z) > rig > hips > { thighL > shinL > footL, thighR > ..., torso > { head, upperArmL > forearmL, ... } }
const THIGH = 0.44, SHIN = 0.43, SOLE = 0.075, HIP_Y = 0.95, UPPER = 0.28, FORE = 0.3;
const LIMB = {
  thigh: (() => { const g = new THREE.CapsuleGeometry(0.083, THIGH - 0.12, 4, 12); g.translate(0, -THIGH / 2, 0); return g; })(),
  shin: (() => { const g = new THREE.CapsuleGeometry(0.066, SHIN - 0.1, 4, 12); g.translate(0, -SHIN / 2, 0); return g; })(),
  upper: (() => { const g = new THREE.CapsuleGeometry(0.06, UPPER - 0.08, 4, 10); g.translate(0, -UPPER / 2 + 0.02, 0); return g; })(),
  fore: (() => { const g = new THREE.CapsuleGeometry(0.052, FORE - 0.14, 4, 10); g.translate(0, -FORE / 2 + 0.03, 0); return g; })(),
};
// all rigid parts are bound to bones of one SkinnedMesh, so a person is a single draw call however many joints it has
function mergeSkinned(parts) {
  const geo = mergeColored(parts.map((p) => ({ geo: p.geo, m: p.m, color: p.color })));
  const n = geo.attributes.position.count; const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  let o = 0;
  for (const p of parts) { const c = (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count); for (let i = 0; i < c; i++) { si[(o + i) * 4] = p.bone; sw[(o + i) * 4] = 1; } o += c; }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  return geo;
}
const PHONE_G = new THREE.BoxGeometry(0.072, 0.145, 0.011);
const phoneMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.35, metalness: 0.4 });
const screenMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, emissive: 0x9ec4ff, emissiveIntensity: 0.9, roughness: 0.2 });
const SCREEN_G = new THREE.PlaneGeometry(0.064, 0.13);
export const personSkinMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.78, sheen: 0.7, sheenRoughness: 0.55, sheenColor: new THREE.Color(0.55, 0.55, 0.55) });
export function buildPerson(look) {
  const L = { ...randomLook(1), ...look };
  const root = new THREE.Group(); const rig = new THREE.Group(); root.add(rig);
  const bones = [], partsAll = [];
  const skin = L.skin, hood = new THREE.Color(L.hoodie), hoodDark = hood.clone().multiplyScalar(0.8), pants = new THREE.Color(L.pants), pantsDark = pants.clone().multiplyScalar(0.85);
  const mesh = (parts, bone) => { for (const p of parts) partsAll.push({ ...p, boneObj: bone }); return bone; };
  const group = (parent, x, y, z) => { const g = new THREE.Bone(); g.position.set(x, y, z); if (parent !== rig) parent.add(g); bones.push(g); return g; };
  // pelvis
  const hips = group(rig, 0, HIP_Y, 0);
  mesh([{ geo: GEO.rbox, m: M(0, 0.0, 0, 0.36, 0.2, 0.22), color: L.pants }, { geo: GEO.box, m: M(0, 0.09, 0, 0.365, 0.03, 0.225), color: '#2a2724' }], hips);
  // legs: thigh > shin > foot
  const leg = (side) => {
    const thigh = group(hips, side * 0.1, -0.03, 0);
    mesh([{ geo: LIMB.thigh, m: M(0, 0, 0, 1.05, 1, 1.08), color: pants }], thigh);
    const shin = group(thigh, 0, -THIGH, 0);
    mesh([{ geo: LIMB.shin, m: M(0, 0, 0, 1.08, 1, 1.1), color: pants }, { geo: GEO.cyl, m: M(0, -SHIN + 0.1, 0, 0.072, 0.05, 0.072), color: pantsDark }], shin);
    const foot = group(shin, 0, -SHIN, 0);
    mesh([
      { geo: GEO.rbox, m: M(0, -0.035, 0.05, 0.12, 0.085, 0.27), color: L.shoes },
      { geo: GEO.box, m: M(0, -0.072, 0.05, 0.122, 0.02, 0.272), color: '#d9d6cf' },
      { geo: GEO.cyl, m: M(0, 0.02, 0, 0.06, 0.06, 0.06), color: L.shoes },
    ], foot);
    return { thigh, shin, foot };
  };
  const lL = leg(1), lR = leg(-1);
  // torso (pivots at the pelvis), with the chest, hood, pocket, backpack
  const torso = group(hips, 0, 0.04, 0);
  const T = (y) => y - HIP_Y - 0.04;
  const torsoParts = [
    { geo: GEO.rbox, m: M(0, T(1.21), 0, 0.42, 0.58, 0.25), color: hood },
    { geo: GEO.rbox, m: M(0, T(1.06), 0.115, 0.24, 0.11, 0.04), color: hoodDark },
    { geo: GEO.hood, m: M(0, T(1.49), -0.015, 1, 1, 1), color: hoodDark },
    { geo: GEO.box, m: M(0, T(1.43), -0.13, 0.24, 0.12, 0.05), color: hoodDark },
    { geo: GEO.cyl, m: M(0.04, T(1.36), 0.125, 0.006, 0.12, 0.006), color: '#e8e4da' },
    { geo: GEO.cyl, m: M(-0.04, T(1.36), 0.125, 0.006, 0.12, 0.006), color: '#e8e4da' },
    { geo: GEO.sphere, m: M(0.22, T(1.43), 0, 0.075, 0.07, 0.1), color: hood },
    { geo: GEO.sphere, m: M(-0.22, T(1.43), 0, 0.075, 0.07, 0.1), color: hood },
  ];
  if (L.backpack) torsoParts.push({ geo: GEO.rbox, m: M(0, T(1.2), -0.2, 0.31, 0.4, 0.16), color: '#2e3238' }, { geo: GEO.rbox, m: M(0, T(1.07), -0.285, 0.24, 0.13, 0.05), color: '#3a3f46' }, { geo: GEO.box, m: M(0.1, T(1.38), -0.12, 0.04, 0.02, 0.12), color: '#24272c' }, { geo: GEO.box, m: M(-0.1, T(1.38), -0.12, 0.04, 0.02, 0.12), color: '#24272c' });
  const chest = mesh(torsoParts, torso);
  if (L.chest) {
    const tm = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshStandardMaterial({ map: chestTexture(L.chest, L.hoodie), transparent: true, roughness: 0.8 }));
    tm.position.set(0, T(1.29), 0.127); torso.add(tm);
  }
  // head on the neck
  const head = group(torso, 0, T(1.52), 0);
  const H = (y) => y - 1.52;
  const headParts = [
    { geo: GEO.cyl, m: M(0, H(1.55), 0, 0.055, 0.1, 0.055), color: skin },
    { geo: GEO.sphere, m: M(0, H(1.665), 0, 0.122, 0.138, 0.128), color: skin },
    { geo: GEO.sphere, m: M(0.118, H(1.665), -0.005, 0.025, 0.035, 0.018), color: skin },
    { geo: GEO.sphere, m: M(-0.118, H(1.665), -0.005, 0.025, 0.035, 0.018), color: skin },
    { geo: GEO.sphere, m: M(0, H(1.645), 0.125, 0.018, 0.022, 0.02), color: skin },
    { geo: GEO.sphere, m: M(0.045, H(1.69), 0.112, 0.016, 0.019, 0.01), color: '#17181b' },
    { geo: GEO.sphere, m: M(-0.045, H(1.69), 0.112, 0.016, 0.019, 0.01), color: '#17181b' },
    { geo: GEO.box, m: M(0.045, H(1.718), 0.115, 0.035, 0.007, 0.006), color: L.hair },
    { geo: GEO.box, m: M(-0.045, H(1.718), 0.115, 0.035, 0.007, 0.006), color: L.hair },
    { geo: GEO.box, m: M(0, H(1.6), 0.118, 0.05, 0.008, 0.006), color: '#7a3b33' },
  ];
  const hs = L.hairStyle;
  if (hs === 'beanie') {
    const bc = L.hoodie === '#a31f34' ? '#e2ddd0' : '#a31f34';
    headParts.push({ geo: GEO.hemi, m: M(0, H(1.69), -0.005, 0.138, 0.15, 0.138), color: bc }, { geo: GEO.sphere, m: M(0, H(1.84), -0.01, 0.04, 0.04, 0.04), color: '#f2efe6' });
  } else if (hs === 'buzz') headParts.push({ geo: GEO.hemiLow, m: M(0, H(1.675), -0.006, 0.13, 0.14, 0.13), color: L.hair });
  else if (hs === 'curly') headParts.push({ geo: GEO.sphere, m: M(0, H(1.72), -0.02, 0.16, 0.13, 0.16), color: L.hair });
  else {
    headParts.push({ geo: GEO.hemi, m: M(0, H(1.675), -0.012, 0.135, 0.145, 0.135), color: L.hair });
    if (hs === 'long') headParts.push({ geo: GEO.box, m: M(0, H(1.56), -0.095, 0.25, 0.28, 0.07), color: L.hair });
    if (hs === 'bun') headParts.push({ geo: GEO.sphere, m: M(0, H(1.79), -0.07, 0.065, 0.06, 0.065), color: L.hair });
  }
  mesh(headParts, head);
  // arms: upper arm > forearm (with cuff and hand)
  const arm = (side) => {
    const upper = group(torso, side * 0.255, T(1.43), 0);
    mesh([{ geo: LIMB.upper, m: M(0, 0, 0, 1.1, 1, 1.1), color: hood }], upper);
    const fore = group(upper, 0, -UPPER, 0);
    mesh([
      { geo: LIMB.fore, m: M(0, 0, 0, 1.08, 1, 1.08), color: hood },
      { geo: GEO.cyl, m: M(0, -FORE + 0.08, 0, 0.058, 0.05, 0.058), color: hoodDark },
      { geo: GEO.sphere, m: M(0, -FORE + 0.02, 0.006, 0.048, 0.064, 0.04), color: skin },
      { geo: GEO.sphere, m: M(side * -0.03, -FORE + 0.045, 0.03, 0.018, 0.035, 0.018, 0.3, 0, 0), color: skin },
    ], fore);
    return { upper, fore };
  };
  const aL = arm(1), aR = arm(-1);
  // a phone in the right hand, shown while the person is reading it (screen faces the palm side / the face)
  const phone = new THREE.Group(); phone.position.set(-0.01, -FORE, 0.05); phone.rotation.set(-0.15, 0.6, 0);
  phone.add(new THREE.Mesh(PHONE_G, phoneMat)); const scr = new THREE.Mesh(SCREEN_G, screenMat); scr.position.z = 0.0062; phone.add(scr);
  phone.visible = false; aR.fore.add(phone);
  // bind: rest-pose world matrices of the bones place every part
  rig.add(hips); rig.updateMatrixWorld(true);
  const skinParts = partsAll.map((p) => ({ geo: p.geo, color: p.color, bone: bones.indexOf(p.boneObj), m: p.boneObj.matrixWorld.clone().multiply(p.m) }));
  const skinned = new THREE.SkinnedMesh(mergeSkinned(skinParts), personSkinMat); skinned.castShadow = true; skinned.frustumCulled = false;
  rig.remove(hips); skinned.add(hips); rig.add(skinned); skinned.bind(new THREE.Skeleton(bones));
  // low-detail stand-in for distant crowds: one static merged mesh in a neutral standing pose
  const low = new THREE.Mesh(mergeColored([
    ...torsoParts.map((p) => ({ ...p, m: new THREE.Matrix4().makeTranslation(0, HIP_Y + 0.04, 0).multiply(p.m) })),
    ...headParts.map((p) => ({ ...p, m: new THREE.Matrix4().makeTranslation(0, 1.52, 0).multiply(p.m) })),
    { geo: GEO.rbox, m: M(0, HIP_Y, 0, 0.36, 0.2, 0.22), color: L.pants },
    { geo: GEO.leg, m: M(0.1, 0.92, 0, 1.05, 1, 1.1), color: L.pants }, { geo: GEO.leg, m: M(-0.1, 0.92, 0, 1.05, 1, 1.1), color: L.pants },
    { geo: GEO.arm, m: M(0.27, 1.44, 0, 1.15, 1, 1.15), color: hood }, { geo: GEO.arm, m: M(-0.27, 1.44, 0, 1.15, 1, 1.15), color: hood },
  ]), personMat);
  low.castShadow = true; low.visible = false; root.add(low);
  const legL = lL.thigh, legR = lR.thigh, armL = aL.upper, armR = aR.upper;
  return { phone, root, rig, body: skinned, hips, torso, chest, head, lL, lR, aL, aR, legL, legR, armL, armR, low, look: L, phase: Math.random() * 6, t: Math.random() * 10, pose: null };
}

export function disposePerson(p) {
  p.root.traverse((o) => { if (o.material === phoneMat || o.material === screenMat) return; if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== personMat && o.material !== personSkinMat) { o.material.map?.dispose(); o.material.dispose(); } });
}

// ---------------------------------------------------------------- animation
const TAU2 = Math.PI * 2;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const POSE_KEYS = ['hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR', 'hipLz', 'hipRz', 'armL', 'armR', 'armLz', 'armRz', 'elbowL', 'elbowR',
  'pelvisYaw', 'pelvisRoll', 'pelvisX', 'pelvisY', 'pelvisZ', 'torsoPitch', 'torsoYaw', 'torsoRoll', 'headPitch', 'headYaw', 'breath'];
// two-bone IK in a plane: from the joint, reach (dz forward, dy up); returns [first bone forward angle, joint flex]
function ik2(dz, dy, a, b, bendBack) {
  let d = Math.hypot(dz, dy); d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, d));
  const t = Math.atan2(dz, -dy);
  const A = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  const Cc = Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - d * d) / (2 * a * b))));
  return bendBack ? [t - A, Math.PI - Cc] : [t + A, Math.PI - Cc];
}
// vertical reach of a leg from the hip joint to the lowest point of its sole
function legDrop(hip, knee, pitch) {
  return THIGH * Math.cos(hip) + SHIN * Math.cos(hip - knee) + SOLE * Math.cos(pitch) + (pitch > 0 ? 0.17 * Math.sin(pitch) : 0.07 * Math.sin(-pitch));
}

// Pose a person. Ride takes the crank angle in radians, and sit takes a bench pose variant.
export function animatePerson(p, dt, state) {
  const { speed = 0, mode = 'walk' } = state;
  p.t += dt;
  const P = {}; for (const k of POSE_KEYS) P[k] = 0;
  P.pelvisY = HIP_Y;
  const run = sstep(3.4, 5.6, speed), act = mode === 'walk' || mode === 'idle' ? Math.min(1, speed / 1.1) : 0;
  const readingPhone = (mode === 'sit' && state.variant === 'phone') || ((mode === 'walk' || mode === 'idle') && state.phone && run < 0.3);
  if (mode === 'walk' || mode === 'idle') {
    // gait: one phase cycle = one stride (two steps); stride length grows with speed so feet don't skate
    const stride = mix(1.22 + 0.13 * speed, 1.9 + 0.22 * speed, run);
    if (speed > 0.05) p.phase += dt * TAU2 * speed / stride;
    const legPose = (phi) => {
      const s = Math.sin(phi), c = Math.cos(phi); const ph = ((phi % TAU2) + TAU2) % TAU2;
      const hip = s * mix(0.36, 0.56, run) * act + (run * 0.1 * act);
      const swing = Math.max(0, c);
      let knee = mix(0.06, 0.2, run) + mix(0.95, 1.85, run) * Math.pow(swing, 1.5);
      if (ph > Math.PI / 2 && ph < Math.PI) knee += mix(0.16, 0.42, run) * Math.sin(2 * (ph - Math.PI / 2));
      knee *= act;
      let pitch;
      if (c <= 0) pitch = 0.55 * sstep(1.12 * Math.PI, 1.5 * Math.PI, ph) - 0.16 * (1 - sstep(Math.PI / 2, 0.62 * Math.PI, ph));
      else { const u = ph >= 1.5 * Math.PI ? (ph - 1.5 * Math.PI) / Math.PI : (ph + 0.5 * Math.PI) / Math.PI; pitch = mix(0.55, -0.16, sstep(0, 0.85, u)); }
      pitch *= act;
      return { hip, knee, pitch };
    };
    const A = legPose(p.phase), B = legPose(p.phase + Math.PI);
    P.hipL = A.hip; P.kneeL = A.knee; P.ankleL = A.pitch; P.hipR = B.hip; P.kneeR = B.knee; P.ankleR = B.pitch;
    const s = Math.sin(p.phase), c = Math.cos(p.phase);
    // the stance leg holds the pelvis up: the pelvis rides at the height of the longer leg (natural vertical bob)
    // running has a flight phase: the pelvis doesn't sink with the split stride, it bounces between footfalls
    P.pelvisY = Math.max(Math.max(legDrop(A.hip, A.knee, A.pitch), legDrop(B.hip, B.knee, B.pitch)) + 0.03, run * act * (HIP_Y - 0.07)) + run * act * 0.055 * Math.max(0, Math.sin(2 * p.phase - 0.5));
    P.pelvisYaw = 0.13 * s * act * (1 - 0.4 * run); P.pelvisRoll = 0.045 * c * act * (1 - run); P.pelvisX = -0.028 * c * act * (1 - run);
    P.torsoYaw = -0.2 * s * act; P.torsoPitch = 0.04 + 0.03 * act + 0.15 * run * act; P.torsoRoll = -0.02 * c * act;
    P.headPitch = -P.torsoPitch * 0.8; P.headYaw = -P.torsoYaw * 0.5;
    // arms swing against the legs; elbows fold when running
    P.armL = -0.62 * s * act * (1 + 0.35 * run); P.armR = 0.62 * s * act * (1 + 0.35 * run);
    P.armLz = 0.07 + 0.05 * run; P.armRz = -0.07 - 0.05 * run;
    P.elbowL = 0.2 + 1.25 * run * act + 0.25 * Math.max(0, -s) * act; P.elbowR = 0.2 + 1.25 * run * act + 0.25 * Math.max(0, s) * act;
    // reading a phone while walking or standing: right forearm up, head down
    if (readingPhone) { P.armR = 0.45; P.armRz = -0.12; P.elbowR = 1.95; P.headPitch += 0.38; P.headYaw *= 0.3; P.armL *= 0.8; }
    // standing still: breathe, shift weight, glance around
    const still = 1 - act;
    if (still > 0) {
      const t = p.t;
      P.pelvisX += 0.022 * Math.sin(t * 0.55) * still; P.pelvisRoll += 0.03 * Math.sin(t * 0.55) * still;
      P.hipLz = 0.03 * still; P.hipRz = -0.03 * still; P.kneeL += 0.06 * Math.max(0, -Math.sin(t * 0.55)) * still; P.kneeR += 0.06 * Math.max(0, Math.sin(t * 0.55)) * still;
      P.headYaw += 0.35 * Math.sin(t * 0.21) * Math.sin(t * 0.13) * still; P.headPitch += 0.04 * Math.sin(t * 0.37) * still;
      P.armL += 0.03 * Math.sin(t * 0.9) * still; P.armR -= 0.03 * Math.sin(t * 0.9) * still;
      P.elbowL += 0.12 * still; P.elbowR += 0.12 * still;
      P.breath = Math.sin(t * 1.7) * still;
    }
  } else if (mode === 'air') {
    P.hipL = 0.75; P.kneeL = 1.25; P.ankleL = -0.2; P.hipR = -0.1; P.kneeR = 0.7; P.ankleR = 0.3;
    P.armL = 0.9; P.armR = 0.4; P.armLz = 0.55; P.armRz = -0.55; P.elbowL = 0.6; P.elbowR = 0.5; P.torsoPitch = 0.08; P.headPitch = -0.1;
  } else if (mode === 'glide') {
    P.hipL = -0.15; P.hipR = -0.1; P.kneeL = 0.3; P.kneeR = 0.4; P.ankleL = 0.5; P.ankleR = 0.5;
    P.armLz = 1.45; P.armRz = -1.45; P.torsoPitch = 0.3; P.headPitch = -0.35;
  } else if (mode === 'climb') {
    p.phase += dt * 6.5; const s = Math.sin(p.phase);
    P.armL = 2.65 + 0.45 * s; P.armR = 2.65 - 0.45 * s; P.elbowL = 0.5 - 0.4 * s; P.elbowR = 0.5 + 0.4 * s; P.armLz = 0.25; P.armRz = -0.25;
    P.hipL = 0.6 + 0.5 * s; P.hipR = 0.6 - 0.5 * s; P.kneeL = 1.1 + 0.6 * s; P.kneeR = 1.1 - 0.6 * s; P.ankleL = -0.2; P.ankleR = -0.2;
    P.torsoPitch = -0.06; P.headPitch = -0.35;
  } else if (mode === 'swim') {
    p.phase += dt * 3.2; const ph = p.phase;
    P.torsoPitch = 1.25; P.headPitch = -0.7; P.pelvisY = HIP_Y;
    // freestyle: each arm windmills, half a cycle apart; flutter kick
    P.armL = -ph % TAU2 - Math.PI * 0.1; P.armR = (-(ph + Math.PI) % TAU2) - Math.PI * 0.1;
    P.elbowL = 0.4 + 0.4 * Math.max(0, Math.sin(ph)); P.elbowR = 0.4 + 0.4 * Math.max(0, Math.sin(ph + Math.PI));
    P.hipL = -1.2 + 0.25 * Math.sin(ph * 3); P.hipR = -1.2 - 0.25 * Math.sin(ph * 3); P.kneeL = 0.25; P.kneeR = 0.25; P.ankleL = 0.9; P.ankleR = 0.9;
    P.torsoRoll = 0.25 * Math.sin(ph);
  } else if (mode === 'ride') {
    // seated on the saddle, feet on the pedals and hands on the grips (bike geometry from buildBike, in person space)
    const crank = state.crank || 0, lean = 0.5;
    P.pelvisY = BIKE.saddleY + 0.04; P.pelvisZ = BIKE.saddleZ;
    P.torsoPitch = lean; P.headPitch = -lean * 0.8; P.headYaw = (state.steer || 0) * 0.6;
    const hipY = P.pelvisY - 0.03, hipZ = P.pelvisZ;
    const legIK = (ang) => {
      const py = BIKE.bbY - Math.cos(ang) * BIKE.crankR, pz = BIKE.bbZ + Math.sin(ang) * BIKE.crankR;
      const ty = py + 0.085, tz = pz - 0.06;
      const [h, k] = ik2(tz - hipZ, ty - hipY, THIGH, SHIN, false);
      const pitch = 0.2 + 0.25 * Math.sin(ang);
      return { hip: h, knee: k, ankle: pitch + h - k };
    };
    const lA = legIK(crank), rA = legIK(crank + Math.PI);
    P.hipL = lA.hip; P.kneeL = lA.knee; P.ankleL = lA.ankle; P.hipR = rA.hip; P.kneeR = rA.knee; P.ankleR = rA.ankle;
    P.hipLz = 0.04; P.hipRz = -0.04;
    // arms: target grips expressed in the leaning torso's frame
    const shY = 0.43, gy = BIKE.barY - (P.pelvisY + 0.04), gz = BIKE.barZ - P.pelvisZ;
    const cy = gy * Math.cos(lean) + gz * Math.sin(lean), cz = -gy * Math.sin(lean) + gz * Math.cos(lean);
    const [sh, el] = ik2(cz, cy - shY, UPPER, FORE + 0.04, true);
    P.armL = sh; P.armR = sh; P.elbowL = el; P.elbowR = el; P.armLz = -0.02; P.armRz = 0.02;
    p.phase = crank * 1;
  } else if (mode === 'sit') {
    // on a bench: seat top ~0.48 m; thighs forward, shins down; idle fidgets; on the phone or leaning back
    p.phase += dt; const t = p.t;
    P.pelvisY = 0.6; P.pelvisZ = -0.02; P.hipL = 1.5; P.hipR = 1.45 + 0.06 * Math.sin(t * 0.3); P.kneeL = 1.45; P.kneeR = 1.35 + 0.1 * Math.sin(t * 0.3);
    P.ankleL = 0.05; P.ankleR = 0.05; P.hipLz = 0.08; P.hipRz = -0.1; P.breath = Math.sin(t * 1.6);
    if (readingPhone) { P.torsoPitch = 0.18; P.headPitch = 0.45; P.armL = 0.55; P.armR = 0.55; P.elbowL = 1.75; P.elbowR = 1.8; P.armLz = 0.12; P.armRz = -0.12; }
    else { P.torsoPitch = -0.12; P.headPitch = -0.05 + 0.05 * Math.sin(t * 0.4); P.headYaw = 0.4 * Math.sin(t * 0.17); P.armL = 0.35; P.armR = 0.3; P.elbowL = 0.9; P.elbowR = 0.95; P.armLz = 0.2; P.armRz = -0.2; }
  } else if (mode === 'wave') {
    p.phase += dt * 3;
    P.armR = 0.25; P.armRz = -2.55; P.elbowR = 0.55 + 0.35 * Math.sin(p.t * 9);
    P.armL = 0.05; P.armLz = 0.07; P.elbowL = 0.2; P.headYaw = 0.1; P.torsoRoll = 0.03;
  }
  // blend toward the target pose (fast enough that cycles keep their shape, slow enough to smooth mode changes)
  const k = Math.min(1, dt * (mode === 'ride' ? 30 : 16));
  if (!p.pose) { p.pose = { ...P }; } else for (const key of POSE_KEYS) p.pose[key] += (P[key] - p.pose[key]) * k;
  const Q = p.pose;
  p.hips.position.set(Q.pelvisX, Q.pelvisY, Q.pelvisZ); p.hips.rotation.set(0, Q.pelvisYaw, Q.pelvisRoll);
  p.torso.rotation.set(Q.torsoPitch - 0.012 * Q.breath, Q.torsoYaw - Q.pelvisYaw * 0.3, Q.torsoRoll);
  p.head.rotation.set(Q.headPitch, Q.headYaw, 0);
  p.lL.thigh.rotation.set(-Q.hipL, 0, Q.hipLz); p.lL.shin.rotation.x = Q.kneeL; p.lL.foot.rotation.x = Q.ankleL + Q.hipL - Q.kneeL;
  p.lR.thigh.rotation.set(-Q.hipR, 0, Q.hipRz); p.lR.shin.rotation.x = Q.kneeR; p.lR.foot.rotation.x = Q.ankleR + Q.hipR - Q.kneeR;
  if (mode === 'ride' || mode === 'climb' || mode === 'air' || mode === 'glide' || mode === 'swim' || mode === 'sit') {
    p.lL.foot.rotation.x = Q.ankleL; p.lR.foot.rotation.x = Q.ankleR;
  }
  p.aL.upper.rotation.set(-Q.armL, 0, Q.armLz); p.aL.fore.rotation.x = -Q.elbowL;
  p.aR.upper.rotation.set(-Q.armR, 0, Q.armRz); p.aR.fore.rotation.x = -Q.elbowR;
  p.rig.position.y = 0;
  p.phone.visible = !!readingPhone;
}

// ------------------------------------------------------------------ Tim the Beaver
export function buildBeaver() {
  const root = new THREE.Group(); const rig = new THREE.Group(); root.add(rig);
  const fur = '#6a4428', furLight = '#9a6b45', sweater = '#a31f34';
  const body = mergeColored([
    { geo: GEO.sphere, m: M(0, 0.95, 0, 0.42, 0.55, 0.38), color: fur },
    { geo: GEO.sphere, m: M(0, 1.0, 0.05, 0.43, 0.36, 0.37), color: sweater },
    { geo: GEO.box, m: M(0, 1.02, 0.36, 0.22, 0.18, 0.02), color: '#f1ece0' },
    { geo: GEO.sphere, m: M(0, 1.66, 0.02, 0.34, 0.32, 0.32), color: fur },
    { geo: GEO.sphere, m: M(0, 1.56, 0.25, 0.2, 0.15, 0.14), color: furLight },
    { geo: GEO.sphere, m: M(0, 1.62, 0.37, 0.07, 0.05, 0.05), color: '#231712' },
    { geo: GEO.box, m: M(0.025, 1.46, 0.34, 0.04, 0.07, 0.02), color: '#fbf7ea' },
    { geo: GEO.box, m: M(-0.025, 1.46, 0.34, 0.04, 0.07, 0.02), color: '#fbf7ea' },
    { geo: GEO.sphere, m: M(0.12, 1.75, 0.27, 0.045, 0.05, 0.03), color: '#141210' },
    { geo: GEO.sphere, m: M(-0.12, 1.75, 0.27, 0.045, 0.05, 0.03), color: '#141210' },
    { geo: GEO.sphere, m: M(0.24, 1.9, -0.02, 0.08, 0.08, 0.05), color: fur },
    { geo: GEO.sphere, m: M(-0.24, 1.9, -0.02, 0.08, 0.08, 0.05), color: fur },
    { geo: GEO.sphere, m: M(0.17, 0.12, 0.08, 0.13, 0.09, 0.2), color: '#3b2717' },
    { geo: GEO.sphere, m: M(-0.17, 0.12, 0.08, 0.13, 0.09, 0.2), color: '#3b2717' },
    { geo: GEO.box, m: M(0.17, 0.38, 0, 0.14, 0.5, 0.16), color: fur },
    { geo: GEO.box, m: M(-0.17, 0.38, 0, 0.14, 0.5, 0.16), color: fur },
    { geo: GEO.sphere, m: M(0.43, 1.05, 0.08, 0.1, 0.25, 0.1, 0, 0, 0.4), color: fur },
    { geo: GEO.sphere, m: M(-0.43, 1.05, 0.08, 0.1, 0.25, 0.1, 0, 0, -0.4), color: fur },
  ]);
  const mesh = new THREE.Mesh(body, personMat); mesh.castShadow = true; rig.add(mesh);
  const tailG = mergeColored([{ geo: GEO.box, m: M(0, 0, -0.32, 0.42, 0.07, 0.64), color: '#2f241c' }]);
  const tail = new THREE.Group(); tail.position.set(0, 0.42, -0.3); const tm = new THREE.Mesh(tailG, personMat); tm.castShadow = true; tail.add(tm); rig.add(tail);
  return { root, rig, tail, phase: 0 };
}

// ------------------------------------------------------------------ bike
// Geometry in bike space (origin on the ground between the wheels, facing +z). The rider's root sits 0.12 m behind
// the bike's, so BIKE holds the rider-space positions the IK in animatePerson reaches for.
const BK = { rear: V(0, 0.34, -0.52), front: V(0, 0.34, 0.55), bb: V(0, 0.3, -0.06), seatTop: V(0, 0.86, -0.24), htTop: V(0, 0.86, 0.4), htBot: V(0, 0.72, 0.44), bar: V(0, 1.0, 0.33), R: 0.346, crank: 0.17 };
export const BIKE = { saddleY: 0.93, saddleZ: -0.25 + 0.12, bbY: BK.bb.y, bbZ: BK.bb.z + 0.12, crankR: BK.crank, barY: BK.bar.y, barZ: BK.bar.z + 0.12 };
const bikeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.45 });
const CYL12 = new THREE.CylinderGeometry(1, 1, 1, 12);
export function buildBike(color = '#a31f34') {
  const root = new THREE.Group();
  const tube = (a, b, r, col) => {
    const d = new THREE.Vector3().subVectors(b, a); const len = d.length();
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(r, len, r));
    return { geo: CYL12, m, color: col };
  };
  const steel = '#c3c8cd', black = '#1d1e21', dark = '#2b2d31';
  const off = (v, x, y = 0, z = 0) => V(v.x + x, v.y + y, v.z + z);
  const frame = [
    tube(BK.bb, BK.seatTop, 0.022, color), tube(BK.seatTop, BK.htTop, 0.02, color), tube(BK.bb, BK.htBot, 0.026, color), tube(BK.htBot, BK.htTop, 0.03, color),
    tube(off(BK.bb, 0.03), off(BK.rear, 0.055), 0.013, color), tube(off(BK.bb, -0.03), off(BK.rear, -0.055), 0.013, color),
    tube(off(BK.seatTop, 0.02, -0.04), off(BK.rear, 0.055), 0.012, color), tube(off(BK.seatTop, -0.02, -0.04), off(BK.rear, -0.055), 0.012, color),
    tube(BK.seatTop, V(0, 0.92, -0.255), 0.014, steel),
    { geo: GEO.rbox, m: M(0, 0.935, -0.27, 0.15, 0.05, 0.2), color: black }, { geo: GEO.rbox, m: M(0, 0.935, -0.15, 0.07, 0.04, 0.12), color: black },
    // rear rack and fender
    { geo: GEO.box, m: M(0, 0.72, -0.5, 0.13, 0.012, 0.34), color: dark }, tube(V(0.06, 0.72, -0.62), off(BK.rear, 0.06), 0.008, dark), tube(V(-0.06, 0.72, -0.62), off(BK.rear, -0.06), 0.008, dark),
    tube(V(0.06, 0.72, -0.36), V(0.03, 0.84, -0.26), 0.007, dark), tube(V(-0.06, 0.72, -0.36), V(-0.03, 0.84, -0.26), 0.007, dark),
    { geo: GEO.box, m: M(0, 0.55, -0.8, 0.05, 0.03, 0.02), color: '#b3261e' },
    // chain and rear cog on the drive (right, -x) side
    { geo: GEO.box, m: M(-0.065, 0.36, -0.29, 0.008, 0.012, 0.47, -0.05, 0, 0), color: '#3a3b3e' }, { geo: GEO.box, m: M(-0.065, 0.26, -0.29, 0.008, 0.012, 0.47, 0.11, 0, 0), color: '#3a3b3e' },
  ];
  const fm = new THREE.Mesh(mergeColored(frame), bikeMat); fm.castShadow = true; root.add(fm);
  const cog = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 16), new THREE.MeshStandardMaterial({ color: 0x9ea3a8, metalness: 0.8, roughness: 0.3 })); cog.rotation.y = Math.PI / 2; cog.position.set(-0.065, BK.rear.y, BK.rear.z); root.add(cog);
  // wheels: tyre, rim, hub and 18 spokes
  const wheelGeo = (() => {
    const tyre = new THREE.TorusGeometry(BK.R - 0.024, 0.024, 10, 36); tyre.rotateY(Math.PI / 2);
    const rim = new THREE.TorusGeometry(BK.R - 0.05, 0.011, 6, 36); rim.rotateY(Math.PI / 2);
    const parts = [{ geo: tyre, m: new THREE.Matrix4(), color: '#1b1c1e' }, { geo: rim, m: new THREE.Matrix4(), color: '#b9bec4' }, { geo: CYL12, m: M(0, 0, 0, 0.022, 0.1, 0.022, 0, 0, Math.PI / 2), color: '#8e9398' }];
    for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, side = k % 2 ? 0.025 : -0.025; parts.push(tube(V(side, 0, 0), V(0, Math.cos(a) * (BK.R - 0.055), Math.sin(a) * (BK.R - 0.055)), 0.0025, '#c9ced3')); }
    return mergeColored(parts);
  })();
  const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.4 });
  const mkWheel = (parent, pos) => { const g = new THREE.Group(); g.position.copy(pos); const w = new THREE.Mesh(wheelGeo, wheelMat); w.castShadow = true; g.add(w); parent.add(g); return g; };
  const rearWheel = mkWheel(root, BK.rear);
  // steering: the fork, front wheel, stem and bars turn about the head-tube axis
  const axis = new THREE.Vector3().subVectors(BK.htTop, BK.front).normalize();
  const pivot = new THREE.Group(); pivot.position.copy(BK.htTop); pivot.quaternion.setFromUnitVectors(V(0, 1, 0), axis); root.add(pivot);
  const steer = new THREE.Group(); pivot.add(steer);
  pivot.updateMatrix(); const inv = pivot.matrix.clone().invert(); const L = (v) => v.clone().applyMatrix4(inv);
  const grips = [V(0.27, BK.bar.y, BK.bar.z), V(-0.27, BK.bar.y, BK.bar.z)];
  const fork = [
    tube(L(off(BK.htBot, 0.045)), L(off(BK.front, 0.045)), 0.013, steel), tube(L(off(BK.htBot, -0.045)), L(off(BK.front, -0.045)), 0.013, steel),
    tube(L(off(BK.htBot, -0.045)), L(off(BK.htBot, 0.045)), 0.016, steel),
    tube(L(BK.htTop), L(V(0, BK.bar.y - 0.02, BK.bar.z + 0.06)), 0.016, steel),
    tube(L(V(-0.3, BK.bar.y, BK.bar.z)), L(V(0.3, BK.bar.y, BK.bar.z)), 0.012, '#2b2d31'),
    tube(L(off(grips[0], -0.05)), L(off(grips[0], 0.05)), 0.019, black), tube(L(off(grips[1], -0.05)), L(off(grips[1], 0.05)), 0.019, black),
    { geo: GEO.sphere, m: new THREE.Matrix4().makeTranslation(L(V(0.17, BK.bar.y + 0.03, BK.bar.z)).x, L(V(0.17, BK.bar.y + 0.03, BK.bar.z)).y, L(V(0.17, BK.bar.y + 0.03, BK.bar.z)).z).multiply(new THREE.Matrix4().makeScale(0.025, 0.02, 0.025)), color: '#d9d4c3' },
  ];
  const forkMesh = new THREE.Mesh(mergeColored(fork), bikeMat); forkMesh.castShadow = true; steer.add(forkMesh);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xfff2cc, emissiveIntensity: 0.4, roughness: 0.2 }));
  lamp.position.copy(L(V(0, 0.84, 0.5))); steer.add(lamp);
  const frontWheel = mkWheel(steer, L(BK.front));
  // cranks: a chainring, two arms and pedals that stay level as the cranks turn
  const crank = new THREE.Group(); crank.position.copy(BK.bb); root.add(crank);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.01, 6, 28), new THREE.MeshStandardMaterial({ color: 0xa9aeb3, metalness: 0.85, roughness: 0.3 })); ring.rotation.y = Math.PI / 2; ring.position.x = -0.065; crank.add(ring);
  const armMat = new THREE.MeshStandardMaterial({ color: 0x9fa4a9, metalness: 0.8, roughness: 0.3 });
  const pedals = [];
  for (const [side, dir] of [[1, -1], [-1, 1]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.022, BK.crank, 0.03), armMat); arm.position.set(side * 0.085, dir * BK.crank / 2, 0); crank.add(arm);
    const pg = new THREE.Group(); pg.position.set(side * 0.085, dir * BK.crank, 0); crank.add(pg);
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.075), new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.6 })); pedal.position.x = side * 0.06; pg.add(pedal); pedals.push(pg);
  }
  // kickstand on the left
  const stand = new THREE.Group(); stand.position.set(0.05, 0.3, -0.2); root.add(stand);
  const sm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.32, 6), armMat); sm.position.y = -0.16; stand.add(sm);
  const bike = {
    root, wheels: [rearWheel, frontWheel], steer, crank: 0, crankGroup: crank, pedals, stand, lamp, x: 0, z: 0, y: 0, heading: 0, roll: 0, steerA: 0, spin: 0,
    // speed (m/s); turnRate (rad/s, + = turning left); riding
    update(dt, { speed = 0, turnRate = 0, riding = false, night = 0 } = {}) {
      this.spin += speed * dt / BK.R;
      for (const w of this.wheels) w.rotation.x = this.spin;
      if (riding) this.crank -= speed * dt / (BK.R * 2.3);
      this.crankGroup.rotation.x = -this.crank; for (const p of this.pedals) p.rotation.x = this.crank;
      const k = Math.min(1, dt * 6);
      const st = riding ? Math.max(-0.55, Math.min(0.55, turnRate * (0.18 + 0.5 / (1 + speed)))) : 0.25;
      this.steerA += (st - this.steerA) * k; this.steer.rotation.y = this.steerA;
      const roll = riding ? Math.max(-0.38, Math.min(0.38, -turnRate * speed * 0.04)) : -0.13;
      this.roll += (roll - this.roll) * Math.min(1, dt * 4);
      this.root.rotation.z = this.roll;
      this.stand.rotation.x += ((riding ? -1.35 : -0.35) - this.stand.rotation.x) * Math.min(1, dt * 8);
      this.stand.rotation.z = riding ? 0 : 0.35;
      this.lamp.material.emissiveIntensity = 0.4 + night * 6;
    },
  };
  return bike;
}

// ------------------------------------------------------------------ cyclists in the bike lanes
export class Cyclists {
  constructor(scene, traffic, count = 14) {
    this.t = traffic; this.list = [];
    const colors = ['#a31f34', '#1f2a44', '#2f5d50', '#d9d6cf', '#232427', '#3f7bb6', '#d27a2c', '#6b6f74'];
    for (let i = 0; i < count; i++) {
      const bike = buildBike(colors[i % colors.length]); const look = randomLook(900 + i); look.backpack = hash1(i * 1.7) < 0.5;
      const rider = buildPerson(look); scene.add(bike.root); scene.add(rider.root);
      const c = { bike, rider, v: 0, vmax: 4.2 + hash1(i * 3.7) * 2.8, heading: 0, prevH: null, tr: 0 };
      this.spawn(c, false); this.list.push(c);
    }
  }
  // cyclists stay within a few hundred metres of the player so there are always some in view
  spawn(c, anywhere) {
    c.road = this.t.pickRoad(!anywhere); const r = this.t.roads[c.road]; c.dir = Math.random() < 0.5 ? 1 : -1;
    // start at the stretch of the road nearest the player, a little up or down the street
    const f = this.t.focus; let bk = 0, bd = Infinity;
    for (let k = 0; k < r.p.length / 2; k++) { const d = Math.hypot(r.p[k * 2] - f.x, r.p[k * 2 + 1] - f.z); if (d < bd) { bd = d; bk = k; } }
    c.t = Math.max(0, Math.min(r.len, r.seg[bk] + (Math.random() - 0.5) * 120)); c.v = c.vmax * 0.7; c.prevH = null;
  }
  pos(c, out) {
    const r = this.t.roads[c.road]; const t = Math.max(0, Math.min(r.len - 1e-3, c.t));
    let i = 0; while (i < r.seg.length - 2 && r.seg[i + 1] < t) i++;
    const f = (t - r.seg[i]) / Math.max(1e-6, r.seg[i + 1] - r.seg[i]);
    const ax = r.p[i * 2], az = r.p[i * 2 + 1], bx = r.p[i * 2 + 2], bz = r.p[i * 2 + 3];
    let dx = (bx - ax) * c.dir, dz = (bz - az) * c.dir; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const lane = Math.max(1.2, r.w / 2 - 0.9); // the bike lane by the curb
    out.x = ax + (bx - ax) * f - dz * lane; out.z = az + (bz - az) * f + dx * lane; out.y = r.y; out.hx = dx; out.hz = dz;
    return out;
  }
  update(dt, player, night) {
    const P = {};
    for (const c of this.list) {
      this.pos(c, P);
      let target = c.vmax; const px = player.x - P.x, pz = player.z - P.z; const ahead = px * P.hx + pz * P.hz, side = Math.abs(px * P.hz - pz * P.hx);
      if (ahead > 0 && ahead < 6 && side < 1.3 && Math.abs(player.y - P.y) < 2) target = 0;
      c.v += (target - c.v) * Math.min(1, dt * (target < c.v ? 3 : 0.7));
      c.t += c.v * dt * c.dir;
      const r = this.t.roads[c.road];
      if (c.t < 0 || c.t > r.len) {
        const ex = c.t > r.len ? r.p[r.p.length - 2] : r.p[0], ez = c.t > r.len ? r.p[r.p.length - 1] : r.p[1];
        const opts = (this.t.ends.get(this.t.key(ex, ez)) || []).filter(([k]) => k !== c.road);
        if (opts.length) { const [k, end] = opts[Math.floor(Math.random() * opts.length)]; c.road = k; c.dir = end === 0 ? 1 : -1; c.t = end === 0 ? 0.01 : this.t.roads[k].len - 0.01; }
        else this.spawn(c, false);
      }
      if (Math.hypot(P.x - player.x, P.z - player.z) > 480) { this.t.focus = { x: player.x, z: player.z }; this.spawn(c, false); }
      this.pos(c, P);
      const h = Math.atan2(P.hx, P.hz);
      c.heading = c.prevH === null ? h : turn(c.heading, h, dt * 4);
      let dh = c.heading - (c.prevH ?? c.heading); while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
      c.tr += (dh / Math.max(dt, 1e-3) - c.tr) * Math.min(1, dt * 6); c.prevH = c.heading;
      const d = Math.hypot(P.x - player.x, P.z - player.z); const vis = d < 170;
      c.bike.root.visible = c.rider.root.visible = vis; if (!vis) continue;
      c.bike.root.position.set(P.x, P.y, P.z); c.bike.root.rotation.y = c.heading;
      c.bike.update(dt, { speed: c.v, turnRate: c.tr, riding: true, night });
      c.rider.root.position.set(P.x - Math.sin(c.heading) * 0.12, P.y, P.z - Math.cos(c.heading) * 0.12); c.rider.root.rotation.set(0, c.heading, c.bike.roll);
      c.rider.low.visible = false; c.rider.rig.visible = true;
      if (d < 80) animatePerson(c.rider, dt, { mode: 'ride', crank: c.bike.crank, speed: c.v });
    }
  }
}

// ------------------------------------------------------------------ crowd of students
const FIRST = ['Maya', 'Arjun', 'Sofia', 'Wei', 'Jordan', 'Priya', 'Mateo', 'Hana', 'Kofi', 'Elena', 'Sam', 'Yuki', 'Omar', 'Lena', 'Diego', 'Aisha', 'Noah', 'Mei', 'Ravi', 'Chloe', 'Tomás', 'Zara', 'Ben', 'Ines', 'Kenji', 'Amara', 'Leo', 'Nadia', 'Felix', 'Ana', 'Theo', 'Rosa', 'Ike', 'Sana', 'Max', 'Lucia', 'Dev', 'Ruth', 'Jin', 'Ola'];
const COURSES = ['6-3', '6-2', '6-4', '6-14', '18', '8', '2', '2A', '10', '16', '20', '15', '7', '3', '5', '9', '1', '4', '11', '12', '14', '21', '22', '24', '17', '6-7', '10B', '18C'];
export const LINES = [
  'I have three psets due at 11:59 and I am standing here talking to you.',
  'IHTFP. I Have Truly Found Paradise. Most days.',
  'The Harvard Bridge is 364.4 smoots long, plus or minus one ear.',
  'Have you seen Tim? He was hanging around Killian Court.',
  'Office hours are in the Stata Center. Bring snacks, it gets long.',
  'They say MIT is like drinking from a firehose. They undersold it.',
  'Twice a year the sunset lines up with the Infinite Corridor. MIThenge!',
  'The Infinite Corridor is about 251 meters. It only feels infinite.',
  'Someone once put a police car on top of the Great Dome. Allegedly.',
  'I am heading to Lobby 10. I heard there might be free food.',
  'Pass/No Record first semester saved my life.',
  'My UROP has me in the lab until midnight again.',
  'The Green Building is 21 stories. The view from the roof is unreal.',
  'Stata looks like it is melting. That is on purpose.',
  'Do not stand at the base of the Green Building when it is windy.',
  'Mens et manus. Mind and hand. Mostly hand cramps.',
  'Brass Rat tip: the beaver faces you until you graduate.',
  'I fell in the Charles once. Zero out of ten, do not recommend.',
  'You can climb almost anything here if you hold Space against a wall.',
  'Course numbers, room numbers, building numbers. Everything here is a number.',
  'Room 10-250 is the big lecture hall under the dome.',
  'Want to race across the bridge? Bring a smoot.',
];
export const TIM_LINES = ['*slaps tail enthusiastically*', '*does a little beaver dance*', '*points at the Great Dome*', '*offers you a high five with a paw*', '*gnaws thoughtfully on a pencil*'];

export class Crowd {
  constructor(scene, world, count = 60) {
    this.scene = scene; this.world = world; this.npcs = [];
    const paths = world.walkPaths; if (!paths.length) return;
    const total = paths.reduce((s, p) => s + p.len, 0);
    for (let i = 0; i < count; i++) {
      let r = hash1(i * 91.7 + 3) * total, pi = 0;
      while (pi < paths.length - 1 && r > paths[pi].len) { r -= paths[pi].len; pi++; }
      const look = randomLook(i + 11);
      const person = buildPerson(look);
      scene.add(person.root);
      const p = paths[pi].p; const vi = Math.floor(hash1(i * 7.7) * (p.length / 2 - 1));
      const npc = {
        person, name: FIRST[i % FIRST.length], course: COURSES[Math.floor(hash1(i * 4.1) * COURSES.length)],
        path: pi, i: vi, dir: hash1(i * 2.2) < 0.5 ? 1 : -1, x: p[vi * 2], z: p[vi * 2 + 1], heading: 0,
        speed: 1.15 + hash1(i * 1.9) * 0.55, idle: 0, talkT: 0, bubble: '', faceX: 0, faceZ: 0, phone: hash1(i * 5.7 + 2) < 0.2,
      };
      if (npc.i + npc.dir < 0 || npc.i + npc.dir >= p.length / 2) npc.dir *= -1;
      person.root.position.set(npc.x, 0, npc.z);
      this.npcs.push(npc);
    }
    // joggers along the river paths
    const nearRiver = paths.map((wp, k) => [wp, k]).filter(([wp]) => { const p = wp.p, m = Math.floor(p.length / 4) * 2; const x = p[m], z = p[m + 1]; return [[0, 35], [0, -35], [35, 0], [-35, 0]].some(([dx, dz]) => world.typeAt(x + dx, z + dz) === 1); });
    for (let j = 0; j < Math.min(14, nearRiver.length); j++) {
      const [wp, pi] = nearRiver[Math.floor(hash1(j * 5.3 + 1) * nearRiver.length)];
      const look = randomLook(300 + j); look.backpack = false; look.hoodie = ['#e8eef2', '#2a2d33', '#d9483b', '#3f7bb6', '#f2c14e'][j % 5];
      const person = buildPerson(look); scene.add(person.root);
      const p = wp.p; const vi = Math.floor(hash1(j * 2.7) * (p.length / 2 - 1));
      const npc = { person, name: FIRST[(j + 7) % FIRST.length], course: COURSES[j % COURSES.length], path: pi, i: vi, dir: 1, x: p[vi * 2], z: p[vi * 2 + 1], heading: 0, speed: 2.8 + hash1(j * 1.3) * 0.8, idle: 0, talkT: 0, bubble: '', jog: true };
      if (npc.i + 1 >= p.length / 2) npc.dir = -1;
      this.npcs.push(npc);
    }
  }
  // students on the benches along the paths
  addSitters(benches, count = 16) {
    if (!benches?.length) return;
    const used = new Set();
    for (let j = 0; j < count; j++) {
      const k = Math.floor(hash1(j * 13.7 + 5) * benches.length); if (used.has(k)) continue; used.add(k);
      const b = benches[k]; const side = (hash1(j * 3.1) - 0.5) * 1.0;
      const person = buildPerson(randomLook(1200 + j)); this.scene.add(person.root);
      const x = b.x + b.tx * side + b.nx * 0.02, z = b.z + b.tz * side + b.nz * 0.02;
      const sit = hash1(j * 9.3) < 0.55 ? 'phone' : 'relax';
      animatePerson(person, 0, { mode: 'sit', variant: sit });
      this.npcs.push({ person, name: FIRST[(j * 7 + 3) % FIRST.length], course: COURSES[(j * 3) % COURSES.length], x, z, heading: Math.atan2(b.nx, b.nz), speed: 0, idle: 0, talkT: 0, bubble: '', static: true, sit, seatGrade: b.y, gest: 99 });
    }
  }
  // small groups of students chatting in one spot
  addGroups(spots) {
    let k = 0;
    for (const s of spots) {
      const n = 3 + (k % 2);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2 + k; const r = 0.95 + hash1(k * 3 + j) * 0.25;
        const person = buildPerson(randomLook(700 + k * 7 + j)); this.scene.add(person.root);
        const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
        this.npcs.push({ person, name: FIRST[(k * 3 + j + 13) % FIRST.length], course: COURSES[(k + j * 5) % COURSES.length], x, z, heading: Math.atan2(s.x - x, s.z - z), speed: 0, idle: 0, talkT: 0, bubble: '', static: true, gest: hash1(k + j) * 6 });
      }
      k++;
    }
  }
  update(dt, player) {
    const w = this.world;
    for (const n of this.npcs) {
      const dxp = n.x - player.x, dzp = n.z - player.z;
      const distanceSquared = dxp * dxp + dzp * dzp;
      const visible = distanceSquared < 170 ** 2; n.person.root.visible = visible;
      let moving = false;
      if (n.talkT > 0) {
        n.talkT -= dt; const want = Math.atan2(player.x - n.x, player.z - n.z); if (!n.sit) n.heading = turn(n.heading, want, dt * 6);
      } else if (n.idle > 0) { n.idle -= dt; }
      else if (n.static) { n.gest -= dt; if (n.gest < 0) n.gest = 3 + Math.random() * 6; }
      else {
        const p = w.walkPaths[n.path].p; const ti = n.i + n.dir;
        const tx = p[ti * 2], tz = p[ti * 2 + 1];
        const dx = tx - n.x, dz = tz - n.z; const d = Math.hypot(dx, dz);
        const step = n.speed * dt;
        if (d <= step) {
          n.x = tx; n.z = tz; n.i = ti;
          const last = p.length / 2 - 1;
          if (n.i === 0 || n.i === last) {
            const opts = (w.pathEnds.get(w.endKey(n.x, n.z)) || []).filter(([pi]) => pi !== n.path);
            if (opts.length && Math.random() < 0.85) {
              const [pi, end] = opts[Math.floor(Math.random() * opts.length)];
              const np = w.walkPaths[pi].p; n.path = pi; n.i = end === 0 ? 0 : np.length / 2 - 1; n.dir = end === 0 ? 1 : -1;
            } else n.dir *= -1;
            if (Math.random() < 0.15) n.idle = 1.5 + Math.random() * 4;
          }
        } else {
          n.x += dx / d * step; n.z += dz / d * step; moving = true;
          n.heading = turn(n.heading, Math.atan2(dx, dz), dt * 5);
        }
        // step aside for the player
        if (distanceSquared < .9 ** 2 && distanceSquared > .01 ** 2) {
          const distance = Math.sqrt(distanceSquared), stepAside = (.9 - distance) / distance;
          n.x += dxp * stepAside; n.z += dzp * stepAside;
        }
      }
      if (visible) {
        n.person.root.position.set(n.x, n.seatGrade ?? w.gradeAt(n.x, n.z), n.z); n.person.root.rotation.y = n.heading;
        const far = distanceSquared > 45 ** 2;
        // The distant mesh stands upright. Keep the current seated pose when animation pauses.
        n.person.rig.visible = !far || !!n.sit; n.person.low.visible = far && !n.sit;
        if (far) continue;
        const gesturing = n.static && n.gest < 1.2;
        if (n.sit) { animatePerson(n.person, dt, { mode: 'sit', variant: n.talkT > 0 ? 'relax' : n.sit }); continue; }
        animatePerson(n.person, dt, { speed: moving ? (n.jog ? n.speed * 2.1 : n.speed) : 0, mode: (n.talkT > 3.2 || gesturing) ? 'wave' : moving ? 'walk' : 'idle', phone: n.phone && !n.jog && n.talkT <= 0 });
      }
    }
  }
  nearest(x, z, maxD) {
    let best = null, bd = maxD;
    for (const n of this.npcs) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
    return best ? { npc: best, d: bd } : null;
  }
}

// ------------------------------------------------------------------ Canada geese
export class Geese {
  constructor(scene, world, spots) {
    this.world = world; this.birds = [];
    const body = mergeColored([
      { geo: GEO.sphere, m: M(0, 0.38, 0, 0.2, 0.17, 0.36), color: '#6f6352' },
      { geo: GEO.sphere, m: M(0, 0.33, 0.12, 0.17, 0.13, 0.2), color: '#cfc5b3' },
      { geo: GEO.sphere, m: M(0, 0.36, -0.33, 0.1, 0.08, 0.1), color: '#f2efe8' },
      { geo: GEO.cyl, m: M(0, 0.6, 0.28, 0.045, 0.32, 0.045, -0.3, 0, 0), color: '#141414' },
      { geo: GEO.sphere, m: M(0, 0.78, 0.33, 0.06, 0.055, 0.08), color: '#141414' },
      { geo: GEO.sphere, m: M(0, 0.76, 0.35, 0.062, 0.03, 0.045), color: '#f4f2ec' },
      { geo: GEO.box, m: M(0, 0.77, 0.43, 0.03, 0.025, 0.07), color: '#1d1d1d' },
      { geo: GEO.cyl, m: M(0.06, 0.12, 0.02, 0.012, 0.24, 0.012), color: '#2a2622' },
      { geo: GEO.cyl, m: M(-0.06, 0.12, 0.02, 0.012, 0.24, 0.012), color: '#2a2622' },
    ]);
    const wing = mergeColored([{ geo: GEO.box, m: M(0.32, 0, 0, 0.62, 0.025, 0.3), color: '#5d5244' }]);
    for (const s of spots) for (let k = 0; k < 7; k++) {
      const g = new THREE.Group(); const b = new THREE.Mesh(body, personMat); b.castShadow = true; g.add(b);
      const wl = new THREE.Group(); wl.position.set(0.12, 0.42, -0.02); wl.add(new THREE.Mesh(wing, personMat)); g.add(wl);
      const wr = new THREE.Group(); wr.position.set(-0.12, 0.42, -0.02); const wrm = new THREE.Mesh(wing, personMat); wrm.scale.x = -1; wr.add(wrm); g.add(wr);
      wl.visible = wr.visible = false;
      const a = Math.random() * Math.PI * 2, r = Math.random() * 6;
      const bird = { g, wl, wr, home: s, x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r, y: 0, h: Math.random() * 6, mode: 'graze', t: Math.random() * 5, peck: 0, vx: 0, vz: 0, away: 0 };
      scene.add(g); this.birds.push(bird);
    }
  }
  update(dt, player, sfx) {
    for (const b of this.birds) {
      const dx = b.x - player.x, dz = b.z - player.z; const d = Math.hypot(dx, dz);
      b.t -= dt;
      if (b.mode === 'graze') {
        if (d < 7 && Math.abs(player.y - b.y) < 3) { b.mode = 'flee'; b.t = 0.8 + Math.random() * 0.5; b.vx = dx / (d || 1); b.vz = dz / (d || 1); if (sfx && Math.random() < 0.3) sfx.honk?.(); }
        else {
          if (b.t < 0) { b.t = 2 + Math.random() * 4; b.h += (Math.random() - 0.5) * 2; b.peck = Math.random() < 0.5 ? 1.2 : 0; }
          const hx = b.x - b.home.x, hz = b.z - b.home.z; if (Math.hypot(hx, hz) > 12) b.h = Math.atan2(-hx, -hz);
          if (b.peck <= 0) { b.x += Math.sin(b.h) * 0.35 * dt; b.z += Math.cos(b.h) * 0.35 * dt; }
          b.peck -= dt;
        }
        b.y = 0; b.wl.visible = b.wr.visible = false;
        b.g.rotation.set(b.peck > 0 ? 0.55 : 0, b.h, 0);
      } else if (b.mode === 'flee') {
        b.h = Math.atan2(b.vx, b.vz); b.x += b.vx * 3 * dt; b.z += b.vz * 3 * dt;
        if (b.t < 0) { b.mode = 'fly'; b.t = 7; }
        b.wl.visible = b.wr.visible = true; const f = Math.sin(performance.now() * 0.03) * 0.8; b.wl.rotation.z = f; b.wr.rotation.z = -f;
        b.g.rotation.set(-0.1, b.h, 0);
      } else if (b.mode === 'fly') {
        b.y = Math.min(30, b.y + 4 * dt); b.x += b.vx * 9 * dt; b.z += b.vz * 9 * dt;
        const f = Math.sin(performance.now() * 0.018 + b.home.x) * 0.9; b.wl.rotation.z = f; b.wr.rotation.z = -f; b.wl.visible = b.wr.visible = true;
        b.g.rotation.set(-0.25, b.h, 0);
        if (b.t < 0) { b.mode = 'gone'; b.g.visible = false; b.t = 20; }
      } else if (b.mode === 'gone') {
        if (b.t < 0 && Math.hypot(b.home.x - player.x, b.home.z - player.z) > 60) { b.mode = 'graze'; b.g.visible = true; const a = Math.random() * 6.28; b.x = b.home.x + Math.cos(a) * 5; b.z = b.home.z + Math.sin(a) * 5; b.y = 0; b.t = 1; }
      }
      b.g.position.set(b.x, b.y, b.z);
    }
  }
}

export function turn(a, b, k) {
  let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-k, Math.min(k, d));
}

// ------------------------------------------------------------------ hack props for the Great Dome
export function buildHackProp(kind) {
  const parts = [];
  if (kind === 'cruiser') {
    parts.push(
      { geo: GEO.box, m: M(0, 0.55, 0, 1.8, 0.6, 4.4), color: '#f4f4f0' },
      { geo: GEO.box, m: M(0, 1.05, -0.2, 1.6, 0.5, 2.2), color: '#f4f4f0' },
      { geo: GEO.box, m: M(0, 1.06, -0.2, 1.62, 0.36, 2.0), color: '#26303a' },
      { geo: GEO.box, m: M(0, 0.62, 0, 1.82, 0.14, 4.3), color: '#2a4f9a' },
      { geo: GEO.box, m: M(0.3, 1.38, -0.2, 0.5, 0.14, 0.3), color: '#e4352f' },
      { geo: GEO.box, m: M(-0.3, 1.38, -0.2, 0.5, 0.14, 0.3), color: '#2b62e0' },
    );
    for (const [x, z] of [[0.85, 1.4], [-0.85, 1.4], [0.85, -1.4], [-0.85, -1.4]]) parts.push({ geo: GEO.cyl, m: M(x, 0.32, z, 0.32, 0.22, 0.32, 0, 0, Math.PI / 2), color: '#17181a' });
  } else if (kind === 'firetruck') {
    parts.push(
      { geo: GEO.box, m: M(0, 0.9, 0, 2.2, 1.3, 6.4), color: '#c8201f' },
      { geo: GEO.box, m: M(0, 1.8, 2.3, 2.1, 0.8, 1.6), color: '#c8201f' },
      { geo: GEO.box, m: M(0, 1.85, 2.35, 2.12, 0.5, 1.4), color: '#2a333c' },
      { geo: GEO.box, m: M(0, 1.75, -0.8, 0.5, 0.18, 5.0), color: '#d9d9d6' },
      { geo: GEO.box, m: M(0, 2.4, 2.1, 1.0, 0.14, 0.3), color: '#f0d23a' },
    );
    for (const [x, z] of [[1.05, 2.2], [-1.05, 2.2], [1.05, -2.2], [-1.05, -2.2]]) parts.push({ geo: GEO.cyl, m: M(x, 0.45, z, 0.45, 0.3, 0.45, 0, 0, Math.PI / 2), color: '#17181a' });
  } else {
    parts.push(
      { geo: new THREE.ConeGeometry(1, 1, 18), m: M(0, 1.5, 0, 1.1, 3.0, 1.1), color: '#ee6a1f' },
      { geo: GEO.cyl, m: M(0, 1.55, 0, 0.75, 0.35, 0.75), color: '#f2efe6' },
      { geo: GEO.box, m: M(0, 0.05, 0, 2.4, 0.1, 2.4), color: '#2a2b2e' },
    );
  }
  const m = new THREE.Mesh(mergeColored(parts), personMat); m.castShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}
