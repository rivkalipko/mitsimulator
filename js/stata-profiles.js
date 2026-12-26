import * as THREE from 'three';
import { projectedHeight } from './world.js';

// The curved Twins and inclined Dreyfoos window bays are built from convex
// bands. Project the part of each band overlapping the player's height.
function hull(points) {
  points.sort((a,b) => a.x - b.x || a.z - b.z);
  const chain = [];
  const turn = (a,b,c) => (b.x-a.x)*(c.z-a.z) - (b.z-a.z)*(c.x-a.x);
  function push(p, limit) {
    while (chain.length > limit && turn(chain.at(-2),chain.at(-1),p) <= 1e-9) chain.pop();
    chain.push(p);
  }
  for (const p of points) push(p,1);
  const limit = chain.length;
  for (let i = points.length-2; i >= 0; i--) push(points[i],limit);
  chain.pop();
  return chain.flatMap(p => [p.x,p.z]);
}

export function loftSection(lower, upper) {
  const points = [...lower,...upper], ring = hull([...points]);
  const base = Math.min(...lower.map(p=>p.y)), top = Math.max(...upper.map(p=>p.y));
  const high=[], low=[], edges=[];
  for (let i=0; i<lower.length; i++) {
    const j=(i+1)%lower.length, a=lower[i], b=lower[j], c=upper[j], d=upper[i];
    if (i>0 && j!==0) {
      high.push([upper[0],d,c]);
      low.push([lower[0],a,b]);
    }
    for (const tri of [[a,d,c],[a,c,b]]) {
      const n = new THREE.Vector3().subVectors(tri[1],a).cross(new THREE.Vector3().subVectors(tri[2],a));
      (n.y > 0 ? high : low).push(tri);
    }
    for (const [p,q] of [[a,b],[a,d],[a,c],[d,c]]) if (p.y!==q.y) edges.push(p.y<q.y ? [p,q] : [q,p]);
  }
  let lastFeet, lastHead, lastRing;
  function contactRing(feet,head) {
    // The point test also evaluates the exact cap and base planes.
    if (feet===head || (feet<=base && head>=top)) return ring;
    if (feet===lastFeet && head===lastHead) return lastRing;
    const slice = points.filter(p => p.y>=feet && p.y<=head);
    for (const [a,b] of edges) {
      for (const y of [feet,head]) {
        if (y<=a.y || y>=b.y) continue;
        slice.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)));
      }
    }
    lastFeet=feet; lastHead=head; lastRing=hull(slice);
    return lastRing;
  }
  return { base, top, ring, contactRing, roofHeight:projectedHeight(high,top), baseHeight:projectedHeight(low,base) };
}
