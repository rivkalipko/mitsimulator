import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Acc, addBox, addFlatPoly, hash1, pip, projectedHeight } from './world.js';
import { FacadeAcc, G, MAT, T } from './facade.js';
import { STATA_FINISH } from './stata-finish.mjs';
import { STATA_POINTS } from './stata-geometry.js';
import { buildDreyfoosBays, dreyfoosBaySections } from './stata-dreyfoos-bays.js';

const originX = 60.7, originZ = -230.9;
const length = Math.hypot(10.2, 24);
const ux = 10.2 / length, uz = 24 / length;
const angle = Math.atan2(ux, uz);
const soffit = 5.08;
const color = value => new THREE.Color(value);

// Cross sections of the Vassar driveway and covered walk to Compton Court.
// Under the roof, tie the two visible ground-survey profiles together.
const sections = [
  [-3.05, -5.70, 8.85, .150],
  [3.40, -5.70, 7.70, .166],
  [8.90, -4.62, 4.37, .204],
  [26.62, -4.12, 4.37, .244],
  [31.30, -3.64, 7.45, .221],
  [34.60, -3.58, 7.45, .069],
];
const point = (side, y, along) => [originX + uz * side + ux * along, y, originZ - ux * side + uz * along];
export const stataDreyfoosSections = dreyfoosBaySections(point);
const plan = (side, along) => [originX + uz * side + ux * along, originZ - ux * side + uz * along];
const station = (x, z) => (x - originX) * ux + (z - originZ) * uz;
const polygons = sections.slice(1).map(([d1, l1, r1, high], i) => {
  const [d0, l0, r0, low] = sections[i];
  const ring = [...plan(l0, d0), ...plan(r0, d0), ...plan(r1, d1), ...plan(l1, d1)];
  return { d0, d1, l0, l1, r0, r1, low, high, ring };
});
// The plaza fans out after the soffit ends. Its paving outline does not cut walls.
const coveredPassage = polygons.slice(0, 3);

export function registerStataPassage(site) {
  for (const { ring, d0, d1, low, high } of polygons) {
    site.add(ring, (x, z) => THREE.MathUtils.lerp(low, high, THREE.MathUtils.clamp((station(x, z) - d0) / (d1 - d0), 0, 1)), 'deck');
  }
}

// The survey fills the recessed lobby all the way down to the portal.
const lobbyScanFaces = new Set([279, 280, 883, 884, 885, 886, 887, 888, 889, 890, 891, 892]);
const canopyClearance = 8.68;
// The enclosed link begins at the glazing. Its projecting soffit and the
// thinner folded canopy in front have their own walkable collision surfaces.
export const linkOutline = [
  ...[791,793].flatMap(i => [STATA_POINTS[i*3],STATA_POINTS[i*3+2]]),
  ...plan(4.37,26.38), ...plan(4.37,9.05), ...plan(-.75,9.05),
];
export const isDreyfoosCanopyFace = id => lobbyScanFaces.has(id);

export function withinStataPassage(x, y, z) {
  if (y > soffit + .065 || x < 51 || x > 82 || z < -239 || z > -200) return false;
  return coveredPassage.some(({ ring }) => pip(x, z, ring));
}

function splitFace(face, distance) {
  const eps = .000001;
  const inside = [], outside = [];
  for (let i = 0; i < face.length; i++) {
    const a = face[i], b = face[(i + 1) % face.length];
    const da = distance(a), db = distance(b);
    if (da >= -eps) inside.push(a);
    if (da <= eps) outside.push(a);
    if ((da > eps && db < -eps) || (da < -eps && db > eps)) {
      const boundary = a.clone().lerp(b, da / (da - db));
      inside.push(boundary);
      outside.push(boundary);
    }
  }
  return [inside, outside];
}

const side = p => (p.x - originX) * uz - (p.z - originZ) * ux;
const along = p => station(p.x, p.z);
// The roof triangles span both the enclosed lobby and the opening.
// Split along the glazing and the brick jamb, not the survey diagonals.
export function lobbySections(vertices, id, floor) {
  if (![1609,1611,1612,1616,1636,1637,1642].includes(id)) return null;
  const sections = [];
  const keep = (face, base) => {
    if (face.length >= 3) sections.push({face,base});
  };
  const [east, recess] = splitFace(vertices, p => side(p) - 8.03);
  const [link, entry] = splitFace(recess, p => along(p) - 9.05);
  const [behind, front] = splitFace(entry, p => along(p) - 4.61);
  const [lobby, walk] = splitFace(behind, p => side(p) - 4.32);
  for (const face of [east, link, lobby]) keep(face, floor);
  for (const face of [front, walk]) keep(face, canopyClearance);
  return sections;
}

const passageCuts = coveredPassage.map(({ d0, d1, l0, l1, r0, r1 }) => {
  const fraction = p => (along(p) - d0) / (d1 - d0);
  return [
    p => along(p) - d0, p => d1 - along(p), p => soffit - p.y,
    p => side(p) - THREE.MathUtils.lerp(l0, l1, fraction(p)),
    p => THREE.MathUtils.lerp(r0, r1, fraction(p)) - side(p),
  ];
});

// Subtract the opening from the surveyed façade. The same survey sections
// are cut below this soffit in the collision geometry in stata-geometry.js.
export function cutStataPassage(vertices, id) {
  if (lobbyScanFaces.has(id)) {
    // These two recessed survey walls cross the tallest canopy folds.
    const clearance = id >= 889 && id <= 892 ? 10.25 : canopyClearance;
    const [upper] = splitFace(vertices, p => p.y - clearance);
    return upper.length < 3 ? [] : [upper];
  }
  if (vertices.every(p => p.y >= soffit) || vertices.every(p => p.x < 51) || vertices.every(p => p.x > 82) ||
      vertices.every(p => p.z < -239) || vertices.every(p => p.z > -200)) return [vertices];
  let faces = [vertices];
  for (const planes of passageCuts) {
    faces = faces.flatMap(face => {
      if (planes.some(plane => face.every(p => plane(p) <= 0))) return [face];
      const remainder = [];
      for (const plane of planes) {
        const [inside, outside] = splitFace(face, plane);
        if (outside.length >= 3) remainder.push(outside);
        if (inside.length < 3) break;
        face = inside;
      }
      return remainder;
    });
  }
  return faces;
}

function pavingTexture() {
  const size = 128, rows = 8, columns = 9, pixels = new Uint8Array(size * size * 4);
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const rz = z * rows / size, row = Math.floor(rz);
    const rx = x * columns / size + (row % 2) * .5;
    const gap = rz % 1 < .078 || rx % 1 < .086;
    const variation = hash1(Math.floor(rx) % columns + row * 13) * 21 + hash1(x * 13 + z * 209) * 8;
    const i = (x + z * size) * 4;
    const shade = gap ? 87 : 117 + variation * 0.8;
    pixels.set([shade - 4, shade, shade + 2, 255], i);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function metalTubes(group) {
  const steel = new THREE.MeshStandardMaterial({ color: 0xb7b7b2, metalness: .56, roughness: .42 });
  const batches = new Map();
  const up = new THREE.Vector3(0, 1, 0);
  const tube = (a, b, radius, endRadius = radius, material = steel, sides = 12, ceiling) => {
    const start = new THREE.Vector3(...point(...a)), end = new THREE.Vector3(...point(...b));
    const direction = end.clone().sub(start);
    const geometry = new THREE.CylinderGeometry(endRadius, radius, direction.length(), sides);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()));
    geometry.translate(...start.lerp(end, .5));
    if (ceiling) {
      const p = geometry.attributes.position;
      const v = new THREE.Vector3();
      for (let i=0; i<p.count; i++) {
        if (p.getY(i) < (a[1]+b[1])/2) continue;
        v.fromBufferAttribute(p,i);
        p.setY(i,ceiling(v.x,v.z)+.01);
      }
      geometry.computeVertexNormals();
    }
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(geometry);
  };
  const finish = () => {
    for (const [material, parts] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  };
  return { tube, finish };
}

export function buildStataPassage(world) {
  const group = new THREE.Group();
  group.name = 'Stata Dreyfoos entrance and Vassar to Compton Court passage';
  const glazing = new Acc(), walls = new Acc(), sheets = new Acc(), canopySoffit = new Acc();
  const trim = new Acc(), paving = new Acc(true), lights = new Acc();
  const masonry = new FacadeAcc();
  const concrete = color('#a29c90'), shadow = color('#575653'), trimColor = color('#5e6b70');
  const silver = color('#c9ccca'), bright = color('#b5bab9');
  const stoneEdge = color('#827f78'), white = color('#ffffff');
  const { tube, finish } = metalTubes(group);
  const box = (acc, s, y, d, w, h, depth, tint) => addBox(acc, ...point(s, y, d), w, h, depth, angle, tint);

  for (const { d0, d1, l0, l1, r0, r1, low, high } of polygons) {
    const corners = [[l0, low, d0], [l1, high, d1], [r1, high, d1], [r0, low, d0]];
    const lowest = (i) => point(corners[i][0], .039, corners[i][2]);
    const surface = corners.map(([s,y,d]) => point(s, y + .006, d));
    for (const i of [0, 1, 2, 0, 2, 3]) {
      paving.v(...surface[i], 0, 1, 0, white, corners[i][0] / 1.45, corners[i][2] / 1.52);
    }
    walls.quad(surface[0],lowest(0),lowest(1),surface[1],stoneEdge);
    walls.quad(surface[2],lowest(2),lowest(3),surface[3],stoneEdge);
    if (d0 === sections[0][0]) walls.quad(surface[3],lowest(3),lowest(0),surface[0],stoneEdge);
    if (d1 === sections.at(-1)[0]) walls.quad(surface[1],lowest(1),lowest(2),surface[2],stoneEdge);
  }

  const ceiling = [[-0.4,3.4], [7.65,3.4], [4.37,8.90], [4.37,26.50], [-3.91,26.50],
    [-4.40,9.33], [-3.89,9.13], [-.52,8.98]].flatMap(([s,d]) => plan(s,d));
  addFlatPoly(walls, ceiling, null, soffit, shadow, false);
  addFlatPoly(walls, ceiling, null, soffit + .08, shadow);
  for (let i = 0; i < ceiling.length; i+=2) {
    const j = (i+2) % ceiling.length;
    walls.quad([ceiling[i],soffit,ceiling[i+1]], [ceiling[i],soffit+.08,ceiling[i+1]],
      [ceiling[j],soffit+.08,ceiling[j+1]], [ceiling[j],soffit,ceiling[j+1]], shadow);
  }
  // The adjacent Fairchild wall forms the west side of the underpass.
  box(walls, -3.93, 2.63, 17.96, .74, 4.87, 17.24, concrete);
  const returnEdge = [plan(-3.56, 9.32), plan(-3.56, 26.59)];
  world.addRail(...returnEdge[0], ...returnEdge[1], .16, soffit, .16);
  for (const d of [9.8, 14.1, 18.43, 22.74, 26.45]) {
    box(trim, -3.549, 2.63, d, .012, 4.85, .024, color('#817d73'));
  }

  // The curtain wall meets the surveyed brick jamb at the Compton Court end.
  const glazingStart = 4.70, glazingEnd = 26.41, bayCount = 11;
  const glazingMid = (glazingStart + glazingEnd) / 2;
  const span = glazingEnd - glazingStart, pitch = span / bayCount;
  box(walls, 4.52, 2.62, glazingMid, .18, 4.96, span, shadow);
  for (let b = 0; b < bayCount; b++) {
    const d = glazingStart + (b + .5) * pitch;
    const tint = color('#31454a').lerp(color('#779496'), .19 + .34 * hash1(b + 93));
    for (const [lo, hi] of [[.27,2.62],[2.72,4.93]]) {
      box(glazing, 4.40, (hi + lo) * .5, d, .15, hi - lo, pitch - .042, tint);
    }
  }
  for (let b = 0; b <= bayCount; b++) {
    box(trim, 4.29, 2.62, glazingStart + b * pitch, .19, 4.94, .071, trimColor);
  }
  for (const [y, height] of [[.226,.145],[2.67,.128],[5.006,.188]]) {
    box(trim, 4.29, y, glazingMid, .20, height, span, trimColor);
  }
  world.addRail(...plan(4.38, glazingStart), ...plan(4.38, glazingEnd), .14, soffit, .18);
  // Below the link, carry the collision around the two stepped masonry returns.
  const jamb = [[4.38,26.37], [5.18,26.34], [5.18,28.68], [8.48,28.61]];
  for (let i = 1; i < jamb.length; i++) {
    world.addRail(...plan(...jamb[i - 1]), ...plan(...jamb[i]), .10, soffit, .24);
  }
  const lobbyFront = 4.70;
  const lobbyStone = { type:T.PLAIN, mat:MAT.BRICK, wall:color('#a5744e'), frame:bright, seed: 2.3,
    bayW:3.0, floorH:3.8, winW:.4, winH:.6, top:8.70, tint:1, mcols:1, mrows:1,
    plinth:0, attic:0, ground:G.SAME, pil:0 };
  const brickReturn = [[8.03,.13],[8.28,.13],[8.28,9.10],[8.03,9.10]].flatMap(([s,d]) => plan(s,d));
  masonry.walls(brickReturn, .14, canopyClearance + .12, lobbyStone);
  box(walls, 6.195, 7.91, lobbyFront + .12, 3.75, 1.63, .42, shadow);
  box(walls, 6.08, 8.71, 7.24, 3.98, 3.15, 4.75, color('#6f7270'));
  box(walls, 6.08, 3.66, lobbyFront + .12, 3.44, 7.02, .16, shadow);
  for (let j = 0; j < 6; j++) {
    const s = 4.66 + j * .56;
    const door = j === 2 || j === 3;
    const tint = color('#354345').lerp(color('#718889'), .14 + hash1(j + 84) * .28);
    for (const [lo, hi] of [[.24,2.66],[2.74,4.90],[4.99,7.09]]) {
      box(glazing, s, (hi + lo) * .5, lobbyFront, .535, hi - lo, .16, tint);
    }
    if (door) box(trim, s, 1.17, lobbyFront - .105, .53, .048, .031, silver);
    box(trim, s - .28, 3.67, lobbyFront - .073, .042, 6.96, .047, trimColor);
  }
  for (const y of [.24,2.70,4.945,7.13]) box(trim, 6.07, y, lobbyFront - .084, 3.41, .102, .061, trimColor);
  box(trim, 7.776, 3.68, lobbyFront - .078, .062, 6.95, .05, trimColor);
  box(trim, 7.91, 3.69, lobbyFront, .24, 6.98, .22, trimColor);
  world.addRail(...plan(4.38,lobbyFront), ...plan(8.03,lobbyFront), .14, 7.14, .15);
  world.addRail(...plan(8.13,.17), ...plan(8.13,9.10), .14, canopyClearance, .23);

  // Turn the entrance glazing around the corner beneath the rear folds.
  // It meets the corridor ceiling at 5.08 m and the lintel at 7.095 m.
  box(walls,4.48,6.09,6.92,.19,2.04,4.65,shadow);
  for (let j=0; j<4; j++) {
    box(glazing,4.36,6.13,5.20+j*1.12,.08,1.93,1.082,color('#435b61'));
    box(trim,4.32,6.13,4.64+j*1.12,.06,1.97,.045,silver);
  }
  box(trim,4.32,5.145,6.90,.09,.106,4.54,trimColor);

  // The glazed link above the opening reads as a horizontal slot behind the folded canopy.
  box(walls, -.08, 5.26, 9.14, 8.40, .37, .34, shadow);
  box(walls, -.08, 6.24, 9.36, 8.38, 1.62, .25, trimColor);
  box(walls, -.08, 8.30, 9.37, 8.38, 2.49, .49, shadow);
  box(walls, 6.18, 6.22, 9.44, 4.15, 2.23, .34, shadow);
  for (let j = 0; j < 9; j++) {
    const s = -3.80 + j * .90;
    const tint = color('#405057').lerp(color('#71939b'), hash1(j * 8.1) * .53);
    box(glazing, s, 6.33, 9.15, .87, 1.72, .14, tint);
    box(trim, s - .45, 6.34, 9.06, .052, 1.84, .105, trimColor);
  }
  for (const y of [5.45,7.23]) box(trim, -.20, y, 9.05, 8.18, .069, .12, trimColor);

  const panels = [], sheetEdges = new Set();
  const underside = color('#444a47');
  const panel = (corners, tint) => {
    const top = corners.map(v => point(...v));
    const bottom = corners.map(([s,y,d]) => point(s,y - .135,d));
    panels.push(top);
    sheets.quad(...top, tint);
    sheets.quad(bottom[0],bottom[3],bottom[2],bottom[1], underside);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const key = [String(corners[i]), String(corners[j])].sort().join('|');
      if (sheetEdges.has(key)) continue;
      sheetEdges.add(key);
      sheets.quad(top[i],top[j],bottom[j],bottom[i], bright);
      tube(corners[i], corners[j], .05);
    }
  };
  // Corrugated panels over the entrance pitch down from two steep, offset ridges.
  const left = [[9.43,5.82,-2.59], [4.28,6.33,-4.02], [2.03,9.28,4.32], [8.25,8.68,4.66]];
  const farLeft = [[10.14,7.16,-.48],[9.43,5.82,-2.59],[8.25,8.68,4.66],[11.6,9.52,4.61]];
  const ridge = [[4.28,6.33,-4.02], [.58,8.75,-2.18], [-.14,10.18,4.72], [2.03,9.28,4.32]];
  const center = [[.58,8.75,-2.18], [-2.10,5.69,-.76], [-3.24,7.28,6.52], [-.14,10.18,4.72]];
  const right = [[-2.10,5.69,-.76], [-5.44,5.47,1.49], [-5.00,6.94,6.96], [-3.24,7.28,6.52]];
  panel(left, color('#a7afb0'));
  panel(farLeft, color('#878c85'));
  panel(ridge, color('#899598'));
  panel(center, color('#8a8e86'));
  panel(right, color('#678ea8'));

  // Close the back of the folded canopy against the lobby and the overhead
  // link. Its ceiling follows the four eaves before flattening at the link.
  const eaves = [left[3], left[2], ridge[2], center[2], right[2]];
  const linkEdge = [[8.03, 7.74, 9.29], [2.03, 7.74, 9.29], [-.14, 7.74, 9.29],
    [-3.24, 7.74, 9.29], [-4.40, 7.74, 9.29]];
  const eaveTop = eaves.map(eave => point(...eave));
  const eaveBottom = eaves.map(([s,y,d]) => point(s,y - .135,d));
  const linkTop = linkEdge.map(edge => point(...edge));
  const linkBottom = linkEdge.map(([s,y,d]) => point(s,y - .135,d));
  for (let i = 1; i < eaves.length; i++) {
    const cap = [eaveTop[i - 1], eaveTop[i], linkTop[i], linkTop[i - 1]];
    panels.push(cap);
    canopySoffit.quad(...cap, trimColor);
    canopySoffit.quad(eaveBottom[i - 1], linkBottom[i - 1], linkBottom[i], eaveBottom[i], underside);
  }
  // The returns close the angled side seams between the new ceiling and the
  // existing walls, above the pedestrian opening.
  canopySoffit.quad(eaveTop[0], linkTop[0], linkBottom[0], eaveBottom[0], bright);
  canopySoffit.quad(eaveTop[4], eaveBottom[4], linkBottom[4], linkTop[4], bright);
  canopySoffit.quad(eaveBottom[4], point(-5.00, 5.12, 6.96),
    point(-4.40, 5.12, 9.29), linkBottom[4], underside);
  const mix = (a, b, t) => a.map((v,k) => THREE.MathUtils.lerp(v, b[k], t));
  for (const [corners, count] of [[left,39],[farLeft,17],[ridge,25],[center,28],[right,26]]) {
    for (let i = 1; i < count; i++) {
      // The two triangles are not coplanar. Bend each rib at the same
      // diagonal as the sheet so it cannot float above the metal.
      const rib = (a,b) => {
        const p = mix(corners[a],corners[b],i/count);
        p[1] += .008;
        return p;
      };
      const joint = rib(0,2);
      tube(rib(0,1),joint,.009,.009,undefined,6);
      tube(joint,rib(3,2),.009,.009,undefined,6);
    }
  }
  const ribs = new THREE.MeshStandardMaterial({ color:0x5a625d, metalness:.38, roughness:.58 });
  for (const [a,b] of [
    [[6.0,5.1,1.82],[4.3,6.24,-3.92]],[[5.9,5.35,2.09],[9.37,5.74,-2.52]],
    [[-4.15,4.92,6.62],[-5.38,5.40,1.52]], [[-3.93,5.61,6.27],[-2.12,5.60,-.62]],
    [[3.32,5.01,9.84],[.58,8.55,-2.02]],
  ]) tube(a,b,.073,.057,ribs,8);

  const shells = buildDreyfoosBays(world, group, point);

  const columns = [
    [[6.24,.151,.80],[5.17,7.54,2.58],.54,.49],
    [[-4.33,.191,6.90],[-3.92,6.79,5.94],.57,.47],
    [[3.40,.212,10.39],[3.25,5.05,9.72],.39,.34],
  ];
  const deck = panels.flatMap(panel => {
    const [a,b,c,d] = panel.map(([x,y,z]) => new THREE.Vector3(x,y-.135,z));
    return [[a,b,c],[a,c,d]];
  });
  const undersideAt = projectedHeight(deck,soffit);
  for (const [a,b,r,t] of columns) {
    const top = b[2]>9.5 ? () => soffit : undersideAt;
    tube(a,b,r,t,undefined,16,top);
    const h = top(...plan(b[0],b[2]));
    // The shaft leans away from the pavement. Follow its axis up to the
    // roof instead of projecting its footprint through the entire façade.
    const n = Math.ceil((h-a[1])/.45);
    for (let i=0; i<n; i++) {
      const lo=mix(a,b,i/n), hi=mix(a,b,(i+1)/n);
      world.addRail(...plan(lo[0],lo[2]),...plan(hi[0],hi[2]),
        a[1]+(h-a[1])*i/n,a[1]+(h-a[1])*(i+1)/n,2*THREE.MathUtils.lerp(r,t,i/n));
    }
  }

  const yellow = new THREE.MeshStandardMaterial({ color: 0xd6ac40, roughness: .73 });
  for (const [s,d,y] of [[-3.66,5.37,.180],[5.48,1.93,.15],[3.22,6.15,.19],[-2.47,9.11,.20],[2.76,26.07,.24]]) {
    tube([s,y,d],[s,y+.91,d],.061,.052,yellow,10);
    world.addRail(...plan(s, d - .02), ...plan(s, d + .02), y, y + .91, .12);
  }
  const rackMaterial = new THREE.MeshStandardMaterial({ color: 0x454947, metalness: .26, roughness: .62 });
  for (const [s,d,y] of [[7.62,1,.137],[7.73,1.87,.147],[7.84,2.73,.157],[3.69,28.15,.237],[3.91,29.01,.233]]) {
    const rack = [[s-.39,y,d],[s-.39,y+.69,d],[s-.29,y+.80,d],[s+.29,y+.80,d],[s+.39,y+.69,d],[s+.39,y,d]];
    for (let i = 1; i < rack.length; i++) tube(rack[i - 1],rack[i],.026,.026,rackMaterial,8);
    world.addRail(...plan(s-.39,d),...plan(s+.39,d),y,y+.80,.055);
  }
  for (const d of [5.65,9.72,14.44,19.14,23.84]) {
    box(trim, .71, 5.01, d, .64, .16, .22, trimColor);
    box(lights, .71, 4.929, d, .51, .016, .125, color('#e0d9bd'));
  }
  const addMesh = (acc, name, options, castShadow = true) => {
    const material = new THREE.MeshStandardMaterial({ vertexColors:true, ...options });
    const mesh = new THREE.Mesh(acc.geometry(), material);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  addMesh(paving,'Staggered stone setts', { map:pavingTexture(), roughness:.91, polygonOffset:true, polygonOffsetFactor:-1 }, false);
  const brickwork = new THREE.Mesh(masonry.geometry(), world.facadeMat);
  brickwork.name = 'Brick return at the Dreyfoos lobby';
  brickwork.castShadow = brickwork.receiveShadow = true;
  group.add(brickwork);
  addMesh(walls,'Board-formed returns and concrete soffit', { roughness:.86 });
  addMesh(sheets,'Folded metal entrance canopies and cantilevered bays', { roughness:.46, metalness:.27, side:THREE.DoubleSide });
  addMesh(canopySoffit,'Continuous rear canopy soffit', { roughness:.68, metalness:.18, side:THREE.DoubleSide });
  addMesh(glazing,'Dreyfoos lobby and corridor glazing', STATA_FINISH.glass);
  addMesh(trim,'Canopy framing, mullions and door hardware', { roughness:.57, metalness:.19 });
  addMesh(lights,'Recessed canopy lights', { emissive:0xffe3a0, emissiveIntensity:.31 }, false);
  finish();
  world.group.add(group);
  shells.push({ ring:ceiling, base:soffit, top:soffit + .08 });
  // The two projecting lintels modelled above the entrance glazing.
  const lintel = (l,r,d1,d2,base,top) => shells.push({
    ring:[...plan(l,d1), ...plan(r,d1), ...plan(r,d2), ...plan(l,d2)], base, top,
  });
  lintel(4.32,8.07,4.61,9.23,5.08,7.135);
  lintel(4.32,8.07,4.61,5.03,7.095,8.725);
  lintel(4.09,8.07,4.865,9.615,7.135,10.285);
  return { shells, panels };
}
