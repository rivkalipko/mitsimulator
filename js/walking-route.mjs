// Route preview follows the simulator's pre-validated outdoor crowd path graph.
// No claim of real-world accessibility, live road safety, or exhaustive coverage.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
function minHeap(){
  const rows=[];
  return {push(row){let i=rows.push(row)-1;while(i){const p=(i-1)>>1;if(rows[p].d<=row.d)break;rows[i]=rows[p];i=p;}rows[i]=row;},
    pop(){if(!rows.length)return null;const first=rows[0],last=rows.pop();if(rows.length){let i=0;while(i*2+1<rows.length){let j=i*2+1;if(j+1<rows.length&&rows[j+1].d<rows[j].d)j++;if(rows[j].d>=last.d)break;rows[i]=rows[j];i=j;}rows[i]=last;}return first;}};
}
export function previewWalkingRoute(paths, origin, target, canConnect, maxConnector=38) {
  if(!finite(origin)||!finite(target)||!Array.isArray(paths)||typeof canConnect!=='function') return null;
  const points=[], edges=[], pathNodes=[];
  const node=p=>{points.push(p);edges.push([]);return points.length-1};
  const edge=(a,b)=>{const d=dist(points[a],points[b]);edges[a].push({b,d});edges[b].push({b:a,d});};
  // Existing vertices and validated endpoint links form the base graph.
  for(const path of paths){
    const ns=[];const p=path?.p;
    if(p&&p.length>=4&&p.length%2===0&&Array.from(p).every(Number.isFinite)){
      for(let i=0;i<p.length;i+=2){ns.push(node({x:p[i],z:p[i+1]}));if(ns.length>1)edge(ns.at(-2),ns.at(-1));}
    } pathNodes.push(ns);
  }
  for(let i=0;i<paths.length;i++){
    const ns=pathNodes[i];if(!ns.length)continue;
    for(let end=0;end<2;end++)for(const [j,je] of paths[i].links?.[end]||[]){
      if(j<=i||!pathNodes[j]?.length|| (je!==0&&je!==1))continue;
      edge(ns[end?ns.length-1:0],pathNodes[j][je?pathNodes[j].length-1:0]);
    }
  }
  // The crowd graph connects only matching endpoints. Paths can also meet
  // at an interior crossing or terminate beside another path, and may be
  // split artificially after grade/obstacle screening. Connect these only
  // after checking the local join with the same walking collision predicate.
  // Index only segments in a bounded corridor around this query.
  const margin=65, minX=Math.min(origin.x,target.x)-margin,maxX=Math.max(origin.x,target.x)+margin;
  const minZ=Math.min(origin.z,target.z)-margin,maxZ=Math.max(origin.z,target.z)+margin;
  const bins=new Map(), segs=[], byStart=new Map(), junctions=new Map(), cell=12, limit=2;
  const key=(x,z)=>x+','+z;
  function binsFor(a,b,pad,fn) {
    const x0=Math.floor((Math.min(a.x,b.x)-pad)/cell),x1=Math.floor((Math.max(a.x,b.x)+pad)/cell);
    const z0=Math.floor((Math.min(a.z,b.z)-pad)/cell),z1=Math.floor((Math.max(a.z,b.z)+pad)/cell);
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)fn(key(x,z));
  }
  function projection(p,a,b) {
    const dx=b.x-a.x,dz=b.z-a.z,s=dx*dx+dz*dz;
    if(!s)return a;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/s));
    return {x:a.x+t*dx,z:a.z+t*dz};
  }
  for(let pi=0;pi<pathNodes.length;pi++) {
    const ns=pathNodes[pi];
    for(let i=1;i<ns.length;i++){
      const a=points[ns[i-1]],b=points[ns[i]];
      if(Math.max(a.x,b.x)<minX||Math.min(a.x,b.x)>maxX||Math.max(a.z,b.z)<minZ||Math.min(a.z,b.z)>maxZ)continue;
      const segment={a:ns[i-1],b:ns[i],pi,id:segs.length};
      segs.push(segment);byStart.set(segment.a,segment);binsFor(a,b,limit,k=>{if(!bins.has(k))bins.set(k,[]);bins.get(k).push(segment);});
    }
  }
  function split(seg,p) {
    if(dist(p,points[seg.a])<1e-5)return seg.a;
    if(dist(p,points[seg.b])<1e-5)return seg.b;
    const previous=junctions.get(seg.id)||[];
    for(const n of previous)if(dist(p,points[n])<1e-5)return n;
    const n=node(p);edge(n,seg.a);edge(n,seg.b);
    for(const other of previous)edge(n,other);
    previous.push(n);junctions.set(seg.id,previous);
    return n;
  }
  // Nearest possible joins first so the bounded work goes to exact
  // crossings instead of numerous longer, redundant parallel joins.
  const candidates=[], seen=new Set();let comparisons=0;
  for(const seg of segs){
    const a=points[seg.a],b=points[seg.b],near=new Set();
    binsFor(a,b,0,k=>{for(const other of bins.get(k)||[])if(other.pi!==seg.pi&&other.id>seg.id)near.add(other);});
    for(const other of near){
      if(++comparisons>20000)break;
      const c=points[other.a],d=points[other.b], pairs=[];
      // Interior intersection of nonparallel line segments.
      const ux=b.x-a.x,uz=b.z-a.z,vx=d.x-c.x,vz=d.z-c.z,det=ux*vz-uz*vx;
      if(Math.abs(det)>1e-8){
        const rx=c.x-a.x,rz=c.z-a.z,t=(rx*vz-rz*vx)/det,u=(rx*uz-rz*ux)/det;
        if(t>=0&&t<=1&&u>=0&&u<=1){const p={x:a.x+t*ux,z:a.z+t*uz};pairs.push([p,p]);}
      }
      // Endpoint-to-segment junctions cover T-junctions, tiny digitizing
      // gaps, and collinear pieces without guessing an unmapped shortcut.
      for(const p of [a,b])pairs.push([p,projection(p,c,d)]);
      for(const q of [c,d])pairs.push([projection(q,a,b),q]);
      let best=null;
      for(const [p,q] of pairs){const gap=dist(p,q);if(gap<=limit&&(!best||gap<best.gap))best={seg,other,p,q,gap};}
      if(!best)continue;
      const k=seg.id+','+other.id;if(seen.has(k))continue;seen.add(k);candidates.push(best);
      if(candidates.length>=6000)break;
    }
    if(candidates.length>=6000||comparisons>20000)break;
  }
  candidates.sort((a,b)=>a.gap-b.gap);
  for(const c of candidates.slice(0,480)){
    if(!canConnect(c.p,c.q))continue;
    edge(split(c.seg,c.p),split(c.other,c.q));
  }
  const start=node({x:origin.x,z:origin.z}), finish=node({x:target.x,z:target.z});
  // A player may be between vertices. Project onto nearby segments; each
  // projected point splits a validated segment and joins both endpoints.
  const projections=[];
  for(const [sid,p] of [[start,origin],[finish,target]]) {
    const candidates=[];
    for(const ns of pathNodes)for(let i=1;i<ns.length;i++){
      const a=points[ns[i-1]],b=points[ns[i]],dx=b.x-a.x,dz=b.z-a.z,s=dx*dx+dz*dz;
      if(!s)continue;
      const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/s));
      const q={x:a.x+t*dx,z:a.z+t*dz},d=dist(p,q);
      if(d<=maxConnector)candidates.push({a:ns[i-1],b:ns[i],q,d,t});
    }
    candidates.sort((a,b)=>a.d-b.d);
    let connected=0;
    // Bound collision probes in very dense networks without blocking UI.
    for(const c of candidates.slice(0,32)){
      if(!canConnect(p,c.q))continue;
      const n=node(c.q);edge(sid,n);edge(n,c.a);edge(n,c.b);
      for(const other of projections)if(other.a===c.a&&other.b===c.b)edge(other.n,n);
      const segment=byStart.get(c.a);
      if(segment)for(const n2 of junctions.get(segment.id)||[])edge(n,n2);
      projections.push({...c,n});
      if(++connected>=6)break;
    }
    if(!connected)return null;
  }
  const d=new Float64Array(points.length).fill(Infinity),prev=new Int32Array(points.length).fill(-1);
  const h=minHeap();d[start]=0;h.push({i:start,d:0});
  for(let row;(row=h.pop());){
    if(row.d!==d[row.i])continue;
    if(row.i===finish)break;
    for(const e of edges[row.i]){const nd=row.d+e.d;if(nd<d[e.b]){d[e.b]=nd;prev[e.b]=row.i;h.push({i:e.b,d:nd});}}
  }
  if(!Number.isFinite(d[finish]))return null;
  const route=[];for(let i=finish;i>=0;i=prev[i])route.push(points[i]);
  return {points:route.reverse(),distance:d[finish]};
}
