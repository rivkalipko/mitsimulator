// Keep original hash-cell traversal and strict distance tie semantics. AABB
// distance is a lower bound on every edge, so it can cheaply reject distant
// buildings before polygon containment and repeated edge projections.
export function nearestBuildingInCells(hash, cellSize, x, z, maxD, inside, segDist2) {
  let best = null, bd = maxD * maxD;
  const q = [0, 0], seen = new Set();
  const ix = Math.floor(x / cellSize), iz = Math.floor(z / cellSize);
  for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
    for (const b of hash.get((ix + a) * 100003 + iz + c) || []) {
      if ((!b.ref && !b.name) || seen.has(b)) continue;
      seen.add(b);
      const dx = Math.max(b.minx - x, x - b.maxx, 0);
      const dz = Math.max(b.minz - z, z - b.maxz, 0);
      const lower = dx * dx + dz * dz;
      // Still test a point in/on the box, even if an earlier edge is at zero:
      // an actual containing building has priority over a zero-distance edge.
      if (lower > 0 && lower > bd + 1e-9) continue;
      if (lower === 0 && inside(b, x, z)) return { b, d: 0 };
      const ring = b.ring, n = ring.length;
      for (let i = 0; i < n; i += 2) {
        const j = (i + 2) % n;
        const d2 = segDist2(x, z, ring[i], ring[i + 1], ring[j], ring[j + 1], q);
        if (d2 < bd) { bd = d2; best = b; }
      }
    }
  }
  return best ? { b: best, d: Math.sqrt(bd) } : null;
}
