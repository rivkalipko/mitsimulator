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
  const splits=new Map();
  for(const j of paths.routeJoins||[]){
    const ns=pathNodes[j.seg.pi],raw=pathNodes[j.pi];
    if(!ns?.length||!raw?.length)continue;
    const a=ns[j.seg.i/2-1],b=ns[j.seg.i/2],r=raw[j.end?raw.length-1:0];
    if(a===undefined||b===undefined||r===undefined)continue;
    const n=node(j.q);edge(n,a);edge(n,b);edge(n,r);
    const key=a+','+b,others=splits.get(key)||[];
    for(const other of others)edge(other,n);others.push(n);splits.set(key,others);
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
      for(const split of splits.get(c.a+','+c.b)||[])edge(split,n);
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

// Add only omitted mapped short ways to a query-local graph. Existing
// crowd paths and links remain immutable; steps qualify only through the
// same simulator grade/collision sampler supplied by the map caller.
export function addShortMappedWalks(paths, roads, origin, target, validate) {
  if(!Array.isArray(paths)||!Array.isArray(roads)||!finite(origin)||!finite(target))return paths;
  const near=55, x0=Math.min(origin.x,target.x)-near,x1=Math.max(origin.x,target.x)+near;
  const z0=Math.min(origin.z,target.z)-near,z1=Math.max(origin.z,target.z)+near;
  const inBox=p=>p.x>=x0&&p.x<=x1&&p.z>=z0&&p.z<=z1;
  const candidates=[];
  for(const r of roads){
    if(!['footway','pedestrian','path','steps'].includes(r.k)||!r.p||r.p.length<4)continue;
    const ns=[];let len=0;
    for(let i=0;i<r.p.length;i+=2){
      const pt={x:r.p[i],z:r.p[i+1]};if(!finite(pt)){ns.length=0;break;}
      if(ns.length)len+=dist(ns.at(-1),pt);ns.push(pt);
    }
    if(!ns.length||!Number.isFinite(len)||(r.k!=='steps'&&len>12)||len>30)continue;
    if(!ns.some(inBox))continue;
    const score=Math.min(...ns.map(p=>Math.min(dist(p,origin),dist(p,target))));
    candidates.push({ns,score});
  }
  candidates.sort((a,b)=>a.score-b.score);
  // 300 m of raw mapped geometry at most; bound actual sampler calls.
  let budget=300;
  const out=paths.map(p=>({p:p.p,links:p.links?.map(a=>a.map(v=>[...v]))||[[],[]]}));
  const rawIndex=out.length;
  for(const {ns} of candidates.slice(0,100)) {
    for(let i=1;i<ns.length;i++){
      const a=ns[i-1],b=ns[i],length=dist(a,b);
      if(length<=.01||length>budget)continue;
      budget-=length;
      if(validate(a,b))out.push({p:[a.x,a.z,b.x,b.z],links:[[],[]]});
    }
  }
  if(out.length===rawIndex)return paths;
  // Route-only projected interior junctions; original path indices and
  // coordinate arrays remain stable.
  // Near joins must be tested. Cap at 120 local projected connections.
  const cells=new Map(), cell=8;
  const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
  
  for(let pi=0;pi<out.length;pi++){
    const p=out[pi].p;
    for(let i=2;i<p.length;i+=2){
      const a={x:p[i-2],z:p[i-1]},b={x:p[i],z:p[i+1]};
      if(Math.max(a.x,b.x)<x0||Math.min(a.x,b.x)>x1||Math.max(a.z,b.z)<z0||Math.min(a.z,b.z)>z1)continue;
      const seg={pi,i,a,b};
      for(let x=Math.floor((Math.min(a.x,b.x)-1)/cell);x<=Math.floor((Math.max(a.x,b.x)+1)/cell);x++)
        for(let z=Math.floor((Math.min(a.z,b.z)-1)/cell);z<=Math.floor((Math.max(a.z,b.z)+1)/cell);z++){
          const k=x+','+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(seg);
        }
    }
  }
  const links=[];let checked=0;
  const da=(a,b)=>a.x*b.x+a.z*b.z;
  for(let pi=rawIndex;pi<out.length&&checked<120;pi++)for(let end=0;end<2&&checked<120;end++){
    const p=out[pi].p,q={x:p[end*2],z:p[end*2+1]},near=[];
    for(const seg of cells.get(key(q.x,q.z))||[]){
      if(seg.pi===pi)continue;
      const u={x:seg.b.x-seg.a.x,z:seg.b.z-seg.a.z};
      const length2=da(u,u);if(!length2)continue;
      const t=Math.max(0,Math.min(1,da({x:q.x-seg.a.x,z:q.z-seg.a.z},u)/length2));
      const projected={x:seg.a.x+t*u.x,z:seg.a.z+t*u.z},gap=dist(q,projected);
      if(gap<=1)near.push({seg,projected,t,gap});
    }
    near.sort((a,b)=>a.gap-b.gap);
    for(const c of near.slice(0,6)){
      if(++checked>120)break;
      if(!validate(q,c.projected))continue;
      // Add a bridge segment at the junction. Exact zero-length joins use
      // explicit link; interior coordinates are handled in preview graph.
      links.push({pi,end,seg:c.seg,t:c.t,q:c.projected,gap:c.gap});
    }
  }
  // These attachments refer to original coordinate-array offsets, so do
  // not insert nodes into crowd arrays or mutate the preserved path graph.
  out.routeJoins=links;
  return out;
}
