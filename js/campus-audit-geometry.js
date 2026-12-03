import { pip } from './world.js';
import { footprintBounds, footprintOverlaps } from './fixture-clearance.js';
import { SURVEYED_ROOF_LEVELS } from './campus-survey-levels.js';

const officialRefs = [
  [2483,'W64',-701.7,217.6], [2484,'W64',-677.2,215.8],
  [2485,'W64',-661.6,193.7], [2486,'W64',-661.6,193.7],
  [1413,'NW36',-774.1,166.0],
];

const serviceBuildings = [
  { ref: 'N16B', n: 'N16B Fire Pump Room', p: [-168.17,-175.15,-164.01,-177.55,-168.52,-185.24,-174.67,-181.12],
    h: 7.5, k: 'service', c: '#777c77', mat: 'concrete' },
  { ref: 'W55', n: 'W55', p: [-489.29,130.45,-488.28,132.69,-480.01,128.99,-481.02,126.75],
    h: 4.35, k: 'service', c: '#a9a9a0', mat: 'concrete' },
];

export function prepareCampusAuditGeometry(data) {
  const buildings = data.B;
  const lobbyRoof = buildings.find((part) => part.ref === '7' && part.m === 22.7 && part.h === 24.5 &&
    part.p[0] === -99.1 && part.p[1] === 42 && part.p[2] === -101.1 && part.p[3] === 42.9);
  if (lobbyRoof) {
    // The flat roof is behind the Mass Ave parapet. Its outline in the map
    // repeats the forward projection of the carved attic underneath it.
    const [x, z, ax, az, bx, bz] = lobbyRoof.p;
    const length = Math.hypot(bx - ax, bz - az);
    const nx = -(bz - az) / length, nz = (bx - ax) / length;
    const ring = lobbyRoof.p.slice(8);
    for (let i = 0; i < ring.length; i += 2) {
      const depth = (ring[i] - x) * nx + (ring[i + 1] - z) * nz;
      const shift = Math.max(0, depth + 4.2);
      ring[i] -= shift * nx;
      ring[i + 1] -= shift * nz;
    }
    lobbyRoof.p = ring;
  }
  // The first step of the Little Dome drum rests on the square stone podium.
  const littleDomeDrum = buildings.find((part) => part.ref === '7' && part.m === 27.8 && part.h === 28.5 &&
    part.p[0] === -72.6 && part.p[1] === 39);
  if (littleDomeDrum) littleDomeDrum.m = 27;
  for (const [index, ref, x, z, old, height] of SURVEYED_ROOF_LEVELS) {
    const b = buildings[index];
    if (!b || b.h !== old || b.ref !== ref || b.p[0] !== x || b.p[1] !== z) continue;
    b.h = height;
    for (const above of buildings) {
      if (above.ref !== ref || above.m !== old || above.h <= height + 0.5 ||
        !pip(above.p[0], above.p[1], b.p)) continue;
      above.m = height;
    }
  }
  const nextHouseDeck = buildings.find(({ ref, p }) => ref === 'W71' && p[0] === -836 && p[1] === 547.4);
  const nextHouseRoofBlock = buildings.find(({ ref, p, m }) => ref === 'W71' && m === 7 && p[0] === -829.4 && p[1] === 543.1);
  if (nextHouseDeck && nextHouseRoofBlock) nextHouseRoofBlock.m = nextHouseDeck.h;
  for (const [index, ref, x, z] of officialRefs) {
    const b = buildings[index];
    if (!b || b.ref || b.p[0] !== x || b.p[1] !== z) continue;
    b.ref = ref;
    b.n ??= ref;
  }
  for (const b of serviceBuildings) {
    if (!buildings.some((actual) => actual.ref === b.ref)) buildings.push({ ...b });
  }
}

export function omitDetachedCanopies({ B: buildings }) {
  // A standalone map roof has no columns in the generic building renderer.
  // Keep curated shelters and roofs that actually attach to a building mass.
  const masses = buildings.filter((part) => part.k !== 'roof' && !part.duplicate)
    .map((part) => [part, footprintBounds(part.p)]);
  for (const roof of buildings) {
    if (roof.k !== 'roof' || !roof.m || roof.ref || roof.n || roof.part || roof.duplicate) continue;
    const limits = footprintBounds(roof.p);
    const connected = masses.some(([part, bounds]) => part.h >= roof.m - 0.03 && (part.m || 0) <= roof.h + 0.03 &&
      footprintOverlaps(roof.p, part.p, limits, bounds) &&
      !part.o?.some((court) => roof.p.every((x, i) => i % 2 || pip(x, roof.p[i + 1], court))));
    // Preserve source indices used by the surveyed building overrides.
    if (!connected) roof.duplicate = true;
  }
}
