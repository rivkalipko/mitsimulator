import * as THREE from 'three';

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

// A downward ray may land on either the cap or a sloping side. Test the
// same two triangles used by the skin; a plane alone extends past the seam.
function projectedHeight(triangles, fallback) {
  const surfaces = [];
  for (const [a,b,c] of triangles) {
    const dx=b.x-a.x, dz=b.z-a.z, ex=c.x-a.x, ez=c.z-a.z;
    const det=dx*ez-dz*ex;
    if (Math.abs(det) < 1e-9) continue;
    surfaces.push({ a, ux:ez/det, uz:-ex/det, vx:-dz/det, vz:dx/det, du:b.y-a.y, dv:c.y-a.y });
  }
  return (x,z) => {
    for (const t of surfaces) {
      const dx=x-t.a.x, dz=z-t.a.z;
      const u=t.ux*dx+t.uz*dz, v=t.vx*dx+t.vz*dz;
      if (u>=-1e-6 && v>=-1e-6 && u+v<=1.000001) return t.a.y + t.du*u + t.dv*v;
    }
    return fallback;
  };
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
