import * as THREE from 'three';
import { Acc, addBox, hash1 } from './world.js';
import { FacadeAcc, T, MAT, G, makeFacadeMaterial } from './facade.js';
import { stataFacadeFinish, STATA_FINISH } from './stata-finish.mjs';
import { STATA_POINTS, STATA_SECTIONS, STATA_TRIANGLES, STATA_WALL_PLANES } from './stata-geometry.js';
import { cutStataGarageWall, keepDertouzosStageClear, withinStataGaragePortal } from './central-campus-grades.js';
import { linkOutline, buildStataPassage, cutStataPassage, isDreyfoosCanopyFace, stataDreyfoosSections, withinStataPassage } from './stata-passage.js';
import {
  buildStataVassarFacades, fitStataTwinCollision, twinShells, stataGiraffeFaces, stataTwinTriangles, stataVassarBrickFaces, stataVassarCurtainFaces,
} from './stata-vassar-facades.js';
import { buildStataGatesVassar, fitStataVassarCanopyCollision, stataVassarCanopyTriangles } from './stata-gates-vassar.js';
import { buildStataEastFacades, stataEastBrickFaces, stataEastFoldFaces, stataEastReplacedTriangles } from './stata-east-facades.js';
import { buildStataCampusCourt, cutStataComptonStairs, stataCourtRoofFinish, stataCourtWallFinish, withinStataComptonStairs } from './stata-campus-court.js';
import { fitStataSurfaces, terraceLevel } from './stata-surfaces.js';

const REF = '32';
const C = (hex) => new THREE.Color(hex);
const dreyfoosRoofIds = [1020, 1024, 1025, 1021];

function fitStataOutlines(sections) {
  const corners = dreyfoosRoofIds.map(i => new THREE.Vector3().fromArray(STATA_POINTS, i * 3));
  const ring = corners.flatMap(p => [p.x, p.z]);
  return sections.map((section, i) => {
    // Retain the small change of direction in the childcare court wall.
    // The simplified ground outline skipped this corner of terrace face 1350.
    if (i === 0) {
      const outline = section[2].slice();
      const corner = outline.findIndex((x,j) => !(j%2) && x===109.34 && outline[j+1]===-181);
      if (corner >= 0) outline.splice(corner,2,105.402,-181.095,109.33,-181.013);
      // The garden edge was inset from the three glass corners beneath
      // the Hockfield canopy. Share its exact plan with the folded sheet.
      const garden = outline.findIndex((x,j) => j%2===0 && x===185.129 && outline[j+1]===-224.5);
      if (garden >= 0) {
        const eave = [384,385,419].flatMap(i => [STATA_POINTS[3*i],STATA_POINTS[3*i+2]]);
        outline.splice(garden,10,...eave);
      }
      return [section[0],section[1],outline,section[3]];
    }
    // The west jamb tapers to a point where the portal crosses the wall.
    // Clip its plan with the same opening as the visible masonry.
    if (i === 2) {
      const corner = [791,793,789].map(j => new THREE.Vector3().fromArray(STATA_POINTS,j*3).setY(0));
      const [jamb] = cutStataPassage(corner,1614);
      return [section[0],section[1],jamb.flatMap(p => [p.x,p.z]),[]];
    }
    if (i === 3) return [section[0], section[1], linkOutline, []];
    // Both course slices follow the same four surveyed Dreyfoos brick walls.
    if (i === 7) return [section[0], section[1], ring, []];
    if (i === 13) return [section[0], Math.max(...corners.map(p => p.y)), ring, []];
    return section;
  });
}

export function prepareStataBuilding(data) {
  const i = data.B.findIndex((b) => b.ref === REF);
  if (i < 0 || data.B[i].surveyedStata) return;
  keepDertouzosStageClear(data);
  const original = data.B[i], next = data.B.filter((b) => b.ref !== REF && b.n !== 'Dertouzos Amphitheater');
  const sections = [...fitStataVassarCanopyCollision(fitStataTwinCollision(fitStataOutlines(STATA_SECTIONS))), ...stataDreyfoosSections];
  next.splice(i, 0, ...sections.map(([base, top, ring, holes, twin]) => ({
    n: original.n, ref: REF, p: ring, o: holes, m: base, h: top === 5.55 ? terraceLevel : top, k: 'university', part: 1, surveyedStata: true,
    mappedOnly: base >= 5.55 || twin,
  })));
  data.B = next;
}

const normal = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const edge = new THREE.Vector3();
// The brick wings frame the metal Dreyfoos bays and the court opposite the underpass.
const dreyfoosBrick = new Set([877, 879, 881, 883, 897, 899, 901, 903, 1219, 1221, 1223]);
// Cambridge's survey models the amphitheater seats as a continuous inclined
// surface. The measured, walkable treads replace these particular faces.
const isAmphitheaterSlope = (id) => (id >= 44 && id <= 67) || (id >= 1286 && id <= 1291);
const amphitheaterRetainingFaces = new Set([217, 232]);
const isReplacedTriangle = id => id === 87 || isAmphitheaterSlope(id) || stataTwinTriangles.has(id) ||
  stataVassarCanopyTriangles.has(id) || stataEastReplacedTriangles.has(id);
const wallFront = new THREE.Vector3(), wallA = new THREE.Vector3(), wallB = new THREE.Vector3(), wallC = new THREE.Vector3();
const wallEdge = new THREE.Vector3();

const common = {
  bayW: 3.25, floorH: 4.0, winW: 0.49, winH: 0.52, type: T.PUNCHED, mat: MAT.BRICK,
  top: 80, seed: 0, frame: C('#858989'), tint: 1, mcols: 2, mrows: 1,
  plinth: 0, attic: 0, ground: G.SAME, pil: 0,
};
const brick = { ...common, wall: C('#a8764e'), frame: C('#b8b5a4') };
const steel = { ...common, mat: MAT.METAL, wall: C('#b9c4c7'), frame: C('#c4ccca'), winW: 0.45, winH: 0.48 };
const giraffe = { ...steel, wall: C('#bdc7c6'), bayW: 2.9, winW: .53 };
const eastFold = { ...steel, mat: MAT.FLATSEAM, wall: C('#ced2ce'), frame: C('#adb9b9'), bayW: 4.3, winW: .49 };
const eastBrick = { ...brick, wall: C('#ac7b53'), frame: C('#c7c3ac'), bayW: 3.8, winW: .41 };
const ochre = { ...common, mat: MAT.METAL, wall: C('#b99742'), frame: C('#9c977e'), winW: 0.43, winH: 0.48 };
const glass = {
  ...common, mat: MAT.METAL, type: T.CURTAIN, wall: C('#9da9a9'), frame: C('#91a0a0'),
  winW: 1, winH: 1, bayW: 1.27, tint: 2, mcols: 1, mrows: 2,
};
const twinGlazing = { ...glass, wall: C('#677b7a'), frame: C('#9daaa7'), bayW: 1.46 };
const dark = { ...common, mat: MAT.METAL, type: T.PLAIN, wall: C('#68777d') };
const courtBrick = { ...brick, wall: C('#a97b58'), frame: C('#b7aea0'), bayW: 3.12, winW: .43 };
const courtWalls = {
  brick: courtBrick,
  childcare: { ...courtBrick, windowFloor: 4.15 },
  plain: { ...courtBrick, winW: 0, type: T.PLAIN },
  glass: { ...twinGlazing, winW: 0, type:T.PLAIN, mat:MAT.SMOOTH, wall: C('#3d5050') },
  silver: { ...giraffe, mat: MAT.FLATSEAM, wall: C('#b9bcb7'), frame: C('#b6b7af'), bayW: 3.3, winW: .43, windowProjection: .35 },
  kiva: { ...ochre, mat: MAT.FLATSEAM, wall: C('#dfb52e'), winW: 0, type: T.PLAIN },
};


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

function windowBays(ids, n, surface, trim, glazing) {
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
  const frame = surface.frame;
  const paneColors=['#5a7076','#687b82','#4c626a','#75858a'];
  const isGlass = surface === glass || surface === twinGlazing;
  const bayCount = Math.max(1,Math.round((hi-lo)/surface.bayW));
  const pitch = (hi-lo)/bayCount;
  const halfWidth = Math.min(pitch*surface.winW*0.5,pitch*.5-0.14);
  const halfHeight = surface === twinGlazing ? 1.10 : isGlass ? 1.42 : 0.79;
  const boxWindow = surface.windowProjection || surface === giraffe || surface === eastFold ||
    (surface === steel && Math.abs(n.y) > 0.13 && Math.abs(n.y) < 0.35 && hi-lo>3.4);
  if(halfWidth<.22)return;
  const atFace = (u, y, inset) => {
    const distance = (d0 - n.y * y) / flat;
    return [ux*u + ax*distance + n.x*inset, y+n.y*inset, uz*u + az*distance + n.z*inset];
  };
  const rectangle = (a, b, low, high, inset, color, target=trim) => {
    const A=atFace(a,low,inset),B=atFace(b,low,inset),C=atFace(b,high,inset),D=atFace(a,high,inset);
    for(const p of [A,C,B,A,D,C]) target.v(...p,n.x,n.y,n.z,color);
  };
  const frameReturns = (left, right, low, high) => {
    const corners = [[left,low],[right,low],[right,high],[left,high]];
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i], b = corners[(i + 1) % corners.length];
      trim.quad(atFace(...a,.017), atFace(...b,.017), atFace(...b,-.06), atFace(...a,-.06), frame);
    }
  };
  const top = maximum(1);
  const firstFloor = Math.max(minimum(1), surface.windowFloor ?? -.25);
  const start = surface === twinGlazing ? firstFloor + 1.34 :
    Math.max(isGlass ? 2.18 : 1.82, Math.ceil((firstFloor+halfHeight-1.82)/4)*4+1.82);
  const step = surface === twinGlazing ? 2.62 : 4;
  for(let k=0;k<bayCount;k++) {
    const u=lo+(k+.5)*pitch;
    for(let y=start; y+halfHeight+.10<top; y+=step) {
      const w = halfWidth + 0.10, h = halfHeight + 0.10;
      const samples = [[-w,-h],[-w,h],[w,-h],[w,h],[0,-h],[0,h],[-w,0],[w,0],[0,0]];
      if (!samples.every(([x,z])=> {
        const p = atFace(u+x,y+z,0);
        return inside(u+x,y+z) && !withinStataGaragePortal(...p) && !withinStataPassage(...p) && !withinStataComptonStairs(...p);
      })) continue;
      const pane=C(paneColors[Math.min(paneColors.length-1,Math.floor(hash1(k*3.7+y*7.9+d0)*paneColors.length))]);
      if(boxWindow && y >= 4.8){
        const [x,,z]=atFace(u,y,0);
        // Carry the frame back to the inclined wall across the full height of the bay.
        const projection = surface.windowProjection ?? (surface === giraffe ? .49 : surface === eastFold ? .38 + .14 * hash1(k + y) : .27);
        addBox(trim, x+ax*(projection-.38)/2, y, z+az*(projection-.38)/2, 2*halfWidth, 2*halfHeight, projection+.38, angle, frame);
        addBox(glazing, x+ax*(projection+.016), y, z+az*(projection+.016), 2*halfWidth-.12, 2*halfHeight-.12, .028, angle, pane);
        addBox(trim, x+ax*(projection+.035), y, z+az*(projection+.035), .043, 2*halfHeight-.11, .033, angle, frame);
      } else {
        rectangle(u-halfWidth,u+halfWidth,y-halfHeight,y+halfHeight,.017,frame);
        frameReturns(u-halfWidth,u+halfWidth,y-halfHeight,y+halfHeight);
        rectangle(u-halfWidth+.056,u+halfWidth-.056,y-halfHeight+.053,y+halfHeight-.053,.024,pane,glazing);
        if(surface.mcols>1)rectangle(u-.026,u+.026,y-halfHeight+.052,y+halfHeight-.052,.035,frame);
        if(isGlass)rectangle(u-halfWidth,u+halfWidth,y-.023,y+.023,.035,frame);
      }
    }
  }
}

export function buildStataBuilding(world) {
  const parts = world.byRef.get(REF)?.parts;
  if (!parts) return;

  const group = new THREE.Group();
  group.name = 'Stata Center surveyed exterior';
  const walls = new FacadeAcc(), terrain = new Acc(), trim = new Acc(), glazing = new Acc();
  const silverRoof = C('#a8abad'), paleRoof = C('#bfc1bb'), concrete = C('#8e8b7e'), soffit = C('#777976');
  // Paired boundary edges from the Cambridge mesh. Reuse the survey vertices
  // so the missing panels meet the tilted façades and terrace exactly.
  const closures = [];
  const closure = (i, j, k, finish) => {
    closures.push([i,j,k]);
    const vertex = index => STATA_POINTS.slice(index * 3, index * 3 + 3);
    terrain.tri(...vertex(i), ...vertex(j), ...vertex(k), finish);
  };
  // Pitched roof over the four brick walls on the Dreyfoos side.
  const [roofA, roofB, roofC, roofD] = dreyfoosRoofIds;
  closure(roofA, roofB, roofC, paleRoof);
  closure(roofA, roofC, roofD, paleRoof);
  // Split roof 87 at the shared wall vertex. A single long edge
  // missed the change in height at the foot of the upper wall by 38 mm.
  closure(142, 319, 144, paleRoof);
  closure(319, 143, 144, paleRoof);
  // Two vertical returns where silver roof facets meet at different heights.
  closure(195, 196, 197, silverRoof);
  closure(196, 198, 197, silverRoof);
  // Flashing at the stepped court roof edge, and two holes in the lower deck.
  closure(939, 1040, 937, silverRoof);
  closure(937, 1040, 40, silverRoof);
  closure(1038, 448, 1035, paleRoof);
  closure(442, 1037, 1036, paleRoof);
  const skins = [];
  for (const [plane, [triangles, [x, y, z]]] of STATA_WALL_PLANES.entries()) {
    const ids = triangles.filter(id => !isReplacedTriangle(id));
    if (!ids.length) continue;
    readPoint(wallA,ids[0],0); readPoint(wallB,ids[0],1); readPoint(wallC,ids[0],2);
    wallFront.subVectors(wallB,wallA).cross(wallEdge.subVectors(wallC,wallA)).normalize();
    const surface = courtWalls[stataCourtWallFinish(plane)] ?? (
      stataGiraffeFaces.has(plane) ? giraffe : stataVassarCurtainFaces.has(plane) ? twinGlazing :
        stataEastFoldFaces.has(plane) ? eastFold : stataEastBrickFaces.has(plane) ? eastBrick :
        stataVassarBrickFaces.has(plane) || dreyfoosBrick.has(ids[0]) ? brick : wallMaterial(x, y, z, wallFront)
    );
    const seed = 8.4 * hash1(Math.floor(x / 14) + Math.floor(z / 14) * 71);
    if (y > .55 && !isDreyfoosCanopyFace(ids[0]) && !amphitheaterRetainingFaces.has(plane)) windowBays(ids,wallFront,surface,trim,glazing);
    const s = { ...surface, seed, type:T.PLAIN };
    for (const id of ids) skins[id] = s;
  }
  // Cap only shared roof/wall edges. Diagonals within a triangulated roof
  // and inside corners where the next story begins have no exposed flashing.
  const roofEdges = new Set(), wallEdges = new Map();
  for (let i = 0; i < STATA_TRIANGLES.length; i += 3) {
    if (isReplacedTriangle(i / 3)) continue;
    a.fromArray(STATA_POINTS, STATA_TRIANGLES[i] * 3);
    b.fromArray(STATA_POINTS, STATA_TRIANGLES[i + 1] * 3);
    c.fromArray(STATA_POINTS, STATA_TRIANGLES[i + 2] * 3);
    if (Math.max(a.y, b.y, c.y) < -0.11) continue;
    normal.subVectors(b, a).cross(edge.subVectors(c, a));
    if (normal.lengthSq() < 0.000025) continue;
    normal.normalize();
    if (Math.max(a.y,b.y,c.y) >= 10) {
      for (let j=0; j<3; j++) {
        const v0=STATA_TRIANGLES[i+j], v1=STATA_TRIANGLES[i+(j+1)%3];
        const key=Math.min(v0,v1)*STATA_POINTS.length+Math.max(v0,v1);
        if (normal.y>.95) roofEdges.add(key);
        else if (Math.abs(normal.y)<.35 && STATA_POINTS[STATA_TRIANGLES[i+(j+2)%3]*3+1] < STATA_POINTS[v0*3+1]-.1)
          wallEdges.set(key,[v0,v1]);
      }
    }
    const clipped = cutStataGarageWall([a, b, c]).flatMap(points => cutStataPassage(points, i / 3)).flatMap(cutStataComptonStairs);
    const facePoints = clipped.flatMap(points => points.slice(1, -1).flatMap((point,k) => [points[0], point, points[k+2]]));
    const y = (a.y + b.y + c.y) / 3;
    if (Math.abs(normal.y) > 0.73) {
      const finish = stataCourtRoofFinish(i / 3, y, (a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3);
      const roof = finish ?? (y < 4.5 ? concrete : y < 17 ? paleRoof : silverRoof);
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
  const flashing = C('#929a98');
  for (const [key,[v0,v1]] of wallEdges) {
    if (!roofEdges.has(key)) continue;
    a.fromArray(STATA_POINTS,v0*3); b.fromArray(STATA_POINTS,v1*3);
    if (a.y<10 || Math.abs(a.y-b.y)>.02 || a.distanceTo(b)<.15) continue;
    addBox(trim,(a.x+b.x)/2,a.y-.036,(a.z+b.z)/2,a.distanceTo(b)+.05,.132,.175,
      Math.atan2(a.z-b.z,b.x-a.x),flashing);
  }
  for (const [acc, name, mat] of [
    [walls, 'Surveyed brick and aluminum façades', stataFacadeFinish(world.facadeMat,makeFacadeMaterial)],
    [terrain, 'Surveyed roofs, terraces and soffits', new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.78, metalness:0.13 })],
    [trim, 'Fitted storefront window frames', new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.43, metalness:0.22 })],
    [glazing, 'Fitted storefront and bay glazing', new THREE.MeshStandardMaterial({ vertexColors:true, ...STATA_FINISH.glass })],
  ]) {
    if (acc.empty) continue;
    const mesh = new THREE.Mesh(acc.geometry(), mat);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const windbreak = buildStataVassarFacades(world, group);
  buildStataEastFacades(group);
  buildStataGatesVassar(world, group);
  const landingRoof = buildStataCampusCourt(world, group);
  world.group.add(group);
  const { shells:bays, panels } = buildStataPassage(world);
  fitStataSurfaces(world, parts, closures, [...twinShells(), ...bays, ...windbreak, landingRoof], panels);
  return group;
}
