import * as THREE from 'three';
import { Acc, hash1 } from './world.js';

// Survey coordinates follow the facade axes of Buildings 13 and 31. The
// outline and planting pockets were traced against the 2025 MassGIS aerial.
const originX = -99, originZ = -40;
const bearing = THREE.MathUtils.degToRad(24.2);
const cos = Math.cos(bearing), sin = Math.sin(bearing);
const along = (x, z) => (x - originX) * cos - (z - originZ) * sin;
const across = (x, z) => (x - originX) * sin + (z - originZ) * cos;
const point = (u, v) => [originX + u * cos + v * sin, originZ - u * sin + v * cos];
const polygon = (points) => points.flatMap(([u, v]) => point(u, v));
const rectangle = (a, b, c, d) => polygon([[a, c], [b, c], [b, d], [a, d]]);

const westEntrance = polygon([
  [-62, -1.5], [-47, -2], [-41, -3.25], [-30, -3.7], [-19, -3.7], [-16, -4.75], [2.5, -4.75],
  [2.5, 16.1], [0.8, 16.1], [0.8, 8.1], [-8.8, 5.5], [-19, 5.7], [-31.5, 5.65],
  [-45, 4.7], [-54, 2.9], [-62, 2.8],
]);

const stepsStart = 191.4, stepsEnd = 193.5;
const corridor = polygon([
  [2.5, -4.75], [65.8, -4.75], [66.7, -16.8], [67.3, -42.7], [68.5, -47.4],
  [79.5, -47.4], [96.1, -44.1], [96.1, -4.75], [149, -4.75], [163.6, -5.15],
  [168.4, -5.15], [177.4, -5.9], [183.8, -4.75], [stepsStart, -4.75],
  [stepsStart, 6.6], [178.4, 6.6], [117.7, 6.65], [115.6, 16.1], [2.5, 16.1],
]);

const pockets = [
  [3.8, 25.3, 9.1, 14.2],
  [28.8, 37.4, 7.6, 14.05],
  [40.4, 67.3, 7.2, 12.9],
  [72.9, 84.6, 7.15, 14.4],
  [90.6, 111.8, 7.35, 13.5],
];
export const outfinitePlantingBeds = pockets.map(([start, end, near, far]) => rectangle(start, end, near, far));
const northInset = rectangle(78.2, 94.65, -37, -5.2);
const plantingTrees = [
  [18, 11], [23, 11], [33, 10], [43.7, 8.6], [51, 8.7], [59.2, 8.5],
  [65, 8.5], [76.8, 10.2], [82.1, 10.3], [94.4, 8.5], [101.8, 8.7], [107.7, 8.8],
];

// The step-free route turns north alongside Building 24, then crosses
// between Buildings 26 and 36 to join the existing path into Hockfield Court.
const hockfieldConnector = polygon([
  [168.4, -5.15], [170.4, -22.1], [171.7, -52.9], [171.5, -57.1],
  [173.7, -61], [188.9, -76.1], [194.9, -75.65], [212.7, -75.52],
  [221.8, -76.2], [223.45, -74.9], [222.5, -71.85], [212.7, -73.2],
  [195.05, -73.28], [190.9, -72.5], [177.8, -57], [177.9, -52.9],
  [179.1, -22.1], [183.8, -4.75], [177.4, -5.9],
]);

const southApproach = polygon([
  [178.4, 6.6], [stepsStart, 6.6], [191, 14.7], [189.2, 31.7], [183.1, 31.7], [180.4, 12.4],
]);
// The municipal stair polygon is wide. Its roofed landing carries on beneath
// the Building 26 bridge, continuing directly to the east court.
const comptonSteps = rectangle(stepsStart, stepsEnd, -3.3, 6.0);
const belowComptonBridge = polygon([
  [stepsEnd, -3.3], [196, -9.4], [212.2, -9.4], [215.7, -7.6], [222.8, -5.1],
  [229.1, -4.15], [230.8, -0.8], [225.3, 1.4], [215.3, 4.6], [212.3, 6], [stepsEnd, 6],
]);
const comptonLandingHeight = 0.80;
const eastGradeBreaks = [126, 186].map((u) => (x, z) => along(x, z) - u);
function corridorHeight(x, z) {
  // The municipal DTM is nearly level across the central court and rises
  // gently about 0.35 m at the Building 26 approach.
  const rise = THREE.MathUtils.clamp((along(x, z) - 126) / 60, 0, 1);
  return 0.087 + 0.35 * rise;
}

const connectorBase = corridorHeight(...point(177.4, -5.9));
function connectorHeight(x, z) {
  const taper = THREE.MathUtils.clamp((-across(x, z) - 5.9) / 64, 0, 1);
  const height = THREE.MathUtils.lerp(corridorHeight(x, z), connectorBase, taper);
  const entry = THREE.MathUtils.clamp((along(x, z) - 213) / 9, 0, 1);
  return THREE.MathUtils.lerp(height, 0.06, entry);
}

function southApproachHeight(x, z) {
  const taper = THREE.MathUtils.clamp((across(x, z) - 6.6) / 25.1, 0, 1);
  return THREE.MathUtils.lerp(corridorHeight(x, z), 0.06, taper);
}

function belowComptonHeight(x, z) {
  const u = along(x, z);
  const toEastApron = THREE.MathUtils.clamp((u - 198) / 19, 0, 1);
  const toHockfield = THREE.MathUtils.clamp((u - 218) / 12, 0, 1);
  return THREE.MathUtils.lerp(comptonLandingHeight, 0.59, toEastApron) - 0.53 * toHockfield;
}

export function registerOutfinitePath(site) {
  const westTaper = (x, z) => along(x, z) + 54;
  const westHeight = (x, z) => 0.06 + 0.027 * THREE.MathUtils.clamp(1 + westTaper(x, z) / 8, 0, 1);
  site.add(westEntrance, westHeight, 'outfiniteEntry', [], [westTaper]);
  site.add(corridor, corridorHeight, 'outfinite', [...outfinitePlantingBeds, northInset], eastGradeBreaks);
  site.add(northInset, 0.087, 'outfiniteBay');
  const entryBreaks = [213, 222].map((u) => (x, z) => along(x, z) - u);
  site.add(hockfieldConnector, connectorHeight, 'outfiniteEntry', [], [...eastGradeBreaks, ...entryBreaks]);
  site.add(southApproach, southApproachHeight, 'outfiniteEntry', [], eastGradeBreaks);
  const atSteps = point(stepsStart, -0.1), onLanding = point(stepsEnd, -0.1);
  site.steps(comptonSteps, atSteps, onLanding, corridorHeight(...atSteps), comptonLandingHeight, 3, 'outfiniteEntry');
  const bridgeBreaks = [198, 217, 218, 230].map((u) => (x, z) => along(x, z) - u);
  site.add(belowComptonBridge, belowComptonHeight, 'outfiniteEntry', [], bridgeBreaks);
  for (const bed of outfinitePlantingBeds) site.add(bed, 0.055, 'mulch');
  site.trees.push(...plantingTrees.flatMap(([u, v]) => point(u, v)));
  site.roadCuts.push(...[westEntrance, corridor, hockfieldConnector, southApproach, comptonSteps, belowComptonBridge].map(ring => ({ ring })));
  site.areas.push({ n: 'Outfinite Corridor', p: corridor });
}

export function drawOutfiniteTrenchDrains(group) {
  const surface = new Acc();
  const grate = new THREE.Color('#77776e'), slot = new THREE.Color('#4e504a');
  const tile = (start, end, from, to, lift, color) => {
    const corner = (u, v) => {
      const [x, z] = point(u, v);
      return [x, corridorHeight(x, z) + lift, z];
    };
    surface.quad(corner(start, from), corner(start, to), corner(end, to), corner(end, from), color);
  };
  // Narrow, flush grates run along the paved side of the planting pockets.
  for (const [start, end] of [[15.5, 26.1], [29, 37.6], [40.5, 66.8], [73, 84.8], [90.8, 111.3]]) {
    tile(start, end, 6.01, 6.14, 0.006, grate);
    for (let u = start + 0.04; u < end - 0.03; u += 0.08) tile(u, u + 0.028, 6.03, 6.12, 0.008, slot);
  }
  const mesh = new THREE.Mesh(surface.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  }));
  mesh.name = 'Outfinite trench drains';
  mesh.receiveShadow = true;
  group.add(mesh);
}

const tileLength = 5.12;

export function orientOutfinitePavers(geometry) {
  const positions = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    uv.setXY(i, along(x, z) / tileLength, -across(x, z) / tileLength);
  }
}

export function outfinitePaversTexture() {
  const canvas = document.createElement('canvas');
  const size = 512, courses = 16, unit = size / courses;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#7d7a70';
  ctx.fillRect(0, 0, size, size);
  const mixture = [169, 179, 184, 192, 183, 176, 172, 186];
  for (let row = 0; row < courses; row++) {
    const offset = unit * (1 + (row % 4)) / 5;
    for (let col = 0, start = 0; start < courses; col++) {
      const span = Math.min(courses - start, 2 + Math.floor(hash1(row * 13.17 + col * 7.9) * 3));
      const shade = mixture[Math.floor(hash1(row * 17.09 + col * 5.81 + 1.7) * mixture.length)];
      for (const wrap of [0, -size]) {
        const x = start * unit + offset + wrap, y = row * unit;
        ctx.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 7})`;
        ctx.fillRect(x + 0.75, y + 0.75, span * unit - 1.5, unit - 1.5);
      }
      start += span;
    }
  }
  const pixels = ctx.getImageData(0, 0, size, size);
  for (let index = 0; index < pixels.data.length; index += 4) {
    const grain = (hash1(index * 0.1789) - 0.5) * 12;
    for (let channel = 0; channel < 3; channel++) pixels.data[index + channel] += grain;
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}
