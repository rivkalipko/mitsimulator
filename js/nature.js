import { applySnowCover } from './snow-cover.mjs';
import { uploadInstancePrefix } from './instance-prefix-upload.mjs';
// Trees (instanced leaf-card crowns with wind) and a field of grass tufts that follows the player.
import * as THREE from 'three';
import { hash1 } from './world.js';
import { makeLeafTexture, makeTwigTexture, makeBarkTexture } from './textures.js';
import { fixtureLanes } from './fixture-clearance.js';
import { matureAllee, matureBranchPlan, eastCampusElm, elmBranchPlan } from './mature-tree-form.mjs';

export const windTime = { value: 0 };
// sun direction (toward the sun) and colour for leaf translucency; main.js keeps these current
export const leafSun = { dir: { value: new THREE.Vector3(0, 1, 0) }, col: { value: new THREE.Color(0, 0, 0) } };

function windify(mat, amount, mode = 'tree') {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windTime; sh.uniforms.uSunDir = leafSun.dir; sh.uniforms.uSunCol = leafSun.col;
    if (mode === 'tree') {
      sh.fragmentShader = 'uniform vec3 uSunDir; uniform vec3 uSunCol; varying vec3 vLeafW;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 V = normalize(cameraPosition - vLeafW); float back = pow(max(dot(-V, uSunDir), 0.0), 4.0);
          totalEmissiveRadiance += diffuseColor.rgb * uSunCol * (0.08 + back * 0.9); }`);
      // The normals describe the crown, independent of which side of a leaf we see.
      if (mat.side === THREE.DoubleSide) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal *= faceDirection;');
    } else if (mode === 'branch') {
      // Dither the coverage of subpixel twigs instead of turning a spray
      // of branches into a solid brown card as the viewer backs away.
      sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `
        vec3 hash = fract(gl_FragCoord.xyx * vec3(.1031,.1030,.0973));
        hash += dot(hash, hash.yzx + 33.33);
        float threshold = fract((hash.x + hash.y) * hash.z);
        if (diffuseColor.a < .07 + .91 * threshold) discard;`);
    } else if (mode === 'grass') {
      // Both sides of a blade share the meadow's upward lighting normal.
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal *= faceDirection;');
    }
    sh.vertexShader = 'uniform float uTime;\n' + (mode === 'tree' ? 'varying vec3 vLeafW;\n' : '') + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 wOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      #else
        vec4 wOrigin = vec4(0.0);
      #endif
      float ph = wOrigin.x * 0.13 + wOrigin.z * 0.11;
      float gust = sin(uTime * 0.35 + wOrigin.x * 0.01) * 0.5 + 0.5;
      float sway = (sin(uTime * 1.7 + ph) * 0.6 + sin(uTime * 2.9 + ph * 1.9) * 0.3) * (0.55 + gust * 0.6);
      ${mode === 'grass'
        ? 'float hk = position.y * position.y; transformed.x += sway * hk * ' + amount + '; transformed.z += sway * hk * ' + (amount * 0.6) + ';'
        : 'float hk = max(position.y - 2.0, 0.0); transformed.x += sway * hk * ' + amount + ' + sin(uTime * 4.0 + position.x * 3.0 + ph) * 0.03 * step(2.5, position.y); transformed.z += sway * hk * ' + (amount * 0.7) + ';'}
      ${mode === 'tree' ? `
      #ifdef USE_INSTANCING
        vLeafW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vLeafW = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif` : ''}
    `);
  };
  mat.customProgramCacheKey = () => 'wind-' + mode + amount;
}

function quad(arr, c, rx, ry, size, center, colorFn) {
  // a quad facing a random direction, normals bent outward from the crown center for soft lighting
  const n = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize();
  const t = new THREE.Vector3().crossVectors(n, Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
  const b = new THREE.Vector3().crossVectors(n, t).normalize();
  const h = size / 2;
  const corners = [[-h, -h, 0, 0], [h, -h, 1, 0], [h, h, 1, 1], [-h, h, 0, 1]];
  const pts = corners.map(([a, bb, u, v]) => ({ p: c.clone().addScaledVector(t, a).addScaledVector(b, bb), u, v }));
  for (const k of [0, 1, 2, 0, 2, 3]) {
    const p = pts[k].p; arr.pos.push(p.x, p.y, p.z); arr.uv.push(pts[k].u, pts[k].v);
    const out = p.clone().sub(center); out.y *= 0.7; out.normalize();
    const nn = out.multiplyScalar(0.85).addScaledVector(n, 0.15).normalize();
    arr.nor.push(nn.x, nn.y, nn.z);
    const col = colorFn(p); arr.col.push(col, col, col);
  }
}
function crownGeometry(seed, { rx, ry, clusters, perCluster, size, cy, mature=false }) {
  let s = seed; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const save = Math.random; Math.random = R;
  const arr = { pos: [], nor: [], uv: [], col: [] };
  const center = new THREE.Vector3(0, cy, 0);
  for (let c = 0; c < clusters; c++) {
    const a = c * 2.4 + R() * .8, el = c === 0 ? 1.32 : (R() - .42) * 1.35, rr = .56 + R() * .36;
    const cc = new THREE.Vector3(Math.cos(a) * Math.cos(el) * rx * rr, cy + Math.sin(el) * ry * rr, Math.sin(a) * Math.cos(el) * rx * rr);
    for (let i = 0; i < perCluster; i++) {
      const p = cc.clone().add(new THREE.Vector3((R() - 0.5) * rx * 0.8, (R() - 0.5) * ry * 0.7, (R() - 0.5) * rx * 0.8));
      // Redistribute some existing cards inside the crown, leaving soft
      // outer lobes and less of the uniform cotton-ball ring.
      if(mature&&i%4===0)p.lerp(center,.36);
      quad(arr, p, rx, ry, size * (0.75 + R() * 0.5), center, (q) => {
        const up = (q.y - (cy - ry)) / (2 * ry); const outk = Math.min(1, q.clone().sub(center).length() / rx);
        return Math.min(1, 0.42 + 0.38 * up + 0.32 * outk);
      });
    }
  }
  Math.random = save;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(arr.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(arr.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(arr.col, 3));
  g.computeBoundingSphere();
  return g;
}
function mergeGeos(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const total = parts.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of parts) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
function branch(from, to, r0, r1) {
  const d = new THREE.Vector3().subVectors(to, from); const len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, 6, 1, true);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(from.x, from.y, from.z);
  return g;
}
function trunkGeometry(seed, h, bare, twigs) {
  let s = seed; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const geos = [branch(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, h, 0), 0.24, 0.14)];
  const n = bare ? 6 : 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R(), y = h * (0.55 + R() * 0.4);
    const from = new THREE.Vector3(0, y, 0);
    const to = new THREE.Vector3(Math.cos(a) * (1.6 + R() * 1.4), y + 1.6 + R() * 2.2, Math.sin(a) * (1.6 + R() * 1.4));
    geos.push(branch(from, to, 0.12, 0.05));
    if (bare) for (let k = 0; k < 3; k++) {
      const b2 = from.clone().lerp(to, 0.5 + R() * 0.5);
      const to2 = b2.clone().add(new THREE.Vector3((R() - 0.5) * 2.4, 0.8 + R() * 1.6, (R() - 0.5) * 2.4));
      geos.push(branch(b2, to2, 0.05, 0.015));
      // Root each fan at the tip of an actual branch, sharing its rotation.
      const spray = new THREE.PlaneGeometry(4.4, 4.65);
      spray.translate(0, 2.27, 0);
      spray.rotateY(a + k * 1.98);
      const dir = to2.clone().sub(b2).normalize();
      spray.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      twigs.push(spray.translate(to2.x, to2.y, to2.z));
    }
  }
  return mergeGeos(geos);
}

// Swept rings share vertices and normals along each curved tube, avoiding
// the sharp elbow seams of independent straight cylinders.
function curvedLimb(points,sides=8){
  const path=points.map(p=>new THREE.Vector3(...p.slice(0,3)));
  const vertices=[],uv=[],indices=[];
  const arc=[0];
  for(let j=1;j<path.length;j++)arc.push(arc[j-1]+path[j].distanceTo(path[j-1]));
  for(let j=0;j<path.length;j++){
    const tangent=path[Math.min(j+1,path.length-1)].clone().sub(path[Math.max(0,j-1)]).normalize();
    const axis=Math.abs(tangent.z)<.9?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0);
    const u=new THREE.Vector3().crossVectors(tangent,axis).normalize(),v=new THREE.Vector3().crossVectors(tangent,u).normalize();
    for(let k=0;k<=sides;k++){
      const a=k/sides*Math.PI*2,r=points[j][3];
      const p=path[j].clone().addScaledVector(u,Math.cos(a)*r).addScaledVector(v,Math.sin(a)*r);
      vertices.push(...p);uv.push(k/sides,arc[j]*.3);
    }
    if(j)for(let k=0;k<sides;k++){
      const a=(j-1)*(sides+1)+k,b=j*(sides+1)+k;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}
function matureTrunkGeometry(seed,h,bare,twigs,elm=false){
  const plan=elm?elmBranchPlan(seed,bare):matureBranchPlan(seed,h,bare);
  const geos=[curvedLimb(plan.trunk,10),...plan.branches.map(p=>curvedLimb(p,6))];
  if(bare)for(const {from,to,angle} of plan.tips){
    const a=new THREE.Vector3(...from.slice(0,3)),b=new THREE.Vector3(...to.slice(0,3));
    const spray=new THREE.PlaneGeometry(elm?2.65:3.25,elm?2.95:3.55);
    spray.translate(0,elm?1.18:1.72,0);spray.rotateY(angle);
    spray.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize()));
    twigs.push(spray.translate(...b));
  }
  return mergeGeos(geos);
}

const SPRING_BLOSSOMS = ['#e9b7c9', '#f2d6e0'];
const SEASON_LEAVES = {
  fall: ['#d9862b', '#c9572a', '#e0b13c', '#b9732e', '#a8452a', '#cfa03a', '#8e8a3a', '#e7c25a', '#9b3a24', '#6f7d3c'],
  winter: ['#7c8a5a', '#6d7a4c'],
  spring: ['#8fbf5a', '#7fb04c', '#a4c96a', ...SPRING_BLOSSOMS, '#6fa448'],
  summer: ['#5f8f3c', '#6a9a43', '#557f35', '#78a74c', '#4e7a33'],
};
const crownColorIndex = (id, length) => Math.floor(hash1(id * 3.3) * length);

// The double rows along Killian Court and the river have mature, broad
// crowns. Keep new street plantings smaller and leave trunk clearance intact.
function canopyScale(x, z) {
  const side = Math.abs((x - 10) * .912 - (z + 15) * .410);
  const along = (x - 10) * .410 + (z + 15) * .912;
  if (side < 44 && along > 40 && along < 193) return along < 55 ? 1.5 : 2.13;
  const memorial = z + .445 * x;
  return memorial > 210 && memorial < 300 ? 1.76 : 1.27;
}

function plantGradeAt(world, x, z, fallback, cut = world.terrainCutAt(x, z)) {
  if (cut) return cut.planting?.(x, z) ?? null;
  if (world.site?.hasPaving(x, z)) return null;
  return world.surfaceGradeAt(x, z) || fallback;
}

function placeMappedTrees(world) {
  const original = world.data.T;
  const positions = original.slice(), lanes = fixtureLanes(world);
  const conflicts = [], drawn = [], cells = new Map();
  let moved = 0, omitted = 0;
  const key = (x, z) => x * 100003 + z;
  const claim = (x, z) => {
    drawn.push(x, z);
    const cell = key(Math.floor(x), Math.floor(z));
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell).push([x, z]);
  };
  const separated = (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z);
    for (let a = ix - 1; a <= ix + 1; a++) for (let b = iz - 1; b <= iz + 1; b++) {
      if (cells.get(key(a, b))?.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.85)) return false;
    }
    return true;
  };
  const clear = (x, z) => {
    if (!world.isLand(x, z) || lanes.near(x, z, Math.max(.27, .21 * 1.24 * canopyScale(x, z)))) return false;
    const cut = world.terrainCutAt(x, z);
    const grade = cut ? cut.planting?.(x, z) : world.surfaceGradeAt(x, z);
    return grade != null && !world.solidAt(x, grade + 0.75, z);
  };
  for (let i = 0; i < original.length; i += 2) {
    const x = original[i], z = original[i + 1];
    if (clear(x, z)) claim(x, z);
    else conflicts.push(i);
  }
  for (const i of conflicts) {
    const sx = original[i], sz = original[i + 1];
    let place;
    search: for (const distance of [0.32, 0.60, 0.95, 1.35, 1.78, 2.20]) for (let k = 0; k < 16; k++) {
      const angle = k * Math.PI / 8, x = sx + Math.cos(angle) * distance, z = sz + Math.sin(angle) * distance;
      const r = 0.25;
      if (!clear(x, z) || !separated(x, z) || lanes.overlap([x-r,z-r,x+r,z-r,x+r,z+r,x-r,z+r], true)) continue;
      place = [x, z];
      break search;
    }
    if (!place) {
      positions[i] = positions[i + 1] = null;
      omitted++;
      continue;
    }
    [positions[i], positions[i + 1]] = place;
    claim(...place);
    moved++;
  }
  world.drawnTrees = drawn;
  world.treePlacement = { moved, omitted };
  return positions;
}

export class Trees {
  constructor(scene, world, season, quality) {
    const T = placeMappedTrees(world); const n = T.length / 2;
    const leafTex = makeLeafTexture(), barkTex = makeBarkTexture();
    const variants = [
      { rx: 3.2, ry: 2.8, clusters: 7, perCluster: 9, size: 2.6, cy: 6.2, h: 4.2 },
      { rx: 2.4, ry: 3.6, clusters: 7, perCluster: 9, size: 2.3, cy: 6.8, h: 4.6 },
      { rx: 4.0, ry: 2.6, clusters: 9, perCluster: 8, size: 2.8, cy: 6.0, h: 3.8 },
    ];
    const bareShare = season === 'winter' ? 0.88 : season === 'fall' ? 0.22 : 0;
    const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.82, metalness: 0 });
    windify(leafMat, 0.035, 'tree');
    const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide });
    const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, color: 0x9a8a7a, roughness: 0.95 });
    windify(barkMat, 0.02, 'tree');
    const pal = SEASON_LEAVES[season].map((c) => new THREE.Color(c));
    // assign trees to variants
    const groups = variants.map(() => []), matureGroups=variants.map(()=>[]); const bare = [], matureBare=[], elmBare=[], elmGroups=variants.map(()=>[]); const conifers = [];
    for (let i = 0; i < n; i++) {
      if (T[i * 2] === null) continue;
      const h = hash1(i * 4.7);
      if (eastCampusElm(T[i*2],T[i*2+1])) {
        if(hash1(i*9.3)<bareShare)elmBare.push(i);
        else elmGroups[Math.floor(hash1(i*2.9)*variants.length)].push(i);
      }
      else if (h < 0.08) conifers.push(i);
      else if (hash1(i * 9.3) < bareShare) (matureAllee(T[i*2],T[i*2+1])?matureBare:bare).push(i);
      else (matureAllee(T[i*2],T[i*2+1])?matureGroups:groups)[Math.floor(hash1(i * 2.9) * variants.length)].push(i);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
    const scale = new Float32Array(n);
    for (let i = 0; i < n; i++) scale[i] = (.82 + hash1(i * 1.3) * .42) * canopyScale(T[i * 2], T[i * 2 + 1]);
    for (const i of conifers) scale[i] *= .84;
    const place = (mesh, list, trunkHeight = 0, colorFn) => {
      list.forEach((i, j) => {
        const s = scale[i];
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash1(i * 7.7) * Math.PI * 2);
        const x = T[i * 2], z = T[i * 2 + 1];
        const grade = world.terrainCutAt(x, z)?.planting?.(x, z) ?? world.gradeAt(x, z);
        m.compose(p.set(x, grade, z), q, sc.set(s, s * (0.9 + hash1(i * 5.1) * 0.25), s));
        if (trunkHeight) {
          world.addPost(x, z, grade - 0.2 * sc.y, grade + trunkHeight * sc.y, .21 * s);
        }
        mesh.setMatrixAt(j, m);
        if (colorFn) mesh.setColorAt(j, colorFn(i, col));
      });
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    // A campus-wide instance batch passes every camera frustum test. Keep
    // meshes shared but cull whole blocks for both the main and shadow views.
    this.meshes = [];
    const register = (source) => {
      const put = mesh => { scene.add(mesh); this.meshes.push(mesh); };
      if (source.count < 350) return put(source);
      const cells = new Map(), a = source.instanceMatrix.array;
      for (let i = 0; i < source.count; i++) {
        const key = Math.floor(a[16 * i + 12] / 375) * 100 + Math.floor(a[16 * i + 14] / 375);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      }
      for (const indices of cells.values()) {
        const batch = new THREE.InstancedMesh(source.geometry, source.material, indices.length);
        batch.castShadow = source.castShadow; batch.receiveShadow = source.receiveShadow;
        batch.customDepthMaterial = source.customDepthMaterial;
        indices.forEach((index, k) => {
          source.getMatrixAt(index, m); batch.setMatrixAt(k, m);
          if (source.instanceColor) { source.getColorAt(index, col); batch.setColorAt(k, col); }
        });
        batch.computeBoundingSphere();
        put(batch);
      }
    };
    variants.forEach((v, k) => {
      const list = groups[k]; if (!list.length) return;
      const crown = new THREE.InstancedMesh(crownGeometry(100 + k * 31, v), leafMat, list.length);
      crown.customDepthMaterial = depthMat; crown.castShadow = true; crown.receiveShadow = true;
      place(crown, list, 0, (i, c) => c.copy(pal[crownColorIndex(i, pal.length)]).multiplyScalar(0.85 + hash1(i * 8.1) * 0.3));
      const trunk = new THREE.InstancedMesh(trunkGeometry(200 + k, v.h, false), barkMat, list.length);
      trunk.castShadow = true; trunk.receiveShadow = true;
      place(trunk, list, v.h);
      register(crown); register(trunk);
    });
    variants.forEach((v,k)=>{
      const list=matureGroups[k];if(!list.length)return;
      const crown=new THREE.InstancedMesh(crownGeometry(100+k*31,{...v,mature:true}),leafMat,list.length);
      crown.name='Mature Killian allee canopy';crown.customDepthMaterial=depthMat;crown.castShadow=crown.receiveShadow=true;
      place(crown,list,0,(i,c)=>c.copy(pal[crownColorIndex(i,pal.length)]).multiplyScalar(.85+hash1(i*8.1)*.3));
      const trunk=new THREE.InstancedMesh(matureTrunkGeometry(200+k,v.h,false),barkMat,list.length);
      trunk.name='Mature Killian allee trunk and limbs';trunk.castShadow=trunk.receiveShadow=true;
      place(trunk,list,v.h);register(crown);register(trunk);
    });
    elmGroups.forEach((v,k)=>{
      if(!v.length)return;
      const crown=new THREE.InstancedMesh(crownGeometry(711+k*31,{rx:4.75+k*.23,ry:2.7,clusters:9,perCluster:10,size:2.55,cy:9.7+k*.18,mature:true}),leafMat,v.length);
      crown.name='East Campus mature elm canopy';crown.customDepthMaterial=depthMat;crown.castShadow=crown.receiveShadow=true;
      place(crown,v,0,(i,c)=>c.copy(pal[crownColorIndex(i,pal.length)]).multiplyScalar(.85+hash1(i*8.1)*.3));
      const trunk=new THREE.InstancedMesh(matureTrunkGeometry(790+k,variants[k].h,false,undefined,true),barkMat,v.length);
      trunk.name='East Campus rising elm limbs';trunk.castShadow=trunk.receiveShadow=true;
      // Keep existing horizontal size, root coordinates and trunk collision.
      place(trunk,v,variants[k].h);register(crown);register(trunk);
    });
    if(elmBare.length){
      const twigs=[];
      const trunk=new THREE.InstancedMesh(matureTrunkGeometry(890,4.4,true,twigs,true),barkMat,elmBare.length);
      trunk.name='East Campus winter elm limbs';trunk.castShadow=trunk.receiveShadow=true;
      place(trunk,elmBare,4.4);register(trunk);
      const twigMat=new THREE.MeshStandardMaterial({map:makeTwigTexture(),alphaTest:.31,side:THREE.DoubleSide,roughness:.95});
      windify(twigMat,.02,'branch');
      const tips=new THREE.InstancedMesh(mergeGeos(twigs),twigMat,elmBare.length);
      tips.name='East Campus winter elm twigs';tips.castShadow=true;place(tips,elmBare);register(tips);
    }
    if (bare.length) {
      const twigs = [];
      const bm = new THREE.InstancedMesh(trunkGeometry(300, 4.4, true, twigs), barkMat, bare.length); bm.castShadow = true;
      place(bm, bare, 4.4); register(bm);
      const twigMat = new THREE.MeshStandardMaterial({ map: makeTwigTexture(), alphaTest: .31, side: THREE.DoubleSide, roughness: .95 });
      windify(twigMat, .02, 'branch');
      const tips = new THREE.InstancedMesh(mergeGeos(twigs), twigMat, bare.length);
      tips.castShadow = true;
      place(tips, bare);
      register(tips);
    }
    if(matureBare.length){
      const twigs=[];
      const trunk=new THREE.InstancedMesh(matureTrunkGeometry(300,4.4,true,twigs),barkMat,matureBare.length);
      trunk.name='Mature Killian allee winter limbs';trunk.castShadow=trunk.receiveShadow=true;
      place(trunk,matureBare,4.4);register(trunk);
      const twigMat=new THREE.MeshStandardMaterial({map:makeTwigTexture(),alphaTest:.31,side:THREE.DoubleSide,roughness:.95});
      windify(twigMat,.02,'branch');
      const tips=new THREE.InstancedMesh(mergeGeos(twigs),twigMat,matureBare.length);
      tips.name='Mature Killian allee winter twigs';tips.castShadow=true;place(tips,matureBare);register(tips);
    }
    if (conifers.length) {
      const tiers = [0, 1, 2, 3, 4].map((k) => crownGeometry(600 + k, { rx: 2.5 - k * 0.45, ry: 0.9, clusters: 6 - k, perCluster: 6, size: 1.7, cy: 2.4 + k * 1.55 }));
      const cg = new THREE.BufferGeometry();
      const attrs = ['position', 'normal', 'uv', 'color'];
      for (const a of attrs) { const size = tiers[0].attributes[a].itemSize; const arr = []; for (const t of tiers) arr.push(...t.attributes[a].array); cg.setAttribute(a, new THREE.Float32BufferAttribute(arr, size)); }
      cg.computeBoundingSphere();
      const mesh = new THREE.InstancedMesh(cg, leafMat, conifers.length); mesh.customDepthMaterial = depthMat; mesh.castShadow = true; mesh.receiveShadow = true;
      place(mesh, conifers, 0, (i, c) => c.set('#2f4a30').multiplyScalar(0.9 + hash1(i) * 0.3));
      const tr = new THREE.InstancedMesh(trunkGeometry(500, 2.2, false), barkMat, conifers.length); place(tr, conifers, 2.2);
      register(mesh); register(tr);
    }
    if (GROUND_COVER[season]) this.groundCover = new GroundCover(scene, world, season, [...groups.flat(), ...matureGroups.flat(), ...elmGroups.flat(), ...bare, ...matureBare, ...elmBare], T);
  }

  updateGroundCover(x, z, quality) {
    this.groundCover?.update(x, z, quality);
  }
}

const GROUND_COVER = {
  fall: { count: 96, size: 0.17, palette: ['#b35a27', '#d76f28', '#db9935', '#ae4929', '#e0ad53', '#91502c', '#bc7b39'] },
  spring: { count: 56, size: 0.08, palette: ['#f5d5df', '#eeb7cc', '#e8a1bb', '#f8e5dc', '#e1b4ba'] },
};
const COVER_QUALITY = {
  low: { radius: 26, capacity: 640 },
  medium: { radius: 35, capacity: 1400 },
  high: { radius: 44, capacity: 2400 },
};

function groundCoverGeometry(petal) {
  const outline = petal
    ? [[0, -0.46], [0.24, -0.3], [0.38, 0.04], [0.3, 0.38], [0, 0.47], [-0.3, 0.38], [-0.38, 0.04], [-0.24, -0.3]]
    : [[0, -0.53], [0.2, -0.35], [0.31, -0.22], [0.24, -0.11], [0.42, 0.03], [0.27, 0.13], [0.31, 0.3], [0.13, 0.28], [0, 0.53], [-0.16, 0.31], [-0.31, 0.34], [-0.26, 0.15], [-0.4, 0.06], [-0.25, -0.1], [-0.29, -0.23], [-0.18, -0.37]];
  const positions = [0, 0.09, 0];
  const colors = [1.11, 1.11, 1.11];
  const indices = [];
  outline.forEach(([x, z], i) => {
    const shade = 0.76 + hash1(i * 7.11) * 0.24;
    positions.push(x, 0.02 + hash1(i * 4.61) * 0.06, z);
    colors.push(shade, shade, shade);
    indices.push(0, (i + 1) % outline.length + 1, i + 1);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Reuse one draw for close ground details. World-space seeds keep the scatter fixed as the camera moves.
class GroundCover {
  constructor(scene, world, season, treeIds, treePositions) {
    this.world = world;
    this.profile = GROUND_COVER[season];
    const petal = season === 'spring';
    this.colors = this.profile.palette.map((color) => new THREE.Color(color));
    this.cells = new Map();
    this.cellSize = 20;
    this.last = { x: Infinity, z: Infinity, quality: null };
    for (const id of treeIds) {
      if (petal && !SPRING_BLOSSOMS.includes(SEASON_LEAVES.spring[crownColorIndex(id, SEASON_LEAVES.spring.length)])) continue;
      const x = treePositions[id * 2], z = treePositions[id * 2 + 1];
      const key = Math.floor(x / this.cellSize) * 100003 + Math.floor(z / this.cellSize);
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push({ x, z, id });
    }
    const geometry = groundCoverGeometry(petal);
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
    this.mesh = new THREE.InstancedMesh(geometry, material, COVER_QUALITY.high.capacity);
    this.mesh.name = `Seasonal ground cover (${season})`;
    this.mesh.layers.set(1);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.colors[0]);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
  }

  update(x, z, quality) {
    if (this.last.quality === quality && Math.hypot(x - this.last.x, z - this.last.z) < 5) return;
    this.last = { x, z, quality };
    const { radius, capacity } = COVER_QUALITY[quality] || COVER_QUALITY.high;
    const maxDist = radius + 8;
    const trees = [];
    for (let ix = Math.floor((x - maxDist) / this.cellSize); ix <= Math.floor((x + maxDist) / this.cellSize); ix++) {
      for (let iz = Math.floor((z - maxDist) / this.cellSize); iz <= Math.floor((z + maxDist) / this.cellSize); iz++) {
        for (const tree of this.cells.get(ix * 100003 + iz) || []) {
          const distance = Math.hypot(tree.x - x, tree.z - z);
          if (distance <= maxDist) trees.push({ ...tree, distance });
        }
      }
    }
    trees.sort((a, b) => a.distance - b.distance);
    const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), tilt = new THREE.Euler(0, 0, 0, 'YXZ');
    const position = new THREE.Vector3(), scale = new THREE.Vector3(), color = new THREE.Color();
    let count = 0;
    for (const tree of trees) {
      if (count >= capacity) break;
      for (let i = 0; i < this.profile.count && count < capacity; i++) {
        const seed = tree.id * 97.31 + i * 13.67;
        const angle = hash1(seed + 1.3) * Math.PI * 2;
        const drift = i % 4 === 0;
        const r = 0.4 + hash1(seed + 2.3) ** 1.6 * (drift ? 7.1 : 3.7);
        const px = tree.x + Math.cos(angle) * r + (drift ? 1.2 : 0.25);
        const pz = tree.z + Math.sin(angle) * r + (drift ? 0.6 : 0.12);
        const fade = Math.min(1, (radius - Math.hypot(px - x, pz - z)) / 7);
        if (fade <= 0) continue;
        const surface = this.world.typeAt(px, pz);
        if (surface !== 0 && surface !== 3) continue;
        const grade = plantGradeAt(this.world, px, pz, surface === 3 ? 0.02 : 0.064);
        if (grade === null || this.world.solidAt(px, grade + 0.11, pz) || (surface === 0 && this.world.streetAt(px, pz))) continue;
        const size = this.profile.size * (0.57 + hash1(seed + 3.3) * 0.9) * fade;
        rotation.setFromEuler(tilt.set((hash1(seed + 4.3) - 0.5) * 0.2, angle * 1.73, (hash1(seed + 5.3) - 0.5) * 0.15));
        matrix.compose(position.set(px, grade + 0.008, pz), rotation, scale.set(size * (0.75 + hash1(seed + 6.3) * 0.45), size, size));
        this.mesh.setMatrixAt(count, matrix);
        color.copy(this.colors[Math.floor(hash1(seed + 7.3) * this.colors.length)]).multiplyScalar(0.88 + hash1(seed + 8.3) * 0.24);
        this.mesh.setColorAt(count, color);
        count++;
      }
    }
    uploadInstancePrefix(this.mesh,count);
  }
}

// ------------------------------------------------------------------ grass tufts near the player
export class GrassField {
  constructor(scene, world, season, count = 16000) {
    this.world = world; this.count = count;
    const blades = 14; const pos = [], nor = [], col = [];
    const windAmount = .6, worstWind = windAmount * .9 * 1.15 * Math.hypot(1, .6);
    this.bladeReach = 0; this.bladeHeight = 0;
    let s = 7; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let b = 0; b < blades; b++) {
      const a = R() * Math.PI * 2, r = R() * 0.26, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = 0.042 + R() * 0.052, w = 0.004 + R() * 0.005, lean = (R() - 0.5) * 0.085, rot = R() * Math.PI;
      const dx = Math.cos(rot) * w, dz = Math.sin(rot) * w;
      const tipx = x + Math.cos(a) * lean, tipz = z + Math.sin(a) * lean;
      const v = [[x - dx, 0, z - dz, 0], [x + dx, 0, z + dz, 0], [tipx, h, tipz, 1]];
      for (const [px, py, pz, t] of v) {
        this.bladeReach = Math.max(this.bladeReach, Math.hypot(px, pz) + worstWind * py * py);
        this.bladeHeight = Math.max(this.bladeHeight, py);
        pos.push(px, py, pz); nor.push(0, 1, 0); const k = .78 + t * .83; col.push(k, k, k);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    // Match the grass texture times the lawn's seasonal tint. Apply color once per tuft.
    const base = new THREE.Color('#819352').multiply(world.grassTint);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
    windify(mat, windAmount, 'grass');
    if (world.groundSnow) applySnowCover(mat, world.groundSnow);
    this.mesh = new THREE.InstancedMesh(g, mat, count);
    this.mesh.name = 'Grass tufts';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0,base);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.count = 0; this.mesh.layers.set(1);
    this.colors = [base.clone().multiplyScalar(.94), base.clone().multiplyScalar(1.09), base.lerp(new THREE.Color('#988c44'), season === 'winter' ? .32 : .15)];
    scene.add(this.mesh);
    this.last = { x: 1e9, z: 1e9 };
  }
  update(px, pz) {
    if (Math.hypot(px - this.last.x, pz - this.last.z) < 3) return;
    this.last = { x: px, z: pz };
    const R = 18, step = 0.42;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion();
    const s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3();
    let n = 0;
    const gx0 = Math.floor((px - R) / step), gx1 = Math.ceil((px + R) / step), gz0 = Math.floor((pz - R) / step), gz1 = Math.ceil((pz + R) / step);
    for (let ix = gx0; ix <= gx1 && n < this.count; ix++) for (let iz = gz0; iz <= gz1 && n < this.count; iz++) {
      const h = hash1(ix * 12.9898 + iz * 78.233);
      const x = (ix + h) * step, z = (iz + hash1(ix * 3.1 + iz * 7.7)) * step;
      const d = Math.hypot(x - px, z - pz); if (d >= R) continue;
      if (this.world.typeAt(x, z) !== 3) continue;
      const cut = this.world.terrainCutAt(x, z);
      const grade = plantGradeAt(this.world, x, z, 0.02, cut);
      if (grade === null) continue;
      const fade = Math.min(1, (R - d) / 7);
      const sc = (0.75 + h * 0.6) * fade;
      const height = sc * (0.8 + hash1(ix + iz * 1.7) * 0.5);
      const spread = this.bladeReach * sc + .022;
      let reach = spread;
      q.setFromAxisAngle(up, h * 31);
      if (Math.abs(grade - 0.02) > 0.015) {
        const west = plantGradeAt(this.world, x - spread, z, .02), east = plantGradeAt(this.world, x + spread, z, .02);
        const north = plantGradeAt(this.world, x, z - spread, .02), south = plantGradeAt(this.world, x, z + spread, .02);
        if (west === null || east === null || north === null || south === null ||
          Math.max(Math.abs(grade - west), Math.abs(grade - east), Math.abs(grade - north), Math.abs(grade - south)) > .16) continue;
        normal.set(west - east, 2 * spread, north - south).normalize();
        q.premultiply(tilt.setFromUnitVectors(up, normal));
        reach += this.bladeHeight * height * Math.hypot(normal.x, normal.z);
      }
      if (!cut && !this.world.lawnPlacement.supports(x, z, reach, grade)) continue;
      if (this.world.solidAt(x, grade + 0.10, z)) continue;
      m.compose(p.set(x, grade - .016, z), q, s.set(sc, height, sc));
      this.mesh.setMatrixAt(n, m); this.mesh.setColorAt(n, this.colors[(h * 3) | 0]); n++;
    }
    uploadInstancePrefix(this.mesh,n);
  }
}
