// Lobby 7's restored indirect lighting is documented by MIT:
// https://news.mit.edu/2001/lobby7-0321
// Actual side gallery photographs show warm washes under deck edges:
// https://news.mit.edu/2021/school-science-infinite-mile-awards-0406
// https://news.mit.edu/2023/mit-financial-aid-tuition-rates-2023-24-academic-year-0317
// This is a material-local approximation of diffuse bounce, not a survey of
// exact fixtures, illuminance or color temperature. Existing geometry unchanged.
export const GALLERY_DECK_LEVELS = Object.freeze([4.94,9.49]);
export const GALLERY_LIGHT_TINT=Object.freeze([1,.79,.48]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export function galleryPlaneMask(x,z) {
  const side=(1-smooth(10.8,12,Math.abs(z)))*smooth(9.35,10.6,Math.abs(z))*
    smooth(-10.5,-9.5,x)*(1-smooth(19.5,20.5,x));
  const east=smooth(20.4,21.6,x)*(1-smooth(22,22.4,x))*(1-smooth(9.2,10.3,Math.abs(z)));
  return Math.max(side,east);
}
export function galleryWallWash(x,y,z) {
  let light=0;
  for(const level of GALLERY_DECK_LEVELS){
    const below=level-.28-y;
    if(below>0) light+=.60*Math.exp(-2.05*below)*smooth(0,.08,below);
    const upper=level+4.0-y;
    if(upper>0) light+=.26*Math.exp(-1.65*upper)*smooth(0,.08,upper);
  }
  return galleryPlaneMask(x,z)*light;
}
export function gallerySoffitWash(x,y,z) {
  let light=0;
  for(const level of GALLERY_DECK_LEVELS){
    const lower=level-.225,upper=level+3.96;
    light+=.48*Math.exp(-(((y-lower)/.13)**2))+.43*Math.exp(-(((y-upper)/.13)**2));
  }
  return galleryPlaneMask(x,z)*light;
}
// Shared shader coordinates are computed only in Lobby7 gallery-specific
// material clones. No dynamic lights, additional reflection/shadow passes,
// or world-wide emissive setting.
export const GALLERY_WASH_GLSL=/* glsl */`
    vec3 p=vLobbyGalleryPoint;
    float side=(1.-smoothstep(10.8,12.,abs(p.z)))*smoothstep(9.35,10.6,abs(p.z))*
      smoothstep(-10.5,-9.5,p.x)*(1.-smoothstep(19.5,20.5,p.x));
    float east=smoothstep(20.4,21.6,p.x)*(1.-smoothstep(22.,22.4,p.x))*(1.-smoothstep(9.2,10.3,abs(p.z)));
    float footprint=max(side,east);
    float wallLight=0.,soffitLight=0.;
    for(int i=0;i<2;i++){
      float level=i==0?4.94:9.49;
      float below=level-.28-p.y;
      float upper=level+4.0-p.y;
      if(below>0.)wallLight+=.60*exp(-2.05*below)*smoothstep(0.,.08,below);
      if(upper>0.)wallLight+=.26*exp(-1.65*upper)*smoothstep(0.,.08,upper);
      float lo=(p.y-level+.225)/.13,hi=(p.y-level-3.96)/.13;
      soffitLight+=.48*exp(-lo*lo)+.43*exp(-hi*hi);
    }
    float downward=max(0.,-vLobbyGalleryNormal.y);
    float wash=footprint*mix(wallLight,soffitLight,downward);
    totalEmissiveRadiance += vec3(1.,.79,.48)*wash*(.45+.55*diffuseColor.r);
`;
