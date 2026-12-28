// Approximate Lobby 10 elevator antechamber, based on MIT Facilities photograph
// https://web.mit.edu/facilities/photos/maps/007897_rtnav.jpg and existing first
// level plan, page 4 (not proposed layout):
// https://ocw.mit.edu/courses/11-947-new-century-cities-real-estate-digital-technology-and-design-fall-2004/c52086015d6dc0e6261b54729328b1fa_mehta_final.pdf
// Coordinates follow the simulator's existing schematic room proportions, not
// surveyed dimensions. The modeled passage ends in a visible closed wall;
// neither the elevators nor access to Building 13 are simulated.
export const MEMORIAL_ALCOVE = Object.freeze({
  x0:104.5, x1:117.5, front:-6, back:-11.5, height:3.9,
  portalX0:109.9, portalX1:112.1, portalBack:-13.25, portalHeight:2.75,
});
const a=MEMORIAL_ALCOVE;
// Overlap adjacent rectangles so padding a player/camera radius cannot
// introduce an artificial collision seam at either opening.
export const MEMORIAL_ALCOVE_RECTS = Object.freeze([
  Object.freeze([a.x0,a.x1,a.back,a.front+1.1]),
  Object.freeze([a.portalX0,a.portalX1,a.portalBack,a.back+1.1]),
]);
export const MEMORIAL_CASE = Object.freeze({x:102.4,z:-3.8,y:2.3});
export function memorialCeiling(x,z){
  if (z<a.back && z>=a.portalBack && x>=a.portalX0 && x<=a.portalX1)return a.portalHeight;
  if (z<a.front && z>=a.back && x>=a.x0 && x<=a.x1)return a.height;
  return 15;
}
