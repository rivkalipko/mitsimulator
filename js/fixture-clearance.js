import { addRibbon, pip } from './world.js';

const CELL = 16;
const PEDESTRIAN = new Set(['footway', 'pedestrian', 'path']);
const worldLanes = new WeakMap();

export function footprintBounds(ring) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    minX = Math.min(minX, ring[i]); maxX = Math.max(maxX, ring[i]);
    minZ = Math.min(minZ, ring[i + 1]); maxZ = Math.max(maxZ, ring[i + 1]);
  }
  return { minX, maxX, minZ, maxZ };
}

const boundsOverlap = (a, b) => a.minX <= b.maxX && b.minX <= a.maxX && a.minZ <= b.maxZ && b.minZ <= a.maxZ;

function segmentDistance2(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
}

function crossing(ax, az, bx, bz, cx, cz, dx, dz) {
  const ux = bx - ax, uz = bz - az, vx = dx - cx, vz = dz - cz;
  const nx = cx - ax, nz = cz - az, det = ux * vz - uz * vx;
  if (Math.abs(det) < 1e-9) {
    return segmentDistance2(ax, az, cx, cz, dx, dz) < 1e-12 || segmentDistance2(bx, bz, cx, cz, dx, dz) < 1e-12 ||
      segmentDistance2(cx, cz, ax, az, bx, bz) < 1e-12 || segmentDistance2(dx, dz, ax, az, bx, bz) < 1e-12;
  }
  const t = (nx * vz - nz * vx) / det, u = (nx * uz - nz * ux) / det;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

export function footprintOverlaps(a, b, boundsA = footprintBounds(a), boundsB = footprintBounds(b)) {
  if (!boundsOverlap(boundsA, boundsB)) return false;
  if (pip(a[0], a[1], b) || pip(b[0], b[1], a)) return true;
  for (let i = 0, prev = a.length - 2; i < a.length; prev = i, i += 2) {
    for (let j = 0, last = b.length - 2; j < b.length; last = j, j += 2) {
      if (crossing(a[prev], a[prev + 1], a[i], a[i + 1], b[last], b[last + 1], b[j], b[j + 1])) return true;
    }
  }
  return false;
}

function cellsFor(bounds, callback) {
  for (let x = Math.floor(bounds.minX / CELL); x <= Math.floor(bounds.maxX / CELL); x++) {
    for (let z = Math.floor(bounds.minZ / CELL); z <= Math.floor(bounds.maxZ / CELL); z++) callback(x * 100003 + z);
  }
}

function laneIndex(roads) {
  const index = new Map();
  for (const road of roads) {
    const walk = PEDESTRIAN.has(road.k);
    const width = walk ? Math.min(road.w, 1.5) : road.w;
    // Read the actual mesh triangles, including widened corners and cut ends.
    addRibbon({ ftri(ax, az, bx, bz, cx, cz) {
      const ring = [ax, az, bx, bz, cx, cz], bounds = footprintBounds(ring);
      const entry = { road, ring, bounds, walk };
      cellsFor(bounds, (key) => {
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(entry);
      });
    } }, road.p, width, 0, null);
  }
  return (bounds) => {
    const nearby = new Set();
    cellsFor(bounds, (key) => { for (const entry of index.get(key) ?? []) nearby.add(entry); });
    return nearby;
  };
}

export function fixtureLanes(world) {
  if (worldLanes.has(world)) return worldLanes.get(world);
  const nearby = laneIndex(world.data.R);
  const lanes = {
    near(x, z, radius = 0) {
      const bounds = { minX: x - radius, maxX: x + radius, minZ: z - radius, maxZ: z + radius };
      for (const entry of nearby(bounds)) {
        if (entry.walk || !boundsOverlap(bounds, entry.bounds)) continue;
        const [ax, az, bx, bz, cx, cz] = entry.ring;
        if (pip(x, z, entry.ring) || Math.min(segmentDistance2(x, z, ax, az, bx, bz),
          segmentDistance2(x, z, bx, bz, cx, cz), segmentDistance2(x, z, cx, cz, ax, az)) <= radius * radius) return entry.road;
      }
      return null;
    },
    overlap(ring, walkways = false) {
      const bounds = footprintBounds(ring);
      for (const entry of nearby(bounds)) {
        if (entry.walk && !walkways) continue;
        if (footprintOverlaps(ring, entry.ring, bounds, entry.bounds)) return entry.road;
      }
      return null;
    },
  };
  worldLanes.set(world, lanes);
  return lanes;
}
