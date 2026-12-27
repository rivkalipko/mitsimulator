// The outskirts are plausible scenery, not surveyed building footprints.
// Use repeatable variable block dimensions and street setbacks. Do not extend
// any synthetic parcel over mapped land, water or the surrounding road space.
export const fillerHash = (n) => { const x = Math.sin(n * 91.7 + 7.1) * 43758.5453; return x - Math.floor(x); };
function intervals(start, end, seed) {
  const spans = [];
  for (let x = start, i = 0; x < end; i++) {
    const next = Math.min(end, x + 58 + Math.floor(fillerHash(seed + i * 3.1) * 31));
    if (next - x >= 35) spans.push([x, next]);
    x = next;
  }
  return spans;
}
function waterRegions(rings) {
  return rings.map(ring => {
    let left = Infinity, right = -Infinity, near = Infinity, far = -Infinity;
    for (let i = 0; i < ring.length; i += 2) {
      left = Math.min(left, ring[i]); right = Math.max(right, ring[i]);
      near = Math.min(near, ring[i+1]); far = Math.max(far, ring[i+1]);
    }
    return { ring, left, right, near, far };
  });
}
function lineIntersectsRect(ax, az, bx, bz, l, r, n, f) {
  // Liang–Barsky segment clipping; tangency counts as an intersection.
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p,q] of [[-dx,ax-l],[dx,r-ax],[-dz,az-n],[dz,f-az]]) {
    if (!p) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; t0 = Math.max(t0,t); }
    else { if (t < t0) return false; t1 = Math.min(t1,t); }
  }
  return t0 <= t1;
}
function rectangleIsWet(l, r, n, f, waters, pip) {
  for (const {ring,left,right,near,far} of waters) {
    if (r < left || l > right || f < near || n > far) continue;
    if (pip(l,n,ring) || pip(r,n,ring) || pip(l,f,ring) || pip(r,f,ring)) return true;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2)
      if (lineIntersectsRect(ring[j],ring[j+1],ring[i],ring[i+1],l,r,n,f)) return true;
  }
  return false;
}

export function fillerParcels(bounds, water, pip, low = false) {
  const {x0,z0,x1,z1} = bounds;
  const margin = 1500, street = 16;
  const result = [], waters = waterRegions(water);
  const cols = intervals(x0-margin, x1+margin, 11.3);
  const rows = intervals(z0-margin, z1+margin, 51.5);
  for (let ix = 0; ix < cols.length; ix++) for (let iz = 0; iz < rows.length; iz++) {
    const [gx, bx] = cols[ix], [gz, bz] = rows[iz];
    // Keep a 30m buffer around all mapped terrain, not just the block center.
    if (gx < x1 + 30 && bx > x0 - 30 && gz < z1 + 30 && bz > z0 - 30) continue;
    if (rectangleIsWet(gx, bx, gz, bz, waters, pip)) continue;
    const cx = (gx+bx)/2, cz = (gz+bz)/2;
    const boston = cz > z1 - 50, east = cx > x1 - 100;
    const dist = Math.max(x0-cx,cx-x1,z0-cz,cz-z1);
    // A mix of long row-house lots and broad institutional/office parcels;
    // occasional vacant or open-space blocks break up the repeating grid.
    const h0 = fillerHash(gx * .031 + gz * .071);
    if (h0 < .075) continue;
    const lots = h0 < .30 ? 1 : h0 < .72 ? 2 : 4;
    const left = gx + street/2, right = bx - street/2;
    const near = gz + street/2, far = bz - street/2;
    const splitX = left + (right-left)*(.36+.28*fillerHash(cx));
    const splitZ = near + (far-near)*(.36+.28*fillerHash(cz));
    const alongX = fillerHash(cx*.77+cz*.23) > .46;
    const rectangles = lots === 1 ? [[left,right,near,far]]
      : lots === 2 ? (alongX ? [[left,splitX,near,far],[splitX,right,near,far]]
                            : [[left,right,near,splitZ],[left,right,splitZ,far]])
      : [[left,splitX,near,splitZ],[splitX,right,near,splitZ],
         [left,splitX,splitZ,far],[splitX,right,splitZ,far]];
    for (let k = 0; k < rectangles.length; k++) {
      const [l,r,n,f] = rectangles[k];
      const hk = fillerHash(cx*.043 + cz*.071 + k*15.73);
      if (hk < .09) continue;
      const setback = 1.5+hk*3;
      const a = l+setback, b = r-setback, c = n+setback, d = f-setback;
      if (b-a<8 || d-c<8) continue;
      // A modest percentage of large near-view parcels get a notched annex
      // roofline. Low resolution keeps rectangles, limiting scene complexity.
      const notch = !low && dist < 750 && hk > .84 && b-a > 20 && d-c > 20;
      const ring = notch ? [a,c,b,c,b,c+(d-c)*.68,a+(b-a)*.68,c+(d-c)*.68,a+(b-a)*.68,d,a,d]
                        : [a,c,b,c,b,d,a,d];
      let height = boston ? 12+hk*18 : east ? 12+hk*26 : 8+hk*12;
      if (hk > .975) height *= 1.9;
      if (dist > 900) height *= .85;
      // Keep neighboring lots in the same district family without giving
      // every building on a street the exact same height or material.
      height = Math.floor(height/3.2)*3.2 + .3;
      const style = boston ? (hk<.5?'brownstone':'brick')
        : east ? ['glass','modern','brick','modern'][Math.floor(hk*4)]
        : ['clapboard','brick','clapboard','modern','brick'][Math.floor(hk*5)];
      const sector = bz <= z0-30 ? 'north' : gz >= z1+30 ? 'south'
        : bx <= x0-30 ? 'west' : 'east';
      result.push({ring,height,style,hk,sector,block:[gx,bx,gz,bz],lot:[l,r,n,f]});
    }
  }
  return result;
}

