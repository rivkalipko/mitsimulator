import * as THREE from 'three';
import { Acc, addBox } from './world.js';

// Changes to the mapped centerlines apply before paving, street furniture,
// the minimap and the pedestrian network are built. Move shared vertices
// together so that adjoining ways still meet after the correction.
const frame = (x,z,ux,uz) => (u,v) => [x+u*ux-v*uz,z+u*uz+v*ux];
const stud = frame(-240.6,100.1,.9121,-.4099);
const picower = frame(56.5,-273.7,8.6/Math.hypot(8.6,5.7),-5.7/Math.hypot(8.6,5.7));
const west = frame(188.1,43.1,.9121,-.4099);
const east = frame(249.7,13.9,.9121,-.4099);

const entry = (x,z,dx,dz) => frame(x,z,dx/Math.hypot(dx,dz),dz/Math.hypot(dx,dz));
const pierce = entry(-47.45,142.05,1.9,4.3);
const bush = entry(-13.95,-27.05,1.1,2.5);

const nodes = [
  // Match the twin staircase axes and the paved apron in west-site-details.
  [-187.8,77.2,...stud(60.09,.7)], [-188.1,76.5,...stud(60.09,.1)],
  [-218.6,90.2,...stud(22.73,.1)],
  [-200,85.6,...stud(59.7,3.05)], [-196.5,84.2,...stud(52.45,3.05)],
  [-205.1,87.8,...stud(23.1,3.05)], [-208.9,89.6,...stud(29.95,3.05)],
  [-202.6,86.8,...stud(40.16,7.95)],

  // Straighter approaches to Hayden's two switchbacks and the connector.
  [182.1,44.6,...west(-5.66,-1.14)], [173.8,48.3,...west(-14.55,-1.14)],
  [174.4,49.6,...west(-14.55,.32)], [188.4,43.4,...west(-.39,.62)],
  [188.7,44.1,...west(.15,.62)], [190.2,46.6,...west(1.06,.62)],
  [187.2,41,...west(0,-2.96)], [181.6,43.4,...west(-5.66,-2.45)], [180.1,40.3,...west(-5.66,-5.9)],
  [250.5,14.8,...east(.12,1.98)], [258.9,10.9,...east(9.47,1.28)],
  [257.1,6.8,...east(9.47,-3.4)], [248.7,10.4,...east(.15,-3.4)],

  [251.4,16.7,...east(.14,2.60)],

  // Thresholds, recesses and rail ends.
  [133.8,-177.4,134,-175.65], [188.5,-228.7,190.2,-228.7],
  [-101.2,41.6,-101.55,41.55], [-100.7,42.7,-101.62,41.74],
  [33.1,-165.7,33.6,-165.14], [33.3,-165.7,33.62,-164.98],
  [94.9,-63.3,94.86,-62.76], [95.2,-62.8,95.04,-62.52],
  [447.5,-174.6,443.49,-174.84], [444,-174.9,442.64,-174.94],
  [403.7,-248.2,403.85,-244.6],
  [398,-247.2,398.62,-245.18], [408.9,-249.6,408.55,-244.12],
  [-475.5,-53.6,-476.65,-54.14], [-479,-56.3,-478.03,-56.34],
  [827.7,-181.9,827.57,-182.19], [826.7,-181.5,826.56,-181.79], [820.8,-178.8,820.55,-179.34], [813.3,-175.6,813.12,-175.99],
  [504.3,-58.3,504.3,-58.2], [499,-56.8,498.6,-56.8], [507.2,-58.9,507.2,-58.92],
  // Cambridge approaches to the bridge, piers and sailing pavilion.
  [-17.3,287.2,-18.56,287.64], [770,-67.9,769.54,-68.82],
  [386.3,104.3,386.09,103.54], [267.5,158.1,267.8,158.8],
  // Garage walk and building setbacks.
  [55.4,-506.6,55.92,-506.54], [57.6,-530,58.55,-529.91], [58,-533.7,59.03,-533.59],
  [58.5,-539.5,59.47,-539.41], [58.9,-544.6,59.65,-544.53],
  [636.6,-566.4,636.78,-567.31], [645.7,-565.3,645.77,-566.07],
  [19.9,175.9,19.49,175.11], [40.2,166.6,39.92,165.98],
  [-1228,-583.5,-1228.98,-582.33], [-559.7,-490,-559.74,-489.41],
  [-740.7,-91.7,-741.06,-91.25], [-371.7,-483.8,-371.02,-483.73],
  [-638.3,-112.3,-638.64,-112.98], [-591,-140.8,-591.32,-141.34],
  [482,-342.9,481.46,-342.97], [484.8,-355.3,484.04,-355.43],
  [477.7,-368.9,477.66,-365.14], [485.5,-366.1,485.46,-363.82],
  [485.3,-363.6,485.07,-362.67], [477.7,-363.6,477.46,-363.5],
];

// Intermediate points keep long walks parallel to the curb without moving
// crossings at either end. Keys are the original segment's two endpoints.
const bends = [
  [-181,92.7,-187.8,77.2,...stud(59.91,7.75)],
  [-211.5,106.7,-218.6,90.2,...stud(23.07,7.75)],
  [-479,-56.3,-483.7,-60.1, -479.43,-58.62],
  [-164.1,62.8,-134,55.4, -145.4,58.98,-139.5,57.43],
  [-202.6,207.5,-302.1,248.38, -277.6,239.38,-286.5,243.72,-293.4,245.89],
  [-37.3,-191.7,13,-226.7, -23.4,-200.56,-10,-209.38,3.52,-218.24],
  [590.3,13.1,570.8,22, 580.28,16.69,575.2,19.18],
  [358.5,117.1,332.2,128.9, 344.03,122.06,334.91,126.23],
  [770,-67.9,722.1,-46.8, 742,-56.34],
  [-954.3,-454.3,-977.7,-473.1, -971.42,-467.34,-975.12,-470.39],
  [-1110.5,-475.7,-1006.5,-391.3, -1097,-465.53,-1084,-455],
  [-360.4,-521.5,-371.7,-483.8, -361.21,-516.61],
  [-985.1,-16.6,-960.1,3.3, -981,-12.47,-973.64,-6.61],
  [-379.2,-389.2,-380.7,-364.9, -378.64,-382.81],
  [641.6,-220.6,647.5,-281, 644.85,-248.88,646.61,-265.74],
  [281.1,-496.7,293.6,-518.5, 290.84,-512.05],
  [400.6,-462.4,498.6,-405.8, 434.3,-443.93,442.4,-439.25],
];

export function prepareCambridgePaths(data) {
  preparePassages(data);
  const shifts = new Map(nodes.map(([x,z,...point]) => [x+','+z,point]));
  const segments = new Map(bends.map(([x,z,u,v,...middle]) => [[x,z,u,v].join(','),middle]));
  for (const r of data.R) {
    if (!['footway','steps','path','cycleway','pedestrian','service'].includes(r.k)) continue;
    const p = r.p;
    // MIT's 2024 aerial photograph of the river-facing entrance shows
    // an unusually broad central paved walk, roughly twice the side walks.
    // https://news.mit.edu/2024/mit-security-studies-program-launches-nuclear-security-policy-center-0904
    // Approximate width (not a surveyed dimension); keep the mapped
    // centerline and its connections at the sidewalk and transverse walk.
    if (r.k === 'footway' && p.length === 6 &&
        p[0] === 83.4 && p[1] === 146.3 && p[2] === 94.9 &&
        p[3] === 172.9 && p[4] === 95.3 && p[5] === 174) r.w = 5;
    if (p[0] === -64.7 && p[1] === 148.7) {
      r.p = [-64.7,148.7,...pierce(0,3.38)];
    } else if (p[0] === -46.3 && p[1] === 142.6) {
      r.p = [...pierce(0,3.38), ...pierce(0,.75)];
    } else if (p[0] === -17.5 && p[1] === -22.9 && p[2] === -17) {
      r.p = [-17.5,-22.9, -17.96,-24.27,...bush(0,3.38)];
    } else if (p[0] === -12.8 && p[1] === -27.2) {
      r.p = [...bush(0,3.38),...bush(0,.75)];
    } else if (p[0] === -196.5 && p[1] === 84.2) {
      r.p = [...stud(52.45,3.05), ...stud(41.2,2.8), ...stud(29.95,3.05)];
    } else if (p[0] === -205.1 && p[1] === 87.8 && r.k === 'footway') {
      r.p = [...stud(23.1,3.05), ...stud(23.1,7.95), ...stud(40.16,7.95), ...stud(59.7,7.95), ...stud(59.7,3.05)];
    } else if (p[0] === 71.8 && p[1] === -265.3 && p[2] === 69.4) {
      // Climb both actual flights at Picower, across the paved strip between lawns.
      r.p = [...p.slice(0,2), ...picower(4,11.7), ...picower(4,6.85),
        ...picower(26,6.85), ...picower(32.6,9.12), ...picower(34,9.12),
        ...picower(34,13.6), ...picower(38.4,13.6), ...p.slice(4)];
    } else {
      const path = [];
      for (let i=0; i<p.length; i+=2) {
        const node = shifts.get(p[i]+','+p[i+1]);
        if (node) path.push(...node); else path.push(p[i],p[i+1]);
        if (i+2 >= p.length) continue;
        const bend = segments.get(p.slice(i,i+4).join(','));
        if (bend) path.push(...bend);
      }
      r.p = path;
    }
  }
}


// Each covered connection has a walk on both sides, with its ends on the
// two opposing walls. Preserve the full upper footprint and split only
// the ground storey. The standard building mesher closes the soffit and
// renders the same returns used for collision. Width and clearance are
// inferred from the approach widths, not measured portal dimensions.
function preparePassages(data) {
  function passage(x, z, count, cut, lower) {
    const b = data.B.find(b => b.p[0] === x && b.p[1] === z && b.p.length === count*2 && !b.m);
    if (!b) return;
    const pieces = lower(b.p);
    for (const p of pieces) data.B.push({ ...b, p, part:1, h:cut });
    b.m = cut;
  }
  // Albany Street, the short link between the two Pilgrim Street wings,
  // the Kendall Hotel, and the passage through the 100 Memorial forecourt.
  passage(-244.6,-280.7,8,3.35, p => [
    [...p.slice(2,10), -257.8132,-283.2782, -244.4348,-282.2418],
    [...p.slice(10), -244.7511,-279.1571, -258.1246,-280.193],
  ]);
  passage(-820.2,-185.2,82,3.44, p => [
    [...p.slice(0,62), -802.0597,-230.3828, -805.3484,-232.974, ...p.slice(156)],
    [...p.slice(64,154), -803.4505,-235.4252, -800.165,-232.8366],
  ]);
  passage(420.5,-288,20,3.4, p => [
    [...p.slice(0,4), 414.84,-288.624, 412.7425,-270.2458, ...p.slice(36)],
    [...p.slice(6,34), 409.6564,-270.5443, 411.7529,-288.9132],
  ]);
  passage(492.67,-57.72,42,3.1, p => [
    [...p.slice(0,4), 502.3469,-59.3198, 505.2534,-60.0361, ...p.slice(32)],
    [...p.slice(4,32), 505.9673,-57.0193, 503.0841,-56.3087],
  ]);
}

// The two short entrance stairs formerly ran inside the exterior wall.
// Fit the door, five granite treads and landing to each existing recess.
export function buildCampusEntries(world) {
  const acc = new Acc();
  const granite = new THREE.Color('#ada799'), nosing = new THREE.Color('#d5cdbd');
  const bronze = new THREE.Color('#4b4b43'), glass = new THREE.Color('#33444c');
  for (const at of [pierce,bush]) {
    const [cx,cz] = at(0,0), [tx,tz] = at(1,0);
    const angle = Math.atan2(cz-tz,tx-cx);
    function box(u,v,y,w,h,d,color) {
      const [x,z] = at(u,v);
      addBox(acc,x,y,z,w,h,d,angle,color);
    }
    const width = at === pierce ? 2.92 : 2.44;
    for (let i=0; i<=5; i++) {
      const v = i === 0 ? 0 : 1.22+(i-1)*.36;
      const depth = i === 0 ? 1.22 : .36, y = .06 + .16*(i === 0 ? 5 : 6-i);
      const ring = [-1,1].flatMap(sign => {
        const u = sign*width/2;
        return [...at(u,sign<0?v:v+depth), ...at(u,sign<0?v+depth:v)];
      });
      box(0,v+depth/2,y/2,width,y,depth,granite);
      if (i) box(0,v+depth-.025,y+.004,width,.008,.05,nosing);
      world.addWalkSurface(ring,y);
      const xs=[ring[0],ring[2],ring[4],ring[6]], zs=[ring[1],ring[3],ring[5],ring[7]];
      world.indexSolid({ring, holes:[], i:-1, base:0, top:y, wallTop:y, roof:'flat',
        minx:Math.min(...xs),maxx:Math.max(...xs),minz:Math.min(...zs),maxz:Math.max(...zs)});
    }
    // Twin glazed leaves with transom and recessed pull bars.
    box(0,.055,2.31,2.22,2.9,.12,nosing);
    box(0,.126,2.27,1.98,2.82,.06,bronze);
    for (const sign of [-1,1]) {
      box(sign*.475,.168,2.08,.85,1.98,.033,glass);
      box(sign*.475,.168,3.39,.85,.36,.033,glass);
      box(sign*.14,.202,1.89,.037,.46,.065,nosing);
    }
  }
  const mesh = new THREE.Mesh(acc.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76}));
  mesh.name = 'Pierce and Bush side stairs';
  mesh.castShadow = mesh.receiveShadow = true;
  world.group.add(mesh);
}
