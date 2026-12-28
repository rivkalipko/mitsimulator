// Procedural stone aggregate for the existing Infinite Corridor floor.
// MIT design standards recommend durable terrazzo in historic ground-floor corridors:
// https://web.mit.edu/facilities/maps/DesignStandards/T09%20-%20Historic%20Preservation%202022.pdf
// Reference for warm polished stone and linear lamp reflections:
// https://www.gensler.com/blog/building-a-better-academic-workplace
// https://www.mit.edu/visitmit/
// Illustrative material, not surveyed chip sizes or exact paving repairs.
export const HALL_TILE_METRES=2;
export const HALL_TILE_PIXELS=1024;
export const HALL_LAMP={spacing:4.4,height:3.39,halfLength:.675,halfWidth:.0345};
const mod=(x,n)=>((x%n)+n)%n;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const blend=(a,b,t)=>a+(b-a)*t;
export function hallTerrazzoTile() {
  const n=HALL_TILE_PIXELS, size=n*n;
  const rgba=new Uint8Array(size*4);
  let seed=4139;
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
  const palette=[[202,191,174],[180,166,145],[157,143,123],[195,181,160],[129,120,107],[222,213,195]];
  for(let i=0;i<size;i++){
    const f=(random()-.5)*7;
    rgba[i*4]=157+f;rgba[i*4+1]=144+f;rgba[i*4+2]=127+f;rgba[i*4+3]=255;
  }
  // Many fairly small angular chips, in a seamless texture. About 2–10mm
  // across in this schematic, with occasional larger stone fragments.
  for(let i=0;i<95000;i++){
    const cx=Math.floor(random()*n),cy=Math.floor(random()*n);
    const a=.65+Math.pow(random(),1.8)*2.6,b=.65+random()*1.5;
    const theta=random()*Math.PI,co=Math.cos(theta),si=Math.sin(theta);
    const shape=random(),tone=palette[Math.floor(random()*palette.length)],varn=(random()-.5)*10;
    const extent=Math.ceil(Math.max(a,b)*1.45);
    for(let dy=-extent;dy<=extent;dy++)for(let dx=-extent;dx<=extent;dx++){
      const x=(dx*co+dy*si)/a,y=(-dx*si+dy*co)/b;
      const d=Math.max(Math.abs(x),Math.abs(y)*.92,Math.abs(x+y*(shape>.5?1:-1))*.77);
      const cov=clamp((1.03-d)*1.9,0,1);
      if(cov===0)continue;
      const o=(mod(cy+dy,n)*n+mod(cx+dx,n))*4;
      for(let k=0;k<3;k++)rgba[o+k]=Math.round(blend(rgba[o+k],tone[k]+varn,cov));
    }
  }
  return {rgba,width:n,height:n,repeat:4/HALL_TILE_METRES};
}
// The visible lamp spacing and size come from buildHallways. A reflected
// view ray finds the *virtual image* along the ceiling, not a glowing decal
// centered on the floor. Soft anisotropic tails only spread away from it.
export function hallFixtureAt(x) {
  const start=x<111?22:124,end=x<111?98:245;
  const station=start+HALL_LAMP.spacing*(.5+Math.floor((x-start)/HALL_LAMP.spacing));
  return station>start&&station<end-.65?station:null;
}
export function hallReflectionWidths(travel,eyeY){
  const grazing=clamp(1/Math.max(.12,eyeY),1,5);
  return {x:.040+.010*travel*grazing,z:.024+.007*travel};
}
export const HALL_FLOOR_SHADER=/* glsl */`
      vec3 eye = normalize(cameraPosition - hallFloorPosition);
      vec3 bounced = vec3(-eye.x,eye.y,-eye.z);
      float travel = 3.39 / max(.035, bounced.y);
      vec2 hit = hallFloorPosition.xz + travel * bounced.xz;
      float start = hit.x < 111. ? 22. : 124.;
      float end = hit.x < 111. ? 98. : 245.;
      float station = start+2.2+4.4*floor((hit.x-start)/4.4);
      if(station > start && station < end-.65) {
        // Strip image follows the actual lamp and grows softer at distance.
        // Keep cross-axis blur narrow, while longitudinal scatter lengthens
        // at a grazing view: polished stone, not a pool of diffuse glow.
        float grazing = clamp(1./max(.12,eye.y),1.,5.);
        vec2 blur = vec2(.040 + .010 * travel * grazing, .024 + .007 * travel);
        // A stable low-resolution material grain comes from the filtered
        // terrazzo color map, already sampled for this pixel. No time noise.
        float grain=clamp(3.0*diffuseColor.g-.45,.30,1.10);
        float drift=(grain-.68)*.045*(1.-smoothstep(9.,30.,travel));
        vec2 miss = max(abs(hit-vec2(station,drift))-vec2(.675,.0345),0.);
        vec2 core=miss/blur,tail=core/2.7;
        float image=exp(-dot(core,core));
        float soft=exp(-dot(tail,tail));
        float fresnel=mix(.34,.85,pow(1.-max(0.,eye.y),3.));
        float fade=1.-smoothstep(45.,105.,travel);
        outgoingLight += vec3(1.,.94,.84)*(image*.53+soft*.075)*grain*fresnel*fade;
      }
`;
