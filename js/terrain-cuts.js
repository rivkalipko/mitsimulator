import * as THREE from 'three';

const sideOf = (a, b, point) => (b[0] - a[0]) * (point[2] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]);

function bounds(points, depthIndex) {
  return [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[depthIndex])),
    Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[depthIndex]))];
}

const overlaps = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export function terrainWaterPlane(x0, z0, x1, z1, cuts) {
  const width = x1 - x0, height = z1 - z0;
  if (!cuts.length) return new THREE.PlaneGeometry(width, height);
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const toWaterPlane = (ring) => {
    const points = [];
    for (let i = 0; i < ring.length; i += 2) points.push(new THREE.Vector2(ring[i] - cx, cz - ring[i + 1]));
    return points;
  };
  const surface = new THREE.Shape(toWaterPlane([x0, z0, x0, z1, x1, z1, x1, z0]));
  surface.holes = cuts.map(({ ring }) => new THREE.Path(toWaterPlane(ring)));
  const geometry = new THREE.ShapeGeometry(surface);
  const p = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / width + 0.5, p.getY(i) / height + 0.5);
  return geometry;
}

export function triangulateTerrainCuts(cuts) {
  return cuts.flatMap(({ ring }) => {
    const outline = [];
    for (let k = 0; k < ring.length; k += 2) outline.push(new THREE.Vector2(ring[k], ring[k + 1]));
    return THREE.ShapeUtils.triangulateShape(outline, []).map((face) => {
      const points = face.map((index) => outline[index].toArray());
      const [a, b, c] = points;
      if (sideOf(a, b, [c[0], 0, c[1]]) < 0) points.reverse();
      return { points, bounds: bounds(points, 1) };
    });
  });
}

// Paved footways take precedence where two mapped paths meet at the same grade.
// The upward-facing ribbon triangles are clockwise in the x/z plane.
export function footwayCuts(positions) {
  const cuts = [];
  for (let i = 0; i < positions.length; i += 9) {
    const points = [[positions[i], positions[i + 2]], [positions[i + 6], positions[i + 8]],
      [positions[i + 3], positions[i + 5]]];
    cuts.push({ points, bounds: bounds(points, 1), surfaceY: positions[i + 1] });
  }
  return cuts;
}

function split(polygon, a, b) {
  const inside = [], outside = [];
  let last = polygon.at(-1), d0 = sideOf(a, b, last);
  for (const point of polygon) {
    const d1 = sideOf(a, b, point);
    if ((d0 > 0.000001 && d1 < -0.000001) || (d0 < -0.000001 && d1 > 0.000001)) {
      const t = d0 / (d0 - d1);
      const cut = last.map((value, k) => value + (point[k] - value) * t);
      inside.push(cut);
      outside.push(cut);
    }
    if (d1 >= -0.000001) inside.push(point);
    if (d1 <= 0.000001) outside.push(point);
    last = point;
    d0 = d1;
  }
  return [inside, outside];
}

function subtract(polygon, cutter) {
  if (!overlaps(bounds(polygon, 2), cutter.bounds)) return [polygon];
  const pieces = [];
  let inside = polygon;
  for (let i = 0; i < 3 && inside.length >= 3; i++) {
    const [kept, removed] = split(inside, cutter.points[i], cutter.points[(i + 1) % 3]);
    if (removed.length >= 3) pieces.push(removed);
    inside = kept;
  }
  return pieces;
}

// The generic road and lawn overlays share the same cut as the base terrain.
// Interpolate their vertex data at the newly exposed curb so textures stay aligned.
export function cutGroundGeometry(geometry, cutters) {
  if (!cutters.length) return geometry;
  const attributes = Object.entries(geometry.attributes);
  const output = attributes.map(() => []);
  const count = geometry.attributes.position.count;
  const corner = (i) => attributes.flatMap(([, a]) => Array.from(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize)));
  const write = (p) => {
    let start = 0;
    for (const [index, [, a]] of attributes.entries()) {
      output[index].push(...p.slice(start, start + a.itemSize));
      start += a.itemSize;
    }
  };
  for (let i = 0; i < count; i += 3) {
    const triangle = [corner(i), corner(i + 1), corner(i + 2)];
    const triangleBounds = bounds(triangle, 2);
    let pieces = [triangle];
    for (const cut of cutters) {
      if (!overlaps(triangleBounds, cut.bounds)) continue;
      if (cut.surfaceY !== undefined && Math.abs(triangle[0][1] - cut.surfaceY) > 0.00001) continue;
      pieces = pieces.flatMap((piece) => subtract(piece, cut));
      if (!pieces.length) break;
    }
    for (const [a, ...rest] of pieces) for (let j = 1; j < rest.length; j++) {
      const b = rest[j - 1], c = rest[j];
      if (Math.abs(sideOf([a[0], a[2]], [b[0], b[2]], c)) < 0.000001) continue;
      write(a); write(b); write(c);
    }
  }
  for (const [index, [name, a]] of attributes.entries()) geometry.setAttribute(name, new THREE.Float32BufferAttribute(output[index], a.itemSize));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
