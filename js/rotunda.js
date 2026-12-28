// Both rotundas share a stepped limestone profile and a metal-framed oculus.
// Keep the horizontal faces exactly at the levels used by World.groundAt.
import * as THREE from 'three';
import { greatDomeCopperTier } from './great-dome-copper.mjs';
import { addBox, addFlatPoly, addWalls, hash1 } from './world.js';

const TAU = 2 * Math.PI;
const color = hex => new THREE.Color(hex);

export function domeTier(trim, glass, b) {
  const { cx, cz, R, base, top, ring } = b;
  const point = (a, y, r) => [cx + r * Math.cos(a), y, cz + r * Math.sin(a)];
  const band = (r0, y0, r1, y1, shade) => {
    for (let i = 0; i < 96; i++) {
      const a = TAU * i / 96, z = TAU * (i + 1) / 96;
      trim.quad(point(a, y0, r0), point(a, y1, r1), point(z, y1, r1), point(z, y0, r0), shade);
    }
  };
  if (b.skylight) {
    const bronze = color('#394d4b'), cap = color('#73847c');
    addWalls(trim, ring, base, top, bronze, 1);
    addFlatPoly(glass, ring, null, top - .025, color('#ffffff'));
    band(R + .02, top - .10, R + .02, top + .025, bronze);
    band(R + .02, top + .025, R - .13, top + .025, cap);
    // Main glazing bars and finer muntins, clipped to the circular opening.
    for (const a of [.422, .422 + Math.PI / 2]) for (let i = -8; i <= 8; i++) {
      const offset = i * R / 9;
      const span = 2 * Math.sqrt((R - .08) ** 2 - offset ** 2);
      addBox(trim, cx + offset * Math.sin(a), top, cz + offset * Math.cos(a),
        span, .06, i % 3 === 0 ? .082 : .033, a, bronze);
    }
    return;
  }

  const drum = top - base > 5;
  const face = color(drum ? '#c7bba9' : top - base > 2 ? '#c0b6a5' : '#aa9e8c');
  const joint = face.clone().multiplyScalar(.54);
  const copper=greatDomeCopperTier(b);
  const flashing=copper&&color(copper.edgeLight), flashingJoint=copper&&color(copper.joint);
  const flashingBase=copper?top-copper.edge:top;
  const rows = Math.max(1, Math.round((top - base) / .78));
  const count = 2 * Math.round(Math.PI * R / 1.95);
  // Stagger the head joints and wrap the blocks without a seam at north.
  for (let k = 0; k < rows; k++) {
    const y0 = base + (top - base) * k / rows, y1 = base + (top - base) * (k + 1) / rows;
    // Fix the tessellation across rows and stagger just the mortar joints.
    // Changing the cylinder's vertices between courses opens hairline gaps.
    for (let j = 0; j < 2 * count; j++) {
      const a = TAU * j / (2 * count), z = TAU * (j + 1) / (2 * count);
      const brick = Math.floor((j + k % 2) / 2) % count;
      const shade = face.clone().multiplyScalar(.90 + .16 * hash1(58 * k + brick + base));
      const left = point(a, 0, R), right = point(z, 0, R);
      const at = (u, y) => [left[0] + (right[0] - left[0]) * u, y, left[2] + (right[2] - left[2]) * u];
      const quad = (lo, hi, bottom, ceiling, c) => trim.quad(
        at(lo, bottom), at(lo, ceiling), at(hi, ceiling), at(hi, bottom), c);
      const end = (j + k) % 2 ? .98 : 1;
      const stoneTop=Math.min(y1,flashingBase);
      if(stoneTop>y0) {
        const courseTop=Math.min(stoneTop,y1-.023);
        if(courseTop>y0) {
          quad(0,end,y0,courseTop,shade);
          if(end<1)quad(end,1,y0,courseTop,joint);
        }
        if(stoneTop>courseTop)quad(0,1,courseTop,stoneTop,joint);
      }
      if(copper&&y1>flashingBase) {
        const from=Math.max(y0,flashingBase);
        const panel=flashing.clone().multiplyScalar(.83+.26*hash1(69*brick+base));
        // Fine lapped sheet seams, aligned to masonry segmentation without
        // introducing coplanar overlays or new drawable roof geometry.
        quad(0,end,from,y1,panel);
        if(end<1)quad(end,1,from,y1,flashingJoint);
      }
    }
  }
  addFlatPoly(trim, ring, null, top, copper ? color(copper.roof) : drum ? color('#a39a88') : color('#928777'));
  const lip=copper?color(copper.edgeDark):face, topLip=copper?color(copper.roof):face;
  band(R + .015, top - .12, R + .065, top - .065, copper?flashingJoint:joint);
  band(R + .065, top - .065, R + .065, top, lip);
  band(R + .065, top, R - .15, top, topLip);
  if (drum) {
    const cornice = color('#dbceba');
    band(R - .05, base, R + .32, base + .22, joint);
    band(R + .32, base + .22, R - .035, base + .91, face);
    band(R - .05, top - 2.0, R + .18, top - 1.84, cornice);
    band(R + .18, top - 1.84, R + .18, top - 1.18, joint);
    for (let i = 0; i < 144; i++) {
      const a = TAU * i / 144;
      const [x, y, z] = point(a, top - 1.52, R + .22);
      addBox(trim, x, y, z, .46, .52, .35, Math.PI / 2 - a, face);
    }
    band(R, top - 1.23, R + .62, top - .95, joint);
    band(R + .62, top - .95, R + .62, top - .8, face);
    band(R + .62, top - .8, R + .36, top - .76, cornice);
    band(R + .36, top - .76, R + .36, top - .16, face);
    band(R + .36, top - .16, R + .59, top, cornice);
    band(R + .59, top, R - .08, top, face);
  }
}
