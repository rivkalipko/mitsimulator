import { pip } from './world.js';
import { footprintBounds } from './fixture-clearance.js';

const CELL = 8;
const SEARCH_PAD = .65;
const cellKey = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);

function eachCell(minX, minZ, maxX, maxZ, callback) {
  for (let x = Math.floor(minX / CELL); x <= Math.floor(maxX / CELL); x++) {
    for (let z = Math.floor(minZ / CELL); z <= Math.floor(maxZ / CELL); z++) callback(x * 100003 + z);
  }
}

function distanceToEdge2(x, z, { ax, az, dx, dz, inverseLength2 }) {
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) * inverseLength2));
  return (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
}

function edgesOf(ring) {
  const edges = [];
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const ax = ring[j], az = ring[j + 1], bx = ring[i], bz = ring[i + 1];
    const dx = bx - ax, dz = bz - az;
    if (dx || dz) edges.push({ ax, az, dx, dz, inverseLength2: 1 / (dx * dx + dz * dz) });
  }
  return edges;
}

// Grass placement needs polygon edges for blade clearance. Feet use the
// actual ground triangles instead of the coarser map classification.
export class LawnPlacement {
  constructor(lawns) {
    this.cells = new Map();
    this.groundCells = new Map();
    for (const ring of lawns) {
      const bounds = footprintBounds(ring), patch = { ring, bounds };
      const { minX, minZ, maxX, maxZ } = bounds;
      eachCell(minX, minZ, maxX, maxZ, key => {
        if (!this.cells.has(key)) this.cells.set(key, { lawns: [], edges: new Map(), paving: [] });
        this.cells.get(key).lawns.push(patch);
      });
      for (const edge of edgesOf(ring)) {
        const { ax, az, dx, dz } = edge;
        eachCell(Math.min(ax, ax + dx) - SEARCH_PAD, Math.min(az, az + dz) - SEARCH_PAD,
          Math.max(ax, ax + dx) + SEARCH_PAD, Math.max(az, az + dz) + SEARCH_PAD, key => {
            const cell = this.cells.get(key);
            if (!cell) return;
            if (!cell.edges.has(patch)) cell.edges.set(patch, []);
            cell.edges.get(patch).push(edge);
          });
      }
    }
  }

  addPaving(geometry) {
    this.addTriangles(geometry, true, false);
  }

  addGround(geometry, coversGrass = false) {
    this.addTriangles(geometry, coversGrass, true);
  }

  addTriangles(geometry, coversGrass, supportsFeet) {
    const vertices = geometry.attributes.position.array;
    for (let i = 0; i < vertices.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = vertices.subarray(i, i + 9);
      const ring = [ax, az, bx, bz, cx, cz];
      const bounds = footprintBounds(ring);
      const { minX, minZ, maxX, maxZ } = bounds;
      const y = Math.max(ay, by, cy);
      let paving;
      if (coversGrass) eachCell(minX - SEARCH_PAD, minZ - SEARCH_PAD, maxX + SEARCH_PAD, maxZ + SEARCH_PAD, key => {
        const cell = this.cells.get(key);
        if (cell) cell.paving.push(paving ??= { ring, bounds, edges: edgesOf(ring), y });
      });
      if (!supportsFeet) continue;
      const determinant = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(determinant) < 1e-8) continue;
      const ground = { ring, bounds, ay, by, cy, y, determinant };
      eachCell(minX, minZ, maxX, maxZ, key => {
        let cell = this.groundCells.get(key);
        if (!cell) this.groundCells.set(key, cell = []);
        cell.push(ground);
      });
    }
  }

  groundHeightAt(x, z, floor, ceiling) {
    const cell = this.groundCells.get(cellKey(x, z));
    if (!cell) return floor;
    for (const { ring, bounds, ay, by, cy, y, determinant } of cell) {
      if (y <= floor || x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) continue;
      const [ax, az, bx, bz, cx, cz] = ring;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / determinant;
      const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / determinant;
      const w = 1 - u - v;
      if (Math.min(u, v, w) < -1e-6) continue;
      const height = ay === y && by === y && cy === y ? y : ay * u + by * v + cy * w;
      if (height > floor && height <= ceiling) floor = height;
    }
    return floor;
  }

  supports(x, z, radius, y) {
    const cell = this.cells.get(cellKey(x, z));
    if (!cell) return false;
    const radius2 = radius * radius;
    if (!cell.lawns.some(patch => {
      const { minX, minZ, maxX, maxZ } = patch.bounds;
      if (x - radius < minX || x + radius > maxX || z - radius < minZ || z + radius > maxZ || !pip(x, z, patch.ring)) return false;
      return !cell.edges.get(patch)?.some(edge => distanceToEdge2(x, z, edge) < radius2);
    })) return false;
    for (const paved of cell.paving) {
      const { minX, minZ, maxX, maxZ } = paved.bounds;
      if (paved.y < y - .01 || x + radius < minX || x - radius > maxX || z + radius < minZ || z - radius > maxZ) continue;
      if (pip(x, z, paved.ring) || paved.edges.some(edge => distanceToEdge2(x, z, edge) < radius2)) return false;
    }
    return true;
  }
}
