import * as THREE from 'three';
import { Acc, addBox, hash1 } from './world.js';
import { campusBrickMaterial, exposedFaces, openingFitsFace } from './west-campus-buildings.js';

const limestone = new THREE.Color('#b4b1a6');
const limestoneFin = new THREE.Color('#c1bdaf');
const stoneReveal = new THREE.Color('#9e9b91');
const darkAluminum = new THREE.Color('#545853');
const towerGlass = new THREE.Color('#3f505a');
const limestoneSpandrel = new THREE.Color('#6b706b');
const rockwellSteel = new THREE.Color('#d6d8d0');
const rockwellSash = new THREE.Color('#aeb8b4');
const rockwellGlass = new THREE.Color('#39474b');
const rockwellBase = new THREE.Color('#aeb1a9');
const rockwellMortar = new THREE.Color('#a0a59f');

export function prepareWestStreetFacades(data) {
  for (const part of data.B) {
    if (part.ref === 'W5') {
      // The 16.5 m datum is the roofline of the main masonry block.
      if (part.m === 16.5 && part.h === 16.5 && part.p.length > 40) part.m = 0;
      part.streetFacade = 'Green Hall';
    }
    if (part.m) continue;
    if (part.ref === 'W4' && part.h > 18) part.streetFacade = 'tower';
    if (part.ref === 'W33' && part.h > 9) part.streetFacade = 'cage';
    // The narrow northern link contains the lobby entrance shown in MIT's courtyard photos.
    if (part.ref === 'W4' && part.h > 3 && part.h < 5 && part.p.every((coord, i) =>
      i % 2 ? coord >= 246 && coord <= 263 : coord >= -205 && coord <= -179)) part.streetFacade = 'lobby';
  }
}

function greenHall(world, parent) {
  const parts = world.byRef.get('W5')?.parts;
  if (!parts?.length) return;
  const brick = new Acc(true), stone = new Acc(), glass = new Acc();
  const masonry = new THREE.Color('#795149'), cutStone = new THREE.Color('#b5ab9a');
  const trim = new THREE.Color('#c1b4a1'), eave = new THREE.Color('#4b5048');
  const pane = new THREE.Color('#475653');
  for (const f of exposedFaces(world, parts, 'W5')) {
    const { lo, hi, low, high, L, part } = f;
    const stoneBase = f.nz > -0.1;
    const base = stoneBase ? 5.13 : 0.72;
    for (const [u,y] of [[lo,Math.max(low,base)],[hi,Math.max(low,base)],[hi,high],
      [lo,Math.max(low,base)],[hi,high],[lo,high]]) {
      if (high > base) brick.v(...point(f,u,y,0),f.nx,0,f.nz,masonry,f.offset+u,y);
    }
    panel(stone,f,lo,hi,low,base,cutStone);
    if ((part.area < 14 && part.top >= 17) || part.base > 15) continue;
    if (part.area > 260) {
      for (const [y,height,depth,tone] of [[base,0.20,0.15,trim],[12.32,0.15,0.17,trim],
        [part.top-.59,0.37,0.21,eave],[part.top-.22,0.22,0.34,eave]]) {
        bar(stone,f,lo,hi,y,y+height,depth+0.045,depth/2,tone);
      }
    }
    if (L < 2.35) continue;
    const riverFront = f.nz > 0.79 && f.z > 307 && L > 12.5;
    const bays = riverFront ? 3 : Math.max(1,Math.round(L/3.04));
    for (let column = 0; column < bays; column++) {
      const u = (column+.5)*L/bays;
      for (const [bottom,top,wide] of [[0.30,1.18,false],[2.44,4.53,false],[5.77,8.14,true],
        [9.20,11.73,true],[13.03,15.20,false]]) {
        const entrance = riverFront && column === 1 && bottom === 2.44;
        const framed = stoneBase || bottom > 5;
        const width = riverFront && wide ? 2.29 : entrance ? 1.73 : Math.min(1.34,L/bays*.58);
        const sill = entrance ? 0.67 : bottom;
        if ((entrance ? low <= 0.1 : sill > low + .10) && top < high-.10 &&
          u-width/2-.15 > lo+.04 && u+width/2+.15 < hi-.04 && !(riverFront && column === 1 && bottom < 1)) {
          const a = u-width/2, b = u+width/2;
          panel(stone,f,a-.13,b+.13,sill-.086,top+.13,framed?trim:cutStone,.026);
          panel(glass,f,a,b,sill+.08,top-.065,pane.clone().multiplyScalar(.86+.22*hash1(u+bottom+f.x)),.034);
          bar(stone,f,a-.03,b+.03,sill+.50*(top-sill),sill+.50*(top-sill)+.046,.078,.045,eave);
          if (riverFront && wide) bar(stone,f,u-.057,u+.057,sill+.08,top-.065,.086,.047,trim);
          if (entrance) {
            for (const side of [-1,1]) bar(stone,f,u+side*1.25-.16,u+side*1.25+.16,.65,4.45,.43,.42,trim);
            bar(stone,f,u-1.57,u+1.57,4.42,4.65,.65,.29,trim);
            for (let j=0;j<4;j++) {
              const [x,,z]=point(f,u,.085*(j+1),1.12-j*.25);
              addBox(stone,x,.085*(j+1),z,3.15,.17*(j+1),.52,Math.atan2(-f.tz,f.tx),cutStone);
            }
            const [ax,,az]=point(f,u-1.575,0,0);
            (world.extraGround??=[]).push((x,z)=>{
              const across=(x-ax)*f.tx+(z-az)*f.tz, depth=(x-ax)*f.nx+(z-az)*f.nz;
              return across>=0 && across<=3.15 && depth >= .109 && depth <= 1.381
                ? .17*THREE.MathUtils.clamp(Math.floor((1.381-depth)/.25)+1,1,4) : null;
            });
          }
        }
      }
    }
  }
  for (const [acc,name,mat] of [[brick,'Green Hall brick masonry',campusBrickMaterial()],
    [stone,'Green Hall stone base, window surrounds and dark cornice',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84})],
    [glass,'Green Hall window glass',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.40,metalness:.23})]]) {
    if (acc.empty) continue;
    const mesh = new THREE.Mesh(acc.geometry(),mat);
    mesh.name = name;
    mesh.castShadow = acc !== glass;
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
}

function point(f, u, y, inset) {
  return [f.x + f.tx * u + f.nx * inset, y, f.z + f.tz * u + f.nz * inset];
}

function panel(acc, f, left, right, bottom, top, color, inset = 0) {
  left = Math.max(left, f.lo);
  right = Math.min(right, f.hi);
  bottom = Math.max(bottom, f.low);
  top = Math.min(top, f.high);
  if (right - left < 0.005 || top - bottom < 0.005) return;
  acc.quad(point(f, left, bottom, inset), point(f, right, bottom, inset),
    point(f, right, top, inset), point(f, left, top, inset), color);
}

function bar(acc, f, left, right, bottom, top, depth, offset, color) {
  left = Math.max(left, f.lo);
  right = Math.min(right, f.hi);
  bottom = Math.max(bottom, f.low);
  top = Math.min(top, f.high);
  if (right - left < 0.005 || top - bottom < 0.005) return;
  const [x, y, z] = point(f, (left + right) / 2, (bottom + top) / 2, offset);
  addBox(acc, x, y, z, right - left, top - bottom, depth, Math.atan2(-f.tz, f.tx), color);
}

function reveal(stone, f, left, right, bottom, top, inset) {
  const p = [point(f, left, bottom, 0), point(f, right, bottom, 0),
    point(f, right, top, 0), point(f, left, top, 0)];
  const q = [point(f, left, bottom, inset), point(f, right, bottom, inset),
    point(f, right, top, inset), point(f, left, top, inset)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    stone.quad(p[i], p[j], q[j], q[i], stoneReveal);
  }
}

function limestoneOpening(stone, metal, glass, f, left, right, bottom, top, tone) {
  reveal(stone, f, left, right, bottom, top, -0.16);
  const sill = bottom + 0.34;
  const rail = bottom + (top - bottom) * 0.47;
  panel(glass, f, left, right, bottom, sill, limestoneSpandrel, -0.16);
  panel(glass, f, left, right, sill, top, tone, -0.16);
  for (const y of [bottom + 0.022, sill, rail, top - 0.022]) {
    bar(metal, f, left, right, y - 0.022, y + 0.022, 0.06, -0.138, darkAluminum);
  }
  for (const u of [left + 0.023, right - 0.023]) {
    bar(metal, f, u - 0.023, u + 0.023, bottom + 0.044, top - 0.044, 0.06, -0.138, darkAluminum);
  }
  if (right - left > 1.28) {
    const center = (left + right) / 2;
    bar(metal, f, center - 0.019, center + 0.019, bottom + 0.045, top - 0.045, 0.051, -0.142, darkAluminum);
  }
}

// The mapped tower walls contain intermediate seam points. Build the limestone bays as
// one run along each visibly straight face while preserving the original collision ring.
function towerWallRing(ring) {
  const corners = [];
  for (let i = 0; i < ring.length; i += 2) {
    const a = (i + ring.length - 2) % ring.length;
    const b = (i + 2) % ring.length;
    const dx = ring[b] - ring[a], dz = ring[b + 1] - ring[a + 1];
    const cross = (ring[i] - ring[a]) * dz - (ring[i + 1] - ring[a + 1]) * dx;
    if (Math.abs(cross) > 0.12 * Math.hypot(dx, dz)) corners.push(ring[i], ring[i + 1]);
  }
  return corners.length >= 6 ? corners : ring;
}

function mccormick(stone, metal, glass, f) {
  const baseTop = 3.9;
  const levels = Math.round((f.part.wallTop - baseTop) / 3.45);
  const step = (f.part.wallTop - baseTop) / levels;
  // Memorial Drive faces two distinct designs: the original west tower has wide
  // sash pairs and the east tower uses fewer, narrow slits between its limestone panels.
  const facesRiver = f.nx * 0.41 + f.nz * 0.91 > 0.89;
  const westRiver = facesRiver && f.part.cx < -185;
  const bayWidth = facesRiver ? (westRiver ? 2.01 : 3.30) : 2.60;
  const windowStart = facesRiver ? (westRiver ? 0.14 : 0.35) : 0.20;
  const windowWidth = facesRiver ? (westRiver ? 0.69 : 0.27) : 0.31;
  const bays = Math.max(1, Math.round(f.L / bayWidth));
  const pitch = f.L / bays;
  for (let bay = 0; bay < bays; bay++) {
    const lo = bay * pitch;
    const hi = lo + pitch;
    if (lo >= f.hi || hi <= f.lo) continue;
    const left = lo + pitch * windowStart;
    const right = left + pitch * windowWidth;
    const tone = limestone.clone().multiplyScalar(0.96 + hash1(f.offset + bay * 6.61) * 0.08);
    for (let k = 0; k <= levels; k++) {
      const bottom = k ? baseTop + (k - 1) * step : 0;
      const top = k ? bottom + step : baseTop;
      if (bottom >= f.high || top <= f.low) continue;
      const sill = bottom + (k ? 0.91 : 0.29);
      const head = top - (k ? 0.28 : 0.43);
      if (openingFitsFace(f, left, right, sill, head)) {
        panel(stone, f, lo, left, bottom, top, tone);
        panel(stone, f, right, hi, bottom, top, tone);
        panel(stone, f, left, right, bottom, sill, tone);
        panel(stone, f, left, right, head, top, tone);
        const tint = towerGlass.clone().lerp(new THREE.Color('#758694'), 0.34 * hash1(f.offset * 12.5 + bay * 8.3 + k * 5.72));
        limestoneOpening(stone, metal, glass, f, left, right, sill, head, tint);
      } else panel(stone, f, lo, hi, bottom, top, tone);
      if (k > 0) {
        bar(stone, f, Math.max(lo, 0.03), Math.min(hi, f.L - 0.03), top - 0.12, top - 0.029, 0.10, 0.035, limestoneFin);
      }
    }
    for (const u of [left - 0.054, right + 0.054, hi - 0.075]) {
      bar(stone, f, u - 0.049, u + 0.049, 0.10, f.part.wallTop - 0.045, 0.20, 0.083, limestoneFin);
    }
  }
}

function mccormickLobby(stone, metal, glass, f) {
  const entrance = f.nx * -0.41 + f.nz * -0.91 > 0.85 && f.L > 15;
  if (!entrance) {
    panel(stone, f, f.lo, f.hi, f.low, f.high, limestone);
    return;
  }
  const center = f.L * 0.5;
  const left = center - 3.75, right = center + 3.75;
  const doorBottom = 0.06, doorTop = 2.51, glassTop = 3.23;
  panel(stone, f, f.lo, left, 0, f.high, limestone);
  panel(stone, f, right, f.hi, 0, f.high, limestone);
  panel(stone, f, left, right, 0, doorBottom, stoneReveal);
  panel(stone, f, left, right, glassTop, f.high, limestone);
  reveal(stone, f, left, right, doorBottom, glassTop, -0.115);
  panel(glass, f, left, right, 0.44, glassTop, towerGlass, -0.115);
  panel(glass, f, left + 1.25, right - 1.25, doorBottom, 0.44, towerGlass, -0.115);
  panel(glass, f, left, left + 1.25, doorBottom, 0.44, limestoneSpandrel, -0.115);
  panel(glass, f, right - 1.25, right, doorBottom, 0.44, limestoneSpandrel, -0.115);
  for (let i = 0; i <= 6; i++) {
    const x = left + i * 1.25;
    bar(metal, f, x - 0.044, x + 0.044, doorBottom, glassTop, 0.09, -0.07, stoneReveal);
  }
  for (const y of [doorBottom, doorTop, glassTop]) {
    bar(metal, f, left, right, y - 0.038, y + 0.038, 0.096, -0.062, stoneReveal);
  }
  for (const x of [center - 1.25, center + 1.25]) {
    for (const d of [-0.12, 0.12]) bar(metal, f, x + d - 0.016, x + d + 0.016, 0.86, 1.18, 0.045, -0.025, limestoneFin);
  }
  bar(stone, f, left - 0.20, right + 0.20, glassTop - 0.03, glassTop + 0.22, 0.29, 0.09, limestoneFin);
}

function rockwell(stone, metal, glass, f) {
  // The two glazed Vassar gables and their outer returns share the white steel grid.
  // The backs of the vaults adjoin the athletics complex and its low connection.
  const back = f.nx * -0.55 + f.nz * -0.83 < -0.83;
  const spring = f.part.wallTop;
  const sill = 2.50;
  const head = spring - 0.05;
  if (back || f.L < 1.85) {
    panel(stone, f, f.lo, f.hi, f.low, f.high, rockwellBase);
    return;
  }

  panel(stone, f, f.lo, f.hi, head, spring, rockwellSteel);
  const columns = Math.max(1, Math.round(f.L / 1.13));
  const rows = 11;
  const pitch = f.L / columns;
  const rise = (head - sill) / rows;
  for (let c = 0; c < columns; c++) for (let r = 0; r < rows; r++) {
    const variation = 0.92 + 0.12 * hash1(f.offset + c * 18.7 + r * 7.3);
    const stripe = c % 8 < 2 ? 1.12 : 1;
    const tint = rockwellGlass.clone().multiplyScalar(variation * stripe);
    panel(glass, f, c * pitch, (c + 1) * pitch, sill + r * rise, sill + (r + 1) * rise, tint, -0.023);
  }
  for (let c = 0; c <= columns; c++) {
    const major = c === columns || c % 3 === 0;
    const half = major ? 0.064 : 0.028;
    bar(metal, f, c * pitch - half, c * pitch + half, sill, head, major ? 0.13 : 0.058, 0.022,
      major ? rockwellSteel : rockwellSash);
  }
  for (let r = 0; r <= rows; r++) {
    const major = r === 0 || r === 5 || r === rows;
    const half = r === 5 ? 0.075 : major ? 0.050 : 0.029;
    const y = sill + r * rise;
    bar(metal, f, f.lo, f.hi, y - half, y + half, major ? 0.13 : 0.052, major ? 0.035 : 0.012,
      major ? rockwellSteel : rockwellSash);
  }

  // Give block and grout their own surfaces so distant grazing views keep a clean wall.
  const course = sill / 7;
  for (let r = 0; r < 7; r++) {
    const bottom = r * course, top = (r + 1) * course;
    panel(stone, f, f.lo, f.hi, bottom, bottom + 0.018, rockwellMortar);
    for (let x = -(r % 2) * 0.38; x < f.L; x += 0.76) {
      panel(stone, f, x, x + 0.743, bottom + 0.018, top, rockwellBase);
      panel(stone, f, x + 0.743, x + 0.76, bottom + 0.018, top, rockwellMortar);
    }
  }
}

export function buildWestStreetFacades(world, parent) {
  greenHall(world,parent);
  for (const [ref, name, model] of [['W4', 'McCormick Hall', mccormick], ['W33', 'Rockwell Cage', rockwell]]) {
    const parts = world.byRef.get(ref)?.parts;
    if (!parts?.length) continue;
    const faces = ref === 'W4' ? parts.map((part) => world.data.B[part.i].streetFacade
      ? { ...part, ring: towerWallRing(part.ring) } : part) : parts;
    const stone = new Acc(), metal = new Acc(), glass = new Acc();
    for (const f of exposedFaces(world, faces, ref)) {
      const style = world.data.B[f.part.i].streetFacade;
      if (style === 'lobby') mccormickLobby(stone, metal, glass, f);
      else if (style) model(stone, metal, glass, f);
    }
    for (const [acc, suffix, roughness, metalness] of [
      [stone, 'masonry', 0.86, 0], [metal, 'frames', 0.62, 0.16], [glass, 'glazing', 0.38, 0.20],
    ]) {
      if (acc.empty) continue;
      const mesh = new THREE.Mesh(acc.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness }));
      mesh.name = name + ' ' + suffix;
      mesh.castShadow = suffix === 'masonry';
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
  }
}
