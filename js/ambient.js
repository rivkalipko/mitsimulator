// Ambient life: flocks of birds wheeling over campus and squirrels hopping across the lawns near the player.
import * as THREE from 'three';
import { hash1, STEP } from './world.js';
import { uploadInstancePrefix } from './instance-prefix-upload.mjs';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- birds
// One instanced mesh; each bird's wings flap in the vertex shader from its instance id, so a flock costs one draw call.
export class Birds {
  constructor(scene, flocks = 4, perFlock = 11) {
    const g = new THREE.BufferGeometry();
    // body along +z, two wings out to the sides; the 'tip' attribute is 1 on the wing tips
    const P = [
      0, 0, 0.18, -0.03, 0, -0.14, 0.03, 0, -0.14, // body
      0, 0, 0.06, -0.42, 0.0, -0.04, 0, 0, -0.08, // left wing
      0, 0, 0.06, 0, 0, -0.08, 0.42, 0.0, -0.04, // right wing
      -0.03, 0, -0.14, 0.03, 0, -0.14, 0, 0, -0.26, // tail
    ];
    const tip = [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
    g.computeVertexNormals();
    this.time = { value: 0 };
    const mat = new THREE.MeshBasicMaterial({ color: 0x23262b, side: THREE.DoubleSide, fog: true });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.time;
      sh.vertexShader = 'uniform float uTime; attribute float tip;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = uTime * 9.0 + float(gl_InstanceID) * 1.93;
        float glide = step(0.0, sin(uTime * 0.7 + float(gl_InstanceID) * 0.61)); // some birds glide for a while
        transformed.y += tip * mix(sin(ph) * 0.26, 0.04, glide);`);
    };
    mat.customProgramCacheKey = () => 'birds-v1';
    this.n = flocks * perFlock;
    this.mesh = new THREE.InstancedMesh(g, mat, this.n); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.name = 'Ambient bird flocks';
    scene.add(this.mesh);
    this.flocks = [];
    for (let f = 0; f < flocks; f++) {
      const birds = [];
      for (let k = 0; k < perFlock; k++) birds.push({ ox: (hash1(f * 31 + k) - 0.5) * 18, oy: (hash1(f * 17 + k * 3) - 0.5) * 6, oz: (hash1(f * 7 + k * 5) - 0.5) * 18, ph: hash1(k * 2.3 + f) * TAU, x: 0, y: 60, z: 0, hx: 0, hz: 1 });
      this.flocks.push({ birds, a: hash1(f * 4.4) * TAU, r: 90 + hash1(f * 2.1) * 160, h: 38 + hash1(f * 5.7) * 45, cx: (hash1(f * 9.1) - 0.5) * 600, cz: (hash1(f * 3.3) - 0.5) * 500, speed: 0.05 + hash1(f * 6.6) * 0.04 });
    }
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(1.6, 1.6, 1.6);
  }
  update(dt, t, focus, night) {
    this.time.value = t; this.mesh.visible = night < 0.6;
    let i = 0;
    for (const f of this.flocks) {
      // each flock wheels around a slowly drifting centre near the player
      f.a += f.speed * dt;
      f.cx += ((focus.x + Math.sin(t * 0.013 + f.r) * 200) - f.cx) * dt * 0.02; f.cz += ((focus.z + Math.cos(t * 0.011 + f.h) * 200) - f.cz) * dt * 0.02;
      const lx = f.cx + Math.cos(f.a) * f.r, lz = f.cz + Math.sin(f.a) * f.r * 0.7, ly = f.h + Math.sin(t * 0.21 + f.r) * 8;
      for (const b of f.birds) {
        const tx = lx + b.ox + Math.sin(t * 0.9 + b.ph) * 2.5, ty = ly + b.oy + Math.sin(t * 1.3 + b.ph) * 1.2, tz = lz + b.oz + Math.cos(t * 0.8 + b.ph) * 2.5;
        const vx = (tx - b.x), vy = (ty - b.y), vz = (tz - b.z);
        const k = Math.min(1, dt * 1.5); b.x += vx * k; b.y += vy * k; b.z += vz * k;
        const l = Math.hypot(vx, vz); if (l > 0.05) { b.hx += (vx / l - b.hx) * Math.min(1, dt * 3); b.hz += (vz / l - b.hz) * Math.min(1, dt * 3); }
        // Keep every flight state update above, including the heading, while
        // the flock is hidden at night. The next visible frame rewrites all
        // instance matrices from current state, with no dawn discontinuity.
        if(!this.mesh.visible)continue;
        const yaw = Math.atan2(b.hx, b.hz), bank = Math.max(-0.6, Math.min(0.6, -(b.hx * vz - b.hz * vx) * 0.05));
        this.q.setFromEuler(this.e.set(Math.max(-0.4, Math.min(0.4, -vy * 0.05)), yaw, bank, 'YXZ'));
        this.m.compose(this.p.set(b.x, b.y, b.z), this.q, this.s); this.mesh.setMatrixAt(i++, this.m);
      }
    }
    if(this.mesh.visible)this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- squirrels
function squirrelGeometry() {
  const parts = [];
  const add = (geo, m, c) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); const col = new THREE.Color(c); const n = g.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); parts.push(g); };
  const S = new THREE.SphereGeometry(1, 10, 8);
  const M = (x, y, z, sx, sy, sz, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, sy, sz));
  const fur = '#7b6a5c', belly = '#cdbfae';
  add(S, M(0, 0.11, 0, 0.065, 0.07, 0.12, -0.3), fur);
  add(S, M(0, 0.1, 0.03, 0.05, 0.05, 0.08, -0.3), belly);
  add(S, M(0, 0.17, 0.11, 0.045, 0.045, 0.055), fur);
  add(S, M(0.025, 0.215, 0.1, 0.012, 0.022, 0.01), fur); add(S, M(-0.025, 0.215, 0.1, 0.012, 0.022, 0.01), fur);
  add(S, M(0.02, 0.18, 0.155, 0.008, 0.008, 0.008), '#111'); add(S, M(-0.02, 0.18, 0.155, 0.008, 0.008, 0.008), '#111');
  // the bushy tail curls up over the back
  add(S, M(0, 0.12, -0.13, 0.05, 0.06, 0.07, 0.6), '#8a7868'); add(S, M(0, 0.21, -0.17, 0.055, 0.075, 0.05, 0.2), '#8a7868'); add(S, M(0, 0.29, -0.14, 0.045, 0.05, 0.04, -0.4), '#968474');
  const merged = new THREE.BufferGeometry();
  let n = 0; for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const p of parts) { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3)); merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return merged;
}
// A small fixed budget prevents the whole flock searching routes on a single
// frame (e.g. immediately after teleporting to a lawn).
export const SQUIRREL_PROBE_BUDGET = 6;
export class Squirrels {
  constructor(scene, world, count = 22) {
    this.world = world; this.list = []; this.probeCursor = 0;
    this.mesh = new THREE.InstancedMesh(squirrelGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), count);
    this.mesh.name = 'Ambient squirrels'; this.mesh.count=0;
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.mesh);
    for (let i = 0; i < count; i++) this.list.push({ x: 0, z: 0, y: 0, h: 0, state: 'sit', t: 0, hop: 0, from: null, to: null, alive: false, retry: 0, fleeRetry: 0 });
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(1.25, 1.25, 1.25);
  }
  surface(x, z) {
    const w = this.world;
    if (w.typeAt(x, z) !== 3 || w.isWater(x, z)) return null;
    const y = w.groundSurfaceAt(x, z);
    if (!Number.isFinite(y) || w.solidAt(x, y + .14, z)) return null;
    // Keep the small animal clear of railings, walls and fixtures too.
    if (w.collide({ x, z }, y, .10, .25)) return null;
    return y;
  }
  route(from, to, first = undefined, last = undefined) {
    const dist = Math.hypot(to.x - from.x, to.z - from.z);
    if (dist < .18) return false;
    const count = Math.ceil(dist / .30);
    let y = first === undefined ? this.surface(from.x, from.z) : first;
    if (y === null) return false;
    for (let j = 1; j <= count; j++) {
      const f = j / count;
      const next = j === count && last !== undefined ? last
        : this.surface(from.x + (to.x - from.x) * f, from.z + (to.z - from.z) * f);
      if (next === null || Math.abs(next - y) > Math.min(STEP, .27)) return false;
      y = next;
    }
    return true;
  }
  // Somewhere on a lawn near (x,z). Validate the whole walking route when
  // selecting movement targets; spawning does not need to pathfind.
  spot(x, z, r0, r1, from = null, start = undefined) {
    for (let k = 0; k < (from ? 5 : 12); k++) {
      const a = Math.random() * TAU, r = r0 + Math.random() * (r1 - r0); const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const y = this.surface(px, pz);
      if (y !== null && (!from || this.route(from, { x: px, z: pz }, start, y)))
        return { x: px, y, z: pz };
    }
    return null;
  }
  update(dt, player) {
    let i = 0, budget = SQUIRREL_PROBE_BUDGET;
    const count = this.list.length, start = this.probeCursor ?? 0;
    for (let k = 0; k < count; k++) {
      const s = this.list[(start + k) % count];
      if (!s.alive || Math.hypot(s.x - player.x, s.z - player.z) > 70) {
        s.alive = false; s.retry -= dt;
        if (s.retry > 0 || budget === 0) continue;
        budget--;
        const sp = this.spot(player.x, player.z, 15, 60);
        if (!sp) { s.retry = 1 + Math.random() * 2; continue; }
        s.x = sp.x; s.z = sp.z; s.y = 0; s.alive = true; s.state = 'sit';
        s.retry = 0; s.fleeRetry = 0; s.t = Math.random() * 3; s.h = Math.random() * TAU;
      }
      // flee when the player comes close
      const dp = Math.hypot(s.x - player.x, s.z - player.z);
      if (s.state === 'sit') {
        s.t -= dt; s.fleeRetry = (s.fleeRetry ?? 0) - dt;
        if (budget > 0 && (s.t < 0 || (dp < 4 && s.fleeRetry <= 0))) {
          budget--;
          let tgt = null;
          const startY = this.surface(s.x, s.z);
          if (startY !== null && dp < 4) {
            const ux = dp > .01 ? (s.x - player.x) / dp : Math.sin(s.h);
            const uz = dp > .01 ? (s.z - player.z) / dp : Math.cos(s.h);
            tgt = this.spot(s.x + ux * 4, s.z + uz * 4, 1, 4, s, startY);
            // If there is a wall or water behind it, flee sideways instead.
            if (!tgt) tgt = this.spot(s.x - uz * 3, s.z + ux * 3, 1, 3, s, startY)
                        || this.spot(s.x + uz * 3, s.z - ux * 3, 1, 3, s, startY);
          } else if (startY !== null) tgt = this.spot(s.x, s.z, 1.5, 7, s, startY);
          if (tgt) { s.state = 'run'; s.from = { x: s.x, z: s.z }; s.to = tgt; s.hop = 0; s.dist = Math.hypot(tgt.x - s.x, tgt.z - s.z); s.speed = dp < 4 ? 6 : 2.6; s.h = Math.atan2(tgt.x - s.x, tgt.z - s.z); }
          else {
            s.t = 1 + Math.random() * 2;
            s.fleeRetry = .65 + Math.random() * .65;
          }
        }
        s.y = 0;
      } else {
        // bounding gait: a string of short hops toward the target
        s.hop += dt * s.speed;
        const f = Math.min(1, s.hop / s.dist);
        s.x = s.from.x + (s.to.x - s.from.x) * f; s.z = s.from.z + (s.to.z - s.from.z) * f;
        const ph = (s.hop / 0.45) % 1; s.y = Math.sin(ph * Math.PI) * 0.12;
        if (f >= 1) { s.state = 'sit'; s.t = 1.5 + Math.random() * 5; }
      }
      const ground = this.world.groundSurfaceAt(s.x, s.z);
      if (!Number.isFinite(ground)) { s.alive = false; continue; }
      const upright = s.state === 'sit' && Math.sin(s.t * 1.3 + (start + k) % count) > 0.6 ? -0.9 : 0; // sometimes sits up on its haunches
      this.q.setFromEuler(this.e.set(upright, s.h, 0, 'YXZ'));
      this.m.compose(this.p.set(s.x, ground + s.y + 0.02, s.z), this.q, this.s); this.mesh.setMatrixAt(i++, this.m);
    }
    this.probeCursor = count ? (start + SQUIRREL_PROBE_BUDGET) % count : 0;
    uploadInstancePrefix(this.mesh,i);
  }
}
