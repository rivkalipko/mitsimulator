// West Campus. Home plates, foul lines and pitch axes registered against
// MassGIS spring 2025 imagery. All lengths below are in metres.
import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addRibbon } from './world.js';
import { SITE_FENCE_LINES } from './site-fence-data.js';
import { fieldPaint } from './field-paint.js';
import { soccerGoalLayout, soccerGoalNet } from './soccer-goals.js';
import { volleyballLayout, volleyballNet } from './sand-volleyball.js';

const chalk = new THREE.Color('#f1eee2'), clay = new THREE.Color('#b57653');
const paintY = .054;
function frame(x, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return ([u, v]) => [x + u * c + v * s, z - u * s + v * c];
}

function arc(x, z, r, start = 0, end = 2 * Math.PI) {
  const n = Math.ceil((end - start) * 12);
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = start + (end - start) * i / n;
    return [x + r * Math.cos(a), z + r * Math.sin(a)];
  });
}

// The smaller OSM polygons stop at the inside of the warning tracks.
// Trace the surveyed outfield walls, skipping the return around the dugout.
export function fieldBoundary({ s, p }) {
  if (s !== 'baseball' || p[0] < -700 || p[0] > -520 || p[1] < 200 || p[1] > 290) return p;
  if (p[0] < -630) {
    const fence = SITE_FENCE_LINES.find(f => f.id === 12853).path;
    return [...p.slice(0, 8), ...fence.slice(0, -4).reverse().flat()];
  }
  const fence = SITE_FENCE_LINES.find(f => f.id === 3898).path;
  return [-583, 201.5, -574, 203, -566, 211, -550, 232, -538, 255, ...fence.slice().reverse().flat()];
}

function diamond(group, world, path, softball, dirt, bases) {
  const yaw = softball ? -.18 : -.193;
  const at = softball ? frame(-677.8, 274.6, yaw) : frame(-578.0, 216.0, yaw);
  const paint = new Acc(), half = Math.SQRT1_2 * (softball ? 18.29 : 27.43);
  const mound = softball ? 13.1 : 18.44;
  const track = softball ? 2.4 : 3.2;
  addRibbon(dirt, [...path, ...path.slice(0, 2)], track, .039, new THREE.Color('#98684e'), -track / 2);
  // The arc of the skinned infield is centred near the pitcher's plate.
  const r = softball ? 18.3 : 29, theta = Math.asin(mound / (Math.SQRT2 * r));
  const skin = arc(0, mound, r, Math.PI / 4 - theta, .75 * Math.PI + theta);
  const hole = [[0, 2.5], [-half + 2.5, half], [0, half * 2 - 2.5], [half - 2.5, half]];
  addFlatPoly(dirt, [[0, 0], ...skin].flatMap(at), softball ? null : [hole.flatMap(at)], .042, clay);
  const disk = (v, radius) => addFlatPoly(dirt, arc(0, v, radius).slice(1).flatMap(at), null, .044, clay);
  disk(0, softball ? 3.1 : 4.2);
  if (softball) addRibbon(paint, arc(0, mound, 2.44).flatMap(at), .09, paintY, chalk);
  else disk(mound, 2.75);
  for (const sign of [-1, 1]) {
    const end = (softball ? 61 : 94) * Math.SQRT1_2;
    addRibbon(paint, [[0, 0], [sign * end, end]].flatMap(at), .12, paintY, chalk);
    if (!softball) addRibbon(dirt, [[0, 0], [sign * half, half]].flatMap(at), 2.4, .043, clay);
    const x = sign * .32;
    addRibbon(paint, [[x, -.93], [x + sign * 1.2, -.93], [x + sign * 1.2, .93],
      [x, .93], [x, -.93]].flatMap(at), .068, paintY, chalk);
  }
  addFlatPoly(paint, [[0, 0], [-.22, .22], [-.22, .44], [.22, .44], [.22, .22]].flatMap(at), null, paintY, chalk);
  for (const base of [[half - .24, half], [-half + .24, half], [0, 2 * half]]) {
    const [x, z] = at(base);
    addBox(bases, x, .094, z, .42, .10, .42, yaw + Math.PI / 4, chalk);
  }
  const [x, z] = at([0, mound]);
  addBox(bases, x, .063, z, .61, .04, .15, yaw, chalk);
  fieldPaint(group, paint, softball ? 'Briggs Field softball' : 'O’Brien Field baseball', world.quality, yaw);
}

function pitch(group, world, p, hockey, goalFrame, netVertices) {
  const first = Math.hypot(p[2] - p[0], p[3] - p[1]), last = Math.hypot(p[6] - p[0], p[7] - p[1]);
  const end = first > last ? 2 : 6;
  const dx = p[end] - p[0], dz = p[end + 1] - p[1];
  const yaw = Math.atan2(-dz, dx);
  const at = frame((p[0] + p[4]) / 2, (p[1] + p[5]) / 2, yaw);
  const a = hockey ? 45.7 : Math.hypot(dx, dz) / 2 - 1;
  const b = hockey ? 27.5 : Math.min(first, last) / 2 - 1;
  const paint = new Acc(), white = hockey ? chalk : new THREE.Color('#cbceb5');
  const line = (points, width = .105, color = white) => addRibbon(paint, points.flatMap(at), width, paintY, color);
  line([[-a, -b], [a, -b], [a, b], [-a, b], [-a, -b]]);
  line([[0, -b], [0, b]]);
  if (hockey) {
    // Block lettering faces the spectator side of Jack Barry Field.
    const letters = [[[6, -1], [6, 1], [4, -.25], [2, 1], [2, -1]], [[.6, 1], [.6, -1]],
      [[-.8, 1], [-6, 1]], [[-3.4, 1], [-3.4, -1]]];
    for (const stroke of letters) line(stroke, 1.12);
    for (const stroke of letters) line(stroke, .8, new THREE.Color('#ab4146'));
  } else line(arc(0, 0, 9.15));
  for (const sign of [-1, 1]) {
    const side = points => points.map(([u, v]) => [sign * (a - u), v]);
    if (hockey) {
      line([[sign * 22.8, -b], [sign * 22.8, b]]);
      line(side([...arc(0, -1.83, 14.63, -Math.PI / 2, 0), ...arc(0, 1.83, 14.63, 0, Math.PI / 2)]));
    } else {
      for (const [d, w] of [[16.5, 20.16], [5.5, 9.16]]) line(side([[0, -w], [d, -w], [d, w], [0, w]]));
      line(side(arc(11, 0, 9.15, -.925, .925)));
    }
    line(side([[hockey ? 6.4 : 11, -.10], [hockey ? 6.4 : 11, .10]]), .2);
  }
  fieldPaint(group, paint, hockey ? 'Jack Barry Field' : 'Briggs practice pitch', world.quality, yaw);
  if (!hockey) for (const goal of soccerGoalLayout(a,b)) {
    const {u,rear,half,height,tube}=goal, d=rear-u;
    const whiteFrame = new THREE.Color('#eeede5');
    const frameBox=(x,v,y,sx,sy,sz)=>{
      const [wx,wz]=at([x,v]);
      addBox(goalFrame,wx,y+.04,wz,sx,sy,sz,yaw,whiteFrame);
    };
    // Nominal clear goal opening is the regulation size. The front posts
    // sit outside the opening and the crossbar spans their outer edges.
    for(const sign of [-1,1]){
      const v=sign*(half+tube/2);
      frameBox(u,v,height/2,tube,height,tube);
      // The ground chassis is shallow and only outside the front mouth.
      frameBox(u+d/2,v,tube/2,Math.abs(d),tube,tube);
      const [wx,wz]=at([u,v]);
      world.addPost(wx,wz,.04,height+.04,tube/2);
    }
    frameBox(u,0,height+tube/2,tube,tube,2*(half+tube));
    frameBox(rear,0,tube/2,tube,tube,2*(half+tube));
    for(const [nu,y,nv] of soccerGoalNet(goal,world.quality)){
      const [wx,wz]=at([nu,nv]);
      netVertices.push(wx,y+.04,wz);
    }
  }
}

// The exact sand footprint is from the map; the regulation-style net and court
// lines are a representative arrangement, not surveyed post-renovation hardware.
function sandCourt(world, layout, paint, frame, net) {
  const {at,yaw,posts,height}=layout;
  addRibbon(paint,layout.lines,.05,.053,new THREE.Color('#57585d'));
  const poleColor=new THREE.Color('#9a9da0'), bandColor=new THREE.Color('#ece9df');
  for(const s of [-1,1]){
    const [x,z]=at(0,posts*s);
    addBox(frame,x,(height+.16)/2+.035,z,.095,height+.16,.095,yaw,poleColor);
    world.addPost(x,z,.035,height+.195,.048);
  }
  const [x,z]=at(0,0);
  addBox(frame,x,height+.035,z,.035,.065,posts*2,yaw,bandColor);
  for(let i=0,vs=volleyballNet(layout,world.quality);i<vs.length;i+=3)
    net.push(vs[i],vs[i+1]+.035,vs[i+2]);
}

export function buildAthleticFields(world) {
  const group = new THREE.Group(), dirt = new Acc(true, 3), bases = new Acc(), goalFrame = new Acc(), netVertices=[], volleyballVertices=[];
  group.name = 'Campus playing fields';
  for (const { p, s, sf } of world.data.P) {
    if(s==='volleyball' && sf==='sand' && p[0]>280 && p[0]<315 && p[1]>-120 && p[1]<-90){
      const layout=volleyballLayout(p); if(layout) sandCourt(world,layout,bases,goalFrame,volleyballVertices);
    }
    if (s === 'baseball' && p[0] < -520 && p[0] > -700 && p[1] > 200 && p[1] < 290) {
      diamond(group, world, fieldBoundary({ s, p }), p[0] < -630, dirt, bases);
    }
    if (s === 'soccer' && p.length === 8 && p[0] < -400 && p[0] > -820 && p[1] > 215 && p[1] < 440) {
      pitch(group, world, p, sf === 'artificial_turf', goalFrame, netVertices);
    }
  }
  for (const acc of [dirt, bases]) {
    if (acc.empty) continue;
    const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 1, polygonOffset: acc === dirt, polygonOffsetUnits: -7,
      normalMap: acc === dirt ? world.groundTex.asphalt.normalMap : null, normalScale: new THREE.Vector2(.24, .24),
    }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if(!goalFrame.empty){
    const mesh=new THREE.Mesh(goalFrame.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.12}));
    mesh.name='Campus goal and volleyball frames';
    mesh.receiveShadow=true; group.add(mesh);
  }
  if(netVertices.length){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(netVertices,3));
    const nets=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:'#e0e0d7',transparent:true,opacity:.66,depthWrite:false}));
    nets.name='Briggs soccer goal netting';
    group.add(nets);
  }
  if(volleyballVertices.length){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(volleyballVertices,3));
    const net=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:'#54595a',transparent:true,opacity:.62,depthWrite:false}));
    net.name='East Campus sand volleyball net';
    group.add(net);
  }
  world.group.add(group);
}
