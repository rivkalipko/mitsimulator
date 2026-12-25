import * as THREE from 'three';
import { Acc, STEP, addBox, addFlatPoly, hash1, pip, ringArea } from './world.js';
import {
  lotRing, plazaRing, plazaNorthWalk, plazaStairs, frontStairs, riverStairs, riverCourt, riverCourtFront,
  riverLawn, riverBedFront, shamesBed, hermannBeds, hermannTrees, additionalParking, additionalStallRows,
} from './east-campus-survey.js';
import { campusParking } from './campus-parking-data.js';
import { addMediaCampusGrades, addMemorialParkingGrades, addSloanNorthGarden, drawEastGradeFixtures, memorialRows } from './east-grade-details.js';
import { drawHaydenWestRails, registerCentralCampusGrades } from './central-campus-grades.js';
import { drawHaydenNorthFixtures } from './hayden-north-approach.js';
import { addKendallOpenSpace, buildKendallOpenSpace } from './kendall-open-space.js';
import { drawFairchildEntranceFixtures, registerFairchildEntrance } from './fairchild-entrance.js';
import {
  drawOutfiniteTrenchDrains, orientOutfinitePavers, outfinitePaversTexture, outfinitePlantingBeds, registerOutfinitePath,
} from './outfinite-path.js';

const STONE = '#e9ddc9';
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const color = (value) => new THREE.Color(value);

function section(a, b, c, d) { return [...a, ...b, ...d, ...c]; }

function ribbon(a, b, width) {
  const dx = b[0] - a[0], dz = b[1] - a[1], half = width / (2 * Math.hypot(dx, dz));
  const nx = -dz * half, nz = dx * half;
  return section([a[0] + nx, a[1] + nz], [a[0] - nx, a[1] - nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz]);
}

function surfaceTriangles(ring, holes, breaks) {
  const contour = (points) => Array.from({length:points.length/2},(_,i)=>new THREE.Vector2(points[i*2],points[i*2+1]));
  const outside = contour(ring), voids = holes.map(contour);
  const faces = THREE.ShapeUtils.triangulateShape(outside, voids), points = outside.concat(...voids);
  const triangles = [];
  for (const [ai, bi, ci] of faces) {
    let patches = [[ai, bi, ci].flatMap(i => [points[i].x, points[i].y])];
    for (const gradeBreak of breaks) {
      patches = patches.flatMap(patch => {
        const levels = patch.filter((_, i) => i % 2 === 0).map((x, i) => gradeBreak(x, patch[i * 2 + 1]));
        if (!levels.some(value => value < 0) || !levels.some(value => value > 0)) return [patch];
        return [clip(patch, gradeBreak, 0, true), clip(patch, gradeBreak, 0, false)];
      });
    }
    for (const patch of patches) for (let i = 2; i + 3 < patch.length; i += 2) {
      const [ax, az] = patch, bx = patch[i], bz = patch[i + 1], cx = patch[i + 2], cz = patch[i + 3];
      const normal = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      if (Math.abs(normal) < 1e-8) continue;
      triangles.push(normal > 0 ? [ax, az, bx, bz, cx, cz] : [ax, az, cx, cz, bx, bz]);
    }
  }
  return triangles;
}

function surfaceTop(acc, ring, height, col, holes = []) {
  for (const [ax, az, bx, bz, cx, cz] of surfaceTriangles(ring, holes, [])) {
    acc.tri(ax, height(ax, az), az, bx, height(bx, bz), bz, cx, height(cx, cz), cz, col);
  }
}

function checkerTexture() {
  const light = [202,193,175,255], dark = [164,153,138,255];
  const texture = new THREE.DataTexture(new Uint8Array([...light,...dark,...dark,...light]), 2, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function paintHatching(acc, ring, contains, col, height) {
  const axis = Math.SQRT1_2;
  const edge = [];
  for (let i = 0; i < ring.length; i += 2) edge.push([ring[i], ring[i + 1], (ring[i] + ring[i + 1]) * axis]);
  const cuts = edge.map((p) => p[2]);
  for (let level = Math.min(...cuts) + 0.25; level < Math.max(...cuts); level += 0.5) {
    const points = [];
    for (let i = 0; i < edge.length; i++) {
      const [ax, az, a] = edge[i], [bx, bz, b] = edge[(i + 1) % edge.length];
      if ((a < level) === (b < level)) continue;
      const t = (level - a) / (b - a);
      points.push([lerp(ax, bx, t), lerp(az, bz, t)]);
    }
    points.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < points.length; i += 2) {
      const a = points[i - 1], b = points[i];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.12 && contains(...a) && contains(...b)) {
        surfaceTop(acc, ribbon(a, b, 0.085), height, col);
      }
    }
  }
}

function clip(ring, project, edge, keepAbove) {
  const result = [];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
    const a = project(ax, az) - edge, b = project(bx, bz) - edge;
    const insideA = keepAbove ? a >= 0 : a <= 0, insideB = keepAbove ? b >= 0 : b <= 0;
    if (insideA) result.push(ax, az);
    if (insideA !== insideB) result.push(lerp(ax, bx, a / (a - b)), lerp(az, bz, a / (a - b)));
  }
  return result;
}

function projection(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, span = dx * dx + dz * dz;
  return (x, z) => ((x - ax) * dx + (z - az) * dz) / span;
}

class Surface {
  constructor(ring, height, kind, holes = [], breaks = []) {
    this.ring = ring;
    this.holes = holes;
    this.kind = kind;
    this.breaks = breaks;
    // A surveyed bank can assign one elevation to each vertex of its outline.
    // It then uses those same triangles for its slope, walls, and contact.
    const cornerHeights = Array.isArray(height)
      ? new Map(height.map((h, i) => [ring[i * 2] + ',' + ring[i * 2 + 1], h]))
      : null;
    const elevation = cornerHeights ? (x, z) => cornerHeights.get(x + ',' + z) ?? 0
      : typeof height === 'number' ? () => height : height;
    this.top = kind === 'deck' || kind === 'vehicle' ? [] : surfaceTriangles(ring, holes, breaks).map(([ax, az, bx, bz, cx, cz]) =>
      [ax, elevation(ax, az), az, bx, elevation(bx, bz), bz, cx, elevation(cx, cz), cz]);
    // If an authored grade changes slope inside its outline, use the drawn
    // triangle for contact as well. Affine ramps can keep their fast sampler.
    const needsSampling = cornerHeights || typeof height !== 'number' && this.top.some(([ax, ay, az, bx, by, bz, cx, cy, cz]) =>
      Math.abs((ay + by + cy) / 3 - elevation((ax + bx + cx) / 3, (az + bz + cz) / 3)) > .002);
    this.height = needsSampling ? (x, z) => this.heightOnMesh(x, z) ?? elevation(x, z) : elevation;
    const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
    this.bounds = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    this.edges = [ring,...holes].flatMap((outline,hole) => {
      const winding = Math.sign(ringArea(outline)) * (hole ? -1 : 1), nodes=[];
      for (let i=0;i<outline.length;i+=2) {
        const j=(i+2)%outline.length, x=outline[i],z=outline[i+1],dx=outline[j]-x,dz=outline[j+1]-z;
        const length=Math.hypot(dx,dz);
        if (length>0.005) nodes.push({x,z,dx,dz,length,nx:winding*dz/length,nz:-winding*dx/length});
      }
      return nodes;
    });
  }

  heightOnMesh(x, z) {
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of this.top) {
      if (x < Math.min(ax, bx, cx) - .001 || x > Math.max(ax, bx, cx) + .001 ||
          z < Math.min(az, bz, cz) - .001 || z > Math.max(az, bz, cz) + .001) continue;
      const denominator = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      const a = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / denominator;
      const b = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / denominator;
      const c = 1 - a - b;
      if (Math.min(a, b, c) >= -1e-5) return a * ay + b * by + c * cy;
    }
    return null;
  }

  contains(x,z) { return pip(x,z,this.ring) && !this.holes.some((ring)=>pip(x,z,ring)); }

  near(x, z, r = 0) {
    const [x0, z0, x1, z1] = this.bounds;
    return x >= x0 - r && x <= x1 + r && z >= z0 - r && z <= z1 + r;
  }

  collide(p, y, r) {
    if (!this.near(p.x, p.z, r)) return null;
    const inside = this.contains(p.x, p.z);
    let nearest, distance2 = Infinity, bx = 0, bz = 0;
    for (const edge of this.edges) {
      const u = clamp(((p.x - edge.x) * edge.dx + (p.z - edge.z) * edge.dz) / edge.length ** 2, 0, 1);
      const x = edge.x + edge.dx * u, z = edge.z + edge.dz * u;
      const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d2 >= distance2) continue;
      nearest = edge; distance2 = d2; bx = x; bz = z;
    }
    if (!nearest || (!inside && distance2 >= r * r)) return null;
    const top = this.height(inside ? p.x : bx, inside ? p.z : bz);
    if (y >= top - STEP) return null;
    const distance = Math.sqrt(distance2), sign = inside ? -1 : 1;
    const nx = distance > 1e-5 ? sign * (p.x - bx) / distance : nearest.nx;
    const nz = distance > 1e-5 ? sign * (p.z - bz) / distance : nearest.nz;
    p.x = bx + nx * (r + 0.002); p.z = bz + nz * (r + 0.002);
    return { nx, nz, top, b: null };
  }

  draw(top, walls, surfaceColor, wallColor) {
    for (const triangle of this.top) top.tri(...triangle, surfaceColor);
    for (const e of this.edges) {
      const stations = [0, 1];
      for (const gradeBreak of this.breaks) {
        const a = gradeBreak(e.x, e.z), b = gradeBreak(e.x + e.dx, e.z + e.dz);
        if (a * b < 0) stations.push(a / (a - b));
      }
      stations.sort((a, b) => a - b);
      // Raised paving and planting beds are solid to the foundation. A
      // neighboring stair or terrace hides the buried portion of this wall.
      const foundation = -.04;
      for (let i = 1; i < stations.length; i++) {
        const a = stations[i - 1], b = stations[i];
        if (b - a < 1e-6) continue;
        const xa = e.x + e.dx * a, za = e.z + e.dz * a;
        const xb = e.x + e.dx * b, zb = e.z + e.dz * b;
        const ya = this.height(xa, za), yb = this.height(xb, zb);
        if (Math.max(ya, yb) < .018) continue;
        const p = [[xa, foundation, za], [xb, foundation, zb], [xb, yb, zb], [xa, ya, za]];
        if (e.nz * e.dx - e.nx * e.dz > 0) walls.quad(...p, wallColor);
        else walls.quad(p[1], p[0], p[3], p[2], wallColor);
      }
    }
  }
}

const lotHeight = 1.39, plazaHeight = 2.03;

// Shames' planted banks meet the paving at its local height and the outer
// sidewalk at street level. Each surveyed corner supplies an (x, z, height).
function addPlazaBank(site, corners) {
  site.add(corners.flatMap(([x, z]) => [x, z]), corners.map(p => p[2]), 'garden');
}

const VEHICLE_CELL = 12;
const SURFACE_CELL = 32, SURFACE_PAD = 1.5;
const cellKey = (ix, iz) => ix * 100003 + iz;
const riverBed = [...riverBedFront.flat(), ...[...riverCourtFront].reverse().flat()];
const e51Island = [[612.93, -104.12], [613.71, -104.68], [614.41, -105.32],
  [614.99, -106.18], [615.38, -107.21], [615.45, -108.33], [615.36, -109.07]];
const parkingRows = [
  [576, -121.8, 588.6, -92.8, 14, 1],
  [586.5, -122.3, 597.6, -100.4, 11, -1],
  [592.4, -125.9, 603.3, -102.5, 11, 1],
  [600.2, -133.2, 611.9, -110.4, 12, -1],
  [599.1, -89.2, 610.8, -94.3, 5, -1],
];

function parkedBodiesOverlap(a, b) {
  for (const ring of [a, b]) for (const i of [0, 2]) {
    const nx = ring[i + 1] - ring[i + 3], nz = ring[i + 2] - ring[i];
    const projectRing = (r) => [0, 2, 4, 6].map((j) => r[j] * nx + r[j + 1] * nz);
    const aa = projectRing(a), bb = projectRing(b);
    if (Math.max(...aa) <= Math.min(...bb) || Math.max(...bb) <= Math.min(...aa)) return false;
  }
  return true;
}

function curb(acc, points, y, width, height, col) {
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const dx = bx - ax, dz = bz - az;
    addBox(acc, (ax + bx) / 2, y - height / 2, (az + bz) / 2, width, height,
      Math.hypot(dx, dz) + 0.025, Math.atan2(dx, dz), col);
  }
}

function plantBed(acc, ring, y, density, low, high) {
  const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
  const xmin = Math.min(...xs), xmax = Math.max(...xs), zmin = Math.min(...zs), zmax = Math.max(...zs);
  const shades = ['#829343', '#6d8235', '#576b32', '#98965c', '#6a783e'].map(color);
  for (let i = 0; i < (xmax - xmin) * (zmax - zmin) * density; i++) {
    const x = lerp(xmin, xmax, hash1(i * 1.17 + xmin)), z = lerp(zmin, zmax, hash1(i * 1.63 + zmin));
    if (!pip(x, z, ring)) continue;
    const angle = hash1(i * 0.91) * Math.PI * 2, h = lerp(low, high, hash1(i * 2.47));
    const nx = Math.cos(angle), nz = Math.sin(angle), col = shades[i % shades.length];
    const bx = nx * h * 0.22, bz = nz * h * 0.22;
    acc.tri(x - nz * 0.022, y, z + nx * 0.022, x + nz * 0.022, y, z - nx * 0.022, x + bx, y + h, z + bz, col);
    acc.tri(x - nx * 0.015, y, z - nz * 0.015, x + nx * 0.015, y, z + nz * 0.015, x + bx, y + h, z + bz, col);
  }
}

function courtLettering(group) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 56;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b9b2a4'; ctx.fillRect(0, 0, 1024, 56);
  ctx.fillStyle = '#474441'; ctx.font = '30px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('M I T   S L O A N   S C H O O L   O F   M A N A G E M E N T', 512, 28);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const sign = new Acc(true);
  const front = riverCourtFront.slice(3, 7);
  const lengths = front.slice(1).map(([x, z], i) => Math.hypot(x - front[i][0], z - front[i][1]));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let distance = 0;
  for (let i = 0; i < lengths.length; i++) {
    const [ax, az] = front[i], [bx, bz] = front[i + 1], length = lengths[i];
    const nx = (az - bz) / length, nz = (bx - ax) / length;
    const a = [ax + nx * 0.02, az + nz * 0.02], b = [bx + nx * 0.02, bz + nz * 0.02];
    const u0 = distance / total, u1 = (distance + length) / total, tint = color('#ffffff');
    for (const [p, y, u, v] of [[a, 1.11, u0, 0], [b, 1.11, u1, 0], [b, 1.53, u1, 1],
      [a, 1.11, u0, 0], [b, 1.53, u1, 1], [a, 1.53, u0, 1]]) sign.v(p[0], y, p[1], nx, 0, nz, tint, u, v);
    distance += length;
  }
  const mesh = new THREE.Mesh(sign.geometry(), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.84 }));
  mesh.receiveShadow = true;
  group.add(mesh);
}

function courtSculpture(group) {
  // The two rolled steel forms share a 2.2 by 2.5 m envelope in the List Center catalogue.
  const stand = new THREE.Vector3(763.91, 1.72, -145.17);
  const iron = new THREE.MeshStandardMaterial({ color: '#633d2c', roughness: 0.78, metalness: 0.34 });
  for (const [phase, tilt, offset] of [[0.13, -0.33, -0.28], [0.58, 0.46, 0.29]]) {
    const points = [];
    for (let k = 0; k <= 70; k++) {
      const t = k / 70, a = (t * 1.82 + phase) * Math.PI * 2, r = lerp(0.79, 1.08, t);
      const x = Math.sin(a) * r, y = 1.11 + Math.cos(a) * r * 0.95, z = (t - 0.5) * 1.52 + offset;
      points.push(stand.clone().add(new THREE.Vector3(x * Math.cos(tilt) + z * Math.sin(tilt), y,
        z * Math.cos(tilt) - x * Math.sin(tilt))));
    }
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 74, 0.105, 4, false), iron);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function courtLighting(group) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 64;
  const ctx = c.getContext('2d'), gradient = ctx.createLinearGradient(0, 0, 0, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,0)');
  gradient.addColorStop(0.26, 'rgba(255,255,255,0.24)');
  gradient.addColorStop(0.80, 'rgba(255,255,255,0.81)');
  gradient.addColorStop(1, 'rgba(255,255,255,0.20)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, c.width, c.height);
  const glow = new Acc(true), white = color('#ffffff');
  for (let i = 1; i < riverCourtFront.length; i++) {
    const [ax, az] = riverCourtFront[i - 1], [bx, bz] = riverCourtFront[i];
    const length = Math.hypot(bx - ax, bz - az), nx = (az - bz) / length, nz = (bx - ax) / length;
    const a = [ax + nx * 0.032, az + nz * 0.032], b = [bx + nx * 0.032, bz + nz * 0.032];
    for (const [p, y, u, v] of [[a, 0.55, 0, 0], [b, 0.55, 1, 0], [b, 1.64, 1, 1],
      [a, 0.55, 0, 0], [b, 1.64, 1, 1], [a, 1.64, 0, 1]]) glow.v(p[0], y, p[1], nx, 0, nz, white, u, v);
  }
  const material = new THREE.MeshBasicMaterial({ color: '#ffd098', map: new THREE.CanvasTexture(c), transparent: true,
    opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(glow.geometry(), material);
  mesh.visible = false;
  group.add(mesh);
  return mesh;
}

function shamesTables(group, world) {
  const sets = [[665.38, -181.64], [674.84, -185.82], [677.85, -179.00]];
  const wood = new THREE.MeshStandardMaterial({ color: '#9c8972', roughness: 0.93 });
  const stone = new THREE.MeshStandardMaterial({ color: '#a39c8c', roughness: 0.87 });
  const top = new THREE.CylinderGeometry(0.57, 0.57, 0.07, 18);
  const leg = new THREE.CylinderGeometry(0.15, 0.23, 0.77, 12);
  const ring = new THREE.LatheGeometry([[0.78, -0.055], [1.14, -0.055], [1.14, 0.02], [0.78, 0.02], [0.78, -0.055]]
    .map(([x, y]) => new THREE.Vector2(x, y)), 36);
  const seatLeg = new THREE.CylinderGeometry(0.07, 0.10, 0.42, 8);
  for (const [x, z] of sets) {
    const y = world.gradeAt(x, z);
    for (const [geometry, material, h] of [[top, wood, 0.81], [leg, stone, 0.39], [ring, wood, 0.47]]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y + h, z); mesh.receiveShadow = mesh.castShadow = true;
      group.add(mesh);
    }
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3, mesh = new THREE.Mesh(seatLeg, stone);
      mesh.position.set(x + Math.sin(a) * 0.94, y + 0.21, z + Math.cos(a) * 0.94);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    world.addRail(x - 0.35, z, x + 0.35, z, y, y + 0.85, 0.74);
  }
}

export class EastCampus {
  constructor() {
    this.surfaces = [];
    this.roadCuts = [];
    this.surfaceCells = new Map();
    this.parked = new Map();
    this.vehicleCells = new Map();
    this.trees = [...hermannTrees];
    this.parkingAreas = [
      ...additionalParking.map((lot, i) => i === 0 ? { ...lot, rows: memorialRows, raised: true, occupancy: 0.51 }
        : { ...lot, rows: additionalStallRows[i] }),
      ...campusParking.map((lot) => ({ ...lot, holes: [...(lot.holes || []), ...(lot.islands || [])] })),
    ];
    this.areas = [{ n: 'E51 Amherst Street Lot', p: lotRing }, { n: 'Shames Plaza', p: plazaRing },
      { n: 'Shames Plaza', p: plazaNorthWalk }, ...this.parkingAreas];
    const apron = [
      [[597.96, -146.55], [604.66, -149.57], 0.052],
      [[598.6, -145.14], [605.3, -148.16], 0.078],
      [[599.9, -142.30], [607.56, -145.70], 0.083],
      [[601.85, -139.67], [607.8, -142.42], 0.14],
      [[603.1, -136.9], [609.01, -139.59], 0.25],
      [[604.62, -133.55], [610.52, -136.25], 0.55],
      [[606.30, -129.81], [612.20, -132.52], 0.92],
      [[607.66, -126.79], [613.55, -129.50], 1.18],
      [[609.08, -123.62], [614.98, -126.34], lotHeight],
    ];
    this.add(lotRing, lotHeight, 'lot');
    for (let i = 1; i < apron.length; i++) {
      const [a, b, low] = apron[i - 1], [c, d, high] = apron[i];
      const project = projection((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (c[0] + d[0]) / 2, (c[1] + d[1]) / 2);
      this.add(section(a, b, c, d), (x, z) => lerp(low, high, clamp(project(x, z), 0, 1)), 'lot');
    }

    // One graded approach joins the upper court. The short crossfall beside
    // the ramp ends before the picnic tables and the E53 entry planters.
    const along = projection(651.46, -197.3, 663.55, -168.74);
    const across = (x, z) => ((x - 664.69) * 27.31 - (z + 168.74) * 11.92) / 29.8;
    const rampRise = (x, z) => .06 + (plazaHeight - .06) * along(x, z);
    const courtRise = (x, z) => rampRise(x, z) + .25 * across(x, z);
    const rampGrade = (x, z) => clamp(rampRise(x, z), .06, plazaHeight);
    const upperGrade = (x, z) => clamp(Math.max(rampRise(x, z), courtRise(x, z)), .06, plazaHeight);
    this.add(plazaNorthWalk, rampGrade, 'plaza', [], [
      (x, z) => rampRise(x, z) - .06, (x, z) => rampRise(x, z) - plazaHeight,
    ]);
    this.add(plazaRing, upperGrade, 'plaza', [], [across,
      (x, z) => rampRise(x, z) - plazaHeight, (x, z) => courtRise(x, z) - plazaHeight,
    ]);
    this.steps(plazaStairs, [657.85, -155.95], [664.8, -159.08], 0.08, plazaHeight, 11);
    const onRamp = (x, z) => [x, z, rampGrade(x, z)];
    const onCourt = (x, z) => [x, z, upperGrade(x, z)];
    addPlazaBank(this, [
      onRamp(649.87, -194.81), onRamp(650.7, -194.58), onRamp(662.4, -167.74),
      onCourt(660.35, -168.39), [651.56, -169.92, .08], [648.06, -177.13, .05],
      [648.6, -187.90, .05],
    ]);
    addPlazaBank(this, [
      onRamp(652.77, -196.05), onRamp(653.01, -196.2), [654.1, -197.1, .06],
      [659.69, -194.8, .05], [664.1, -190.15, .05], [667.23, -188.35, .05],
      onCourt(673.64, -188.76), onCourt(662.21, -183.49), onCourt(660.82, -182.71),
      onRamp(658.49, -182.94),
    ]);
    // The south planter overlaps the upper corner of the broad stair. Its
    // outer side is supported by the planted slope alongside the sidewalk.
    addPlazaBank(this, [
      [659.25, -152.83, .08], [667.9, -151.79, plazaHeight], [675.82, -149.67, plazaHeight],
      [680.21, -138.98, plazaHeight], [670.1, -135.2, .09], [663.6, -144.2, .07],
    ]);
    this.add(shamesBed, plazaHeight + 0.32, 'garden');
    for (const bed of hermannBeds) this.add(bed, 2.50, 'mulch');

    // Lower E52 entrance stair, then the separately raised curved River Court at E62.
    this.steps(frontStairs, [712.0, -104.9], [709.3, -111.3], 0.06, 0.96, 6);
    this.add(ribbon([710.05, -109.55], [708.96, -112.06], 9.5), 0.96, 'plaza');
    this.add(riverBed, 0.53, 'garden');
    this.add(riverCourt, 1.65, 'plaza');
    this.add(riverLawn, 1.72, 'garden');
    this.areas.push({ n: 'Gruber Family Courtyard', p: riverCourt });
    this.steps(riverStairs, [796.6, -147.1], [791.1, -149.3], 0.1, 1.65, 9);
    this.add(ribbon([792.23, -148.84], [790.8, -149.42], 2.15), 1.65, 'plaza');
    addMemorialParkingGrades(this, this.parkingAreas[0].p, clip);
    addMediaCampusGrades(this);
    addSloanNorthGarden(this);
    addKendallOpenSpace(this);
    registerCentralCampusGrades(this);
    registerFairchildEntrance(this);
    registerOutfinitePath(this);
  }

  add(ring, height, kind, holes, breaks) {
    if (ring.length < 6 || Math.abs(ringArea(ring)) <= 0.02) return;
    const surface = new Surface(ring, height, kind, holes, breaks);
    this.surfaces.push(surface);
    const [x0, z0, x1, z1] = surface.bounds;
    for (let ix = Math.floor((x0-SURFACE_PAD)/SURFACE_CELL); ix <= Math.floor((x1+SURFACE_PAD)/SURFACE_CELL); ix++) {
      for (let iz = Math.floor((z0-SURFACE_PAD)/SURFACE_CELL); iz <= Math.floor((z1+SURFACE_PAD)/SURFACE_CELL); iz++) {
        const key = cellKey(ix, iz);
        if (!this.surfaceCells.has(key)) this.surfaceCells.set(key, []);
        this.surfaceCells.get(key).push(surface);
      }
    }
  }

  steps(ring, from, to, low, high, count, kind = 'plaza') {
    const along = projection(...from, ...to);
    for (let i = 0; i <= count; i++) {
      const a = i === 0 ? ring : clip(ring, along, i / (count + 1), true);
      const treads = i === count ? a : clip(a, along, (i + 1) / (count + 1), false);
      this.add(treads, lerp(low, high, i / count), kind);
    }
  }

  heightAt(x, z) {
    let y = 0;
    for (const surface of this.groundCandidates(x, z)) if (surface.near(x, z) && surface.contains(x, z)) y = Math.max(y, surface.height(x, z));
    return y;
  }

  groundCandidates(x, z) {
    return this.surfaceCells.get(cellKey(Math.floor(x/SURFACE_CELL), Math.floor(z/SURFACE_CELL))) ?? [];
  }

  hasPaving(x, z) {
    let highest = -Infinity, kind = null;
    for (const surface of this.groundCandidates(x, z)) {
      if (!surface.near(x, z) || !surface.contains(x, z)) continue;
      const height = surface.height(x, z);
      if (height < highest) continue;
      highest = height;
      kind = surface.kind;
    }
    return kind !== null && kind !== 'garden' && kind !== 'mulch';
  }

  park(x, z, nx, nz, base, name, contains) {
    if (!contains(x, z)) return;
    const kind = hash1(x - z) < 0.26 ? 'suv' : 'sedan';
    const body = [], halfLength = kind === 'suv' ? 2.44 : 2.35;
    for (const [s, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const ax = x + nz * s * 0.94 + nx * f * halfLength, az = z - nx * s * 0.94 + nz * f * halfLength;
      if (!contains(ax, az)) return;
      body.push(ax, az);
    }
    const neighbors = new Set(this.nearbyVehicles(x, z));
    for (let i = 0; i < body.length; i += 2) {
      const cell = this.nearbyVehicles(body[i], body[i + 1]);
      if (cell) for (const vehicle of cell) neighbors.add(vehicle);
    }
    if ([...neighbors].some((vehicle) => parkedBodiesOverlap(body, vehicle.ring))) return;
    const heading = Math.atan2(nx, nz) + (hash1(x + z) < 0.28 ? Math.PI : 0);
    let cars = this.parked.get(name);
    if (!cars) this.parked.set(name, cars = []);
    cars.push({ x, y: base, z, kind, heading });
    const vehicle = new Surface(body, base + (kind === 'suv' ? 1.80 : 1.42), 'vehicle');
    const [x0, z0, x1, z1] = vehicle.bounds, pad = 1.2;
    for (let ix = Math.floor((x0 - pad) / VEHICLE_CELL); ix <= Math.floor((x1 + pad) / VEHICLE_CELL); ix++) {
      for (let iz = Math.floor((z0 - pad) / VEHICLE_CELL); iz <= Math.floor((z1 + pad) / VEHICLE_CELL); iz++) {
        const key = ix * 100003 + iz;
        let cell = this.vehicleCells.get(key);
        if (!cell) this.vehicleCells.set(key, cell = []);
        cell.push(vehicle);
      }
    }
  }

  nearbyVehicles(x, z) {
    return this.vehicleCells.get(Math.floor(x / VEHICLE_CELL) * 100003 + Math.floor(z / VEHICLE_CELL));
  }

  parkedTopAt(x, z) {
    const nearby = this.nearbyVehicles(x, z);
    if (nearby) for (const b of nearby) if (b.near(x, z) && pip(x, z, b.ring)) return b.height(x, z);
    return 0;
  }

  solidAt(x, y, z) {
    const grade = this.heightAt(x, z);
    return (y >= 0 && y < grade - 0.01) || (y >= grade && y < this.parkedTopAt(x, z));
  }

  collide(p, y, r) {
    let hit = null;
    const ground = r > SURFACE_PAD ? this.surfaces : this.groundCandidates(p.x, p.z);
    for (const surface of ground) hit = surface.collide(p, y, r) || hit;
    const nearby = this.nearbyVehicles(p.x, p.z);
    if (nearby) for (const vehicle of nearby) hit = vehicle.collide(p, y, r) || hit;
    return hit;
  }

  build(world) {
    const asphalt = new Acc(true, world.groundTex.asphalt.size), paving = new Acc(true, 3.1);
    const outfinite = new Acc(true), outfiniteEntry = new Acc(true, 2.4);
    const grass = new Acc(true, world.groundTex.grass.size), walls = new Acc(), stairWalls = new Acc(), paint = new Acc(), fixtures = new Acc();
    const mulch = new Acc(true, world.groundTex.roof.size), granite = new Acc(true, 2.05), checker = new Acc(true, 2.22);
    const planting = new Acc();
    const surfaceColors = { lot: color('#eeeee9').multiplyScalar(1.66), plaza: color(STONE),
      garden: world.grassTint.clone().multiplyScalar(.86), mulch: color('#817054'), granite: color('#c3c1b8'), checker: color('#ffffff'),
      cycleway: color('#d4d1cb').multiplyScalar(1.35), cycleEdge: color('#b9b5a9'),
      outfinite: color('#ffffff'), outfiniteBay: color('#d5d5d0'), outfiniteEntry: color('#c0c0b9') };
    const wall = color('#c8bb9f');
    const ground = (x, z) => this.heightAt(x, z);
    const asphaltWall = color('#a49d8e');
    for (const s of this.surfaces) if (s.kind !== 'deck') s.draw({ lot: asphalt, plaza: paving, garden: grass, mulch, granite, checker,
      cycleway: asphalt, cycleEdge: paving, outfinite, outfiniteBay: outfinite, outfiniteEntry }[s.kind],
      s.kind === 'granite' ? stairWalls : walls,
      surfaceColors[s.kind], s.kind === 'lot' ? asphaltWall : s.kind === 'granite' ? color('#99988e') : wall);
    const others = new Acc(true, world.groundTex.asphalt.size), otherPaint = new Acc();
    const islands = new Acc(true, world.groundTex.grass.size), parkingCurbs = new Acc();
    const stripe = color('#d4d2c6');
    for (const lot of this.parkingAreas) {
      if (!lot.raised) addFlatPoly(others, lot.p, lot.holes, 0.066, color('#e7e6df').multiplyScalar(1.30));
      const paintHeight = lot.raised ? (x, z) => ground(x, z) + 0.014 : () => 0.079;
      const contains = (x, z) => {
        if (!pip(x, z, lot.p) || lot.holes?.some((hole) => pip(x, z, hole))) return false;
        const y = paintHeight(x,z);
        return !world.cands(x, z).some((building) => building.base < y + 1.67 && building.top > y + 0.041 && world.inside(building, x, z));
      };
      for (const ring of lot.hatch || []) paintHatching(otherPaint, ring, contains, stripe, paintHeight);
      for (const ring of lot.islands || []) {
        addFlatPoly(islands, ring, null, 0.15, color('#aa9b68'));
        const rim = [];
        for (let i = 0; i <= ring.length; i += 2) rim.push([ring[i % ring.length], ring[(i + 1) % ring.length]]);
        curb(parkingCurbs, rim, 0.20, 0.16, 0.14, color('#aba18c'));
      }
      for (const [x0, z0, x1, z1, count, halfWidth] of lot.rows) {
        const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz);
        const nx = -dz / length, nz = dx / length;
        for (let i = 0; i < count; i++) {
          const x = x0 + dx * i / (count - 1), z = z0 + dz * i / (count - 1);
          const a = [x - nx * halfWidth, z - nz * halfWidth], b = [x + nx * halfWidth, z + nz * halfWidth];
          const line = ribbon(a, b, 0.095);
          if (!contains(x, z) || !line.every((v, k) => k % 2 || contains(v, line[k + 1]))) continue;
          surfaceTop(otherPaint, line, paintHeight, stripe.clone().multiplyScalar(0.79 + hash1(x + z) * 0.19));
        }
        for (let i = 0; i < count - 1; i++) {
          const x = x0 + dx * (i + 0.5) / (count - 1), z = z0 + dz * (i + 0.5) / (count - 1);
          for (const side of halfWidth > 3 ? [-1, 1] : [0]) {
            const occupancy = lot.occupancy ?? (halfWidth > 3 ? 0.29 : 0.17);
            if (hash1(x + 0.93 * z + side * 1.7) < 1 - occupancy) continue;
            const px = x + nx * side * 2.5, pz = z + nz * side * 2.5;
            this.park(px, pz, nx, nz, paintHeight(px, pz), lot.n, contains);
          }
        }
      }
    }

    for (const [x0, z0, x1, z1, count, side] of parkingRows) {
      const length = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / length, uz = (z1 - z0) / length;
      const nx = -uz * side, nz = ux * side, spacing = length / (count - 1);
      for (let i = 0; i <= count; i++) {
        const x = x0 + ux * (i - 0.5) * spacing, z = z0 + uz * (i - 0.5) * spacing;
        const a = [x - nx * 2.08, z - nz * 2.08], b = [x + nx * 2.08, z + nz * 2.08];
        if (!pip(...a, lotRing) || !pip(...b, lotRing)) continue;
        addFlatPoly(paint, ribbon(a, b, 0.09), null, lotHeight + 0.012, stripe.clone().multiplyScalar(0.72 + hash1(x - z) * 0.25));
      }
      for (let i = 0; i < count; i++) {
        const x = x0 + ux * i * spacing, z = z0 + uz * i * spacing;
        if (hash1(x * 0.72 + z) > 0.28) this.park(x, z, nx, nz, lotHeight + 0.013, this.areas[0].n, (ax, az) => pip(ax, az, lotRing));
      }
    }
    curb(fixtures, e51Island, lotHeight + 0.12, 0.28, 0.12, color('#a39e8e'));
    curb(fixtures, riverCourtFront, 1.68, 0.20, 0.13, color('#ded2b7'));
    curb(fixtures, riverBedFront, 0.56, 0.26, 0.16, wall);
    const shamesEdge = [];
    for (let i = 0; i <= shamesBed.length; i += 2) shamesEdge.push(shamesBed.slice(i % shamesBed.length, i % shamesBed.length + 2));
    curb(fixtures, shamesEdge, plazaHeight + 0.35, 0.21, 0.16, wall);
    plantBed(planting, riverBed, 0.54, 24, 0.14, 0.49);
    plantBed(planting, shamesBed, plazaHeight + 0.33, 22, 0.19, 0.58);
    for (const bed of outfinitePlantingBeds) plantBed(planting, bed, 0.055, 13, 0.07, 0.36);
    for (const bed of hermannBeds) {
      const edge = [];
      for (let i = 0; i <= bed.length; i += 2) edge.push(bed.slice(i % bed.length, i % bed.length + 2));
      curb(fixtures, edge, 2.55, 0.22, 0.13, wall);
      plantBed(planting, bed, 2.51, 16, 0.10, 0.36);
    }
    for (let i = 0; i < hermannTrees.length; i += 2) {
      const x = hermannTrees[i], z = hermannTrees[i + 1];
      world.addRail(x - 0.14, z, x + 0.14, z, 2.50, 6.55, 0.28);
    }
    for (const [x, z] of [[767.51, -149.45], [774.04, -149.22], [785.06, -152.82]]) {
      addBox(fixtures, x, 1.88, z, 0.23, 0.46, 0.22, 0.35, color('#777a75'));
      addBox(fixtures, x, 3.56, z, 0.12, 3.37, 0.12, 0.35, color('#969a92'));
      addBox(fixtures, x + 0.033, 4.54, z + 0.06, 0.059, 1.03, 0.018, 0.35, color('#e6d9af'));
      world.addRail(x - 0.08, z, x + 0.08, z, 1.65, 5.25, 0.13);
    }

    const group = new THREE.Group(); group.name = 'Surveyed MIT hardscape';
    for (const [acc, textures] of [[asphalt, world.groundTex.asphalt], [paving, world.groundTex.concrete],
      [grass, world.groundTex.grass], [mulch, world.groundTex.roof], [granite, world.groundTex.concrete],
      [checker, { map: checkerTexture() }], [walls, null], [stairWalls, null], [paint, null], [fixtures, null], [planting, null]]) {
      if (acc.empty) continue;
      const groundBias = acc === paint ? -11 : acc === granite ? -2 : [asphalt, paving, grass, mulch, checker].includes(acc) ? -8 : 0;
      const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true,
        map: textures?.map ?? null, roughness: 0.91, side: acc === planting ? THREE.DoubleSide : THREE.FrontSide,
        polygonOffset: groundBias !== 0, polygonOffsetUnits: groundBias }));
      mesh.receiveShadow = true; mesh.castShadow = acc === walls || acc === fixtures;
      group.add(mesh);
    }
    for (const [acc, name] of [[outfiniteEntry, 'Outfinite approaches'], [outfinite, 'Outfinite concrete pavers']]) {
      if (acc.empty) continue;
      const geometry = acc.geometry();
      const isPavedCorridor = acc === outfinite;
      if (isPavedCorridor) orientOutfinitePavers(geometry);
      world.lawnPlacement.addPaving(geometry);
      const map = isPavedCorridor ? outfinitePaversTexture() : world.groundTex.concrete.map;
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.91 }));
      mesh.name = name;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    courtLettering(group);
    courtSculpture(group);
    this.courtGlow = courtLighting(group);
    shamesTables(group, world);
    drawEastGradeFixtures(this, world, group);
    drawOutfiniteTrenchDrains(group);
    drawHaydenWestRails(world, group);
    drawHaydenNorthFixtures(world, group);
    buildKendallOpenSpace(world, group);
    drawFairchildEntranceFixtures(world, group);
    world.group.add(group);
    const parking = new THREE.Group(); parking.name = 'Orthophoto surface parking';
    for (const [acc, map, bias] of [[others, world.groundTex.asphalt.map, -8], [otherPaint, null, -11],
      [islands, world.groundTex.grass.map, -9], [parkingCurbs, null, 0]]) {
      if (acc.empty) continue;
      const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, map: map ?? null,
        roughness: 0.89, polygonOffset: bias !== 0, polygonOffsetUnits: bias }));
      mesh.receiveShadow = true;
      parking.add(mesh);
    }
    world.group.add(parking);
  }

  updateNight(night) {
    if (!this.courtGlow) return;
    this.courtGlow.visible = night > 0.02;
    this.courtGlow.material.opacity = night * 0.52;
  }

  drawMap(context) {
    const fills = { lot: '#b8b8b1', plaza: '#d7c4a7', garden: '#a9c28e', mulch: '#b5aa85', granite: '#c5c0b8', checker: '#b9aea0', deck: '#a58d73',
      cycleway: '#b6b6ad', cycleEdge: '#cfc9be', outfinite: '#cfcac0', outfiniteBay: '#bab7ad', outfiniteEntry: '#d8d4c8' };
    const path = (ring) => {
      context.moveTo(ring[0], ring[1]);
      for (let i = 2; i < ring.length; i += 2) context.lineTo(ring[i], ring[i + 1]);
      context.closePath();
    };
    for (const { ring, kind, holes } of this.surfaces) {
      context.beginPath(); path(ring);
      for (const hole of holes) path(hole);
      context.fillStyle = fills[kind]; context.fill('evenodd');
    }
    context.fillStyle = fills.lot;
    for (const lot of this.parkingAreas) {
      context.beginPath(); path(lot.p);
      for (const hole of lot.holes || []) path(hole);
      context.fill('evenodd');
    }
  }
}
