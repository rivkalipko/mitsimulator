// MIT List Visual Arts Center describes the lower double-height glass hall,
// heavy recessed concrete mass, and thin upper ribbon at W20:
// https://listart.mit.edu/art-artists/stratton-student-center-1963
// Distinct elevations use the existing OSM building parts; the bay and
// mullion dimensions are visual approximations, not architectural survey.
export function strattonFacade(src) {
  const base=Number(src.m??0),top=Number(src.h);
  if(!Number.isFinite(base)||!Number.isFinite(top)||top<=base)return null;
  if(src.mat==='glass')return {role:'vestibule',bayW:1.48,floorH:3.0,winW:1,winH:1,mcols:1,mrows:1,tint:0,wall:'#6c7274',frame:'#555d5d'};
  if(base>=20.8)return {role:'service',bayW:1.7,floorH:3.7,winW:0,winH:0,mcols:1,wall:'#797c7b'};
  if(Math.abs(base-18.5)<.11 && Math.abs(top-21)<.11)
    return {role:'upper-ribbon',bayW:1.7,floorH:2.7,winW:.95,winH:.34,mcols:1,mrows:1,wall:'#cecac0',frame:'#505859'};
  if(Math.abs(base-10.5)<.11 && Math.abs(top-18.5)<.11)
    return {role:'concrete-mass',bayW:1.7,floorH:3.7,winW:.54,winH:.58,mcols:1,mrows:1,wall:'#d6d2c8',frame:'#4a4e51'};
  if(base<.1 && Math.abs(top-10.5)<.11)
    return {role:'double-height',bayW:2.1,floorH:4.9,winW:1,winH:1,mcols:2,mrows:2,tint:0,wall:'#9a9c98',frame:'#555d5d'};
  if(base<.1 && top<=5.1)return {role:'terrace',bayW:1.7,floorH:3.7,winW:.66,winH:.64,mcols:1,wall:'#d6d2c8',frame:'#4a4e51'};
  return null;
}
