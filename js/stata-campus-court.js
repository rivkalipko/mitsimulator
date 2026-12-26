import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, hash1 } from './world.js';

const color = value => new THREE.Color(value);

// Cambridge's surveyed faces distinguish the brick Dreyfoos wing and terrace
// walls from the two drum courses of the yellow Kiva and the bright-metal Nose.
const finishes = {
  childcare: [28],
  brick: [145, 146, 147, 148, 149, 150, 151, 152, 234, 235, 236, 237, 238, 239, 240, 241,
    279, 280, 281, 282, 284, 287, 355, 356, 363, 385, 386, 387, 388,
    413, 414, 415, 416, 417, 418, 419, 420, 421, 422, 423, 443, 444, 445, 446, 447, 467],
  glass: [464, 465],
  plain: [156, 157, 158, 159, 285, 286],
  silver: [180, 181, 182, 183, 344, 345, 347, 348, 349, 350, 352, 353, 364, 365, 366, 367,
    309, 310, 311, 312, 314, 315, 316, 317, 325, 327, 389, 390, 391, 392, 393, 394, 395, 487, 488, 489, 490, 491, 492, 493, 494, 495, 496, 497, 498, 499, 500],
  kiva: [168, 169, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179,
    368, 369, 370, 371, 372, 373, 374, 375, 376, 377, 378, 379],
};
const byPlane = new Map(Object.entries(finishes).flatMap(([finish, faces]) => faces.map(face => [face, finish])));
export const stataCourtWallFinish = plane => byPlane.get(plane);
export const stataCourtRoofTints = {
  yellow: color('#d9b841'),
  steel: color('#a7b8bd'),
  terrace: color('#a58d73'),
};
export function stataCourtRoofFinish(triangle, y, x, z) {
  if (triangle >= 1523 && triangle < 1555) return stataCourtRoofTints.terrace;
  if ((triangle >= 1261 && triangle <= 1270) || (triangle >= 1582 && triangle <= 1591)) return stataCourtRoofTints.yellow;
  if (y > 12 && y < 16.5 && x > 128.5 && x < 151.2 && z > -216.9 && z < -191.7) return stataCourtRoofTints.steel;
  return null;
}

// The outside fence follows Cambridge wall 6963. Its south and west arcs
// enclose the observed wood-chip play pads without using any of the public walk.
const courtEdge = [[89.92,-180.71],[90.28,-179.38],[89.74,-177.13],[89.46,-175.71],
  [89.35,-174.06],[89.33,-171.36],[89.63,-168.68],[90.05,-166.70],[90.90,-164.24],
  [92.13,-161.69],[94.59,-157.36],[97.97,-152.07],[101.08,-148.12],[106.72,-150.71],
  [113.38,-153.65],[120.20,-156.75],[119.83,-162.02],[119.32,-167.92],[118.70,-172.88]];
const courtOutline = [...courtEdge.flat(), 110.1,-172.35, 109.1,-180.96, 105.36,-181.09];
const primaryPlay = [95.0,-179.02,100.73,-179.20,103.42,-176.7,103.65,-171.16,100.1,-167.48,
  97.20,-168.30,94.65,-169.86,93.82,-174.50];
const roundPad = (x,z,rx,rz) => Array.from({length:24},(_,i) => {
  const a = i * Math.PI / 12;
  return [x + Math.cos(a) * rx, z + Math.sin(a) * rz];
}).flat();
const spinner = roundPad(112.15,-161.33,2.92,3.30);
const spinnerBorder = roundPad(112.15,-161.33,4.25,4.95);
const track = [93.98,-176.8,94.76,-174.1,98.64,-172.13,103.4,-170.17,106.33,-168.12,109.37,-165.2,
  110.4,-162.7,109.30,-160.93,107.34,-163.92,104.89,-166.43,102.28,-168.43,97.68,-170.32,93.07,-173.40,92.8,-175.8];
const courtLevel = .29;
const playLevel = .31;
const rubberLevel = .327;
const stairStart = [126.27,-157.06], stairFinish = [124.91,-176.03];
const stairFrame = edgeBetween(stairStart,stairFinish);
export const comptonStairHalfWidth = 1.79;
const landingEnd = 21.06, landingLevel = 5.88;
export const comptonSoffit = 9.19;
const stairOpening = (x,z) => {
  const dx=x-stairStart[0], dz=z-stairStart[1];
  return [dx*stairFrame.nz-dz*stairFrame.nx, dx*stairFrame.nx+dz*stairFrame.nz];
};
export function withinStataComptonStairs(x,y,z) {
  if (y < 4.17 || y > 9.24 || x < 122.5 || x > 128 || z < -178.5 || z > -166.3) return false;
  const [forward,side] = stairOpening(x,z);
  return forward >= 10.5 && forward <= landingEnd && Math.abs(side) <= comptonStairHalfWidth;
}
export function cutStataComptonStairs(vertices) {
  if (vertices.every(p=>p.y < 4.17) || vertices.every(p=>p.y > 9.24) ||
      vertices.every(p=>p.x < 122.5) || vertices.every(p=>p.x > 128) ||
      vertices.every(p=>p.z < -178.5) || vertices.every(p=>p.z > -166.3)) return [vertices];
  let inside = vertices;
  const result=[];
  const along=p=>stairOpening(p.x,p.z)[0], across=p=>stairOpening(p.x,p.z)[1];
  for (const f of [p=>along(p)-10.5,p=>landingEnd-along(p),p=>across(p)+comptonStairHalfWidth,p=>comptonStairHalfWidth-across(p),p=>p.y-4.17,p=>9.24-p.y]) {
    const keep=[], drop=[];
    for (let i=0;i<inside.length;i++) {
      const a=inside[i], b=inside[(i+1)%inside.length], da=f(a), db=f(b);
      if (da >= 0) keep.push(a);
      if (da <= 0) drop.push(a);
      if (da*db < 0) {
        const p=a.clone().lerp(b,da/(da-db));
        keep.push(p); drop.push(p);
      }
    }
    if (drop.length >= 3) result.push(drop);
    inside=keep;
    if (inside.length < 3) break;
  }
  return result;
}

const entranceLanding = [132.85,-175.7,135.66,-177.6,139.24,-177.06,138.20,-171.55,135.63,-169.62,133.65,-170.33];

export function registerStataCampusCourt(site) {
  site.add(courtOutline, courtLevel, 'garden', [primaryPlay, spinnerBorder]);
  site.add(primaryPlay, playLevel, 'mulch');
  site.add(spinner, playLevel, 'mulch');
  site.add(spinnerBorder, rubberLevel, 'deck', [spinner]);
  site.add(track, rubberLevel + .004, 'deck');
  site.add(entranceLanding, .13, 'plaza');
  const w = comptonStairHalfWidth, end = landingEnd / stairFrame.length;
  const topLanding = [[1,-w],[end,-w],[end,w],[1,w]].flatMap(([along, side]) => {
    const [x,,z] = stairFrame.at(along,0,side);
    return [x,z];
  });
  site.add(topLanding, landingLevel, 'plaza');
}

function edgeBetween(a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx,dz);
  return { length, yaw: Math.atan2(-dz, dx), nx: -dz / length, nz: dx / length,
    at: (t,y,off = 0) => [a[0] + dx * t - off * dz / length, y, a[1] + dz * t + off * dx / length] };
}

function glazedFace(trim, glazing, a, b, base, top, count, doors = []) {
  const {yaw,length,at} = edgeBetween(a,b);
  const frame = color('#87948e'), dark = color('#4a5653');
  const bay = length / count;
  const fit = (acc,t,y,off,w,h,d,tint) => addBox(acc,...at(t,y,off),w,h,d,yaw,tint);
  for (let i = 0; i < count; i++) {
    const t = (i + .5) / count;
    const pane = color('#365256').lerp(color('#718785'),hash1(i * 7.9 + length) * .42);
    const door = doors.includes(i);
    const mid = door ? base + 2.18 : base + 2.10;
    fit(glazing,t,(base+mid)/2,.028,bay-.055,mid-base,.043,pane);
    fit(glazing,t,(mid+top)/2,.022,bay-.055,top-mid,.04,pane.clone().multiplyScalar(.84));
    fit(trim,t,mid,.058,bay,.048,.058,door ? frame : dark);
    if (door) {
      fit(trim,t,base+1.02,.091,bay*.64,.045,.07,frame);
      fit(trim,t,base+.115,.067,bay-.067,.19,.064,dark);
    }
  }
  for (let i=0;i<=count;i++) fit(trim,i/count,(base+top)/2,.055,.047,top-base,.091,frame);
  for (const y of [base,top]) fit(trim,.5,y,.059,length+.06,.062,.085,frame);
}

function addBeam(acc, a, b, width, tint) {
  const start = new THREE.Vector3(...a);
  const diff = new THREE.Vector3(...b).sub(start);
  const length = diff.length();
  if (length < .018) return;
  const axis = diff.normalize();
  const side = new THREE.Vector3(0,1,0).cross(axis);
  if (side.lengthSq() < .001) side.set(1,0,0);
  side.normalize().multiplyScalar(width / 2);
  const lift = axis.clone().cross(side);
  const corners = (p) => [p.clone().sub(side).sub(lift),p.clone().add(side).sub(lift),
    p.clone().add(side).add(lift),p.clone().sub(side).add(lift)].map(v => v.toArray());
  const lo = corners(start), hi = corners(new THREE.Vector3(...b));
  for (let i=0;i<4;i++) {
    const j=(i+1)%4;
    acc.quad(lo[j],lo[i],hi[i],hi[j],tint);
  }
}

// Finish the opening cut through the two stepped brick walls. The surveyed
// planes meet the stair at about 12.9 and 16.35 m. The collision recess
// continues to 21.06 m, so the doors belong at its back, clear of the stairs.
function buildComptonStairEntry(trim, glass) {
  const w = comptonStairHalfWidth, end = landingEnd, soffit = comptonSoffit;
  const at = (d,y,side) => stairFrame.at(d/stairFrame.length, y, side);
  const block = (d0,d1,y0,y1,side,depth,tint) => {
    addBox(trim, ...at((d0+d1)/2,(y0+y1)/2,side), d1-d0,y1-y0,depth,stairFrame.yaw,tint);
  };
  const concrete = color('#a69d8d'), stone = color('#c3bbaa'), frame = color('#72807f');
  const panel = color('#91a09e'), seam = color('#485554');
  for (const side of [-1,1]) {
    const base = 12.89 + side*.045, entry = 16.34 + side*.045;
    block(base,end,4.17,5.68,side*w,.085,concrete);
    block(base,entry+.05,5.61,5.72,side*w,.15,stone);
    block(entry,end,5.67,9.24,side*w,.092,seam);
    const bay = (end-entry)/4;
    for (let j=0; j<4; j++) {
      block(entry+j*bay+.009,entry+(j+1)*bay-.009,5.68,soffit,side*(w-.048),.028,panel);
    }
    block(entry-.045,entry+.05,5.68,9.26,side*w,.18,frame);
    block(entry,end,5.72,5.98,side*(w-.05),.048,frame);
  }
  // The solid section resumes at 9.24 m. Keep the ceiling just below it.
  block(16.30,end,soffit,9.24,0,2*w,stone);
  block(16.27,16.40,soffit-.12,9.25,0,2*w+.08,frame);
  for (const d of [17.1,18.6,20.1]) block(d,d+.035,soffit-.015,soffit+.01,0,2*w-.10,seam);
  const point = side => { const [x,,z]=at(end,0,side); return [x,z]; };
  block(end,end+.07,landingLevel,9.24,0,2*w,seam);
  glazedFace(trim,glass,point(-w),point(w),landingLevel,soffit,4,[1,2]);
  const ring = [[16.30,-w],[end,-w],[end,w],[16.30,w]].flatMap(([d,s]) => {
    const [x,,z] = at(d,soffit,s);
    return [x,z];
  });
  return { ring, base:soffit, top:9.24 };
}

function buildCampusEntrance(acc, glass, canopy) {
  // Compton entrance follows the return next to the Alumni Pool. The steel
  // sash, recessed doorway, and sloping awning are visible in the campus views.
  const a = [135.78,-177.583], b = [139.199,-177.095];
  const c = [138.02,-171.11], d = [139.127,-177.10];
  glazedFace(acc,glass,a,b,.20,5.08,3,[1,2]);
  glazedFace(acc,glass,d,c,.32,5.08,5,[1,2]);
  const edge = edgeBetween(a,b);
  const steel = color('#9ba5a0'), base = 4.61;
  const canopyPoint = (t,s) => edge.at(t,base - s*.27,.035 + s*2.08);
  const span = [canopyPoint(0,0),canopyPoint(1,0),canopyPoint(1,1),canopyPoint(0,1)];
  const tint = color('#788f91');
  canopy.quad(...span,tint);
  for (let i=0;i<4;i++) addBeam(acc,span[i],span[(i+1)%4],.058,steel);
  for (const t of [.25,.5,.75]) addBeam(acc,canopyPoint(t,0),canopyPoint(t,1),.048,steel);
  for (const s of [.35,.68]) addBeam(acc,canopyPoint(0,s),canopyPoint(1,s),.042,steel);
  for (const t of [.03,.97]) addBeam(acc,edge.at(t,3.62,.03),canopyPoint(t,1),.052,steel);

  const yard = edgeBetween([89.901,-182.214],[105.4,-181.088]);
  const frame = color('#aba69a'), pane = color('#526769');
  for (const [i,t] of [.115,.267,.420,.575,.731,.887].entries()) {
    const y0 = i === 0 || i === 4 ? .36 : .72, y1 = 3.37;
    const h = y1-y0, y = (y0+y1)/2;
    addBox(acc,...yard.at(t,y,.039),.95,h,.10,yard.yaw,frame);
    addBox(glass,...yard.at(t,y,.098),.835,h-.121,.027,yard.yaw,pane);
    addBox(acc,...yard.at(t,y0 + h*.75,.113),.850,.049,.027,yard.yaw,frame);
    if (i===0 || i===4) addBox(acc,...yard.at(t,y0+.84,.115),.035,.225,.052,yard.yaw,frame);
  }
}

function buildCourtFence(world, acc) {
  const base = .28, capY = .49, top = 1.58;
  const wall = color('#9d9686'), coping = color('#bdb3a1'), metal = color('#525952');
  for (let i=1;i<courtEdge.length;i++) {
    const a=courtEdge[i-1], b=courtEdge[i];
    const {length,yaw,at}=edgeBetween(a,b);
    addBox(acc,...at(.5,(capY+.08)/2),length,capY-.08,.225,yaw,wall);
    addBox(acc,...at(.5,capY-.031),length+.028,.069,.269,yaw,coping);
    for (const y of [capY+.105,top-.056]) addBox(acc,...at(.5,y),length+.013,.040,.037,yaw,metal);
    const n=Math.ceil(length/.167);
    for (let j=0;j<n;j++) {
      const width = j === 0 || j % 11 === 0 ? .052 : .021;
      addBox(acc,...at(j/n,(top+capY)/2),width,top-capY,width,yaw,metal);
    }
    if (i === courtEdge.length-1) addBox(acc,...at(1,(top+capY)/2),.052,top-capY,.052,yaw,metal);
    world.addRail(...a,...b,base,top,.22);
  }
}

function buildPlayArea(acc) {
  const base = playLevel, deck = base + 1.23;
  const orange = color('#b47b32'), wood = color('#998160'), metal = color('#b5b1a0');
  const x=99.65,z=-174.53;
  for (const dx of [-.71,.71]) for (const dz of [-.64,.64]) {
    addBox(acc,x+dx,base+1.00,z+dz,.105,2.0,.107,0,wood);
  }
  addBox(acc,x,deck,z,1.54,.126,1.44,0,wood);
  addBox(acc,x,deck+.59,z-.64,1.34,.87,.052,0,color('#a6803a'));
  addBox(acc,x+.71,deck+.61,z,.068,.70,1.30,0,color('#4a728a'));
  const slope = [[x-1.74,base+.17,z+.34],[x-1.09,base+.37,z+.32],[x-.75,deck,z+.31]];
  const span = (p,w) => [p[0],p[1],p[2]+w];
  for (let i=1;i<slope.length;i++) {
    const a=slope[i-1],b=slope[i];
    acc.quad(span(a,-.23),span(a,.23),span(b,.23),span(b,-.23),orange);
    for (const s of [-.265,.265]) addBeam(acc,span(a,s),span(b,s),.095,orange);
  }
  for (const dx of [-.32,.32]) addBeam(acc,[x+dx,base,z+1.54],[x+dx,deck,z+.69],.052,metal);
  for (let i=1;i<=4;i++) {
    const f=i/5;
    addBeam(acc,[x-.32,base+1.23*f,z+1.54-.85*f],[x+.32,base+1.23*f,z+1.54-.85*f],.052,metal);
  }
  addBox(acc,112.15,base+.31,-161.33,.13,.62,.13,0,metal);
  for (let i=0;i<3;i++) {
    const a=i*Math.PI*2/3,ex=112.15+Math.cos(a)*.49,ez=-161.33+Math.sin(a)*.49;
    addBeam(acc,[112.15,base+.42,-161.33],[ex,base+.53,ez],.048,metal);
    addBox(acc,ex,base+.55,ez,.32,.09,.31,a,orange);
  }
}

function buildTerraceRails(world, acc) {
  const metal=color('#8c9187');
  const rails = [[[114.79,-149.53],[125.42,-154.29],1.42], [[126.27,-157.06],[124.91,-176.03],1.45]];
  for (const [a,b,offset] of rails) {
    const edge=edgeBetween(a,b);
    for (const side of [-1,1]) {
      const count=Math.ceil(edge.length/1.75);
      // Supports meet the individual treads, but the handrail has a constant slope.
      const heightAt = t => {
        const [x,,z] = edge.at(t,0,offset*side);
        return world.gradeAt(x,z) + .87;
      };
      const y0=heightAt(.045), y1=heightAt(.962);
      let prev=null;
      for (let i=0;i<=count;i++) {
        const p=edge.at(THREE.MathUtils.lerp(.045,.962,i/count),0,offset*side);
        const base=world.gradeAt(p[0],p[2]), end=[p[0],THREE.MathUtils.lerp(y0,y1,i/count),p[2]];
        addBeam(acc,[p[0],base,p[2]],end,.045,metal);
        if (prev) {
          addBeam(acc,prev,end,.042,metal);
          world.addRail(prev[0],prev[2],end[0],end[2],Math.min(prev[1],end[1])-.98,Math.max(prev[1],end[1])+.026,.053);
        }
        prev=end;
      }
    }
  }
}

export function buildStataCampusCourt(world, group) {
  const trim=new Acc(), glass=new Acc(), canopy=new Acc(), ground=new Acc();
  buildCampusEntrance(trim,glass,canopy);
  const landingRoof = buildComptonStairEntry(trim,glass);
  buildCourtFence(world,trim);
  buildPlayArea(trim);
  buildTerraceRails(world,trim);
  addFlatPoly(ground,spinnerBorder,[spinner],rubberLevel+.003,color('#536764'));
  addFlatPoly(ground,track,null,rubberLevel+.007,color('#536764'));

  const court=new THREE.Group();
  court.name='Stata Compton entrance and Dreyfoos childcare court';
  for (const [acc,name,options,shadow] of [
    [trim,'Compton entry sash, stair rails and childcare court fixtures',{roughness:.64,metalness:.14},true],
    [glass,'Compton and childcare entrance glazing',{roughness:.35,metalness:.18},false],
    [canopy,'Sloped glass Compton entry canopy',{roughness:.42,metalness:.13,side:THREE.DoubleSide,transparent:true,opacity:.69},false],
    [ground,'Childcare rubber play paths',{roughness:.93},false],
  ]) {
    const mesh=new THREE.Mesh(acc.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,...options}));
    mesh.name=name;
    mesh.castShadow=shadow;
    mesh.receiveShadow=true;
    court.add(mesh);
  }
  group.add(court);
  return landingRoof;
}
