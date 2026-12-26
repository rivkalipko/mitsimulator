import * as THREE from 'three';
import { createCitgoFace, citgoTrimark } from './citgo-face.js';

const width = 18.288;
const half = width / 2;
const corner = 1.1;
const back = 1.18, front = 1.385, relief = .55;
const trimark = citgoTrimark.map(([u, v]) => new THREE.Vector2((u - .5) * width, (v - .5) * width));

function cabinetOutline() {
  const s = new THREE.Shape();
  s.moveTo(-half + corner, -half);
  s.lineTo(half - corner, -half);
  s.quadraticCurveTo(half, -half, half, -half + corner);
  s.lineTo(half, half - corner);
  s.quadraticCurveTo(half, half, half - corner, half);
  s.lineTo(-half + corner, half);
  s.quadraticCurveTo(-half, half, -half, half - corner);
  s.lineTo(-half, -half + corner);
  s.quadraticCurveTo(-half, -half, -half + corner, -half);
  return s;
}

function signFace() {
  const outline = cabinetOutline();
  outline.holes.push(new THREE.Path(trimark.slice(0, 3)));
  const flat = new THREE.ShapeGeometry(outline, 8).toNonIndexed();
  const vertex = Array.from(flat.getAttribute('position').array);
  flat.dispose();
  // The original trimark projects out of the enamel cabinet in three facets.
  for (let i = 0; i < 3; i++) {
    const a = trimark[i], b = trimark[(i + 1) % 3];
    vertex.push(a.x, a.y, 0, b.x, b.y, 0, trimark[3].x, trimark[3].y, relief);
  }
  const uv = [];
  for (let i = 0; i < vertex.length; i += 3) uv.push(vertex[i] / width + .5, vertex[i + 1] / width + .5);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertex, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function buildCitgoSign(scene, world) {
  // Suffolk's Phase II roof plan puts the cabinet perpendicular to Beacon.
  // The new center is 120 ft ENE of the previous OSM marker (node 7599402961).
  const x = -301.92, z = 1128.93, bearing = THREE.MathUtils.degToRad(109.6);
  const roof = world.groundAt(x, z, 400);
  const group = new THREE.Group();
  group.name = 'Kenmore Square CITGO sign';
  group.position.set(x, roof, z);
  group.rotation.y = bearing;
  const frames = [], colors = [];
  const upright = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const steel = '#79828a', edge = '#a9aca9', charcoal = '#53595e';

  // Register only the material volumes. The space between the steel legs
  // and around the cabinets remains traversable from the Beacon rooftop.
  const c = Math.cos(bearing), s = Math.sin(bearing);
  const plan = ([a,b]) => [x + a*c + b*s, z - a*s + b*c];
  function solid(u, v, w, d, bottom, top, outline, heights) {
    const ring = (outline || [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j]) => [u+i*w/2,v+j*d/2])).flatMap(plan);
    const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
    world.addBuilding({ i: -1, name: 'Kenmore Square CITGO sign', ref: '', kind: '', ring, holes: [],
      minx: Math.min(...xs), maxx: Math.max(...xs), minz: Math.min(...zs), maxz: Math.max(...zs),
      cx: x + u*c + v*s, cz: z - u*s + v*c, area: w*d, base: roof + bottom, top: roof + top,
      wallTop: roof + top, roof: 'flat', rh: 0, ...heights });
  }

  function box(u, y, v, w, h, d, color) {
    frames.push(new THREE.Matrix4().compose(new THREE.Vector3(u,y,v), upright, new THREE.Vector3(w,h,d)));
    colors.push(color);
  }
  function strut(a, b, section, color = steel) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    const length = direction.length();
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, direction.normalize());
    frames.push(new THREE.Matrix4().compose(start.lerp(end,.5), rotation, new THREE.Vector3(section,length,section)));
    colors.push(color);
  }

  // Glazed setback and louvered penthouse on the seven-story Beacon addition.
  box(0, 2.0, 0, 24.8, 4.0, 25.2, '#54646b');
  for (const side of [-1, 1]) {
    for (let k = -12; k <= 12; k += 2) {
      box(k, 2, side * 12.61, .11, 4.0, .10, edge);
      box(side * 12.41, 2, k, .10, 4.0, .11, edge);
    }
  }
  box(0, 4.05, 0, 25, .2, 25.4, edge);
  solid(0, 0, 25, 25.4, 0, 4.15);
  box(1, 6.4, 1.5, 16.5, 4.5, 18, charcoal);
  for (let y = 4.6; y < 8.6; y += .38) box(1, y, 1.5, 16.6, .068, 18.1, '#737b80');
  box(1, 8.7, 1.5, 16.8, .17, 18.3, '#93999a');
  solid(1, 1.5, 16.8, 18.3, 4.15, 8.785);

  const bottom = 21.336; // 40 ft historical roof clearance plus the 30 ft lift.
  const deck = bottom - 2.25, foot = 8.785;
  for (const u of [-4.15, 4.15]) for (const v of [-3.45, 3.45]) {
    box(u, foot+.14, v, .8, .28, .8, charcoal);
    box(u, (foot+deck)/2, v, .29, deck-foot, .29, steel);
    solid(u, v, .30, .30, foot, deck);
  }
  for (const [lo,hi] of [[foot+.26,14.0],[14.0,deck]]) {
    for (const side of [-1, 1]) {
      const u = 4.15*side, v = 3.45*side;
      box(0, hi, v, 8.6, .20, .18, steel);
      box(u, hi, 0, .18, .20, 7.1, steel);
      world.addRail(...plan([-4.21,v]),...plan([4.21,v]),roof+hi-.10,roof+hi+.10,.18);
      world.addRail(...plan([u,-3.46]),...plan([u,3.46]),roof+hi-.10,roof+hi+.10,.18);
      strut([-4.15,lo,v],[4.15,hi,v],.14);
      strut([4.15,lo,v],[-4.15,hi,v],.14);
      strut([u,lo,-3.45],[u,hi,3.45],.14);
      strut([u,lo,3.45],[u,hi,-3.45],.14);
    }
  }
  box(0, deck, 0, width, .18, 4.4, charcoal);
  solid(0, 0, width, 4.4, deck-.09, deck+.09);
  for (const side of [-1,1]) {
    const v = (back+front)/2*side;
    for (let i=-2; i<=2; i++) {
      const u=i*4;
      box(u, bottom-1.1, v, .20, 2.23, .18, steel);
      world.addPost(...plan([u,v]),roof+deck,roof+bottom,.11);
      if (i<2) strut([u,deck,v],[u+4,bottom,v],.14);
    }
    for (let i=-4; i<=4; i++) box(i*2.15,deck+.57,side*2.11,.056,1.06,.056,edge);
    box(0,deck+1.1,side*2.11,width,.065,.065,edge);
  }

  const art = createCitgoFace(), face = signFace();
  const cabinet = new THREE.ExtrudeGeometry(cabinetOutline(), { depth: front-back, bevelEnabled: false, curveSegments: 8 });
  // Keep the metal flush behind the LED face without depth flicker across the river.
  const rimMaterial = new THREE.MeshStandardMaterial({ color: '#889195', roughness: .6, metalness: .3,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  const badge = new THREE.PlaneGeometry(6.25, 1.1);
  const center = bottom + half;
  for (const side of [-1,1]) {
    const rotation = side === 1 ? 0 : Math.PI;
    const skin = new THREE.Mesh(cabinet, rimMaterial);
    skin.rotation.y = rotation;
    skin.position.set(0,center,side*back);
    group.add(skin);
    const board = new THREE.Mesh(face, art.material);
    board.name = side === 1 ? 'CITGO sign – east face' : 'CITGO sign – west face';
    board.position.set(0,center,side*front);
    board.rotation.y = rotation;
    group.add(board);
    // A horizontal section of the embossed triangle shrinks toward its
    // hub. Outside it, follow the same quadratic corners as the cabinet.
    const [tip,left,right,hub] = trimark;
    const outline = [[-half,back],[half,back],[half,front],[right.x,front],
      [0,front+relief],[left.x,front],[-half,front]].map(([a,b]) => [a,b*side]);
    const edgeHeight = high => (px,pz) => {
      const u = Math.abs((px-x)*c - (pz-z)*s);
      const depth = side*((px-x)*s + (pz-z)*c) - front;
      if (depth > 1e-7) {
        const y = high ? tip.y - u*(tip.y-left.y)/right.x : left.y;
        return roof + center + y + depth/relief*(hub.y - (high ? tip.y : left.y));
      }
      const t = 1 - Math.sqrt(THREE.MathUtils.clamp((half-u)/corner,0,1));
      return roof + center + (high ? 1 : -1)*(half-corner*t*t);
    };
    solid(0,side*(front+back)/2,width,front-back,bottom,bottom+width,outline,
      { baseHeight:edgeHeight(false), roofHeight:edgeHeight(true) });
    const plate = new THREE.Mesh(badge, art.badgeMaterial);
    // The illuminated badge hangs on the outside of the maintenance railing.
    plate.position.set(-side*2.25,bottom-1.13,side*2.31);
    plate.rotation.y = rotation;
    group.add(plate);
    box(-side*2.25,bottom-1.13,side*2.24,6.25,1.1,.12,charcoal);
    world.addRail(...plan([-side*2.25-3.06,side*2.24]),...plan([-side*2.25+3.06,side*2.24]),
      roof+bottom-1.68,roof+bottom-.58,.14);
    for (const u of [-7.5,-4.8,0,4.8,7.5]) {
      box(u,center,side*1.12,.15,width,.13,steel);
      if (side === 1) box(u,bottom+width-.42,0,.14,.15,2.44,edge);
    }
    for (let h=.6; h<width; h+=4.28) {
      box(0,bottom+h,side*1.12,width-.7,.15,.16,steel);
      strut([side*(half-.5), bottom+h, -1.17], [side*(half-.5), bottom+Math.min(h+4.28,width-.4),1.17],.12);
    }
  }
  const frame = new THREE.InstancedMesh(new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({ roughness: .76, metalness: .18 }), frames.length);
  frame.name = 'Beacon rooftop and CITGO steelwork';
  frames.forEach((m, i) => { frame.setMatrixAt(i,m); frame.setColorAt(i,new THREE.Color(colors[i])); });
  group.add(frame);
  scene.add(group);
  return { update: art.update };
}
