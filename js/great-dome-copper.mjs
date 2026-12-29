// MIT Great Dome: copper flashing covers the treads of the stepped stone
// concrete roof, with weathered sheet edges visible above each riser.
// Primary references:
// https://capitalprojects.mit.edu/projects/great-dome-building-10
// https://www.sgh.com/project/massachusetts-institute-of-technology-building-10-great-dome/
// https://mitsloan.mit.edu/sites/default/files/2019-12/Dome.jpg
// Restrict treatment to mapped Building 10 roof tiers. Colors and vertical
// edge depth are approximate visual choices, not a measured finish survey.
export function greatDomeCopperTier(b) {
  if(b.ref!=='10'||!b.rotunda||b.skylight||b.roof!=='flat'||b.base<40.6||b.top>46.7)return null;
  const edge=Math.min(.27,(b.top-b.base)*.40);
  return {edge,roof:'#6f8179',edgeLight:'#768980',edgeDark:'#4c635b',joint:'#445950'};
}
