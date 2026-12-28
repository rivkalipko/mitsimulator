import { addRibbon, pip } from './world.js';
import { massAveRoadSections, massAveStripTriangles } from './mass-ave-survey.mjs';

const CELL = 16;
const PEDESTRIAN = new Set(['footway', 'pedestrian', 'path']);
const worldLanes = new WeakMap();

// Keep centerlines and shoulder stripes outside junctions. A shared node
// between two nearly parallel road fragments is just a bend.
export function junctionFootprints(roads) {
  const nodes = new Map();
  for (const r of roads) {
    if (r.w < 7 || PEDESTRIAN.has(r.k) || r.k === 'cycleway') continue;
    for (let i = 0; i < r.p.length; i += 2) {
      const x = r.p[i], z = r.p[i+1], key = x + ',' + z;
      const j = i + 2 < r.p.length ? i + 2 : i - 2;
      const dx = r.p[j] - x, dz = r.p[j+1] - z, l = Math.hypot(dx, dz);
      if (!(l > 0)) continue;
      const node = nodes.get(key);
      if (!node) nodes.set(key, { x, z, ux: dx/l, uz: dz/l, width: r.w });
      else {
        node.width = Math.max(node.width, r.w);
        if (Math.abs(dx * node.uz - dz * node.ux) > 0.52 * l) node.junction = true;
      }
    }
  }
  const cuts = [];
  for (const { x, z, ux, uz, width, junction } of nodes.values()) if (junction) {
    const r = width / 2 + (width >= 9 ? 8 : 1);
    const a = r * (ux + uz), b = r * (uz - ux);
    cuts.push({ ring: [x+a,z+b, x-b,z+a, x-a,z-b, x+b,z-a] });
  }
  return cuts;
}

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
  function insert(entry) {
    cellsFor(entry.bounds, (key) => {
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(entry);
    });
  }
  for (const road of roads) {
    const walk = PEDESTRIAN.has(road.k);
    const width = walk ? Math.min(road.w, 1.5) : road.w;
    // Read the actual mesh triangles, including widened corners and cut ends.
    const survey = massAveRoadSections(road);
    const collector = { ftri(ax, az, bx, bz, cx, cz) {
      const ring = [ax, az, bx, bz, cx, cz], bounds = footprintBounds(ring);
      insert({ road, ring, bounds, walk });
    } };
    if(survey) for(const tri of massAveStripTriangles(survey,p=>p.westEdge,p=>p.eastEdge)) collector.ftri(...tri);
    else addRibbon(collector, road.p, width, 0, null);
    // Leave a clear 1.5 m corridor through path ends and the inside of
    // tight corners as well as along the straight part of each ribbon.
    if (walk) for (let i = 0; i < road.p.length; i += 2) {
      const x = road.p[i], z = road.p[i+1], r = width / 2;
      insert({ road, x, z, r, walk, bounds: { minX: x-r, maxX: x+r, minZ: z-r, maxZ: z+r } });
    }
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
    near(x, z, radius = 0, walkways = true) {
      const bounds = { minX: x - radius, maxX: x + radius, minZ: z - radius, maxZ: z + radius };
      for (const entry of nearby(bounds)) {
        if ((entry.walk && !walkways) || !boundsOverlap(bounds, entry.bounds)) continue;
        if (!entry.ring) {
          if ((x - entry.x) ** 2 + (z - entry.z) ** 2 <= (radius + entry.r) ** 2) return entry.road;
          continue;
        }
        const [ax, az, bx, bz, cx, cz] = entry.ring;
        if (pip(x, z, entry.ring) || Math.min(segmentDistance2(x, z, ax, az, bx, bz),
          segmentDistance2(x, z, bx, bz, cx, cz), segmentDistance2(x, z, cx, cz, ax, az)) <= radius * radius) return entry.road;
      }
      return null;
    },
    overlap(ring, walkways = false) {
      const bounds = footprintBounds(ring);
      for (const entry of nearby(bounds)) {
        if (!entry.ring || (entry.walk && !walkways)) continue;
        if (footprintOverlaps(ring, entry.ring, bounds, entry.bounds)) return entry.road;
      }
      return null;
    },
  };
  worldLanes.set(world, lanes);
  return lanes;
}
