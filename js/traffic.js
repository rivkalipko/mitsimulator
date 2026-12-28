import { massAveTrafficOffset } from './mass-ave-survey.mjs';
// Cars on the streets and boats on the Charles.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { hash1, offsetRing, WATER_Y } from './world.js';
import { rebuildMovingCells, movingCandidates, sweepMoving } from './moving-vehicle-index.mjs';
import { actorFootprint, overlapsVehicle, vehicleContact } from './vehicle-contact.js';
import { makeTrafficLighting } from './traffic-lighting.js';
import { forwardGap, safeTravel, entryClear } from './traffic-queue.mjs';
import { CREW_LENGTH, CREW_SEATS, seatZ, oarSide, shellHalfWidth, crewPose, OAR_LOCK_X, OAR_LOCK_Y, OAR_BLADE_X } from './rowing-crew.mjs';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));

function merge(parts) {
  let total = 0;
  const prep = parts.map((p) => { const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone()); g.applyMatrix4(p.m); total += g.attributes.position.count; return [g, new THREE.Color(p.color || '#ffffff')]; });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3); let o = 0;
  for (const [g, c] of prep) { const n = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let i = 0; i < n; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; } o += n; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere(); return out;
}

const RB = new RoundedBoxGeometry(1, 1, 1, 3, 0.2);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const WHEEL = (() => { const g = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14); g.rotateZ(Math.PI / 2); return g; })();
const SPH = new THREE.SphereGeometry(1, 10, 8);
const GLASS = '#243440', TRIM = '#1e2226', RED = '#ff4439';
const box = (color, ...dimensions) => ({ geo: BOX, color, m: M(...dimensions) });
const lens = (color, ...dimensions) => ({ geo: SPH, color, m: M(...dimensions) });
// a wheel that visibly turns: tyre, alloy rim and five spokes on each face
const WHEEL_G = (() => {
  const tyre = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20); tyre.rotateZ(Math.PI / 2);
  const parts = [{ geo: tyre, m: new THREE.Matrix4(), color: '#141516' }, { geo: tyre, m: M(0, 0, 0, 1.03, 0.62, 0.62), color: '#9da3a9' }];
  for (const side of [1, -1]) for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; parts.push({ geo: BOX, m: M(side * 0.125, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.02, 0.2, 0.045, a, 0, 0), color: '#c3c8cd' }); }
  parts.push({ geo: tyre, m: M(0, 0, 0, 1.06, 0.14, 0.14), color: '#6c7176' });
  return merge(parts);
})();

// vehicle kinds: paint geometry (tinted per car), fixed geometry (glass, tires), lights (emissive)
function carKind(kind) {
  if (kind === 'bus') {
    const trim = [];
    for (const side of [-1, 1]) {
      for (let z = -4.3; z < 5; z += 1.45) trim.push(box(TRIM, side * 1.29, 2.15, z, 0.02, 1.01, 0.075));
      trim.push(box('#d6a335', side * 1.275, 1.46, 0, 0.02, 0.12, 10.7));
    }
    return {
      len: 12, speed: 8,
      // Round the corners in metres so the ends still meet the lamps and windshield.
      paint: merge([{ geo: new RoundedBoxGeometry(2.55, 2.7, 12, 3, 0.16), m: M(0, 1.7, 0) }]),
      fixed: merge([
        box(GLASS, 0, 2.15, 0.2, 2.58, 1.0, 10.6),
        box(GLASS, 0, 2.0, 5.98, 2.3, 1.4, 0.06),
        box(TRIM, 0, 2.0, 6.015, 0.055, 1.4, 0.02),
        box(TRIM, 0, 2.15, -6, 1.95, 0.88, 0.025),
        box(TRIM, 0, 1, -6, 1.42, 0.34, 0.025),
        ...trim,
        { geo: BOX, m: M(0, 0.62, 0, 2.6, 0.3, 11.6), color: '#3a3d40' },
      ]),
      wheels: [[1.1, 4.2, 1.45, 1], [-1.1, 4.2, 1.45, 1], [1.1, -3.8, 1.45, 0], [-1.1, -3.8, 1.45, 0]],
      lights: merge([
        { geo: SPH, m: M(0.9, 0.9, 6.0, 0.16, 0.12, 0.05), color: '#fff6dc' }, { geo: SPH, m: M(-0.9, 0.9, 6.0, 0.16, 0.12, 0.05), color: '#fff6dc' },
        lens(RED, 0.95, 0.9, -6.0, 0.14, 0.18, 0.05), lens(RED, -0.95, 0.9, -6.0, 0.14, 0.18, 0.05),
        box(RED, 0, 2.49, -6.02, 0.64, 0.075, 0.025),
      ]),
    };
  }
  // side profiles (z forward, y up), extruded across the car's width with rounded edges
  const PROFILES = {
    sedan: { L: 4.6, body: [[-2.3, 0.32], [2.3, 0.32], [2.34, 0.58], [2.22, 0.8], [1.05, 0.95], [0.28, 1.42], [-0.95, 1.42], [-1.72, 1.0], [-2.3, 0.96], [-2.34, 0.58]],
      glass: [[1.0, 0.97], [0.3, 1.39], [-0.92, 1.39], [-1.68, 1.0]], belt: 0.97, head: 0.72, tail: 0.86 },
    suv: { L: 4.85, body: [[-2.4, 0.4], [2.4, 0.4], [2.44, 0.7], [2.36, 1.02], [1.25, 1.12], [0.55, 1.78], [-2.1, 1.8], [-2.38, 1.62], [-2.44, 0.7]],
      glass: [[1.2, 1.14], [0.57, 1.75], [-2.05, 1.77], [-2.32, 1.58], [-2.34, 1.14]], belt: 1.14, head: 0.88, tail: 1.075 },
    van: { L: 5.2, body: [[-2.6, 0.38], [2.6, 0.38], [2.64, 0.7], [2.56, 1.05], [1.95, 1.25], [1.35, 2.05], [-2.55, 2.08], [-2.64, 1.9], [-2.64, 0.7]],
      glass: [[1.9, 1.27], [1.37, 2.0], [0.6, 2.02], [0.6, 1.3]], belt: 1.27, head: 0.92, tail: 1.22 },
  };
  const pr = PROFILES[kind] || PROFILES.sedan; const L = pr.L, W = 1.84;
  const extrude = (pts, depth, bevel) => {
    const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
    g.rotateY(-Math.PI / 2); g.translate(depth / 2, 0, 0); g.computeVertexNormals();
    return g;
  };
  const wz = [L * 0.31, -L * 0.31];
  // Fit windscreens and lamp lenses to the *outside* of the bevel. A
  // narrower glass extrusion disappears completely inside the paint.
  const bevel = 0.07;
  function windscreen(start, side) {
    const [az, ay] = pr.body[start], [bz, by] = pr.body[start + side];
    const dz = bz - az, dy = by - ay, len = Math.hypot(dy, dz);
    const offset = side * (bevel + 0.003) / len;
    return box(GLASS, 0, (ay + by) / 2 - dz * offset, (az + bz) / 2 + dy * offset,
      W - 0.21, len - 0.05, 0.016, Math.atan2(dz, dy));
  }
  function surface(start, end, y, side) {
    const [az, ay] = pr.body[start], [bz, by] = pr.body[end];
    const slope = (bz - az) / (by - ay);
    return az + (y - ay) * slope + side * bevel * Math.hypot(1, slope);
  }
  const head = surface(2, 3, pr.head, 1);
  const rear = y => surface(pr.body.length - 1, pr.body.length - 2, y, -1);
  const stop = kind === 'sedan' ? 0.90 : kind === 'suv' ? 1.55 : 1.82;
  const trim = [], lamps = [box(RED, 0, stop, rear(stop) - 0.003, 0.42, 0.048, 0.024)];
  const rearPanel = (color, x, y, w, h, depth = 0.019) =>
    box(color, x, y, rear(y) - 0.003, w, h, depth, Math.atan(rear(1.5) - rear(0.5)));
  if (kind === 'sedan') trim.push(windscreen(7, -1));
  else if (kind === 'suv') trim.push(rearPanel(GLASS, 0, 1.35, 1.31, 0.33));
  else {
    trim.push(rearPanel(TRIM, 0, 1.25, 0.018, 1.06), rearPanel(TRIM, -0.13, 1.03, 0.18, 0.047));
    for (const side of [-1, 1]) trim.push(rearPanel(GLASS, side * 0.33, 1.46, 0.57, 0.48));
  }
  for (const side of [-1, 1]) {
    lamps.push(lens('#fff6dc', side * 0.64, pr.head, head, 0.2, 0.069, 0.041),
      kind === 'van' ? rearPanel(RED, side * 0.755, pr.tail, 0.158, 0.48, 0.049)
        : kind === 'suv' ? rearPanel(RED, side * 0.655, pr.tail, 0.34, 0.14, 0.049)
        : rearPanel(RED, side * 0.64, pr.tail, 0.39, 0.142, 0.049));
    if (kind !== 'van') {
      trim.push(box(TRIM, side * 0.926, (pr.belt + pr.glass[1][1]) / 2, -0.22, 0.012, pr.glass[1][1] - pr.belt, 0.083));
    }
    const mirror = pr.glass[0][0] - 0.19;
    trim.push(box(TRIM, side * 0.961, pr.belt + 0.025, mirror, 0.144, 0.102, 0.15));
    trim.push(box(TRIM, side * 0.92, pr.belt - 0.068, kind === 'van' ? 0.76 : -0.05, 0.021, 0.04, 0.159));
  }
  return {
    len: L, speed: 11,
    // Side silhouette in (forward, height) at the outside of the body bevel.
    profile: offsetRing(pr.body.flat(), bevel), width: W,
    paint: merge([{ geo: extrude(pr.body, W - bevel * 2, bevel), m: new THREE.Matrix4() }]),
    fixed: merge([
      { geo: extrude(pr.glass, W + 0.009, 0), m: new THREE.Matrix4(), color: GLASS },
      windscreen(4, 1), ...trim,
      box(TRIM, 0, 0.45, L / 2 + 0.067, W * 0.86, 0.15, 0.086),
      box(TRIM, 0, 0.45, -L / 2 - 0.067, W * 0.86, 0.15, 0.086),
      box(TRIM, 0, pr.head - 0.044, head + 0.012, 0.784, 0.16, 0.06, -0.25),
      box('#e8e7d9', 0, 0.66, rear(0.66) - 0.008, 0.31, 0.15, 0.036),
    ]),
    wheels: [[0.84, wz[0], 1, 1], [-0.84, wz[0], 1, 1], [0.84, wz[1], 1, 0], [-0.84, wz[1], 1, 0]],
    lights: merge(lamps),
  };
}

const PAINT = ['#f2f2f0', '#141518', '#8b9096', '#c9ccd0', '#2c3e57', '#7a1f24', '#3b4b3c', '#b8b2a6', '#1f2f45', '#5d6066', '#a8323a', '#e8e3d8'];
const PARKED_CELL = 8;
const parkedKey = (x, z) => x * 100003 + z;
const headingChange = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Traffic {
  constructor(scene, world, count = 90) {
    this.world = world; this.scene = scene;
    const kinds = ['sedan', 'suv', 'van', 'bus'];
    this.models = {};
    this.paintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.55, envMapIntensity: 1.2 });
    this.fixedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.3 });
    this.lightMat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.3 });
    // One batch per model, including the high stop lamp. The front pair
    // stays steady while the two running lights brighten under braking.
    this.lightMat.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute float brake; varying vec2 lampPower;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>', `#include <begin_vertex>
        lampPower = position.z > 0.0 ? vec2(1.0, 0.0)
          : vec2(abs(position.x) > 0.38 ? 0.105 : 0.0, brake * 6.5);`);
      sh.fragmentShader = 'varying vec2 lampPower;\n' + sh.fragmentShader.replace(
        '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance = vColor.rgb * (totalEmissiveRadiance * lampPower.x + lampPower.y);`);
    };
    // road network for driving
    const drivable = ['primary', 'secondary', 'tertiary', 'trunk', 'residential', 'unclassified', 'motorway'];
    this.roads = world.data.R.filter((r) => drivable.includes(r.k) && r.p.length >= 4).map((r) => {
      const p = Float32Array.from(r.p), seg = [], directions = [];
      let L = 0;
      for (let i = 0; i < p.length - 2; i += 2) {
        const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1];
        const length = Math.hypot(dx, dz);
        seg.push(L); L += length;
        directions.push(dx / (length || 1), dz / (length || 1));
      }
      seg.push(L);
      const y = r.b && r.n === 'Massachusetts Avenue' ? 0.12 : 0.04;
      const underpass = world.bridge?.storrow?.road === r ? world.bridge.storrow : null;
      return { p, seg, directions, len: L, w: r.w, k: r.k, y, name: r.n || '', underpass };
    }).filter((r) => r.len > 1);
    // Preserve short road links for through traffic. Exclude entrances into
    // buildings and clipped map edges from ambient vehicle routes.
    for (const road of this.roads) this.checkClearance(road);
    this.ends = new Map();
    const key = (x, z) => Math.round(x / 3) + ',' + Math.round(z / 3);
    this.roads.forEach((r, i) => { for (const [x, z, end] of [[r.p[0], r.p[1], 0], [r.p[r.p.length - 2], r.p[r.p.length - 1], 1]]) { const k = key(x, z); let a = this.ends.get(k); if (!a) { a = []; this.ends.set(k, a); } a.push([i, end]); } });
    this.key = key;
    this.weights = this.roads.map((r) => r.len <= 25 || !r.driveable ? 0 :
      r.len * ({ primary: 4, trunk: 4, secondary: 3, tertiary: 2, motorway: 4 }[r.k] || 0.6));
    this.wsum = this.weights.reduce((a, b) => a + b, 0);
    this.cars = [];
    this.parkedCells = new Map();
    this.movingCells = new Map();
    const perKind = { sedan: Math.floor(count * 0.55), suv: Math.floor(count * 0.28), van: Math.floor(count * 0.12), bus: Math.max(2, Math.floor(count * 0.05)) };
    for (const k of kinds) {
      const m = carKind(k); const n = perKind[k];
      const brake = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
      m.lights.setAttribute('brake', brake);
      const paint = new THREE.InstancedMesh(m.paint, this.paintMat, n), fixed = new THREE.InstancedMesh(m.fixed, this.fixedMat, n), lights = new THREE.InstancedMesh(m.lights, this.lightMat, n);
      for (const im of [paint, fixed, lights]) { im.castShadow = im !== lights; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
      scene.add(paint, fixed, lights);
      this.models[k] = { m, paint, fixed, lights, brake };
      for (let i = 0; i < n; i++) {
        const car = { kind: k, idx: i, len: m.len, vmax: (k === 'bus' ? 7.5 : 9 + hash1(i * 3.1 + k.length) * 5), v: 0, brake: 0 };
        paint.setColorAt(i, new THREE.Color(k === 'bus' ? '#d8d6cf' : PAINT[Math.floor(hash1(i * 7.7 + k.length * 3) * PAINT.length)]));
        this.cars.push(car);
      }
      if (paint.instanceColor) paint.instanceColor.needsUpdate = true;
    }
    this.updateLighting = makeTrafficLighting(scene, this.cars.length);
    // wheels are their own instanced mesh so they can spin with distance and steer into corners
    this.wheelMesh = new THREE.InstancedMesh(WHEEL_G, this.fixedMat, this.cars.length * 4); this.wheelMesh.castShadow = true; this.wheelMesh.frustumCulled = false;
    this.wheelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.wheelMesh);
    for (const c of this.cars) { c.spin = Math.random() * 6; c.steer = 0; c.pitch = 0; c.prevH = null; c.prevV = 0; }
    this.qa = new THREE.Quaternion(); this.qb = new THREE.Quaternion(); this.qSpin = new THREE.Quaternion(); this.mw = new THREE.Matrix4(); this.xa = new THREE.Vector3(1, 0, 0); this.sv = new THREE.Vector3();
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(1, 1, 1); this.pv = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    this.focus = { x: 0, z: 0 };
    this.lanes = this.roads.map(() => [new Set(), new Set()]);
    for (const c of this.cars) { this.spawn(c, true); this.pos(c, c); }
    rebuildMovingCells(this.movingCells, this.cars);
  }
  addParked(positions, name) {
    const group = new THREE.Group(); group.name = `Parked cars: ${name}`;
    const wheels = new THREE.InstancedMesh(WHEEL, new THREE.MeshStandardMaterial({ color: 0x212222, roughness: 0.92 }), positions.length * 4);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0), size = new THREE.Vector3(1, 1, 1);
    let wheelIndex = 0;
    for (const kind of ['sedan', 'suv']) {
      const slots = positions.filter((slot) => slot.kind === kind);
      if (!slots.length) continue;
      const model = this.models[kind].m;
      const paint = new THREE.InstancedMesh(model.paint, this.paintMat, slots.length);
      const fixed = new THREE.InstancedMesh(model.fixed, this.fixedMat, slots.length);
      const lights = new THREE.InstancedMesh(model.lights, this.fixedMat, slots.length);
      slots.forEach(({ x, y, z, heading, fitBody }, i) => {
        fitBody?.(model.profile, model.width);
        q.setFromAxisAngle(up, heading);
        m.compose(p.set(x, y, z), q, size);
        paint.setMatrixAt(i, m); fixed.setMatrixAt(i, m); lights.setMatrixAt(i, m);
        paint.setColorAt(i, new THREE.Color(PAINT[Math.floor(hash1(x + z * 3.8) * PAINT.length)]));
        const sin = Math.sin(heading), cos = Math.cos(heading);
        const body = { x, y, z, hx: sin, hz: cos, kind };
        const key = parkedKey(Math.floor(x / PARKED_CELL), Math.floor(z / PARKED_CELL));
        if (!this.parkedCells.has(key)) this.parkedCells.set(key, []);
        this.parkedCells.get(key).push(body);
        for (const [wx, wz] of model.wheels) {
          m.compose(p.set(x + cos * wx + sin * wz, y + 0.34, z - sin * wx + cos * wz), q, size);
          wheels.setMatrixAt(wheelIndex++, m);
        }
      });
      for (const mesh of [paint, fixed, lights]) { mesh.receiveShadow = true; mesh.castShadow = mesh !== lights; group.add(mesh); }
    }
    wheels.castShadow = wheels.receiveShadow = true;
    group.add(wheels);
    this.scene.add(group);
  }
  laneOffset(road, x, dx, bike = false, z = NaN, dz = NaN) {
    const surveyed = massAveTrafficOffset(road,x,z,dz,bike);
    if (surveyed !== null) return surveyed;
    // The surveyed north fence of Amherst Alley occupies the center of
    // the default westbound lane. Both directions share the clear strip
    // south of the fence, tapering back into the usual lanes at each end.
    const usual = bike ? Math.max(1.2, road.w / 2 - 0.9) : road.w >= 12 ? road.w / 8 : road.w / 4;
    if (road.name !== 'Amherst Alley') return usual;
    const amount = THREE.MathUtils.smoothstep(x, -825, -805) * (1 - THREE.MathUtils.smoothstep(x, -300, -273));
    const pinch = THREE.MathUtils.smoothstep(x, -560, -540) * (1 - THREE.MathUtils.smoothstep(x, -505, -485));
    const lane = dx < 0 ? (bike ? 0.48 : 0.10) : (bike ? 2.86 : 2.33) - pinch * (bike ? 0.90 : 0.47);
    return THREE.MathUtils.lerp(usual, lane, amount);
  }
  checkClearance(road) {
    road.driveable = true;
    road.bikeable = road.k !== 'motorway' && road.k !== 'trunk';
    if (!this.world.solidAt) return;
    for (let i = 0; i < road.seg.length - 1; i++) {
      const length = road.seg[i+1] - road.seg[i], count = Math.ceil(length);
      if (count === 0) continue;
      const dx = road.directions[2*i], dz = road.directions[2*i+1];
      for (let j = 0; j <= count; j++) {
        const along = length * j / count;
        const x = road.p[2*i] + dx * along, z = road.p[2*i+1] + dz * along;
        if (road.name === 'Massachusetts Avenue' && this.world.bridge?.onDeck(x, z)) continue;
        for (const dir of [-1, 1]) {
          const offset = dir * this.laneOffset(road, x, dx * dir, false, z, dz * dir);
          const curb = dir * this.laneOffset(road, x, dx * dir, true, z, dz * dir);
          if (road.driveable && this.world.solidAt(x - dz * offset, road.y + 0.75, z + dx * offset)?.ring) road.driveable = false;
          if (road.bikeable && this.world.solidAt(x - dz * curb, road.y + 0.70, z + dx * curb)?.ring) road.bikeable = false;
          if (!road.driveable && !road.bikeable) return;
        }
      }
    }
  }
  pickRoad(near, bike = false) {
    let fallback;
    for (let tries = 0; tries < 40; tries++) {
      let r = Math.random() * this.wsum, i = 0;
      while (i < this.roads.length - 1 && r >= this.weights[i]) { r -= this.weights[i]; i++; }
      const road = this.roads[i];
      if (bike && !road.bikeable) continue;
      fallback = i;
      if (!near) return i;
      const mx = road.p[Math.floor(road.p.length / 4) * 2], mz = road.p[Math.floor(road.p.length / 4) * 2 + 1];
      if (Math.hypot(mx - this.focus.x, mz - this.focus.z) < 420) return i;
    }
    return fallback ?? this.roads.findIndex(r => bike ? r.bikeable : r.driveable);
  }
  spawn(c, anywhere, player) {
    const candidate = {}, pose = {};
    const actor = player ? actorFootprint(0.8, player.riding ? player.heading : undefined) : null;
    for (let i = 0; i < 10; i++) {
      candidate.road = this.pickRoad(!anywhere);
      candidate.dir = Math.random() < 0.5 ? 1 : -1;
      candidate.t = Math.random() * this.roads[candidate.road].len;
      this.pos(candidate, pose);
      // Avoid materializing in the crosswalk or on top of a queue. Retain
      // a final fallback for short, isolated stretches with very few choices.
      if (i < 9 && (player && (pose.x - player.x) ** 2 + (pose.z - player.z) ** 2 < 35 ** 2 ||
        this.cars.some(o => o !== c && candidate.road === o.road && candidate.dir === o.dir &&
          Math.abs(o.t - candidate.t) < (c.len + o.len) / 2 + 5))) continue;
      if (!actor || !overlapsVehicle(c.kind, pose, player, player.y, actor, 1.75)) {
        Object.assign(c, candidate, { v: c.vmax * 0.6, prevV: c.vmax * 0.6, prevH: null, brake: 0, pitch: 0, steer: 0, gap: Infinity });
        return;
      }
    }
    c.t = THREE.MathUtils.clamp(c.t, 0, this.roads[c.road].len);
    c.v = 0;
  }
  pos(c, out) {
    const r = this.roads[c.road]; const t = Math.max(0, Math.min(r.len - 1e-3, c.t));
    let i = 0; while (i < r.seg.length - 2 && r.seg[i + 1] < t) i++;
    const f = (t - r.seg[i]) / Math.max(1e-6, r.seg[i + 1] - r.seg[i]);
    const ax = r.p[i * 2], az = r.p[i * 2 + 1], bx = r.p[i * 2 + 2], bz = r.p[i * 2 + 3];
    const dx = r.directions[i * 2] * c.dir, dz = r.directions[i * 2 + 1] * c.dir;
    const x = ax + (bx - ax) * f, z = az + (bz - az) * f;
    const bridge = r.name === 'Massachusetts Avenue' && this.world.bridge?.onDeck(x, z) ? this.world.bridge : null;
    // Wide streets have a dashed lane divider at w / 4. Use the middle
    // of the inner lane, continuing into the single bridge through lane.
    const lane = bridge ? 1.77 : this.laneOffset(r, x, dx, false, z, dz);
    out.x = x - dz * lane; out.z = z + dx * lane;
    out.y = (bridge || r.underpass)?.roadHeightAt(out.x, out.z) ?? r.y;
    out.hx = dx; out.hz = dz;
    return out;
  }
  signalGap(c, overhang) {
    if (!this.street) return Infinity;
    const road = this.roads[c.road];
    if (!road.stops) {
      road.stops = this.street.stopsFor(road);
      // A short connector may put the stop bar on the previous way.
      // Carry that limit back over a continuous, unbranched approach.
      for (const dir of [-1, 1]) {
        const end = dir === 1 ? road.p.length - 2 : 0;
        const links = this.ends.get(this.key(road.p[end], road.p[end + 1]));
        if (links?.length !== 2) continue;
        for (const [id, reverse] of links) {
          if (id === c.road) continue;
          const next = this.roads[id];
          for (const stop of this.street.stopsFor(next)) {
            if (stop.dir !== (reverse ? -1 : 1)) continue;
            const remaining = reverse ? next.len - stop.t : stop.t;
            if (remaining < 44) road.stops.push({ dir, t: dir > 0 ? road.len + remaining : -remaining, phase: stop.phase });
          }
        }
      }
    }
    let limit = Infinity;
    for (const stop of road.stops) {
      if (stop.dir !== c.dir) continue;
      const gap = (stop.t - c.t) * c.dir - overhang;
      if (gap < -0.001 || gap > 44) continue;
      const state = this.street.signalState(this.time, stop.phase);
      if (state === 'green' || (state === 'amber' && gap < c.v * 0.9 && c.v > 2.5)) continue;
      limit = Math.min(limit, Math.max(0, gap));
    }
    return limit;
  }
  update(dt, player, night, street, time) {
    this.street = street; this.time = time;
    this.focus.x = player.x; this.focus.z = player.z;
    const P = {};
    const actor = actorFootprint(0.47, player.riding ? player.heading : undefined);
    // Only cars sharing the segment and direction can affect following distance.
    for (const [reverse, forward] of this.lanes) { reverse.clear(); forward.clear(); }
    for (const c of this.cars) {
      this.pos(c, c);
      this.lanes[c.road][c.dir === 1 ? 1 : 0].add(c);
    }
    for (const c of this.cars) {
      let target = c.vmax;
      const stopGap = this.signalGap(c, c.len / 2);
      // Account for the velocity controller's response time on approach.
      if (stopGap < Infinity) target = Math.min(target, Math.sqrt(6.4 * stopGap + 0.64) - 0.8);
      // yield to the player and keep distance from the car ahead
      const px = player.x - c.x, pz = player.z - c.z;
      const ahead = px * c.hx + pz * c.hz, side = Math.abs(px * c.hz - pz * c.hx);
      if (ahead > 0 && ahead < 9 + c.len / 2 + actor.reach && side < 1.45 + actor.reach && Math.abs(player.y - c.y) < 2) target = 0;
      const lane = this.lanes[c.road][c.dir === 1 ? 1 : 0];
      c.gap = forwardGap(c, lane);
      // Ease into the following interval instead of slamming on the brakes
      // when the car ahead crosses a fixed threshold.
      target = Math.min(target, Math.max(0, (c.gap - 2) * 1.2));
      c.v += (target - c.v) * Math.min(1, dt * (target < c.v ? 4 : 0.8));
      if (dt > 0) c.v = Math.min(c.v, stopGap / dt, safeTravel(c.v * dt, c.gap) / dt);
      const prevRoad = c.road, prevDir = c.dir, prevT = c.t;
      let continuous = true;
      c.t += c.v * dt * c.dir;
      const r = this.roads[c.road];
      if (c.t < 0 || c.t > r.len) {
        continuous = false;
        // continue onto a connected road, else respawn near the player
        const ex = c.t > r.len ? r.p[r.p.length - 2] : r.p[0], ez = c.t > r.len ? r.p[r.p.length - 1] : r.p[1];
        const opts = (this.ends.get(this.key(ex, ez)) || []).filter(([i]) => i !== c.road && this.roads[i].driveable);
        const clear = opts.filter(([i, end]) => entryClear(c, this.lanes[i][end === 0 ? 1 : 0], this.roads[i].len, end));
        if (clear.length) { const [i, end] = clear[Math.floor(Math.random() * clear.length)]; c.road = i; c.dir = end === 0 ? 1 : -1; c.t = end === 0 ? 0.01 : this.roads[i].len - 0.01; }
        else if (opts.length) {
          // A connected road exists but every outgoing lane has a queue.
          // Hold on our own approach instead of jumping into a car or respawning.
          c.t = THREE.MathUtils.clamp(c.t, 0, r.len);
          c.v = 0;
        } else this.spawn(c, false, player);
      }
      if (px * px + pz * pz > 700 ** 2) { continuous = false; this.spawn(c, false, player); }
      this.pos(c, P);
      // A continuous advance can cross the rider even if both endpoints
      // are clear. Respawns and road changes only need a free destination.
      if (player.x >= Math.min(P.x, c.x) - 14 && player.x <= Math.max(P.x, c.x) + 14 &&
        player.z >= Math.min(P.z, c.z) - 14 && player.z <= Math.max(P.z, c.z) + 14) {
        const dx = P.x - c.x, dz = P.z - c.z;
        const headingStable = P.hx * c.hx + P.hz * c.hz > 0.998;
        const sweepsRider = continuous && headingStable && vehicleContact(c.kind, c,
          { x: player.x - dx, z: player.z - dz }, player, player.y, actor, 1.75);
        const occupiesRider = overlapsVehicle(c.kind, P, player, player.y, actor, 1.75);
        if ((sweepsRider || occupiesRider) && !overlapsVehicle(c.kind, c, player, player.y, actor, 1.75)) {
          c.road = prevRoad; c.dir = prevDir; c.t = prevT; c.v = 0;
          continue;
        }
      }
      const nextLane = this.lanes[c.road][c.dir === 1 ? 1 : 0];
      if (nextLane !== lane) { lane.delete(c); nextLane.add(c); }
      c.x = P.x; c.z = P.z; c.y = P.y; c.hx = P.hx; c.hz = P.hz;
    }
    rebuildMovingCells(this.movingCells, this.cars);
    // write instance matrices
    let wi = 0;
    for (const c of this.cars) {
      const md = this.models[c.kind];
      const h = Math.atan2(c.hx, c.hz);
      // steering from the turn rate; the body dips its nose when braking and squats when pulling away
      let dh = c.prevH === null ? 0 : h - c.prevH; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; c.prevH = h;
      const wb = c.len * 0.62; const steer = Math.max(-0.5, Math.min(0.5, (dh / Math.max(dt, 1e-3)) * wb / Math.max(c.v, 1.5)));
      c.steer += (steer - c.steer) * Math.min(1, dt * 6);
      const acc = (c.v - c.prevV) / Math.max(dt, 1e-3); c.prevV = c.v;
      const braking = acc < -0.65 || c.v < 0.25;
      c.brake = THREE.MathUtils.damp(c.brake, braking ? 1 : 0, braking ? 24 : 10, dt);
      md.brake.setX(c.idx, c.brake);
      c.pitch += (Math.max(-0.035, Math.min(0.035, -acc * 0.012)) - c.pitch) * Math.min(1, dt * 5);
      c.spin += c.v * dt / (0.34 * (md.m.wheels[0][2]));
      this.q.setFromAxisAngle(this.up, h);
      const road = this.roads[c.road];
      const grade = road.name === 'Massachusetts Avenue' && this.world.bridge?.onDeck(c.x, c.z) ? this.world.bridge : road.underpass;
      if (grade) {
        // Align the chassis with the chord between axles. Suspension pitch
        // then moves the body only, keeping every wheel on the pavement.
        const front = md.m.wheels[0][1], rear = md.m.wheels[2][1];
        const rise = grade.roadHeightAt(c.x + c.hx * front, c.z + c.hz * front) -
          grade.roadHeightAt(c.x + c.hx * rear, c.z + c.hz * rear);
        this.q.multiply(this.qa.setFromAxisAngle(this.xa, -Math.atan2(rise, front - rear)));
      }
      this.qb.copy(this.q).multiply(this.qa.setFromAxisAngle(this.xa, c.pitch));
      this.m.compose(this.pv.set(c.x, c.y, c.z), this.qb, this.s);
      md.paint.setMatrixAt(c.idx, this.m); md.fixed.setMatrixAt(c.idx, this.m); md.lights.setMatrixAt(c.idx, this.m);
      this.qSpin.setFromAxisAngle(this.xa, c.spin);
      const sin = Math.sin(h), cos = Math.cos(h);
      for (const [wx, wz, sc, front] of md.m.wheels) {
        this.qb.copy(this.q);
        if (front) this.qb.multiply(this.qa.setFromAxisAngle(this.up, c.steer));
        this.qb.multiply(this.qSpin);
        const x = c.x + cos * wx + sin * wz, z = c.z - sin * wx + cos * wz;
        const y = grade ? grade.roadHeightAt(x, z) : c.y;
        this.mw.compose(this.sv.set(x, y + 0.34 * sc, z), this.qb, this.pv.set(sc, sc, sc));
        this.wheelMesh.setMatrixAt(wi++, this.mw);
      }
    }
    this.wheelMesh.count = wi; this.wheelMesh.instanceMatrix.needsUpdate = true;
    for (const md of Object.values(this.models)) { md.paint.instanceMatrix.needsUpdate = true; md.fixed.instanceMatrix.needsUpdate = true; md.lights.instanceMatrix.needsUpdate = true; md.brake.needsUpdate = true; }
    this.lightMat.emissiveIntensity = 0.05 + night * 9;
    this.updateLighting(this, night);
  }
  *parkedNear(start, end, reach) {
    if (!this.parkedCells?.size) return;
    const pad = 3 + reach;
    const gx0 = Math.floor((Math.min(start.x, end.x) - pad) / PARKED_CELL), gz0 = Math.floor((Math.min(start.z, end.z) - pad) / PARKED_CELL);
    const gx1 = Math.floor((Math.max(start.x, end.x) + pad) / PARKED_CELL), gz1 = Math.floor((Math.max(start.z, end.z) + pad) / PARKED_CELL);
    for (let x = gx0; x <= gx1; x++) for (let z = gz0; z <= gz1; z++) {
      const cars = this.parkedCells.get(parkedKey(x, z));
      if (cars) yield* cars;
    }
  }

  carAt(x, z, r = 0.5, y = 0, height = 1.75, heading) {
    const point = { x, z };
    const actor = actorFootprint(r, heading);
    for (const i of movingCandidates(this.movingCells, point, point, actor.reach)) {
      const car = this.cars[i];
      if (overlapsVehicle(car.kind, car, point, y, actor, height)) return car;
    }
    for (const car of this.parkedNear(point, point, actor.reach)) if (overlapsVehicle(car.kind, car, point, y, actor, height)) return car;
    return null;
  }

  collide(pos, y, radius, prev = pos, height = 1.75) {
    if (!Number.isFinite(pos.heading)) return this.sweepVehicleBodies(pos, y, actorFootprint(radius), prev, height);
    const fromHeading = prev.heading ?? pos.heading;
    const rotation = headingChange(fromHeading, pos.heading);
    const steps = Math.max(1, Math.ceil(Math.abs(rotation) / 0.055));
    const dx = (pos.x - prev.x) / steps, dz = (pos.z - prev.z) / steps;
    let start = prev, hit = null;
    for (let i = 1; i <= steps; i++) {
      const next = { x: start.x + dx, z: start.z + dz };
      const actor = actorFootprint(radius, fromHeading + rotation * i / steps);
      hit = this.sweepVehicleBodies(next, y, actor, start, height) || hit;
      start = next;
    }
    pos.x = start.x; pos.z = start.z;
    return hit;
  }

  sweepVehicleBodies(pos, y, actor, prev, height) {
    let hit = null;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      // The original pass snapshots parked candidates before moving contacts.
      const parked = [...this.parkedNear(prev, pos, actor.reach)];
      const movingHit = sweepMoving(this.movingCells, this.cars, pos, prev, actor.reach, car => {
        const contact = vehicleContact(car.kind, car, pos, prev, y, actor, height);
        if (contact) {
          pos.x += contact.nx * contact.correction;
          pos.z += contact.nz * contact.correction;
        }
        return contact;
      });
      if (movingHit) { hit = movingHit; moved = true; }
      for (const car of parked) {
        const contact = vehicleContact(car.kind, car, pos, prev, y, actor, height);
        if (!contact) continue;
        pos.x += contact.nx * contact.correction;
        pos.z += contact.nz * contact.correction;
        hit = contact; moved = true;
      }
      if (!moved) break;
    }
    return hit;
  }
}

// ------------------------------------------------------------------ boat wakes
// Fixed history per hull; roughly 8 seconds of trail. Samples and rendered
// geometry are all in world coordinates so turns leave a natural curved wake.
export const WAKE_INTERVAL = .20, WAKE_LIFE = 7.5, WAKE_CAPACITY = 40;
export function wakeSamples(history, sample, dt) {
  const old = history.last;
  history.last = sample;
  for (const mark of history.samples) mark.age += dt;
  while (history.samples.length && history.samples[0].age >= WAKE_LIFE) history.samples.shift();
  if (!old || dt <= 0) return;
  const moved = Math.hypot(sample.x - old.x, sample.z - old.z);
  if (moved > 20 || dt > 1.25) {
    // A suspended tab or explicit teleport must not draw a wake across the river.
    history.samples.length = 0; history.elapsed = 0;
    return;
  }
  const speed = Number.isFinite(sample.speed) ? Math.max(0, sample.speed) : moved / dt;
  if (moved < .0001 || speed < .05) { history.elapsed = 0; return; }
  const elapsed = history.elapsed + dt;
  for (let t = WAKE_INTERVAL - history.elapsed; t <= dt + 1e-8; t += WAKE_INTERVAL) {
    const f = Math.min(1, Math.max(0, t / dt));
    const angle = old.h + Math.atan2(Math.sin(sample.h - old.h), Math.cos(sample.h - old.h)) * f;
    history.samples.push({
      x: old.x + (sample.x - old.x) * f,
      z: old.z + (sample.z - old.z) * f,
      h: angle, age: Math.max(0, dt - t), speed,
    });
    if (history.samples.length > WAKE_CAPACITY) history.samples.shift();
  }
  history.elapsed = elapsed - Math.floor((elapsed + 1e-8) / WAKE_INTERVAL) * WAKE_INTERVAL;
  history.elapsed = Math.max(0, history.elapsed);
}

function createBoatWakes(scene, boats) {
  // 2 sides * 2 triangles per sample pair. One draw call even with fourteen
  // boats, and the buffer never grows. No canvas assets or per-boat materials.
  const maxVertices = Math.max(1, boats.length) * (WAKE_CAPACITY - 1) * 12;
  const positions = new Float32Array(maxVertices * 3);
  const opacity = new Float32Array(maxVertices);
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const alpha = new THREE.BufferAttribute(opacity, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos); geo.setAttribute('wakeAlpha', alpha);
  geo.setDrawRange(0, 0);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { wakeColor: { value: new THREE.Color('#c5d8d1') } },
    vertexShader: /* glsl */`
      attribute float wakeAlpha;
      varying float vWakeAlpha;
      varying float vDepth;
      void main() {
        vWakeAlpha = wakeAlpha;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vDepth = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 wakeColor;
      varying float vWakeAlpha;
      varying float vDepth;
      void main() {
        float farFade = 1.0 - smoothstep(130.0, 300.0, vDepth);
        gl_FragColor = vec4(wakeColor, vWakeAlpha * farFade);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'Sailing and rowing wakes'; mesh.renderOrder = 1;
  mesh.frustumCulled = false; mesh.visible = false;
  scene.add(mesh);
  const history = boats.map(b => ({ samples: [], last: null, elapsed: 0, x: b.x, z: b.z }));
  let written = 0;
  function vertex(x, z, a) {
    if (written >= maxVertices) return;
    const start = written * 3;
    positions[start] = x; positions[start + 1] = WATER_Y + .017; positions[start + 2] = z;
    opacity[written++] = a;
  }
  function wavePoint(s, b, side, edge) {
    const width = (b.crew ? .12 : .38) + s.age * (b.crew ? .55 : .36);
    const thickness = .025 + .025 * s.age;
    const lateral = side * (width + edge * thickness);
    // The diverging bands spread laterally; old samples stay at their
    // original stern positions, never dragged with the boat.
    return {
      x: s.x + Math.cos(s.h) * lateral,
      z: s.z - Math.sin(s.h) * lateral,
      a: (b.crew ? .25 : .34) * Math.min(1, s.speed / (b.crew ? 3.8 : 1.8))
        * Math.pow(Math.max(0, 1 - s.age / WAKE_LIFE), 1.7),
    };
  }
  return dt => {
    written = 0;
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i], h = history[i], stern = b.crew ? 8.55 : 2.12;
      const speed = dt > 0 ? Math.hypot(b.x - h.x, b.z - h.z) / dt : 0;
      h.x = b.x; h.z = b.z;
      wakeSamples(h, { x: b.x - Math.sin(b.h) * stern, z: b.z - Math.cos(b.h) * stern, h: b.h, speed }, dt);
      for (let j = 1; j < h.samples.length; j++) {
        const a = h.samples[j - 1], c = h.samples[j];
        for (const side of [-1, 1]) {
          const al = wavePoint(a,b,side,-1), ar = wavePoint(a,b,side,1);
          const cl = wavePoint(c,b,side,-1), cr = wavePoint(c,b,side,1);
          vertex(al.x, al.z, al.a); vertex(ar.x, ar.z, ar.a); vertex(cl.x, cl.z, cl.a);
          vertex(ar.x, ar.z, ar.a); vertex(cr.x, cr.z, cr.a); vertex(cl.x, cl.z, cl.a);
        }
      }
    }
    geo.setDrawRange(0, written);
    mesh.visible = written > 0;
    if (written) { pos.needsUpdate = true; alpha.needsUpdate = true; }
  };
}

// ------------------------------------------------------------------ boats
export class Boats {
  constructor(scene, world) {
    this.world = world; this.boats = [];
    this.crewTransform = new THREE.Object3D();
    const hull = merge([
      { geo: RB, m: M(0, 0.25, 0, 1.6, 0.5, 4.2), color: '#f4f2ec' },
      { geo: BOX, m: M(0, 0.52, -0.3, 1.2, 0.08, 2.4), color: '#c8b48c' },
      { geo: new THREE.CylinderGeometry(0.05, 0.06, 6.5, 6), m: M(0, 3.7, 0.4), color: '#d9d9d6' },
      { geo: new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), m: M(0, 1.3, -0.8, 1, 1, 1, Math.PI / 2, 0, 0), color: '#d9d9d6' },
    ]);
    const sailG = new THREE.BufferGeometry();
    sailG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.9, 0.35, 0, 6.8, 0.35, 0, 0.95, -2.1, 0, 0.9, 0.5, 0, 5.2, 0.5, 0, 0.9, 1.9], 3));
    sailG.computeVertexNormals();
    // Make a lightweight tapered racing hull with a rounded underside and a
    // narrow dark cockpit. Length is unchanged so wake/stern placement stays put.
    const hullShape = new THREE.BufferGeometry();
    const vertices = [], indices = [], segments = 28, sides = 8;
    for (let i = 0; i <= segments; i++) {
      const z = CREW_LENGTH * (i / segments - .5), w = shellHalfWidth(z);
      for (let k = 0; k < sides; k++) {
        const a = k * Math.PI * 2 / sides;
        vertices.push(w * Math.cos(a), .13 + .14 * Math.sin(a) * (.45 + .55 * w / .28), z);
      }
    }
    for (let i = 0; i < segments; i++) for (let k = 0; k < sides; k++) {
      const a = i * sides + k, b = i * sides + (k+1)%sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides);
    }
    hullShape.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    hullShape.setIndex(indices); hullShape.computeVertexNormals();
    const riggers = [];
    for (let i=0; i<CREW_SEATS; i++) {
      const side = oarSide(i), z = seatZ(i);
      riggers.push(box('#202b30',0,.28,z,.39,.06,.49));
      // A fixed rigger reaches the alternating oarlocks; oars pivot there.
      for (const dz of [-.20,.20]) {
        const dx = side * .65;
        riggers.push({geo:BOX,color:'#858e93',m:M(side*.48,.31,z+dz*.5,
          Math.hypot(dx,dz),.035,.035,0,-Math.atan2(-dz,dx),0)});
      }
      riggers.push(box('#56666a',side*OAR_LOCK_X,OAR_LOCK_Y,z,.12,.075,.10));
    }
    riggers.push(box('#5d6c71',0,.24,5.9,.29,.05,.90));
    const shell = merge([
      {geo:hullShape,m:new THREE.Matrix4(),color:'#f0efe9'},
      box('#922737',0,.271,-.45,.19,.024,13.5),
      ...riggers
    ]);
    // Shared instance geometry for all eight moving blades; orient +X away
    // from each oarlock. A dark shaft and broad red/white blade read at distance.
    const oarG = merge([
      box('#343b3d',.97,0,0,2.48,.045,.055),
      box('#e5e2d6',-.35,0,0,.55,.050,.06),
      {geo:RB,m:M(OAR_BLADE_X,0,0,.47,.028,.34),color:'#f1ead4'},
      box('#8d2632',OAR_BLADE_X+.04,.017,0,.17,.018,.36),
    ]);
    const rowerG = merge([
      {geo:RB,m:M(0,.24,0,.31,.45,.20),color:'#8b1f2b'},
      {geo:SPH,m:M(0,.55,0,.105,.12,.105),color:'#e0b48f'},
      box('#272b30',0,.04,.02,.30,.14,.26),
      // Fixed arm silhouettes follow the torso and individual sliding seat.
      box('#dfb78e',-.15,.26,-.16,.075,.10,.37,.7),
      box('#dfb78e',.15,.26,-.16,.075,.10,.37,.7)
    ]);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xfbfaf5, roughness: 0.7, side: THREE.DoubleSide });
    const add = (geo, m) => { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; return mesh; };
    const spots = [];
    for (let tries = 0; tries < 400 && spots.length < 14; tries++) {
      const x = -700 + Math.random() * 1400, z = 150 + Math.random() * 500;
      if (world.typeAt(x, z) === 1 && world.typeAt(x + 12, z) === 1 && world.typeAt(x - 12, z) === 1 && world.typeAt(x, z + 12) === 1 && world.typeAt(x, z - 12) === 1) spots.push([x, z]);
    }
    spots.forEach(([x, z], i) => {
      const g = new THREE.Group();
      const crew = i % 5 === 4;
      if (crew) {
        g.add(add(shell, mat));
        const oars = new THREE.InstancedMesh(oarG, mat, CREW_SEATS);
        const athletes = new THREE.InstancedMesh(rowerG, mat, CREW_SEATS);
        oars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        athletes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        oars.castShadow = athletes.castShadow = true;
        // Conservative local bounds cover every pose without per-frame recomputation.
        oars.boundingSphere = new THREE.Sphere(V(0,.4,0),10.2);
        athletes.boundingSphere = new THREE.Sphere(V(0,.4,0),7.0);
        g.add(oars, athletes);
        g.userData.rowing = {oars, athletes, pose: {}};
        this.poseCrew(g.userData.rowing, 0);
      }
      else { g.add(add(hull, mat)); const s = add(sailG, sailMat); g.add(s); g.userData.sail = s; }
      g.position.set(x, WATER_Y, z);
      scene.add(g);
      this.boats.push({ g, x, z, h: Math.random() * Math.PI * 2, v: crew ? 4.2 : 1.6 + Math.random(), crew, turn: (Math.random() - 0.5) * 0.08, ph: Math.random() * 10 });
    });
    this.updateWakes = createBoatWakes(scene, this.boats);
  }
  poseCrew(crew, t) {
    const pose = crewPose(t,crew.pose), object = this.crewTransform;
    for(let i=0;i<CREW_SEATS;i++) {
      const side = oarSide(i), z = seatZ(i);
      object.position.set(side*OAR_LOCK_X,OAR_LOCK_Y,z);
      // Mirroring by yaw rather than negative scaling keeps normals correct.
      // A local rotation about the shaft feathers the blade on recovery.
      object.rotation.set(pose.feather,
        (side < 0 ? Math.PI : 0) - side*pose.sweep,
        pose.elevation,'YZX');
      object.updateMatrix(); crew.oars.setMatrixAt(i,object.matrix);
      object.position.set(0,.30,z+pose.slide);
      object.rotation.set(-pose.lean,0,0);
      object.updateMatrix(); crew.athletes.setMatrixAt(i,object.matrix);
    }
    crew.oars.instanceMatrix.needsUpdate = true;
    crew.athletes.instanceMatrix.needsUpdate = true;
  }
  update(dt, t) {
    for (const b of this.boats) {
      b.h += b.turn * dt;
      const nx = b.x + Math.sin(b.h) * b.v * dt, nz = b.z + Math.cos(b.h) * b.v * dt;
      const ahead = [nx + Math.sin(b.h) * 14, nz + Math.cos(b.h) * 14];
      if (this.world.typeAt(...ahead) !== 1) { b.h += dt * 0.9; b.turn = -b.turn; }
      else { b.x = nx; b.z = nz; }
      if (Math.random() < dt * 0.05) b.turn = (Math.random() - 0.5) * 0.08;
      b.g.position.set(b.x, WATER_Y + Math.sin(t * 1.3 + b.ph) * 0.06, b.z);
      b.g.rotation.set(Math.sin(t * 0.9 + b.ph) * 0.03, b.h, b.crew ? 0 : -0.16 + Math.sin(t * 0.7 + b.ph) * 0.04);
      if (b.g.userData.rowing) this.poseCrew(b.g.userData.rowing, t + b.ph);
    }
    this.updateWakes(dt);
  }
}
