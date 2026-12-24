// Mapped paths often continue through doors, changes in grade and gates.
// Build the crowd network after the buildings, railings and trees are in place.
import { STEP } from './world.js';

export function walkingHeight(world, x, z, previousY, radius = 0.32) {
  const b = world.bounds;
  if (x <= b.x0 + 3 || x >= b.x1 - 3 || z <= b.z0 + 3 || z >= b.z1 - 3 || world.isWater(x, z)) return null;
  const y = world.groundSurfaceAt(x, z);
  if (previousY != null && Math.abs(y - previousY) > STEP) return null;
  if (world.collide({ x, z }, y, radius) || world.solidAt(x, y + 0.9, z)) return null;
  return y;
}

export function prepareWalks(world) {
  const paths = [];
  for (const { p } of world.walkPaths) {
    let run = [], length = 0, prevY = null, lastX, lastZ;
    function flush() {
      if (length >= 7) {
        if (lastX !== run.at(-2) || lastZ !== run.at(-1)) run.push(lastX, lastZ);
        paths.push({ p: Float32Array.from(run), len: length });
      }
      run = []; length = 0; prevY = null;
    }
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i-2], az = p[i-1], dx = p[i] - ax, dz = p[i+1] - az;
      const n = Math.ceil(Math.hypot(dx, dz) / 0.36);
      // Sample the full segment, but only keep corners and new endpoints.
      for (let j = run.length ? 1 : 0; n && j <= n; j++) {
        const x = ax + dx * j / n, z = az + dz * j / n;
        const y = walkingHeight(world, x, z, prevY);
        if (y === null) { flush(); continue; }
        if (run.length) length += Math.hypot(x - lastX, z - lastZ);
        if (!run.length || j === n) run.push(x, z);
        lastX = x; lastZ = z; prevY = y;
      }
    }
    flush();
  }
  world.walkPaths = paths;
  const ends = new Map();
  function addEndpoint(pi, end, x, z) {
    const key = world.endKey(x, z);
    const others = ends.get(key) || [];
    for (const other of others) {
      if (other.pi === pi) continue;
      const dx = x - other.x, dz = z - other.z;
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.32));
      let y = world.groundSurfaceAt(other.x, other.z);
      for (let i = 1; i <= n && y !== null; i++) {
        y = walkingHeight(world, other.x + dx * i/n, other.z + dz * i/n, y);
      }
      if (y === null) continue;
      paths[pi].links[end].push([other.pi, other.end]);
      paths[other.pi].links[other.end].push([pi, end]);
    }
    others.push({ pi, end, x, z });
    ends.set(key, others);
  }
  for (const [i, path] of paths.entries()) {
    path.links = [[], []];
    const p = path.p;
    addEndpoint(i, 0, p[0], p[1]);
    addEndpoint(i, 1, p.at(-2), p.at(-1));
  }
}

// Spread arrivals along the length of a path, including two-point ways.
export function placeWalker(n, path, distance) {
  const p = path.p;
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i-2], dz = p[i+1] - p[i-1], len = Math.hypot(dx, dz);
    if (distance > len && i < p.length - 2) { distance -= len; continue; }
    const t = Math.min(1, distance / (len || 1));
    n.i = i / 2 - (n.dir === 1 ? 1 : 0);
    n.x = p[i-2] + dx*t; n.z = p[i-1] + dz*t;
    n.heading = Math.atan2(dx * n.dir, dz * n.dir);
    break;
  }
}
