import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, hash1, ringArea } from './world.js';

import { PACIFIC_PLAZA, PACIFIC_PLAZA_Y, PACIFIC_BENCH_WIDTH, PACIFIC_BENCH_Y, PACIFIC_BENCHES, pacificBenchSections } from './pacific-plaza-layout.mjs';

export const WEST_CAMPUS_REFS = ['W46', 'W79', 'W84', 'W85'];

const C = (hex) => new THREE.Color(hex);
const STEEL = C('#68757a');
const SILL = C('#c8ced0');
const framePoint = (f, t, y, d = 0) => [f.x + f.tx * t + f.nx * d, y, f.z + f.tz * t + f.nz * d];

export function openingFitsFace(f, a, b, low, high, reveal = 0.06) {
  return b - a > 0.22 && high - low > 0.26 &&
    a >= f.lo + reveal && b <= f.hi - reveal &&
    low >= f.low + reveal && high <= f.high - reveal;
}

function faceRect(acc, f, a, b, y0, y1, col, d = 0) {
  if (b - a < 0.006 || y1 - y0 < 0.006) return;
  const P = [framePoint(f, a, y0, d), framePoint(f, b, y0, d), framePoint(f, b, y1, d), framePoint(f, a, y1, d)];
  for (const k of [0, 1, 2, 0, 2, 3]) acc.v(...P[k], f.nx, 0, f.nz, col, f.offset + (k === 0 || k === 3 ? a : b), P[k][1]);
}

function faceBox(acc, f, t, y, w, h, d, depth, col) {
  const [x, , z] = framePoint(f, t, y, d);
  addBox(acc, x, y, z, w, h, depth, Math.atan2(-f.tz, f.tx), col);
}

export function mountWindowFrame(acc, f, a, b, low, high, front, color) {
  const back = -0.012;
  faceBox(acc, f, (a + b) / 2, (low + high) / 2, b - a, high - low,
    (front + back) / 2, front - back, color);
}

// Clip facade panels against the actual neighboring footprints at each floor height.
// Sampling just outside the wall distinguishes an attached wing from a narrow open joint.
function exposedFaces(world, parts, ref) {
  const faces = [];
  const modeled = new Map(parts.map(p => [p.i, p]));
  const neighbors = world.byRef.get(ref)?.parts.map(p => (p.i >= 0 && modeled.get(p.i)) || p) ?? parts;
  const probe = 0.002;
  for (const part of parts) {
    if (part.duplicate) continue;
    for (const ring of [part.ring, ...part.holes]) {
      const flipped = (ringArea(ring) > 0) === (ring === part.ring);
      for (let i = 0; i < ring.length; i += 2) {
        const j = (i + 2) % ring.length;
        const a = flipped ? j : i, b = flipped ? i : j;
        const x = ring[a], z = ring[a + 1], dx = ring[b] - x, dz = ring[b + 1] - z;
        const L = Math.hypot(dx, dz);
        if (L < 0.001) continue;
        const tx = dx / L, tz = dz / L, nx = -tz, nz = tx;
        const breaks = [0, L], levels = [part.base, part.wallTop];
        const blockers = neighbors.filter(o => o !== part && !o.duplicate && o.base < part.wallTop && o.wallTop > part.base &&
          o.minx <= Math.max(x, x + dx) + probe && o.maxx >= Math.min(x, x + dx) - probe &&
          o.minz <= Math.max(z, z + dz) + probe && o.maxz >= Math.min(z, z + dz) - probe);
        for (const other of blockers) {
          for (const y of [other.base, other.wallTop]) if (y > part.base && y < part.wallTop) levels.push(y);
          for (const outline of [other.ring, ...other.holes]) {
            for (let k = 0; k < outline.length; k += 2) {
              const next = (k + 2) % outline.length;
              const u = outline[k] - x, v = outline[k + 1] - z;
              const ex = outline[next] - outline[k], ez = outline[next + 1] - outline[k + 1];
              const across = ex * nx + ez * nz;
              if (Math.abs(across) < 1e-9) continue;
              const fraction = (probe - u * nx - v * nz) / across;
              if (fraction < 0 || fraction > 1) continue;
              const t = (u + fraction * ex) * tx + (v + fraction * ez) * tz;
              if (t > 0 && t < L) breaks.push(t);
            }
          }
        }
        levels.sort((a, b) => a - b);
        breaks.sort((a, b) => a - b);
        const offset = x * tx + z * tz;
        for (let k = 1; k < levels.length; k++) {
          const low = levels[k - 1], high = levels[k], y = (low + high) / 2;
          if (high - low < 0.001) continue;
          let previous;
          for (let j = 1; j < breaks.length; j++) {
            const lo = breaks[j - 1], hi = breaks[j], t = (lo + hi) / 2;
            if (hi - lo < 0.001) continue;
            const px = x + tx * t + nx * probe, pz = z + tz * t + nz * probe;
            if (blockers.some(o => y > o.base && y < o.wallTop && world.inside(o, px, pz))) {
              previous = null;
              continue;
            }
            if (previous) previous.hi = hi;
            else {
              previous = { x, z, tx, tz, nx, nz, L, offset, lo, hi, low, high, part };
              faces.push(previous);
            }
          }
        }
      }
    }
  }
  return faces;
}

function windowOpening(wall, glass, f, a, b, y0, y1, d, reveal, tint, accent = reveal) {
  const P = [framePoint(f, a, y0), framePoint(f, b, y0), framePoint(f, b, y1), framePoint(f, a, y1)];
  const Q = [framePoint(f, a, y0 + 0.035, -d), framePoint(f, b, y0 + 0.035, -d),
    framePoint(f, b, y1 - 0.035, -d), framePoint(f, a, y1 - 0.035, -d)];
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4;
    wall.quad(P[j], P[k], Q[k], Q[j], j === 0 ? reveal : accent);
  }
  if (y1 - y0 > 0.09) faceRect(glass, f, a, b, y0 + 0.035, y1 - 0.035, tint, -d);
}

function opaqueBrick() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vVassarBrick;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVassarBrick = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vVassarBrick;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p = vVassarBrick / vec2(0.205, 0.071);
        float row = floor(p.y);
        p.x += mod(row, 2.0) * 0.5;
        vec2 q = abs(fract(p) - 0.5);
        vec2 bleed = max(fwidth(p), vec2(0.025));
        vec2 edges = smoothstep(vec2(0.455), vec2(0.455) + bleed * 1.2, q);
        float grout = max(edges.x, edges.y) * (1.0 - smoothstep(0.18, 0.75, max(bleed.x, bleed.y)));
        float v = fract(sin(dot(floor(p),vec2(127.1,311.7))) * 43758.5453);
        diffuseColor.rgb *= 0.96 + 0.08 * v;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.49,0.42,0.36), grout * 0.28);`);
  };
  return material;
}

function sceneMesh(group, acc, name, options = {}, material = null, cast = true) {
  if (acc.empty) return;
  const mesh = new THREE.Mesh(acc.geometry(), material ?? new THREE.MeshStandardMaterial({ vertexColors: true, ...options }));
  mesh.name = name;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// New Vassar, the two orange stair-step blocks directly opposite the
// bleachers. Recesses measured as fractions of each bay in Maltzan's view.
// https://www.mmaltzan.com/wp-content/uploads/2021/10/michael_maltzan_architecture_vassar_street_2.jpg
function vassarLounge(f, brick, trim, glass, tone, right, low) {
  // Each row shares a sill, head, and one or more separately framed lights.
  const rows = right ? [
    [5.58, 11.12, [[0.11, 0.40, 2], [0.86, 0.993, 1]]],
    [12.43, 14.38, [[0.49, 0.81, 2]]],
    [15.94, 17.91, [[0.11, 0.23, 1]]],
  ] : [
    [5.58, 7.42, [[0.08, 0.60, 4]]],
    [8.84, 14.38, [[0.40, 0.992, 3]]],
  ];
  const frame = C('#343f40'), pane = C('#5f777b'), pale = C('#96a6a0');
  let y = low;
  for (const [y0, y1, openings] of rows) {
    if (y0 < low || y1 > f.high) continue;
    faceRect(brick, f, f.lo, f.hi, y, y0, tone);
    let x = f.lo;
    for (const [start, end, count] of openings) {
      const a = start * f.L, b = end * f.L;
      if (a < x || b > f.hi) continue;
      faceRect(brick, f, x, a, y0, y1, tone);
      windowOpening(trim, glass, f, a, b, y0, y1, 0.2, frame, pane);
      const mid = (y0 + y1) / 2;
      if (y1 - y0 > 3) {
        faceRect(trim, f, a, b, mid - 0.47, mid + 0.47, frame, -0.177);
        faceRect(glass, f, a, b, mid + 0.47, y1 - 0.04, pale, -0.177);
      }
      for (let i = 1; i < count; i++) faceBox(trim, f,
        THREE.MathUtils.lerp(a, b, i / count), mid, 0.078, y1 - y0, -0.16, 0.1, frame);
      x = b;
    }
    faceRect(brick, f, x, f.hi, y0, y1, tone);
    y = y1;
  }
  faceRect(brick, f, f.lo, f.hi, y, f.high, tone);
}

function buildVassar(scene, world) {
  const ref = 'W46', parts = world.byRef.get(ref)?.parts;
  if (!parts?.length) return null;
  const group = new THREE.Group();
  group.name = 'New Vassar Residence Hall';
  const brick = new Acc(true), trim = new Acc(), glass = new Acc(), roofs = new Acc(true, world.groundTex.roof.size);
  const white = C('#deddd5'), terracotta = C('#bc603f'), blue = C('#478fa8'), window = C('#536b75');
  const metal = C('#c2cbcd'), plinth = C('#aca9a0'), curtain = C('#637a80');
  for (const f of exposedFaces(world, parts, ref)) {
    const src = world.data.B[f.part.i], mid = framePoint(f, (f.lo + f.hi) / 2, 0);
    // The permit elevations identify individual brick panels. Preserve horizontal blocks and returns.
    let tone = src.c === '#3e87bb' ? blue : src.c === '#d68662' ? terracotta : white;
    const isTrackSide = f.nx * -0.55 + f.nz * -0.83 > 0.66;
    const along = (mid[0] + 573) * 0.835 - (mid[2] - 128) * 0.55;
    const setback = (mid[0] + 570.7) * 0.55 + (mid[2] - 127.8) * 0.835;
    if (isTrackSide && ((along > 25 && along < 44) || (along > 100 && along < 116) || along > 171)) tone = terracotta;
    if (!isTrackSide && (along > 83 && along < 104) && setback < 17) tone = blue;
    const lo = f.lo, hi = f.hi, low = f.low, high = f.high;
    const isCantilever = f.part.base > 3.5;
    if (!isCantilever && low < 4.68) {
      const baseTop = Math.min(high, 4.68), baseLow = Math.max(low, 0.22);
      faceRect(trim, f, lo, hi, low, Math.min(baseTop, baseLow), plinth);
      if (baseTop > baseLow) {
        const glazed = !isTrackSide || along < 10 || along > 154;
        if (glazed && hi - lo > 1.0 && baseTop - baseLow > 1.1) {
          // The glazing seats behind the sill and head, without daylight
          // between the trim, the ground plinth and the first brick band.
          faceRect(glass, f, lo, hi, baseLow, baseTop, curtain.clone().multiplyScalar(0.83 + 0.17 * hash1(mid[0] * 3 + mid[2])));
          const count = Math.max(1, Math.round((hi - lo) / 1.43));
          for (let i = 0; i <= count; i++) {
            const t = THREE.MathUtils.lerp(lo, hi, i / count);
            faceBox(trim, f, t, (baseLow + baseTop) / 2, i % 4 === 0 ? 0.095 : 0.045, baseTop - baseLow, 0.03, 0.078, metal);
          }
          for (const y of [baseLow + 0.22, 2.67, baseTop - 0.05]) {
            if (y > baseLow && y < baseTop) faceBox(trim, f, (lo + hi) / 2, y, hi - lo, 0.065, 0.035, 0.09, metal);
          }
        } else faceRect(brick, f, lo, hi, baseLow, baseTop, tone);
      }
    }
    const lower = Math.max(low, isCantilever ? f.part.base : 4.68);
    if (high <= lower + 0.03) continue;
    const street = f.nx * 0.55 + f.nz * 0.835 > 0.97;
    if (street && setback > 22 && along > 70 && along < 85) {
      vassarLounge(f, brick, trim, glass, terracotta, along > 78, lower);
      continue;
    }
    const rows = [5.47, 8.91, 12.35, 15.80];
    const pitch = f.L / Math.max(1, Math.round(f.L / (tone === blue ? 3.15 : 3.72)));
    const roofEquipment = f.part.base > 18 || (f.part.area < 92 && high > 21 && f.L < 10 && isTrackSide);
    let y = lower;
    for (const yy of rows) {
      const isCluster = f.part.area < 110 && !isTrackSide && (along > 53 && along < 95);
      const h = isCluster && (yy === rows[1] || yy === rows[2]) ? 1.83 : 1.22;
      if (yy < lower + 0.10 || yy + h > high - 0.18 || hi - lo < 1.06 || roofEquipment) continue;
      faceRect(brick, f, lo, hi, y, yy, tone);
      let t = lo;
      for (let i = 0; i < Math.round(f.L / pitch); i++) {
        const center = (i + 0.5) * pitch;
        const w = (i + Math.round(yy)) % 7 === 0 && isCluster ? Math.min(2.38, pitch * 0.69) : 1.22;
        const a = center - w / 2, b = center + w / 2;
        if (a < lo + 0.08 || b > hi - 0.08) continue;
        faceRect(brick, f, t, a, yy, yy + h, tone);
        const d = 0.16, reveal = tone.clone().multiplyScalar(0.83);
        windowOpening(trim, glass, f, a, b, yy, yy + h, d, reveal, window.clone().multiplyScalar(0.66 + hash1(center + f.x + yy * 3.1) * 0.68));
        if (street) {
          // White and terracotta projecting brise-soleil on the sunny elevation.
          faceBox(trim, f, center, yy + h + 0.065, w + 0.08, 0.09, 0.28, 0.62, tone);
          faceBox(trim, f, center, yy + h - 0.10, w + 0.08, 0.28, 0.55, 0.075, tone);
        } else faceBox(trim, f, center, yy + h + 0.06, w + 0.18, 0.09, 0.07, 0.22, isTrackSide ? SILL : metal);
        faceBox(trim, f, center - w * 0.12, yy + h * 0.5, 0.064, h, -d + 0.023, 0.049, metal);
        t = b;
      }
      faceRect(brick, f, t, hi, yy, yy + h, tone);
      y = yy + h;
    }
    faceRect(brick, f, lo, hi, y, high, roofEquipment ? C('#a7aaa7') : tone);
    if (Math.abs(high - f.part.wallTop) < 0.01) faceBox(trim, f, (lo + hi) / 2, high - 0.055, hi - lo, 0.095, 0.016, 0.08, tone.clone().multiplyScalar(0.83));
  }
  for (const p of parts) {
    addFlatPoly(roofs, p.ring, p.holes, p.wallTop, C(p.wallTop > 23 ? '#c8c9c5' : '#d6d5ca'));
    // Both the lower cantilevers and the high projecting equipment bay
    // need a downward face where they extend beyond their supports.
    if (p.base > 1) addFlatPoly(trim, p.ring, p.holes, p.base, C('#ccc9be'), false);
  }
  buildSolarPanels(world, group, parts);
  buildVassarForecourt(world, group, trim);
  sceneMesh(group, brick, 'Brick panels with recessed windows', {}, opaqueBrick());
  sceneMesh(group, trim, 'Frames, piers and soffits', { roughness: 0.67, metalness: 0.13 });
  sceneMesh(group, glass, 'Dining hall and residence glazing', { roughness: 0.28, metalness: 0.31 }, null, false);
  sceneMesh(group, roofs, 'Stepped New Vassar roof', { map: world.groundTex.roof.map, roughness: 0.97 });
  scene.add(group);
  return group;
}

function buildSolarPanels(world, group, parts) {
  // Three panel banks are visible on New Vassar's staggered roofs in the 2025 orthophoto.
  const panels = new Acc(), edge = C('#4c5558'), cells = C('#222e36');
  const direction = 0.579;
  for (const [cx, cz, columns, rows, target] of [[-510.6, 114.42, 5, 4, 8.68], [-463.6, 77.05, 13, 5, 19.96], [-427.82, 56.46, 13, 6, 19.96]]) {
    const roofs = parts.filter((p) => Math.abs(p.wallTop - target) < 0.19);
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
      const a = (i - (columns - 1) / 2) * 1.25, b = (j - (rows - 1) / 2) * 1.45;
      const x = cx + a * 0.837 + b * 0.547, z = cz - a * 0.547 + b * 0.837;
      if (!roofs.some((p) => world.inside(p, x, z)) || parts.some((p) => p.wallTop > target + 0.2 && world.inside(p, x, z))) continue;
      addBox(panels, x, target + 0.126, z, 1.17, 0.19, 1.28, direction, edge);
      const shade = cells.clone().multiplyScalar(0.90 + hash1(i + j * 7.61) * 0.27);
      for (const [dx, dz] of [[-0.24, -0.27], [0.24, -0.27], [-0.24, 0.27], [0.24, 0.27]]) {
        addBox(panels, x + dx * 0.837 + dz * 0.547, target + 0.227, z - dx * 0.547 + dz * 0.837,
          0.46, 0.018, 0.52, direction, shade);
      }
    }
  }
  sceneMesh(group, panels, 'New Vassar rooftop solar panels', { roughness: 0.32, metalness: 0.39 });
}

function buildVassarForecourt(world, group, trim) {
  // The paving and bench islands at the end facing Pacific Crossing are visible in
  // MIT's completed-project photographs and the landscape plan.
  // Permeable pale-gray mixed unit pavers in built photographs. Reuse the
  // existing seam-safe small gray unit-paver texture at physical scale.
  const tex=world.groundTex.hockfieldPavers;
  const paving=new Acc(true,tex.size);
  addFlatPoly(paving,PACIFIC_PLAZA,null,PACIFIC_PLAZA_Y,C('#f1efeb'));
  const paved=sceneMesh(group,paving,'Pacific Crossing forecourt paving',{
    map:tex.map,normalMap:tex.normalMap,normalScale:new THREE.Vector2(.20,.20),roughness:.95,
    polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8,
  },null,false);
  world.lawnPlacement.addGround(paved.geometry,true);
  const seat=new Acc(), timber=['#99764b','#a68154','#a07d50','#8d6c47'].map(C);
  const base=C('#77736c'), edge=PACIFIC_BENCH_WIDTH/2;
  for(const path of PACIFIC_BENCHES){
    const sections=pacificBenchSections(path);
    const at=(s,d,y)=>[s.x+s.nx*d,y,s.z+s.nz*d];
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      for(let j=0;j<10;j++){
        const d=-edge+j*2*edge/10,e=d+2*edge/10-.008;
        // nx,nz point right of the tangent; this winding gives upward top normals.
        seat.quad(at(a,d,PACIFIC_BENCH_Y),at(b,d,PACIFIC_BENCH_Y),at(b,e,PACIFIC_BENCH_Y),at(a,e,PACIFIC_BENCH_Y),timber[j%4]);
        seat.quad(at(a,d,PACIFIC_BENCH_Y-.055),at(a,d,PACIFIC_BENCH_Y),at(b,d,PACIFIC_BENCH_Y),at(b,d,PACIFIC_BENCH_Y-.055),timber[j%4]);
        seat.quad(at(a,e,PACIFIC_BENCH_Y-.055),at(b,e,PACIFIC_BENCH_Y-.055),at(b,e,PACIFIC_BENCH_Y),at(a,e,PACIFIC_BENCH_Y),timber[j%4]);
      }
      // Inset stone support, shared centerline collision. No widening into
      // the central pass-through or changes to the cycle/traffic geometry.
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      addBox(seat,(a.x+b.x)/2,(PACIFIC_PLAZA_Y+.40)/2,(a.z+b.z)/2,len-.04,.40-PACIFIC_PLAZA_Y,.59,Math.atan2(-dz,dx),base);
      world.addRail(a.x,a.z,b.x,b.z,PACIFIC_PLAZA_Y,PACIFIC_BENCH_Y,PACIFIC_BENCH_WIDTH);
    }
  }
  sceneMesh(group,seat,'Pacific Plaza angular slatted timber benches',{roughness:.84,side:THREE.DoubleSide});
  // The cantilevered west volume sits above round silver columns and glazing.
  const pierGeo = new THREE.CylinderGeometry(0.44, 0.46, 4, 16);
  const pierMat = new THREE.MeshStandardMaterial({ color: '#bbbfb9', metalness: 0.19, roughness: 0.68 });
  for (const [x, z] of [[-565.56, 129.0], [-562.12, 127.52], [-555.48, 126.6], [-550.9, 128.8]]) {
    const pier = new THREE.Mesh(pierGeo, pierMat);
    pier.position.set(x, 2, z); pier.castShadow = pier.receiveShadow = true; group.add(pier);
    world.addPost(x, z, 0, 4, 0.45);
  }
}

const SPONGE = C('#a0a7a9'), SHADOW_SILVER = C('#757f84');
const jambColors = [C('#e5af0e'), C('#ab3024'), C('#2a6797'), C('#6c953c')];
const alongSimmons = (x, z) => (x + 821.7) * 0.835 - (z - 302.9) * 0.55;

// Vassar Street elevation, west to east. Dimensions are in metres along
// the facade and above grade. The middle cutout opens onto a paneled wall.
// https://www.sgh.com/wp-content/uploads/2021/11/899147_00_MITD_N216.jpg
const SIMMONS_ATRIA = [
  [15.0, 19.5, 19.4, 24.9, [[0.09, 0.08], [0.20, 0], [0.46, 0], [0.99, 1], [0.31, 1], [0.06, 0.55]]],
  [27.4, 31.3, 9.4, 14.85, [[0.30, 0.02], [0.88, 0], [0.97, 0.1], [0.84, 0.47], [0.37, 1], [0.08, 1], [0.08, 0.42]]],
  [51.6, 58.4, 17.4, 26.8, null],
  [64.9, 69.0, 14.4, 20.4, [[0.55, 0.02], [0.91, 0], [0.99, 0.10], [0.99, 0.49], [0.65, 1], [0.05, 1], [0.05, 0.45]]],
  [95.7, 98.6, 10.3, 15.3, [[0.47, 0], [0.95, 0], [0.95, 0.99], [0.71, 1], [0.03, 0.65], [0.09, 0.29]]],
];

// A neighboring roof can split a continuous elevation at several heights.
// Rejoin only identical exposed spans so cuts can straddle those levels.
function simmonsFaces(world, parts, ref) {
  const faces = [];
  for (const f of exposedFaces(world, parts, ref)) {
    const prev = faces[faces.length - 1];
    if (prev && prev.part === f.part && prev.x === f.x && prev.z === f.z &&
        prev.lo === f.lo && prev.hi === f.hi && prev.high === f.low) prev.high = f.high;
    else faces.push(f);
  }
  return faces;
}

// Blue-gray or oxide panels at the rear of the deep facade voids. The
// cladding has sparse isolated windows instead of the main dormitory grid.
function drawSimmonsInfill(wall, glass, f, left, right, y0, y1, depth, oxide) {
  const panel = C(oxide ? '#936362' : '#77818a');
  const nx = Math.round((right - left) / 1.32), ny = Math.round((y1 - y0) / 1.52);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x0 = THREE.MathUtils.lerp(left, right, i / nx), x1 = THREE.MathUtils.lerp(left, right, (i + 1) / nx);
    const low = THREE.MathUtils.lerp(y0, y1, j / ny), high = THREE.MathUtils.lerp(y0, y1, (j + 1) / ny);
    const seed = hash1(i + j * 27.6 + f.z);
    const pane = (j % 2 === 1 && i === (j * 3 + 1) % nx);
    const tint = pane ? C('#324859') : panel.clone().multiplyScalar(
      (0.82 + 0.28 * seed) * (1 - 0.64 * (j / ny) ** 2));
    faceRect(pane ? glass : wall, f, x0, x1, low, high, tint, -depth);
  }
}

function recessReturns(wall, f, a, b, sill, head, depth, reveal) {
  const corners = [[a, sill], [b, sill], [b, head], [a, head]];
  for (let i = 0; i < 4; i++) {
    const p = corners[i], q = corners[(i + 1) % 4];
    wall.quad(framePoint(f, ...p), framePoint(f, ...q),
      framePoint(f, ...q, -depth), framePoint(f, ...p, -depth), reveal);
  }
}

function drawAtrium(wall, glass, trim, f, area) {
  const { left, right, y0, y1, shape } = area;
  if (!shape) {
    const depth = 1.05;
    drawSimmonsInfill(wall, glass, f, left, right, y0, y1, depth, true);
    recessReturns(wall, f, left, right, y0, y1, depth, SHADOW_SILVER);
    return;
  }
  const outer = [[left, y0], [right, y0], [right, y1], [left, y1]].map(([x, y]) => new THREE.Vector2(x, y));
  const hole = shape.map(([t, y]) => new THREE.Vector2(THREE.MathUtils.lerp(left + 0.12, right - 0.12, t),
    THREE.MathUtils.lerp(y0 + 0.12, y1 - 0.12, y)));
  const vertices = outer.concat(hole);
  const drawPoly = (acc, p, triangles, col, d) => {
    for (const [a, b, c] of triangles) {
      const A = p[a], B = p[b], C = p[c];
      const points = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 0 ? [A, B, C] : [A, C, B];
      for (const v of points) acc.v(...framePoint(f, v.x, v.y, d), f.nx, 0, f.nz, col);
    }
  };
  drawPoly(wall, vertices, THREE.ShapeUtils.triangulateShape(outer, [hole]), SPONGE, 0);
  const depth = 0.62;
  drawPoly(glass, hole, THREE.ShapeUtils.triangulateShape(hole, []), C('#334d61'), -depth);
  for (let i = 0; i < hole.length; i++) {
    const a = hole[i], b = hole[(i + 1) % hole.length];
    wall.quad(framePoint(f, a.x, a.y), framePoint(f, b.x, b.y),
      framePoint(f, b.x, b.y, -depth), framePoint(f, a.x, a.y, -depth), SHADOW_SILVER);
  }
  for (let i = 1; i < 4; i++) {
    const y = THREE.MathUtils.lerp(y0, y1, i / 4), crossings = [];
    for (let j = 0; j < hole.length; j++) {
      const a = hole[j], b = hole[(j + 1) % hole.length];
      if ((a.y < y) !== (b.y < y)) crossings.push(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y));
    }
    crossings.sort((a, b) => a - b);
    for (let j = 1; j < crossings.length; j += 2) faceBox(trim, f, (crossings[j] + crossings[j - 1]) / 2, y,
      crossings[j] - crossings[j - 1], 0.066, -depth + 0.043, 0.092, STEEL);
  }
}

const simmonsColumns = f => Math.max(1, Math.round(f.L / 1.045));

function drawSimmonsGrid(wall, glass, glow, f, lo, hi, low, high) {
  if (hi <= lo || high <= low) return;
  const pitch = 1.024, pane = 0.63, depth = 0.455;
  const columns = simmonsColumns(f), spacing = f.L / columns;
  let y = low;
  const start = Math.ceil((low - 0.28) / pitch);
  for (let row = start; row * pitch + 0.27 + pane < high - 0.045; row++) {
    const y0 = row * pitch + 0.27, y1 = y0 + pane;
    if (y0 < low + 0.07) continue;
    faceRect(wall, f, lo, hi, y, y0, SPONGE);
    let t = lo;
    for (let col = 0; col < columns; col++) {
      const center = (col + 0.5) * spacing;
      const a = center - pane / 2, b = center + pane / 2;
      if (a < lo + 0.035 || b > hi - 0.035) continue;
      faceRect(wall, f, t, a, y0, y1, SPONGE);
      const [x, , z] = framePoint(f, center, 0);
      const along = alongSimmons(x, z), seed = x * 3.27 + z * 1.73 + row * 9.4;
      // The painted returns occur in clusters around structural openings.
      const noise = hash1(seed), zone = Math.floor((along + row * 0.48) / 5.3);
      const stress = hash1(zone + Math.floor(row / 4) * 25.8);
      const accent = stress > 0.53 ? jambColors[Math.floor(hash1(zone + 17.4) * jambColors.length)] : SHADOW_SILVER;
      const tint = C(noise > 0.75 ? '#879699' : '#63747d').multiplyScalar(0.72 + hash1(seed + 5.7) * 0.38);
      windowOpening(wall, glass, f, a, b, y0, y1, depth, SHADOW_SILVER, tint, accent);
      if (hash1(seed + 2.6) > 0.82) faceRect(glow, f, a + 0.035, b - 0.035, y0 + 0.05, y1 - 0.05,
        C(noise > 0.54 ? '#efc49b' : '#acd5ed'), -depth + 0.012);
      t = b;
    }
    faceRect(wall, f, t, hi, y0, y1, SPONGE);
    y = y1;
  }
  faceRect(wall, f, lo, hi, y, high, SPONGE);
}

function buildSimmons(scene, world) {
  const ref = 'W79', parts = world.byRef.get(ref)?.parts;
  if (!parts?.length) return null;
  const group = new THREE.Group();
  group.name = 'Simmons Hall';
  const wall = new Acc(), trim = new Acc(), glass = new Acc(), glow = new Acc();
  const roof = new Acc(true, world.groundTex.roof.size);
  const entranceMullions = [];
  for (const f of simmonsFaces(world, parts, ref)) {
    const front = f.nx * 0.55 + f.nz * 0.835 > 0.92;
    const start = alongSimmons(f.x, f.z), dt = f.tx * 0.835 - f.tz * 0.55;
    const u = start + (f.lo + f.hi) / 2 * dt;
    const span = f.hi - f.lo;
    if (front && f.low > 9 && f.high < 26 && (u < 13 || u > 103) && span > 2) {
      drawSimmonsInfill(wall, glass, f, f.lo, f.hi, f.low, f.high, 0, u > 103);
      continue;
    }
    let low = f.low;
    // Snap cuts to the webs of the grid. A cut through a cell otherwise
    // suppresses every window above and below the opening in that column.
    const spacing = f.L / simmonsColumns(f);
    const gridAt = along => Math.round((along - start) / (dt * spacing)) * spacing;
    if (front && u > 25 && u < 58 && low < 0.05 && f.high >= 8) {
      const stripY = u < 45 ? 8.0 : 5.9;
      const lo = u < 45 ? f.lo : gridAt(52), hi = u < 45 ? f.hi : gridAt(64.5);
      drawSimmonsGrid(wall, glass, glow, f, f.lo, lo, low, stripY);
      drawSimmonsGrid(wall, glass, glow, f, hi, f.hi, low, stripY);
      const stripWidth = hi - lo;
      faceRect(wall, f, lo, hi, 0, 0.27, SHADOW_SILVER);
      faceRect(glass, f, lo, hi, 0.27, 2.75, C('#3c5355'));
      faceRect(glass, f, lo, hi, 2.75, stripY, C(u < 45 ? '#929c9d' : '#5f767a'));
      const count = Math.ceil(stripWidth / 1.61);
      for (let i = 0; i <= count; i++) {
        const t = THREE.MathUtils.lerp(lo, hi, i / count);
        const [x, , z] = framePoint(f, t, 0, 0.035);
        if (entranceMullions.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.002)) continue;
        entranceMullions.push([x, z]);
        faceBox(trim, f, t, stripY / 2, 0.068, stripY, 0.035, 0.10, STEEL);
        faceBox(trim, f, t, 3.12, 0.067, 0.09, 0.86, 1.80, STEEL);
      }
      for (let y = 2.75; y < stripY; y += 1.56) faceBox(trim, f, (lo + hi) / 2, y, stripWidth, 0.074, 0.05, 0.11, STEEL);
      faceBox(trim, f, (lo + hi) / 2, 3.04, stripWidth, 0.09, 0.86, 1.80, C('#729493'));
      low = stripY;
    }
    let left = f.lo;
    if (front) for (const [first, last, y0, y1, shape] of SIMMONS_ATRIA) {
      const a = gridAt(first), b = gridAt(last);
      if (a < left || b > f.hi || y0 < low || y1 > f.high) continue;
      drawAtrium(wall, glass, trim, f, { left: a, right: b, y0, y1, shape });
      drawSimmonsGrid(wall, glass, glow, f, left, a, low, f.high);
      drawSimmonsGrid(wall, glass, glow, f, a, b, low, y0);
      drawSimmonsGrid(wall, glass, glow, f, a, b, y1, f.high);
      left = b;
    }
    drawSimmonsGrid(wall, glass, glow, f, left, f.hi, low, f.high);
    if (Math.abs(f.high - f.part.wallTop) < 0.01) faceBox(trim, f, (f.lo + f.hi) / 2, f.high - 0.065, f.hi - f.lo, 0.10, 0.018, 0.11, SILL);
  }
  for (const p of parts) {
    const terrace = p.wallTop < 25;
    addFlatPoly(roof, p.ring, p.holes, p.wallTop, C(terrace ? '#a6aca9' : '#bec2c0'));
    if (p.base > 1) addFlatPoly(wall, p.ring, p.holes, p.base, SHADOW_SILVER, false);
  }
  const roofing = C('#c6c6bb'), roofShade = C('#8f9691');
  for (const [x, z, w, d, h] of [[-805.65, 300.24, 4.6, 3.3, 2.33], [-767.57, 278.22, 5.1, 3.8, 2.33], [-737.81, 258.39, 3.1, 3.5, 1.42]]) {
    const deck = parts.find((p) => p.wallTop > 31 && world.inside(p, x, z));
    if (!deck) continue;
    const yaw = 0.58, c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [width, depth, base, height, color] of [
      [w, d, deck.wallTop, h, roofShade], [w + 0.08, d + 0.08, deck.wallTop + h, 0.20, roofing],
    ]) {
      addBox(trim, x, base + height / 2, z, width, height, depth, yaw, color);
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [
        x + (a * width * c + b * depth * s) / 2, z + (-a * width * s + b * depth * c) / 2,
      ]);
      const top = base + height;
      world.addBuilding({
        i: -1, ref, name: 'Simmons rooftop equipment', ring: corners.flat(), holes: [], cx: x, cz: z,
        base, top, wallTop: top, roof: 'flat', area: width * depth,
        minx: Math.min(...corners.map(p => p[0])), maxx: Math.max(...corners.map(p => p[0])),
        minz: Math.min(...corners.map(p => p[1])), maxz: Math.max(...corners.map(p => p[1])),
      });
    }
  }
  sceneMesh(group, wall, 'Deep anodized-aluminum window grid', { roughness: 0.59, metalness: 0.30 }, null, false);
  sceneMesh(group, glass, 'Dormitory windows and tall recessed atria', { roughness: 0.28, metalness: 0.38 }, null, false);
  sceneMesh(group, trim, 'Simmons coping and entrance framing', { roughness: 0.62, metalness: 0.27 });
  sceneMesh(group, roof, 'Simmons open roof terraces', { map: world.groundTex.roof.map, roughness: 0.97 });
  const lit = sceneMesh(group, glow, 'Dorm room lights', {}, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }), false);
  if (lit) lit.visible = false;
  scene.add(group);
  return lit;
}

// Long runs of sash share a recessed reveal. Draw individual lights and
// shades at the glass plane to avoid hundreds of additional box meshes.
function drawTowerBand(walls, windows, trim, f, a, b, sill, head, panes, corner, tang, seed, reveal, sash) {
  const depth = corner ? 0 : 0.18;
  if (!corner) recessReturns(walls, f, a, b, sill, head, depth, reveal);
  faceRect(trim, f, a, b, sill, sill + 0.08, sash, -depth);
  faceRect(trim, f, a, b, head - 0.08, head, sash, -depth);
  const pitch = (b - a) / panes;
  for (let i = 0; i < panes; i++) {
    const t = a + i * pitch, gap = i % 2 ? 0.036 : 0.048;
    const lo = t + gap, hi = t + pitch - gap;
    faceRect(trim, f, t, lo, sill + 0.08, head - 0.08, sash, -depth);
    faceRect(trim, f, hi, t + pitch, sill + 0.08, head - 0.08, sash, -depth);
    const noise = hash1(seed + i * 2.351);
    const tint = C(tang ? '#455b71' : '#536066').multiplyScalar(0.56 + 0.8 * noise);
    const shade = C(noise > 0.85 ? '#877d71' : '#77838c');
    const split = head - 0.08 - (head - sill - 0.16) * Math.max(0, (noise - 0.68) / 0.32);
    faceRect(windows, f, lo, hi, sill + 0.08, split, tint, -depth);
    faceRect(windows, f, lo, hi, split, head - 0.08, shade, -depth);
    if (corner) faceRect(trim, f, lo, hi, sill + 0.46, sill + 0.51, sash, 0.018);
    if (noise < (tang ? 0.035 : 0.082)) {
      const center = (lo + hi) / 2;
      faceBox(trim, f, center, sill + 0.21, 0.56, 0.36, 0.04, 0.53, SILL);
      faceRect(trim, f, center - 0.23, center + 0.23, sill + 0.1, sill + 0.32, STEEL, 0.31);
    }
  }
}

function buildResidenceTower(scene, world, ref) {
  const parts = world.byRef.get(ref)?.parts;
  if (!parts?.length) return null;
  const group = new THREE.Group();
  const tang = ref === 'W84';
  group.name = tang ? 'Tang Hall' : 'Westgate high-rise';
  const stone = C(tang ? '#b5a692' : '#958a7e'), faceShadow = C(tang ? '#918577' : '#79726d');
  const warm = tang ? stone : C('#a25f47'), baseGlass = C('#435759'), sash = C(tang ? '#202832' : '#9fa7aa');
  const walls = new Acc(), trim = new Acc(), windows = new Acc(), roofs = new Acc(true, world.groundTex.roof.size);
  const body = parts.reduce((largest, p) => p.area > largest.area ? p : largest, parts[0]);
  const levelCount = tang ? 24 : 15;
  const crown = tang ? 1.44 : 0.66;
  const storey = (body.wallTop - body.base - crown) / levelCount;
  for (const f of exposedFaces(world, parts, ref)) {
    const span = f.hi - f.lo, t = (f.lo + f.hi) / 2, low = f.low, high = f.high;
    if (f.part !== body) {
      const slab = f.part.base >= body.wallTop - 0.02;
      const pier = f.part.inheritedRef && f.part.area < 12;
      const opaque = slab || pier;
      faceRect(opaque ? walls : windows, f, f.lo, f.hi, low, high, pier ? stone : slab ? (tang ? SILL : warm) : baseGlass);
      if (opaque) continue;
      for (let n = Math.max(1, Math.floor(span / 1.42)), j = 0; j <= n; j++) {
        faceBox(trim, f, THREE.MathUtils.lerp(f.lo, f.hi, j / n), (low + high) / 2, 0.075, high - low, 0.033, 0.11, sash);
      }
      if (tang && span > 10) for (const pos of [0.25, 0.75]) {
        faceBox(trim, f, f.lo + span * pos, (low + high) / 2, 0.72, high - low, 0.078, 0.19, stone);
      }
      faceBox(trim, f, t, high - 0.05, span, 0.1, 0.022, 0.13, stone);
      continue;
    }
    // Tang's clipped corners are broad glazed bays, with taller lights
    // than the adjacent three strips. Westgate has continuous silver sash.
    if (!tang && f.L < 3.8) {
      faceRect(walls, f, f.lo, f.hi, low, high, faceShadow);
      continue;
    }
    const corner = tang && f.L < 7;
    const bands = !tang ? [[0.12, f.L - 0.12, 16]]
      : corner ? [[0, f.L, 4]]
      : [[0.08, 3.07, 4], [3.91, f.L - 3.91, 8], [f.L - 3.07, f.L - 0.08, 4]];
    for (let floor = 0; floor < levelCount; floor++) {
      const bottom = body.base + floor * storey, top = bottom + storey;
      if (top <= low + 0.04 || bottom >= high - 0.04) continue;
      const y0 = Math.max(low, bottom), y1 = Math.min(high, top);
      const sill = bottom + storey * (corner ? 0.16 : tang ? 0.38 : 0.36);
      const head = top - storey * (tang ? 0.13 : 0.08);
      if (sill <= y0 || head >= y1) {
        faceRect(walls, f, f.lo, f.hi, y0, y1, stone);
        continue;
      }
      faceRect(walls, f, f.lo, f.hi, y0, sill, warm);
      faceRect(walls, f, f.lo, f.hi, head, y1, stone);
      let prev = f.lo;
      for (const [a, b, panes] of bands) {
        if (a < f.lo || b > f.hi) continue;
        faceRect(walls, f, prev, a, sill, head, stone);
        drawTowerBand(walls, windows, trim, f, a, b, sill, head, panes, corner, tang,
          f.x * 4 + f.z + floor * 4.77 + a, faceShadow, sash);
        if (!corner) faceBox(trim, f, (a + b) / 2, sill - 0.045, b - a, 0.085, 0, 0.24, faceShadow);
        prev = b;
      }
      faceRect(walls, f, prev, f.hi, sill, head, stone);
      if (!tang && top <= high + 0.01) faceBox(trim, f, t, top - 0.095, span, 0.18, 0.09, 0.27, stone);
    }
    if (high === body.wallTop) {
      faceRect(walls, f, f.lo, f.hi, high - crown, high, stone);
      faceBox(trim, f, t, high - 0.12, span, 0.23, 0.036, 0.15, faceShadow);
    }
  }
  for (const p of parts) {
    addFlatPoly(roofs, p.ring, p.holes, p.wallTop, C('#b1ada0'));
    if (p.base > 0.5) addFlatPoly(walls, p.ring, p.holes, p.base, faceShadow, false);
  }
  sceneMesh(group, walls, 'Concrete piers and floor panels', { roughness: 0.91 });
  sceneMesh(group, trim, 'Projected slab edges and sashes', { roughness: 0.84 });
  sceneMesh(group, windows, 'Recessed horizontal glazing', { roughness: 0.27, metalness: 0.27 }, null, false);
  sceneMesh(group, roofs, 'Stepped tower and penthouse roofs', { map: world.groundTex.roof.map, roughness: 0.98 });
  scene.add(group);
  return group;
}

export function buildWestCampusBuildings(scene, world) {
  buildVassar(scene, world);
  const residentialLights = buildSimmons(scene, world);
  buildResidenceTower(scene, world, 'W84');
  buildResidenceTower(scene, world, 'W85');
  return {
    update(_dt, _time, night) {
      if (residentialLights) {
        residentialLights.visible = night > 0.045;
        residentialLights.material.opacity = 0.31 * night;
      }
    },
  };
}

export { exposedFaces, opaqueBrick as campusBrickMaterial };
