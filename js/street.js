// Street details: zebra crosswalks, traffic signals, hydrants and trash cans.
import * as THREE from 'three';
import { Acc, addBox, hash1 } from './world.js';
import { fixtureLanes } from './fixture-clearance.js';
import { haydenEntranceBlocksFixture } from './hayden-north-approach.js';
import { signalState, signalUploadGate } from './signal-upload-gate.mjs';
import { massAvePilotAt } from './mass-ave-survey.mjs';

const C = (h) => new THREE.Color(h);
const DRIVE = new Set(['primary', 'secondary', 'tertiary', 'trunk', 'residential', 'unclassified']);
const MAJOR = new Set(['primary', 'secondary', 'tertiary', 'trunk']);
const signalKey = (x, z) => Math.round(x / 2) + ',' + Math.round(z / 2);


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
    !world.solidAt(x, world.gradeAt(x, z) + 0.47, z) &&
    !world.collideRails?.({ x, z }, world.gradeAt(x, z), radius + 0.28, 1.6);
  // segment hash for drivable roads
  const CELL = 40, hash = new Map();
  for (const r of R) {
    if (!DRIVE.has(r.k)) continue;
    for (let i = 0; i < r.p.length - 2; i += 2) {
      const s = { ax: r.p[i], az: r.p[i + 1], bx: r.p[i + 2], bz: r.p[i + 3], w: r.w, k: r.k, y: r.b && r.n === 'Massachusetts Avenue' ? 0.12 : 0.04 };
      const x0 = Math.floor(Math.min(s.ax, s.bx) / CELL), x1 = Math.floor(Math.max(s.ax, s.bx) / CELL), z0 = Math.floor(Math.min(s.az, s.bz) / CELL), z1 = Math.floor(Math.max(s.az, s.bz) / CELL);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * 10007 + z; let a = hash.get(k); if (!a) { a = []; hash.set(k, a); } a.push(s); }
    }
  }
  // ---------------- crosswalks where footways cross streets
  const zebra = new Acc(); const white = C('#ecebe5');
  const crossings = [];
  for (const r of R) {
    if (!['footway', 'pedestrian', 'path'].includes(r.k)) continue;
    for (let i = 0; i < r.p.length - 2; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], bx = r.p[i + 2], bz = r.p[i + 3];
      // The midpoint can lie in another grid cell from the actual crossing.
      const nearby = new Set();
      for (let ix = Math.floor(Math.min(ax, bx) / CELL); ix <= Math.floor(Math.max(ax, bx) / CELL); ix++) {
        for (let iz = Math.floor(Math.min(az, bz) / CELL); iz <= Math.floor(Math.max(az, bz) / CELL); iz++) {
          for (const s of hash.get(ix * 10007 + iz) || []) nearby.add(s);
        }
      }
      for (const s of nearby) {
        const p = segInter(ax, az, bx, bz, s.ax, s.az, s.bx, s.bz); if (!p) continue;
        if (world.isWater(p[0], p[1]) || world.typeAt(p[0], p[1]) === 2) continue;
        const l = Math.hypot(s.bx - s.ax, s.bz - s.az); const ux = (s.bx - s.ax) / l, uz = (s.bz - s.az) / l;
        const dx = bx - ax, dz = bz - az, across = dx * uz - dz * ux;
        // Reject footpaths running along a road. For an oblique crossing,
        // stagger the bars so the stripe centers follow the walking route.
        if (Math.abs(across) < 0.58 * Math.hypot(dx, dz) ||
          crossings.some(([x, z]) => (x - p[0]) ** 2 + (z - p[1]) ** 2 < 4.2 ** 2)) continue;
        const slope = (dx * ux + dz * uz) / across;
        crossings.push([p[0], p[1], uz + ux * slope, -ux + uz * slope]);
        const ang = Math.atan2(ux, uz);
        const n = Math.floor(s.w / 1.1);
        for (let j = 0; j < n; j++) {
          const off = (j - (n - 1) / 2) * 1.1;
          addBox(zebra, p[0] + (uz + ux * slope) * off, s.y + 0.03, p[1] + (-ux + uz * slope) * off,
            0.55, 0.02, 3.2, ang, white);
        }
      }
    }
  }
  // ---------------- traffic signals at junctions of major streets
  const nodes = new Map();
  for (const r of R) {
    if (!MAJOR.has(r.k)) continue;
    for (let i = 0; i < r.p.length; i += 2) {
      const key = signalKey(r.p[i], r.p[i + 1]);
      let a = nodes.get(key); if (!a) { a = { x: r.p[i], z: r.p[i + 1], roads: new Set(), w: 0, dirs: [] }; nodes.set(key, a); }
      a.roads.add(r); a.w = Math.max(a.w, r.w);
      for (const j of [i + 2, i - 2]) if (j >= 0 && j < r.p.length) {
        const dx = r.p[j] - r.p[i], dz = r.p[j + 1] - r.p[i + 1], length = Math.hypot(dx, dz);
        if (length > 0.1) a.dirs.push([dx / length, dz / length, r.w]);
      }
    }
  }
  const signals = [], junctions = new Map();
  for (const n of nodes.values()) {
    if (n.roads.size < 2 || n.dirs.length < 3) continue;
    if (world.isWater(n.x, n.z) || world.typeAt(n.x, n.z) === 2) continue;
    if (signals.some((s) => Math.hypot(s.x - n.x, s.z - n.z) < 40)) continue;
    // two signal poles on opposite corners
    const [ux, uz] = n.dirs[0];
    const phase = hash1(n.x * 0.37 + n.z) * 30;
    const cross = n.dirs.some(([dx, dz]) => Math.abs(dx * uz - dz * ux) > 0.7);
    if (!cross) continue;
    const poles = [];
    for (const s of [1, -1]) {
      // Each offset is measured along a street axis, not along the diagonal.
      // Search the corner for clear space outside cycle tracks and sidewalks.
      for (const [a, b] of [[0,0],[1,0],[0,1],[1,1],[2,0],[0,2],[2,2],[3,1],[1,3],[3,3]]) {
        const along = n.w / 2 + 0.68 + a, across = n.w / 2 + 0.68 + b;
        const x = n.x + (ux * along + uz * across) * s, z = n.z + (uz * along - ux * across) * s;
        if (!clearBase(x, z, 0.23) || world.solidAt(x, world.gradeAt(x, z) + 5.2, z)) continue;
        const pole = { x, z, y: world.gradeAt(x, z), ux: ux * s, uz: uz * s, phase, along, across };
        poles.push(pole);
        signals.push(pole);
        break;
      }
    }
    if (poles.length) {
      if (poles.length === 1) poles[0].twoSided = true;
      const approaches = [];
      junctions.set(signalKey(n.x, n.z), { ux, uz, phase, approaches });
      for (const [dx, dz, width] of n.dirs) {
        if (approaches.some(a => a.dx * dx + a.dz * dz > 0.92)) continue;
        // Put the stop bar on the approach side of the crosswalk. Include
        // enough space for the most oblique stripe on this half of the road.
        let setback = n.w / 2 + 4.2;
        for (const [cx, cz, sx, sz] of crossings) {
          const along = (cx - n.x) * dx + (cz - n.z) * dz;
          const side = (cx - n.x) * dz - (cz - n.z) * dx;
          if (along > 0 && along < n.w / 2 + 11 && Math.abs(side) < 2) {
            const skew = Math.abs(dx * sx + dz * sz) * width / 2;
            setback = Math.max(setback, along + skew + 3.7);
          }
        }
        approaches.push({ dx, dz, setback });
        const line = setback - 0.6, offset = width / 4;
        const x = n.x + dx * line + dz * offset, z = n.z + dz * line - dx * offset;
        addBox(zebra, x, 0.066, z, width / 2 - 0.8, 0.012, 0.35, Math.atan2(dx, dz), white);
      }
    }
  }
  if (!zebra.empty) {
    const m = new THREE.Mesh(zebra.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetUnits: -9 }));
    m.name = 'Crosswalks and stop lines';
    m.receiveShadow = true; group.add(m);
  }
  const poleAcc = new Acc(), heads = [];
  const dark = C('#2b2f33'), yellow = C('#d9a520');
  for (const s of signals) {
    world.addPost(s.x, s.z, s.y, s.y + 5.20, 0.10);
    const face = Math.atan2(s.ux, s.uz);
    addBox(poleAcc, s.x, s.y + 2.6, s.z, 0.16, 5.2, 0.16, face, dark);
    addBox(poleAcc, s.x, s.y + 2.6, s.z, 0.32, 0.5, 0.26, face, dark);
    // Extend each mast arm across its lane, with the lenses facing traffic
    // approaching from the opposite side of the junction.
    for (let axis = 0; axis < 2; axis++) {
      const dx = axis ? -s.ux : -s.uz, dz = axis ? -s.uz : s.ux;
      const reach = axis ? s.along - 1.9 : s.across + 1.9;
      const ax = s.x + dx * reach, az = s.z + dz * reach;
      const angle = face + axis * Math.PI / 2;
      addBox(poleAcc, (s.x + ax) / 2, s.y + 5.1, (s.z + az) / 2, 0.1, 0.1, reach + 0.2, Math.atan2(dx, dz), dark);
      addBox(poleAcc, ax, s.y + 4.55, az, 0.38, 1.05, 0.32, angle, yellow);
      for (const side of s.twoSided ? [-1, 1] : [-1]) {
        heads.push({ lx: ax + Math.sin(angle) * 0.17 * side, lz: az + Math.cos(angle) * 0.17 * side,
          y: s.y, phase: s.phase + axis * 15 });
      }
    }
  }
  if (!poleAcc.empty) { const m = new THREE.Mesh(poleAcc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 })); m.castShadow = true; group.add(m); }
  const lampG = new THREE.SphereGeometry(0.11, 10, 8);
  const mk = (hex) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 3, roughness: 0.3 });
  // Leave enough headroom for saturation in the color grading pass.
  const lights = { red: new THREE.InstancedMesh(lampG, mk(0xff4439), heads.length), amber: new THREE.InstancedMesh(lampG, mk(0xffa243), heads.length), green: new THREE.InstancedMesh(lampG, mk(0x3dff8a), heads.length) };
  const offMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.4 });
  const off = new THREE.InstancedMesh(lampG, offMat, heads.length * 2);
  for (const [state, im] of Object.entries({...lights, off})) { im.name = `Traffic signal lenses: ${state}`; im.count = 0; im.frustumCulled = false; im.layers.set(1); group.add(im); }
  // ---------------- hydrants and trash cans
  const hydG = (() => { const parts = [new THREE.CylinderGeometry(0.13, 0.15, 0.55, 10), new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8)]; parts[0].translate(0, 0.28, 0); parts[1].translate(0, 0.55, 0); parts[2].rotateZ(Math.PI / 2); parts[2].translate(0, 0.38, 0); return parts; })();
  const canG = new THREE.CylinderGeometry(0.3, 0.27, 0.95, 12); canG.translate(0, 0.475, 0);
  const hyd = [], cans = [];
  for (const r of R) {
    if (DRIVE.has(r.k) && r.p.length >= 4 && hyd.length < 500) {
      const i = Math.floor((r.p.length - 2) / 4) * 2; const dx = r.p[i + 2] - r.p[i], dz = r.p[i + 3] - r.p[i + 1]; const l = Math.hypot(dx, dz); if (l < 10) continue;
      const cx=r.p[i]+dx*.5,cz=r.p[i+1]+dz*.5;
      const survey=massAvePilotAt(r,cx,cz);
      const off=(survey?(dz>0?survey.eastEdge:-survey.westEdge):r.w/2)+.6;
      const x=cx+dz/l*off,z=cz-dx/l*off;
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
  const signalUpload = signalUploadGate(heads);
  const lenses = ['red', 'amber', 'green'];
  const ys = { red: 4.85, amber: 4.55, green: 4.25 };
  return {
    group, crossings: crossings.length, signals: signals.length,
    signalState,
    stopsFor(road) {
      const stops = [];
      if (!MAJOR.has(road.k)) return stops;
      for (let i = 0; i < road.seg.length; i++) {
        const j = junctions.get(signalKey(road.p[2 * i], road.p[2 * i + 1]));
        if (!j) continue;
        for (const dir of [-1, 1]) {
          const edge = dir === 1 ? i - 1 : i;
          if (edge < 0 || edge >= road.seg.length - 1) continue;
          const dx = -dir * road.directions[2 * edge], dz = -dir * road.directions[2 * edge + 1];
          const approach = j.approaches.find(a => a.dx * dx + a.dz * dz > 0.92);
          if (!approach) continue;
          const along = Math.abs(j.ux * dx + j.uz * dz);
          stops.push({ dir, t: road.seg[i] - dir * approach.setback, phase: j.phase + (along < 0.71 ? 15 : 0) });
        }
      }
      return stops;
    },
    update(t) {
      const states = signalUpload(t);
      if (!states) return;
      let nr = 0, na = 0, ng = 0, no = 0;
      for (let i=0;i<heads.length;i++) {
        const s=heads[i], state=states[i];
        for (const c of lenses) {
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
