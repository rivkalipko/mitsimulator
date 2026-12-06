// Cars on the streets and boats on the Charles.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { hash1, WATER_Y } from './world.js';
import { actorFootprint, overlapsVehicle, vehicleContact } from './vehicle-contact.js';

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
    return {
      len: 12, speed: 8,
      paint: merge([{ geo: RB, m: M(0, 1.7, 0, 2.55, 2.7, 12) }]),
      fixed: merge([
        { geo: BOX, m: M(0, 2.15, 0.2, 2.58, 1.0, 10.6), color: '#1d2730' },
        { geo: BOX, m: M(0, 2.0, 5.98, 2.3, 1.4, 0.06), color: '#1d2730' },
        { geo: BOX, m: M(0, 0.62, 0, 2.6, 0.3, 11.6), color: '#3a3d40' },
      ]),
      wheels: [[1.1, 4.2, 1.45, 1], [-1.1, 4.2, 1.45, 1], [1.1, -3.8, 1.45, 0], [-1.1, -3.8, 1.45, 0]],
      lights: merge([
        { geo: SPH, m: M(0.9, 0.9, 6.0, 0.16, 0.12, 0.05), color: '#fff6dc' }, { geo: SPH, m: M(-0.9, 0.9, 6.0, 0.16, 0.12, 0.05), color: '#fff6dc' },
        { geo: SPH, m: M(0.95, 0.9, -6.0, 0.14, 0.18, 0.05), color: '#ff2a1a' }, { geo: SPH, m: M(-0.95, 0.9, -6.0, 0.14, 0.18, 0.05), color: '#ff2a1a' },
      ]),
    };
  }
  // side profiles (z forward, y up), extruded across the car's width with rounded edges
  const PROFILES = {
    sedan: { L: 4.6, body: [[-2.3, 0.32], [2.3, 0.32], [2.34, 0.58], [2.22, 0.8], [1.05, 0.95], [0.28, 1.42], [-0.95, 1.42], [-1.72, 1.0], [-2.3, 0.96], [-2.34, 0.58]],
      glass: [[1.0, 0.97], [0.3, 1.39], [-0.92, 1.39], [-1.68, 1.0]], belt: 0.97, head: 0.72, tail: 0.86 },
    suv: { L: 4.85, body: [[-2.4, 0.4], [2.4, 0.4], [2.44, 0.7], [2.36, 1.02], [1.25, 1.12], [0.55, 1.78], [-2.1, 1.8], [-2.38, 1.62], [-2.44, 0.7]],
      glass: [[1.2, 1.14], [0.57, 1.75], [-2.05, 1.77], [-2.32, 1.58], [-2.34, 1.14]], belt: 1.14, head: 0.88, tail: 1.2 },
    van: { L: 5.2, body: [[-2.6, 0.38], [2.6, 0.38], [2.64, 0.7], [2.56, 1.05], [1.95, 1.25], [1.35, 2.05], [-2.55, 2.08], [-2.64, 1.9], [-2.64, 0.7]],
      glass: [[1.9, 1.27], [1.37, 2.0], [0.6, 2.02], [0.6, 1.3]], belt: 1.27, head: 0.92, tail: 1.3 },
  };
  const pr = PROFILES[kind] || PROFILES.sedan; const L = pr.L, W = 1.84;
  const extrude = (pts, depth, bevel) => {
    const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
    g.rotateY(-Math.PI / 2); g.translate(depth / 2, 0, 0); g.computeVertexNormals();
    return g;
  };
  const glassPts = [...pr.glass, [pr.glass[pr.glass.length - 1][0], pr.belt], [pr.glass[0][0], pr.belt]];
  const wz = [L * 0.31, -L * 0.31];
  return {
    len: L, speed: 11,
    paint: merge([{ geo: extrude(pr.body, W - 0.14, 0.07), m: new THREE.Matrix4() }]),
    fixed: merge([
      { geo: extrude(glassPts, W - 0.1, 0.035), m: M(0, 0.012, 0), color: '#18222b' },
      { geo: BOX, m: M(0, 0.45, L / 2 + 0.02, W * 0.86, 0.2, 0.1), color: '#26292c' },
      { geo: BOX, m: M(0, 0.45, -L / 2 - 0.02, W * 0.86, 0.2, 0.1), color: '#26292c' },
      { geo: BOX, m: M(0, pr.head - 0.12, L / 2 + 0.03, W * 0.42, 0.12, 0.04), color: '#1a1c1e' },
    ]),
    wheels: [[0.84, wz[0], 1, 1], [-0.84, wz[0], 1, 1], [0.84, wz[1], 1, 0], [-0.84, wz[1], 1, 0]],
    lights: merge([
      { geo: SPH, m: M(0.64, pr.head, L / 2 + 0.03, 0.2, 0.07, 0.05), color: '#fff6dc' }, { geo: SPH, m: M(-0.64, pr.head, L / 2 + 0.03, 0.2, 0.07, 0.05), color: '#fff6dc' },
      { geo: SPH, m: M(0.66, pr.tail, -L / 2 - 0.03, 0.2, 0.07, 0.05), color: '#ff2a1a' }, { geo: SPH, m: M(-0.66, pr.tail, -L / 2 - 0.03, 0.2, 0.07, 0.05), color: '#ff2a1a' },
    ]),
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
    this.lightMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;'); };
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
      return { p, seg, directions, len: L, w: r.w, k: r.k, y: 0.04, name: r.n || '' };
    }).filter((r) => r.len > 25);
    this.ends = new Map();
    const key = (x, z) => Math.round(x / 3) + ',' + Math.round(z / 3);
    this.roads.forEach((r, i) => { for (const [x, z, end] of [[r.p[0], r.p[1], 0], [r.p[r.p.length - 2], r.p[r.p.length - 1], 1]]) { const k = key(x, z); let a = this.ends.get(k); if (!a) { a = []; this.ends.set(k, a); } a.push([i, end]); } });
    this.key = key;
    this.weights = this.roads.map((r) => r.len * ({ primary: 4, trunk: 4, secondary: 3, tertiary: 2, motorway: 4 }[r.k] || 0.6));
    this.wsum = this.weights.reduce((a, b) => a + b, 0);
    this.cars = [];
    this.parkedCells = new Map();
    const perKind = { sedan: Math.floor(count * 0.55), suv: Math.floor(count * 0.28), van: Math.floor(count * 0.12), bus: Math.max(2, Math.floor(count * 0.05)) };
    for (const k of kinds) {
      const m = carKind(k); const n = perKind[k];
      const paint = new THREE.InstancedMesh(m.paint, this.paintMat, n), fixed = new THREE.InstancedMesh(m.fixed, this.fixedMat, n), lights = new THREE.InstancedMesh(m.lights, this.lightMat, n);
      for (const im of [paint, fixed, lights]) { im.castShadow = im !== lights; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
      scene.add(paint, fixed, lights);
      this.models[k] = { m, paint, fixed, lights };
      for (let i = 0; i < n; i++) {
        const car = { kind: k, idx: i, len: m.len, vmax: (k === 'bus' ? 7.5 : 9 + hash1(i * 3.1 + k.length) * 5), v: 0 };
        paint.setColorAt(i, new THREE.Color(k === 'bus' ? '#d8d6cf' : PAINT[Math.floor(hash1(i * 7.7 + k.length * 3) * PAINT.length)]));
        this.cars.push(car);
      }
      if (paint.instanceColor) paint.instanceColor.needsUpdate = true;
    }
    this.night = 0;
    // wheels are their own instanced mesh so they can spin with distance and steer into corners
    this.wheelMesh = new THREE.InstancedMesh(WHEEL_G, this.fixedMat, this.cars.length * 4); this.wheelMesh.castShadow = true; this.wheelMesh.frustumCulled = false;
    this.wheelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.wheelMesh);
    for (const c of this.cars) { c.spin = Math.random() * 6; c.steer = 0; c.pitch = 0; c.prevH = null; c.prevV = 0; }
    this.qa = new THREE.Quaternion(); this.qb = new THREE.Quaternion(); this.qSpin = new THREE.Quaternion(); this.mw = new THREE.Matrix4(); this.xa = new THREE.Vector3(1, 0, 0); this.sv = new THREE.Vector3();
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(1, 1, 1); this.pv = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    this.focus = { x: 0, z: 0 };
    this.lanes = this.roads.map(() => [new Set(), new Set()]);
    for (const c of this.cars) { this.spawn(c, true); this.pos(c, c); }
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
      slots.forEach(({ x, y, z, heading }, i) => {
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
  pickRoad(near) {
    for (let tries = 0; tries < 40; tries++) {
      let r = Math.random() * this.wsum, i = 0;
      while (i < this.roads.length - 1 && r > this.weights[i]) { r -= this.weights[i]; i++; }
      const road = this.roads[i];
      if (!near) return i;
      const mx = road.p[Math.floor(road.p.length / 4) * 2], mz = road.p[Math.floor(road.p.length / 4) * 2 + 1];
      if (Math.hypot(mx - this.focus.x, mz - this.focus.z) < 420) return i;
    }
    return Math.floor(Math.random() * this.roads.length);
  }
  spawn(c, anywhere, player) {
    const candidate = {}, pose = {};
    const actor = player ? actorFootprint(0.8, player.riding ? player.heading : undefined) : null;
    for (let i = 0; i < 10; i++) {
      candidate.road = this.pickRoad(!anywhere);
      candidate.dir = Math.random() < 0.5 ? 1 : -1;
      candidate.t = Math.random() * this.roads[candidate.road].len;
      this.pos(candidate, pose);
      if (!actor || !overlapsVehicle(c.kind, pose, player, player.y, actor, 1.75)) {
        Object.assign(c, candidate, { v: c.vmax * 0.6 });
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
    const lane = bridge ? 1.77 : Math.min(r.w / 4, 3.2);
    out.x = x - dz * lane; out.z = z + dx * lane; out.y = bridge ? bridge.roadHeightAt(x, z) : r.y; out.hx = dx; out.hz = dz;
    return out;
  }
  update(dt, player, night) {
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
      // yield to the player and keep distance from the car ahead
      const px = player.x - c.x, pz = player.z - c.z;
      const ahead = px * c.hx + pz * c.hz, side = Math.abs(px * c.hz - pz * c.hx);
      if (ahead > 0 && ahead < 9 + c.len / 2 + actor.reach && side < 1.45 + actor.reach && Math.abs(player.y - c.y) < 2) target = 0;
      const lane = this.lanes[c.road][c.dir === 1 ? 1 : 0];
      for (const o of lane) {
        const d = (o.t - c.t) * c.dir;
        if (d > 0 && d < 7 + (c.len + o.len) / 2) target = Math.min(target, Math.max(0, (d - (c.len + o.len) / 2 - 2) * 1.2));
      }
      c.v += (target - c.v) * Math.min(1, dt * (target < c.v ? 4 : 0.8));
      const prevRoad = c.road, prevDir = c.dir, prevT = c.t;
      let continuous = true;
      c.t += c.v * dt * c.dir;
      const r = this.roads[c.road];
      if (c.t < 0 || c.t > r.len) {
        continuous = false;
        // continue onto a connected road, else respawn near the player
        const ex = c.t > r.len ? r.p[r.p.length - 2] : r.p[0], ez = c.t > r.len ? r.p[r.p.length - 1] : r.p[1];
        const opts = (this.ends.get(this.key(ex, ez)) || []).filter(([i]) => i !== c.road);
        if (opts.length) { const [i, end] = opts[Math.floor(Math.random() * opts.length)]; c.road = i; c.dir = end === 0 ? 1 : -1; c.t = end === 0 ? 0.01 : this.roads[i].len - 0.01; }
        else this.spawn(c, false, player);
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
      c.pitch += (Math.max(-0.035, Math.min(0.035, -acc * 0.012)) - c.pitch) * Math.min(1, dt * 5);
      c.spin += c.v * dt / (0.34 * (md.m.wheels[0][2]));
      this.q.setFromAxisAngle(this.up, h);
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
        this.mw.compose(this.sv.set(x, c.y + 0.34 * sc, z), this.qb, this.pv.set(sc, sc, sc));
        this.wheelMesh.setMatrixAt(wi++, this.mw);
      }
    }
    this.wheelMesh.count = wi; this.wheelMesh.instanceMatrix.needsUpdate = true;
    for (const md of Object.values(this.models)) { md.paint.instanceMatrix.needsUpdate = true; md.fixed.instanceMatrix.needsUpdate = true; md.lights.instanceMatrix.needsUpdate = true; }
    this.lightMat.emissiveIntensity = 0.05 + night * 9;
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
    for (const car of this.cars) if (overlapsVehicle(car.kind, car, point, y, actor, height)) return car;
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
      for (const car of [...this.cars, ...this.parkedNear(prev, pos, actor.reach)]) {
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

// ------------------------------------------------------------------ boats
export class Boats {
  constructor(scene, world) {
    this.world = world; this.boats = [];
    const hull = merge([
      { geo: RB, m: M(0, 0.25, 0, 1.6, 0.5, 4.2), color: '#f4f2ec' },
      { geo: BOX, m: M(0, 0.52, -0.3, 1.2, 0.08, 2.4), color: '#c8b48c' },
      { geo: new THREE.CylinderGeometry(0.05, 0.06, 6.5, 6), m: M(0, 3.7, 0.4), color: '#d9d9d6' },
      { geo: new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), m: M(0, 1.3, -0.8, 1, 1, 1, Math.PI / 2, 0, 0), color: '#d9d9d6' },
    ]);
    const sailG = new THREE.BufferGeometry();
    sailG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.9, 0.35, 0, 6.8, 0.35, 0, 0.95, -2.1, 0, 0.9, 0.5, 0, 5.2, 0.5, 0, 0.9, 1.9], 3));
    sailG.computeVertexNormals();
    const shell = merge([
      { geo: RB, m: M(0, 0.15, 0, 0.55, 0.3, 17), color: '#f0efe9' },
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ geo: RB, m: M(0, 0.55, -6 + k * 1.6, 0.36, 0.6, 0.3), color: k % 2 ? '#8b1f2b' : '#9a2533' })),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ geo: SPH, m: M(0, 0.98, -6 + k * 1.6, 0.11, 0.12, 0.11), color: '#e0b48f' })),
    ]);
    const oarG = merge([0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ geo: BOX, m: M(k % 2 ? 1.6 : -1.6, 0.45, -6 + k * 1.6, 3.0, 0.04, 0.06), color: '#e9e4d6' })));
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
      if (crew) { g.add(add(shell, mat)); const oars = add(oarG, mat); g.add(oars); g.userData.oars = oars; }
      else { g.add(add(hull, mat)); const s = add(sailG, sailMat); g.add(s); g.userData.sail = s; }
      g.position.set(x, WATER_Y, z);
      scene.add(g);
      this.boats.push({ g, x, z, h: Math.random() * Math.PI * 2, v: crew ? 4.2 : 1.6 + Math.random(), crew, turn: (Math.random() - 0.5) * 0.08, ph: Math.random() * 10 });
    });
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
      if (b.g.userData.oars) b.g.userData.oars.rotation.y = Math.sin(t * 3.2 + b.ph) * 0.25;
    }
  }
}
