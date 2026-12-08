// Street details: zebra crosswalks, traffic signals, hydrants and trash cans.
import * as THREE from 'three';
import { Acc, addBox, hash1 } from './world.js';
import { fixtureLanes } from './fixture-clearance.js';
import { haydenEntranceBlocksFixture } from './hayden-north-approach.js';

const C = (h) => new THREE.Color(h);
const DRIVE = new Set(['primary', 'secondary', 'tertiary', 'trunk', 'residential', 'unclassified']);
const MAJOR = new Set(['primary', 'secondary', 'tertiary', 'trunk']);

function makeLampLighting(parent, world) {
  const points = world.lampPts;
  const group = new THREE.Group();
  group.name = 'Nearby street lighting';
  group.visible = false;
  parent.add(group);
  const slots = Array.from({ length: 4 }, () => {
    const light = new THREE.SpotLight(0xffcc96, 0, 13, 0.98, 0.67, 2);
    group.add(light, light.target);
    return { light, index: -1, strength: 0 };
  });
  const selection = [];
  let refresh = 0, lastLimit = 0;
  return (dt, view, night, quality) => {
    const power = THREE.MathUtils.smoothstep(night, 0.02, 0.55);
    group.visible = power > 0 && view.y < 45;
    if (!group.visible) { refresh = 0; return; }

    const limit = quality === 'high' ? 4 : quality === 'medium' ? 3 : 2;
    refresh -= dt;
    if (refresh <= 0 || limit !== lastLimit) {
      refresh = 0.18;
      lastLimit = limit;
      const nearby = [];
      for (let i = 0; i < points.length; i += 2) {
        const distance = (points[i] - view.x) ** 2 + (points[i + 1] - view.z) ** 2;
        if (distance < 44 ** 2) nearby.push({ i, distance });
      }
      nearby.sort((a, b) => a.distance - b.distance);
      selection.length = 0;
      for (const { i } of nearby) {
        // Intersecting paths can place two fixtures almost on top of each other.
        if (selection.some((j) => (points[i] - points[j]) ** 2 + (points[i + 1] - points[j + 1]) ** 2 < 16)) continue;
        selection.push(i);
        if (selection.length === limit) break;
      }
    }

    const visibleSlots = slots.slice(0, limit);
    const available = selection.filter((i) => !visibleSlots.some((slot) => slot.index === i));
    const altitude = 1 - THREE.MathUtils.smoothstep(view.y, 22, 45);
    const intensity = 35 * power * altitude;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      slot.light.visible = i < limit;
      if (i >= limit) { slot.index = -1; slot.strength = 0; continue; }
      let wanted = selection.includes(slot.index);
      if (!wanted && slot.strength < 0.035) {
        slot.index = available.shift() ?? -1;
        wanted = slot.index !== -1;
        if (wanted) {
          const x = points[slot.index], z = points[slot.index + 1];
          const head = world.bridgeLampHeads?.[slot.index / 2 - world.roadLampCount];
          const grade = head ? world.bridge.roadHeightAt(head.x, head.z) : world.gradeAt(x, z);
          slot.light.position.set(head?.x ?? x, head?.y ?? grade + 4.42, head?.z ?? z);
          slot.light.target.position.set(head?.x ?? x, grade, head?.z ?? z);
          slot.light.distance = head ? 18 : 13;
        }
      }
      slot.strength = THREE.MathUtils.lerp(slot.strength, wanted ? 1 : 0, 1 - Math.exp(-dt * 11));
      slot.light.intensity = intensity * slot.strength;
    }
  };
}

function segInter(ax, az, bx, bz, cx, cz, dx, dz) {
  const r1x = bx - ax, r1z = bz - az, r2x = dx - cx, r2z = dz - cz;
  const den = r1x * r2z - r1z * r2x; if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * r2z - (cz - az) * r2x) / den, u = ((cx - ax) * r1z - (cz - az) * r1x) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return [ax + r1x * t, az + r1z * t];
}

export function buildStreet(scene, world) {
  const group = new THREE.Group(); scene.add(group);
  const R = world.data.R;
  const lanes = fixtureLanes(world);
  const clearBase = (x, z, radius) => world.isLand(x, z) && !lanes.near(x, z, radius) &&
    !world.solidAt(x, world.gradeAt(x, z) + 0.47, z);
  // segment hash for drivable roads
  const CELL = 40, hash = new Map();
  const segs = [];
  for (const r of R) {
    if (!DRIVE.has(r.k)) continue;
    for (let i = 0; i < r.p.length - 2; i += 2) {
      const s = { ax: r.p[i], az: r.p[i + 1], bx: r.p[i + 2], bz: r.p[i + 3], w: r.w, k: r.k, y: r.b && r.n === 'Massachusetts Avenue' ? 0.12 : 0.04 };
      segs.push(s);
      const x0 = Math.floor(Math.min(s.ax, s.bx) / CELL), x1 = Math.floor(Math.max(s.ax, s.bx) / CELL), z0 = Math.floor(Math.min(s.az, s.bz) / CELL), z1 = Math.floor(Math.max(s.az, s.bz) / CELL);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * 10007 + z; let a = hash.get(k); if (!a) { a = []; hash.set(k, a); } a.push(s); }
    }
  }
  // ---------------- crosswalks where footways cross streets
  const zebra = new Acc(); const white = C('#ecebe5');
  const done = new Set(); let nCross = 0;
  for (const r of R) {
    if (!['footway', 'pedestrian', 'path'].includes(r.k)) continue;
    for (let i = 0; i < r.p.length - 2; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], bx = r.p[i + 2], bz = r.p[i + 3];
      const k = Math.floor((ax + bx) / 2 / CELL) * 10007 + Math.floor((az + bz) / 2 / CELL);
      for (const s of hash.get(k) || []) {
        const p = segInter(ax, az, bx, bz, s.ax, s.az, s.bx, s.bz); if (!p) continue;
        const key = Math.round(p[0] / 6) + ',' + Math.round(p[1] / 6); if (done.has(key)) continue; done.add(key);
        if (world.isWater(p[0], p[1]) || world.typeAt(p[0], p[1]) === 2) continue;
        const l = Math.hypot(s.bx - s.ax, s.bz - s.az); const ux = (s.bx - s.ax) / l, uz = (s.bz - s.az) / l;
        const ang = Math.atan2(ux, uz);
        const n = Math.floor(s.w / 1.1);
        for (let j = 0; j < n; j++) {
          const off = -s.w / 2 + 0.55 + j * 1.1;
          addBox(zebra, p[0] + uz * off, s.y + 0.03, p[1] - ux * off, 0.55, 0.02, 3.2, ang, white);
        }
        nCross++;
      }
    }
  }
  if (!zebra.empty) {
    const m = new THREE.Mesh(zebra.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetUnits: -9 }));
    m.receiveShadow = true; group.add(m);
  }
  // ---------------- traffic signals at junctions of major streets
  const nodes = new Map();
  for (const r of R) {
    if (!MAJOR.has(r.k)) continue;
    for (let i = 0; i < r.p.length; i += 2) {
      const key = Math.round(r.p[i] / 2) + ',' + Math.round(r.p[i + 1] / 2);
      let a = nodes.get(key); if (!a) { a = { x: r.p[i], z: r.p[i + 1], roads: new Set(), w: 0, dirs: [] }; nodes.set(key, a); }
      a.roads.add(r); a.w = Math.max(a.w, r.w);
      const j = i + 2 < r.p.length ? i + 2 : i - 2; a.dirs.push([r.p[j] - r.p[i], r.p[j + 1] - r.p[i + 1]]);
    }
  }
  const signals = [];
  for (const n of nodes.values()) {
    if (n.roads.size < 2 || n.dirs.length < 3) continue;
    if (world.isWater(n.x, n.z) || world.typeAt(n.x, n.z) === 2) continue;
    if (signals.some((s) => Math.hypot(s.x - n.x, s.z - n.z) < 40)) continue;
    // two signal poles on opposite corners
    const d = n.dirs[0]; const l = Math.hypot(d[0], d[1]) || 1; const ux = d[0] / l, uz = d[1] / l;
    for (const s of [1, -1]) {
      const off = n.w / 2 + 2.2;
      const x = n.x + (ux + uz) * s * off * 0.72, z = n.z + (uz - ux) * s * off * 0.72;
      if (!clearBase(x, z, 0.23)) continue;
      signals.push({ x, z, y: world.gradeAt(x, z), face: Math.atan2(-(ux + uz) * s, -(uz - ux) * s), phase: hash1(n.x * 0.37 + n.z) * 30 });
    }
  }
  const poleAcc = new Acc();
  const dark = C('#2b2f33'), yellow = C('#d9a520');
  for (const s of signals) {
    world.addPost(s.x, s.z, s.y, s.y + 5.20, 0.10);
    addBox(poleAcc, s.x, s.y + 2.6, s.z, 0.16, 5.2, 0.16, s.face, dark);
    const ax = s.x + Math.sin(s.face) * 2.2, az = s.z + Math.cos(s.face) * 2.2;
    addBox(poleAcc, (s.x + ax) / 2, s.y + 5.1, (s.z + az) / 2, 0.1, 0.1, 4.4, s.face, dark);
    addBox(poleAcc, ax, s.y + 4.55, az, 0.38, 1.05, 0.32, s.face, yellow);
    addBox(poleAcc, s.x, s.y + 2.6, s.z, 0.32, 0.5, 0.26, s.face + Math.PI / 2, dark);
    s.lx = ax + Math.sin(s.face + Math.PI) * 0.17; s.lz = az + Math.cos(s.face + Math.PI) * 0.17;
  }
  if (!poleAcc.empty) { const m = new THREE.Mesh(poleAcc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 })); m.castShadow = true; group.add(m); }
  const lampG = new THREE.SphereGeometry(0.11, 10, 8);
  const mk = (hex) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 3, roughness: 0.3 });
  const lights = { red: new THREE.InstancedMesh(lampG, mk(0xff2a1f), signals.length * 2), amber: new THREE.InstancedMesh(lampG, mk(0xffa21a), signals.length * 2), green: new THREE.InstancedMesh(lampG, mk(0x3dff8a), signals.length * 2) };
  const offMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.4 });
  const off = new THREE.InstancedMesh(lampG, offMat, signals.length * 6);
  for (const im of [...Object.values(lights), off]) { im.count = 0; im.frustumCulled = false; im.layers.set(1); group.add(im); }
  // ---------------- hydrants and trash cans
  const hydG = (() => { const parts = [new THREE.CylinderGeometry(0.13, 0.15, 0.55, 10), new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8)]; parts[0].translate(0, 0.28, 0); parts[1].translate(0, 0.55, 0); parts[2].rotateZ(Math.PI / 2); parts[2].translate(0, 0.38, 0); return parts; })();
  const canG = new THREE.CylinderGeometry(0.3, 0.27, 0.95, 12); canG.translate(0, 0.475, 0);
  const hyd = [], cans = [];
  for (const r of R) {
    if (DRIVE.has(r.k) && r.p.length >= 4 && hyd.length < 500) {
      const i = Math.floor((r.p.length - 2) / 4) * 2; const dx = r.p[i + 2] - r.p[i], dz = r.p[i + 3] - r.p[i + 1]; const l = Math.hypot(dx, dz); if (l < 10) continue;
      const x = r.p[i] + dx * 0.5 + dz / l * (r.w / 2 + 0.6), z = r.p[i + 1] + dz * 0.5 - dx / l * (r.w / 2 + 0.6);
      if (clearBase(x, z, 0.20)) hyd.push([x, z]);
    }
    if (['footway', 'pedestrian'].includes(r.k) && r.p.length >= 4 && cans.length < 500 && hash1(r.p[0] * 0.13 + r.p[1]) < 0.3) {
      const dx = r.p[2] - r.p[0], dz = r.p[3] - r.p[1]; const l = Math.hypot(dx, dz); if (l < 6) continue;
      const x = r.p[0] + dx * 0.3 - dz / l * 1.8, z = r.p[1] + dz * 0.3 + dx / l * 1.8;
      if (!haydenEntranceBlocksFixture(x, z) && clearBase(x, z, 0.35)) cans.push([x, z]);
    }
  }
  const m4 = new THREE.Matrix4();
  const hm = hydG.map((g, k) => new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: k === 2 ? 0xd6a21e : 0xb3201b, roughness: 0.45, metalness: 0.2 }), hyd.length));
  hyd.forEach(([x, z], i) => {
    const base = world.gradeAt(x, z);
    world.addPost(x, z, base, base + 0.69, 0.15);
    m4.makeTranslation(x, base, z);
    for (const im of hm) im.setMatrixAt(i, m4);
  });
  hm[0].name = 'Street hydrants';
  const cm = new THREE.InstancedMesh(canG, new THREE.MeshStandardMaterial({ color: 0x2d3b2f, roughness: 0.55, metalness: 0.4 }), cans.length);
  cm.name = 'Street trash cans';
  cans.forEach(([x, z], i) => {
    const base = world.gradeAt(x, z);
    world.addPost(x, z, base, base + 0.95, 0.30);
    m4.makeTranslation(x, base, z);
    cm.setMatrixAt(i, m4);
  });
  for (const im of [...hm, cm]) { im.castShadow = false; im.computeBoundingSphere(); im.layers.set(1); group.add(im); }

  const q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  return {
    group, crossings: nCross, signals: signals.length, updateLighting: makeLampLighting(group, world),
    update(t) {
      let nr = 0, na = 0, ng = 0, no = 0;
      for (const s of signals) {
        const cyc = (t + s.phase) % 30; const state = cyc < 13 ? 'green' : cyc < 16 ? 'amber' : 'red';
        const ys = { red: 4.85, amber: 4.55, green: 4.25 };
        for (const c of ['red', 'amber', 'green']) {
          m4.compose(p.set(s.lx, s.y + ys[c], s.lz), q, sc);
          if (c === state) { const im = lights[c]; const idx = c === 'red' ? nr++ : c === 'amber' ? na++ : ng++; im.setMatrixAt(idx, m4); }
          else off.setMatrixAt(no++, m4);
        }
      }
      lights.red.count = nr; lights.amber.count = na; lights.green.count = ng; off.count = no;
      for (const im of [...Object.values(lights), off]) im.instanceMatrix.needsUpdate = true;
    },
  };
}
