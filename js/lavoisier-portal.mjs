// Lavoisier pavilion (Building 4, west/court-facing side). The 2016
// STIMSON renewal photographs show paired Ionic columns flanking a tall
// glazed entrance, a projecting cornice, small clerestory and shallow steps.
// https://www.stimsonstudio.com/mit-killian-court
// https://images.squarespace-cdn.com/content/v1/675318540e180f1801c6421e/1733499088327-Q7BR3TFVHQD1VC1NODL4/MIT%2BKillian%2BCourt%2B14%2BND.jpg
// Approximate photo proportions on the existing mapped pavilion. The step
// run is constrained by the OSM steps segment (105.7,82.3)-(108.3,81.2).
// No access interaction is offered; the underlying wall remains solid.
export function lavoisierPortal(face,paths) {
  if(!face||face.ref!=='4'||face.side!=='west'||face.label!=='LAVOISIER'||
      Math.abs(face.top-24)>.1||face.w<12||face.w>14||face.nx>-.85)return null;
  const local=(x,z)=>[(x-face.x)*(-face.nz)+(z-face.z)*face.nx,
    (x-face.x)*face.nx+(z-face.z)*face.nz];
  const step=paths.find(p=>p.k==='steps'&&p.p.length===4&&
    p.p.some((v,i)=>i%2===0&&Math.abs(v-105.7)<.1&&Math.abs(p.p[i+1]-82.3)<.1)&&
    p.p.some((v,i)=>i%2===0&&Math.abs(v-108.3)<.1&&Math.abs(p.p[i+1]-81.2)<.1));
  if(!step)return null;
  const [a,b]=[local(...step.p.slice(0,2)),local(...step.p.slice(2))].sort((a,b)=>a[1]-b[1]);
  if(Math.abs(a[0])>2||Math.abs(b[0])>2||a[1]<3||a[1]>4.5||b[1]<6||b[1]>7.1)return null;
  const h=face.top;
  return {landing:a[1],toe:b[1],steps:6,width:6.75,threshold:.90,
    facadeW:face.w-.35,facadeTop:h-6.1,columns:[-2.40,2.40],columnDepth:1.12,
    radius:.54,columnH:11.0,glazingW:3.42,hoodW:6.8};
}
