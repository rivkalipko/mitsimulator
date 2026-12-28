// Original, deterministic garment selection for the game's NPC population.
// MIT campus photos show crewnecks, hoodies and zip-up outerwear:
// https://www.mit.edu/archive/spotlight/warm-thanksgiving-wishes/
// https://engineering.mit.edu/undergraduate
// https://news.mit.edu/2022/mit-campus-research-interactions-0323
export function npcOuterwear(seed) {
  const h=Math.sin((seed*13.7+177.51)*127.1+311.7)*43758.5453;
  const t=h-Math.floor(h);
  return t<.44?'hoodie':t<.73?'crewneck':'jacket';
}
export function garmentKind(value) {
  return value==='crewneck'||value==='jacket'?value:'hoodie';
}
// Sizes use the existing adult model's metres and torso coordinates. They
// keep the sleeve junctions and strap surfaces unchanged.
export const CREW_NECKLINE = Object.freeze({front:1.465,back:1.501,thickness:.008});
export const JACKET_COLLAR = Object.freeze([[1.465,.092,.074],[1.486,.079,.066],[1.528,.067,.057],[1.552,.064,.052]].map(Object.freeze));
export const ZIPPER_HEIGHTS=Object.freeze([.969,1.01,1.075,1.14,1.20,1.26,1.32,1.38,1.438,1.487]);
