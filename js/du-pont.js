import * as THREE from 'three';
import { fieldPaint } from './field-paint.js';
import { Acc, addBox, addFlatPoly, addRibbon } from './world.js';
import { tennisNetLayout, tennisNetSegments } from './tennis-net-layout.mjs';

// The two acrylic banks and intervening concrete entry are clear in the 2025 MassGIS aerial.
function project(points) {
  return points.flatMap(([u, v]) => [-383 + 0.912 * u + 0.410 * v, 309 - 0.410 * u + 0.912 * v]);
}

const APRONS = [
  project([[-96, -18], [-94, -20.3], [-6.7, -20.3], [-4.7, -18], [-4.7, 10.2], [-7.6, 14.4], [-92.9, 14.4], [-96, 10.4]]),
  project([[3.4, -17.8], [5.6, -20.7], [92.6, -20.7], [94.4, -18.5], [94.4, 10.9], [91.8, 14], [6.2, 14], [3.4, 10.6]]),
];
const ENTRY = project([[-5.4, -20.3], [5.1, -20.5], [3.9, 9.9], [7.9, 15.3], [-8.4, 15.3], [-5.1, 10.8]]);
export const DU_PONT_SURFACES = [...APRONS, ENTRY];

export function duPontCourts(data) {
  return (data?.P || []).filter(({ s, p }) => {
    if (s !== 'tennis' || p.length !== 8) return false;
    const x = (p[0] + p[4]) / 2, z = (p[1] + p[5]) / 2;
    return x >= -483 && x <= -290 && z >= 250 && z <= 360;
  });
}

function addCourtPaint(acc, p, color) {
  const centerX = (p[0] + p[4]) / 2, centerZ = (p[1] + p[5]) / 2;
  const ls = Math.hypot(p[2] - p[0], p[3] - p[1]);
  const ws = Math.hypot(p[4] - p[2], p[5] - p[3]);
  const i = ls < ws ? 0 : 2, j = (i + 2) % 8;
  const span = Math.min(ls, ws), length = Math.max(ls, ws);
  const ux = (p[j] - p[i]) / span, uz = (p[j + 1] - p[i + 1]) / span;
  const at = (u, v) => [centerX + ux * u - uz * v, centerZ + uz * u + ux * v];
  const y = 0.080;
  const doubles = span / 2, singles = doubles * 0.75, baseline = length / 2;
  const line = (u0, v0, u1, v1, width = 0.051) => {
    addRibbon(acc, [...at(u0, v0), ...at(u1, v1)], width, y, color);
  };
  addRibbon(acc, [...p, p[0], p[1]], 0.058, y, color);
  for (const side of [-1, 1]) {
    line(side * singles, -baseline, side * singles, baseline);
    line(-singles, side * 6.40, singles, side * 6.40, 0.076);
    line(0, side * baseline, 0, side * (baseline - 0.10));
  }
  line(0, -6.40, 0, 6.40);
}

export function buildDuPontCourts(world) {
  const surface = new Acc(), squares = new Acc(), lines = new Acc(), fixtures = new Acc(), netVertices = [];
  const postColor = new THREE.Color('#474f50'), tape = new THREE.Color('#eeeae0');
  const green = new THREE.Color('#687c66'), blue = new THREE.Color('#55798d');
  for (const apron of APRONS) addFlatPoly(surface, apron, null, 0.073, green);
  addFlatPoly(surface, ENTRY, null, 0.074, new THREE.Color('#b0aea2'));
  const white = new THREE.Color('#e2e2d4');
  const courts = duPontCourts(world.data);
  for (const { p } of courts) {
    addFlatPoly(squares, p, null, 0.075, blue);
    addCourtPaint(lines, p, white);
    const net = tennisNetLayout(p);
    if (!net) continue;
    const y = .077, yaw = Math.atan2(-net.uz, net.ux);
    for (const sign of [-1,1]) {
      const [x,z]=net.at(sign*net.half);
      addBox(fixtures,x,y+1.07/2,z,.10,1.07,.10,yaw,postColor);
    }
    // Twelve shallow sections approximate the smooth white top tape.
    for(let i=0;i<12;i++){
      const u=-net.half+2*net.half*i/12,v=-net.half+2*net.half*(i+1)/12;
      const [x,z]=net.at(u),[xx,zz]=net.at(v);
      fixtures.quad([x,y+net.height(u)-.035,z],[xx,y+net.height(v)-.035,zz],
        [xx,y+net.height(v)+.035,zz],[x,y+net.height(u)+.035,z],tape);
    }
    const segments=tennisNetSegments(net,world.quality);
    for(let i=0;i<segments.length;i+=2){const [x,z]=net.at(segments[i]);netVertices.push(x,y+segments[i+1],z);}
  }
  const group = new THREE.Group();
  group.name = 'du Pont court paving and lines';
  for (const [acc, units, name] of [
    [surface, -9, 'Acrylic and concrete aprons'],
    [squares, -11, 'Blue doubles courts'],
  ]) {
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: units,
    });
    const mesh = new THREE.Mesh(acc.geometry(), material);
    world.lawnPlacement?.addGround(mesh.geometry, true);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  fieldPaint(group, lines, 'Doubles and service court markings', world.quality);
  if (!fixtures.empty) {
    const mesh=new THREE.Mesh(fixtures.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,side:THREE.DoubleSide}));
    mesh.name='du Pont tennis net posts and white tape';group.add(mesh);
  }
  if(netVertices.length){
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(netVertices,3));
    const mesh=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:'#343938',transparent:true,opacity:.72,depthWrite:false}));
    mesh.name='du Pont tennis net mesh';group.add(mesh);
  }
  world.group.add(group);
}
