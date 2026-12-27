// Street names match the MIT Facilities basemap:
// https://web.mit.edu/facilities/maps/campus_map.pdf
// The actual label anchors come from existing campus.json road centerlines,
// not independently guessed positions. Filter out parallel cycle/footways.
const STREETS = new Map([
  ['Massachusetts Avenue', [.34, 'Massachusetts Ave']],
  ['Vassar Street', [.34, 'Vassar St']],
  ['Memorial Drive', [.34, 'Memorial Dr']],
  ['Main Street', [.45, 'Main St']],
  ['Albany Street', [.65, 'Albany St']],
  ['Ames Street', [.65, 'Ames St']],
  ['Amherst Street', [.65, 'Amherst St']],
  ['Amherst Alley', [1.05, 'Amherst Alley']],
  ['Broadway', [.65, 'Broadway']],
  ['Wadsworth Street', [1.05, 'Wadsworth St']],
  ['Carleton Street', [1.05, 'Carleton St']],
  ['Sidney Street', [1.05, 'Sidney St']],
  ['Pacific Street', [1.05, 'Pacific St']],
  ['Brookline Street', [1.05, 'Brookline St']],
  ['Storrow Drive', [.45, 'Storrow Dr']],
  ['Commonwealth Avenue', [.45, 'Commonwealth Ave']],
  ['Beacon Street', [.65, 'Beacon St']],
  ['Boylston Street', [.65, 'Boylston St']],
  ['Newbury Street', [1.05, 'Newbury St']],
]);
const DRIVE = new Set(['motorway','trunk','primary','secondary','tertiary','unclassified','residential','service']);

export function streetLabelSegments(roads) {
  const byName = new Map();
  for (const r of roads) {
    if (!STREETS.has(r.n) || !DRIVE.has(r.k)) continue;
    // Label Massachusetts Avenue along land approaches, not on the deck
    // where Harvard Bridge already has a dedicated point-of-interest label.
    if (r.b && r.n === 'Massachusetts Avenue') continue;
    const segments = byName.get(r.n) || [];
    for (let i=0; i+3<r.p.length; i+=2) {
      const [ax,az,bx,bz] = [r.p[i], r.p[i+1], r.p[i+2], r.p[i+3]];
      const length = Math.hypot(bx-ax,bz-az);
      if (length >= 3) segments.push({ax,az,bx,bz,length});
    }
    if (segments.length) byName.set(r.n,segments);
  }
  return byName;
}

// Liang–Barsky clipping gives a visible centerline anchor even when a
// long mapped road segment crosses the viewport with both endpoints outside.
function clipSegment(ax,ay,bx,by,W,H,pad) {
  const dx=bx-ax, dy=by-ay;
  let lo=0, hi=1;
  for (const [p,q] of [[-dx,ax-pad],[dx,W-pad-ax],[-dy,ay-pad],[dy,H-pad-ay]]) {
    if (!p) { if (q<0) return null; continue; }
    const t=q/p;
    if (p<0) lo=Math.max(lo,t); else hi=Math.min(hi,t);
    if (lo>hi) return null;
  }
  return {lo,hi,dx,dy};
}

export function placeStreetLabels(byName, toS, W, H, zoom, dpr, place) {
  if (zoom < .34 || W < 100*dpr || H < 100*dpr) return;
  const pad=14*dpr;
  for (const [name,[minZoom,shortName]] of STREETS) {
    if (zoom < minZoom) continue;
    const candidates=[];
    for (const s of byName.get(name)||[]) {
      const [ax,ay]=toS(s.ax,s.az),[bx,by]=toS(s.bx,s.bz);
      const clip=clipSegment(ax,ay,bx,by,W,H,pad);
      if (!clip) continue;
      const {lo,hi,dx,dy}=clip;
      const visible=Math.hypot(dx,dy)*(hi-lo);
      if (visible < 6*dpr) continue;
      // Try the center and alternate points away from existing map labels.
      for (const f of [.5,.22,.78]) {
        const t=lo+(hi-lo)*f, x=ax+t*dx, y=ay+t*dy;
        const score=Math.hypot(x-W/2,y-H/2)-Math.min(visible,140*dpr)*.3;
        candidates.push({x,y,score});
      }
    }
    candidates.sort((a,b)=>a.score-b.score);
    for (const p of candidates) {
      if (place(shortName,p.x,p.y,zoom>1.25?11:10,'street')) break;
    }
  }
}
