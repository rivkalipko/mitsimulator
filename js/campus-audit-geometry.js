import { pip } from './world.js';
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
