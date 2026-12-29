import { bexleyLandform } from './bexley-landform.mjs';
import { hockfieldPavers } from './hockfield-pavers.mjs';
import { HOCKFIELD_NORTH_APRON, HOCKFIELD_NORTH_LEVEL } from './hockfield-north-apron.mjs';
import { seawallPanels } from './cambridge-seawall.mjs';
import { applySnowCover, snowCoverAfter } from './snow-cover.mjs';
import { nearestBuildingInCells } from './nearest-building.mjs';
import { wetPaving } from './rain.js';
import { riverRainAmount, lowRiverRoughness, RAIN_RINGS } from './river-rain.mjs';
// World: turns campus.json (projected OpenStreetMap data) into meshes, and answers
// physical questions about the world (ground height, wall collisions, water, names).
import * as THREE from 'three';
import { lampPoleBatches, lampPoleSlots } from './lamp-pole-batches.js';
import { buildHaydenGarden } from './hayden-garden.js';
import { buildMcDermottMeadow } from './mcdermott-meadow.js';
import { buildPresidentsGarden } from './presidents-garden.js';
import { prepareHaydenGarden } from './hayden-garden-layout.mjs';
import { buildNextCourtyard, NEXT_BEDS, NEXT_PATIO, prepareNextCourtyard } from './next-courtyard.js';
import { Water } from 'three/addons/objects/Water.js';
import { RIVER_MIRROR, RIVER_REFLECTION_RANGE, riverReflectionView } from './river-reflections.js';
import { makeFacades, makeGround, makeWaterNormal } from './textures.js';
import { makeFacadeMaterial, FacadeAcc, nightUniform, T as FT, MAT as FMAT, G as FG } from './facade.js';
import { haydenWestEnd, specFor, stataSeg, palSeg } from './specs.js';
import { mcnairPlan, MCNAIR_SOFFIT } from './mcnair-overhang.mjs';
import { mccormickFins } from './mccormick-fins.mjs';
import { killianWingRelief } from './killian-wing-relief.mjs';
import { ragonFins } from './ragon-fins.mjs';
import { buildAthleticFields, fieldBoundary } from './athletic-fields.js';
import { buildRobertsStadium, ROBERTS_HARD_SURFACES } from './roberts.js';
import { domeTier } from './rotunda.js';
import { buildDuPontCourts, DU_PONT_SURFACES } from './du-pont.js';
import { buildGrandJunction, GRAND_JUNCTION } from './grand-junction.js';
import { AUDITED_ROOF_COLORS } from './campus-roof-colors.js';
import { cutGroundGeometry, footwayCuts, terrainWaterPlane, triangulateTerrainCuts } from './terrain-cuts.js';
import { buildKresgeOval, kresgeOvalHeight, kresgeOvalMatches, STRATTON_SCULPTURE_PAVING } from './kresge-oval.js';
import { footprintOverlaps, fixtureLanes, footprintBounds, junctionFootprints } from './fixture-clearance.js';
import { buildMaclaurinCourtFace, isMaclaurinCourtFace } from './maclaurin-courtyard.js';
import { haydenEntranceBlocksFixture } from './hayden-north-approach.js';
import { LawnPlacement } from './lawn-placement.js';
import { drawVassarCycleTracks, prepareVassarCycleTracks, vassarCycleTrackRoad } from './vassar-cycle-tracks.js';
import { BRIDGE_CURB, BRIDGE_DECK, BRIDGE_WALK, createHarvardBridge, buildHarvardBridge, outsideBridgePaths } from './harvard-bridge.js';
import { drawHarvardBridgeMap } from './bridge-map.js';
import { buildSmootMarkings } from './bridge-smoots.js';
import { addRibbon, joinGroundPaths } from './ground-ribbons.js';
import { massAveRoadSections, massAveStripTriangles, massAvePilotAt } from './mass-ave-survey.mjs';

export { addRibbon };

export const WATER_Y = -1.3;
export const STEP = 0.55;
export const SMOOT = 1.7018;
const CELL = 32;
const LAWN_LEVEL = 0.02;
const TAU = Math.PI * 2;
const DOME_COLUMNS = 40;
const DOME_RINGS = 12;
const DOME_AZIMUTH_STEP = TAU / DOME_COLUMNS;
const DOME_ELEVATION_STEP = Math.PI / 2 / DOME_RINGS;
const DOME_RIM_APOTHEM = Math.cos(DOME_AZIMUTH_STEP / 2);
const BUILDING_10_LEDGE = 27;
const BUILDING_10_LEDGE_OVERHANG = 0.45;
// Closed 4 m inset of Building 10's measured plan. Mitering its short bays
// vertex by vertex folds the upper footprint over itself at several corners.
const BUILDING_10_SETBACK = [
  -10.425, -22.815, 4.466, 10.365, -1.098, 12.949, 1.752, 19.167,
  41.070, 1.724, 38.066, -4.961, 36.748, -4.366, 32.230, -2.860,
  17.745, -35.202, 10.975, -32.223, -4.534, -25.761,
];
const SHORE_REACH = 18;
const LOW_RIVER_DAY = new THREE.Color(0x405b63);
const WATER_NIGHT_COLOR = new THREE.Color('#192f41');
const RIVERBED_DAY = new THREE.Color('#244954');
const RIVERBED_NIGHT = new THREE.Color('#070f14');

export const hash1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function builtDomeHeight(part, x, z) {
  const dx = x - part.cx, dz = z - part.cz;
  const angle = Math.atan2(dz, dx);
  const middle = (Math.floor(angle / DOME_AZIMUTH_STEP) + 0.5) * DOME_AZIMUTH_STEP;
  // Measure perpendicular to the polygonal rim, then interpolate between the actual mesh rings.
  const radius = Math.hypot(dx, dz) * Math.cos(angle - middle) / (part.R * DOME_RIM_APOTHEM);
  if (radius >= 1) return part.wallTop;
  const near = Math.floor(Math.asin(radius) / DOME_ELEVATION_STEP) * DOME_ELEVATION_STEP;
  const far = near + DOME_ELEVATION_STEP;
  const t = (radius - Math.sin(near)) / (Math.sin(far) - Math.sin(near));
  return part.wallTop + part.rh * THREE.MathUtils.lerp(Math.cos(near), Math.cos(far), t);
}

function peakedRoofHeight(part, x, z) {
  // Each roof face joins an eave to the common peak. Concave footprints can overlap in plan.
  const { ring, cx, cz } = part;
  let peakWeight = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const ax = ring[i], az = ring[i + 1];
    const ex = ring[j] - ax, ez = ring[j + 1] - az;
    const px = cx - ax, pz = cz - az;
    const det = ex * pz - ez * px;
    if (Math.abs(det) < 1e-9) continue;
    const dx = x - ax, dz = z - az;
    const eaveWeight = (dx * pz - dz * px) / det;
    const weight = (ex * dz - ez * dx) / det;
    if (eaveWeight >= -1e-8 && eaveWeight + weight <= 1 + 1e-8) peakWeight = Math.max(peakWeight, weight);
  }
  return part.wallTop + part.rh * Math.min(1, peakWeight);
}

export function ringArea(r) {
  let s = 0; const n = r.length;
  for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; s += r[i] * r[j + 1] - r[j] * r[i + 1]; }
  return s / 2;
}
export function pip(x, z, r) {
  let ins = false; const n = r.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}

function boundaryKey(ring) {
  const edges = [];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const a = `${ring[i]},${ring[i + 1]}`, b = `${ring[j]},${ring[j + 1]}`;
    edges.push(a < b ? `${a}:${b}` : `${b}:${a}`);
  }
  return edges.sort().join(';');
}
// Gabled roof for a small house: ridge along the long axis of the footprint's oriented box.
export function gableFor(ring) {
  const n = ring.length / 2; let best = 0, ax = 1, az = 0;
  for (let k = 0; k < n; k++) { const i = k * 2, j = ((k + 1) % n) * 2; const dx = ring[j] - ring[i], dz = ring[j + 1] - ring[i + 1]; const l = Math.hypot(dx, dz); if (l > best) { best = l; ax = dx / l; az = dz / l; } }
  const ext = (ux, uz) => { let a = Infinity, b = -Infinity; for (let k = 0; k < ring.length; k += 2) { const s = ring[k] * ux + ring[k + 1] * uz; a = Math.min(a, s); b = Math.max(b, s); } return [a, b]; };
  let [a0, a1] = ext(ax, az), [p0, p1] = ext(-az, ax);
  if (p1 - p0 > a1 - a0) { const t = ax; ax = -az; az = t; [a0, a1] = ext(ax, az); [p0, p1] = ext(-az, ax); }
  const ma = (a0 + a1) / 2, mp = (p0 + p1) / 2;
  return { ox: ax * ma - az * mp, oz: az * ma + ax * mp, ax, az, hw: Math.max(0.8, (p1 - p0) / 2), len: a1 - a0 };
}
// split a ring by the ridge line (s = signed distance across the ridge) into the two roof planes
function clipBand(ring, g, a, b) { // keep the part of the ring with a <= s <= b
  const cut = (r, k, side) => { const out = []; const n = r.length / 2; const S = (x, z) => (((x - g.ox) * -g.az + (z - g.oz) * g.ax) - k) * side;
    for (let q = 0; q < n; q++) { const i = q * 2, j = ((q + 1) % n) * 2; const ax = r[i], az = r[i + 1], bx = r[j], bz = r[j + 1]; const sa = S(ax, az), sb = S(bx, bz);
      if (sa >= 0) out.push(ax, az); if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push(ax + (bx - ax) * t, az + (bz - az) * t); } }
    return out; };
  const r1 = cut(ring, a, 1); return r1.length >= 6 ? cut(r1, b, -1) : [];
}
// buildings whose real roofs are vaults: Rockwell Cage (a converted aircraft hangar)
// and the Linde Music Building's three brick volumes, whose curved roofs echo Kresge
const VAULTS = { W53: { rh: -1 }, W33: { rh: 5.5, color: '#a2a7a5', endColor: '#d8d8ce' }, W18: { rh: 3.2, min: 150, color: '#8b4434' } };
export function clipHalf(ring, g, side) {
  const out = []; const n = ring.length / 2; const S = (x, z) => ((x - g.ox) * -g.az + (z - g.oz) * g.ax) * side;
  for (let k = 0; k < n; k++) {
    const i = k * 2, j = ((k + 1) % n) * 2; const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
    const sa = S(ax, az), sb = S(bx, bz);
    if (sa >= 0) out.push(ax, az);
    if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push(ax + (bx - ax) * t, az + (bz - az) * t); }
  }
  return out;
}

function centroid(r) {
  let sx = 0, sz = 0; const n = r.length / 2;
  for (let i = 0; i < r.length; i += 2) { sx += r[i]; sz += r[i + 1]; }
  return [sx / n, sz / n];
}
function segDist2(px, pz, ax, az, bx, bz, out) {
  const dx = bx - ax, dz = bz - az; const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t, qz = az + dz * t;
  if (out) { out[0] = qx; out[1] = qz; }
  return (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
}
// Slide along the tangent at first contact, including a fast move whose endpoints both miss the trunk or pole.
function collidePost(p, prev, x, z, clearance) {
  const dx = p.x - x, dz = p.z - z, r2 = clearance * clearance;
  let nx = dx, nz = dz;
  if (prev) {
    const sx = prev.x - x, sz = prev.z - z, vx = p.x - prev.x, vz = p.z - prev.z;
    const speed2 = vx * vx + vz * vz, approach = -(sx * vx + sz * vz);
    const outside = sx * sx + sz * sz - r2;
    if (outside >= 0 && speed2 > 1e-12) {
      const discriminant = approach * approach - speed2 * outside;
      if (approach <= 0 || discriminant <= 0) return null;
      const time = (approach - Math.sqrt(discriminant)) / speed2;
      if (time > 1) return null;
      nx = sx + time * vx; nz = sz + time * vz;
    } else if (dx * dx + dz * dz >= r2) return null;
    else if (dx * dx + dz * dz < 1e-12) { nx = sx; nz = sz; }
  } else if (dx * dx + dz * dz >= r2) return null;
  const length = Math.hypot(nx, nz);
  if (length > 1e-8) { nx /= length; nz /= length; }
  else { nx = 1; nz = 0; }
  const push = clearance + 0.002 - (dx * nx + dz * nz);
  p.x += nx * push; p.z += nz * push;
  return { nx, nz };
}

function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const h = (a, b) => hash1(a * 57.1 + b * 113.7);
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return (h(xi, zi) * (1 - u) + h(xi + 1, zi) * u) * (1 - v) + (h(xi, zi + 1) * (1 - u) + h(xi + 1, zi + 1) * u) * v;
}

// Rasterize the distance to the mapped banks once for the water shader.
function shoreDistanceMap(rings) {
  const cell = 2.5;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const ring of rings) for (let i = 0; i < ring.length; i += 2) {
    x0 = Math.min(x0, ring[i]); z0 = Math.min(z0, ring[i + 1]);
    x1 = Math.max(x1, ring[i]); z1 = Math.max(z1, ring[i + 1]);
  }
  if (!Number.isFinite(x0)) x0 = z0 = x1 = z1 = 0;
  const pad = SHORE_REACH + cell;
  x0 -= pad; z0 -= pad;
  const width = Math.ceil((x1 + pad - x0) / cell), height = Math.ceil((z1 + pad - z0) / cell);
  const pixels = new Uint8Array(width * height * 4).fill(255);
  const segmentPoint = [0, 0];
  for (const ring of rings) for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
    const minCol = Math.floor((Math.min(ax, bx) - SHORE_REACH - x0) / cell);
    const maxCol = Math.floor((Math.max(ax, bx) + SHORE_REACH - x0) / cell);
    const minRow = Math.floor((Math.min(az, bz) - SHORE_REACH - z0) / cell);
    const maxRow = Math.floor((Math.max(az, bz) + SHORE_REACH - z0) / cell);
    for (let row = minRow; row <= maxRow; row++) {
      const z = z0 + (row + 0.5) * cell;
      for (let col = minCol; col <= maxCol; col++) {
        const x = x0 + (col + 0.5) * cell;
        const k = (row * width + col) * 4;
        const d = Math.sqrt(segDist2(x, z, ax, az, bx, bz, segmentPoint)) * (255 / SHORE_REACH);
        if (d < pixels[k]) pixels[k] = Math.round(d);
      }
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, transform: new THREE.Vector4(x0, z0, 1 / (width * cell), 1 / (height * cell)) };
}

// The far river and grazing reflections stay opaque. At arm's length the
// swimmer and bank faces show through a continuous, tinted surface.
const RIVER_TRANSMISSION = /* glsl */`
  float riverTransmission(float distanceToEye, float eyeHeight) {
    float viewAngle = eyeHeight / max(distanceToEye, 0.01);
    float nearField = 1.0 - smoothstep(4.0, 17.0, distanceToEye);
    return 0.74 * nearField * smoothstep(0.015, 0.32, viewAngle);
  }
`;

const RIVER_SHADING = /* glsl */`
  vec2 river = worldPosition.xz;
  vec3 worldToEye = eye - worldPosition.xyz;
  float distance = length(worldToEye);
  vec3 eyeDirection = worldToEye / max(distance, 0.01);
  float shore = texture2D(shoreSampler, (river - shoreTransform.xy) * shoreTransform.zw).r * ${SHORE_REACH}.0;
  float shallows = 1.0 - smoothstep(1.5, 15.0, shore);

  // Wind ripples on the Charles. Shear two moving scales of short waves
  // with a longer current. Filter each wave before it becomes subpixel.
  vec2 current = texture2D(normalSampler, river / 163.0 + vec2(.0017, -.002) * time).xy * 2.0 - 1.0;
  vec2 uv = river + 6.2 * current;
  vec2 rough = texture2D(normalSampler, uv / vec2(14., 8.) - time * vec2(.019, .06)).xy * 2.0 - 1.0;
  vec2 ripple = texture2D(normalSampler, (uv + current) / vec2(4.6, 2.8) - time * vec2(-.041, .112)).xy * 2.0 - 1.0;
  float footprint = max(length(dFdx(river)), length(dFdy(river)));
  float swell = dot(uv, vec2(.36, .91)) - time * 2.6;
  float chop = dot(uv, vec2(-1.2, 1.8)) + .58 * sin(swell) - time * 4.3;
  float chopFade = 1.0 - smoothstep(.24, 1.6, footprint);
  vec2 slope = vec2(.006, .011) * cos(swell) * (1.0 - smoothstep(.9, 4.0, footprint));
  slope += .22 * current + (.77 * rough + .46 * ripple) * chopFade;
  slope *= mix(.65, 1.36, riverWind) * (1.0 - .43 * shallows);
  vec3 surfaceNormal = normalize(vec3(slope.x, 1.0, slope.y));

  vec3 diffuseLight = vec3(0.0), specularLight = vec3(0.0);
  sunLight(surfaceNormal, eyeDirection, mix(145.0, 78.0, riverWind), 0.74, 0.40, diffuseLight, specularLight);
  vec2 distortion = surfaceNormal.xz * (0.001 + 1.0 / max(distance, 0.8)) * distortionScale;
  float mirrorWeight = riverMirrorVisible * (1.0 - smoothstep(190.0, ${RIVER_REFLECTION_RANGE}.0, distance));
  vec3 reflection = riverSkyColor;
  if (mirrorWeight > 0.0) {
    vec3 mirrorColor = riverReflection(mirrorCoord, river, distortion, eyeDirection, surfaceNormal, distance);
    reflection = mix(riverSkyColor, mirrorColor, mirrorWeight);
  }
  float theta = max(dot(eyeDirection, surfaceNormal), 0.0);
  float reflectance = 0.025 + 0.975 * pow(1.0 - theta, 5.0);
  vec3 shallowsColor = mix(vec3(0.066, 0.102, 0.079), vec3(0.013, 0.028, 0.034), riverNight);
  vec3 body = mix(waterColor, shallowsColor, 0.82 * shallows) * (0.63 + 0.37 * theta);
  body = (body + diffuseLight * 0.10) * mix(0.7, 1.0, getShadowMask());
  vec3 reflected = reflection * 0.86 + vec3(0.009, 0.016, 0.020) * (1.0 - 0.66 * riverNight);
  vec3 outgoingLight = mix(body, reflected, reflectance) + specularLight * (0.28 + 0.62 * reflectance);

  // Break up the short ripples running along the embankment.
  float crest = 0.5 + 0.5 * cos(shore * 2.1 - time * 2.8 + swell * 0.33);
  float breaks = smoothstep(0.04, 0.8, 0.5 + 0.5 * sin(swell + chop * 0.33));
  float edge = (1.0 - smoothstep(1.5, 6.5, shore)) * smoothstep(0.72, 1.0, crest) * breaks;
  vec3 crestColor = mix(vec3(0.23, 0.31, 0.29), vec3(0.021, 0.032, 0.038), riverNight);
  outgoingLight = mix(outgoingLight, crestColor, edge * chopFade * mix(0.18, 0.37, riverWind));
  // Localized impact crests fade before becoming subpixel. No added draw
  // or texture sampling; clear/distant fragments skip the ring math.
  if (riverRain > .002 && footprint < .23 && distance < 75.0) {
    float ring = riverRainRing(river, time * 1.8, footprint);
    float ringFade = (1.0 - smoothstep(.08, .23, footprint)) * (1.0 - smoothstep(28.0, 75.0, distance));
    outgoingLight = mix(outgoingLight, crestColor, ring * ringFade * riverRain * .28);
  }
  float transmission = riverTransmission(distance, worldToEye.y) * (1.0 - reflectance);
  float surfaceAlpha = 1.0 - transmission;
  // Transmission replaces just the body color; keep the reflected skyline,
  // highlights and ripple crests on the surface while blending over the bed.
  outgoingLight = max(vec3(0.0), outgoingLight - transmission * body) / surfaceAlpha;
`;

// ------------------------------------------------------------------ geometry accumulator
export class Acc {
  constructor(uv = false, uvScale = 1) { this.pos = []; this.nor = []; this.col = []; this.uv = uv ? [] : null; this.uvs = uvScale; }
  v(x, y, z, nx, ny, nz, c, u, w) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(c.r, c.g, c.b);
    if (this.uv) { if (u === undefined) { u = x / this.uvs; w = -z / this.uvs; } this.uv.push(u, w); }
  }
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, c) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.v(ax, ay, az, nx, ny, nz, c); this.v(bx, by, bz, nx, ny, nz, c); this.v(cx, cy, cz, nx, ny, nz, c);
  }
  quad(a, b, c, d, col) { this.tri(...a, ...b, ...c, col); this.tri(...a, ...c, ...d, col); }
  ftri(ax, az, bx, bz, cx, cz, y, c, down = false) {
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    const n = down ? -1 : 1;
    if ((ny >= 0) !== down) { this.v(ax, y, az, 0, n, 0, c); this.v(bx, y, bz, 0, n, 0, c); this.v(cx, y, cz, 0, n, 0, c); }
    else { this.v(ax, y, az, 0, n, 0, c); this.v(cx, y, cz, 0, n, 0, c); this.v(bx, y, bz, 0, n, 0, c); }
  }
  get empty() { return this.pos.length === 0; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// A downward ray may land on either the cap or a sloping side. Test the
// same two triangles used by the skin; a plane alone extends past the seam.
export function projectedHeight(triangles, fallback) {
  const surfaces = [];
  for (const [a,b,c] of triangles) {
    const dx=b.x-a.x, dz=b.z-a.z, ex=c.x-a.x, ez=c.z-a.z;
    const det=dx*ez-dz*ex;
    if (Math.abs(det) < 1e-9) continue;
    surfaces.push({ a, ux:ez/det, uz:-ex/det, vx:-dz/det, vz:dx/det, du:b.y-a.y, dv:c.y-a.y });
  }
  return (x,z) => {
    for (const t of surfaces) {
      const dx=x-t.a.x, dz=z-t.a.z;
      const u=t.ux*dx+t.uz*dz, v=t.vx*dx+t.vz*dz;
      if (u>=-1e-6 && v>=-1e-6 && u+v<=1.000001) return t.a.y + t.du*u + t.dv*v;
    }
    return fallback;
  };
}

export function addFlatPoly(acc, ring, holes, y, col, up = true, colFn = null) {
  const contour = []; for (let i = 0; i < ring.length; i += 2) contour.push(new THREE.Vector2(ring[i], ring[i + 1]));
  const hs = (holes || []).map((h) => { const a = []; for (let i = 0; i < h.length; i += 2) a.push(new THREE.Vector2(h[i], h[i + 1])); return a; });
  let tris;
  try { tris = THREE.ShapeUtils.triangulateShape(contour, hs); } catch (e) { return; }
  const pts = contour.concat(...hs);
  const n = up ? 1 : -1;
  for (const [a, b, c] of tris) {
    const A = pts[a], B = pts[b], C = pts[c];
    if (!A || !B || !C) continue;
    const ny = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y);
    const keep = up ? ny >= 0 : ny < 0;
    const P = keep ? [A, B, C] : [A, C, B];
    for (const p of P) acc.v(p.x, y, p.y, 0, n, 0, colFn ? colFn(p.x, p.y) : col);
  }
}

// vertical walls along a ring. sign=+1 faces away from the ring interior, -1 faces into it.
export function addWalls(acc, ring, y0, y1, col, sign, uOff = 0, texW = 32, texH = 28.8, colFn = null, vfn = null) {
  const n = ring.length; if (y1 - y0 < 0.05) return;
  const s = (ringArea(ring) > 0 ? 1 : -1) * sign;
  let dist = uOff;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
    const dx = bx - ax, dz = bz - az; const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const nx = s * dz / len, nz = -s * dx / len;
    const c = colFn ? colFn(i) : col;
    const u0 = dist / texW, u1 = (dist + len) / texW, v0 = vfn ? vfn(y0) : y0 / texH, v1 = vfn ? vfn(y1) : y1 / texH;
    const fwd = (-dz * nx + dx * nz) > 0;
    const P = [[ax, y0, az, u0, v0], [bx, y0, bz, u1, v0], [bx, y1, bz, u1, v1], [ax, y1, az, u0, v1]];
    const order = fwd ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const k of order) { const p = P[k]; acc.v(p[0], p[1], p[2], nx, 0, nz, c, p[3], p[4]); }
    dist += len;
  }
}
export function offsetRing(ring, d) {
  const n = ring.length / 2; const s = ringArea(ring) > 0 ? 1 : -1; const out = new Float64Array(ring.length);
  for (let i = 0; i < n; i++) {
    const p = (i - 1 + n) % n, q = (i + 1) % n;
    const x = ring[i * 2], z = ring[i * 2 + 1];
    let ex0 = x - ring[p * 2], ez0 = z - ring[p * 2 + 1], ex1 = ring[q * 2] - x, ez1 = ring[q * 2 + 1] - z;
    const l0 = Math.hypot(ex0, ez0) || 1, l1 = Math.hypot(ex1, ez1) || 1; ex0 /= l0; ez0 /= l0; ex1 /= l1; ez1 /= l1;
    const n0x = s * ez0, n0z = -s * ex0, n1x = s * ez1, n1z = -s * ex1;
    let nx = n0x + n1x, nz = n0z + n1z; const l = Math.hypot(nx, nz);
    if (l < 1e-4) { nx = n1x; nz = n1z; } else { nx /= l; nz /= l; }
    const m = d / Math.max(0.35, nx * n1x + nz * n1z);
    out[i * 2] = x + nx * m; out[i * 2 + 1] = z + nz * m;
  }
  return out;
}

function crossesRing(ring) {
  const side = (a, b, c) => (ring[b] - ring[a]) * (ring[c + 1] - ring[a + 1]) -
    (ring[b + 1] - ring[a + 1]) * (ring[c] - ring[a]);
  for (let a = 0; a < ring.length; a += 2) {
    const b = (a + 2) % ring.length;
    for (let c = a + 4; c < ring.length; c += 2) {
      const d = (c + 2) % ring.length;
      if (d === a) continue;
      if (side(a, b, c) * side(a, b, d) < -1e-9 && side(c, d, a) * side(c, d, b) < -1e-9) return true;
    }
  }
  return false;
}

export function fitBuildingOffset(ring, distance) {
  const area = ringArea(ring);
  // A normal offset can fold back at narrow recesses or short corners.
  // Shrink the trim until it can form one continuous roof edge.
  for (; Math.abs(distance) >= 0.05; distance /= 2) {
    const candidate = offsetRing(ring, distance);
    const ratio = ringArea(candidate) / area;
    if (ratio > 0 && (ratio - 1) * distance > 0 && !crossesRing(candidate)) return { ring: candidate, distance };
  }
  return null;
}

export function addBand(acc, inner, outer, y, col, down = false) {
  const n = inner.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    acc.ftri(inner[i], inner[i + 1], outer[i], outer[i + 1], outer[j], outer[j + 1], y, col, down);
    acc.ftri(inner[i], inner[i + 1], outer[j], outer[j + 1], inner[j], inner[j + 1], y, col, down);
  }
}

export function addBox(acc, cx, cy, cz, sx, sy, sz, ry, col) {
  const c = Math.cos(ry), s = Math.sin(ry), hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
  const p = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(-hx, hy, -hz), P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)];
  const faces = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]];
  for (const [a, b, d, e] of faces) { acc.tri(...p[a], ...p[b], ...p[d], col); acc.tri(...p[a], ...p[d], ...p[e], col); }
}

function dashes(pts, dash, gap) {
  const out = []; let cur = []; let t = 0, on = true;
  for (let i = 0; i < pts.length - 2; i += 2) {
    let ax = pts[i], az = pts[i + 1]; const bx = pts[i + 2], bz = pts[i + 3];
    let segL = Math.hypot(bx - ax, bz - az); const ux = (bx - ax) / (segL || 1), uz = (bz - az) / (segL || 1);
    if (on && !cur.length) cur.push(ax, az);
    let guard = 0;
    while (segL > 1e-6 && guard++ < 10000) {
      const lim = on ? dash : gap; const step = Math.min(segL, lim - t);
      ax += ux * step; az += uz * step; segL -= step; t += step;
      if (on) cur.push(ax, az);
      if (t >= lim - 1e-6) { t = 0; if (on) { if (cur.length >= 4) out.push(cur); cur = []; } on = !on; if (on) cur.push(ax, az); }
    }
  }
  if (on && cur.length >= 4) out.push(cur);
  return out;
}

// ------------------------------------------------------------------ building styling
const C = (hex) => new THREE.Color(hex);
const MAIN_GROUP = new Set(['1', '2', '3', '4', '5', '6', '7', '8', '10', '11', '13', '14', '33', '35', '37', '24', '16', '56', '57', '17']);
const GLASSY = new Set(['76', 'E14', 'E15', 'E52', 'E62', 'E38', 'E39', 'NE47', 'E94', 'E37', 'E25', 'E18', 'E19', '46', 'W1', 'E40', 'NE49']);
const CONCRETE = new Set(['54', '18', '66', '26', '36', '39', '9', '12', '20', '48', '62', '64', '68', 'E17', 'E23', '50']);
const PASTEL = ['#f3f0e8', '#d6e0e4', '#eadcc2', '#c8d5c2', '#e7d1cf', '#bfcbd7', '#f0e2b6', '#aab9c6', '#d8cdbd', '#9fb0a3'];
const STATA_T = ['#f2f2f2', '#c8654b', '#f0c457', '#89a7c3', '#e0ddd6', '#b8bfc6'];

function pick(arr, h) { return arr[Math.floor(h * arr.length) % arr.length]; }
function styleFor(b, i, boston, domeDist = 1e9) {
  const ref = b.ref || '', k = b.k || '';
  const h = hash1(i * 7.13 + (b.p[0] || 0)), h2 = hash1(i * 3.31 + 1);
  let style, tint = '#ffffff';
  if (ref === '32') { style = 'metal'; tint = pick(STATA_T, h); }
  else if (ref === 'W79') style = 'grid';
  else if (MAIN_GROUP.has(ref)) style = 'limestone';
  else if (CONCRETE.has(ref)) style = 'concrete';
  else if (GLASSY.has(ref)) style = 'glass';
  else if (k === 'dormitory' || /^W\d/.test(ref) || /^NW/.test(ref)) style = h < 0.75 ? 'brick' : 'modern';
  else if (k === 'garage' || k === 'parking' || k === 'shed' || k === 'roof' || k === 'service') style = 'concrete';
  else if (['house', 'residential', 'apartments', 'detached', 'terrace', 'semidetached_house'].includes(k)) {
    if (boston) style = h < 0.55 ? 'brownstone' : 'brick';
    else { style = b.h < 15 && h < 0.65 ? 'clapboard' : 'brick'; if (style === 'clapboard') tint = pick(PASTEL, h2); }
  } else if (ref) style = pick(['modern', 'brick', 'concrete', 'glass', 'modern'], h);
  else if (domeDist < 210 && !boston) style = 'limestone';
  else if (b.h > 30) style = h < 0.5 ? 'glass' : 'modern';
  else if (boston) style = pick(['brownstone', 'brick', 'brick', 'modern'], h);
  else style = pick(['brick', 'modern', 'clapboard', 'brick', 'concrete', 'glass'], h);
  if (b.mat === 'brick') style = 'brick';
  if (b.mat === 'glass') style = 'glass';
  if (b.mat === 'concrete') style = 'concrete';
  if (style === 'clapboard' && tint === '#ffffff') tint = pick(PASTEL, h2);
  if (b.c && ['modern', 'clapboard', 'metal', 'glass', 'concrete'].includes(style)) tint = b.c;
  const col = new THREE.Color(); try { col.setStyle(tint); } catch { col.set('#ffffff'); }
  const v = 0.92 + hash1(i * 3.7) * 0.14; col.multiplyScalar(v);
  return { style, tint: col };
}

// ------------------------------------------------------------------ World
export class World {
  constructor(data, scene, opts = {}) {
    this.data = data; this.scene = scene;
    const [x0, z0, x1, z1] = data.bounds;
    this.bounds = { x0, z0, x1, z1 };
    this.season = opts.season || 'fall';
    this.quality = opts.quality || 'high';
    this.site = opts.site;
    this.terrainCuts = (opts.terrainCuts ?? []).map(cut => ({ ...cut, ...footprintBounds(cut.ring) }));
    this.rails = new Map();
    this.walkSurfaces = new Map();
    this.bridge = createHarvardBridge(data.bridge, data.R);
    if (this.bridge) for (const cut of [this.bridge.passage, this.bridge.storrow]) {
      if (cut) this.terrainCuts.push({ ...cut, ...footprintBounds(cut.ring) });
    }
    prepareNextCourtyard(data);
    prepareHaydenGarden(data);
    this.vassarCycleTracks = prepareVassarCycleTracks(data, this.site);
    if (this.site) this.data.A.push(...this.site.areas);
    if (this.site?.trees) this.data.T.push(...this.site.trees);
    this.group = new THREE.Group(); scene.add(this.group);
    this.buildings = []; this.hash = new Map(); this.byRef = new Map();
    this.hideRefs = new Set(opts.hideRefs || []);
  }
  async build(progress = () => {}) {
    const tick = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    progress(0.46, 'Painting facades'); await tick();
    this.facades = makeFacades(this.quality);
    this.groundTex = makeGround(this.quality);
    progress(0.55, `Raising ${this.data.B.length.toLocaleString()} buildings`); await tick();
    this.prepBuildings();
    this.buildGrid();
    this.prepRoads();
    this.buildBuildings();
    progress(0.68, 'Paving Mass Ave and filling the Charles'); await tick();
    this.buildGround();
    this.buildBridge();
    progress(0.8, 'Lighting the streetlamps'); await tick();
    this.buildLamps();
    progress(0.86, 'Drawing the campus map'); await tick();
    this.buildMapCanvas();
  }

  prepBuildings() {
    const list = this.data.B;
    const footprints = new Map();
    list.forEach((b, i) => {
      // MIT buildings mapped without a ref tag still carry their number in the name ("E15 Wiesner Building", "12 Su Building")
      if (!b.ref && b.n) { const m = /^((?:NE|NW|N|E|W)?\d{1,2}[A-C]?)(?:\s|$)/.exec(b.n); if (m) b.ref = m[1]; }
      const mappedRing = Float64Array.from(b.p);
      const holes = (b.o || []).map((h) => Float64Array.from(h));
      // All the tiers of each rotunda share a center. Averaging the
      // unequally spaced survey vertices offset the skylight by over a metre.
      const rotunda = (b.ref === '10' && b.m >= 30 && b.p.length >= 36) ||
        (b.ref === '7' && b.m >= 27.8 && b.p.length >= 36);
      // The reactor drum was surveyed more densely along its east side.
      // Fit both drum and dome to the same center and angular divisions.
      const reactor = b.ref === 'MITR' && b.r === 'dome';
      const [cx, cz] = reactor ? [-357.25, -63.05] :
        rotunda ? (b.ref === '10' ? [9.85, -15.1] : [-80.68, 46.94]) : centroid(mappedRing);
      const skylight = rotunda && b.mat === 'glass';
      const base0 = skylight ? b.m - .46 : b.m || 0, top = Math.max(b.h, base0 + 0.5);
      const mcnair = mcnairPlan(b.ref,mappedRing,top,base0);
      const base = mcnair ? MCNAIR_SOFFIT : base0;
      const rh = b.r ? Math.min(b.rh || 3, top - base) : 0;
      let R = 0; for (let k = 0; k < mappedRing.length; k += 2) R += Math.hypot(mappedRing[k] - cx, mappedRing[k + 1] - cz); R /= (mappedRing.length / 2);
      const fittedDome = (rotunda || reactor) && b.r === 'dome';
      let ring = mappedRing;
      if (rotunda || reactor) {
        ring = new Float64Array(2 * DOME_COLUMNS);
        for (let j = 0; j < DOME_COLUMNS; j++) {
          const angle = j * DOME_AZIMUTH_STEP;
          ring[j * 2] = cx + R * Math.cos(angle);
          ring[j * 2 + 1] = cz + R * Math.sin(angle);
        }
      }
      const { minX: minx, maxX: maxx, minZ: minz, maxZ: maxz } = footprintBounds(ring);
      let Rmax = 0; for (let k = 0; k < ring.length; k += 2) Rmax = Math.max(Rmax, Math.hypot(ring[k] - cx, ring[k + 1] - cz));
      const rec = { i, ring, holes, minx, minz, maxx, maxz, cx, cz, base, top, wallTop: top - rh, roof: b.r || 'flat', rh, R, Rmax, name: b.n || '', ref: b.ref || '', kind: b.k || '', area: Math.abs(ringArea(ring)), part: !!b.part };
      if (mcnair) rec.mcnair = mcnair;
      if (rotunda) rec.rotunda = true;
      if (skylight) rec.skylight = true;
      if (fittedDome) rec.roofHeight = (x, z) => builtDomeHeight(rec, x, z);
      this.buildings.push(rec);
      // Curated replacements keep their original index for survey and collision lookups.
      if (b.duplicate) { rec.duplicate = true; return; }
      const limits = [minx, minz, maxx, maxz, base, top, rec.roof, rh, rec.ref, rec.name, ring.length, holes.length].join('|');
      const matching = footprints.get(limits);
      if (matching) {
        const key = boundaryKey(ring), courts = holes.map(boundaryKey).sort().join('|');
        // Same part listed twice in the map export. Keep its raw index to preserve address lookups.
        rec.duplicate = matching.some((part) => boundaryKey(part.ring) === key && part.holes.map(boundaryKey).sort().join('|') === courts);
        if (!rec.duplicate) matching.push(rec);
      } else footprints.set(limits, [rec]);
      // detached and semi-detached houses get pitched gable roofs (OSM rarely tags roof shapes)
      const houseK = rec.kind === 'house' || rec.kind === 'detached' || rec.kind === 'semidetached_house' || (rec.kind === 'apartments' && rec.area < 240 && hash1(i * 3.7) < 0.45);
      if ((rec.roof === 'flat' || rec.roof === 'gabled') && houseK && base < 0.5 && rec.area < 340 && top > 5 && top < 16 && !holes.length) {
        const g = gableFor(ring); const grh = Math.min(Math.max(g.hw * 0.8, 1.8), 4.2, top - 3);
        if (grh > 1 && g.len > 3) { rec.roof = 'gable'; rec.rh = grh; rec.wallTop = top - grh; rec.gable = g; }
      }
      const vault = VAULTS[rec.ref];
      if (vault && rec.area > (vault.min || 300) && base < 0.5 && !holes.length) {
        const g = gableFor(ring); const vrh = vault.rh < 0 ? top - 1.2 : Math.min(vault.rh, top - 4);
        rec.roof = 'barrel'; rec.rh = vrh; rec.wallTop = top - vrh; rec.gable = g;
      }
      if (rec.duplicate) return;
      const ix0 = Math.floor((minx - 2) / CELL), ix1 = Math.floor((maxx + 2) / CELL), iz0 = Math.floor((minz - 2) / CELL), iz1 = Math.floor((maxz + 2) / CELL);
      for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
        const key = ix * 100003 + iz; let a = this.hash.get(key); if (!a) { a = []; this.hash.set(key, a); } a.push(rec);
      }
      if (mcnair) {
        // The upper shell remains the map/directory record. Only actual enclosed
        // lower footprint and posts are indexed as collision, avoiding fake wall.
        for (const ring of [mcnair.lower,...mcnair.postRings]) {
          const {minX:minx,maxX:maxx,minZ:minz,maxZ:maxz}=footprintBounds(ring);
          this.indexSolid({ring,holes:[],minx,maxx,minz,maxz,base:0,top:MCNAIR_SOFFIT,
            wallTop:MCNAIR_SOFFIT,roof:'flat',ref:'37',kind:'mcnair-ground',rh:0,
            cx:(minx+maxx)/2,cz:(minz+maxz)/2,area:Math.abs(ringArea(ring)),i:-1});
        }
      }
      if (rec.ref) { let g = this.byRef.get(rec.ref); if (!g) { g = { ref: rec.ref, name: rec.name, parts: [] }; this.byRef.set(rec.ref, g); } g.parts.push(rec); if (!g.name && rec.name) g.name = rec.name; }
    });
    for (const g of this.byRef.values()) {
      let sx = 0, sz = 0, sa = 0, top = 0;
      for (const p of g.parts) { sx += p.cx * p.area; sz += p.cz * p.area; sa += p.area; top = Math.max(top, p.top); }
      g.cx = sx / (sa || 1); g.cz = sz / (sa || 1); g.area = sa; g.top = top;
      g.label = g.name ? g.name.replace(new RegExp('^' + g.ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*'), '') : '';
    }
    // unnamed pieces take the number of the MIT building they sit inside or touch
    const q = [0, 0];
    for (const b of this.buildings) {
      if (b.ref || b.duplicate) continue;
      for (const o of this.cands(b.cx, b.cz)) {
        if (!o.ref || o === b) continue;
        let near = this.inside(o, b.cx, b.cz);
        if (!near) { const r = o.ring; for (let i = 0; i < r.length && !near; i += 2) { const j = (i + 2) % r.length; near = segDist2(b.cx, b.cz, r[i], r[i + 1], r[j], r[j + 1], q) < 4; } }
        if (near) { b.ref = o.ref; b.inheritedRef = true; this.data.B[b.i].ref = o.ref; this.byRef.get(o.ref)?.parts.push(b); break; }
      }
    }
    for (const c of this.buildings) {
      if (c.base < 0.5 || c.duplicate) continue;
      for (const b of this.cands(c.cx, c.cz)) if (b !== c && Math.abs(b.top - c.base) < 1.2 && this.inside(b, c.cx, c.cz)) b.covered = true;
    }
    // OpenStreetMap draws Building 10's portico as a solid 21 m slab; it is replaced by a modelled colonnade
    for (const b of this.buildings) if (b.ref === '10' && b.ring.length === 8 && Math.abs(b.top - 21) < 1.6 && b.base < 1) { b.hidden = true; this.portico10 = b; }
    // Landmarks supplies the Lobby 7 attic mesh and its matching collision volume.
    this.lobby7Attic = this.byRef.get('7')?.parts.find((b) => b.base === 18.7 && b.top === 22.7 && b.ring.length === 12);
    if (this.lobby7Attic) this.lobby7Attic.hidden = true;
    // Baker House: the thin full-height strips on the north side are Aalto's cascading stair runs, modelled in landmarks
    this.bakerStairs = [];
    for (const b of this.buildings) {
      if (b.ref !== 'W7' || b.top < 15) continue;
      let per = 0; const r = b.ring; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; per += Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); }
      if (b.area / per < 1.8 && per > 40) { b.hidden = true; this.bakerStairs.push(b); }
    }
    // the cogeneration plant's round stack is really a truncated cone (modelled in landmarks)
    for (const b of this.buildings) if (b.ref === '42' && b.ring.length / 2 >= 12 && b.area < 40 && b.top > 40) { b.hidden = true; this.cogenStack = b; }
    let gd = null;
    for (const b of this.buildings) if (b.roof === 'dome' && Math.hypot(b.cx, b.cz) < 150 && (!gd || b.top > gd.top)) gd = b;
    this.greatDome = gd;
  }
  cands(x, z) { return this.hash.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || []; }
  indexSolid(rec) {
    const ix0 = Math.floor((rec.minx - 2) / CELL), ix1 = Math.floor((rec.maxx + 2) / CELL), iz0 = Math.floor((rec.minz - 2) / CELL), iz1 = Math.floor((rec.maxz + 2) / CELL);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const key = ix * 100003 + iz; let a = this.hash.get(key); if (!a) { a = []; this.hash.set(key, a); } a.push(rec);
    }
  }
  addBuilding(rec) {
    this.buildings.push(rec);
    this.indexSolid(rec);
    if (rec.ref) { let g = this.byRef.get(rec.ref); if (!g) { g = { ref: rec.ref, name: rec.name, parts: [], cx: rec.cx, cz: rec.cz, area: rec.area, top: rec.top, label: '' }; this.byRef.set(rec.ref, g); } g.parts.push(rec); g.top = Math.max(g.top, rec.top); }
  }
  removeBuildings(pred) {
    for (const [k, a] of this.hash) this.hash.set(k, a.filter((b) => !pred(b)));
    for (const g of this.byRef.values()) g.parts = g.parts.filter((b) => !pred(b));
  }
  inside(b, x, z) {
    if (x < b.minx || x > b.maxx || z < b.minz || z > b.maxz) return false;
    if (!pip(x, z, b.ring)) return false;
    for (const h of b.holes) if (pip(x, z, h)) return false;
    return true;
  }
  roofAt(b, x, z) {
    if (b.roofHeight) return b.roofHeight(x, z);
    if (b.roof === 'flat') return b.top;
    if (b.roof === 'barrel') { const g = b.gable; const q = Math.abs((x - g.ox) * -g.az + (z - g.oz) * g.ax) / g.hw; return b.wallTop + b.rh * Math.sqrt(Math.max(0, 1 - q * q)); }
    if (b.roof === 'gable') {
      const g = b.gable, dx = x - g.ox, dz = z - g.oz;
      const across = Math.abs(-dx * g.az + dz * g.ax);
      let fraction = 1 - across / g.hw;
      if (g.hip > 0) {
        const along = Math.abs(dx * g.ax + dz * g.az);
        fraction = Math.min(fraction, (g.halfLength - along) / g.hip);
      }
      return b.wallTop + b.rh * Math.max(0, fraction);
    }
    if (b.roof === 'shell') { const s = b.shell; return Math.max(0, Math.sqrt(Math.max(0, s.R * s.R - (x - s.ox) ** 2 - (z - s.oz) ** 2)) - s.h0); }
    if (b.roof === 'dome' || b.roof === 'onion') { const q = Math.hypot(x - b.cx, z - b.cz) / Math.max(b.R, 0.5); return q >= 1 ? b.wallTop : b.wallTop + b.rh * Math.sqrt(1 - q * q); }
    return b.rh > 0.2 ? peakedRoofHeight(b, x, z) : b.top;
  }
  isWater(x, z) { return this.typeAt(x, z) === 1; }
  waterAtHeight(x, z, feetY) {
    if (feetY > WATER_Y + 0.05) return false;
    if (this.isWater(x, z)) return true;
    return !!this.bridge?.onDeck(x, z, 1.5) && this._isWaterRaw(x, z);
  }
  isLand(x, z) { const t = this.typeAt(x, z); return t === 0 || t === 3; }
  terrainCutAt(x, z) {
    for (const cut of this.terrainCuts) {
      if (x >= cut.minX && x <= cut.maxX && z >= cut.minZ && z <= cut.maxZ && pip(x, z, cut.ring)) return cut;
    }
    return null;
  }
  terrainCutHeight(x, z) {
    return this.terrainCutAt(x, z)?.height(x, z) ?? null;
  }
  gradeAt(x, z) {
    return this.terrainCutHeight(x, z) ?? this.surfaceGradeAt(x, z);
  }
  surfaceGradeAt(x, z) {
    return Math.max(this.site?.heightAt(x, z) ?? 0, kresgeOvalHeight(x, z));
  }
  addRail(ax, az, bx, bz, base, top, width) {
    const length = Math.hypot(bx - ax, bz - az);
    if (length <= 0.01 || top <= base) return;
    this.indexRail({ ax, az, bx, bz, base, top, half: width / 2, nx: (az - bz) / length, nz: (bx - ax) / length });
  }

  addPost(x, z, base, top, radius) {
    this.indexRail({ ax: x, az: z, bx: x, bz: z, base, top, half: radius, post: true });
  }

  indexRail(rail) {
    const { ax, az, bx, bz, half } = rail;
    const x0 = Math.floor((Math.min(ax, bx) - half) / CELL), x1 = Math.floor((Math.max(ax, bx) + half) / CELL);
    const z0 = Math.floor((Math.min(az, bz) - half) / CELL), z1 = Math.floor((Math.max(az, bz) + half) / CELL);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const key = x * 100003 + z;
      let cell = this.rails.get(key);
      if (!cell) this.rails.set(key, cell = []);
      cell.push(rail);
    }
  }

  collideRails(p, y, radius, height, prev) {
    if (!this.rails.size) return null;
    const x0 = Math.floor((Math.min(p.x, prev?.x ?? p.x) - radius) / CELL);
    const x1 = Math.floor((Math.max(p.x, prev?.x ?? p.x) + radius) / CELL);
    const z0 = Math.floor((Math.min(p.z, prev?.z ?? p.z) - radius) / CELL);
    const z1 = Math.floor((Math.max(p.z, prev?.z ?? p.z) + radius) / CELL);
    let checked, nearest;
    let hit = null;
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const cell = this.rails.get(x * 100003 + z);
      if (!cell) continue;
      checked ??= new Set(); nearest ??= [0, 0];
      for (const rail of cell) {
        if (checked.has(rail) || y >= rail.top - 0.02 || y + height <= rail.base + 0.02) continue;
        checked.add(rail);
        const { ax, az, bx, bz, nx, nz, half } = rail;
        const clearance = radius + half;
        if (rail.post) {
          const normal = collidePost(p, prev, ax, az, clearance);
          if (normal) hit = { ...normal, top: rail.top, b: null };
          continue;
        }
        const d2 = segDist2(p.x, p.z, ax, az, bx, bz, nearest);
        const side = (p.x - ax) * nx + (p.z - az) * nz;
        const previousSide = prev ? (prev.x - ax) * nx + (prev.z - az) * nz : side;
        const crossed = side * previousSide < 0;
        if (d2 >= clearance ** 2 && !crossed) continue;
        if (crossed) {
          const t = previousSide / (previousSide - side);
          const sx = prev.x + (p.x - prev.x) * t, sz = prev.z + (p.z - prev.z) * t;
          if (segDist2(sx, sz, ax, az, bx, bz) >= clearance ** 2 && d2 >= clearance ** 2) continue;
        }
        const distance = Math.sqrt(d2), direction = Math.sign(previousSide || side) || 1;
        const rx = !crossed && distance > 0.0001 ? (p.x - nearest[0]) / distance : nx * direction;
        const rz = !crossed && distance > 0.0001 ? (p.z - nearest[1]) / distance : nz * direction;
        p.x = nearest[0] + rx * (clearance + 0.002); p.z = nearest[1] + rz * (clearance + 0.002);
        hit = { nx: rx, nz: rz, top: rail.top, b: null };
      }
    }
    return hit;
  }

  // Some pedestrian routes climb a stair or a plaza built above the terrain.
  // Index the actual tread polygons for walkers and map arrivals. The ceiling
  // keeps a player beneath an elevated landing on the lower level.
  addWalkSurface(ring, y) {
    const b = footprintBounds(ring);
    const surface = { ring, y, ...b };
    for (let x = Math.floor(b.minX / CELL); x <= Math.floor(b.maxX / CELL); x++) {
      for (let z = Math.floor(b.minZ / CELL); z <= Math.floor(b.maxZ / CELL); z++) {
        const key = x * 100003 + z;
        if (!this.walkSurfaces.has(key)) this.walkSurfaces.set(key, []);
        this.walkSurfaces.get(key).push(surface);
      }
    }
  }

  groundSurfaceAt(x, z, ceiling = Infinity) {
    const bridge = this.bridge;
    const onBridge = bridge?.onDeck(x, z);
    const type = this.typeAt(x, z);
    // The 1 m ground raster can color a cell just outside a river railing
    // as bridge. Test the original shoreline in that narrow fringe, too.
    const underBridge = onBridge ? ceiling < bridge.roadHeightAt(x, z) : type === 2 && bridge?.onDeck(x, z, 1.5);
    const water = type === 1 || (underBridge && this._isWaterRaw(x, z));
    const cut = this.terrainCutHeight(x, z);
    let ground = water ? WATER_Y : cut ?? 0;
    const grade = cut ?? this.surfaceGradeAt(x, z);
    if (grade > 0 && grade > ground && grade <= ceiling) ground = grade;
    if (!water && cut === null && this.lawnPlacement) {
      ground = this.lawnPlacement.groundHeightAt(x, z, ground, ceiling);
    }
    if (onBridge) {
      const along = bridge.stationAt(x, z), across = Math.abs(bridge.offsetAt(x, z));
      const rise = bridge.riseAt(along), deck = BRIDGE_DECK.top + rise;
      if (deck <= ceiling) ground = Math.max(ground, deck);
      // The panels extend from the granite curb to the outside edge.
      if (across >= BRIDGE_WALK.distance - BRIDGE_WALK.width / 2 && across <= 10.72 && rise + BRIDGE_WALK.top <= ceiling) {
        ground = Math.max(ground, rise + BRIDGE_WALK.top);
      }
      if (Math.abs(across - BRIDGE_CURB.distance) <= BRIDGE_CURB.width / 2 && rise + BRIDGE_CURB.top <= ceiling) {
        ground = Math.max(ground, rise + BRIDGE_CURB.top);
      }
    }
    const surfaces = this.walkSurfaces.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL));
    if (surfaces) for (const s of surfaces) {
      if (s.y > ground && s.y <= ceiling && x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ &&
          pip(x, z, s.ring)) ground = s.y;
    }
    return ground;
  }

  groundAt(x, z, y, step = STEP) {
    let g = this.groundSurfaceAt(x, z, y + step), on = null;
    const parkedTop = this.site?.parkedTopAt(x, z) ?? 0;
    if (parkedTop > 0 && parkedTop > g && parkedTop <= y + step) g = parkedTop;
    for (const b of this.cands(x, z)) {
      if (!this.inside(b, x, z)) continue;
      const r = this.roofAt(b, x, z);
      if (r <= y + step && r > g) { g = r; on = b; }
    }
    if (this.extraGround) for (const f of this.extraGround) { const r = f(x, z, y); if (r !== null && r <= y + step && r > g) g = r; }
    this._on = on;
    return g;
  }
  collide(p, y, r, height = 1.75, prev) {
    let hit = null; const q = [0, 0];
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const b of this.cands(p.x, p.z)) {
        if (y + height <= b.base + 0.05) continue;
        if (p.x < b.minx - r || p.x > b.maxx + r || p.z < b.minz - r || p.z > b.maxz + r) continue;
        if (b.contactRing && y >= b.top - 0.01) continue;
        const section = b.contactRing?.(y, y + height);
        const inside = section ? pip(p.x, p.z, section) : this.inside(b, p.x, p.z);
        let best = Infinity, bx = 0, bz = 0;
        const rings = section ? [section] : b.holes.length ? [b.ring, ...b.holes] : [b.ring];
        for (const ring of rings) {
          const n = ring.length;
          for (let i = 0; i < n; i += 2) {
            const j = (i + 2) % n;
            const d2 = segDist2(p.x, p.z, ring[i], ring[i + 1], ring[j], ring[j + 1], q);
            if (d2 < best) { best = d2; bx = q[0]; bz = q[1]; }
          }
        }
        if (!inside && best >= r * r) continue;
        const tapered = b.roofHeight || b.roof === 'shell';
        const x = inside ? p.x : bx, z = inside ? p.z : bz;
        if (!section && b.baseHeight && y + height <= b.baseHeight(x, z) + 0.05) continue;
        const blockTop = section ? b.top : inside || tapered ? this.roofAt(b, x, z) : b.wallTop;
        if (!section && y >= blockTop - STEP) continue;
        // A player already supported by a curved roof can walk along its upper surface.
        if (section && b.roofHeight && prev && this.inside(b, prev.x, prev.z)
          && y >= b.roofHeight(prev.x, prev.z) - 0.025 && y + STEP >= b.roofHeight(p.x, p.z)) continue;
        const d = Math.sqrt(best) || 1e-4;
        let nx, nz;
        if (inside) { nx = (bx - p.x) / d; nz = (bz - p.z) / d; }
        else { nx = (p.x - bx) / d; nz = (p.z - bz) / d; }
        p.x = bx + nx * (r + 0.001); p.z = bz + nz * (r + 0.001);
        hit = { nx, nz, top: tapered ? blockTop : b.wallTop, b }; moved = true;
      }
      if (this.extraColliders) for (const c of this.extraColliders) {
        if (y > c.top - STEP || y + height < c.base) continue;
        const dx = p.x - c.x, dz = p.z - c.z; const d = Math.hypot(dx, dz);
        if (d < c.r + r && d > 1e-4) { p.x = c.x + dx / d * (c.r + r); p.z = c.z + dz / d * (c.r + r); hit = { nx: dx / d, nz: dz / d, top: c.top, b: null }; moved = true; }
      }
      const terrainHit = this.site?.collide(p, y, r, height);
      if (terrainHit) { hit = terrainHit; moved = true; }
      const railHit = this.collideRails(p, y, r, height, iter === 0 ? prev : null);
      if (railHit) { hit = railHit; moved = true; }
      const fenceHit = this.fences?.collide(p, y, r, height, iter === 0 ? prev : null);
      if (fenceHit) { hit = fenceHit; moved = true; }
      if (!moved) break;
    }
    return hit;
  }
  solidAt(x, y, z) {
    for (const b of this.cands(x, z)) {
      if (y < b.base || y > b.top) continue;
      if (!this.inside(b, x, z)) continue;
      if (b.contactRing && !pip(x, z, b.contactRing(y, y))) continue;
      if (y >= (b.baseHeight?.(x, z) ?? b.base) && y < this.roofAt(b, x, z)) return b;
    }
    for (const rail of this.rails.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || []) {
      if (y >= rail.base && y < rail.top && segDist2(x, z, rail.ax, rail.az, rail.bx, rail.bz) < rail.half ** 2) return rail;
    }
    if (this.site?.solidAt(x, y, z)) return this.site;
    return this.fences?.solidAt(x, y, z) || null;
  }
  distToRef(ref, x, z) {
    const g = this.byRef.get(ref); if (!g) return Infinity;
    let best = Infinity; const q = [0, 0];
    for (const b of g.parts) {
      if (this.inside(b, x, z)) return 0;
      const ring = b.ring, n = ring.length;
      for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; best = Math.min(best, segDist2(x, z, ring[i], ring[i + 1], ring[j], ring[j + 1], q)); }
    }
    return Math.sqrt(best);
  }
  nearestBuilding(x, z, maxD = 14) {
    return nearestBuildingInCells(this.hash, CELL, x, z, maxD, (part, px, pz) => this.inside(part, px, pz), segDist2);
  }

  // Roof machinery must sit on one continuous slab. Testing just four
  // corners misses narrow internal courts and notches in concave roofs.
  canPlaceUnit(b, x, z, sx, sy, sz) {
    const w = sx / 2 + 1.2, d = sz / 2 + 1.2;
    const bounds = [x-w,z-d,x+w,z-d,x+w,z+d,x-w,z+d];
    for (let k = 0; k < 8; k += 2) if (!this.inside(b,bounds[k],bounds[k+1])) return false;
    for (let k = 0; k < b.ring.length; k += 2) {
      if (Math.abs(b.ring[k]-x) < w && Math.abs(b.ring[k+1]-z) < d) return false;
    }
    if (b.holes.some(hole => footprintOverlaps(hole, bounds))) return false;
    return !this.cands(x,z).some(other => other !== b && other.top > b.top + .01 &&
      other.base < b.top + sy + .3 && footprintOverlaps(other.ring, bounds));
  }

  placeUnit(acc, roof, x, z, sx, sy, sz, color) {
    const w = sx/2, d = sz/2, base = roof.top, top = base + sy;
    const ring = [x-w,z-d, x+w,z-d, x+w,z+d, x-w,z+d];
    // Keep mechanical equipment out of the map and building directory.
    const unit = { ring, minx:x-w, maxx:x+w, minz:z-d, maxz:z+d, cx:x, cz:z,
      i:-1, kind:'equipment', ref:'', name:'', holes:[], base, top, wallTop:top, roof:'flat' };
    this.indexSolid(unit);
    this.roofUnits.push(unit);
    const dark = C('#464e54');
    addBox(acc, x, base+.09, z, sx-.10, .18, sz-.10, 0, dark);
    addBox(acc, x, base+.09+sy/2, z, sx, sy-.18, sz, 0, color);
    // Flush grilles and louvres on the housing, batched into the roof tile.
    const grate = C('#5b636a');
    const grille = (a,b,c,d) => acc.quad(a,b,c,d,grate);
    const h = top + .012;
    for (let i = 0; i < 5; i++) {
      const l = x - w*.78 + sx*.16*i, r = l + sx*.13;
      grille([l,h,z-d*.68], [l,h,z+d*.68], [r,h,z+d*.68], [r,h,z-d*.68]);
      const y = base + sy*(.24 + .124*i);
      for (const sign of [-1,1]) {
        const a = x - sign*w*.76, b = x + sign*w*.76, f = z + sign*(d+.015);
        grille([a,y,f],[b,y,f],[b,y+sy*.084,f],[a,y+sy*.084,f]);
      }
    }
  }

  // ---------------- buildings: meshes
  buildBuildings() {
    const F = this.facades;
    this.facadeMats = {};
    for (const [name, f] of Object.entries(F)) {
      this.facadeMats[name] = new THREE.MeshStandardMaterial({
        map: f.map, normalMap: f.normalMap, roughnessMap: f.rmMap, metalnessMap: f.rmMap, roughness: 1, metalness: 1,
        emissive: 0xffffff, emissiveMap: f.emissiveMap, emissiveIntensity: 0, vertexColors: true, envMapIntensity: 1.0,
      });
    }
    this.wallMat = this.facadeMats.limestone;
    const bays = [], glass = new Acc();
    this.facadeMat = makeFacadeMaterial();
    this.trimMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 });
    this.roofMat = new THREE.MeshStandardMaterial({ map: this.groundTex.roof.map, vertexColors: true, roughness: 0.95 });
    const tiles = new Map(); const TS = 420;
    const sph = new THREE.SphereGeometry(1, DOME_COLUMNS, DOME_RINGS, 0, TAU, 0, Math.PI / 2).toNonIndexed();
    const sp = sph.attributes.position.array, sn = sph.attributes.normal.array;
    const roofGrey = [C('#ffffff'), C('#efefec'), C('#e2e2df'), C('#d6d5d0'), C('#c9c6bd')];
    this.roofUnits = [];
    const parapets = [];
    const unitC = [C('#c9cbcd'), C('#b4b7ba'), C('#9fa3a7'), C('#d6d6d2')];
    const gd = this.greatDome;
    let setback10;
    this.buildings.forEach((b, i) => {
      const src = this.data.B[i];
      if (this.hideRefs.has(b.ref) || b.hidden || b.duplicate) return;
      const key = Math.floor(b.cx / TS) + ',' + Math.floor(b.cz / TS);
      let t = tiles.get(key);
      if (!t) { t = { fac: new FacadeAcc(), trim: new Acc(), roofs: new Acc(true, this.groundTex.roof.size) }; tiles.set(key, t); }
      const boston = this.isBoston(b.cx, b.cz);
      const domeDist = Math.hypot(b.cx - (gd?.cx ?? 10), b.cz - (gd?.cz ?? -15));
      let s = specFor(src, b, i, { boston, domeDist });
      // drums, steps and lanterns of the domes are plain dressed stone
      if ((b.ref === '10' || b.ref === '7') && b.base >= 20) s = { ...s, type: FT.PLAIN, mat: FMAT.SMOOTH, wall: C(b.top - b.base > 5 ? '#d3cbb9' : '#e2dccd'), plinth: 0, attic: 0, ground: 0 };
      if (b.rotunda && b.roof === 'flat') {
        b.spec = s;
        domeTier(t.trim, glass, b);
        addFlatPoly(t.trim, b.ring, null, b.base, C('#988e7e'), false);
        return;
      }
      b.spec = s;
      const height = b.top - b.base;
      const flat = b.roof === 'flat';
      const big = b.ring.length / 2 < 400;
      const hasRoofTrim = flat && !b.covered && big && height > 4.5;
      const cornice = hasRoofTrim && height > 7 && s.cornice > 0.05 ? fitBuildingOffset(b.ring, s.cornice) : null;
      const corniceClearance = cornice ? (cornice.distance > 0.4 ? 0.85 : 0.55) : 0;
      const fitSpec = corniceClearance && s.type !== FT.GIANT && s.type !== FT.PIERS ? { ...s, top: s.top - corniceClearance } : s;
      const main10 = b.ref === '10' && b.base < 1 && Math.abs(b.top - 30.6) < 0.8 && b.area > 1000;
      if (main10) {
        // Building 10: a ~6 m attic over the colonnade, then the upper storey steps back toward the drum
        const inset = BUILDING_10_SETBACK, split = BUILDING_10_LEDGE;
        const originalFacade = { ...s, top: split, attic: 6.0, plainAttic: true };
        let courtyard = false;
        t.fac.walls(b.ring, 0, split, originalFacade, 1, 0, (i, standard) => {
          if (!isMaclaurinCourtFace(b.ring, i)) return standard;
          courtyard = true;
          return null;
        });
        if (courtyard) buildMaclaurinCourtFace(t.trim, split);
        t.fac.walls(inset, split, b.wallTop, { ...s, type: FT.PLAIN, top: b.wallTop }, 1);
        addFlatPoly(t.trim, b.ring, [inset], split, C('#cfc8b8'));
        const lip = offsetRing(b.ring, BUILDING_10_LEDGE_OVERHANG);
        setback10 = { b, lip };
        addWalls(t.trim, lip, split - 0.5, split, C('#e0dacb'), 1); addBand(t.trim, b.ring, lip, split - 0.5, C('#a8a090'), true); addBand(t.trim, lip, b.ring, split, C('#e0dacb'));
      } else if (b.mcnair) {
        const p=b.mcnair, P=(u,d,y)=>{const [x,z]=p.point(u,d);return [x,y,z];};
        const box=(a,c,d0,d1,y0,y1,color)=>{
          const [x,y,z]=P((a+c)/2,(d0+d1)/2,(y0+y1)/2);
          addBox(t.trim,x,y,z,c-a,y1-y0,d1-d0,p.angle,color);
        };
        // Keep other elevations as the original procedural facade.
        t.fac.walls(b.ring,b.base,b.wallTop,fitSpec,1,0,(k,standard)=>k===b.ring.length/2-1?null:standard);
        const concrete=C('#b9b3a5'), wood=C('#433f3d');
        t.fac.walls(p.lower,0,b.base,{...s,top:b.base},1,0,(k,standard)=>
          k===p.lower.length/2-1?{...standard,type:FT.PLAIN,wall:C('#9c9890')}:standard);
        for(const ring of p.postRings)addWalls(t.trim,ring,0,b.base,concrete,1);
        // Source photo shows five recessed window bands and exposed concrete grid.
        // North face only; each bay has narrow dark wood-framed glazing.
        const band=4.75,pitch=(b.wallTop-band)/5;
        box(0,p.L,0,.82,b.base,band,concrete);
        for(let row=0;row<5;row++){
          const y0=band+row*pitch,y1=y0+pitch-.53;
          box(0,p.L,0,.82,y1,y0+pitch,concrete);
          for(const u of p.columns)box(Math.max(0,u-.25),Math.min(p.L,u+.25),0,.82,y0,y1,concrete);
          for(let j=0;j<p.columns.length-1;j++){
            const a=p.columns[j]+.25,c=p.columns[j+1]-.25,n=Math.round((c-a)/.89);
            box(a,c,.69,.81,y0,y1,wood);
            for(let k=0;k<n;k++){
              const left=a+(c-a)*k/n,right=a+(c-a)*(k+1)/n;
              box(left+.055,right-.055,.665,.685,y0+.12,y0+.79,C('#4b4e4c'));
              box(left+.055,right-.055,.66,.68,y0+.88,y1-.09,C('#5f686a').multiplyScalar(.83+.22*hash1(row*91+j*23+k)));
            }
          }
          box(0,p.columns[0]-.25,0,.82,y0,y1,concrete);
          box(p.columns.at(-1)+.25,p.L,0,.82,y0,y1,concrete);
        }
        const apron=[...p.point(0,0),...p.point(p.L,0),...p.point(p.L,2.7),...p.point(0,2.7)];
        addFlatPoly(t.trim,apron,null,.061,C('#a6a39a'));
        this.addWalkSurface(apron,.061);
      } else if (b.ref === '14' && b.base < 1) {
        const sign = Math.sign(ringArea(b.ring));
        t.fac.walls(b.ring, b.base, b.wallTop, fitSpec, 1, 0, (k, standard) => {
          const i = k * 2, j = (i + 2) % b.ring.length;
          const ax = b.ring[i], az = b.ring[i + 1], bx = b.ring[j], bz = b.ring[j + 1];
          const nx = sign * (bz - az) / Math.hypot(bx - ax, bz - az);
          return haydenWestEnd((ax + bx) / 2, (az + bz) / 2, nx) ? { ...standard, type: FT.PLAIN } : standard;
        });
      } else if (!src.streetFacade) t.fac.walls(b.ring, b.base, b.wallTop, fitSpec, 1, 0, b.ref === '32' && b.area > 800 ? stataSeg : s.segPal ? palSeg : null);
      // Killian wing relief: actual projecting profiles between the existing sash.
      // The plan is restricted to the two court-facing long mapped walls.
      // Share the existing trim tile and material; no new mesh or physics.
      if (!src.streetFacade) {
        const relief = killianWingRelief(b, fitSpec);
        if (relief.length) {
          const tones = { base:s.wall.clone().multiplyScalar(.91), stone:s.wall.clone().multiplyScalar(1.015), light:s.wall.clone().multiplyScalar(1.055) };
          for (const v of relief) addBox(t.trim,v.x,v.y,v.z,v.w,v.h,v.d,v.yaw,tones[v.tone]);
        }
      }
      // Shallow limestone fins on the McCormick towers, above the shared podium.
      // Reuse the tile trim batch; this adds no material or draw calls and no ground obstacle.
      if (b.ref === 'W4' && !src.streetFacade) {
        for (const fin of mccormickFins(b.ring, b.base, b.wallTop, s.bayW))
          addBox(t.trim, fin.x, fin.y, fin.z, fin.width, fin.height, fin.depth, fin.yaw, s.wall);
      }
      // The Ragon Institute's sculpted aluminum sunscreens sit above
      // pedestrian level. They share the existing trim tile and leave collision untouched.
      if (b.ref === 'N20' && !src.streetFacade) {
        const shade = C('#d1d0c8');
        for (const fin of ragonFins(b.ring, b.base, b.wallTop, s.bayW)) {
          const rings = fin.sections;
          for (let k=0;k<rings.length-1;k++) {
            const a=rings[k], upper=rings[k+1];
            for(let i=0;i<a.length;i++){
              const j=(i+1)%a.length;
              t.trim.quad(a[i],upper[i],upper[j],a[j],shade);
            }
          }
          const bottom=rings[0], cap=rings.at(-1);
          for(let j=1;j<cap.length-1;j++){
            t.trim.tri(...cap[0],...cap[j+1],...cap[j],shade);
            t.trim.tri(...bottom[0],...bottom[j],...bottom[j+1],shade);
          }
        }
      }
      if (boston && s.ground === FG.HOUSE && b.base < 0.5 && b.wallTop > 7 && b.wallTop < 26) this.addBows(t, b, s, i, bays);
      for (const h of b.holes) t.fac.walls(h, b.base, b.wallTop, s, -1);
      const holes = src.o || null;
      const stoneish = s.mat === FMAT.STONE || s.mat === FMAT.BRICK || s.mat === FMAT.CLINKER || s.mat === FMAT.SIDING;
      const trimC = s.mat === FMAT.CLINKER ? s.wall.clone().multiplyScalar(0.72) : s.mat === FMAT.BRICK ? C('#d2c8b5') : s.mat === FMAT.METAL ? s.frame.clone().lerp(C('#cfd2d4'), 0.5) : s.wall.clone().multiplyScalar(1.06);
      if (!src.streetFacade && b.base < 0.3 && height > 5 && big && stoneish && s.mat !== FMAT.SIDING && s.baseTrim !== false) {
        const out = offsetRing(b.ring, 0.1), ph = Math.max(0.6, s.plinth || 0.75);
        addWalls(t.trim, out, 0, ph, trimC.clone().multiplyScalar(0.8), 1);
        addBand(t.trim, b.ring, out, ph, trimC.clone().multiplyScalar(0.9));
      }
      const roofColor = AUDITED_ROOF_COLORS[b.ref];
      const roofC = roofColor ? C(roofColor) : pick(roofGrey, hash1(i * 5.5)).clone();
      if (flat) {
        if (main10) addFlatPoly(t.roofs, BUILDING_10_SETBACK, holes, b.top, C('#cfc8b8'));
        else if (hasRoofTrim) {
          const inner = s.parapet > 0.15 ? fitBuildingOffset(b.ring, -0.28)?.ring : null;
          const pH = inner ? s.parapet : 0;
          if (cornice) {
            const { ring: out, distance: cd } = cornice;
            addWalls(t.trim, out, b.wallTop - 0.55, b.wallTop + 0.12, trimC, 1);
            addBand(t.trim, b.ring, out, b.wallTop - 0.55, trimC.clone().multiplyScalar(0.7), true);
            addBand(t.trim, b.ring, out, b.wallTop + 0.12, trimC);
            const lowerCornice = cd > 0.4 ? fitBuildingOffset(b.ring, cd * 0.45) : null;
            if (lowerCornice) {
              const out2 = lowerCornice.ring;
              addWalls(t.trim, out2, b.wallTop - 0.85, b.wallTop - 0.55, trimC.clone().multiplyScalar(0.92), 1);
              addBand(t.trim, b.ring, out2, b.wallTop - 0.85, trimC.clone().multiplyScalar(0.65), true);
            }
            if (pH > 0.15) addWalls(t.trim, b.ring, b.wallTop + 0.12, b.wallTop + pH, trimC, 1);
          } else if (pH > 0.15) addWalls(t.trim, b.ring, b.wallTop, b.wallTop + pH, trimC, 1);
          if (pH > 0.15) {
            addWalls(t.trim, inner, b.wallTop, b.wallTop + pH, trimC.clone().multiplyScalar(0.8), -1);
            addBand(t.trim, inner, b.ring, b.wallTop + pH, trimC.clone().multiplyScalar(1.05));
            // Use the same fitted inset for the playable lip. Leaving the
            // central opening in this ring keeps the actual deck at b.top.
            parapets.push({
              i:-1, kind:'parapet', ref:'', name:'', ring:b.ring, holes:[inner],
              minx:b.minx, maxx:b.maxx, minz:b.minz, maxz:b.maxz, cx:b.cx, cz:b.cz,
              base:b.wallTop, top:b.wallTop+pH, wallTop:b.wallTop+pH, roof:'flat',
            });
          }
          addFlatPoly(t.roofs, pH > 0.15 ? inner : b.ring, holes, b.top, roofC);
          if (b.area > 260 && height > 8 && !(b.ref === '10' || b.ref === '7')) {
            const n = Math.min(5, 1 + Math.floor(b.area / 1100));
            for (let k = 0; k < n; k++) {
              const sx = 2 + hash1(i * 9 + k) * 5, sz = 1.6 + hash1(i * 11 + k) * 4, sy = 1.1 + hash1(i * 13 + k) * 2.4;
              for (let tries = 0; tries < 6; tries++) {
                const x = b.minx + hash1(i * 17 + k * 3 + tries) * (b.maxx - b.minx), z = b.minz + hash1(i * 19 + k * 5 + tries) * (b.maxz - b.minz);
                if (!this.canPlaceUnit(b, x, z, sx, sy, sz)) continue;
                this.placeUnit(t.trim, b, x, z, sx, sy, sz, pick(unitC, hash1(i + k * 7)));
                break;
              }
            }
          }
        } else addFlatPoly(t.roofs, b.ring, holes, b.top, (b.ref === '10' || b.ref === '7') && b.base >= 20 ? C('#cfc8b8') : roofC);
      } else if (b.roof === 'dome' || b.roof === 'onion') {
        addFlatPoly(t.roofs, b.ring, holes, b.wallTop, roofC);
        const domeC = b.ref === 'MITR' ? C('#c9ccd0') : b.ref === '10' || b.ref === '7' ? C('#c6c1b5') : C('#b9b4a8');
        for (let k = 0; k < sp.length; k += 3) {
          let nx = sn[k] / b.R, ny = sn[k + 1] / Math.max(b.rh, 0.1), nz = sn[k + 2] / b.R; const l = Math.hypot(nx, ny, nz) || 1;
          // faint horizontal stone courses on the domes
          const course = b.rotunda ? .87 + .09 * sp[k + 1] + .04 * Math.cos(24 * Math.acos(sp[k + 1])) : 1;
          t.trim.v(b.cx + sp[k] * b.R, b.wallTop + sp[k + 1] * b.rh, b.cz + sp[k + 2] * b.R, nx / l, ny / l, nz / l, domeC.clone().multiplyScalar(course));
        }
      } else if (b.roof === 'barrel') {
        const g = b.gable; const prof = (sd) => { const q = Math.min(1, Math.abs(sd) / g.hw); return b.wallTop + b.rh * Math.sqrt(Math.max(0, 1 - q * q)); };
        const sOf = (x, z) => (x - g.ox) * -g.az + (z - g.oz) * g.ax;
        const rc = b.ref === 'W53' ? C('#efeee9') : VAULTS[b.ref]?.color ? C(VAULTS[b.ref].color) : C('#8e9297');
        // Sample in angle so the steep eaves follow the collision ellipse.
        const N = 36;
        const edge = i => -g.hw * Math.cos(Math.PI * i / N);
        for (let k = 0; k < N; k++) {
          const a = edge(k), bb = edge(k + 1);
          const band = clipBand(b.ring, g, a - (k === 0 ? 1 : 0), bb + (k === N - 1 ? 1 : 0)); if (band.length < 6) continue;
          const contour = []; for (let q = 0; q < band.length; q += 2) contour.push(new THREE.Vector2(band[q], band[q + 1]));
          for (const [p0, p1, p2] of THREE.ShapeUtils.triangulateShape(contour, [])) {
            const P = [p0, p1, p2].map((q) => [contour[q].x, prof(sOf(contour[q].x, contour[q].y)), contour[q].y]);
            const ux = P[1][0] - P[0][0], uz = P[1][2] - P[0][2], vx = P[2][0] - P[0][0], vz = P[2][2] - P[0][2];
            if (uz * vx - ux * vz > 0) t.trim.tri(...P[0], ...P[1], ...P[2], rc); else t.trim.tri(...P[0], ...P[2], ...P[1], rc);
          }
        }
        // end walls follow the vault's curve
        const r = b.ring, n = r.length / 2; let ar = 0; for (let k = 0; k < r.length; k += 2) { const j = (k + 2) % r.length; ar += r[k] * r[j + 1] - r[j] * r[k + 1]; }
        const sgn = ar > 0 ? 1 : -1;
        const endColor = VAULTS[b.ref]?.endColor;
        const wc = endColor ? C(endColor) : b.ref === 'W53' ? rc.clone().multiplyScalar(0.97) : s.wall.clone().multiplyScalar(0.95);
        for (let k = 0; k < n; k++) {
          const i0 = k * 2, j0 = ((k + 1) % n) * 2; const ax = r[i0], az = r[i0 + 1], bx = r[j0], bz = r[j0 + 1];
          const len = Math.hypot(bx - ax, bz - az) || 1; const nx = sgn * (bz - az) / len, nz = -sgn * (bx - ax) / len;
          const steps = Math.max(1, Math.ceil(len / 1.5));
          for (let q = 0; q < steps; q++) {
            const x0 = ax + (bx - ax) * q / steps, z0 = az + (bz - az) * q / steps, x1 = ax + (bx - ax) * (q + 1) / steps, z1 = az + (bz - az) * (q + 1) / steps;
            const h0 = prof(sOf(x0, z0)), h1 = prof(sOf(x1, z1)); if (h0 - b.wallTop < 0.05 && h1 - b.wallTop < 0.05) continue;
            const A = [x0, b.wallTop, z0], B = [x1, b.wallTop, z1], Cq = [x1, h1, z1], D = [x0, h0, z0];
            const tri = (p1, p2, p3) => { const ux = p2[0] - p1[0], uy = p2[1] - p1[1], uz = p2[2] - p1[2], vx = p3[0] - p1[0], vy = p3[1] - p1[1], vz = p3[2] - p1[2]; const cnx = uy * vz - uz * vy, cnz = ux * vy - uy * vx; if (cnx * nx + cnz * nz >= 0) t.trim.tri(...p1, ...p2, ...p3, wc); else t.trim.tri(...p1, ...p3, ...p2, wc); };
            tri(A, B, Cq); tri(A, Cq, D);
          }
        }
      } else if (b.roof === 'gable') {
        const g = b.gable; const yAt = (x, z) => b.wallTop + b.rh * Math.max(0, 1 - Math.abs((x - g.ox) * -g.az + (z - g.oz) * g.ax) / g.hw);
        const shingles = [C('#4a4a4d'), C('#5b4c44'), C('#3e4247'), C('#6e5547'), C('#55524c'), C('#7a4b3c')];
        const rc = pick(shingles, hash1(i * 7.7));
        // the two roof planes, each pushed out 0.35 m past the eaves
        for (const side of [1, -1]) {
          const half = clipHalf(b.ring, g, side); if (half.length < 6) continue;
          const contour = []; for (let k = 0; k < half.length; k += 2) contour.push(new THREE.Vector2(half[k], half[k + 1]));
          const tris = THREE.ShapeUtils.triangulateShape(contour, []);
          for (const [a, bb, cc] of tris) {
            const P = [a, bb, cc].map((q) => { const x = contour[q].x, z = contour[q].y; const sd = ((x - g.ox) * -g.az + (z - g.oz) * g.ax); const push = Math.abs(sd) > g.hw * 0.98 ? 0.35 : 0; return [x - g.az * Math.sign(sd) * push, yAt(x, z) - push * b.rh / g.hw, z + g.ax * Math.sign(sd) * push]; });
            const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2], vx = P[2][0] - P[0][0], vy = P[2][1] - P[0][1], vz = P[2][2] - P[0][2];
            const ny = uz * vx - ux * vz;
            if (ny > 0) t.trim.tri(...P[0], ...P[1], ...P[2], rc); else t.trim.tri(...P[0], ...P[2], ...P[1], rc);
            if (ny > 0) t.trim.tri(...P[0], ...P[2], ...P[1], rc.clone().multiplyScalar(0.5)); else t.trim.tri(...P[0], ...P[1], ...P[2], rc.clone().multiplyScalar(0.5));
          }
        }
        // gable-end walls: the wall rises from the eave line up to the roof wherever the roof is above it
        const r = b.ring, n = r.length / 2; let ar = 0; for (let k = 0; k < r.length; k += 2) { const j = (k + 2) % r.length; ar += r[k] * r[j + 1] - r[j] * r[k + 1]; }
        const sgn = ar > 0 ? 1 : -1; const wc = s.wall.clone().multiplyScalar(0.97);
        for (let k = 0; k < n; k++) {
          const i0 = k * 2, j0 = ((k + 1) % n) * 2; const ax = r[i0], az = r[i0 + 1], bx = r[j0], bz = r[j0 + 1];
          const sa = (ax - g.ox) * -g.az + (az - g.oz) * g.ax, sb = (bx - g.ox) * -g.az + (bz - g.oz) * g.ax;
          const pts = [[ax, az]]; if ((sa > 0) !== (sb > 0)) { const tt = sa / (sa - sb); pts.push([ax + (bx - ax) * tt, az + (bz - az) * tt]); } pts.push([bx, bz]);
          const len = Math.hypot(bx - ax, bz - az) || 1; const nx = sgn * (bz - az) / len, nz = -sgn * (bx - ax) / len;
          for (let q = 0; q + 1 < pts.length; q++) {
            const [px, pz] = pts[q], [qx, qz] = pts[q + 1]; const hp = yAt(px, pz), hq = yAt(qx, qz);
            if (hp - b.wallTop < 0.05 && hq - b.wallTop < 0.05) continue;
            const A = [px, b.wallTop, pz], B = [qx, b.wallTop, qz], Cq = [qx, hq, qz], D = [px, hp, pz];
            const tri = (p1, p2, p3) => { const ux = p2[0] - p1[0], uy = p2[1] - p1[1], uz = p2[2] - p1[2], vx = p3[0] - p1[0], vy = p3[1] - p1[1], vz = p3[2] - p1[2]; const cnx = uy * vz - uz * vy, cnz = ux * vy - uy * vx; if (cnx * nx + cnz * nz >= 0) t.trim.tri(...p1, ...p2, ...p3, wc); else t.trim.tri(...p1, ...p3, ...p2, wc); };
            if (hq - b.wallTop > 0.05) tri(A, B, Cq); if (hp - b.wallTop > 0.05) tri(A, Cq, D);
          }
        }
      } else if (b.rh > 0.2) {
        const r = b.ring, n = r.length, ay = b.wallTop + b.rh;
        const rc = boston ? C('#4b4d52') : C('#5a4e48');
        for (let k = 0; k < n; k += 2) {
          const j = (k + 2) % n;
          const ax = r[k], az = r[k + 1], bx = r[j], bz = r[j + 1];
          const ux = bx - ax, uz = bz - az, vx = b.cx - ax, vz = b.cz - az;
          const nyc = uz * vx - ux * vz;
          if (nyc >= 0) t.trim.tri(ax, b.wallTop, az, bx, b.wallTop, bz, b.cx, ay, b.cz, rc);
          else t.trim.tri(bx, b.wallTop, bz, ax, b.wallTop, az, b.cx, ay, b.cz, rc);
        }
      } else addFlatPoly(t.roofs, b.ring, holes, b.top, roofC);
      if (b.base > 0.3) addFlatPoly(t.trim, b.ring, holes, b.base, b.mcnair ? C('#827c71') : trimC.clone().multiplyScalar(0.6), false);
    });
    // Index after placing the equipment. The outer ring of a parapet
    // encloses the entire roof and would otherwise reject every unit.
    for (const rim of parapets) this.indexSolid(rim);
    if (!glass.empty) {
      this.oculus = new THREE.MeshStandardMaterial({
        color: 0x6d8f90, metalness: .33, roughness: .22, emissive: 0xffcb86, emissiveIntensity: 0,
      });
      const panes = new THREE.Mesh(glass.geometry(), this.oculus);
      panes.name = 'Barker and Lobby 7 skylights';
      panes.receiveShadow = true;
      this.group.add(panes);
    }
    if (setback10) {
      const { b, lip } = setback10;
      const level = (ring, base, top, climbOverhang = 0) => {
        const { minX: minx, maxX: maxx, minZ: minz, maxZ: maxz } = footprintBounds(ring);
        this.addBuilding({ ...b, i: -1, ring, minx, maxx, minz, maxz, base, top, wallTop: top, climbOverhang, area: Math.abs(ringArea(ring)) });
      };
      level(BUILDING_10_SETBACK, BUILDING_10_LEDGE, b.top);
      level(lip, BUILDING_10_LEDGE - 0.5, BUILDING_10_LEDGE, BUILDING_10_LEDGE_OVERHANG);
      b.top = b.wallTop = BUILDING_10_LEDGE;
    }
    for (const r of bays) this.addBuilding(r);
    for (const t of tiles.values()) {
      if (!t.fac.empty) { const m = new THREE.Mesh(t.fac.geometry(), this.facadeMat); m.castShadow = m.receiveShadow = true; this.group.add(m); }
      if (!t.trim.empty) { const m = new THREE.Mesh(t.trim.geometry(), this.trimMat); m.castShadow = m.receiveShadow = true; this.group.add(m); }
      if (!t.roofs.empty) { const m = new THREE.Mesh(t.roofs.geometry(), this.roofMat); m.castShadow = m.receiveShadow = true; this.group.add(m); }
    }
  }

  // ---------------- ground, grass, water, roads
  buildGround() {
    const d = this.data; const { x0, z0, x1, z1 } = this.bounds; const GT = this.groundTex;
    let gx0 = x0, gz0 = z0, gx1 = x1, gz1 = z1;
    for (const w of d.W) for (let i = 0; i < w.length; i += 2) { gx0 = Math.min(gx0, w[i]); gx1 = Math.max(gx1, w[i]); gz0 = Math.min(gz0, w[i + 1]); gz1 = Math.max(gz1, w[i + 1]); }
    gx0 -= 1400; gz0 -= 1400; gx1 += 1400; gz1 += 1400;
    this.groundRect = [gx0, gz0, gx1, gz1];
    const seasonGrass = { winter: '#ffcdce', spring: '#ddf5ca', summer: '#e5efcb', fall: '#f3dfc1' }[this.season];
    const macro = (x, z, base, amt) => { const n = vnoise(x / 37, z / 37) * 0.6 + vnoise(x / 9, z / 9) * 0.4; return base.clone().multiplyScalar(1 - amt / 2 + n * amt); };
    const cutters = triangulateTerrainCuts(this.terrainCuts);
    const groundMesh = (surface) => cutGroundGeometry(surface.geometry(), cutters);
    const ground = new Acc(true, GT.concreteFallback.size);
    addFlatPoly(ground, [gx0, gz0, gx1, gz0, gx1, gz1, gx0, gz1], [...d.W, ...this.terrainCuts.map(({ring}) => ring)], 0, C('#e9e6df'));
    const groundMat = new THREE.MeshStandardMaterial({ map: GT.concreteFallback.map, vertexColors: true, roughness: 0.92 });
    const gm = new THREE.Mesh(ground.geometry(), groundMat); gm.name = 'Unclassified terrain paving'; gm.receiveShadow = true; this.group.add(gm);
    const bank = new Acc(), bed = new Acc();
    for (const w of d.W) {
      addWalls(bank, w, WATER_Y - 3, 0.05, C('#8e8a80'), -1);
      for (const panel of seawallPanels(w)) bank.quad(...panel.points, C(panel.col));
      addFlatPoly(bed, w, null, WATER_Y - 3, RIVERBED_DAY);
    }
    const bm = new THREE.Mesh(bank.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); bm.receiveShadow = true; this.group.add(bm);
    this.riverbedMaterial = new THREE.MeshBasicMaterial({ color: RIVERBED_DAY });
    this.group.add(new THREE.Mesh(bed.geometry(), this.riverbedMaterial));
    this.waterNormal = makeWaterNormal();
    this.waterGeometry = terrainWaterPlane(gx0, gz0, gx1, gz1, this.terrainCuts);
    this.setWaterQuality(this.quality);
    const lawn = new Acc(true, GT.grass.size);
    this.lawnPlacement = new LawnPlacement(d.G);
    const grassC = C(seasonGrass);
    if (this.season === 'winter') grassC.multiplyScalar(1.27);
    this.grassTint = grassC;
    d.G.forEach((g) => { if (!kresgeOvalMatches(g)) addFlatPoly(lawn, g, null, LAWN_LEVEL, grassC, true, (x, z) => macro(x, z, grassC, 0.32)); });
    // A low lawn plinth at Bexley, merged into the existing lawn batch so
    // rendered triangles and LawnPlacement support are exactly the same.
    for (const triangle of bexleyLandform(d)) {
      const [a,b,c]=triangle.map(([x,y,z])=>[x,LAWN_LEVEL+.003+y,z]);
      lawn.tri(...a,...b,...c,macro(a[0],a[2],grassC,.32));
    }
    for (const s of d.S) addFlatPoly(lawn, s, null, 0.025, C('#e2d3ad'));
    const lawnMat = new THREE.MeshStandardMaterial({ map: GT.grass.map, vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetUnits: -2 });
    const lawnGeometry = groundMesh(lawn);
    this.lawnPlacement.addGround(lawnGeometry);
    const lm = new THREE.Mesh(lawnGeometry, lawnMat); lm.receiveShadow = true; this.group.add(lm);
    this.lawnMat = lawnMat;
    this.groundSnow = { value: 0 };
    applySnowCover(lawnMat, this.groundSnow);
    buildKresgeOval(this, lawnMat, (x, z) => macro(x, z, grassC, 0.32));
    const turf = new Acc(true, GT.turf.size), track = new Acc(true, GT.grass.size);
    for (const p of d.P) {
      const sp = p.s || '', sf = p.sf || '';
      // The stadium already has a surveyed track and infield.
      if ((sp === 'athletics' || sp.includes('american_football')) && p.p[0] < -390 && p.p[0] > -570) continue;
      if (sp.includes('running') || sp === 'athletics' || sf === 'tartan') addFlatPoly(track, p.p, null, 0.03, C('#b25a44'));
      else if (sp.includes('tennis') || sp.includes('basketball')) addFlatPoly(track, p.p, null, 0.03, C(sp.includes('tennis') ? '#4b7a8e' : '#b88f62'));
      else if (sp === 'volleyball' && sf === 'sand') addFlatPoly(track, p.p, null, 0.03, C('#c9b48e'), true, (x,z) => macro(x,z,C('#c9b48e'),0.12));
      else {
        const first = turf.pos.length;
        const tint = sf === 'artificial_turf' ? '#c4e6ff' : sf === 'grass' && sp !== 'baseball' ? seasonGrass : '#ffe8f2';
        addFlatPoly(turf, fieldBoundary(p), null, 0.03, C(tint));
        // Align mowing passes with the long axis of the fields along Vassar St.
        for (let i = first; i < turf.pos.length; i += 3) {
          const x = turf.pos[i], z = turf.pos[i + 2], k = i / 3 * 2;
          turf.uv[k] = (.912 * x - .41 * z) / turf.uvs;
          turf.uv[k + 1] = (-.41 * x - .912 * z) / turf.uvs;
        }
      }
    }
    const turfMat = new THREE.MeshStandardMaterial({ map: GT.turf.map, vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetUnits: -3 });
    const trackMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetUnits: -3 });
    for (const [a, m] of [[turf, turfMat], [track, trackMat]]) if (!a.empty) {
      const geometry = groundMesh(a);
      this.lawnPlacement.addGround(geometry, true);
      const mesh = new THREE.Mesh(geometry, m); mesh.receiveShadow = true; this.group.add(mesh);
    }
    const roads = new Acc(true, GT.asphalt.size), walks = new Acc(true, GT.concrete.size), bricks = new Acc(true, GT.pavers.size), marks = new Acc();
    const cycles = new Acc(true, GT.asphalt.size), carriageway = new Acc();
    const hockfield = new Acc(true, GT.hockfieldPavers.size);
    const unpavedPaths = new Acc(true, GT.concreteFallback.size);
    const RC = {
      motorway: C('#eeeeee'), trunk: C('#eeeeee'), primary: C('#f2f2f2'), secondary: C('#f5f5f5'), tertiary: C('#f7f7f7'),
      residential: C('#ffffff'), unclassified: C('#ffffff'), service: C('#ffffff'), busway: C('#e0a090'), living_street: C('#ffffff'),
      motorway_link: C('#eeeeee'), trunk_link: C('#eeeeee'), primary_link: C('#f2f2f2'), track: C('#f0dcb0'),
    };
    const yellow = C('#d9b13b'), white = C('#e9e8e2');
    for (const r of joinGroundPaths(outsideBridgePaths(d.R, this.bridge))) {
      if (r.vassarCycleTrack) continue;
      const onBridge = r.b && r.n === 'Massachusetts Avenue';
      if (['pedestrian', 'footway', 'path', 'steps', 'cycleway'].includes(r.k)) {
        // Parking lot asphalt tops out at .066 m, above the default walk.
        const y = onBridge ? 0.14 : r.raisedWalk ? 0.087 : 0.06;
        if (r.k === 'pedestrian') addRibbon(bricks, r.p, r.w, y + 0.007, C('#ffffff'));
        else if (r.k === 'path') addRibbon(unpavedPaths, r.p, r.w, y, C('#d8c8a8'));
        else if (r.k === 'cycleway') addRibbon(cycles, r.p, r.w, y - 0.006, C('#c48a7c'));
        else addRibbon(hockfieldPavers(r) ? hockfield : walks, r.p, r.w, y, C('#ffffff'));
        continue;
      }
      const y = onBridge ? 0.12 : 0.04;
      const massAve = massAveRoadSections(r);
      if (massAve) {
        const strip = (acc, low, high, height, color) => {
          for (const tri of massAveStripTriangles(massAve,low,high)) acc.ftri(...tri,height,color);
        };
        strip(roads,p=>p.westEdge,p=>p.eastEdge,y,RC.primary);
        strip(carriageway,p=>p.westEdge,p=>p.eastEdge,y,white);
        // Restrict the bus-colored surface to GIS-defined lane spans; do not
        // extend into unmeasured junctions or drive access breaks.
        const red = C('#b76555');
        const busRange=p=>p.weight===1 && ![-15.2,-8.3,5.5].some(z=>Math.abs(p.z-z)<2.6);
        strip(roads,p=>busRange(p)?p.westBikeInner:null,p=>busRange(p)?p.westGeneralOuter:null,y+.002,red);
        const line=(key,color,width=.13)=>{
          const measured=p=>p[key]!=null&&(key.startsWith('center')||![-15.2,-8.3,5.5].some(z=>Math.abs(p.z-z)<2.6));
          strip(marks,p=>measured(p)?p[key]-width/2:null,p=>measured(p)?p[key]+width/2:null,y+.012,color);
        };
        line('centerWest',yellow);line('centerEast',yellow);
        line('westGeneralOuter',white);line('eastGeneralOuter',white);
        line('westBikeInner',white);line('eastBikeInner',white);line('eastBikeOuter',white);
        continue;
      }
      addRibbon(roads, r.p, r.w, y, RC[r.k] || RC.service);
      if (r.w >= 7 && !onBridge) addRibbon(carriageway, r.p, r.w, y, white);
      const major = ['primary', 'secondary', 'trunk', 'tertiary', 'motorway'].includes(r.k);
      if (major && r.w >= 9) {
        addRibbon(marks, r.p, 0.13, y + 0.012, yellow, 0.14); addRibbon(marks, r.p, 0.13, y + 0.012, yellow, -0.14);
        if (r.w >= 12) for (const s of [r.w / 4, -r.w / 4]) for (const dsh of dashes(r.p, 3, 6)) addRibbon(marks, dsh, 0.13, y + 0.012, white, s);
        if (!this.vassarCycleTracks || !vassarCycleTrackRoad(r)) {
          for (const s of [r.w / 2 - 0.35, -(r.w / 2 - 0.35)]) addRibbon(marks, r.p, 0.12, y + 0.012, white, s);
        }
      } else if (['residential', 'unclassified'].includes(r.k) && r.w >= 7) {
        for (const dsh of dashes(r.p, 2.5, 5)) addRibbon(marks, dsh, 0.1, y + 0.012, C('#d8d4c8'));
      }
    }
    if (this.vassarCycleTracks) drawVassarCycleTracks(this, roads, white);
    // Break equal-depth ties without shifting close-to-ground geometry by screen pixels.
    const roadMat = new THREE.MeshStandardMaterial({ map: GT.asphalt.map, normalMap: GT.asphalt.normalMap, vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetUnits: -4 });
    const walkMat = new THREE.MeshStandardMaterial({ map: GT.concrete.map, normalMap: GT.concrete.normalMap, vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetUnits: -6 });
    const pathMat = new THREE.MeshStandardMaterial({ map: GT.concreteFallback.map, vertexColors: true, roughness: 0.96, polygonOffset: true, polygonOffsetUnits: -6 });
    const brickMat = new THREE.MeshStandardMaterial({ map: GT.pavers.map, normalMap: GT.pavers.normalMap, vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetUnits: -8 });
    const hockfieldMat = new THREE.MeshStandardMaterial({ map: GT.hockfieldPavers.map, normalMap: GT.hockfieldPavers.normalMap, vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetUnits: -6 });
    const markMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetUnits: -8 });
    // Preserve crisp lane paint near the camera. For distant slivers,
    // blend toward the road albedo as the pixel footprint exceeds the line.
    markMat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float lanePixel = min(length(dFdx(vViewPosition)), length(dFdy(vViewPosition)));
        float laneCoverage = .14 + .86 * min(1., .115 / max(.001, lanePixel));
        diffuseColor.rgb = mix(vec3(.092, .095, .10), diffuseColor.rgb, laneCoverage);`);
    };
    const roadCuts = this.site?.roadCuts ?? [];
    const roadCutters = roadCuts.length ? [...cutters, ...triangulateTerrainCuts(roadCuts)] : cutters;
    // Crosswalk bars belong on asphalt. Stop sidewalk ribbons at the curb
    // and remove lane striping and stray cycleway ends in intersections.
    const walkCuts = [...roadCutters, ...footwayCuts(new Float32Array(carriageway.pos)).map(({ points, bounds }) => ({ points, bounds }))];
    const paintCuts = [...roadCutters, ...triangulateTerrainCuts(junctionFootprints(d.R))];
    for (const [a, m] of [[roads, roadMat], [cycles, roadMat], [walks, walkMat], [unpavedPaths, pathMat], [hockfield, hockfieldMat], [bricks, brickMat], [marks, markMat]]) if (!a.empty) {
      const cuts = a === roads ? roadCutters : a === marks || a === cycles ? paintCuts :
        a === unpavedPaths ? [...walkCuts, ...footwayCuts(new Float32Array([...walks.pos, ...hockfield.pos]))] : walkCuts;
      const geometry = cutGroundGeometry(a.geometry(), cuts);
      if (a !== marks) this.lawnPlacement.addGround(geometry, true);
      const mesh = new THREE.Mesh(geometry, m);
      if (a === walks) mesh.name = 'Mapped concrete footways';
      mesh.receiveShadow = true; this.group.add(mesh);
    }
    // Fill the broad Koch-facing paved promenade omitted by narrow centerline
    // ribbons. Keep the exact existing footway height; a dedicated low-normal
    // material avoids making the photographed flat gray paving look embossed.
    const northApron=new Acc(true,GT.hockfieldPavers.size);
    addFlatPoly(northApron,HOCKFIELD_NORTH_APRON,null,HOCKFIELD_NORTH_LEVEL,C('#f1efeb'));
    const apronGeometry=northApron.geometry();
    this.lawnPlacement.addGround(apronGeometry,true);
    const apronMat=new THREE.MeshStandardMaterial({
      map:GT.hockfieldPavers.map,normalMap:GT.hockfieldPavers.normalMap,
      normalScale:new THREE.Vector2(.2,.2),vertexColors:true,roughness:.92,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-9,
    });
    const apronMesh=new THREE.Mesh(apronGeometry,apronMat);
    apronMesh.name='Hockfield Court Koch-facing paved promenade';
    apronMesh.receiveShadow=true;this.group.add(apronMesh);
    this.roadMat = roadMat;
    this.wetMaterials = [groundMat, roadMat, walkMat, pathMat, brickMat, hockfieldMat].map((material) => ({ material, roughness: material.roughness, asphalt: material === roadMat }));
    this.wetMaterials.push({material:apronMat,roughness:apronMat.roughness,asphalt:false});
    this.wetAmount = -1;
    buildGrandJunction(this);
    buildRobertsStadium(this);
    buildAthleticFields(this);
    buildDuPontCourts(this);
    this.site?.build(this);
    buildNextCourtyard(this);
    buildHaydenGarden(this);
    buildPresidentsGarden(this);
    buildMcDermottMeadow(this);
  }

  shadeSwimmer(mesh, isSwimming) {
    // Only the player's skin gets underwater attenuation. Keep the original
    // clothing, hair shader, and the material shared by pedestrians intact.
    const original = mesh.material;
    const material = original.clone();
    const surface = { value: -10000 };
    const bedColor = { value: this.riverbedMaterial.color };
    material.onBeforeCompile = (shader, renderer) => {
      original.onBeforeCompile(shader, renderer);
      shader.uniforms.swimSurface = surface;
      shader.uniforms.swimBedColor = bedColor;
      shader.vertexShader = 'varying vec3 swimWorldPosition;\n' + shader.vertexShader
        .replace('#include <project_vertex>', `#include <project_vertex>
          swimWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      shader.fragmentShader = 'varying vec3 swimWorldPosition; uniform float swimSurface; uniform vec3 swimBedColor;\n' + shader.fragmentShader
        .replace('#include <opaque_fragment>', `
          float immersion = swimSurface - swimWorldPosition.y;
          if (immersion > 0.0) {
            vec3 toEye = cameraPosition - swimWorldPosition;
            float path = immersion / max(0.36, toEye.y / max(length(toEye), 0.01));
            path *= mix(0.62, 1.0, smoothstep(0.12, 0.9, immersion));
            vec3 clearLight = exp(-vec3(1.70, 1.26, 1.08) * path);
            outgoingLight = mix(swimBedColor, outgoingLight, clearLight);
          }
          #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => original.customProgramCacheKey() + '-river-depth';
    mesh.material = material;
    mesh.onBeforeRender = () => { surface.value = isSwimming() ? WATER_Y : -10000; };
  }

  setWaterQuality(quality) {
    if (!this.waterGeometry) return;
    const low = quality === 'low';
    const [x0, z0, x1, z1] = this.groundRect;
    let created;
    if (low && !this.simpleWater) {
      // The reflective shader samples the same texture in world coordinates, independent of this UV transform.
      this.waterNormal.repeat.set((x1 - x0) / 30, (z1 - z0) / 30);
      const material = new THREE.MeshStandardMaterial({ color: 0x405b63, roughness: 0.06, metalness: 0.1, normalMap: this.waterNormal, normalScale: new THREE.Vector2(0.4, 0.4) });
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\n' + RIVER_TRANSMISSION)
          .replace('#include <opaque_fragment>', `diffuseColor.a *= 1.0 - riverTransmission(length(vViewPosition), cameraPosition.y - (${WATER_Y}));
            #include <opaque_fragment>`);
      };
      created = this.simpleWater = new THREE.Mesh(this.waterGeometry, material);
    } else if (!low && !this.water) {
      const size = quality === 'high' ? 1024 : 512;
      const water = new Water(this.waterGeometry, {
        textureWidth: size, textureHeight: size,
        waterNormals: this.waterNormal, sunDirection: new THREE.Vector3(0.3, 0.6, 0.2).normalize(), sunColor: 0xffffff, waterColor: 0x1d3a48, distortionScale: 1.6, fog: true,
      });
      const shore = shoreDistanceMap(this.data.W), material = water.material;
      material.uniforms.shoreSampler = { value: shore.texture };
      material.uniforms.shoreTransform = { value: shore.transform };
      material.uniforms.riverWind = { value: 0.35 };
      material.uniforms.riverNight = { value: 0 };
      material.uniforms.riverRain = { value: 0 };
      material.uniforms.riverMirrorVisible = { value: 0 };
      material.uniforms.riverSkyColor = { value: new THREE.Color('#7e8f9a') };
      const inView = riverReflectionView(this.data.W, WATER_Y, pip);
      const updateMirror = water.onBeforeRender;
      water.onBeforeRender = function (renderer, scene, camera) {
        const eye = material.uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld);
        const visible = inView(camera, eye);
        material.uniforms.riverMirrorVisible.value = visible ? 1 : 0;
        if (visible) updateMirror.call(this, renderer, scene, camera);
      };
      material.fragmentShader = material.fragmentShader
        .replace('uniform vec3 waterColor;', `uniform vec3 waterColor;
          uniform sampler2D shoreSampler;
          uniform vec4 shoreTransform;
          uniform float riverWind;
          uniform float riverNight;
          uniform float riverRain;
          ${RAIN_RINGS}
          uniform float riverMirrorVisible;
          uniform vec3 riverSkyColor;
          ${RIVER_MIRROR}
          ${RIVER_TRANSMISSION}`)
        .replace(/vec4 noise = getNoise\( worldPosition\.xz \* size \);[\s\S]*?vec3 outgoingLight = albedo;/, RIVER_SHADING)
        .replace('vec4( outgoingLight, alpha )', 'vec4( outgoingLight, alpha * surfaceAlpha )');
      material.needsUpdate = true;
      created = this.water = water;
    }
    if (created) {
      created.material.transparent = true;
      created.renderOrder = -1; // Draw the surface before the translucent ripple marks.
      created.rotation.x = -Math.PI / 2;
      created.position.set((x0 + x1) / 2, WATER_Y, (z0 + z1) / 2);
      this.group.add(created);
    }
    if (this.water) this.water.visible = !low;
    if (this.simpleWater) this.simpleWater.visible = low;
  }

  // ---------------- Harvard Bridge deck, railings, piers, smoot marks
  buildBridge() {
    if (!this.bridge) return;
    buildHarvardBridge(this);
    this.group.add(buildSmootMarkings(this.bridge, BRIDGE_WALK));
  }
  _isWaterRaw(x, z) { for (const w of this.data.W) if (pip(x, z, w)) return true; return false; }

  // ---------------- street lamps with night light pools
  buildLamps() {
    const pts = [];
    const lanes = fixtureLanes(this);
    for (const r of this.data.R) {
      if (!['footway', 'pedestrian', 'path', 'primary', 'secondary', 'tertiary', 'residential'].includes(r.k)) continue;
      const foot = ['footway', 'pedestrian', 'path'].includes(r.k);
      const spacing = foot ? 30 : 34, off = foot ? 1.5 : r.w / 2 + 1.2;
      let acc = spacing * hash1(pts.length + 0.5); const p = r.p;
      for (let i = 2; i < p.length; i += 2) {
        const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1]; const l = Math.hypot(dx, dz) || 1;
        acc += l;
        while (acc > spacing) {
          acc -= spacing; const t = 1 - acc / l;
          const cx=p[i-2]+dx*t,cz=p[i-1]+dz*t;
          const survey=massAvePilotAt(r,cx,cz);
          const side=survey?(dz>0?survey.eastEdge:-survey.westEdge)+1.2:off;
          const x = cx + dz / l * side, z = cz - dx / l * side;
          if (foot && x > -799 && x < -761 && z > 537 && z < 568) continue;
          if (foot && x > 731 && x < 795 && z > -163 && z < -130 && this.gradeAt(x, z) > 1) continue;
          if (this.data.lampKeepouts?.some((ring) => pip(x, z, ring))) continue;
          const grade = this.gradeAt(x, z);
          if (this.isLand(x, z) && !this.solidAt(x, grade + 1, z) && !this.solidAt(x, grade + 4.80, z) && !lanes.near(x, z, 0.23, false)) pts.push(x, z);
        }
      }
    }
    const maxLamps = 3200;
    const bridgePoints = this.bridgeLamps?.slice(0, maxLamps) || [];
    // Filter after placement so the count-based lamp spacing elsewhere stays stable.
    let clear = 0;
    // The landmark stairs are installed after the lamp pass. Keep the
    // whole run and the first metre of the approach clear, including retries.
    const near = (dx, dz, ux, uz, width, run) => {
      const d = dx * ux + dz * uz;
      return d >= 0 && d <= run + 1 && Math.abs(dz * ux - dx * uz) < width / 2 + 0.25;
    };
    const onEntrance = (x, z) => {
      return near(x - 23.15, z - 14.05, 0.406, 0.914, 52.65, 7.4) || // Killian Court
        near(x + 256.85, z + 156.25, -0.56, -0.83, 4.25, 5) || // N9 loading door
        near(x + 93.75, z - 53.7, -0.913, 0.408, 31.0, 8) || // Lobby 7 stairs and address cheek walls
        near(x - 329.5, z - 54.25, 0.408, 0.913, 23, 7.3); // Walker Memorial
    };
    const lampCells = new Set();
    const taken = (x, z) => {
      const cx = Math.floor(x), cz = Math.floor(z);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (lampCells.has((cx + dx) * 100003 + cz + dz)) return true;
      }
      return false;
    };
    for (let i = 0; i < pts.length; i += 2) {
      let x = pts[i], z = pts[i + 1];
      // Move Walker's plaza lamp off the door axis, preserving its pool of
      // light on the sidewalk. Its new base goes through the same checks.
      if (near(x - 329.5, z - 54.25, 0.408, 0.913, 5.5, 12) && !onEntrance(x, z)) {
        const px = x - 0.913 * 10.5, pz = z + 0.408 * 10.5;
        if (this.isLand(px, pz) && !this.solidAt(px, this.gradeAt(px, pz) + 1, pz) &&
          !this.data.lampKeepouts?.some(ring => pip(px, pz, ring))) { x = px; z = pz; }
      }
      if (onEntrance(x, z) || haydenEntranceBlocksFixture(x, z) || this.bridge?.onDeck(x, z)) continue;
      // Preserve the fixture count and pool of light where possible by
      // moving blocked bases just outside the pedestrian corridor.
      if (lanes.near(x, z, 0.23) || taken(x, z)) {
        let found = false;
        search: for (const distance of [0.45, 0.9, 1.3, 1.8, 2.4]) for (let a = 0; a < 12; a++) {
          const px = x + Math.cos(a * Math.PI / 6) * distance, pz = z + Math.sin(a * Math.PI / 6) * distance;
          if (taken(px, pz) || lanes.near(px, pz, 0.23) || !this.isLand(px, pz) || this.bridge?.onDeck(px, pz) ||
            onEntrance(px, pz) || haydenEntranceBlocksFixture(px, pz) || this.data.lampKeepouts?.some(ring => pip(px, pz, ring))) continue;
          const y = this.gradeAt(px, pz);
          if (this.solidAt(px, y + 1, pz) || this.solidAt(px, y + 4.8, pz)) continue;
          x = px; z = pz; found = true; break search;
        }
        if (!found) continue;
      }
      const grade = this.gradeAt(x, z);
      // Check the space between the base and globe for thin canopy roofs.
      if (this.cands(x, z).some((part) => part.base > grade + 1 && part.base < grade + 4.86 &&
        this.inside(part, x, z) && this.roofAt(part, x, z) > part.base)) continue;
      lampCells.add(Math.floor(x) * 100003 + Math.floor(z));
      pts[clear++] = x; pts[clear++] = z;
    }
    pts.length = clear;
    pts.length = Math.min(pts.length, (maxLamps - bridgePoints.length) * 2);
    const roadLamps = pts.length / 2;
    this.roadLampCount = roadLamps;
    for (const [x, z] of bridgePoints) pts.push(x, z);
    const poleG = new THREE.CylinderGeometry(0.06, 0.1, 4.2, 6); poleG.translate(0, 2.1, 0);
    const capG = new THREE.CylinderGeometry(0.16, 0.24, 0.22, 8); capG.translate(0, 4.75, 0);
    const baseG = new THREE.CylinderGeometry(0.17, 0.2, 0.5, 8); baseG.translate(0, 0.25, 0);
    const bulbG = new THREE.SphereGeometry(0.26, 8, 6); bulbG.scale(1, 1.25, 1); bulbG.translate(0, 4.42, 0);
    const metal = new THREE.MeshStandardMaterial({ color: 0x1d2420, roughness: 0.5, metalness: 0.6 });
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0xf3efe6, emissive: 0xffd29a, emissiveIntensity: 0.0, roughness: 0.3 });
    // Poles are drawn in the visible, reflection and shadow passes. The older
    // campus-sized instanced batch forced every pole into every local shadow
    // render. Partition just the poles, not the small layer-1 details; high and
    // medium gain frustum granularity while low keeps four original draws.
    const poleBatches = lampPoleBatches(pts, roadLamps, this.bounds, this.quality);
    const poleMeshes = poleBatches.map(indices => {
      const poles = new THREE.InstancedMesh(poleG, metal, indices.length);
      poles.castShadow = true;
      poles.name = 'Streetlamp poles';
      return poles;
    });
    const poleSlots = lampPoleSlots(poleBatches, roadLamps);
    const caps = new THREE.InstancedMesh(capG, metal, roadLamps), bases = new THREE.InstancedMesh(baseG, metal, roadLamps);
    const bulbs = new THREE.InstancedMesh(bulbG, this.lampMat, roadLamps);
    // Completed east-side Killian Court renewal (STIMSON, 2016) uses
    // tall black framed rectangular lanterns rather than globe fixtures.
    // https://www.stimsonstudio.com/mit-killian-court
    // Keep the original fixture centers, pole geometry, light pools and
    // collider envelope; only swap the globe/cap at existing local slots.
    const historic = [];
    for (let i = 0; i < roadLamps; i++) {
      const dx = pts[i * 2] - 23.15, dz = pts[i * 2 + 1] - 14.05;
      const t = dx * .913 - dz * .407, d = dx * .407 + dz * .913;
      if (t > 43 && t < 52 && d > 5 && d < 146) historic.push(i);
    }
    const historicSet = new Set(historic);
    const hs = [];
    const addHead = (geometry, material, name, offsets) => {
      const mesh = new THREE.InstancedMesh(geometry, material, historic.length * offsets.length);
      mesh.name = 'Killian east lantern ' + name;
      mesh.layers.set(1); mesh.castShadow = material === metal;
      hs.push({mesh, offsets});
      return mesh;
    };
    if (historic.length) {
      addHead(new THREE.BoxGeometry(.348,.45,.348),this.lampMat,'glazing',[[0,4.455,0]]);
      addHead(new THREE.BoxGeometry(.032,.49,.032),metal,'corner frames',
        [[-.186,4.455,-.186],[-.186,4.455,.186],[.186,4.455,-.186],[.186,4.455,.186]]);
      addHead(new THREE.BoxGeometry(.415,.045,.415),metal,'bands',[[0,4.205,0],[0,4.705,0]]);
      const roof = new THREE.ConeGeometry(.30,.10,4); roof.rotateY(Math.PI/4);
      addHead(roof,metal,'pyramidal cap',[[0,4.778,0]]);
      addHead(new THREE.SphereGeometry(.034,6,4),metal,'finial',[[0,4.839,0]]);
    }
    const m = new THREE.Matrix4(), invisible = new THREE.Matrix4().makeScale(0,0,0);
    for (let i = 0; i < roadLamps; i++) {
      const x = pts[i * 2], z = pts[i * 2 + 1], grade = this.gradeAt(x, z);
      this.addPost(x, z, grade, grade + 0.50, 0.19);
      this.addPost(x, z, grade + 0.50, grade + 4.17, 0.085);
      this.addPost(x, z, grade + 4.17, grade + 4.86, 0.23);
      m.makeTranslation(x, grade, z);
      const [batch, slot] = poleSlots[i];
      poleMeshes[batch].setMatrixAt(slot, m);
      caps.setMatrixAt(i, historicSet.has(i) ? invisible : m);
      bases.setMatrixAt(i, m);
      bulbs.setMatrixAt(i, historicSet.has(i) ? invisible : m);
    }
    caps.castShadow = bases.castShadow = true;
    for (const im of [...poleMeshes, caps, bases, bulbs]) im.computeBoundingSphere();
    for (const im of [caps, bases, bulbs]) im.layers.set(1);
    this.group.add(...poleMeshes, caps, bases, bulbs);
    for (const {mesh, offsets} of hs) {
      historic.forEach((i,j) => {
        const x = pts[i*2], z = pts[i*2+1], grade = this.gradeAt(x,z);
        offsets.forEach(([ox,y,oz],k) => {
          m.makeTranslation(x+ox,grade+y,z+oz);
          mesh.setMatrixAt(j*offsets.length+k,m);
        });
      });
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    }
    this.lampPts = pts;
  }

  // ---------------- ground-type raster (0 paved, 1 water, 2 bridge, 3 grass) at 2 m per cell
  buildGrid() {
    const { x0, z0, x1, z1 } = this.bounds; const cell = 1;
    const w = Math.ceil((x1 - x0) / cell), h = Math.ceil((z1 - z0) / cell);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.setTransform(1 / cell, 0, 0, 1 / cell, -x0 / cell, -z0 / cell);
    const poly = (ring) => { g.beginPath(); for (let i = 0; i < ring.length; i += 2) g[i ? 'lineTo' : 'moveTo'](ring[i], ring[i + 1]); g.closePath(); g.fill(); };
    g.fillStyle = '#00f'; for (const ring of this.data.G) poly(ring);
    // Synthetic fields and hard courts do not grow grass tufts.
    g.fillStyle = '#000'; for (const p of this.data.P) { const sp = p.s || '', sf = p.sf || ''; if (sp.includes('running') || sp === 'athletics' || sf === 'tartan' || sf === 'artificial_turf' || sp.includes('tennis') || sp.includes('basketball')) poly(p.p); }
    for (const surface of ROBERTS_HARD_SURFACES) poly(surface);
    for (const surface of DU_PONT_SURFACES) poly(surface);
    g.fillStyle = '#000';
    poly(NEXT_PATIO);
    if (this.byRef.has('W20')) poly(STRATTON_SCULPTURE_PAVING);
    for (const bed of NEXT_BEDS) poly(bed);
    for (const lot of this.site?.parkingAreas || []) {
      g.beginPath();
      for (const ring of [lot.p, ...(lot.holes || [])]) {
        for (let i = 0; i < ring.length; i += 2) i ? g.lineTo(ring[i], ring[i + 1]) : g.moveTo(ring[i], ring[i + 1]);
        g.closePath();
      }
      g.fill('evenodd');
    }
    g.fillStyle = '#f00'; for (const ring of this.data.W) poly(ring);
    g.strokeStyle = '#000';
    for (const r of this.data.R) { if (r.b) continue;
      const survey=massAveRoadSections(r);
      if(survey){g.fillStyle='#000';for(const tri of massAveStripTriangles(survey,p=>p.westEdge,p=>p.eastEdge))poly(tri);continue;}
      g.lineWidth = r.w; g.beginPath(); for (let i = 0; i < r.p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](r.p[i], r.p[i + 1]); g.stroke(); }
    g.strokeStyle = '#0f0'; g.lineCap = 'butt';
    for (const r of this.data.R) {
      if (!r.b) continue;
      g.lineWidth = r.n === 'Massachusetts Avenue' ? 22 : Math.max(r.w, 3);
      g.beginPath(); for (let i = 0; i < r.p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](r.p[i], r.p[i + 1]); g.stroke();
    }
    const br = this.data.bridge;
    if (br) { g.lineWidth = 22; const L = Math.hypot(br.b[0] - br.a[0], br.b[1] - br.a[1]); const ux = (br.b[0] - br.a[0]) / L, uz = (br.b[1] - br.a[1]) / L; g.beginPath(); g.moveTo(br.a[0] - ux * 8, br.a[1] - uz * 8); g.lineTo(br.b[0] + ux * 8, br.b[1] + uz * 8); g.stroke(); }
    const img = g.getImageData(0, 0, w, h).data;
    const data = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) data[i] = img[i * 4 + 1] > 110 ? 2 : img[i * 4] > 110 ? 1 : img[i * 4 + 2] > 110 ? 3 : 0;
    this.grid = { x0, z0, cell, w, h, data };
    // Boston = land reachable from the Boston end of the Harvard Bridge without crossing water or a bridge
    this.boston = new Uint8Array(w * h);
    if (br) {
      const L = Math.hypot(br.b[0] - br.a[0], br.b[1] - br.a[1]); const ux = (br.b[0] - br.a[0]) / L, uz = (br.b[1] - br.a[1]) / L;
      const stack = new Int32Array(w * h); let sp = 0;
      const push = (i) => { if (!this.boston[i] && data[i] !== 1 && data[i] !== 2) { this.boston[i] = 1; stack[sp++] = i; } };
      for (let t = 30; t < 400 && sp === 0; t += 3) for (const side of [0, 12, -12, 25, -25]) {
        const sx = Math.floor((br.a[0] - ux * t - uz * side - x0) / cell), sz = Math.floor((br.a[1] - uz * t + ux * side - z0) / cell);
        if (sx >= 0 && sz >= 0 && sx < w && sz < h && (data[sz * w + sx] === 0 || data[sz * w + sx] === 3)) { push(sz * w + sx); break; }
      }
      while (sp > 0) {
        const i = stack[--sp]; const x = i % w, z = (i / w) | 0;
        if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (z > 0) push(i - w); if (z < h - 1) push(i + w);
      }
    }
  }
  typeAt(x, z) {
    const g = this.grid; if (!g) return 0;
    if (x > -162 && x < -139 && z > 52 && z < 65 && this.byRef.has('W20') && pip(x, z, STRATTON_SCULPTURE_PAVING)) return 0;
    const ix = Math.floor((x - g.x0) / g.cell), iz = Math.floor((z - g.z0) / g.cell);
    if (ix < 0 || iz < 0 || ix >= g.w || iz >= g.h) return 0;
    return g.data[iz * g.w + ix];
  }
  isBoston(x, z) {
    const g = this.grid; if (!g || !this.boston) return false;
    const ix = Math.floor((x - g.x0) / g.cell), iz = Math.floor((z - g.z0) / g.cell);
    if (ix < 0 || iz < 0 || ix >= g.w || iz >= g.h) return z > 900;
    return this.boston[iz * g.w + ix] === 1;
  }

  prepRoads() {
    this.roadHash = new Map(); this.walkPaths = [];
    for (const r of this.data.R) {
      const p = r.p;
      if (r.n && !['footway', 'cycleway', 'steps', 'path'].includes(r.k)) {
        for (let i = 0; i < p.length - 2; i += 2) {
          const seg = { ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3], w: r.w, n: r.n, bridge: !!r.b };
          const ix0 = Math.floor((Math.min(seg.ax, seg.bx) - r.w) / CELL), ix1 = Math.floor((Math.max(seg.ax, seg.bx) + r.w) / CELL);
          const iz0 = Math.floor((Math.min(seg.az, seg.bz) - r.w) / CELL), iz1 = Math.floor((Math.max(seg.az, seg.bz) + r.w) / CELL);
          for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
            const key = ix * 100003 + iz; let a = this.roadHash.get(key); if (!a) { a = []; this.roadHash.set(key, a); } a.push(seg);
          }
        }
      }
      if (['footway', 'pedestrian', 'path'].includes(r.k) && p.length >= 4) {
        let len = 0; for (let i = 2; i < p.length; i += 2) len += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        const mx = p[0], mz = p[1];
        if (len > 12 && mx > -1000 && mx < 750 && mz > -560 && !this.isBoston(mx, mz) && this.isLand(mx, mz))
          this.walkPaths.push({ p: Float32Array.from(p), len });
      }
    }
    this.endKey = (x, z) => Math.round(x / 4) + ',' + Math.round(z / 4);
  }
  streetAt(x, z) {
    const q = [0, 0]; let best = null, bd = Infinity;
    for (const s of this.roadHash.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || []) {
      const d2 = segDist2(x, z, s.ax, s.az, s.bx, s.bz, q);
      if (d2 < (s.w / 2 + 1.5) ** 2 && d2 < bd) { bd = d2; best = s; }
    }
    return best;
  }
  areaAt(x, z) {
    for (const a of this.data.A) if (pip(x, z, a.p)) return a.n;
    return null;
  }

  buildMapCanvas() {
    const { x0, z0, x1, z1 } = this.bounds; const pad = 200;
    const mx0 = x0 - pad, mz0 = z0 - pad, w = Math.ceil(x1 - x0 + pad * 2), h = Math.ceil(z1 - z0 + pad * 2);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = '#dcd7cd'; g.fillRect(0, 0, w, h);
    g.translate(-mx0, -mz0);
    const poly = (r) => { g.beginPath(); for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo'](r[i], r[i + 1]); g.closePath(); };
    g.fillStyle = '#86aecb'; for (const r of this.data.W) { poly(r); g.fill(); }
    g.fillStyle = '#b3cc98'; for (const r of this.data.G) { poly(r); g.fill(); }
    g.fillStyle = '#98c084'; for (const p of this.data.P) { poly(p.p); g.fill(); }
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const r of this.data.R) {
      const foot = ['pedestrian', 'footway', 'path', 'steps', 'cycleway'].includes(r.k);
      g.strokeStyle = r.vassarCycleTrack ? '#b6b6ad' : foot ? '#f1ede6' : '#fdfcfa'; g.lineWidth = foot ? 1.6 : r.w;
      const survey=massAveRoadSections(r);
      if(survey){g.fillStyle=g.strokeStyle;for(const tri of massAveStripTriangles(survey,p=>p.westEdge,p=>p.eastEdge))poly(tri);continue;}
      g.beginPath(); for (let i = 0; i < r.p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](r.p[i], r.p[i + 1]); g.stroke();
    }
    g.fillStyle='#f1ede6';poly(HOCKFIELD_NORTH_APRON);g.fill();
    drawHarvardBridgeMap(g, this.bridge, BRIDGE_DECK, BRIDGE_WALK, BRIDGE_CURB);
    this.site?.drawMap(g);
    g.strokeStyle = '#a09788'; g.lineWidth = 1.8; g.beginPath();
    for (let i = 0; i < GRAND_JUNCTION.length; i += 2) g[i ? 'lineTo' : 'moveTo'](GRAND_JUNCTION[i], GRAND_JUNCTION[i + 1]);
    g.stroke();
    const sorted = this.buildings.filter((b) => !b.duplicate).sort((a, b) => a.top - b.top);
    for (const b of sorted) {
      const t = Math.min(1, b.top / 60);
      const base = b.ref ? [182, 150, 146] : [170, 164, 154];
      const k = 1 - t * 0.35;
      g.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`;
      poly(b.ring); g.fill();
      g.strokeStyle = 'rgba(60,50,45,0.35)'; g.lineWidth = 0.8; g.stroke();
    }
    this.map = { canvas: c, x0: mx0, z0: mz0, w, h };
  }

  update(dt, t, sky) {
    this.site?.updateNight?.(sky?.nightK ?? 0);
    if (this.groundSnow && sky) this.groundSnow.value = snowCoverAfter(this.groundSnow.value, sky.snowing, dt);
    const wet = sky?.raining ? 1 : 0;
    if (wet !== this.wetAmount && this.wetMaterials) {
      this.wetAmount = wet;
      for (const { material, roughness, asphalt } of this.wetMaterials) {
        const style = wetPaving(roughness, wet, asphalt);
        material.color.setScalar(style.tint); material.roughness = style.roughness;
      }
    }
    if (this.riverbedMaterial && sky) this.riverbedMaterial.color.copy(RIVERBED_DAY).lerp(RIVERBED_NIGHT, sky.nightK);
    this.riverRain = riverRainAmount(this.riverRain ?? 0, !!sky?.raining, dt);
    if (this.water?.visible) {
      const u = this.water.material.uniforms;
      u.time.value += dt * 0.55;
      u.riverRain.value = this.riverRain;
      if (sky) {
        u.sunDirection.value.copy(sky.lightDir || sky.u.sunDir.value).normalize();
        u.sunColor.value.copy(sky.sun.color).multiplyScalar(Math.min(1, sky.sun.intensity / 2.5));
        u.waterColor.value.set('#345961').lerp(WATER_NIGHT_COLOR, sky.nightK);
        u.riverNight.value = sky.nightK;
        u.riverSkyColor.value.copy(sky.u.fogColor.value).multiplyScalar(.85);
        u.riverWind.value = 0.22 + 0.68 * sky.cloud;
      }
    } else if (this.simpleWater?.visible) {
      this.waterNormal.offset.x = t * 0.004; this.waterNormal.offset.y = t * 0.0025;
      const material = this.simpleWater.material;
      material.roughness = lowRiverRoughness(this.riverRain);
      if (sky) material.color.copy(LOW_RIVER_DAY).lerp(WATER_NIGHT_COLOR, sky.nightK);
    }
  }
  // Back Bay swell fronts: round bows and angled bays climbing the street faces of the rowhouses
  addBows(t, b, s, i, out) {
    const lanes = fixtureLanes(this);
    const r = b.ring, n = r.length / 2; let ar = 0; for (let k = 0; k < r.length; k += 2) { const j = (k + 2) % r.length; ar += r[k] * r[j + 1] - r[j] * r[k + 1]; }
    const sg = ar > 0 ? 1 : -1; const q = [0, 0];
    const trim = s.mat === FMAT.BRICK ? C('#cfc4b0') : s.wall.clone().multiplyScalar(0.9);
    for (let k = 0; k < n; k++) {
      const i0 = k * 2, j0 = ((k + 1) % n) * 2; const ax = r[i0], az = r[i0 + 1], bx = r[j0], bz = r[j0 + 1];
      const len = Math.hypot(bx - ax, bz - az); if (len < 5.5) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len, nx = sg * uz, nz = -sg * ux;
      const mx = (ax + bx) / 2 + nx * 8, mz = (az + bz) / 2 + nz * 8;
      let ok = false;
      for (const sgm of this.roadHash.get(Math.floor(mx / CELL) * 100003 + Math.floor(mz / CELL)) || []) {
        const dl = Math.hypot(sgm.bx - sgm.ax, sgm.bz - sgm.az) || 1; if (Math.abs(((sgm.bx - sgm.ax) * ux + (sgm.bz - sgm.az) * uz) / dl) < 0.85) continue;
        if (segDist2(mx, mz, sgm.ax, sgm.az, sgm.bx, sgm.bz, q) < (sgm.w / 2 + 9) ** 2) { ok = true; break; }
      }
      if (!ok) continue;
      const nb = Math.max(1, Math.round(len / 6.8)), w = len / nb;
      for (let e = 0; e < nb; e++) {
        const h = hash1(i * 13.1 + k * 7.3 + e * 3.7); if (h < 0.2) continue;
        const tc = (e + 0.5) * w, half = Math.min(1.8, w * 0.3), dep = 1.15;
        const px = ax + ux * tc, pz = az + uz * tc; const pts = [];
        if (h < 0.62) for (let a = 0; a <= 8; a++) { const th = Math.PI * a / 8; pts.push(px - ux * Math.cos(th) * half + nx * Math.sin(th) * dep, pz - uz * Math.cos(th) * half + nz * Math.sin(th) * dep); }
        else { const f = half * 0.55; pts.push(px - ux * half, pz - uz * half, px - ux * f + nx * dep, pz - uz * f + nz * dep, px + ux * f + nx * dep, pz + uz * f + nz * dep, px + ux * half, pz + uz * half); }
        const ring = Float64Array.from(pts);
        // Narrow sidewalks get an upper-storey oriel instead of a full-height
        // bow. Keep the original wall at grade and close the exposed soffit.
        const base = lanes.overlap(ring, true) ? Math.max(2.9, s.floorH) : 0;
        const top = b.wallTop - (h > 0.86 && b.wallTop - base > 6 ? 3.4 : 0.45);
        if (base) {
          addFlatPoly(t.trim, ring, null, base, trim, false);
          addWalls(t.trim, ring, base, base + 0.22, trim, 1);
        }
        t.fac.walls(ring, base ? base + 0.22 : 0, top, { ...s, ground: 0, plinth: 0, top, smoothTurn: h < 0.62 ? 0.5 : 0.12 }, 1);
        addFlatPoly(t.trim, ring, null, top + 0.05, trim);
        addWalls(t.trim, offsetRing(ring, 0.1), top - 0.3, top + 0.05, trim, 1);
        let minx = Infinity, minz = Infinity, maxx = -Infinity, maxz = -Infinity; for (let p = 0; p < ring.length; p += 2) { minx = Math.min(minx, ring[p]); maxx = Math.max(maxx, ring[p]); minz = Math.min(minz, ring[p + 1]); maxz = Math.max(maxz, ring[p + 1]); }
        out.push({ i: -1, holes: [], ring, minx, minz, maxx, maxz, cx: px + nx * dep / 2, cz: pz + nz * dep / 2, base, top, wallTop: top, roof: 'flat', rh: 0, R: 1, Rmax: 1.8, name: '', ref: '', kind: 'bay', area: Math.abs(ringArea(ring)), part: true });
      }
    }
  }
  setNight(k) {
    for (const m of Object.values(this.facadeMats)) m.emissiveIntensity = k * 2.6;
    if (this.oculus) this.oculus.emissiveIntensity = k * .46;
    nightUniform.value = k * 2.4;
    this.lampMat.emissiveIntensity = k * 8;
    if (this.bridgeLampMat) this.bridgeLampMat.emissiveIntensity = k * 8;
  }
}
