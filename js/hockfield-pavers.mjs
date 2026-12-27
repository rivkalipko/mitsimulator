// Hockfield Court: MIT's Division 32 campus standards specify Hanover
// limestone gray and charcoal Matrix #M2649, 6×12 inch unit pavers.
// https://web.mit.edu/facilities/maps/DesignStandards/TS320000%20-%20Site%20Improvements%202022.pdf#page=21
// Preserve the OSM path alignment, width and height rather than inferring a new layout.
export const HOCKFIELD_TILE_METRES = 3.048; // ten 12-inch units, twenty 6-inch rows
export const HOCKFIELD_COLORS = ['#a6a39a','#a9a69d','#aaa89f','#a19e95','#92918b','#777770'];
export function hockfieldPavers(road) {
  return road.k==='footway' && road.p.length>=4 && road.p.every((v,i) => i%2 ? v>=-271 && v<=-165 : v>=192 && v<=272);
}
