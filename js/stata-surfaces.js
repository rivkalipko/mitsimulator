import * as THREE from 'three';
import { STEP, pip, ringArea } from './world.js';
import { STATA_POINTS, STATA_TRIANGLES } from './stata-geometry.js';
import { comptonSoffit, cutStataComptonStairs, withinStataComptonStairs } from './stata-campus-court.js';
import { canopyClearance } from './stata-passage.js';
import { stataTwinTriangles } from './stata-vassar-facades.js';
import { stataVassarCanopyTriangles } from './stata-gates-vassar.js';
import { stataEastReplacedTriangles } from './stata-east-facades.js';

export const terraceLevel = 5.686;
// Match the precision of the final GPU vertex buffer along shared edges.
const point = i => new THREE.Vector3(Math.fround(STATA_POINTS[i*3]), STATA_POINTS[i*3+1], Math.fround(STATA_POINTS[i*3+2]));

// Intersect a sloping facet with the player's vertical interval. On a roof
// the lower boundary includes the same step allowance as a flat building.
// A point query (solidAt) uses the exact height, including the leaning walls.
function facetSection(vertices, thickness) {
  const low = Math.min(...vertices.map(p => p.y)), high = Math.max(...vertices.map(p => p.y));
  const ring = vertices.flatMap(p => [p.x, p.z]);
  const empty = [], section = [];
  return (feet, head) => {
    const floor = feet + (head > feet ? STEP : 0), ceiling = head + thickness;
    if (floor >= high || ceiling < low) return empty;
    if (floor < low && ceiling >= high) return ring;
    section.length = 0;
    for (let i = 0; i < vertices.length; i++) {
      const a = vertices[i], b = vertices[(i + 1) % vertices.length];
      if (a.y > floor && a.y <= ceiling) section.push(a.x, a.z);
      const cross = y => {
        if ((a.y > y) === (b.y > y)) return;
        const t = (y - a.y) / (b.y - a.y);
        section.push(a.x + (b.x-a.x)*t, a.z + (b.z-a.z)*t);
      };
      if (a.y < b.y) { cross(floor); cross(ceiling); }
      else { cross(ceiling); cross(floor); }
    }
    return section;
  };
}

// The Cambridge upper shell is a height field: vertical returns join the
// projected roof facets, including the steep metal folds. Keep the coarse
// floor outlines for the campus map but replace them in the physics index.
export function fitStataSurfaces(world, parts, closures, shells, panels) {
  const old = new Set(parts.filter(b => world.data.B[b.i]?.mappedOnly));
  const source = old.values().next().value;
  if (!source) return;
  world.removeBuildings(b => old.has(b));
  function register(section) {
    const { ring, top } = section;
    const xs = [], zs = [];
    for (let i=0; i<ring.length; i+=2) { xs.push(ring[i]); zs.push(ring[i+1]); }
    const area = Math.abs(ringArea(ring));
    if (area < .0001) return;
    const mean = a => a.reduce((s,v)=>s+v)/a.length;
    const cx = mean(xs), cz = mean(zs);
    const radii = xs.map((x,i)=>Math.hypot(x-cx,zs[i]-cz));
    world.addBuilding({
      i:source.i, ref:source.ref, name:source.name, kind:source.kind, part:true,
      holes:[], area, cx, cz, R:mean(radii), Rmax:Math.max(...radii),
      minx:Math.min(...xs), maxx:Math.max(...xs), minz:Math.min(...zs), maxz:Math.max(...zs),
      wallTop:top, roof:'flat', rh:0, ...section,
    });
  }
  for (const shell of shells) register(shell);
  const lowRoofs = [];
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  function facet(vertices, id, thickness = Infinity) {
    const [a,b,c] = vertices;
    n.subVectors(b,a).cross(v.subVectors(c,a));
    if (n.y <= .00001 || n.normalize().y < .001) return;
    const top = Math.max(...vertices.map(p => p.y)), low = Math.min(...vertices.map(p => p.y));
    if (top < 2 || Math.abs(top-terraceLevel) < .001 && low===top) return;
    const dx = -n.x/n.y, dz = -n.z/n.y;
    const roofHeight = (x,z) => a.y + dx*(x-a.x) + dz*(z-a.z);
    // Some entrance canopies dip below the main terrace, including the
    // Hockfield lobby. Trim the ground-floor block to the sloping edge.
    if (low < terraceLevel && n.y > .01) {
      lowRoofs.push({ ring:vertices.flatMap(p => [p.x,p.z]), roofHeight });
    }
    if (top <= terraceLevel) return;
    // The roof prisms above the recessed Dreyfoos lobby stop at the same
    // height where cutStataPassage trims the original survey walls.
    const base = Number.isFinite(thickness) ? low - thickness
      : id === 1245 || id === 1246 ? 37.289
      : [1609,1611,1616,1636,1637].includes(id) ? canopyClearance : terraceLevel;
    for (const outside of cutStataComptonStairs(vertices)) {
      const ring = outside.flatMap(p => [p.x,p.z]);
      const section = { ring, base, top, facet:id };
      if (top-low > .0001) {
        section.roofHeight = roofHeight;
        section.contactRing = facetSection(outside, thickness);
        if (Number.isFinite(thickness)) section.baseHeight = (x,z) => roofHeight(x,z) - thickness;
      } else if (top > 9.24 && outside.some(p => p.z > -180) && outside.some(p => p.x < 128)) {
        section.baseHeight = (x,z) => withinStataComptonStairs(x,7,z) ? comptonSoffit : base;
      }
      register(section);
    }
  }
  for (let i=0; i<STATA_TRIANGLES.length; i+=3) {
    const id = i / 3;
    if (stataTwinTriangles.has(id) || (id>=44 && id<=67) || (id>=1286 && id<=1291)) continue;
    const vertices = STATA_TRIANGLES.slice(i,i+3).map(point);
    const thickness = stataVassarCanopyTriangles.has(id) ? .205 : stataEastReplacedTriangles.has(id) ? .15 : Infinity;
    facet(vertices, id, thickness);
  }
  for (const [a,b,c,d] of panels) {
    for (const tri of [[a,b,c],[a,c,d]]) {
      const vertices = tri.map(v => new THREE.Vector3(...v));
      if (n.subVectors(vertices[1],vertices[0]).cross(v.subVectors(vertices[2],vertices[0])).y < 0) vertices.reverse();
      facet(vertices,'Dreyfoos canopy',.135);
    }
  }
  for (const indices of closures) facet(indices.map(point), indices[0]);
  for (const b of parts) {
    if (b.top !== terraceLevel || b.maxx < 120) continue;
    b.roofHeight = (x,z) => {
      if (z < -223) for (const roof of lowRoofs) {
        if (pip(x,z,roof.ring)) return Math.min(terraceLevel, roof.roofHeight(x,z));
      }
      return terraceLevel;
    };
  }
}
