// Harvard Bridge (Massachusetts Avenue). Stations run Boston to Cambridge.
// The 2023 MassDOT bicycle pilot replaced the second traffic lane with a
// striped buffer, flexible posts and a wide bicycle lane in each direction.
import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, SMOOT, WATER_Y } from './world.js';

export const BRIDGE_DECK = { width: 21.5, top: 0.10, endExtension: 2 };
export const BRIDGE_WALK = { distance: 8.6, width: 3.6, top: 0.22 };
export const BRIDGE_CURB = { distance: 6.75, width: 0.25, top: 0.32 };
const OUTER_RAIL = 10.45;
const LAMP_HEIGHT = 8.15;
const ARM = 3.15;

export function createHarvardBridge(survey, roads = []) {
  if (!survey) return null;
  const [ax, az] = survey.a, [bx, bz] = survey.b;
  const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
  const px = -uz, pz = ux;
  // Beyond the Cambridge abutment the measured path continues inland across
  // the landing. Keep its last stations flush with the adjoining promenade.
  const cambridgeBank = L - 24;
  function riseAt(t) {
    const f = THREE.MathUtils.clamp(t / cambridgeBank, 0, 1);
    const approach = THREE.MathUtils.clamp(Math.min(t, cambridgeBank - t) / 22, 0, 1);
    const arch = 4 * 4.55 * f * (1 - f) * approach * (2 - approach);
    // Leave headroom for the Esplanade path beneath the Boston landing.
    const crest = 14 * SMOOT - BRIDGE_DECK.endExtension;
    const landing = Math.min(1, Math.max(0, t / crest)) * (1 - THREE.MathUtils.smoothstep(t, crest, 115));
    return arch + 1.88 * landing;
  }
  const stationAt = (x, z) => (x - ax) * ux + (z - az) * uz;
  const offsetAt = (x, z) => (x - ax) * px + (z - az) * pz;
  function pointAt(t, offset, dy) {
    return { x: ax + ux * t + px * offset, y: riseAt(t) + dy, z: az + uz * t + pz * offset };
  }
  function onDeck(x, z, margin = 0) {
    const t = stationAt(x, z);
    return t >= -BRIDGE_DECK.endExtension - margin && t <= L + BRIDGE_DECK.endExtension + margin &&
      Math.abs(offsetAt(x, z)) <= BRIDGE_DECK.width / 2 + margin;
  }
  const passage = esplanadePassage(pointAt, offsetAt, stationAt);
  const storrow = storrowUnderpass(roads, offsetAt);
  return { ax, az, bx, bz, L, ux, uz, px, pz, cambridgeBank, riseAt, stationAt, offsetAt, onDeck, pointAt, passage,
    storrow,
    walkPointAt: (t, side = 1) => pointAt(t, side * BRIDGE_WALK.distance, BRIDGE_WALK.top),
    roadHeightAt: (x, z) => BRIDGE_DECK.top + riseAt(stationAt(x, z)) };
}

// Follow the actual mapped Storrow Drive segment crossing the Boston landing.
// Estimate a vertical profile that clears the deck and joins the existing
// carriageway tangentially. Leave space for the parallel Esplanade retaining wall.
function storrowUnderpass(roads, offsetAt) {
  const road = roads.find(({n,k,p}) => n === 'Storrow Drive' && k === 'motorway' && p.length === 4 &&
    offsetAt(p[0],p[1]) * offsetAt(p[2],p[3]) < 0);
  if (!road) return null;
  const [ax,az,bx,bz] = road.p, length = Math.hypot(bx-ax,bz-az);
  const tx = (bx-ax)/length, tz = (bz-az)/length;
  const a = offsetAt(ax,az), b = offsetAt(bx,bz), center = length * a/(a-b);
  const half = road.w/2 - .24, run = Math.min(92, center, length-center);
  const profile = d => .04 - 3.78 * (1 - THREE.MathUtils.smoothstep(Math.abs(d), 16, run));
  const point = (d,w,y = profile(d)) => [ax+(center+d)*tx-w*tz,y,az+(center+d)*tz+w*tx];
  const height = (x,z) => profile((x-ax)*tx + (z-az)*tz - center);
  const ring = [point(-run,-half),point(run,-half),point(run,half),point(-run,half)].flatMap(([x,,z])=>[x,z]);
  return {road, point, run, half, ring, height, roadHeightAt:height};
}

// Stations along the mapped Paul Dudley White Path in the bridge frame.
// A single outline cuts the ground, road overlays and hidden water plane.
function esplanadePassage(pointAt, offsetAt, stationAt) {
  // Level the landing at the west spur. Include its steps in this same
  // terrain cut so neither pavement nor water spans the stairwell.
  const stairs = { west: -13.8, east: -11.5, bottom: -1.3, top: .06, count: 8, tread: .36, start: 19 + 1.64 };
  const { west, east, bottom, top, count, tread, start } = stairs;
  const stations = [[-30,22.05,0.054],[-15,19.3,-1.22],[west,19,bottom],[east,19,bottom],[-11,18.82,-1.35],
    [7,17.75,-1.35],[14,16.58,-1.35],[18.7,15.35,-1.25],[25.2,13.56,0.054]];
  const edge = side => stations.map(([u,t,y]) => {
    const {x,z} = pointAt(t + side * 1.64, u, 0);
    return [x,y,z];
  });
  const left = edge(-1), right = edge(1);
  stairs.index = stations.findIndex(([u]) => u === west);
  stairs.level = i => THREE.MathUtils.lerp(bottom, top, i / count);
  stairs.point = (u, i, y) => {
    const {x,z} = pointAt(start + i * tread, u, 0);
    return [x,y,z];
  };
  const bank = right.slice();
  bank.splice(stairs.index + 1, 0, stairs.point(west, count, top), stairs.point(east, count, top));
  const ring = [...left, ...bank.reverse()].flatMap(([x,,z]) => [x,z]);
  function height(x,z) {
    const u = offsetAt(x,z);
    if (u >= west && u <= east) {
      const d = stationAt(x,z) - start;
      if (d > 0) return stairs.level(Math.min(count, Math.ceil(d / tread)));
    }
    for (let i=1; i<stations.length; i++) {
      const [a,,lo] = stations[i-1], [b,,hi] = stations[i];
      if (u <= b) return THREE.MathUtils.lerp(lo, hi, (u-a)/(b-a));
    }
    return stations.at(-1)[2];
  }
  return {left,right,ring,height,stairs};
}

// A few mapped sidewalk ways cross the river and continue along the bank.
// Draw only their approach, leaving the space below the girders open to boats.
export function outsideBridgePaths(roads, bridge) {
  if (!bridge) return roads;
  return roads.flatMap(road => {
    // The raised return ramp is modeled as a separate deck.
    if (road.b && road.k === 'cycleway' && [183.1,190.1,179.2,186.4].includes(road.p[0]) &&
        road.p[1] >= 800.8 && road.p[1] <= 836.1) return [];
    if (!road.b || !(road.n === 'Massachusetts Avenue' || road.k === 'footway')) return [road];
    const p = road.p;
    const along = [], end = bridge.L + BRIDGE_DECK.endExtension, start = -BRIDGE_DECK.endExtension;
    for (let i = 0; i < p.length; i += 2) {
      if (Math.abs(bridge.offsetAt(p[i], p[i + 1])) > 15) return [road];
      along.push(bridge.stationAt(p[i], p[i + 1]));
    }
    const pieces = [];
    for (const [limit, direction] of [[start,-1],[end,1]]) {
      let run = [];
      for (let j = 1; j < along.length; j++) {
        const a = along[j - 1], b = along[j], u = (limit - a) * direction <= 0, v = (limit - b) * direction <= 0;
        const i = (j - 1) * 2;
        if (u && !run.length) run.push(p[i], p[i + 1]);
        if (u !== v) {
          const f = (limit - a) / (b - a);
          run.push(p[i] + f * (p[i + 2] - p[i]), p[i + 1] + f * (p[i + 3] - p[i + 1]));
        }
        if (v) run.push(p[i + 2], p[i + 3]);
        if ((!v || j === along.length - 1) && run.length) {
          if (run.length >= 4) pieces.push({ ...road, p:run });
          run = [];
        }
      }
    }
    return pieces;
  });
}

const color = hex => new THREE.Color(hex);

function slab(acc, left,right,z0,z1,b0,b1,h0,h1,col) {
  const a=[left,b0,z0], b=[right,b0,z0], c=[right,h0,z0], d=[left,h0,z0];
  const e=[left,b1,z1], f=[right,b1,z1], g=[right,h1,z1], h=[left,h1,z1];
  acc.quad(d,h,g,c,col); acc.quad(b,c,g,f,col); acc.quad(a,b,f,e,col);
  acc.quad(a,e,h,d,col); acc.quad(e,f,g,h,col); acc.quad(d,c,b,a,col);
}
function tube(acc, a,b,ra,rb,col,segments=8) {
  const axis = new THREE.Vector3().subVectors(b,a).normalize();
  const u = new THREE.Vector3(1,0,0);
  if (Math.abs(axis.x)>.85) u.set(0,0,1);
  u.cross(axis).normalize();
  const v = new THREE.Vector3().crossVectors(axis,u);
  const ring = (p,r,i) => p.clone().addScaledVector(u,r*Math.cos(i*2*Math.PI/segments)).addScaledVector(v,r*Math.sin(i*2*Math.PI/segments)).toArray();
  for (let i=0;i<segments;i++) {
    const a0=ring(a,ra,i), a1=ring(a,ra,i+1), b0=ring(b,rb,i), b1=ring(b,rb,i+1);
    acc.quad(a0,a1,b1,b0,col);
    acc.tri(...b.toArray(),...b0,...b1,col); acc.tri(...a.toArray(),...a1,...a0,col);
  }
}
const vec = (x,y,z) => new THREE.Vector3(x,y,z);
const standard = opts => new THREE.MeshStandardMaterial({vertexColors:true, roughness:.85, ...opts});
function mesh(group,name,acc,mat) {
  const m = new THREE.Mesh(acc.geometry(),mat);
  m.name=name; m.receiveShadow=true; m.castShadow=true; group.add(m);
  return m;
}

function addPiers(world, acc, br, start, end) {
  const stone = color('#afa195'), graniteCap = color('#b9ad9f');
  function stoneRing(z, halfWidth, thickness) {
    return [-halfWidth+1.45,z-thickness,halfWidth-1.45,z-thickness,halfWidth-.36,z-thickness*.69,
      halfWidth,z,halfWidth-.36,z+thickness*.69,halfWidth-1.45,z+thickness,-halfWidth+1.45,z+thickness,
      -halfWidth+.36,z+thickness*.69,-halfWidth,z,-halfWidth+.36,z-thickness*.69];
  }
  // Carry the first girders down to the bank just beyond the path.
  // A granite bearing ledge projects under the lower flanges.
  const bearing = br.riseAt(start)-1.73;
  addBox(acc,0,bearing/2-.235,start-.1,21.1,bearing+.13,1.4,0,stone);
  addBox(acc,0,bearing-.085,start-.1,21.38,.17,1.54,0,graniteCap);
  slab(acc,-10.55,10.55,start-.8,start,bearing,bearing,
    br.riseAt(start-.8)-.29,br.riseAt(start)-.29,stone);
  const a = br.pointAt(start-.1,-10.3,0), b = br.pointAt(start-.1,10.3,0);
  world.addRail(a.x,a.z,b.x,b.z,-.3,br.riseAt(start)-.29,1.4);
  for (let i=1; i<25; i++) {
    const z=start+(end-start)*i/25, top=br.riseAt(z)-1.66, bottom=WATER_Y-1.6;
    // A single outer skin, with the mortar in a mipmapped texture. Stacking
    // thin layers here creates aliasing and leaks light at a grazing angle.
    const body = stoneRing(z,11.25,.98), cap = stoneRing(z,11.35,1.04);
    addWalls(acc,body,bottom,top,stone,1,i*1.77,5.3,1.84);
    addFlatPoly(acc,body,null,bottom,stone,false);
    addFlatPoly(acc,cap,[body],top,graniteCap,false);
    addWalls(acc,cap,top,top+.19,graniteCap,1,i*1.77,5.3,1.84);
    addFlatPoly(acc,cap,null,top+.19,graniteCap);
    // The rail collision primitive is a vertical capsule in plan, a good fit
    // for a long masonry pier with pointed ends.
    const a=br.pointAt(z,-10.3,0), b=br.pointAt(z,10.3,0);
    world.addRail(a.x,a.z,b.x,b.z,bottom,top+.19,1.95);
  }
}

function addRailings(world,group,br,start,end) {
  const bay=2.5, count=Math.ceil((end-start)/bay), len=(end-start)/count;
  const approach = 5, approachLength = (start+BRIDGE_DECK.endExtension)/approach;
  const frame=color('#34463e'), shade=color('#293b33'), post=color('#47594e');
  const steel=color('#a0a7a1'), support=color('#788884');
  const panel=new Acc(), curbRail=new Acc();
  // Close-set vertical iron balusters between posts, with a wider moulded cap.
  for(let j=0;j<16;j++) addBox(panel,0,.81,(j+.5)*bay/16,.029,.99,.028,0,shade);
  for(const [y,w,h] of [[.34,.07,.065],[1.19,.055,.046]]) addBox(panel,0,y,bay/2,w,h,bay,0,frame);
  tube(panel,vec(0,1.335,0),vec(0,1.335,bay),.048,.048,frame);
  addBox(panel,0,.242,0,.17,.042,.18,0,post);
  addBox(panel,0,.77,0,.105,1.09,.105,0,post); addBox(panel,0,1.335,0,.14,.09,.14,0,post);
  tube(curbRail,vec(0,.70,0),vec(0,.70,bay),.068,.068,steel);
  addBox(curbRail,0,.47,0,.105,.38,.11,0,support); addBox(curbRail,0,.335,0,.19,.035,.21,0,support);
  const inst=(acc,name) => {
    const m=new THREE.InstancedMesh(acc.geometry(),standard({metalness:.3,roughness:.56}),2*(count+approach));
    m.name=name; m.castShadow=m.receiveShadow=true; group.add(m); return m;
  };
  const outer=inst(panel,'River railings'), inner=inst(curbRail,'Galvanized curb rails');
  const m=new THREE.Matrix4(), q=new THREE.Quaternion(), axis=vec(1,0,0);
  outer.count -= 2;
  let railIndex = 0;
  for(let i=-approach;i<count;i++){
    const length = i < 0 ? approachLength : len;
    const t=start+i*length, e=t+length, a=br.riseAt(t), b=br.riseAt(e);
    q.setFromAxisAngle(axis,-Math.atan2(b-a,length));
    for(let side=0;side<2;side++) {
      const s=side ? 1:-1;
      for(const [obj,offset,top,width] of [[outer,OUTER_RAIL,1.39,.13],[inner,BRIDGE_CURB.distance,.768,.135]]) {
        if (obj === outer && s === 1 && i >= 0 && i < 2) continue; // east ramp opening
        m.compose(vec(-s*offset,a,t),q,vec(1,1,Math.hypot(length,b-a)/bay));
        obj.setMatrixAt(obj === outer ? railIndex++ : (i+approach)*2+side,m);
        const p=br.pointAt(t,s*offset,0), r=br.pointAt(e,s*offset,0);
        world.addRail(p.x,p.z,r.x,r.z,Math.min(a,b)+.2,Math.max(a,b)+top,width);
      }
    }
  }
}

function addLights(world, group, br, start, end) {
  const iron=new Acc(), lens=new Acc(), dark=color('#33433d'), trim=color('#51615a'), glass=color('#fff6de');
  world.bridgeLamps=[]; world.bridgeLampHeads=[];
  for(const s of [-1,1]) for(let t=start+8+(s>0?15*SMOOT:0);t<=end-1;t+=30*SMOOT){
    const x=s*7.23, y=br.riseAt(t)+BRIDGE_WALK.top;
    const point=(inward,up) => vec(x-s*inward,y+up,t);
    tube(iron,point(0,0),point(0,.26),.235,.205,dark);
    tube(iron,point(0,.26),point(0,.92),.181,.141,dark);
    tube(iron,point(0,.92),point(0,LAMP_HEIGHT+.09),.126,.067,dark,10);
    tube(iron,point(0,LAMP_HEIGHT+.09),point(0,LAMP_HEIGHT+.55),.055,.026,trim);
    tube(iron,point(0,LAMP_HEIGHT+.55),point(0,LAMP_HEIGHT+.69),.060,.01,dark);
    tube(iron,point(0,LAMP_HEIGHT+.06),point(ARM-.28,LAMP_HEIGHT+.06),.077,.045,dark);
    const arch=[[0,6.83],[.4,7.42],[.92,7.82],[1.57,8.02],[2.2,8.12]];
    for(let i=1;i<arch.length;i++) tube(iron,point(...arch[i-1]),point(...arch[i]),.038,.038,trim,6);
    const head=point(ARM,LAMP_HEIGHT);
    tube(iron,head.clone().add(vec(0,-.055,0)),head.clone().add(vec(0,.12,0)),.23,.16,dark,10);
    tube(lens,head.clone().add(vec(0,-.085,0)),head.clone().add(vec(0,-.055,0)),.195,.215,glass,10);
    const foot=br.pointAt(t,-x,BRIDGE_WALK.top), light=br.pointAt(t,-x+s*ARM,BRIDGE_WALK.top+LAMP_HEIGHT-.085);
    world.bridgeLamps.push([foot.x,foot.z]); world.bridgeLampHeads.push(light);
    world.addRail(foot.x-.04,foot.z,foot.x+.04,foot.z,foot.y,foot.y+LAMP_HEIGHT,.27);
  }
  mesh(group,'Roadway lamp standards',iron,standard({metalness:.32,roughness:.57}));
  world.bridgeLampMat=standard({emissive:0xffd9a5,emissiveIntensity:0});
  mesh(group,'Roadway lamp lenses',lens,world.bridgeLampMat).castShadow=false;
}

function addRoadPaint(acc,br,start,end) {
  const white=color('#e0e0d3'), yellow=color('#e3b43e'), h=BRIDGE_DECK.top+.005;
  function stripe(x0,z0,x1,z1,w,c) {
    const len=Math.hypot(x1-x0,z1-z0), dx=(z1-z0)*w/(2*len), dz=(x0-x1)*w/(2*len);
    const p=(x,z) => [x,br.riseAt(z)+h,z];
    acc.quad(p(x0-dx,z0-dz),p(x1-dx,z1-dz),p(x1+dx,z1+dz),p(x0+dx,z0+dz),c);
  }
  for(let t=start;t<end;t+=SMOOT) {
    const e=Math.min(end,t+SMOOT);
    for(const s of [-1,1]){
      stripe(.113*s,t,.113*s,e,.106,yellow);
      for(const x of [3.48,4.55]) stripe(s*x,t,s*x,e,.11,white);
    }
  }
  for(let t=start+5;t<end-3;t+=9) for(const s of [-1,1]) {
    stripe(s*3.51,t,s*4.015,t-s*.50,.15,white);
    stripe(s*4.015,t-s*.50,s*4.52,t,.15,white);
  }
  // A bicycle stencil and direction arrow in each protected lane.
  for(let t=start+19;t<end-6;t+=76) for(const s of [-1,1]) {
    const x=s*5.60, forward=-s;
    const line=(x0,z0,x1,z1,w=.066) => stripe(x+x0,t+forward*z0,x+x1,t+forward*z1,w,white);
    for(const wheely of [-.58,.58]) for(let i=0;i<16;i++) {
      const angle=i*Math.PI/8,next=(i+1)*Math.PI/8;
      line(.245*Math.cos(angle),wheely+.33*Math.sin(angle),.245*Math.cos(next),wheely+.33*Math.sin(next),.05);
    }
    for(const segment of [[0,-.57,-.22,.01],[-.22,.01,.15,.22],[.15,.22,0,-.57],[0,-.57,-.23,-.32],[-.23,-.32,-.22,.01],[.15,.22,0,.57],[.15,.22,.25,.46],[.25,.46,.18,.59]]) line(...segment);
    line(0,1.42,0,2.6,.115); line(0,2.6,.3,2.16,.11); line(0,2.6,-.3,2.16,.11);
  }
}

function buildStorrow(world) {
  const {storrow} = world.bridge;
  if (!storrow) return;
  const {point, run, half} = storrow, surface = world.groundTex.asphalt;
  const paving = new Acc(true, surface.size), masonry = new Acc(), lines = new Acc();
  const road = color('#eeeeee'), white = color('#e9e8e2'), yellow = color('#d9b13b');
  const walls = [color('#a09d92'), color('#9c988d')], iron = color('#43554f');
  for (let d=-run; d<run; d++) {
    const e = Math.min(d+1,run);
    paving.quad(point(d,-half),point(d,half),point(e,half),point(e,-half),road);
    function stripe(w, paint) {
      const raised = (t,v) => { const p=point(t,v); p[1]+=.012; return p; };
      lines.quad(raised(d,w-.065),raised(d,w+.065),raised(e,w+.065),raised(e,w-.065),paint);
    }
    for (const side of [-1,1]) {
      const w = side*half, a = point(d,w), b = point(e,w);
      const cap = d => point(d,w,.085);
      masonry.quad(a,b,cap(e),cap(d),walls[Math.floor((d+run)/5)%2]);
      world.addRail(a[0],a[2],b[0],b[2],Math.min(a[1],b[1]),.052,.09);
      stripe(side*.14,yellow);
      stripe(side*(half-.28),white);
      if ((d+run)%9 < 3) stripe(side*3.25,white);
    }
  }
  // Short steel safety rails along the exposed top of the retaining walls.
  const posts = new Set();
  for (const w of [-half, half]) for (let d=-68; d<68; d+=2) {
    const a = point(d,w,0), b = point(d+2,w,0);
    if (world.bridge.onDeck(a[0],a[2],.1) || world.bridge.onDeck(b[0],b[2],.1)) continue;
    for (const [x,,z] of [a,b]) if (!posts.has(x)) {
      addBox(masonry,x,.5,z,.075,1,.075,0,iron);
      posts.add(x);
    }
    for (const y of [.52,.97]) tube(masonry,vec(a[0],y,a[2]),vec(b[0],y,b[2]),.042,.042,iron,6);
    world.addRail(a[0],a[2],b[0],b[2],0,1,.09);
  }
  mesh(world.group,'Storrow Drive underpass',paving,standard({map:surface.map,normalMap:surface.normalMap})).castShadow=false;
  mesh(world.group,'Storrow Drive retaining walls',masonry,standard({side:THREE.DoubleSide}));
  mesh(world.group,'Storrow Drive lane markings',lines,standard({polygonOffset:true,polygonOffsetUnits:-4})).castShadow=false;
}

function buildEsplanade(world, concrete, steel) {
  const br = world.bridge, {left, right, stairs} = br.passage;
  const path = new Acc(), asphalt = color('#57595a'), stone = color('#aaa799'), iron = color('#3b514a');
  for (let i=1; i<left.length; i++) {
    const j = i-1;
    path.quad(left[j], left[i], right[i], right[j], asphalt);
    for (const edge of [left,right]) {
      if (edge === right && j === stairs.index) continue;
      const [ax,ay,az] = edge[j], [bx,by,bz] = edge[i];
      path.quad(edge[j],edge[i],[bx,.08,bz],[ax,.08,az],stone);
      // Taper to the connecting pavement at both entrances.
      world.addRail(ax,az,bx,bz,Math.min(ay,by),.05,.10);
    }
  }
  const {west, east, count, point, level: stepY} = stairs;
  const granite = color('#c1bdae'), nosing = color('#797970');
  for (let i = 0; i < count; i++) {
    const y = stepY(i+1);
    path.quad(point(west,i,stepY(i)),point(east,i,stepY(i)),point(east,i,y),point(west,i,y),stone);
    const lip = i + .04 / stairs.tread;
    path.quad(point(west,i,y),point(east,i,y),point(east,lip,y),point(west,lip,y),nosing);
    path.quad(point(west,lip,y),point(east,lip,y),point(east,i+1,y),point(west,i+1,y),granite);
    for (const u of [west,east]) path.quad(point(u,i,y),point(u,i+1,y),point(u,i+1,.08),point(u,i,.08),stone);
  }
  for (const u of [west + .08,east - .08]) {
    const handle = i => vec(...point(u,i,stepY(i)+1.04));
    tube(path,handle(0),handle(count),.036,.036,iron);
    for (const i of [0,count/2,count]) tube(path,vec(...point(u,i,stepY(i))),handle(i),.035,.035,iron);
    const a = handle(0), b = handle(count);
    world.addRail(a.x,a.z,b.x,b.z,stairs.bottom,b.y,.09);
  }
  const lining = new THREE.Mesh(path.geometry(), standard({side:THREE.DoubleSide}));
  lining.name = 'Esplanade path and retaining walls';
  lining.receiveShadow = true;
  world.group.add(lining);

  // The two legs of the switchback share the landing over the Charles.
  // The same sections drive the visible slabs and support the rider's feet.
  const start = 10, bend = 15, turn = 43, top = 46, foot = 18.8;
  const level = t => br.riseAt(t) + BRIDGE_WALK.top;
  const landing = .83, low = .075;
  const sections = [];
  function span(u,v,t,q,y,h) {
    slab(concrete,-v,-u,t,q,y-.23,h-.23,y,h,stone);
    sections.push({u,v,t,q,y,h});
  }
  span(10.72,18.7,start,bend,level(start),level(bend));
  span(15.6,18.7,bend,turn,level(bend),landing);
  span(15.6,26.5,turn,top,landing,landing);
  span(23.45,26.5,foot,turn,low,landing);
  (world.extraGround ??= []).push((x,z)=>{
    const u = br.offsetAt(x,z), t = br.stationAt(x,z);
    if(u<10.7 || u>26.52 || t<start-.01 || t>top+.01) return null;
    for(const s of sections) if (u>=s.u-.01 && u<=s.v+.01 && t>=s.t-.01 && t<=s.q+.01)
      return THREE.MathUtils.lerp(s.y,s.h,(t-s.t)/(s.q-s.t));
    return null;
  });
  function rail(u,t,y,v,q,h) {
    const a = br.pointAt(t,u,0), b = br.pointAt(q,v,0);
    world.addRail(a.x,a.z,b.x,b.z,Math.min(y,h),Math.max(y,h)+1.14,.09);
    const n = Math.ceil(Math.hypot(v-u,q-t)/1.8);
    for(let i=0; i<=n; i++) {
      const f = i/n;
      addBox(steel,-THREE.MathUtils.lerp(u,v,f),THREE.MathUtils.lerp(y,h,f)+.55,
        THREE.MathUtils.lerp(t,q,f),.068,1.1,.068,0,iron);
    }
    for(const dy of [.19,.64,1.1]) tube(steel,vec(-u,y+dy,t),vec(-v,h+dy,q),.037,.037,iron,6);
  }
  rail(10.45,start,level(start),18.7,start,level(start));
  rail(18.7,start,level(start),18.7,bend,level(bend));
  rail(10.45,bend,level(bend),15.6,bend,level(bend));
  for(const u of [15.6,18.7]) rail(u,bend,level(bend),u,turn,landing);
  for(const u of [15.6,26.5]) rail(u,turn,landing,u,top,landing);
  rail(15.6,top,landing,26.5,top,landing);
  rail(18.7,turn,landing,23.45,turn,landing);
  for(const u of [23.45,26.5]) rail(u,foot,low,u,turn,landing);
  for (const t of [24,34,44.5]) for(const u of [17.15,24.98]) {
    const h = t>=turn ? landing : u<20 ? THREE.MathUtils.lerp(level(bend),landing,(t-bend)/(turn-bend)) :
      THREE.MathUtils.lerp(low,landing,(t-foot)/(turn-foot));
    addBox(concrete,-u,(h-3)/2,t,.68,h+3,.68,0,stone);
    const {x,z} = br.pointAt(t,u,0);
    world.addPost(x,z,-3,h-.12,.37);
  }
}

function aggregateTexture(masonry = false) {
  const size = masonry ? 256 : 128, bytes = new Uint8Array(size * size * 4);
  let seed = 31051;
  for (let i = 0; i < bytes.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const noise = seed / 4294967296;
    let tone = 240 + 13 * noise - (noise < .07 ? 19 : 0);
    if (masonry) {
      const x = (i / 4) % size, y = Math.floor(i / (4 * size));
      const course = Math.floor(y / 64);
      const blockX = (x + [19, 52, 4, 35][course]) % size;
      const block = Math.floor(blockX / 64);
      const shade = [8, 16, 3, 11, 5, 12, 4][(course * 4 + block) % 7];
      tone = (y % 64 < 2 || blockX % 64 < 1.5 ? 192 : 224 + shade) + 17 * noise;
    }
    const value = Math.round(tone);
    bytes.set([value, value, value, 255], i);
  }
  const texture = new THREE.DataTexture(bytes, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter; texture.needsUpdate = true;
  return texture;
}

export function buildHarvardBridge(world) {
  const br=world.bridge;
  const group=new THREE.Group(); group.name='Harvard Bridge';
  group.position.set(br.ax,0,br.az); group.rotation.y=Math.atan2(br.ux,br.uz);
  world.group.add(group);
  const asphalt=new Acc(true,world.groundTex.asphalt.size), concrete=new Acc(true,1.6), steel=new Acc(), piers=new Acc(true,5.3), paint=new Acc(), bollards=new Acc();
  const aggregate=['#bcb9ac','#bfbcb0','#bdbbad','#c1bdb2','#bdb9af'].map(color);
  const joint=color('#8d8b80'), fascia=color('#a5a599'), curb=color('#a39c89'), asphaltColor=color('#f0f0ed');
  const beam=color('#414b40'), flange=color('#526052'), end=br.L+BRIDGE_DECK.endExtension, start=-BRIDGE_DECK.endExtension;
  const railStart=10, railEnd=br.cambridgeBank;
  for(let t=start;t<end;t+=SMOOT) {
    const e=Math.min(t+SMOOT,end), a=br.riseAt(t),b=br.riseAt(e);
    slab(concrete,-10.75,10.75,t,e,a-.29,b-.29,a+.06,b+.06,fascia);
    slab(asphalt,-6.65,6.65,t,e,a+.061,b+.061,a+BRIDGE_DECK.top,b+BRIDGE_DECK.top,asphaltColor);
    for(const s of [-1,1]){
      const l=s>0?6.8:-10.72, r=s>0?10.72:-6.8;
      const notch=Math.min(.012,(e-t)*.25);
      slab(concrete,l,r,t,e,a+.061,b+.061,a+BRIDGE_WALK.top-.008,b+BRIDGE_WALK.top-.008,joint);
      const ca=br.riseAt(t+notch), cb=br.riseAt(e-notch);
      slab(concrete,l,r,t+notch,e-notch,ca+BRIDGE_WALK.top-.008,cb+BRIDGE_WALK.top-.008,ca+BRIDGE_WALK.top,cb+BRIDGE_WALK.top,aggregate[(Math.round((t-start)/SMOOT)*3+(s+1))%aggregate.length]);
      const center=s*BRIDGE_CURB.distance;
      slab(concrete,center-.125,center+.125,t,e,a+.061,b+.061,a+BRIDGE_CURB.top,b+BRIDGE_CURB.top,curb);
    }
  }
  const spanStart=22, spanEnd=railEnd, span=(spanEnd-spanStart)/25;
  for(let i=0;i<25;i++) {
    const depth=u=>.68+.98*Math.pow(Math.abs(u*2-1),2.15);
    for(let j=0;j<8;j++){
      const u=j/8,v=(j+1)/8, t=spanStart+span*(i+u),e=spanStart+span*(i+v);
      const a=br.riseAt(t), b=br.riseAt(e), lowA=a-depth(u),lowB=b-depth(v);
      for(const x of [-9.85,-3.3,3.3,9.85]){
        slab(steel,x-.09,x+.09,t,e,lowA,lowB,a-.29,b-.29,beam);
        slab(steel,x-.25,x+.25,t,e,lowA-.07,lowB-.07,lowA,lowB,flange);
      }
      if(j%2===0) addBox(steel,0,(a+lowA-.29)/2,t,19.85,a-.29-lowA,.19,0,beam);
    }
  }
  addPiers(world,piers,br,spanStart,spanEnd);
  buildStorrow(world);
  buildEsplanade(world,concrete,steel);
  addRoadPaint(paint,br,start,end);
  for(let t=railStart+9; t<railEnd-3;t+=9) for(const s of [-1,1]) {
    const y=br.riseAt(t)+BRIDGE_DECK.top, x=s*4.05;
    tube(bollards,vec(x,y,t),vec(x,y+.055,t),.131,.11,color('#d1d1c4'));
    tube(bollards,vec(x,y+.055,t),vec(x,y+.78,t),.045,.035,color('#dadbd4'));
    for(const h of [.51,.65]) tube(bollards,vec(x,y+h,t),vec(x,y+h+.037,t),.045,.045,color('#a1aaa8'));
  }
  const surface=world.groundTex.asphalt;
  mesh(group,'Asphalt carriageway',asphalt,standard({map:surface.map,normalMap:surface.normalMap,roughness:.96})).castShadow=false;
  mesh(group,'Concrete sidewalk panels and granite curbs',concrete,standard({map:aggregateTexture()}));
  mesh(group,'Haunched plate girders',steel,standard({metalness:.24}));
  mesh(group,'Charles River masonry piers',piers,standard({map:aggregateTexture(true)}));
  mesh(group,'Lane stripes and bicycle stencils',paint,standard({polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})).castShadow=false;
  mesh(group,'Bicycle lane delineators',bollards,standard());
  addRailings(world,group,br,railStart,railEnd);
  addLights(world,group,br,railStart,railEnd);
}
