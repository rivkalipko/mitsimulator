// Top-down Harvard Bridge navigation detail, using the surveyed bridge frame.
// Massachusetts DOT's pilot documents one vehicle lane each way and buffered
// bicycle lanes: https://www.mass.gov/info-details/about-the-bicycle-safety-pilot-on-the-harvard-bridge-massachusetts-avenue-over-the-charles-river
// Colors here are abstract map symbols, not a claim that the roadway is painted green.
export function drawHarvardBridgeMap(g, bridge, deck, walk, curb) {
  if (!bridge || !Number.isFinite(bridge.L) || bridge.L <= 0) return;
  const { ax, az, ux, uz, px, pz, L } = bridge;
  const start = -deck.endExtension, end = L + deck.endExtension;
  const outer = deck.width / 2;
  function point(t, offset) {
    return [ax + ux*t + px*offset, az + uz*t + pz*offset];
  }
  function band(lo, hi, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(...point(start, lo));
    for (const [t,v] of [[end,lo], [end,hi], [start,hi]]) g.lineTo(...point(t,v));
    g.closePath();
    g.fill();
  }
  function line(offset, width, color) {
    g.strokeStyle = color; g.lineWidth = width;
    g.beginPath(); g.moveTo(...point(start,offset)); g.lineTo(...point(end,offset)); g.stroke();
  }
  g.save();
  // The underlying roadway uses a light base so bridge details remain legible
  // on the small north-up or heading-up map.
  g.lineCap = 'butt';
  band(-outer, outer, '#a49f96');
  band(-curb.distance, curb.distance, '#e6e3db');
  for (const side of [-1, 1]) {
    const strip = (lo,hi,color) => band(Math.min(side*lo, side*hi),Math.max(side*lo,side*hi),color);
    // Match the existing 3D road paint's 3.48/4.55 m buffer edges,
    // rather than guessing from the aerial map.
    strip(3.48, 4.55, '#b5b9b0');
    strip(4.55, curb.distance, '#b9d5c2');
    strip(walk.distance-walk.width/2, walk.distance+walk.width/2, '#fcfaf5');
    line(side*curb.distance, Math.max(.55, curb.width), '#837f76');
    line(side*(outer-.3), .65, '#817d76');
  }
  line(0, .65, '#c3a35f');
  g.restore();
}
