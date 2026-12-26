import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, hash1, ringArea } from './world.js';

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

function buildVassar(scene, world) {
  const ref = 'W46', parts = world.byRef.get(ref)?.parts;
  if (!parts?.length) return null;
  const group = new THREE.Group();
  group.name = 'New Vassar Residence Hall';
  const brick = new Acc(true), trim = new Acc(), glass = new Acc(), roofs = new Acc(true, world.groundTex.roof.size);
  const white = C('#deddd5'), terracotta = C('#ce7953'), blue = C('#4c94bd'), window = C('#536b75');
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
        faceBox(trim, f, center, yy + h + 0.06, w + 0.18, 0.09, 0.07, 0.22, isTrackSide ? SILL : metal);
        faceBox(trim, f, center, yy + h * 0.42, w, 0.051, -d + 0.023, 0.049, STEEL);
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
  const paving = new Acc(true, 2.4);
  addFlatPoly(paving, [-579.1, 126.75, -571.3, 122.05, -565.4, 128.19, -555.21, 139.17,
    -565.8, 146.22, -575.3, 136.44, -579.2, 131.28], null, 0.088, C('#bdbbb0'));
  sceneMesh(group, paving, 'Pacific Crossing forecourt paving', {
    map: world.groundTex.concrete.map, roughness: 0.95,
    polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8,
  }, null, false);
  const timber = C('#927151'), benchSide = C('#665c50');
  for (const [x, z, length, yaw] of [[-574.3, 130.6, 3.55, -0.49], [-568.3, 135.1, 3.0, 0.77], [-563.01, 137.4, 3.2, -0.53]]) {
    addBox(trim, x, 0.25, z, length, 0.34, 0.83, yaw, benchSide);
    const nx = Math.sin(yaw), nz = Math.cos(yaw);
    for (let i = -4; i <= 4; i++) addBox(trim, x + nx * i * 0.09, 0.449, z + nz * i * 0.09, length + 0.13, 0.054, 0.075, yaw, timber);
    const dx = Math.cos(yaw) * (length / 2 - 0.28), dz = -Math.sin(yaw) * (length / 2 - 0.28);
    world.addRail(x - dx, z - dz, x + dx, z + dz, 0.08, 0.477, 0.81);
  }
  // The cantilevered west volume sits above round silver columns and glazing.
  const pierGeo = new THREE.CylinderGeometry(0.44, 0.46, 4, 16);
  const pierMat = new THREE.MeshStandardMaterial({ color: '#bbbfb9', metalness: 0.19, roughness: 0.68 });
  for (const [x, z] of [[-565.56, 129.0], [-562.12, 127.52], [-555.48, 126.6], [-550.9, 128.8]]) {
    const pier = new THREE.Mesh(pierGeo, pierMat);
    pier.position.set(x, 2, z); pier.castShadow = pier.receiveShadow = true; group.add(pier);
    world.addPost(x, z, 0, 4, 0.45);
  }
}

const SPONGE = C('#bec5c6'), SHADOW_SILVER = C('#888f90');
const jambColors = [C('#e5bf36'), C('#c76345'), C('#718b9e'), C('#79926a')];
const alongSimmons = (x, z) => (x + 821.7) * 0.835 - (z - 302.9) * 0.55;

// Reveal bands and large glazed atria follow the architects' south elevation photographs.
const SIMMONS_ATRIA = [
  [20.3, 24.1, 21.25, 27.4, [[0.19, 0], [0.71, 0.06], [0.98, 1], [0.30, 0.98], [0.04, 0.59]]],
  [33.5, 36.9, 8.9, 14.45, [[0.37, 0.04], [0.94, 0], [0.70, 0.65], [0.35, 1], [0.13, 0.79]]],
  [56.0, 60.7, 17.05, 26.1, [[0.02, 0.01], [0.99, 0], [0.99, 0.97], [0.03, 1]]],
  [69.0, 72.4, 12.65, 17.4, [[0.35, 0], [0.95, 0.11], [0.76, 0.83], [0.18, 1], [0.01, 0.63]]],
  [96.5, 99.05, 9.7, 15.0, [[0.20, 0], [0.97, 0.07], [0.63, 0.95], [0.29, 1], [0.02, 0.74]]],
];

function openWindowRegion(f) {
  if (f.nx * 0.55 + f.nz * 0.835 < 0.92) return null;
  const start = alongSimmons(f.x, f.z), dt = f.tx * 0.835 - f.tz * 0.55;
  const min = start + f.lo * dt, max = start + f.hi * dt;
  for (const [first, last, y0, y1, shape] of SIMMONS_ATRIA) {
    if (first > Math.min(min, max) + 0.08 && last < Math.max(min, max) - 0.08 && y0 > f.low + 0.08 && y1 < f.high - 0.08) {
      const a = (first - start) / dt, b = (last - start) / dt;
      return { left: Math.min(a, b), right: Math.max(a, b), y0, y1, shape };
    }
  }
  return null;
}

function drawAtrium(wall, glass, trim, f, area) {
  const { left, right, y0, y1, shape } = area;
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
  drawPoly(glass, hole, THREE.ShapeUtils.triangulateShape(hole, []), C('#586e7b'), -depth);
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

function drawSimmonsGrid(wall, glass, glow, f, lo, hi, low, high) {
  const pitch = 1.024, pane = 0.63, depth = 0.455;
  const columns = Math.max(1, Math.round(f.L / 1.045)), spacing = f.L / columns;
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
      const noise = hash1(seed), stress = noise + 0.27 * Math.sin(along * 0.53 + row * 0.46);
      const accent = stress > 0.77 ? jambColors[Math.floor(hash1(seed + 12.18) * jambColors.length)] : SHADOW_SILVER;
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
  for (const f of exposedFaces(world, parts, ref)) {
    const region = openWindowRegion(f);
    const mid = framePoint(f, (f.lo + f.hi) / 2, 0), u = alongSimmons(mid[0], mid[2]);
    const cafe = f.nx * 0.55 + f.nz * 0.835 > 0.92 && u > 25 && u < 58 && f.low < 0.05 && f.high >= 3.1;
    let low = f.low;
    if (cafe) {
      const stripY = 2.75;
      faceRect(glass, f, f.lo, f.hi, 0.27, stripY, C('#667977'), 0);
      faceRect(wall, f, f.lo, f.hi, 0, 0.27, SHADOW_SILVER);
      const count = Math.ceil((f.hi - f.lo) / 1.38);
      for (let i = 0; i <= count; i++) {
        const u = THREE.MathUtils.lerp(f.lo, f.hi, i / count);
        const [x, , z] = framePoint(f, u, 1.51, 0.035);
        if (entranceMullions.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.002)) continue;
        entranceMullions.push([x, z]);
        faceBox(trim, f, u, 1.51, 0.063, 2.55, 0.035, 0.10, STEEL);
      }
      faceBox(trim, f, (f.lo + f.hi) / 2, 2.89, f.hi - f.lo, 0.18, 0.25, 0.55, SPONGE);
      low = stripY;
    }
    if (region) {
      drawAtrium(wall, glass, trim, f, region);
      for (const [lo, hi, y0, y1] of [[f.lo, f.hi, low, region.y0], [f.lo, region.left, region.y0, region.y1],
        [region.right, f.hi, region.y0, region.y1], [f.lo, f.hi, region.y1, f.high]]) drawSimmonsGrid(wall, glass, glow, f, lo, hi, y0, y1);
    } else drawSimmonsGrid(wall, glass, glow, f, f.lo, f.hi, low, f.high);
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

function buildResidenceTower(scene, world, ref) {
  const parts = world.byRef.get(ref)?.parts;
  if (!parts?.length) return null;
  const group = new THREE.Group();
  const tang = ref === 'W84';
  group.name = tang ? 'Tang Hall' : 'Westgate high-rise';
  const stone = C(tang ? '#c7beb0' : '#b4ada0'), faceShadow = C(tang ? '#a6a095' : '#908b82');
  const warm = C(tang ? '#c6bfb2' : '#ad7c63'), baseGlass = C('#435759'), sash = C('#444d51');
  const walls = new Acc(), trim = new Acc(), windows = new Acc(), roofs = new Acc(true, world.groundTex.roof.size);
  const body = parts.reduce((largest, p) => p.area > largest.area ? p : largest, parts[0]);
  const levelCount = tang ? 24 : 15;
  const storey = (body.wallTop - body.base) / levelCount;
  for (const f of exposedFaces(world, parts, ref)) {
    const span = f.hi - f.lo, t = (f.lo + f.hi) / 2, low = f.low, high = f.high;
    if (f.part !== body) {
      const slab = f.part.base >= body.wallTop - 0.02;
      const pier = f.part.inheritedRef && f.part.area < 12;
      const opaque = slab || pier;
      faceRect(opaque ? walls : windows, f, f.lo, f.hi, low, high, pier ? stone : slab ? (tang ? faceShadow : warm) : baseGlass);
      if (opaque) continue;
      for (let n = Math.max(1, Math.floor(span / 1.42)), j = 0; j <= n; j++) {
        faceBox(trim, f, THREE.MathUtils.lerp(f.lo, f.hi, j / n), (low + high) / 2, 0.075, high - low, 0.033, 0.11, sash);
      }
      faceBox(trim, f, t, high - 0.05, span, 0.1, 0.022, 0.13, stone);
      continue;
    }
    const count = f.L > 12 ? (tang ? 2 : 3) : f.L > 5.0 ? 2 : 1, pitch = f.L / count;
    const chamfer = f.L < 5.7 && tang, core = !tang && f.L < 3.8;
    for (let floor = 0; floor < levelCount; floor++) {
      const bottom = body.base + floor * storey, top = bottom + storey;
      if (top <= low + 0.04 || bottom >= high - 0.04) continue;
      const y0 = Math.max(low, bottom), y1 = Math.min(high, top);
      const sill = bottom + storey * (tang ? 0.32 : 0.41), head = top - storey * 0.14;
      if (sill <= y0 || head >= y1 || core) {
        faceRect(walls, f, f.lo, f.hi, y0, y1, core ? faceShadow : stone);
        continue;
      }
      faceRect(walls, f, f.lo, f.hi, y0, sill, warm);
      faceRect(walls, f, f.lo, f.hi, head, y1, stone);
      let prev = f.lo;
      for (let j = 0; j < count; j++) {
        const mid = (j + 0.5) * pitch, width = pitch - (chamfer ? 0.70 : tang ? 0.82 : 0.54);
        const a = mid - width / 2, b = mid + width / 2;
        if (a < f.lo + 0.025 || b > f.hi - 0.025 || width < 0.35) continue;
        faceRect(walls, f, prev, a, sill, head, stone);
        const seed = hash1(f.x * 4 + f.z + floor * 4.77 + j);
        const tint = C(seed > 0.72 ? '#8c949b' : '#56616a').multiplyScalar(0.69 + seed * 0.45);
        const depth = tang ? 0.24 : 0.17;
        windowOpening(walls, windows, f, a, b, sill, head, depth, faceShadow, tint);
        const divisions = Math.max(1, Math.round(width / (tang ? 1.32 : 1.12)));
        for (let i = 1; i < divisions; i++) faceBox(trim, f, THREE.MathUtils.lerp(a, b, i / divisions), (sill + head) / 2,
          0.045, head - sill, -depth + 0.034, 0.053, sash);
        prev = b;
      }
      faceRect(walls, f, prev, f.hi, sill, head, stone);
      if (top <= high + 0.01) faceBox(trim, f, t, top - (tang ? 0.075 : 0.115), span, tang ? 0.11 : 0.18, 0.09,
        tang ? 0.23 : 0.27, stone);
    }
    if (core) faceBox(trim, f, t, (low + high) / 2, Math.min(span - 0.05, 1.18), high - low, 0.08, 0.20, stone);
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
