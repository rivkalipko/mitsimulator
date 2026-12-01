import * as THREE from 'three';
import { Acc, addBox, hash1 } from './world.js';
import { FacadeAcc, T, MAT, G } from './facade.js';
import { STATA_POINTS, STATA_SECTIONS, STATA_TRIANGLES, STATA_WALL_PLANES } from './stata-geometry.js';
import { cutStataGarageWall, withinStataGaragePortal } from './central-campus-grades.js';

const REF = '32';
const C = (hex) => new THREE.Color(hex);

export function prepareStataBuilding(data) {
  const i = data.B.findIndex((b) => b.ref === REF);
  if (i < 0 || data.B[i].surveyedStata) return;
  const original = data.B[i], next = data.B.filter((b) => b.ref !== REF && b.n !== 'Dertouzos Amphitheater');
  next.splice(i, 0, ...STATA_SECTIONS.map(([base, top, ring, holes]) => ({
    n: original.n, ref: REF, p: ring, o: holes, m: base, h: top, k: 'university', part: 1, surveyedStata: true,
  })));
  data.B = next;
}

const normal = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const edge = new THREE.Vector3();
// Cambridge's survey models the amphitheater seats as a continuous inclined
// surface. The measured, walkable treads replace these particular faces.
const isAmphitheaterSlope = (id) => (id >= 44 && id <= 67) || (id >= 1286 && id <= 1291);
const wallFront = new THREE.Vector3(), wallA = new THREE.Vector3(), wallB = new THREE.Vector3(), wallC = new THREE.Vector3();
const wallEdge = new THREE.Vector3();

const common = {
  bayW: 3.25, floorH: 4.0, winW: 0.49, winH: 0.52, type: T.PUNCHED, mat: MAT.BRICK,
  top: 80, seed: 0, frame: C('#858989'), tint: 1, mcols: 2, mrows: 1,
  plinth: 0, attic: 0, ground: G.SAME, pil: 0,
};
const brick = { ...common, wall: C('#a8764e'), frame: C('#b8b5a4') };
const steel = { ...common, mat: MAT.METAL, wall: C('#b9c4c7'), frame: C('#c4ccca'), winW: 0.45, winH: 0.48 };
const ochre = { ...common, mat: MAT.METAL, wall: C('#b99742'), frame: C('#9c977e'), winW: 0.43, winH: 0.48 };
const glass = {
  ...common, mat: MAT.METAL, type: T.CURTAIN, wall: C('#9da9a9'), frame: C('#91a0a0'),
  winW: 1, winH: 1, bayW: 1.27, tint: 2, mcols: 1, mrows: 2,
};
const dark = { ...common, mat: MAT.METAL, type: T.PLAIN, wall: C('#68777d') };

function wallMaterial(x, y, z, n) {
  const front = n.x < -0.22 && n.z < -0.56;
  const south = x * 0.55 + z * 0.83;
  if (y < 8 && x < 100 && front && Math.abs(n.y) > 0.18) return dark;
  if (Math.abs(n.y) > 0.18) return steel;
  if (y < 16 && x > 109 && x < 141 && south > -107 && n.z > 0.22) return ochre;
  if ((x > 122 && x < 132 && z < -239 && y < 33 && n.z < -0.24) ||
      (x > 158 && z < -226 && n.x > 0.58 && y < 34)) return glass;
  if ((x < 78 && z < -205) || (x > 144 && x < 164 && z < -255) ||
      (x > 106 && x < 128 && z < -230 && y < 29) || (z > -204 && x < 113 && y > 16)) return steel;
  return brick;
}

function readPoint(p, triangle, corner) {
  return p.fromArray(STATA_POINTS, STATA_TRIANGLES[triangle * 3 + corner] * 3);
}

function windowBays(ids, n, surface, trim) {
  if (surface === dark || Math.abs(n.y) > 0.55 || ids.length > 160) return;
  const flat = Math.hypot(n.x, n.z);
  const ax = n.x / flat, az = n.z / flat, ux = -az, uz = ax;
  const at = (p) => [p.x * ux + p.z * uz, p.y];
  const triangles = ids.map((i) => [at(readPoint(wallA,i,0)),at(readPoint(wallB,i,1)),at(readPoint(wallC,i,2))]);
  const points = triangles.flat();
  const minimum = (i) => Math.min(...points.map((p) => p[i]));
  const maximum = (i) => Math.max(...points.map((p) => p[i]));
  const lo = minimum(0), hi = maximum(0);
  if (hi - lo < 1.24 || maximum(1) - minimum(1) < 1.6) return;
  const inside = (u, y) => triangles.some(([[x0,y0],[x1,y1],[x2,y2]]) => {
    const area = (x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
    if(Math.abs(area)<0.002)return false;
    const l=((u-x0)*(y2-y0)-(x2-x0)*(y-y0))/area;
    const m=((x1-x0)*(y-y0)-(u-x0)*(y1-y0))/area;
    return l>=0 && m>=0 && l+m<=1;
  });
  const d0 = n.dot(readPoint(wallA,ids[0],0));
  const angle = Math.atan2(-uz,ux);
  const frame = surface.frame, pane = C('#415862');
  const bayCount = Math.max(1,Math.round((hi-lo)/surface.bayW));
  const pitch = (hi-lo)/bayCount;
  const halfWidth = Math.min(pitch*surface.winW*0.5,pitch*.5-0.14);
  const halfHeight = surface === glass ? 1.42 : 0.79;
  const boxWindow = surface === steel && Math.abs(n.y) > 0.13 && Math.abs(n.y) < 0.35 && hi-lo>3.4;
  if(halfWidth<.22)return;
  const atFace = (u, y, inset) => {
    const distance = (d0 - n.y * y) / flat;
    return [ux*u + ax*distance + n.x*inset, y+n.y*inset, uz*u + az*distance + n.z*inset];
  };
  const rectangle = (a, b, low, high, inset, color) => {
    const A=atFace(a,low,inset),B=atFace(b,low,inset),C=atFace(b,high,inset),D=atFace(a,high,inset);
    for(const p of [A,C,B,A,D,C]) trim.v(...p,n.x,n.y,n.z,color);
  };
  const frameReturns = (left, right, low, high) => {
    const corners = [[left,low],[right,low],[right,high],[left,high]];
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i], b = corners[(i + 1) % corners.length];
      trim.quad(atFace(...a,.017), atFace(...b,.017), atFace(...b,-.06), atFace(...a,-.06), frame);
    }
  };
  const top = maximum(1);
  const start = Math.max(surface===glass?2.18:1.82, Math.ceil((minimum(1)+halfHeight-1.82)/4)*4+1.82);
  for(let k=0;k<bayCount;k++) {
    const u=lo+(k+.5)*pitch;
    for(let y=start; y+halfHeight+.10<top; y+=4) {
      const w = halfWidth + 0.10, h = halfHeight + 0.10;
      const samples = [[-w,-h],[-w,h],[w,-h],[w,h],[0,-h],[0,h],[-w,0],[w,0],[0,0]];
      if (!samples.every(([x,z])=>inside(u+x,y+z) && !withinStataGaragePortal(...atFace(u+x,y+z,0)))) continue;
      if(boxWindow && y >= 4.8){
        const [x,,z]=atFace(u,y,0);
        // Carry the frame back to the inclined wall across the full height of the bay.
        addBox(trim, x-ax*.05, y, z-az*.05, 2*halfWidth, 2*halfHeight, .64, angle, frame);
        addBox(trim, x+ax*.286, y, z+az*.286, 2*halfWidth-.12, 2*halfHeight-.12, .028, angle, pane);
        addBox(trim, x+ax*.305, y, z+az*.305, .043, 2*halfHeight-.11, .033, angle, frame);
      } else {
        rectangle(u-halfWidth,u+halfWidth,y-halfHeight,y+halfHeight,.017,frame);
        frameReturns(u-halfWidth,u+halfWidth,y-halfHeight,y+halfHeight);
        rectangle(u-halfWidth+.056,u+halfWidth-.056,y-halfHeight+.053,y+halfHeight-.053,.024,pane);
        if(surface.mcols>1)rectangle(u-.026,u+.026,y-halfHeight+.052,y+halfHeight-.052,.035,frame);
        if(surface===glass)rectangle(u-halfWidth,u+halfWidth,y-.023,y+.023,.035,frame);
      }
    }
  }
}

export function buildStataBuilding(world) {
  if (!world.byRef.has(REF)) return;
  const group = new THREE.Group();
  group.name = 'Stata Center surveyed exterior';
  const walls = new FacadeAcc(), terrain = new Acc(), trim = new Acc();
  const silverRoof = C('#a8abad'), paleRoof = C('#bfc1bb'), concrete = C('#8e8b7e'), soffit = C('#777976');
  const skins = [];
  for (const [triangles,[x,y,z]] of STATA_WALL_PLANES) {
    const ids = triangles.filter(id => !isAmphitheaterSlope(id));
    if (!ids.length) continue;
    readPoint(wallA,ids[0],0); readPoint(wallB,ids[0],1); readPoint(wallC,ids[0],2);
    wallFront.subVectors(wallB,wallA).cross(wallEdge.subVectors(wallC,wallA)).normalize();
    const surface = wallMaterial(x, y, z, wallFront);
    const seed = 8.4 * hash1(Math.floor(x / 14) + Math.floor(z / 14) * 71);
    if(y>0.55) windowBays(ids,wallFront,surface,trim);
    const s = { ...surface, seed, type:T.PLAIN };
    for (const id of ids) skins[id] = s;
  }
  for (let i = 0; i < STATA_TRIANGLES.length; i += 3) {
    if (isAmphitheaterSlope(i / 3)) continue;
    a.fromArray(STATA_POINTS, STATA_TRIANGLES[i] * 3);
    b.fromArray(STATA_POINTS, STATA_TRIANGLES[i + 1] * 3);
    c.fromArray(STATA_POINTS, STATA_TRIANGLES[i + 2] * 3);
    if (Math.max(a.y, b.y, c.y) < -0.11) continue;
    normal.subVectors(b, a).cross(edge.subVectors(c, a));
    if (normal.lengthSq() < 0.000025) continue;
    normal.normalize();
    const clipped = cutStataGarageWall([a, b, c]);
    const facePoints = clipped.flatMap(points => points.slice(1, -1).flatMap((point,k) => [points[0], point, points[k+2]]));
    const y = (a.y + b.y + c.y) / 3;
    if (Math.abs(normal.y) > 0.73) {
      const roof = y < 4.5 ? concrete : y < 17 ? paleRoof : silverRoof;
      const color = normal.y > 0 ? roof : soffit;
      for (const p of facePoints) terrain.v(p.x, p.y, p.z, normal.x, normal.y, normal.z, color);
      continue;
    }
    const len = Math.hypot(normal.x, normal.z) || 1;
    const s = skins[i / 3];
    for (const p of facePoints) {
      const u = (p.x * -normal.z + p.z * normal.x) / len;
      walls.vert(p.x, p.y, p.z, normal.x, normal.y, normal.z, u, p.y, s);
    }
  }
  for (const [acc, name, mat] of [
    [walls, 'Surveyed brick and aluminum façades', world.facadeMat],
    [terrain, 'Surveyed roofs, terraces and soffits', new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.78, metalness:0.13 })],
    [trim, 'Fitted storefront glazing and window frames', new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.43, metalness:0.22 })],
  ]) {
    if (acc.empty) continue;
    const mesh = new THREE.Mesh(acc.geometry(), mat);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  world.group.add(group);
  return group;
}
