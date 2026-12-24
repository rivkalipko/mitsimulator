import * as THREE from 'three';
import { Acc, addBox } from './world.js';
import { duPontCourts } from './du-pont.js';
import { SITE_FENCE_LINES } from './site-fence-data.js';

const CELL_SIZE = 16;
const STYLES = {
  field: { height: 1.95, halfWidth: 0.047 },
  divider: { height: 1.45, halfWidth: 0.046 },
  hockey: { height: 1.68, halfWidth: 0.044 },
  outfield: { height: 1.92, halfWidth: 0.055 },
  tennis: { height: 3.05, halfWidth: 0.047 },
  pickets: { height: 1.08, halfWidth: 0.035 },
  perimeter: { height: 1.16, halfWidth: 0.17 },
  seatWall: { height: 0.47, halfWidth: 0.24 },
};
const SPORTS_METAL = new THREE.Color('#353c38');
const COURT_METAL = new THREE.Color('#232624');
const FIELD_CAP = new THREE.Color('#3c5145');
const WINDSCREEN = new THREE.Color('#2b3a32');
const WALL = new THREE.Color('#5b5750');
const WALL_CAP = new THREE.Color('#858075');
const PIER = new THREE.Color('#885950');
const PIER_JOINT = new THREE.Color('#745f58');
const WIRE = new THREE.Color('#424b45');
const NET = new THREE.Color('#3f4643');
const TENNIS_MESH = new THREE.Color('#262a2a');
const NET_BAND = new THREE.Color('#e9e7dd');
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const cellKey = (x, z) => x * 100003 + z;
const BACKSTOP_HEIGHT = 6.3;

// Open the chain link where mapped footways cross into the athletic fields.
// Fence ID -> segment number -> meters along that segment to the gate center.
const fieldGates = {
  3900: { 3: 5.17 },
  3899: { 18: 3.46 },
  3896: { 8: 6.19, 10: 3.25 },
  12876: { 11: 9.11 },
  3769: { 5: 5.91 },
  12940: { 8: 6.36 },
};

function chainLinkTexture() {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const up = (x + y) % size;
    const down = (size + x - y) % size;
    const distance = Math.min(up, size - up, down, size - down);
    pixels[(y * size + x) * 4 + 3] = Math.round(255 * clamp01((3.3 - distance) / 2));
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function makeSegment(a, b, base, style) {
  const [ax, az] = a, [bx, bz] = b;
  const dx = bx - ax, dz = bz - az;
  const length = Math.hypot(dx, dz);
  if (length < 0.02) return null;
  return {
    ax, az, bx, bz, length, tx: dx / length, tz: dz / length,
    nx: dz / length, nz: -dx / length,
    ry: Math.atan2(-dz, dx),
    base, top: base + style.height, halfWidth: style.halfWidth,
  };
}

function addWirePanel(links, s, y0, y1, phase, weave, color, endY = y1, square = false) {
  const { ax, az, bx, bz, length, nx, nz } = s;
  const u0 = phase / weave, u1 = (phase + length) / weave;
  const points = [[ax, y0, az, u0, 0], [bx, y0, bz, u1, 0], [bx, endY, bz, u1, (endY - y0) / weave], [ax, y1, az, u0, (y1 - y0) / weave]];
  for (const k of [0, 1, 2, 0, 2, 3]) {
    const [x, y, z, u, v] = points[k];
    links.v(x, y, z, -nx, 0, -nz, color, square ? (u + v) / 2 : u, square ? (u - v) / 2 : v);
  }
}

function addAthleticFence(opaque, links, s, posts, phase, style, screened, netHeight) {
  const { ax, az, bx, bz, ry, tx, tz, length, base, top, nx, nz } = s;
  const x = (ax + bx) / 2, z = (az + bz) / 2;
  const railTop = netHeight ? base + STYLES[style].height : top;
  const padded = style === 'outfield';
  const railSize = padded ? 0.09 : 0.046;
  addBox(opaque, x, railTop - railSize / 2, z, length + 0.025, railSize, railSize, ry, padded ? FIELD_CAP : SPORTS_METAL);
  addBox(opaque, x, base + 0.095, z, length, 0.026, 0.032, ry, SPORTS_METAL);
  if (screened || padded) {
    const screenHeight = padded ? 1.63 : 1.75;
    const screenBase = base + (padded ? 0.13 : 0.25);
    addBox(opaque, x, screenBase + screenHeight / 2, z, length, screenHeight, 0.022, ry, WINDSCREEN);
  }
  const bays = Math.ceil(length / 2.75);
  for (let i = 0; i <= bays; i++) {
    const d = length * i / bays;
    const px = ax + tx * d, pz = az + tz * d;
    const key = `${px.toFixed(2)},${pz.toFixed(2)},${railTop.toFixed(1)}`;
    if (posts.has(key)) continue;
    posts.add(key);
    addBox(opaque, px, (base + railTop) / 2, pz, 0.071, railTop - base, 0.071, ry, SPORTS_METAL);
    addBox(opaque, px, railTop + 0.011, pz, 0.08, 0.029, 0.08, ry, SPORTS_METAL);
  }
  addWirePanel(links, s, base + 0.087, railTop - 0.03, phase, 0.135, WIRE);
  if (!netHeight) return;

  const netBays = Math.ceil(length / 12);
  for (let i = 0; i <= netBays; i++) {
    const along = length * i / netBays;
    const px = ax + tx * along, pz = az + tz * along;
    const key = `${px.toFixed(2)},${pz.toFixed(2)},${top.toFixed(1)}`;
    if (posts.has(key)) continue;
    posts.add(key);
    addBox(opaque, px + nx * 0.06, (base + top) / 2, pz + nz * 0.06, 0.088, top - base, 0.088, ry, SPORTS_METAL);
  }
  addBox(opaque, x, top - 0.025, z, length, 0.014, 0.014, ry, COURT_METAL);
  addWirePanel(links, s, railTop, top - 0.027, phase, 0.22, NET);
}

function addCourtyardFence(opaque, s, masonry, gate) {
  const { ax, az, bx, bz, length, tx, tz, ry, base, top } = s;
  const cx = (ax + bx) / 2, cz = (az + bz) / 2;
  if (masonry) {
    addBox(opaque, cx, (top + base) / 2 - 0.035, cz, length, top - base - 0.07, 0.31, ry, WALL);
    addBox(opaque, cx, top - 0.035, cz, length + 0.025, 0.07, 0.36, ry, WALL_CAP);
    for (const [x, z] of [[ax, az], [bx, bz]]) {
      addBox(opaque, x, (top + base) / 2, z, 0.36, top - base, 0.37, ry, PIER);
      for (let y = base + 0.077; y < top - 0.08; y += 0.077) {
        addBox(opaque, x, y, z, 0.365, 0.006, 0.375, ry, PIER_JOINT);
      }
    }
    return;
  }
  for (const y of [base + 0.115, top - 0.055]) {
    addBox(opaque, cx, y, cz, length, 0.043, 0.039, ry, COURT_METAL);
  }
  const pickets = Math.ceil(length / 0.15);
  for (let i = 0; i <= pickets; i++) {
    const d = length * i / pickets;
    const width = i % 12 === 0 || i === pickets ? 0.063 : 0.022;
    addBox(opaque, ax + tx * d, (top + base + 0.09) / 2, az + tz * d, width, top - base - 0.09, width, ry, COURT_METAL);
  }
  if (gate) {
    // Closed two-leaf frame where the Memorial Drive gate meets the courtyard return.
    for (const [x, z] of [[ax, az], [cx, cz], [bx, bz]]) {
      addBox(opaque, x, (top + base) / 2, z, 0.073, top - base, 0.071, ry, COURT_METAL);
    }
    addBox(opaque, cx, base + 0.55, cz, 0.20, 0.08, 0.067, ry, COURT_METAL);
  }
}

function addTennisNets(world, opaque, links, register) {
  for (const { p } of duPontCourts(world.data)) {
    const center = [(p[0] + p[4]) / 2, (p[1] + p[5]) / 2];
    const [cx, cz] = center;

    // The mapped rectangles follow the doubles lines, with the posts beyond each sideline.
    const sideLength = Math.hypot(p[2] - p[0], p[3] - p[1]);
    const adjacent = Math.hypot(p[4] - p[2], p[5] - p[3]);
    const i = sideLength < adjacent ? 0 : 2, j = (i + 2) % 8;
    const dx = p[j] - p[i], dz = p[j + 1] - p[i + 1];
    const span = Math.hypot(dx, dz);
    if (span < 9) continue;
    const reach = 0.5 + 0.91 / span;
    const a = [cx - dx * reach, cz - dz * reach], b = [cx + dx * reach, cz + dz * reach];
    const base = Math.max(0.032, world.groundAt(cx, cz, 0.04));
    const peak = base + 1.067, dip = base + 0.914;
    const left = makeSegment(a, center, base, { height: peak - base, halfWidth: 0.018 });
    const right = makeSegment(center, b, base, { height: dip - base, halfWidth: 0.018 });
    for (const [net, y0, y1] of [[left, peak, dip], [right, dip, peak]]) {
      net.topSlope = (y1 - y0) / net.length;
      register(net, 'duPont-net');
      addWirePanel(links, net, base + 0.030, y0 - 0.034, net === left ? 0 : left.length, 0.052, TENNIS_MESH, y1 - 0.034, true);
      const edge = [[net.ax, y0, net.az], [net.ax, y0 - 0.052, net.az], [net.bx, y1 - 0.052, net.bz], [net.bx, y1, net.bz]];
      opaque.quad(...edge, NET_BAND);
      opaque.quad(...[...edge].reverse(), NET_BAND);
    }
    for (const [x, z] of [a, b]) addBox(opaque, x, (base + peak) / 2, z, 0.07, peak - base, 0.07, left.ry, COURT_METAL);
    addBox(opaque, cx, base + 0.036, cz, span + 1.82, 0.042, 0.03, left.ry, TENNIS_MESH);
    addBox(opaque, cx, (base + dip) / 2, cz, 0.05, dip - base, 0.026, left.ry, NET_BAND);
  }
}

function nearestOnSegment(s, x, z) {
  return Math.max(0, Math.min(s.length, (x - s.ax) * s.tx + (z - s.az) * s.tz));
}

function topAt(s, d) {
  return s.top + (s.topSlope || 0) * d;
}

export function buildSiteFences(scene, world) {
  const opaque = new Acc(), links = new Acc(true);
  const group = new THREE.Group();
  group.name = 'Athletic fields and Next House fences';
  const cells = new Map(), posts = new Set(), segments = [];
  function register(s, id) {
    s.id = id;
    segments.push(s);
    const x0 = Math.floor((Math.min(s.ax, s.bx) - s.halfWidth) / CELL_SIZE);
    const x1 = Math.floor((Math.max(s.ax, s.bx) + s.halfWidth) / CELL_SIZE);
    const z0 = Math.floor((Math.min(s.az, s.bz) - s.halfWidth) / CELL_SIZE);
    const z1 = Math.floor((Math.max(s.az, s.bz) + s.halfWidth) / CELL_SIZE);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const key = cellKey(x, z);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(s);
    }
  }
  for (const { id, path, style, masonrySegments, screenedSegments, netSegments, gateSegments } of SITE_FENCE_LINES) {
    let phase = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      const ground = world.groundAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.04);
      const masonry = masonrySegments?.includes(i);
      const netHeight = netSegments?.includes(i) ? BACKSTOP_HEIGHT : 0;
      const dimensions = style === 'perimeter' && !masonry ? STYLES.pickets : STYLES[style];
      const s = makeSegment(a, b, ground, dimensions);
      if (!s) continue;
      const gate = fieldGates[id]?.[i];
      if (gate > 1.1 && gate < s.length - 1.1) {
        const point = d => [s.ax + d * s.tx, s.az + d * s.tz];
        for (const [lo, hi] of [[0, gate - 1.1], [gate + 1.1, s.length]]) {
          const panel = makeSegment(point(lo), point(hi), ground, dimensions);
          addAthleticFence(opaque, links, panel, posts, phase + lo, style, false, 0);
          register(panel, id);
        }
        phase += s.length;
        continue;
      }
      if (netHeight) s.top = s.base + netHeight;
      if (style === 'perimeter') addCourtyardFence(opaque, s, masonry, gateSegments?.includes(i));
      else if (style === 'seatWall') {
        const x = (s.ax + s.bx) / 2, z = (s.az + s.bz) / 2;
        addBox(opaque, x, s.base + 0.2, z, s.length + 0.08, 0.40, 0.39, s.ry, WALL);
        addBox(opaque, x, s.top - 0.035, z, s.length + 0.12, 0.07, s.halfWidth * 2, s.ry, WALL_CAP);
      } else addAthleticFence(opaque, links, s, posts, phase, style, screenedSegments?.includes(i), netHeight);
      phase += s.length;
      register(s, id);
    }
  }
  addTennisNets(world, opaque, links, register);
  const frames = new THREE.Mesh(opaque.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.12 }));
  frames.name = 'Fence frames, pickets, and masonry';
  frames.castShadow = frames.receiveShadow = true;
  const wire = new THREE.Mesh(links.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, map: chainLinkTexture(), transparent: true, alphaTest: 0.045,
    depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.82,
  }));
  wire.name = 'Athletic chain-link mesh';
  wire.receiveShadow = true;
  wire.layers.set(1);
  group.add(frames, wire);
  scene.add(group);

  function candidates(left, top, right, bottom) {
    const x0 = Math.floor(left / CELL_SIZE), x1 = Math.floor(right / CELL_SIZE);
    const z0 = Math.floor(top / CELL_SIZE), z1 = Math.floor(bottom / CELL_SIZE);
    if (x0 === x1 && z0 === z1) return cells.get(cellKey(x0, z0)) || [];
    const unique = new Set();
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      for (const s of cells.get(cellKey(x, z)) || []) unique.add(s);
    }
    return unique;
  }

  function solidAt(x, y, z) {
    for (const s of cells.get(cellKey(Math.floor(x / CELL_SIZE), Math.floor(z / CELL_SIZE))) || []) {
      const d = nearestOnSegment(s, x, z);
      if (y < s.base || y >= topAt(s, d)) continue;
      if (Math.hypot(x - s.ax - s.tx * d, z - s.az - s.tz * d) < s.halfWidth) return true;
    }
    return false;
  }

  function collide(p, y, r, height = 1.75, prev) {
    let hit = null;
    // Catch fast steps across a thin fence before solving overlaps at corners and ends.
    if (prev) {
      let earliest = 1, crossed = null, direction = 1, crossedTop;
      for (const s of candidates(Math.min(p.x, prev.x), Math.min(p.z, prev.z), Math.max(p.x, prev.x), Math.max(p.z, prev.z))) {
        if (y + height <= s.base) continue;
        const from = (prev.x - s.ax) * s.nx + (prev.z - s.az) * s.nz;
        const to = (p.x - s.ax) * s.nx + (p.z - s.az) * s.nz;
        if (from * to >= 0) continue;
        const t = from / (from - to);
        if (t >= earliest) continue;
        const x = prev.x + (p.x - prev.x) * t, z = prev.z + (p.z - prev.z) * t;
        const d = (x - s.ax) * s.tx + (z - s.az) * s.tz;
        const top = topAt(s, d);
        if (d < 0 || d > s.length || y >= top - 0.025) continue;
        earliest = t;
        crossed = s;
        crossedTop = top;
        direction = Math.sign(from);
      }
      if (crossed) {
        const s = crossed;
        const d = nearestOnSegment(s, p.x, p.z);
        const offset = r + s.halfWidth + 0.001;
        const nx = s.nx * direction, nz = s.nz * direction;
        p.x = s.ax + s.tx * d + nx * offset;
        p.z = s.az + s.tz * d + nz * offset;
        hit = { nx, nz, top: crossedTop, b: null };
      }
    }
    for (let iteration = 0; iteration < 3; iteration++) {
      let overlap = 0, contact = null;
      for (const s of candidates(p.x - r, p.z - r, p.x + r, p.z + r)) {
        const d = nearestOnSegment(s, p.x, p.z);
        const top = topAt(s, d);
        if (y >= top - 0.025 || y + height <= s.base) continue;
        const dx = p.x - s.ax - s.tx * d, dz = p.z - s.az - s.tz * d;
        const distance = Math.hypot(dx, dz);
        const depth = r + s.halfWidth - distance;
        if (depth <= overlap) continue;
        const side = prev ? Math.sign((prev.x - s.ax) * s.nx + (prev.z - s.az) * s.nz) || 1 : 1;
        const nx = distance > 1e-6 ? dx / distance : s.nx * side;
        const nz = distance > 1e-6 ? dz / distance : s.nz * side;
        overlap = depth;
        contact = { nx, nz, top, b: null };
      }
      if (!contact) break;
      p.x += contact.nx * (overlap + 0.001);
      p.z += contact.nz * (overlap + 0.001);
      hit = contact;
    }
    return hit;
  }

  return { collide, solidAt, segments };
}
