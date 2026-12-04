import * as THREE from 'three';
import { PERSON_RIG as R } from './character-model.js';

const { sin, cos, PI } = Math;
const { lerp, smoothstep, clamp } = THREE.MathUtils;
const turn = 2 * PI;

// One palm's path, from entry through extension, catch, finish and recovery.
// Outward and forward distances are relative to its shoulder. Height is relative
// to the water, so the recovering fingers can clear it even as the shoulders roll.
const stroke = new THREE.CatmullRomCurve3([
  [0.008, -0.022, 0.47], [0.010, -0.059, 0.55], [0.019, -0.083, 0.54],
  [0.046, -0.190, 0.45], [0.035, -0.370, 0.24], [-0.008, -0.425, -0.012],
  [0.012, -0.310, -0.29], [0.034, -0.125, -0.48], [0.071, 0.005, -0.43],
  [0.147, 0.068, -0.22], [0.177, 0.119, 0.049], [0.111, 0.098, 0.31],
].map(p => new THREE.Vector3(...p)), true, 'catmullrom', 0.45);

const hand = new THREE.Vector3(), shoulder = new THREE.Vector3(), pole = new THREE.Vector3();
const axis = new THREE.Vector3(), upperY = new THREE.Vector3(), upperZ = new THREE.Vector3(), upperX = new THREE.Vector3();
const pelvis = new THREE.Quaternion(), trunk = new THREE.Quaternion(), inverseTrunk = new THREE.Quaternion();
const torsoBase = new THREE.Vector3(), angles = new THREE.Euler(), basis = new THREE.Matrix4();

function swimArm(P, side, phase, effort) {
  const u = phase - Math.floor(phase), a = turn * u;
  shoulder.set(side * R.shoulderX, R.shoulderY - R.hip - R.torsoOffset + P.shoulderDrop + side * P.shoulderTilt, 0)
    .applyQuaternion(trunk).add(torsoBase);
  stroke.getPoint(u, hand);
  // When treading, both palms describe small horizontal sculling loops.
  hand.set(side * lerp(0.185 + 0.093 * cos(a), hand.x, effort),
    lerp(-0.155 + 0.016 * sin(2 * a), hand.y, effort) - shoulder.y,
    lerp(0.157 + 0.085 * sin(a), hand.z, effort));
  hand.applyQuaternion(inverseTrunk);
  const recovery = smoothstep(u, 0.53, 0.72) * (1 - smoothstep(u, 0.84, 0.99));
  // During recovery the elbow leads above and outside the hand. Through the
  // catch it stays nearer the surface as the forearm turns down into the water.
  pole.set(side * lerp(0.40, 0.33 - 0.19 * recovery, effort), lerp(-0.16, -0.075 + 0.53 * recovery, effort) - shoulder.y,
    lerp(-0.12, -0.05 - 0.12 * recovery, effort)).applyQuaternion(inverseTrunk);

  // Construct the two-bone arm from the hand target and the elbow's bend plane.
  const upper = R.upper, lower = R.fore - 0.018;
  const reach = clamp(hand.length(), 0.09, upper + lower - 0.001);
  axis.copy(hand).normalize();
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const along = (upper * upper + reach * reach - lower * lower) / (2 * reach);
  upperY.copy(axis).multiplyScalar(-along).addScaledVector(pole, -Math.sqrt(Math.max(0, upper * upper - along * along))).normalize();
  upperZ.copy(axis).addScaledVector(upperY, -axis.dot(upperY)).normalize();
  upperX.crossVectors(upperY, upperZ);
  angles.setFromRotationMatrix(basis.makeBasis(upperX, upperY, upperZ), 'YXZ');
  const elbow = Math.acos(clamp((reach * reach - upper * upper - lower * lower) / (2 * upper * lower), -1, 1));
  const key = side === 1 ? 'L' : 'R';
  P['arm' + key] = -angles.x;
  P['arm' + key + 'y'] = angles.y;
  P['arm' + key + 'z'] = angles.z;
  P['elbow' + key] = elbow;
  P['fore' + key + 'y'] = side * lerp(-0.66 + 0.36 * sin(a), -0.72 + 1.1 * recovery, effort);
  P['wrist' + key] = lerp(0.13 * sin(a), 0.05 + 0.23 * recovery, effort);
}

export function swimPose(person, P, dt, speed) {
  const target = smoothstep(speed, 0.10, 1.28);
  person.swimEffort = lerp(person.motionMode === 'swim' ? person.swimEffort : 0, target, 1 - Math.exp(-dt * (target > 0.5 ? 5 : 3.7)));
  const effort = person.swimEffort;
  person.phase += dt * turn * (0.52 + 0.106 * Math.min(speed, 3));
  const a = person.phase, cycle = a / turn, u = cycle - Math.floor(cycle);
  const roll = -cos(a - 0.72);
  P.pelvisPitch = lerp(0.13, 1.49, effort);
  P.pelvisY = -0.57 * cos(P.pelvisPitch) - 0.055 * effort + lerp(0.016, 0.006, effort) * sin(2 * a - 0.4);
  P.pelvisYaw = (0.035 + 0.19 * effort) * roll;
  const breathe = Math.floor(cycle) % 2 === 0 ? smoothstep(u, 0.47, 0.68) * (1 - smoothstep(u, 0.78, 0.96)) : 0;
  P.torsoPitch = lerp(0.09, -0.048 - 0.052 * breathe, effort);
  P.torsoYaw = (0.035 + 0.47 * effort) * roll;
  P.shoulderTilt = 0.033 * cos(a - 0.48) * effort;
  P.headPitch = lerp(-0.19, -0.13 - 0.18 * breathe, effort);
  P.headYaw = -(0.7 * P.pelvisYaw + P.torsoYaw) * 0.83 + 1.46 * breathe * effort;

  pelvis.setFromEuler(angles.set(P.pelvisPitch, P.pelvisYaw, 0, 'XYZ'));
  trunk.setFromEuler(angles.set(P.torsoPitch, P.torsoYaw - 0.3 * P.pelvisYaw, 0, 'XYZ')).premultiply(pelvis);
  inverseTrunk.copy(trunk).invert();
  torsoBase.set(0, R.torsoOffset, 0).applyQuaternion(pelvis);
  torsoBase.y += P.pelvisY;
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const offset = side === 1 ? 0 : PI;
    swimArm(P, side, cycle + offset / turn, effort);
    const scull = a + offset, kick = 3 * a + offset;
    P['hip' + key] = lerp(0.36 + 0.16 * sin(scull), 0.087 + 0.15 * sin(kick), effort);
    P['hip' + key + 'z'] = side * lerp(0.19 + 0.10 * cos(scull), 0.018, effort);
    P['knee' + key] = lerp(0.70 + 0.22 * sin(scull - 0.9), 0.22 + 0.17 * sin(kick - 0.98), effort);
    P['ankle' + key] = lerp(0.42 - 0.18 * sin(scull), 1.05 + 0.13 * sin(kick - 1.25), effort);
  }
}
