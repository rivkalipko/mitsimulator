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

// The gameplay grid is deliberately coarse. Only the graphics need exact
// clearance under the blades, so retain the polygon and mesh edges separately.
export class LawnPlacement {
  constructor(lawns) {
    this.cells = new Map();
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
    const vertices = geometry.attributes.position.array;
    for (let i = 0; i < vertices.length; i += 9) {
      const ring = [vertices[i], vertices[i + 2], vertices[i + 3], vertices[i + 5], vertices[i + 6], vertices[i + 8]];
      const bounds = footprintBounds(ring);
      const { minX, minZ, maxX, maxZ } = bounds;
      let triangle;
      eachCell(minX - SEARCH_PAD, minZ - SEARCH_PAD, maxX + SEARCH_PAD, maxZ + SEARCH_PAD, key => {
        const cell = this.cells.get(key);
        if (cell) cell.paving.push(triangle ??= { ring, bounds, edges: edgesOf(ring), y: Math.max(vertices[i + 1], vertices[i + 4], vertices[i + 7]) });
      });
    }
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
