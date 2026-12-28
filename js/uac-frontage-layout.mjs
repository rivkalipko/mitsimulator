// Schematic visual frontage, not a surveyed plan or accessible room.
// MIT News confirms Building 11's Undergraduate Advising Center opened
// off the Infinite Corridor in 2025 with four blue-lined wooden vaults.
// https://news.mit.edu/2025/new-advising-neighborhood-takes-shape-along-infinite-1021
// MIT News directions place the former Student Services Center on the north
// side when heading east from Lobby 7. The mapped Building 11 footprint
// corroborates the approximate location, not the renovation's dimensions.
// https://news.mit.edu/mit-news-office/directions
export const UAC_FRONTAGE = Object.freeze({left:35.5,right:54.5,side:-1,front:-1.85,back:-5.25,top:3.9});
export function uacVaults() {
  return [
    {x:38.25,width:3.1,height:3.23,depth:2.65},
    {x:42.35,width:3.45,height:3.30,depth:2.82},
    {x:46.55,width:3.3,height:3.20,depth:2.78},
    {x:50.5,width:3.05,height:3.13,depth:2.60}
  ];
}
// An inverted U rising from the seat base and arching over the sitting area.
// Give it straight walls up to the springline; sample both material surfaces.
export function uacArch(vault, thickness=0, segments=28) {
  const r=vault.width/2+thickness, center=vault.height-vault.width/2;
  return [[-r,0],...Array.from({length:segments+1},(_,i)=>{
    const t=Math.PI*(1-i/segments);return [r*Math.cos(t),center+r*Math.sin(t)];
  }),[r,0]];
}
export function isUacFrontage(a,b,s) {
  return s===UAC_FRONTAGE.side&&a<=UAC_FRONTAGE.left&&b>=UAC_FRONTAGE.right;
}
