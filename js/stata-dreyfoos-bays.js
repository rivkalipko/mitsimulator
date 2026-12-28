import * as THREE from 'three';
import { loftSection } from './stata-profiles.js';
import { Acc } from './world.js';
import { FacadeAcc, G, MAT, T, makeFacadeMaterial } from './facade.js';
import { stataFacadeFinish, STATA_FINISH } from './stata-finish.mjs';

const color = value => new THREE.Color(value);
const { lerp } = THREE.MathUtils;
const steel = {
  type: T.PLAIN, mat: MAT.FLATSEAM, wall: color('#c3c2bc'), frame: color('#a6aba9'),
  bayW: 3, floorH: 3.9, winW: .43, winH: .55, top: 38, seed: 3.8,
  tint: 1, mcols: 1, mrows: 1, plinth: 0, attic: 0, ground: G.SAME, pil: 0,
};

// Two stacked stainless-steel shafts above the west entrance, fitted to the
// Dreyfoos sightlines from 34 and 43 Vassar. Each row defines a break in slope.
const main = [
  { y: 8.28, low: 2.14, high: 7.65, depth: -3.16, tilt: .86 },
  { y: 17.53, low: 2.70, high: 8.14, depth: -1.21 },
  { y: 37.78, low: 3.04, high: 7.74, depth: -1.11, tilt: .38 },
];
const narrow = [
  [
    { y: 8.40, low: -3.22, high: -.47, depth: 1.34, tilt: .48 },
    { y: 19.81, low: -3.58, high: -.92, depth: 2.08, tilt: .30 },
  ],
  [
    { y: 21.86, low: -3.18, high: -.23, depth: .63, tilt: .60 },
    { y: 31.36, low: -3.53, high: -.68, depth: .19, tilt: .42 },
  ],
];
const bayShapes = [
  { profile: main, anchor: 4.7, sweep: .16, back: 5.20, rows: [11.50, 15.14, 19.91, 23.65, 27.39, 31.11, 35.06], columns: 2, width: 1.29 },
  { profile: narrow[0], anchor: -2.0, sweep: -.36, back: 6.12, rows: [11.08, 14.67, 18.10], columns: 1, width: 1.25 },
  { profile: narrow[1], anchor: -2.0, sweep: -.36, back: 6.36, rows: [24.66, 28.30], columns: 1, width: 1.24 },
];

export function dreyfoosBaySections(point) {
  const sections = [];
  for (const { profile, anchor, sweep, back } of bayShapes) {
    for (let i = 1; i < profile.length; i++) {
      const a = profile[i - 1], b = profile[i];
      const count = Math.ceil((b.y - a.y) / 3.6);
      for (let j = 0; j < count; j++) {
        const t = (j + .5) / count;
        const low = lerp(a.low,b.low,t), high = lerp(a.high,b.high,t), front = lerp(a.depth,b.depth,t);
        const contour = [[low,front+(low-anchor)*sweep],[high,front+(high-anchor)*sweep],[high,back],[low,back]]
          .flatMap(([s,d]) => { const [x, ,z] = point(s,0,d); return [x,z]; });
        sections.push([lerp(a.y,b.y,j/count),lerp(a.y,b.y,(j+1)/count),contour,[]]);
      }
    }
  }
  return sections;
}

export function buildDreyfoosBays(world, group, point) {
  const shells = [];
  const skin = new FacadeAcc(), metal = new Acc(), glass = new Acc();
  const pale = color('#a7aaa5'), charcoal = color('#53605e'), pane = color('#556c73');
  const facet = (acc, vertices, tint) => acc.quad(...vertices.map(v => point(...v)), tint);
  const wallQuad = (vertices, reverse, tint = steel) => {
    const p = vertices.map(v => new THREE.Vector3(...point(...v)));
    const order = reverse ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (let i = 0; i < 6; i += 3) {
      const [a, b, c] = order.slice(i, i + 3).map(k => p[k]);
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      for (let j = i; j < i + 3; j++) {
        const k = order[j], v = p[k], [side, y, d] = vertices[k];
        skin.vert(v.x, v.y, v.z, n.x,n.y,n.z, side + .22 * d, y, tint);
      }
    }
  };

  for (const { profile, anchor, sweep, back, rows, columns, width } of bayShapes) {
    for (let i = 1; i < profile.length; i++) {
      const base = profile[i - 1], top = profile[i];
      const ratio = y => (y - base.y) / (top.y - base.y);
      const depth = (s, y) => lerp(base.depth, top.depth, ratio(y)) + (s - anchor) * sweep;
      const face = (s, y, offset = 0) => [s,y,depth(s,y) - offset];
      const edge = ({ y, low, high, tilt = 0 }) => [face(low, y + tilt * .5), face(high, y - tilt * .5)];
      const [a,b] = edge(base), [d,c] = edge(top);
      const rear = ([s,y]) => [s,y,back];
      const corners = (left,right) => [left,right,rear(right),rear(left)].map(v=>new THREE.Vector3(...point(...v)));
      shells.push(loftSection(corners(a,b),corners(d,c)));
      wallQuad([a,b,c,d], true);
      // Unlike the main shaft, the narrow bays stand proud of the brick wing.
      if (profile !== main) wallQuad([rear(a),rear(b),rear(c),rear(d)], false);
      wallQuad([a,d,rear(d),rear(a)], true, { ...steel, wall:color('#919b9a') });
      wallQuad([b,rear(b),rear(c),c], true, { ...steel, wall:color('#a8adaa') });
      if (i === 1) facet(metal,[a,b,rear(b),rear(a)],charcoal);
      if (i === profile.length - 1) facet(metal,[d,rear(d),rear(c),c],pale);
      for (const y of rows) {
        if (y <= base.y || y >= top.y) continue;
        const left = lerp(base.low, top.low, ratio(y)), right = lerp(base.high, top.high, ratio(y));
        for (let j = 0; j < columns; j++) {
          const center = lerp(left, right, (j+.5)/columns);
          const w = width * .5, h = .75, projection = columns === 2 ? .48 : .40;
          const rectangle = (left,bottom,right,top,dist) => [
            face(right,bottom,dist),face(left,bottom,dist),face(left,top,dist),face(right,top,dist),
          ];
          const front = rectangle(center-w,y-h,center+w,y+h,projection);
          const jamb = rectangle(center-w,y-h,center+w,y+h,-.055);
          for (let k = 0; k < 4; k++) {
            const next = (k + 1) % 4;
            facet(metal,[front[next],front[k],jamb[k],jamb[next]],k === 0 ? charcoal : pale);
          }
          facet(metal,front,pale);
          const windowTint = pane.clone().lerp(color('#839198'), .12 + .37 * ((j + Math.floor(y)) % 3) / 2);
          facet(glass,rectangle(center-w+.072,y-h+.076,center+w-.072,y+h-.071,projection+.014),windowTint);
          facet(metal,rectangle(center-.023,y-h+.073,center+.023,y+h-.070,projection+.025),pale);
          facet(metal,rectangle(center-w-.038,y-h-.035,center+w+.038,y-h+.027,projection+.032),charcoal);
        }
      }
    }
  }

  // The narrow stair glazing along the east side of the tall projecting shaft.
  for (let i = 0; i < 11; i++) {
    const base = 11.35 + i * 2.38, top = base + 2.34;
    const start = 7.92, end = 8.78;
    const lowDepth = -.87 + .032 * i, highDepth = lowDepth + .033;
    facet(glass,[[end,base,lowDepth+.35],[start,base,lowDepth],
      [start,top,highDepth],[end,top,highDepth+.35]], color(i % 3 === 0 ? '#778d92' : '#5d777e'));
    facet(metal,[[end+.06,base-.022,lowDepth+.319],[start-.045,base-.022,lowDepth-.031],
      [start-.045,base+.034,lowDepth-.030],[end+.06,base+.034,lowDepth+.32]], pale);
  }

  const add = (acc, name, material) => {
    const mesh = new THREE.Mesh(acc.geometry(), material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(skin,'Dreyfoos sloped stainless-steel bays',stataFacadeFinish(world.facadeMat,makeFacadeMaterial));
  add(metal,'Dreyfoos projecting window surrounds',new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.46, metalness:.27 }));
  add(glass,'Dreyfoos windows and stair glazing',new THREE.MeshStandardMaterial({ vertexColors:true, ...STATA_FINISH.glass }));
  return shells;
}
