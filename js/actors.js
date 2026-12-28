// People, Tim the Beaver, bikes, and the crowd of students that walk the footpaths.
import * as THREE from 'three';
import { hash1 } from './world.js';
import { placeWalker, prepareWalks, walkingHeight } from './footpaths.js';
import { PERSON_RIG, clothingPrint, mergePersonParts, personParts, shoeContactEdge } from './character-model.js';
import { swimPose } from './swimming.js';
import { rideVassarTrack } from './vassar-cycle-tracks.js';
import { cycleGap, cycleSlotFree, cycleSpeed } from './cycle-traffic.js';
import { npcOuterwear } from './npc-outerwear.mjs';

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
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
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
    shoes: hash1(seed * 5.1) < 0.5 ? '#eeeeea' : '#2a2b2e', chest: '', features: hash1(seed * 19.83),
    outerwear: npcOuterwear(seed),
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
const {
  hip: HIP_Y, thigh: THIGH, shin: SHIN, sole: SOLE, upper: UPPER, fore: FORE, wrist: WRIST,
  torsoOffset: TORSO_OFFSET, head: HEAD_Y, shoulderY: SHOULDER_Y, shoulderX: SHOULDER_X,
  forefootZ: FOREFOOT_Z, forefootDepth: FOREFOOT_DEPTH,
} = PERSON_RIG;
const PHONE_G = new THREE.BoxGeometry(0.072, 0.145, 0.011);
const phoneMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.35, metalness: 0.4 });
const screenMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, emissive: 0x9ec4ff, emissiveIntensity: 0.9, roughness: 0.2 });
const SCREEN_G = new THREE.PlaneGeometry(0.064, 0.13);
export const personSkinMat = new THREE.MeshPhysicalMaterial({
  vertexColors: true, roughness: 0.83, sheen: 0.32, sheenRoughness: 0.75, sheenColor: new THREE.Color(0.44, 0.44, 0.44),
});
// The encoded angle follows the combing direction. Filter the fine strands as their
// spacing drops below a pixel so a moving head keeps a stable silhouette and tone.
personSkinMat.onBeforeCompile = (shader) => {
  shader.vertexShader = 'attribute vec3 fiber; varying vec3 vFiber;\n' + shader.vertexShader
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFiber = fiber;');
  shader.fragmentShader = 'varying vec3 vFiber;\n' + shader.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      float hairGrain = 0.0;
      float onHair = step(0.3, dot(vFiber.xy, vFiber.xy));
      if (onHair > 0.0) {
        float a = atan(vFiber.y, vFiber.x);
        float t = vFiber.z;
        vec2 across = vec2(-vFiber.y, vFiber.x) / dot(vFiber.xy, vFiber.xy);
        float pixelWidth = abs(dot(dFdx(vFiber.xy), across)) + abs(dot(dFdy(vFiber.xy), across));
        float bend = 1.4 * sin(7.0*a + 3.5*t) + 0.7 * sin(13.0*a - 5.0*t);
        hairGrain = 0.10 * sin(23.0*a + bend) * (1.0 - smoothstep(0.7, 2.6, 23.0*pixelWidth))
                  + 0.16 * sin(71.0*a + 2.3*bend + 4.0*t) * (1.0 - smoothstep(0.7, 2.6, 71.0*pixelWidth))
                  + 0.08 * sin(137.0*a - 1.7*bend) * (1.0 - smoothstep(0.7, 2.6, 137.0*pixelWidth));
        diffuseColor.rgb *= 1.0 + hairGrain;
      }`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor -= 0.07 * onHair + 0.12 * hairGrain;`);
};
personSkinMat.customProgramCacheKey = () => 'character-hair-fibers';

export function buildPerson(look) {
  const L = { ...randomLook(1), outerwear: 'hoodie', ...look };
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const bones = [];
  const group = (parent, x, y, z) => {
    const bone = new THREE.Bone();
    bone.position.set(x, y, z);
    parent.add(bone);
    bones.push(bone);
    return bone;
  };
  const T = (y) => y - HIP_Y - TORSO_OFFSET;
  const hips = group(rig, 0, HIP_Y, 0);
  const leg = (side) => {
    const thigh = group(hips, side * 0.097, -0.03, 0);
    const shin = group(thigh, 0, -THIGH, 0);
    const foot = group(shin, 0, -SHIN, 0);
    return { thigh, shin, foot };
  };
  const lL = leg(1), lR = leg(-1);
  const torso = group(hips, 0, TORSO_OFFSET, 0);
  const head = group(torso, 0, T(HEAD_Y), 0);
  const arm = (side) => {
    const upper = group(torso, side * SHOULDER_X, T(SHOULDER_Y), 0);
    const fore = group(upper, 0, -UPPER, 0);
    const wrist = group(fore, 0, -WRIST, 0);
    return { upper, fore, wrist };
  };
  const aL = arm(1), aR = arm(-1);
  for (const leg of [lL, lR]) leg.toe = group(leg.foot, 0, -FOREFOOT_DEPTH, FOREFOOT_Z);
  if (L.chest) {
    const print = new THREE.Mesh(clothingPrint(), new THREE.MeshStandardMaterial({
      map: chestTexture(L.chest, L.hoodie), transparent: true, depthWrite: false, roughness: 0.83,
    }));
    torso.add(print);
  }
  // Keep the phone in the hand as the wrist moves.
  const phone = new THREE.Group();
  phone.position.set(-0.020, WRIST - FORE, 0.043);
  phone.rotation.set(-0.15, 0.6, 0);
  const screen = new THREE.Mesh(SCREEN_G, screenMat);
  screen.position.z = 0.0062;
  phone.add(new THREE.Mesh(PHONE_G, phoneMat), screen);
  phone.visible = false;
  aR.wrist.add(phone);
  rig.updateMatrixWorld(true);

  const boneIndices = new Map(bones.map((bone, i) => [bone, i]));
  const featureScale = new THREE.Matrix4().makeScale(
    0.942 + 0.116 * L.features, 0.966 + 0.068 * hash1(L.features * 7.19), 0.962 + 0.076 * hash1(L.features * 11.1),
  );
  const makeMesh = (detail) => {
    const model = personParts(L, detail);
    const parts = [];
    const add = (geometry, bone, joint = null, shoulder = null, transform = null) => {
      for (const part of geometry) {
        const m = bone.matrixWorld.clone();
        if (transform) m.multiply(transform);
        parts.push({ ...part, m: m.multiply(part.m), bone: boneIndices.get(bone), joint, shoulder });
      }
    };
    add(model.hips, hips);
    add(model.torso, torso);
    add(model.head, head, null, null, featureScale);
    for (const [i, limb] of [lL, lR].entries()) {
      const side = i === 0 ? 1 : -1;
      add(model.thigh(side), limb.thigh, { bone: boneIndices.get(limb.shin), y: -THIGH, width: 0.083 }, boneIndices.get(hips));
      add(model.foot, limb.foot, { bone: boneIndices.get(limb.toe), forefoot: true });
      const { upper, fore, wrist } = i === 0 ? aL : aR;
      add(model.upper(side), upper, { bone: boneIndices.get(fore), y: -UPPER, width: 0.061 }, boneIndices.get(torso));
      add(model.fore, fore);
      add(model.hand(side), wrist);
    }
    return mergePersonParts(parts, detail);
  };
  // One indexed skinned draw for the close model and one static draw for the distant model.
  const skinned = new THREE.SkinnedMesh(makeMesh(true), personSkinMat);
  const low = new THREE.Mesh(makeMesh(false), personMat);
  skinned.castShadow = true;
  skinned.frustumCulled = false;
  skinned.add(hips);
  rig.add(skinned);
  skinned.bind(new THREE.Skeleton(bones));
  low.position.y = SOLE - (lL.foot.getWorldPosition(new THREE.Vector3()).y - root.position.y);
  low.castShadow = true;
  low.visible = false;
  root.add(low);
  const legL = lL.thigh, legR = lR.thigh, armL = aL.upper, armR = aR.upper;
  return { phone, root, rig, body: skinned, hips, torso, chest: torso, head, lL, lR, aL, aR, legL, legR, armL, armR, low, look: L, phase: Math.random() * 6, t: Math.random() * 10, pose: null };
}

export function disposePerson(p) {
  p.root.traverse((o) => { if (o.material === phoneMat || o.material === screenMat) return; if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== personMat && o.material !== personSkinMat) { o.material.map?.dispose(); o.material.dispose(); } });
}

// ---------------------------------------------------------------- animation
const TAU2 = Math.PI * 2;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const POSE_KEYS = ['hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR', 'hipLz', 'hipRz', 'armL', 'armR', 'armLz', 'armRz', 'elbowL', 'elbowR',
  'shoulderDrop', 'shoulderTilt', 'shoulderReach', 'armLy', 'armRy', 'foreLy', 'foreRy', 'wristL', 'wristR', 'headRoll',
  'ankleLy', 'ankleLz', 'ankleRy', 'ankleRz', 'toeL', 'toeR', 'pelvisPitch', 'pelvisYaw', 'pelvisRoll', 'pelvisX', 'pelvisY', 'pelvisZ',
  'torsoPitch', 'torsoYaw', 'torsoRoll', 'headPitch', 'headYaw', 'breath'];
const STANDING_HEIGHT = THIGH + SHIN + SOLE + 0.025;
const LEG_REACH = THIGH + SHIN - 0.012;
const walkPelvis = new THREE.Quaternion(), walkThigh = new THREE.Quaternion();
const walkShin = new THREE.Quaternion(), walkAnkle = new THREE.Quaternion();
const walkAngles = new THREE.Euler(), walkLocal = new THREE.Vector3();
const clamp = THREE.MathUtils.clamp;

// Once the body slows, finish a long stance with a short step under the hips.
// Only one shoe recovers at a time, leaving the opposite leg to carry the weight.
function recoveryStep(previous, braking, speed, travel, dt) {
  if (!previous || !travel) return null;
  let step = previous.step;
  if (!step || step.progress >= 1) {
    if (!braking || speed > 0.12 || !previous.L.planted || !previous.R.planted) return null;
    const side = Math.abs(previous.L.z) > Math.abs(previous.R.z) ? 1 : -1;
    const foot = side === 1 ? previous.L : previous.R;
    const other = side === 1 ? previous.R : previous.L;
    if (Math.abs(foot.z) < 0.155) return null;
    const goalZ = other.z > 0 ? -0.067 : 0.067;
    const distance = Math.hypot(foot.x - side * 0.095, foot.z - goalZ);
    step = { side, x: foot.x, z: foot.z, pitch: foot.pitch, toeBend: foot.toeBend, goalZ, duration: 0.24 + 0.42 * distance,
      lift: 0.021 + 0.055 * distance, progress: 0 };
  }
  const x = step.x - travel.x, z = step.z - travel.z;
  step.x = travel.cos * x + travel.sin * z;
  step.z = -travel.sin * x + travel.cos * z;
  step.progress = Math.min(1, step.progress + dt * (braking ? 1 : 1.6) / step.duration);
  return step;
}

// Phase averages from right and left strides in CMU captures 09_01 and 102_10.
// The data used in this project was obtained from mocap.cs.cmu.edu. The database
// was created with funding from NSF EIA-0196217.
const runningPitch = [-0.06, -0.02, 0.04, 0.13, 0.32, 0.65, 1.00, 1.23, 1.45, 1.68, 1.90,
  1.96, 1.89, 1.59, 1.26, 0.82, 0.43, 0.14, -0.075, -0.11, -0.06];
// Displacement between toe-off and touchdown, measured at the shoe's current pivot.
const runningSwing = [0, -0.12, -0.19, -0.195, -0.12, 0.04, 0.225, 0.435, 0.69, 0.93, 1.10, 1.12, 1];
const runningClearance = [0, 0.27, 0.60, 0.87, 1, 0.93, 0.72, 0.48, 0.32, 0.24, 0.20, 0.11, 0];
const runningHipHeight = [0, -0.027, -0.034, -0.019, 0.005, 0.026, 0.039, 0.031, 0];
// Pelvic travel after removing the mean speed of each measured step, in metres.
const runningHipTravel = [0.013, 0.002, -0.013, -0.020, -0.013, -0.002, 0.007, 0.012, 0.013];

function sampleStride(curve, t, edgeSlope = 0) {
  const end = curve.length - 1, at = t * end;
  const i = Math.min(end - 1, Math.floor(at)), u = at - i;
  const a = curve[i], b = curve[i + 1];
  const left = i ? (b - curve[i - 1]) * 0.5 : edgeSlope / end;
  const right = i + 1 < end ? (curve[i + 2] - a) * 0.5 : edgeSlope / end;
  return mix(a, b, u * u * (3 - 2 * u)) + u * (1 - u) * ((1 - u) * left - u * right);
}

function strideFoot(phase, stance, reach, activity, run, effort, side, travel, previous, braking, step) {
  const stancePhase = phase < stance;
  const t = stancePhase ? phase / stance : (phase - stance) / (1 - stance);
  // During braking a shoe that has already settled stays where it landed.
  const settling = braking && (previous?.planted || previous?.clearance < 0.006);
  const recovering = step?.side === side;
  const planted = step ? !recovering || step.progress === 1 : stancePhase || settling;
  // The rear heel is still rising as the toes leave the ground. The ankle then
  // recovers early enough for the knee to unfold into a low heel-first landing.
  const peakPhase = stance + 0.13 * (1 - stance);
  const recover = sstep(peakPhase, stance + 0.82 * (1 - stance), phase);
  const walkPitch = -0.17 * (1 - sstep(0, 0.22 * stance, phase))
    + 1.10 * sstep(stance * 0.77, peakPhase, phase) * (1 - recover) - 0.17 * recover;
  const capturePhase = stancePhase ? 0.30 * t : 0.30 + 0.70 * t;
  const runPitch = run > 0 ? sampleStride(runningPitch, capturePhase) : 0;
  const pitch = recovering ? step.pitch * (1 - sstep(0, 0.65, step.progress)) : activity * mix(walkPitch, runPitch, run);
  let stride = reach * (1 - 2 * t);
  if (!stancePhase) {
    // The heel folds behind the hip, then the thigh drives forward. By
    // touchdown the shoe is sweeping back at the speed of the ground.
    const ease = t * t * (3 - 2 * t);
    const tangent = 2 * reach * (1 - stance) / stance;
    const walkSweep = t * (1 - t) ** 6 - (1 - t) * t ** 6;
    const walkStride = mix(-reach, reach, ease) - tangent * walkSweep;
    const runStride = run > 0 ? reach * (2 * sampleStride(runningSwing, t, -(1 - stance) / stance) - 1) : 0;
    stride = mix(walkStride, runStride, run);
  }
  stride -= activity * mix(0.032, 0.085, run);
  const width = side * (0.108 - activity * mix(0.039, 0.045, run)), toeOut = side * 0.055;
  let offsetX = 0, offsetZ = 0, offsetYaw = 0;
  if (travel && previous) {
    if (planted && (previous.planted || settling)) {
      // Carry the support foot through the actual translation and facing change of the root.
      const x = previous.x - travel.x, z = previous.z - travel.z;
      offsetX = travel.cos * x + travel.sin * z - width;
      offsetZ = -travel.sin * x + travel.cos * z - stride;
      offsetYaw = previous.yaw + travel.turn - toeOut;
      // In a sharp cut the body can rotate past its support shoe before toe-off.
      const bend = run * travel.bend;
      const slack = braking ? 0.52 : mix(0.52, 0.15 + 0.18 * bend, activity);
      const limit = Math.max(1, Math.hypot(offsetX, offsetZ) / slack);
      offsetX = side * clamp(side * (width + offsetX / limit), 0.042 - 0.17 * bend, 0.25 + 0.10 * bend) - width;
      offsetZ = clamp(stride + offsetZ / limit, -0.49 - 0.16 * run, 0.49) - stride;
      const twistLimit = 0.42 + 0.30 * bend;
      offsetYaw = clamp(offsetYaw, -twistLimit, twistLimit);
    } else if (!planted) {
      // Release the last support correction over the swing instead of snapping to the new stride.
      ({ offsetX, offsetZ, offsetYaw } = previous);
    }
  }
  const follow = planted ? 1 : 1 - sstep(0, 0.87, t);
  const swingArc = planted ? 0 : Math.sin(Math.PI * t) ** 2;
  let x = width + offsetX * follow + side * 0.012 * swingArc * activity * (1 - run);
  let z = stride + offsetZ * follow;
  const yaw = toeOut + offsetYaw * follow;
  if (recovering) {
    const move = sstep(0, 1, step.progress);
    x = mix(step.x, side * 0.095, move);
    z = mix(step.z, step.goalZ, move);
    offsetX = x - width;
    offsetZ = z - stride;
  }
  let y = 0, rollZ = 0, previousRoll = 0, soleContact;
  const sin = Math.sin(pitch), cos = Math.cos(pitch);
  // The toe stays loaded as the heel lifts, then uncurls after leaving the ground.
  const toeBend = recovering ? step.toeBend * (1 - sstep(0, 0.65, step.progress)) : -Math.max(0, pitch) * mix(0.83, 0.72, run) * (stancePhase ? 1 : 1 - sstep(0, 0.39, t));
  const sinToe = Math.sin(toeBend), cosToe = Math.cos(toeBend);
  for (const station of shoeContactEdge) {
    const [at, depth, weight] = station;
    const dz = at - FOREFOOT_Z, dy = FOREFOOT_DEPTH - depth;
    const bentZ = at + weight * (dy * sinToe + dz * (cosToe - 1));
    const bentDepth = depth + weight * (dy * (1 - cosToe) + dz * sinToe);
    const support = bentDepth * cos + bentZ * sin;
    const shift = at - bentZ * cos + bentDepth * sin;
    if (station === previous?.soleContact) previousRoll = shift;
    if (support > y) { y = support; rollZ = shift; soleContact = station; }
  }
  if (run > 0 && travel && planted && previous.planted && soleContact !== previous.soleContact) {
    // Carry the contact point across the change from ball to toe during push-off.
    const shift = run * (previousRoll - rollZ);
    const dx = shift * Math.sin(yaw), dz = shift * Math.cos(yaw);
    x += dx; z += dz;
    offsetX += dx; offsetZ += dz;
  }
  const swingTime = t + 0.68 * t * (1 - t);
  const swingHeight = Math.sin(Math.PI * swingTime);
  const runArc = run > 0 && !planted ? sampleStride(runningClearance, t) : 0;
  const clearance = recovering ? step.lift * Math.sin(Math.PI * step.progress) ** 2 : planted ? 0
    : activity * mix(0.05 * swingHeight ** 2, mix(0.32, 0.43, effort) * runArc, run);
  y += clearance;
  return { x, z, yaw, planted, soleContact, clearance, offsetX, offsetZ, offsetYaw, pitch, toeBend, y,
    ankleX: x + rollZ * Math.sin(yaw), ankleZ: z + rollZ * Math.cos(yaw) };
}

function walkLeg(P, foot, side) {
  walkLocal.set(foot.ankleX - P.pelvisX, foot.y - P.pelvisY, foot.ankleZ - P.pelvisZ).applyQuaternion(walkPelvis);
  const [hip, knee, splay] = limbContact(walkLocal.x - side * 0.097, walkLocal.y + 0.03, walkLocal.z, THIGH, SHIN, -1);
  walkThigh.setFromEuler(walkAngles.set(-hip, 0, splay, 'XYZ'));
  walkShin.setFromEuler(walkAngles.set(knee, 0, 0, 'XYZ'));
  walkAnkle.setFromEuler(walkAngles.set(foot.pitch, foot.yaw, 0, 'YXZ'));
  walkShin.premultiply(walkThigh).invert().multiply(walkPelvis).multiply(walkAnkle);
  walkAngles.setFromQuaternion(walkShin, 'XYZ');
  if (side === 1) {
    P.toeL = foot.toeBend;
    P.hipL = hip; P.kneeL = knee; P.hipLz = splay;
    P.ankleL = walkAngles.x; P.ankleLy = walkAngles.y; P.ankleLz = walkAngles.z;
  } else {
    P.toeR = foot.toeBend;
    P.hipR = hip; P.kneeR = knee; P.hipRz = splay;
    P.ankleR = walkAngles.x; P.ankleRy = walkAngles.y; P.ankleRz = walkAngles.z;
  }
}

function groundPose(p, P, dt, speed, run, readingPhone, state) {
  const activity = sstep(0.025, 0.68, speed);
  const turning = sstep(0.65, 3.6, Math.abs(p.turn));
  const walkRate = mix(1.38, 2.30, sstep(0.35, 1.85, speed)) + 0.31 * activity * turning;
  const effort = sstep(2.8, 7.6, speed);
  const runRate = mix(2.66, 3.48, sstep(3.0, 7.6, speed)) + 0.86 * sstep(7.8, 14, speed);
  const stepRate = mix(walkRate, runRate, run);
  const motion = Math.min(1, speed / 0.38);
  p.phase += Math.PI * stepRate * dt * motion;
  const walkStance = mix(0.61, 0.54, sstep(0.35, 1.85, speed));
  const walkLimit = Math.max(0.255, 0.48 * stepRate / Math.max(0.05, speed));
  // Keep contact duration consistent with leg length even at the boosted speed.
  const runReach = mix(0.39, 0.415, effort) - 0.06 * sstep(8, 14, speed);
  const runStance = Math.min(mix(0.36, 0.245, effort), runReach * stepRate / Math.max(0.05, speed));
  const stance = mix(Math.min(walkStance, walkLimit), runStance, run);
  const reach = Math.min(0.52, speed * stance / stepRate) * (1 - 0.24 * turning * (1 - run));

  const heading = state.heading;
  const previous = p.walkFeet;
  let travel;
  if (Number.isFinite(heading) && Number.isFinite(previous?.heading) && Math.hypot(state.travelX, state.travelZ) < 0.55) {
    const cos = Math.cos(previous.heading), sin = Math.sin(previous.heading);
    const turn = previous.heading - heading;
    travel = { x: cos * state.travelX - sin * state.travelZ, z: sin * state.travelX + cos * state.travelZ,
      cos: Math.cos(turn), sin: Math.sin(turn), turn: Math.atan2(Math.sin(turn), Math.cos(turn)), bend: turning };
  }
  const released = state.stopping ?? (state.speed < 0.015 || state.speed < speed - 0.015);
  const braking = released && state.speed < 0.38;
  const step = recoveryStep(previous, braking, state.speed, travel, dt);
  if (previous?.resting && !released && !step) {
    // From standing, the support foot is already under the hip. Give the
    // first swing a shorter trip before the body overtakes that support.
    const start = stance + 0.42 * (1 - stance) + (previous.L.z < previous.R.z ? 0 : 0.5);
    p.phase = (Math.floor(p.phase / TAU2) + start) * TAU2;
  }
  const phase = THREE.MathUtils.euclideanModulo(p.phase / TAU2, 1);
  const L = strideFoot(phase, stance, reach, activity, run, effort, 1, travel, previous?.L, braking, step);
  const R = strideFoot((phase + 0.5) % 1, stance, reach, activity, run, effort, -1, travel, previous?.R, braking, step);
  p.walkFeet = { heading, L, R, step, resting: braking && speed < 0.06 };
  const c = Math.cos(p.phase);
  const crouch = (p.landing ?? 0) * sstep(0, 0.065, p.landTime) * (1 - sstep(0.065, 0.32, p.landTime));
  const still = 1 - activity, sway = Math.sin(p.t * 0.72) * still;
  const stepPhase = (phase * 2) % 1;
  const runTravel = run > 0 ? sampleStride(runningHipTravel, stepPhase, -0.035) : 0;
  P.pelvisZ = activity * mix(0.020 - 0.006 * Math.sin(2 * p.phase - 0.4), 0.042 + runTravel, run);
  const weightShift = Math.sin(p.phase - 0.24) * activity;
  const runShift = 0.009 * Math.sin(p.phase) - 0.010 * c;
  P.pelvisX = 0.013 * sway + mix(0.029 * weightShift, activity * runShift, run);
  P.pelvisYaw = -mix(0.13, 0.073, run) * c * activity;
  P.pelvisRoll = 0.017 * sway + mix(0.038, -0.0095, run) * weightShift;
  // Move the hips inside a running turn while the support shoe stays planted.
  const runBank = 0.32 * run * Math.tanh(speed * p.turn / 10);
  P.pelvisX += 0.40 * runBank;
  P.pelvisRoll -= 0.38 * runBank;
  walkPelvis.setFromEuler(walkAngles.set(0, P.pelvisYaw, P.pelvisRoll, 'XYZ'));
  const legReach = mix(THIGH + SHIN - mix(0.002, 0.006, activity), LEG_REACH, run);
  // Lower the hips gradually between supports. A longer step needs more travel to keep the heel within reach.
  const transfer = 0.5 + 0.5 * Math.cos(2 * p.phase - 0.14);
  const walkDrop = 0.001 + reach * reach / (THIGH + SHIN) * (0.016 + 0.22 * transfer * transfer);
  // The hips compress over the loaded shoe, then rise through toe-off and flight.
  const runDrop = run > 0 ? 0.078 - 0.90 * sampleStride(runningHipHeight, stepPhase, -0.23) : 0;
  const targetHeight = STANDING_HEIGHT + 0.003 * still - activity * mix(walkDrop, runDrop, run);
  const heightAt = (foot, side) => {
    walkLocal.set(side * 0.097, -0.03, 0).applyQuaternion(walkPelvis);
    const x = foot.ankleX - P.pelvisX - walkLocal.x, z = foot.ankleZ - P.pelvisZ - walkLocal.z;
    return foot.y - walkLocal.y + Math.sqrt(Math.max(0, legReach ** 2 - x * x - z * z));
  };
  const leftHeight = heightAt(L, 1), rightHeight = heightAt(R, -1);
  // Ease the weight transfer when both extended legs are near their reach limit.
  const transferMargin = Math.max(0, 0.075 - Math.abs(leftHeight - rightHeight));
  const limit = Math.min(leftHeight, rightHeight) - run * transferMargin ** 2 / 0.30;
  const cushion = mix(mix(0.008, 0.032, activity), 0.046, run);
  const soft = Math.max(0, cushion - Math.abs(targetHeight - limit));
  P.pelvisY = Math.min(targetHeight, limit) - soft * soft / (4 * cushion) - crouch;
  // Let the supporting knee extend gradually as a recovering foot unloads.
  if (braking && p.pose) P.pelvisY = Math.min(P.pelvisY, p.pose.pelvisY + dt * (0.17 + 0.32 * activity));
  walkPelvis.invert();
  walkLeg(P, L, 1);
  walkLeg(P, R, -1);
  P.breath = Math.sin(p.t * mix(1.65, 3.6, run)) * mix(1, 0.38, activity);
  const walk = 1 - run;
  const armDrive = activity * mix(0.48, 1, sstep(0.55, 1.85, speed));
  const chestTurn = armDrive * Math.cos(p.phase + 0.12);
  const turn = clamp(p.turn / 3.2, -1, 1) * activity;
  const s = Math.sin(p.phase);
  const sinDouble = 2 * c * s, cosDouble = c * c - s * s;
  // CMU running captures 09_01 and 102_10, aligned at the strike of each foot.
  // The elbow is already coming forward when the foot on that side lands.
  const runChest = activity * ((0.13 + 0.035 * effort) * c - (0.064 + 0.063 * effort) * s);
  const speedChange = (state.speed ?? speed) - speed;
  const runLean = 0.10 + 0.077 * effort + 0.12 * clamp(speedChange, -0.6, 1)
    + activity * (0.022 * sinDouble - 0.012 * cosDouble);
  P.torsoPitch = mix(0.046 + activity * (0.020 + 0.006 * Math.sin(2 * p.phase)), runLean, run) + crouch * 1.55;
  P.torsoYaw = mix(0.077 * chestTurn + 0.10 * turn, runChest + 0.06 * turn, run) - 0.7 * P.pelvisYaw;
  const walkRoll = -0.72 * P.pelvisRoll - 0.017 * turn;
  const loadedRoll = activity * (-(0.045 + 0.040 * effort) * c - (0.029 + 0.023 * effort) * s);
  P.torsoRoll = mix(walkRoll, loadedRoll - P.pelvisRoll - runBank, run);
  P.headPitch = -0.69 * P.torsoPitch + walk * (0.022 + 0.011 * activity * Math.sin(2 * p.phase - 0.68))
    + 0.019 * Math.sin(p.t * 0.54) * still;
  P.headYaw = -0.58 * (P.torsoYaw + 0.7 * P.pelvisYaw) + 0.11 * p.turn * activity + 0.21 * Math.sin(p.t * 0.29) * Math.sin(p.t * 0.53) * still;
  P.headRoll = -mix(0.68, 0.72, run) * (P.pelvisRoll + P.torsoRoll);
  P.shoulderDrop = mix(-0.012 + 0.0025 * P.breath, -0.009 + 0.003 * sinDouble, run);
  P.shoulderTilt = mix(0.003 * sway + 0.0035 * chestTurn, 0.030 * loadedRoll, run);
  P.shoulderReach = mix(0.008 * chestTurn, 0.047 * runChest, run);

  p.armSwing = mix(p.armSwing ?? 0, chestTurn, 1 - Math.exp(-dt * 13));
  p.handSwing = mix(p.handSwing ?? 0, p.armSwing, 1 - Math.exp(-dt * 9));
  const walkSwing = 0.28 * p.armSwing;
  const upperCenter = -0.40 - 0.13 * effort + activity * (-0.05 * cosDouble + (0.048 + 0.028 * effort) * sinDouble);
  const upperSwing = activity * (-0.15 * c + (0.35 + 0.16 * effort) * s);
  P.armL = mix(-0.10 - walkSwing, upperCenter + upperSwing, run) + 0.023 * Math.sin(p.t * 1.37) * still;
  P.armR = mix(-0.08 + walkSwing, upperCenter - upperSwing, run) - 0.027 * Math.sin(p.t * 1.31) * still;
  // Lift the hand with the elbow. Give the upper arm just enough room to pass
  // the ribs, then let the forearm fold in toward the chest as it comes forward.
  const swingOut = activity * (-0.014 * c + 0.046 * s);
  const elbowOut = 0.14 - 0.032 * effort;
  const outside = mix(0.14, 0.075, run);
  P.armLz = mix(0.081 + 0.014 * p.handSwing, elbowOut + swingOut, run) + outside * Math.max(0, -turn);
  P.armRz = -mix(0.081 - 0.014 * p.handSwing, elbowOut - swingOut, run) - outside * Math.max(0, turn);
  const upperTwist = -0.17 - 0.052 * effort;
  const twistSwing = activity * (0.105 * c - 0.070 * s);
  P.armLy = mix(-0.16, upperTwist + twistSwing, run);
  P.armRy = mix(0.16, -upperTwist + twistSwing, run);
  const elbowBend = 1.78 - 0.094 * effort - activity * (0.041 * cosDouble + (0.085 + 0.043 * effort) * sinDouble);
  const elbowSwing = activity * ((-0.054 + 0.066 * effort) * c + (0.153 + 0.134 * effort) * s);
  P.elbowL = mix(0.17 + 0.08 * armDrive - 0.17 * p.handSwing, elbowBend + elbowSwing, run);
  P.elbowR = mix(0.19 + 0.08 * armDrive + 0.17 * p.handSwing, elbowBend - elbowSwing, run);
  P.foreLy = -mix(1.04 + 0.075 * p.handSwing, 1.19 - 0.115 * upperSwing, run);
  P.foreRy = mix(1.04 - 0.075 * p.handSwing, 1.19 + 0.115 * upperSwing, run);
  const wristLag = mix((p.armSwing - p.handSwing) * 0.14, activity * (0.043 * c + 0.014 * s), run);
  P.wristL = 0.035 + wristLag;
  P.wristR = 0.035 - wristLag;
  if (readingPhone) {
    P.armR = 0.44; P.armRz = -0.12; P.elbowR = 1.9;
    P.armRy = P.foreRy = P.wristR = 0;
    P.headPitch += 0.38; P.headYaw *= 0.3; P.armL *= 0.8;
  }
}

function airPose(p, P, state) {
  const vy = state.verticalSpeed ?? 0;
  const rising = sstep(0, 5.5, vy);
  const reaching = sstep(0.05, 0.34, state.airTime ?? 0) * sstep(0, 5.7, -vy);
  const lead = Math.cos(p.phase) > 0;
  const approachHip = 0.32 + 0.07 * sstep(1, 4.5, state.speed ?? 0);
  const frontHip = mix(0.51 + 0.19 * rising, approachHip, reaching);
  const backHip = mix(-0.27 + 0.13 * rising, 0.05, reaching);
  const frontKnee = mix(0.88 + 0.21 * rising, 0.52, reaching);
  const backKnee = mix(1.08, 0.3, reaching);
  P.hipL = lead ? frontHip : backHip; P.kneeL = lead ? frontKnee : backKnee;
  P.hipR = lead ? backHip : frontHip; P.kneeR = lead ? backKnee : frontKnee;
  P.ankleL = mix(0.22, -0.05, reaching) + P.hipL - P.kneeL;
  P.ankleR = mix(0.22, -0.05, reaching) + P.hipR - P.kneeR;
  const frontArm = mix(0.25, 0.92, rising), backArm = mix(-0.23, 0.4, reaching);
  P.armL = lead ? backArm : frontArm; P.armR = lead ? frontArm : backArm;
  P.armLz = 0.21 + 0.24 * reaching; P.armRz = -P.armLz;
  P.elbowL = 0.67; P.elbowR = 0.72;
  P.torsoPitch = mix(0.155, -0.055, rising) + 0.09 * reaching;
  P.headPitch = -0.44 * P.torsoPitch + 0.14 * reaching;
}

// Solve the joint flex together with upper-limb pitch and splay, so widening
// the stance does not pull the hand or shoe away from its contact point.
function limbContact(x, y, z, upper, lower, bend) {
  const distance = THREE.MathUtils.clamp(Math.hypot(x, y, z), Math.abs(upper - lower) + 0.001, upper + lower - 0.001);
  const flex = Math.acos(THREE.MathUtils.clamp((distance ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower), -1, 1));
  const along = upper + lower * Math.cos(flex);
  const splay = Math.asin(THREE.MathUtils.clamp(x / along, -0.98, 0.98));
  const pitch = Math.atan2(z, -y) - Math.atan2(bend * lower * Math.sin(flex), along * Math.cos(splay));
  return [pitch, flex, splay];
}

function pointAnkle(P, side, x, y, z, pitch, contactY, contactZ) {
  const dx = x - P.pelvisX - side * 0.097, dy = y - P.pelvisY + 0.03, dz = z - P.pelvisZ;
  let ox = 0, oy = contactY * Math.cos(pitch) - contactZ * Math.sin(pitch);
  let oz = contactY * Math.sin(pitch) + contactZ * Math.cos(pitch);
  let hip, knee, splay;
  // Refine the target with the sole's offset after the thigh splays sideways.
  for (let i = 0; i < 3; i++) {
    [hip, knee, splay] = limbContact(dx - ox, dy - oy, dz - oz, THIGH, SHIN, -1);
    const shoe = pitch + hip;
    const up = contactY * Math.cos(shoe) - contactZ * Math.sin(shoe);
    const forward = contactY * Math.sin(shoe) + contactZ * Math.cos(shoe);
    const splayed = up * Math.cos(splay);
    ox = -up * Math.sin(splay);
    oy = splayed * Math.cos(hip) + forward * Math.sin(hip);
    oz = -splayed * Math.sin(hip) + forward * Math.cos(hip);
  }
  if (side === 1) { P.hipL = hip; P.hipLz = splay; P.kneeL = knee; P.ankleL = pitch + hip - knee; }
  else { P.hipR = hip; P.hipRz = splay; P.kneeR = knee; P.ankleR = pitch + hip - knee; }
}

// Use the palm near the end of the forearm skeleton as the contact anchor.
const PALM_DOWN = FORE - 0.016, PALM_FORWARD = 0.012;
const PALM_REACH = Math.hypot(PALM_DOWN, PALM_FORWARD), PALM_ANGLE = Math.atan2(PALM_FORWARD, PALM_DOWN);
const torsoAngles = new THREE.Euler(), torsoInverse = new THREE.Quaternion();
const contactPoint = new THREE.Vector3();
function pointPalm(P, side, target) {
  const local = contactPoint.copy(target);
  local.x -= P.pelvisX;
  local.y -= P.pelvisY + TORSO_OFFSET;
  local.z -= P.pelvisZ;
  torsoAngles.set(P.torsoPitch, P.torsoYaw, P.torsoRoll);
  local.applyQuaternion(torsoInverse.setFromEuler(torsoAngles).invert());
  const [arm, elbow, splay] = limbContact(local.x - side * SHOULDER_X,
    local.y - (SHOULDER_Y - HIP_Y - TORSO_OFFSET), local.z, UPPER, PALM_REACH, 1);
  if (side === 1) { P.armL = arm; P.armLz = splay; P.elbowL = elbow - PALM_ANGLE; }
  else { P.armR = arm; P.armRz = splay; P.elbowR = elbow - PALM_ANGLE; }
}

const CLIMB_SPAN = 1.8, CLIMB_SUPPORT = 0.36;
function climbReach(phase) {
  const u = phase - Math.floor(phase);
  if (u <= CLIMB_SUPPORT) return [-CLIMB_SPAN * u, 0];
  const t = (u - CLIMB_SUPPORT) / (1 - CLIMB_SUPPORT);
  // Match the vertical velocity at both ends as the limb leaves and finds the wall.
  const lift = -CLIMB_SPAN * CLIMB_SUPPORT * (1 - t * t * (3 - 2 * t));
  const tangent = -CLIMB_SPAN * (1 - CLIMB_SUPPORT) * t * (1 - t) * (1 - 2 * t);
  return [lift + tangent, Math.sin(Math.PI * t) ** 2];
}

const gripTarget = new THREE.Vector3();
function climbPose(P, climbHeight, phase) {
  const cycle = Number.isFinite(climbHeight) ? climbHeight / CLIMB_SPAN : phase / TAU2;
  const balance = Math.sin(cycle * TAU2);
  P.pelvisY = HIP_Y + 0.016 * Math.cos(2 * cycle * TAU2);
  P.pelvisX = 0.024 * balance;
  P.pelvisZ = -0.153;
  P.torsoPitch = 0.18 + 0.025 * Math.cos(2 * cycle * TAU2 - 0.4);
  P.torsoYaw = 0.12 * balance;
  P.torsoRoll = -0.05 * balance;
  P.headPitch = -0.34;
  P.headYaw = -0.035 * balance;
  for (const side of [1, -1]) {
    const offset = side === 1 ? 0 : 0.5;
    const [palmY, palmSwing] = climbReach(cycle + offset);
    pointPalm(P, side, gripTarget.set(side * (0.27 + 0.038 * palmSwing), 1.77 + palmY, 0.318 - 0.112 * palmSwing));
    const [shoeY, shoeSwing] = climbReach(cycle + offset + 0.38);
    pointAnkle(P, side, side * (0.167 + 0.025 * shoeSwing), 0.725 + shoeY,
      0.326 - 0.095 * shoeSwing, 0.2 + 0.17 * shoeSwing, -0.044, 0.171);
  }
}

function ridePose(P, crank, steer, speed) {
  const effort = sstep(0.5, 8.5, speed);
  const pedalPulse = Math.sin(crank) * effort;
  // The trouser seat sits well below the hip joint. Its support shifts slightly
  // from side to side as each leg extends down the crank.
  P.pelvisY = BIKE.saddleY + 0.201 + 0.006 * Math.cos(2 * crank + 1.15);
  P.pelvisX = 0.004 * pedalPulse;
  P.pelvisZ = BIKE.saddleZ + 0.008;
  P.torsoPitch = 0.66 + 0.065 * effort + 0.018 * pedalPulse + 0.053 * sstep(0.1, 0.55, Math.abs(steer));
  P.torsoYaw = steer * 0.48 - 0.035 * pedalPulse;
  P.torsoRoll = -steer * 0.07 - 0.025 * pedalPulse;
  P.headPitch = -0.8 * P.torsoPitch;
  P.headYaw = steer * 0.45;
  for (const side of [1, -1]) {
    const angle = crank + (side === 1 ? 0 : Math.PI);
    pointAnkle(P, side, side * 0.145, BIKE.bbY - BIKE.crankR * Math.cos(angle) + 0.011,
      BIKE.bbZ + BIKE.crankR * Math.sin(angle), 0.075 + 0.14 * Math.sin(angle), -SOLE, 0.092);
    gripTarget.set(side * 0.27, BK.bar.y, BK.bar.z).sub(BK.htTop).applyAxisAngle(BIKE_STEER_AXIS, steer).add(BK.htTop);
    gripTarget.y += 0.013;
    gripTarget.z += 0.12;
    pointPalm(P, side, gripTarget);
  }
}

// Pose a person. Ride takes the crank angle in radians, and sit takes a bench pose variant.
export function animatePerson(p, dt, state) {
  const { speed = 0, mode = 'walk' } = state;
  const ground = mode === 'walk' || mode === 'idle';
  p.t += dt;
  p.turn = mix(p.turn ?? 0, THREE.MathUtils.clamp(state.turnRate ?? 0, -4, 4), 1 - Math.exp(-dt * 11));
  if (state.landingSpeed > 2.5 && mode === 'walk') {
    p.landing = THREE.MathUtils.clamp((state.landingSpeed - 1.8) * 0.018, 0, 0.19);
    p.landTime = 0;
  }
  p.landTime = (p.landTime ?? 1) + dt;
  const P = {}; for (const k of POSE_KEYS) P[k] = 0;
  P.pelvisY = STANDING_HEIGHT;
  const targetRun = state.running ? sstep(1.55, 4.25, speed) : sstep(1.95, state.running === false ? 4.65 : 5.1, speed);
  if (ground) {
    const follow = 1 - Math.exp(-11 * dt);
    p.gaitRun = mix(p.gaitRun ?? targetRun, targetRun, follow);
    p.gaitSpeed = mix(p.gaitSpeed ?? speed, speed, follow);
  } else {
    p.walkFeet = null; p.gaitRun = null; p.gaitSpeed = null;
    p.armSwing = p.handSwing = 0;
  }
  const readingPhone = (mode === 'sit' && state.variant === 'phone') || (ground && state.phone && p.gaitRun < 0.3);
  if (ground) {
    groundPose(p, P, dt, p.gaitSpeed, p.gaitRun, readingPhone, state);
  } else if (mode === 'air') {
    airPose(p, P, state);
  } else if (mode === 'glide') {
    P.hipL = -0.15; P.hipR = -0.1; P.kneeL = 0.3; P.kneeR = 0.4; P.ankleL = 0.5; P.ankleR = 0.5;
    P.armLz = 1.45; P.armRz = -1.45; P.torsoPitch = 0.3; P.headPitch = -0.35;
  } else if (mode === 'climb') {
    p.phase += dt * 6.5;
    climbPose(P, state.climbHeight, p.phase);
  } else if (mode === 'swim') {
    swimPose(p, P, dt, speed);
  } else if (mode === 'ride') {
    const crank = state.crank || 0;
    ridePose(P, crank, state.steer || 0, speed);
    p.phase = crank;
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
  // Blend only on mode changes. Continuous poses keep their ground, pedal and grip contacts.
  const motionMode = ground ? 'walk' : mode;
  if (p.motionMode !== motionMode) {
    // Mounting places the rider on the saddle in this frame. Start with all contacts attached.
    p.poseFrom = motionMode === 'ride' ? null : p.pose;
    p.poseTime = 0;
    p.motionMode = motionMode;
  }
  const duration = mode === 'swim' ? 0.29 : mode === 'climb' ? 0.17 : mode === 'air' ? 0.11 : 0.14;
  p.poseTime += dt;
  const blend = sstep(0, duration, p.poseTime);
  const Q = P;
  if (p.poseFrom && blend < 1) {
    for (const key of POSE_KEYS) {
      const from = p.poseFrom[key];
      const delta = P[key] - from;
      const wrapped = key === 'armL' || key === 'armR' ? Math.atan2(Math.sin(delta), Math.cos(delta)) : delta;
      Q[key] = from + wrapped * blend;
    }
  } else p.poseFrom = null;
  p.pose = Q;
  p.hips.position.set(Q.pelvisX, Q.pelvisY, Q.pelvisZ); p.hips.rotation.set(Q.pelvisPitch, Q.pelvisYaw, Q.pelvisRoll);
  p.torso.rotation.set(Q.torsoPitch - 0.012 * Q.breath, Q.torsoYaw - Q.pelvisYaw * 0.3, Q.torsoRoll);
  p.head.rotation.set(Q.headPitch, Q.headYaw, Q.headRoll);
  p.lL.thigh.rotation.set(-Q.hipL, 0, Q.hipLz); p.lL.shin.rotation.x = Q.kneeL; p.lL.foot.rotation.set(Q.ankleL, Q.ankleLy, Q.ankleLz);
  p.lR.thigh.rotation.set(-Q.hipR, 0, Q.hipRz); p.lR.shin.rotation.x = Q.kneeR; p.lR.foot.rotation.set(Q.ankleR, Q.ankleRy, Q.ankleRz);
  p.lL.toe.rotation.x = Q.toeL;
  p.lR.toe.rotation.x = Q.toeR;
  const shoulderY = SHOULDER_Y - HIP_Y - TORSO_OFFSET + Q.shoulderDrop;
  p.aL.upper.position.set(SHOULDER_X, shoulderY + Q.shoulderTilt, -Q.shoulderReach);
  p.aR.upper.position.set(-SHOULDER_X, shoulderY - Q.shoulderTilt, Q.shoulderReach);
  p.aL.upper.rotation.set(-Q.armL, Q.armLy, Q.armLz, 'YXZ');
  p.aR.upper.rotation.set(-Q.armR, Q.armRy, Q.armRz, 'YXZ');
  p.aL.fore.rotation.set(-Q.elbowL, Q.foreLy, 0);
  p.aR.fore.rotation.set(-Q.elbowR, Q.foreRy, 0);
  p.aL.wrist.rotation.x = Q.wristL;
  p.aR.wrist.rotation.x = Q.wristR;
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
  const tailG = mergeColored([
    { geo: GEO.sphere, m: M(0, -0.045, -0.11, 0.108, 0.071, 0.18), color: '#422d21' },
    { geo: GEO.sphere, m: M(0, -0.10, -0.37, 0.21, 0.055, 0.25), color: '#34271e' },
  ]);
  const tail = new THREE.Group();
  tail.position.set(0, 0.64, -0.23);
  const tailMesh = new THREE.Mesh(tailG, personMat);
  tailMesh.castShadow = true;
  tail.add(tailMesh);
  rig.add(tail);
  return { root, rig, tail, phase: 0 };
}

// ------------------------------------------------------------------ bike
// Geometry in bike space (origin on the ground between the wheels, facing +z). The rider's root sits 0.12 m behind
// the bike's, so BIKE holds the rider-space positions the IK in animatePerson reaches for.
const BK = { rear: V(0, 0.34, -0.52), front: V(0, 0.34, 0.55), bb: V(0, 0.3, -0.06), seatTop: V(0, 0.837, -0.24), saddle: V(0, 0.89, -0.25), htTop: V(0, 0.86, 0.4), htBot: V(0, 0.72, 0.44), bar: V(0, 1.0, 0.33), R: 0.346, crank: 0.17 };
const BIKE_STEER_AXIS = new THREE.Vector3().subVectors(BK.htTop, BK.front).normalize();
export const BIKE = { saddleY: BK.saddle.y, saddleZ: BK.saddle.z + 0.12, bbY: BK.bb.y, bbZ: BK.bb.z + 0.12, crankR: BK.crank, barY: BK.bar.y, barZ: BK.bar.z + 0.12 };
const bikeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.45 });
const CYL12 = new THREE.CylinderGeometry(1, 1, 1, 12);
const saddlePad = (() => {
  // Section centers run from the wide rear support to the narrow saddle nose.
  // Each row gives fore/aft position, half-width, crown height, edge drop and pad depth.
  const sections = [
    [-0.127, 0.002,  0.001, 0.000, 0.003], [-0.119, 0.043,  0.012, 0.007, 0.024],
    [-0.101, 0.069,  0.021, 0.012, 0.031], [-0.078, 0.077,  0.028, 0.017, 0.036],
    [-0.050, 0.069,  0.026, 0.035, 0.031], [-0.023, 0.044,  0.019, 0.040, 0.027],
    [ 0.008, 0.028,  0.012, 0.033, 0.024], [ 0.040, 0.020,  0.003, 0.020, 0.022],
    [ 0.081, 0.018, -0.005, 0.012, 0.021], [ 0.124, 0.018, -0.010, 0.007, 0.019],
    [ 0.144, 0.014, -0.016, 0.003, 0.016], [ 0.150, 0.002, -0.022, 0.000, 0.003],
  ];
  const positions = [], indices = [], segments = 18;
  for (const [z, width, crown, drop, depth] of sections) {
    for (let i = 0; i < segments; i++) {
      const angle = i * 2 * Math.PI / segments, across = Math.cos(angle);
      positions.push(width * across, crown - drop * Math.abs(across) ** 1.4 - depth * (1 - Math.sin(angle)) / 2, z);
    }
  }
  for (let row = 0; row < sections.length - 1; row++) {
    for (let i = 0; i < segments; i++) {
      const at = row * segments + i, next = row * segments + (i + 1) % segments;
      indices.push(at, next, at + segments, next, next + segments, at + segments);
    }
  }
  const nose = (sections.length - 1) * segments;
  for (let i = 1; i < segments - 1; i++) indices.push(0, i + 1, i, nose, nose + i, nose + i + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
})();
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
    tube(BK.seatTop, off(BK.saddle, 0, -0.004, -0.01), 0.014, steel),
    { geo: saddlePad, m: M(BK.saddle.x, BK.saddle.y, BK.saddle.z), color: black },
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
  const axis = BIKE_STEER_AXIS;
  const pivot = new THREE.Group(); pivot.position.copy(BK.htTop); pivot.quaternion.setFromUnitVectors(V(0, 1, 0), axis); root.add(pivot);
  const steer = new THREE.Group(); pivot.add(steer);
  pivot.updateMatrix(); const inv = pivot.matrix.clone().invert(); const L = (v) => v.clone().applyMatrix4(inv);
  const grips = [V(0.27, BK.bar.y, BK.bar.z), V(-0.27, BK.bar.y, BK.bar.z)];
  const stemTop = BK.htTop.clone().addScaledVector(axis, 0.117);
  const bellCenter = L(off(BK.bar, 0.17, 0.03));
  const lampCenter = V(0, 0.84, 0.5);
  const fork = [
    tube(L(off(BK.htBot, 0.045)), L(off(BK.front, 0.045)), 0.013, steel), tube(L(off(BK.htBot, -0.045)), L(off(BK.front, -0.045)), 0.013, steel),
    tube(L(off(BK.htBot, -0.045)), L(off(BK.htBot, 0.045)), 0.016, steel),
    tube(L(BK.htTop), L(stemTop), 0.016, steel), tube(L(stemTop), L(BK.bar), 0.018, steel),
    tube(L(V(-0.3, BK.bar.y, BK.bar.z)), L(V(0.3, BK.bar.y, BK.bar.z)), 0.012, '#2b2d31'),
    tube(L(off(BK.bar, -0.023)), L(off(BK.bar, 0.023)), 0.021, dark),
    tube(L(off(grips[0], -0.05)), L(off(grips[0], 0.05)), 0.019, black), tube(L(off(grips[1], -0.05)), L(off(grips[1], 0.05)), 0.019, black),
    tube(L(off(BK.bar, 0.17)), bellCenter, 0.011, dark),
    { geo: GEO.sphere, m: M(bellCenter.x, bellCenter.y, bellCenter.z, 0.025, 0.02, 0.025), color: '#d9d4c3' },
    tube(L(V(0, 0.84, 0.407)), L(lampCenter), 0.013, dark),
  ];
  const forkMesh = new THREE.Mesh(mergeColored(fork), bikeMat); forkMesh.castShadow = true; steer.add(forkMesh);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xfff2cc, emissiveIntensity: 0.4, roughness: 0.2 }));
  lamp.position.copy(L(lampCenter)); steer.add(lamp);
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
    update(dt, { speed = 0, wheelSpeed = speed, turnRate = 0, riding = false, night = 0 } = {}) {
      this.spin += wheelSpeed * dt / BK.R;
      for (const w of this.wheels) w.rotation.x = this.spin;
      if (riding) this.crank -= Math.max(0, wheelSpeed) * dt / (BK.R * 2.3);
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
      if (this.spawn(c, false)) this.list.push(c);
      else { scene.remove(bike.root); scene.remove(rider.root); }
    }
  }
  // cyclists stay within a few hundred metres of the player so there are always some in view
  spawn(c, anywhere, player) {
    const f = this.t.focus, candidate = {}, pose = {};
    for (let attempt = 0; attempt < 10; attempt++) {
      candidate.road = this.t.pickRoad(!anywhere, true);
      if (candidate.road < 0) return false;
      const r = this.t.roads[candidate.road];
      candidate.dir = Math.random() < 0.5 ? 1 : -1;
      let bk = 0, bd = Infinity;
      for (let k = 0; k < r.p.length / 2; k++) {
        const d = Math.hypot(r.p[k * 2] - f.x, r.p[k * 2 + 1] - f.z);
        if (d < bd) { bd = d; bk = k; }
      }
      candidate.t = Math.max(0, Math.min(r.len, r.seg[bk] + (Math.random() - 0.5) * 120));
      if (!cycleSlotFree(candidate, this.list, c)) continue;
      if (player) {
        this.pos(candidate, pose);
        // Do not materialize a bike next to the player.
        if ((pose.x-player.x)**2 + (pose.z-player.z)**2 < 20 ** 2) continue;
      }
      Object.assign(c, candidate); c.v = c.vmax * 0.7; c.prevH = null;
      return true;
    }
    return false;
  }
  pos(c, out) {
    const r = this.t.roads[c.road]; const t = Math.max(0, Math.min(r.len - 1e-3, c.t));
    let i = 0; while (i < r.seg.length - 2 && r.seg[i + 1] < t) i++;
    const f = (t - r.seg[i]) / Math.max(1e-6, r.seg[i + 1] - r.seg[i]);
    const ax = r.p[i * 2], az = r.p[i * 2 + 1], bx = r.p[i * 2 + 2], bz = r.p[i * 2 + 3];
    let dx = (bx - ax) * c.dir, dz = (bz - az) * c.dir; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const x = ax + (bx - ax) * f, z = az + (bz - az) * f;
    const bridge = r.name === 'Massachusetts Avenue' && this.t.world.bridge?.onDeck(x, z) ? this.t.world.bridge : null;
    const lane = bridge ? 5.6 : this.t.laneOffset(r, x, dx, true, z, dz);
    out.x = x - dz * lane; out.z = z + dx * lane; out.y = bridge ? bridge.roadHeightAt(x, z) : r.y; out.hx = dx; out.hz = dz;
    if (this.t.world.vassarCycleTracks && r.name === 'Vassar Street') rideVassarTrack(this.t.world, x, z, out);
    return out;
  }
  update(dt, player, night) {
    const P = {};
    for (const c of this.list) {
      this.pos(c, P);
      const px = player.x - P.x, pz = player.z - P.z; const ahead = px * P.hx + pz * P.hz, side = Math.abs(px * P.hz - pz * P.hx);
      let gap = Math.min(this.t.signalGap(c, 0.93), cycleGap(c, this.list));
      if (ahead >= 0 && ahead < 6 && side < 1.3 && Math.abs(player.y - P.y) < 2)
        gap = Math.min(gap, Math.max(0, ahead - 1.5));
      c.v = cycleSpeed(c.v, c.vmax, gap, dt);
      c.t += c.v * dt * c.dir;
      const r = this.t.roads[c.road];
      if (c.t < 0 || c.t > r.len) {
        const ex = c.t > r.len ? r.p[r.p.length - 2] : r.p[0], ez = c.t > r.len ? r.p[r.p.length - 1] : r.p[1];
        const opts = (this.t.ends.get(this.t.key(ex, ez)) || []).filter(([k]) => k !== c.road && this.t.roads[k].bikeable);
        let entered = false;
        if (opts.length) {
          // Pick a random connected path, cycling through alternatives if its lane is queued.
          const begin = Math.floor(Math.random() * opts.length);
          for (let j = 0; j < opts.length && !entered; j++) {
            const [k, end] = opts[(begin + j) % opts.length];
            const entry = { road: k, dir: end === 0 ? 1 : -1, t: end === 0 ? 0.01 : this.t.roads[k].len - 0.01 };
            if (cycleSlotFree(entry, this.list, c)) { Object.assign(c, entry); entered = true; }
          }
        } else entered = this.spawn(c, false, player);
        if (!entered) { c.t = Math.max(0, Math.min(r.len, c.t)); c.v = 0; }
      }
      if (Math.hypot(P.x - player.x, P.z - player.z) > 480) { this.t.focus = { x: player.x, z: player.z }; this.spawn(c, false, player); }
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
      animatePerson(c.rider, dt, { mode: 'ride', crank: c.bike.crank, steer: c.bike.steerA, speed: c.v });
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
    prepareWalks(world);
    const paths = world.walkPaths; if (!paths.length) return;
    const total = paths.reduce((s, p) => s + p.len, 0);
    for (let i = 0; i < count; i++) {
      let r = hash1(i * 91.7 + 3) * total, pi = 0;
      while (pi < paths.length - 1 && r > paths[pi].len) { r -= paths[pi].len; pi++; }
      const look = randomLook(i + 11);
      const person = buildPerson(look);
      scene.add(person.root);
      const npc = {
        person, name: FIRST[i % FIRST.length], course: COURSES[Math.floor(hash1(i * 4.1) * COURSES.length)],
        path: pi, dir: hash1(i * 2.2) < 0.5 ? 1 : -1,
        speed: 1.15 + hash1(i * 1.9) * 0.55, idle: 0, talkT: 0, bubble: '', faceX: 0, faceZ: 0, phone: hash1(i * 5.7 + 2) < 0.2,
      };
      placeWalker(npc, paths[pi], r);
      person.root.position.set(npc.x, 0, npc.z);
      this.npcs.push(npc);
    }
    // joggers along the river paths
    const nearRiver = paths.map((wp, k) => [wp, k]).filter(([wp]) => { const p = wp.p, m = Math.floor(p.length / 4) * 2; const x = p[m], z = p[m + 1]; return [[0, 35], [0, -35], [35, 0], [-35, 0]].some(([dx, dz]) => world.typeAt(x + dx, z + dz) === 1); });
    for (let j = 0; j < Math.min(14, nearRiver.length); j++) {
      const [wp, pi] = nearRiver[Math.floor(hash1(j * 5.3 + 1) * nearRiver.length)];
      const look = randomLook(300 + j); look.backpack = false; look.hoodie = ['#e8eef2', '#2a2d33', '#d9483b', '#3f7bb6', '#f2c14e'][j % 5];
      const person = buildPerson(look); scene.add(person.root);
      const npc = { person, name: FIRST[(j + 7) % FIRST.length], course: COURSES[j % COURSES.length], path: pi, dir: 1, speed: 2.8 + hash1(j * 1.3) * 0.8, idle: 0, talkT: 0, bubble: '', jog: true };
      placeWalker(npc, wp, hash1(j * 2.7) * wp.len);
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
      const startX = n.x, startZ = n.z, startHeading = n.heading;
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
          if (n.i === (n.dir === 1 ? last : 0)) {
            const opts = w.walkPaths[n.path].links[n.dir === 1 ? 1 : 0];
            if (opts.length && Math.random() < 0.85) {
              const [pi, end] = opts[Math.floor(Math.random() * opts.length)];
              // Walk the connecting segment before turning onto the new path.
              n.path = pi; n.dir = end === 0 ? 1 : -1;
              n.i = end === 0 ? -1 : w.walkPaths[pi].p.length / 2;
            } else n.dir *= -1;
            if (Math.random() < 0.15) n.idle = 1.5 + Math.random() * 4;
          }
        } else {
          n.x += dx / d * step; n.z += dz / d * step; moving = true;
          n.heading = turn(n.heading, Math.atan2(dx, dz), dt * 5);
        }
        // Keep the path coordinate intact when sidestepping a player next to a wall.
        if (distanceSquared < .9 ** 2 && distanceSquared > .01 ** 2) {
          const distance = Math.sqrt(distanceSquared), stepAside = (.9 - distance) / distance;
          const x = n.x + dxp * stepAside, z = n.z + dzp * stepAside;
          if (walkingHeight(w, x, z, w.groundSurfaceAt(n.x, n.z)) !== null) {
            n.offsetX = x - n.x; n.offsetZ = z - n.z;
          }
        }
      }
      // A jogger keeps travelling while its distant mesh is on screen.
      if (n.jog && distanceSquared > 45 ** 2) n.person.walkFeet = null;
      if (visible) {
        let x = n.x, z = n.z;
        if (n.offsetX || n.offsetZ) {
          if (distanceSquared >= .9 ** 2) {
            const decay = Math.exp(-dt * 6);
            n.offsetX *= decay; n.offsetZ *= decay;
          }
          if (Math.abs(n.offsetX) + Math.abs(n.offsetZ) < .005 ||
            walkingHeight(w, x + n.offsetX, z + n.offsetZ, w.groundSurfaceAt(x,z)) === null) {
            n.offsetX = n.offsetZ = 0;
          } else { x += n.offsetX; z += n.offsetZ; }
        }
        n.person.root.position.set(x, n.seatGrade ?? w.groundSurfaceAt(x, z), z); n.person.root.rotation.y = n.heading;
        const far = distanceSquared > 45 ** 2;
        // The distant mesh stands upright. Keep the current seated pose when animation pauses.
        n.person.rig.visible = !far || !!n.sit; n.person.low.visible = far && !n.sit;
        if (far) continue;
        const gesturing = n.static && n.gest < 1.2;
        if (n.sit) { animatePerson(n.person, dt, { mode: 'sit', variant: n.talkT > 0 ? 'relax' : n.sit }); continue; }
        const gait = { speed: moving ? n.speed : 0, phone: n.phone && !n.jog && n.talkT <= 0 };
        if (n.jog) {
          gait.travelX = n.x - startX; gait.travelZ = n.z - startZ;
          gait.heading = n.heading;
          const angle = n.heading - startHeading;
          gait.turnRate = dt > 0 ? Math.atan2(Math.sin(angle), Math.cos(angle)) / dt : 0;
          // A short final step to a waypoint travels less than a full step.
          // Stepping aside for the player can move the root extra distance.
          gait.speed = dt > 0 ? Math.min(n.speed, Math.hypot(gait.travelX, gait.travelZ) / dt) : 0;
          gait.running = true;
          gait.stopping = n.talkT > 0 || n.idle > 0 || n.speed === 0;
          moving = gait.speed > 0;
        }
        gait.mode = n.talkT > 3.2 || gesturing ? 'wave' : moving ? 'walk' : 'idle';
        animatePerson(n.person, dt, gait);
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
