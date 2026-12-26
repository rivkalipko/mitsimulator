const MIN_SEGMENT = 0.001;
const MAX_MITER = 2;

const cross = (a, b) => a.x * b.z - a.z * b.x;
const perpendicular = (direction) => ({ x: direction.z, z: -direction.x });

function shifted({ x, z }, normal, distance) {
  return [x + normal.x * distance, z + normal.z * distance];
}

function ribbonJoin(point, before, after, distances) {
  const endBefore = perpendicular(before ?? after);
  const endAfter = perpendicular(after ?? before);
  if (!before || !after) {
    const end = distances.map((distance) => shifted(point, endBefore, distance));
    return { enter: end, leave: end };
  }
  const dot = before.x * after.x + before.z * after.z;
  if (dot < -0.9999) {
    return {
      enter: distances.map((distance) => shifted(point, endBefore, distance)),
      leave: distances.map((distance) => shifted(point, endAfter, distance)),
    };
  }
  const miter = { x: (endBefore.x + endAfter.x) / (1 + dot), z: (endBefore.z + endAfter.z) / (1 + dot) };
  const advance = Math.abs(before.x * miter.x + before.z * miter.z);
  const room = 0.45 * Math.min(before.length, after.length);
  if (Math.hypot(miter.x, miter.z) <= MAX_MITER && distances.every((distance) => advance * Math.abs(distance) <= room)) {
    const edge = distances.map((distance) => shifted(point, miter, distance));
    return { enter: edge, leave: edge };
  }

  // Bevel the outer edge at tight turns. Keep the inside join within both
  // adjacent segments, so short survey segments cannot turn a quad inside out.
  const turn = cross(before, after);
  const inside = Math.max(0, ...distances.filter((distance) => turn * distance <= 0).map(Math.abs));
  const compression = Math.min(1, room / Math.max(1e-8, inside * advance));
  const enter = [], leave = [];
  for (const distance of distances) {
    if (turn * distance > 0) {
      enter.push(shifted(point, endBefore, distance));
      leave.push(shifted(point, endAfter, distance));
    } else {
      const edge = shifted(point, miter, distance * compression);
      enter.push(edge);
      leave.push(edge);
    }
  }
  return { enter, leave };
}

export function addRibbon(acc, pts, width, height, color, offset = 0) {
  const points = [];
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i], z = pts[i + 1], prev = points.at(-1);
    if (!prev || Math.hypot(x - prev.x, z - prev.z) >= MIN_SEGMENT) points.push({ x, z });
  }
  if (points.length < 2 || width <= 0) return;
  const first = points[0], last = points.at(-1);
  const closed = points.length > 3 && Math.hypot(first.x - last.x, first.z - last.z) < MIN_SEGMENT;
  if (closed) points.pop();
  const segmentCount = points.length - (closed ? 0 : 1);
  const directions = Array.from({ length: segmentCount }, (_, i) => {
    const a = points[i], b = points[(i + 1) % points.length];
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    return { x: dx / length, z: dz / length, length };
  });
  const distances = [offset + width / 2, offset - width / 2];
  const joins = points.map((point, i) => ribbonJoin(point,
    directions[closed ? (i + segmentCount - 1) % segmentCount : i - 1], directions[i], distances));
  const triangle = (a, b, c) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) > 1e-8) acc.ftri(...a, ...b, ...c, height, color);
  };
  const quad = ([a, b], [c, d]) => {
    triangle(a, b, d);
    triangle(a, d, c);
  };
  for (let i = 0; i < segmentCount; i++) {
    const start = joins[i], finish = joins[(i + 1) % points.length];
    quad(start.leave, finish.enter);
    if (start.enter !== start.leave) quad(start.enter, start.leave);
  }
}

function pathStyle(road) {
  if (road.k === 'footway' || road.k === 'steps') return 'concrete';
  if (road.k === 'pedestrian' || road.k === 'path' || road.k === 'cycleway') return road.k;
  return null;
}

// OSM splits a path at shared nodes. Render compatible consecutive pieces as
// one strip so both sides share the same corner, including at small bends.
export function joinGroundPaths(roads) {
  const keyFor = ({ road, at }) => {
    const p = road.p;
    const bridge = !!(road.b && road.n === 'Massachusetts Avenue');
    return `${p[at]},${p[at + 1]}|${pathStyle(road)}|${road.w}|${bridge}|${!!road.raisedWalk}`;
  };
  const ends = new Map();
  const eligible = (road) => road.p.length >= 4 && !road.vassarCycleTrack && pathStyle(road) !== null;
  for (const road of roads) {
    if (!eligible(road)) continue;
    for (const at of [0, road.p.length - 2]) {
      const end = { road, at };
      const key = keyFor(end);
      const list = ends.get(key);
      if (list) list.push(end);
      else ends.set(key, [end]);
    }
  }
  const seen = new Set(), joined = [];
  const extend = (road, at) => {
    const intervals = [];
    let root = { road, at };
    for (let choices = ends.get(keyFor(root)); choices?.length === 2; choices = ends.get(keyFor(root))) {
      const next = choices.find((end) => end.road !== root.road);
      if (!next || seen.has(next.road)) break;
      const p = next.road.p;
      const start = next.at === 0;
      for (let i = start ? 2 : p.length - 4; i >= 0 && i < p.length; i += start ? 2 : -2) {
        intervals.push([p[i], p[i + 1]]);
      }
      seen.add(next.road);
      root = { road: next.road, at: start ? p.length - 2 : 0 };
    }
    return intervals;
  };
  for (const road of roads) {
    if (seen.has(road)) continue;
    if (!eligible(road)) {
      joined.push(road);
      continue;
    }
    seen.add(road);
    const before = extend(road, 0).reverse().flat();
    const after = extend(road, road.p.length - 2).flat();
    joined.push(before.length || after.length ? { ...road, p: [...before, ...road.p, ...after] } : road);
  }
  return joined;
}
