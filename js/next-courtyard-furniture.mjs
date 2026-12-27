// Approximate swing placement by the mapped courtyard tree, inspired by the
// Next House facilities photograph. No tree or furniture position is surveyed.
// https://next.mit.edu/facilities/
export const NEXT_SWING = Object.freeze({
  treeX: -777.5, treeZ: 533.3,
  x: -779.3, z: 533.3, span: 0.56, depth: 0.24,
  seatY: 0.56, branchY: 2.65,
});
export const NEXT_GRILLS = Object.freeze([[-787.82, 559.75], [-786.49, 561.41]]);
export function nextSwingRopes(swing = NEXT_SWING) {
  return [-1, 1].map(side => ({
    x: swing.x + side * swing.span * 0.39,
    z: swing.z,
    low: swing.seatY + 0.035, high: swing.branchY,
  }));
}
