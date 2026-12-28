// Approximate local solar alignment for the simulator only.
// MIT measured the real corridor azimuth as 245.81 degrees and the narrow
// viewing aperture (about 245.05–246.55 degrees, up to 0.8 elevation).
// https://web.mit.edu/planning/www/mithenge.html
// https://facts.mit.edu/fun-culture/
// The real third-floor viewing location differs from this one-level scene.
const D2R=Math.PI/180;
export const HENGE_AZIMUTH=245.81;
export const HENGE_VIEW_X=243;
export const HENGE_EYE_Y=1.62;
export const HENGE_WEST_X=-11.94;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export function hengeAngles(sun){
  const {x,z}=sun.dir;
  const az=(Math.atan2(x,-z)/D2R+360)%360;
  return {offset:((az-HENGE_AZIMUTH+540)%360)-180,elevation:sun.elev};
}
export function hengeLight(sun) {
  const {offset,elevation}=hengeAngles(sun);
  // A softly feathered aperture rather than a 20-degree-wide sunset effect.
  const horizontal=1-smooth((Math.abs(offset)-.24)/.68);
  const vertical=smooth((elevation+.15)/.34)*(1-smooth((elevation-.58)/.54));
  const intensity=horizontal*vertical;
  const distance=HENGE_VIEW_X-HENGE_WEST_X;
  return {intensity,y:HENGE_EYE_Y+distance*Math.tan((elevation-.35)*D2R),z:-distance*Math.tan(offset*D2R)};
}
// Select a model November date whose low-precision solar calculation
// actually intersects the measured aperture. No claim of almanac precision.
export function createHengePreview(year,sunPosition){
  let best;
  for(let day=7;day<=13;day++){
    const doy=Math.floor((Date.UTC(year,10,day)-Date.UTC(year,0,0))/864e5);
    for(let minutes=15*60;minutes<17*60;minutes+=.10){
      const s=sunPosition(minutes,doy,false);
      const {intensity}=hengeLight(s);
      const {offset,elevation}=hengeAngles(s);
      const score=intensity-.07*Math.abs(offset)-.04*Math.abs(elevation-.35);
      if(!best||score>best.score)best={year,month:11,day,doy,dst:false,minutes,intensity,score};
    }
  }
  if(!best||best.intensity<.5)return null;
  // Start several game seconds before the peak; 10x simulated clock.
  return {...best,start:best.minutes-3.2,clock:best.minutes-3.2,end:best.minutes+5.0};
}
export function advanceHengePreview(preview,dt){
  if(!preview)return null;
  const clock=Math.min(preview.end,preview.clock+Math.max(0,dt)/6);
  return {...preview,clock};
}
export function previewNow(preview,now){
  return preview?{...now,y:preview.year,m:preview.month,day:preview.day,doy:preview.doy,dst:preview.dst}:now;
}
