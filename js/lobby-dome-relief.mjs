// Schematic relief within the simulator's existing octagonal Small Dome.
// MIT's restoration describes plaster coffers and a glass-block skylight:
// https://news.mit.edu/2001/construction-1114
// https://news.mit.edu/2001/lobby7-0321
// No dimensions of the actual plasterwork are claimed.
const TAU=Math.PI*2;
export const DOME_RINGS=Object.freeze([
  Object.freeze([16,10.65,15.76]),Object.freeze([10.6,7.05,18.8]),Object.freeze([2.22,1.55,20.77])
]);
export const DOME_BANDS=Object.freeze([{rows:2,columns:[4,3]},{rows:3,columns:[3,2,1]}]);
export const domeRing=([rx,rz,y])=>Array.from({length:8},(_,k)=>{
  const a=(k+.5)*TAU/8;return [5+rx*Math.cos(a),y,rz*Math.sin(a)];
});
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>a.map(x=>x/Math.hypot(...a));
// UV perimeter is ordered so the triangles face down and into the lobby.
const octagon=(cut,margin)=>[
  [cut,margin],[1-cut,margin],[1-margin,cut],[1-margin,1-cut],
  [1-cut,1-margin],[cut,1-margin],[margin,1-cut],[margin,cut]
];
// Match the eight octagon edges to the clipped rectangular cell boundary.
const frame=[[.25,0],[.75,0],[1,.25],[1,.75],[.75,1],[.25,1],[0,.75],[0,.25]];
export function domeCoffers() {
  const rings=DOME_RINGS.map(domeRing), panels=[];
  for(let band=0;band<DOME_BANDS.length;band++) {
    const {rows,columns}=DOME_BANDS[band];
    const bottom=rings[band],top=rings[band+1];
    for(let sector=0;sector<8;sector++) {
      const next=(sector+1)%8;
      const point=(u,v)=>mix(mix(bottom[sector],bottom[next],u),mix(top[sector],top[next],u),v);
      for(let row=0;row<rows;row++) for(let col=0;col<columns[row];col++){
        const cell=(u,v)=>point((col+u)/columns[row],(row+v)/rows);
        const normal=unit(cross(sub(cell(1,0),cell(0,0)),sub(cell(0,1),cell(0,0))));
        const depth=band===0?.19:.13;
        const ring=(uv,h)=>uv.map(([u,v])=>cell(u,v).map((x,i)=>x-h*normal[i]));
        // A rectangular frame divided around an octagonal opening; all layers
        // share vertices exactly, avoiding the cracks of independent patches.
        const shapes=[ring(frame,0),ring(octagon(.26,.10),0),
          ring(octagon(.29,.145),depth*.22),ring(octagon(.32,.215),depth*.78),
          ring(octagon(.34,.245),depth)];
        const faces=[];
        const quad=(a,b,c,d,tone)=>{faces.push({points:[a,b,c],tone},{points:[a,c,d],tone});};
        // Fill the four triangular outside corners of the frame.
        const corners=[[1,0],[1,1],[0,1],[0,0]];
        for(let i=0;i<4;i++){const a=2*i+1,b=(a+1)%8;faces.push({points:[shapes[0][a],cell(...corners[i]),shapes[0][b]],tone:0});}
        for(let layer=0;layer<shapes.length-1;layer++){
          const outer=shapes[layer],inner=shapes[layer+1];
          for(let i=0;i<8;i++){const j=(i+1)%8;quad(outer[i],outer[j],inner[j],inner[i],layer);}
        }
        const center=shapes.at(-1).reduce((a,p)=>a.map((x,i)=>x+p[i]/8),[0,0,0]);
        for(let i=0;i<8;i++)faces.push({points:[shapes.at(-1)[i],shapes.at(-1)[(i+1)%8],center],tone:4});
        panels.push({band,sector,row,col,depth,normal,faces});
      }
    }
  }
  return panels;
}
