// Representative open Tech Dinghy hull for the Sailing Pavilion deck.
// MIT Sailing's fleet notes document 12.5 ft / 3.81 m length, cat rig and
// the current fleet's composite flotation tanks:
// https://sailing.mit.edu/info/boats.php
// https://sailing.mit.edu/renewal-2022/tech.php
// The beam, cockpit proportions and small fittings are visual approximations,
// not surveyed hull lines or claims about each boat's make or storage.
export const TECH_LENGTH=3.81;
export function dinghyProfile() {
  const l=TECH_LENGTH/2;
  const rim=[[0,l],[-.57,.96],[-.77,-.37],[-.58,-l],[.58,-l],[.77,-.37],[.57,.96]];
  const bottom=rim.map(([x,z])=>[x*.69,z*.87]);
  const cockpit=[[0,1.20],[-.39,.64],[-.49,-.31],[-.34,-1.41],[.34,-1.41],[.49,-.31],[.39,.64]];
  return {rim,bottom,cockpit};
}
export function placedRing(points,u,d,reverse=false) {
  const s=reverse?-1:1;
  return points.map(([x,z])=>[u+x,d+s*z]);
}
