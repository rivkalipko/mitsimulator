// Pacific Plaza, New Vassar (2021). Stoss's completed photographs show
// mixed gray unit pavers and angular slatted timber bench decks, between
// preserved tree groves and a clear north/south public path.
// https://www.stoss.net/projects/campus-institutional/mit-vassar-street-residence
// City planning board Crossroads Plaza plan (2017), page 46:
// https://www.cambridgema.gov/-/media/Files/CDD/ZoningDevel/specialpermitsadvisory/sp332/sp332_appgraphics_Vol2_pt2.pdf#page=21
// Retain the game's existing plaza footprint; bench shape and positions are
// representative, not a survey. Existing trees, building piers, street and
// mapped footways stay exactly where they were.
export const PACIFIC_PLAZA=[-579.1,126.75,-571.3,122.05,-565.4,128.19,-555.21,139.17,-565.8,146.22,-575.3,136.44,-579.2,131.28];
export const PACIFIC_PLAZA_Y=.088;
export const PACIFIC_BENCH_WIDTH=.88;
export const PACIFIC_BENCH_Y=.47;
const norm=Math.hypot(.835,.55), c=.835/norm, s=.55/norm;
export const pacificPoint=(u,v)=>[-579.1+c*u+s*v,126.75-s*u+c*v];
export const PACIFIC_BENCHES=[
  [[.6,4],[1,7.6],[.1,10.4]],
  [[1,12.6],[1.2,16.4],[2.5,19]],
  [[8.3,10.8],[8.8,13.2],[9.8,15.1]],
].map(path=>path.map(([u,v])=>pacificPoint(u,v)));
// Exact shared mitered cross-sections for connected slats across the bends.
// The visual side walls and solid capsule colliders use the same path.
export function pacificBenchSections(path){
 const normal=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);return [dz/l,-dx/l];};
 return path.map((p,i)=>{
   const a=normal(path[Math.max(0,i-1)],path[Math.max(1,i)]);
   const b=normal(path[Math.min(i,path.length-2)],path[Math.min(i+1,path.length-1)]);
   const d=1+a[0]*b[0]+a[1]*b[1];
   return {x:p[0],z:p[1],nx:(a[0]+b[0])/d,nz:(a[1]+b[1])/d};
 });
}
