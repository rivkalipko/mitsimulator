// East Campus's mapped sand court (campus.json P): historically documented
// https://www.mit.edu/~stevenj/mitmap/east-campus.html
// https://ec.mit.edu/about
// Representative beach-volleyball markings and net, not a survey of current fixtures.
export function volleyballLayout(points) {
  if (!Array.isArray(points) || points.length !== 8 || !points.every(Number.isFinite)) return null;
  const a=[points[0],points[1]], b=[points[2],points[3]], c=[points[4],points[5]], d=[points[6],points[7]];
  const l0=Math.hypot(b[0]-a[0],b[1]-a[1]), l1=Math.hypot(c[0]-b[0],c[1]-b[1]);
  const length=Math.max(l0,l1), width=Math.min(l0,l1);
  if (length<16.5 || width<9.4) return null;
  const dx=l1>l0?c[0]-b[0]:b[0]-a[0], dz=l1>l0?c[1]-b[1]:b[1]-a[1];
  const ux=dx/length, uz=dz/length;
  const cx=(a[0]+b[0]+c[0]+d[0])/4, cz=(a[1]+b[1]+c[1]+d[1])/4;
  const at=(u,v)=>[cx+u*ux-v*uz,cz+u*uz+v*ux];
  const posts=Math.min(width/2-.23,4.35), height=2.43, depth=1.0;
  const lines=[[-8,-4],[8,-4],[8,4],[-8,4],[-8,-4]].flatMap(([u,v])=>at(u,v));
  return {at,yaw:Math.atan2(-uz,ux),posts,height,depth,lines};
}
export function volleyballNet(layout, quality) {
  const {posts,height,depth,at}=layout, vertices=[];
  const point=(v,y)=>{ const [x,z]=at(0,v); return [x,y,z]; };
  const segment=(v0,y0,v1,y1)=>vertices.push(...point(v0,y0),...point(v1,y1));
  const bottom=height-depth, span=posts*2;
  const n=Math.ceil(span/(quality==='low'?.3:.15));
  const rows=quality==='low'?4:8;
  for(let i=0;i<=n;i++){const v=-posts+span*i/n;segment(v,bottom,v,height);}
  for(let i=0;i<=rows;i++){const y=bottom+depth*i/rows;segment(-posts,y,posts,y);}
  return vertices;
}
