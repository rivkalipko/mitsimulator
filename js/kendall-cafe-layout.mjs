// MIT Open Space documents movable tables/chairs. Public Cambridge design
// review photographs also show red umbrellas: 
// https://www.openspace.mit.edu/about-open-space-programming
// https://www.cambridgema.gov/-/media/files/cdd/zoningdevel/specialpermitsadvisory/sp302_303_mit/sp303_bldg2design_20220506.pdf#page=15
// Representative movable placement on an existing paved strip, not a survey.
export const CAFE_GROUPS = [546,552,558].map(x=>[x,-205+(x-546)*.092]);
export const CHAIR_OFFSETS = [[-.84,0],[.84,0],[0,.84]];
export const UMBRELLA_RADIUS = 1.12;
export function cafeFootprints() {
  return CAFE_GROUPS.flatMap(([x,z])=>[
    {x,z,r:.43,top:.76},
    ...CHAIR_OFFSETS.map(([dx,dz])=>({x:x+dx,z:z+dz,r:.28,top:.89}))
  ]);
}
