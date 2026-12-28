// Per-building facade specs. MIT buildings get hand-written entries by building number; OpenStreetMap's
// per-piece colour/material refine them; everything else gets plausible variety from its type and location.
import * as THREE from 'three';
import { ashdownFacade } from './ashdown-facade.mjs';
import { strattonFacade } from './stratton-facade.mjs';
import { T, MAT, G } from './facade.js';

const C = (h) => new THREE.Color(h);
const hsh = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const pick = (a, h) => a[Math.floor(h * a.length) % a.length];

// Bosworth's main group (1916): limestone, giant-order pilasters with multi-storey steel windows, entablature, attic
const MAIN = { type: T.GIANT, mat: MAT.STONE, bayW: 4.5, floorH: 4.2, winW: 0.61, winH: 1, tint: 0, mcols: 3, mrows: 3, frame: '#4d4d42', wall: '#cbc2ad', plinth: 1.3, attic: 4.4, ground: G.SAME, pil: 0.24, cornice: 0.9, parapet: 0.9 };
const LAB_BRICK = { type: T.PUNCHED, mat: MAT.BRICK, bayW: 3.6, floorH: 4.3, winW: 0.68, winH: 0.62, tint: 0, mcols: 4, mrows: 3, frame: '#3a3c3a', wall: '#b9a283', cornice: 0.35, parapet: 0.8 };
const LAB_CONC = { type: T.PUNCHED, mat: MAT.CONCRETE, bayW: 3.4, floorH: 4.1, winW: 0.7, winH: 0.58, tint: 0, mcols: 3, mrows: 2, frame: '#444746', wall: '#cecfc6', cornice: 0, parapet: 0.8 };
const DORM_BRICK = { type: T.PUNCHED, mat: MAT.BRICK, bayW: 2.8, floorH: 3.0, winW: 0.42, winH: 0.55, tint: 0, mcols: 1, mrows: 2, frame: '#efebe2', wall: '#9c5a45', cornice: 0.3, parapet: 0.6, ground: G.HOUSE };
// With 16.7 m walls, a tall plinth hides the first row and the cornice
// clips the last. Keep all five floors and the narrow dark double-hung sash.
const EAST_PARALLEL = { ...DORM_BRICK, bayW: 3.42, floorH: 3.19, winW: 0.31, winH: 0.53, smoothTurn: 0,
  wall: '#a99e89', frame: '#393834', plinth: 0.48, cornice: 0.29, ground: G.SAME };
const OFFICE_GLASS = { type: T.CURTAIN, mat: MAT.METAL, bayW: 1.5, floorH: 4.0, winW: 1, winH: 1, tint: 1, mcols: 1, mrows: 1, frame: '#8e979e', wall: '#9aa4ab', cornice: 0, parapet: 0.6, ground: G.LOBBY };
const INDUSTRIAL = { type: T.PUNCHED, mat: MAT.BRICK, bayW: 4.2, floorH: 5.2, winW: 0.42, winH: 0.42, tint: 0, mcols: 3, mrows: 3, frame: '#3a3d3c', wall: '#a8805f', cornice: 0.2, parapet: 0.5 };

const TEMPLATES = [];
export const MIT = {
  1: MAIN, 2: MAIN, 3: MAIN, 4: MAIN, 5: MAIN, 6: MAIN, 7: MAIN, 8: { ...MAIN, mat: MAT.STONE }, 10: { ...MAIN, attic: 9.6, plainAttic: true },
  '6B': { ...LAB_BRICK, wall: '#c4bdae' }, '6C': { ...LAB_CONC, type: T.RIBBON, winW: 0.97, winH: 0.5, mcols: 1 },
  // Samuel Tak Lee Building (1968): limestone veneer, new windows (2016)
  9: { type: T.PUNCHED, mat: MAT.STONE, bayW: 3.0, floorH: 3.9, winW: 0.66, winH: 0.66, tint: 1, mcols: 2, mrows: 1, frame: '#4f5557', wall: '#cdc6b5', cornice: 0.2, parapet: 0.8, ground: G.LOBBY },
  // MIT.nano: glass box behind a fine screen of vertical metal fins (colour comes from OSM per piece)
  12: { type: T.CURTAIN, mat: MAT.METAL, bayW: 1.62, floorH: 4.60, winW: 1, winH: 1, tint: 3, mcols: 1, mrows: 2, frame: '#b9bdbe', wall: '#b7bebd', parapet: 0.4, ground: G.LOBBY },
  11: { ...LAB_BRICK, wall: '#b0a188' },
  // Walter Netsch / SOM (Bush 13, Fairchild 36/38, McNair 37, Brown 39): expressed concrete frame, grid of floor-to-ceiling windows
  13: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 3.2, floorH: 3.9, winW: 0.82, winH: 0.84, tint: 0, mcols: 2, mrows: 1, frame: '#3b3f42', wall: '#bdbab2', parapet: 0.6, ground: G.LOBBY },
  // Hayden Library: limestone piers framing tall recessed window strips along Memorial Drive
  14: { type: T.PIERS, mat: MAT.STONE, bayW: 3.2, floorH: 4.4, winW: 0.65, winH: 1, tint: 1, mcols: 2, mrows: 2, frame: '#99998b', wall: '#c4bfad', plinth: 1.2, attic: 1.0, cornice: 0.5, parapet: 0.9 },
  // Dorrance (16, 1952) and Whitaker (56, 1963): long modernist slabs with transparent glass curtain walls
  16: { type: T.CURTAIN, mat: MAT.METAL, bayW: 1.6, floorH: 3.8, winW: 1, winH: 1, tint: 1, mcols: 1, mrows: 1, frame: '#9aa3ad', wall: '#b2bace', parapet: 0.7, ground: G.LOBBY },
  56: { type: T.CURTAIN, mat: MAT.METAL, bayW: 1.6, floorH: 3.8, winW: 1, winH: 1, tint: 1, mcols: 1, mrows: 1, frame: '#9aa3ad', wall: '#b2bace', parapet: 0.7, ground: G.LOBBY },
  17: { ...INDUSTRIAL },
  18: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 3.0, floorH: 3.6, winW: 0.62, winH: 0.6, tint: 0, mcols: 2, frame: '#3d403f', wall: '#d4c7b7', parapet: 0.5 },
  24: { ...LAB_BRICK, wall: '#c1ae98' }, 31: { ...LAB_BRICK, wall: '#c1ae98' }, 33: { ...LAB_BRICK, mat: MAT.STONE, wall: '#c4bdae' },
  26: { ...OFFICE_GLASS, tint: 0, frame: '#c5cbce', wall: '#d4d7db', bayW: 1.5, floorH: 3.9, ground: G.ARCADE },
  32: { type: T.IRREG, mat: MAT.METAL, bayW: 4.2, floorH: 4.2, winW: 0.5, winH: 0.5, tint: 0, mcols: 2, mrows: 1, frame: '#6a7076', wall: '#cfd3d7', parapet: 0.4 },
  34: { ...LAB_BRICK, type: T.RIBBON, winW: 0.95, winH: 0.5, mcols: 1, wall: '#c1ae98' },
  35: { ...LAB_BRICK, wall: '#cdbca4' }, 37: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 2.4, floorH: 3.8, winW: 0.82, winH: 0.84, tint: 0, mcols: 2, mrows: 1, frame: '#3b3f42', wall: '#c9cac2', parapet: 0.6, ground: G.LOBBY },
  36: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 2.4, floorH: 3.7, winW: 0.80, winH: 0.77, tint: 1, mcols: 4, mrows: 2, frame: '#494744', wall: '#bdb7a7', parapet: 0.6, ground: G.LOBBY },
  38: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 2.4, floorH: 3.7, winW: 0.80, winH: 0.77, tint: 1, mcols: 4, mrows: 2, frame: '#494744', wall: '#bdb7a7', parapet: 0.6, ground: G.LOBBY },
  39: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 2.6, floorH: 3.9, winW: 0.80, winH: 0.77, tint: 1, mcols: 4, mrows: 1, frame: '#444241', wall: '#c3bbab', parapet: 0.6, ground: G.LOBBY },
  41: { ...LAB_BRICK, type: T.PIERS, bayW: 3.72, floorH: 4.35, winW: 0.59, winH: 0.97, mcols: 5, mrows: 4, plinth: 1.07, wall: '#aa997b', frame: '#4e4b43' },
  42: { ...INDUSTRIAL, bayW: 4.4, floorH: 6.4, winW: 0.56, winH: 0.72, mcols: 4, mrows: 5 }, '42C': { ...INDUSTRIAL, mat: MAT.METAL, wall: '#9f9da0' }, 43: { ...INDUSTRIAL, wall: '#cdbca4' },
  // Schwarzman College of Computing (SOM, 2023): twin pavilions clad in overlapping 3 x 4 m glass shingles
  45: { type: T.CURTAIN, mat: MAT.METAL, bayW: 3.05, floorH: 4.1, winW: 1, winH: 1, tint: 3, mcols: 1, mrows: 1, frame: '#dfe3e6', wall: '#c8d0d6', parapet: 0.4, ground: G.LOBBY },
  // Brain and Cognitive Sciences (Correa, 2005): Portuguese limestone panels and glass, white and silver in the sun
  46: { type: T.PUNCHED, mat: MAT.STONE, bayW: 3.0, floorH: 4.4, winW: 0.6, winH: 0.62, tint: 3, mcols: 2, mrows: 2, frame: '#c9ced3', wall: '#ddd8cc', cornice: 0.15, parapet: 0.7, ground: G.LOBBY },
  48: LAB_BRICK,
  // Walker Memorial: grey limestone, rusticated base, tall round-arched windows of Morss Hall above
  50: { type: T.ARCHED, mat: MAT.STONE, bayW: 4.2, floorH: 7.2, winW: 0.5, winH: 0.74, tint: 0, mcols: 2, mrows: 3, frame: '#3a3a36', wall: '#c8c2b5', plinth: 1.4, cornice: 0.8, parapet: 1.1 },
  51: { ...LAB_BRICK, floorH: 4, bayW: 3, wall: '#a59f94' },
  // Green Building (Pei, 1964): precast concrete, a nine-by-eighteen grid of large upright recessed windows on the broad faces,
  // blank narrow ends, triple pedestrian openings under a raised first floor
  54: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 3.0, floorH: 4.05, winW: 0.6, winH: 0.74, tint: 0, mcols: 2, mrows: 1, frame: '#45484a', wall: '#c4b39b', parapet: 0.4, ground: G.ARCADE, blankShort: 20 },
  55: { ...LAB_CONC, type: T.PLAIN }, // Alumni Pool (Anderson & Beckwith, 1939): pale ochre brick, gridded glass in clean cubic masses
  57: { ...LAB_BRICK, bayW: 4, floorH: 6, winW: 0.8, winH: 0.8, mcols: 4, mrows: 4, wall: '#d4bf8d', frame: '#4a4d4c', cornice: 0.05, parapet: 0.4 },
  // Restart the window grid at each court path junction so no sash crosses a door.
  62: EAST_PARALLEL,
  64: EAST_PARALLEL,
  // Landau (Pei, 1976): poured concrete, deep window bands, two-storey portico cut into the base
  66: { type: T.RIBBON, mat: MAT.CONCRETE, bayW: 3, floorH: 3.9, winW: 0.97, winH: 0.42, tint: 0, mcols: 1, frame: '#3d403f', wall: '#d4c7b7', parapet: 0.6, ground: G.ARCADE },
  // Koch Biology (Goody Clancy, 1994): projecting glass curtain walls framed in silver aluminium between limestone-clad piers
  68: { type: T.PIERS, mat: MAT.STONE, bayW: 3.3, floorH: 4.3, winW: 0.5, winH: 1, tint: 3, mcols: 2, mrows: 1, frame: '#c4c8cc', wall: '#cfc7b6', plinth: 4.3, attic: 1.2, cornice: 0.3, parapet: 0.8 },
  76: { type: T.PUNCHED, mat: MAT.BRICK, bayW: 3.0, floorH: 4.4, winW: 0.62, winH: 0.66, tint: 1, mcols: 2, mrows: 1, frame: '#4d5256', wall: '#83483a', parapet: 0.6, ground: G.LOBBY },
  // President's House (Bosworth, 1916): two-storey stone, fluted Corinthian pilasters dividing the main body, single entablature
  E1: { ...MAIN, bayW: 3.8, floorH: 4.4, winW: 0.5, plinth: 0.8, attic: 0, cornice: 0.7, parapet: 0.8, wall: '#cfc8b6' }, E2: { ...DORM_BRICK, wall: '#beb6ab', mat: MAT.BRICK },
  // Media Lab (Maki, 2009): glass veiled by screens of slender horizontal aluminium pipes, white aluminium cladding
  E14: { type: T.CURTAIN, mat: MAT.METAL, bayW: 1.4, floorH: 4.6, winW: 1, winH: 1, tint: 3, mcols: 1, mrows: 9, frame: '#eeeeea', wall: '#ecece8', parapet: 0.3, ground: G.LOBBY },
  // Wiesner Building (Pei, 1985): white enamelled aluminium panels on a square grid, long horizontal window bands
  E15: { type: T.RIBBON, mat: MAT.METAL, bayW: 1.5, floorH: 4.2, winW: 0.98, winH: 0.32, tint: 0, mcols: 1, frame: '#e9e9e4', wall: '#f3f2ec', parapet: 0.3 },
  // MIT Sloan E62 (2010): limestone and glass; OSM supplies each piece's colour and material
  E62: { type: T.PUNCHED, mat: MAT.STONE, bayW: 3.0, floorH: 4.0, winW: 0.7, winH: 0.7, tint: 1, mcols: 2, mrows: 1, frame: '#5d6266', cornice: 0.2, parapet: 0.6, ground: G.LOBBY },
  // Ragon Institute N20 (Payette, 2024): quartzite and copper base, glass above behind vertical scalloped aluminium fins
  N20: { type: T.CURTAIN, mat: MAT.METAL, bayW: 0.9, floorH: 4.3, winW: 1, winH: 1, tint: 1, mcols: 1, mrows: 1, frame: '#c9ccce', wall: '#b9bcbd', plinth: 4.5, parapet: 0.5 },
  // E23 and Whitaker College (E25): brick laboratory and health-sciences buildings
  E23: { ...LAB_BRICK, wall: '#9a4f3d', winW: 0.6, winH: 0.6, frame: '#3b3f42' }, E25: { ...LAB_BRICK, wall: '#9a4f3d', frame: '#3b3f42', winW: 0.62, winH: 0.62, mcols: 2, mrows: 2 },
  E17: { ...LAB_BRICK, type: T.RIBBON, winW: 0.92, winH: 0.46, mcols: 1, wall: '#a98771' }, E18: { ...LAB_BRICK, type: T.RIBBON, winW: 0.92, winH: 0.46, mcols: 1, wall: '#a98771' }, E19: { ...LAB_BRICK, wall: '#a98771' },
  // (E25 defined above with E23)
  // 314 Main: fritted grey glass with terracotta-coloured fins modelled in landmarks
  E28: { type: T.CURTAIN, mat: MAT.METAL, bayW: 1.55, floorH: 4.0, winW: 1, winH: 1, tint: 3, frit: 0.72, mcols: 1, mrows: 2, frame: '#8d8a86', wall: '#a08474', parapet: 0.5, ground: G.LOBBY },
  E37: { ...OFFICE_GLASS, tint: 1, frame: '#c5b692' },
  E38: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 2.6, floorH: 3.9, winW: 0.7, winH: 0.62, tint: 1, mcols: 2, mrows: 1, frame: '#3b3f42', wall: '#bfbfbc', parapet: 0.6, ground: G.LOBBY },
  E40: { ...LAB_BRICK, wall: '#986c5f' }, E48: { ...LAB_BRICK, wall: '#a58883' },
  // Arthur D. Little: buff brick and limestone trim; grouped sash and the river-side entry are built at their mapped faces.
  E60: { ...LAB_BRICK, type: T.PLAIN, wall: '#c3b7a1', mat: MAT.BRICK, cornice: 0.30, parapet: 0.48 },
  // Tang Center (1946): three-storey flat-topped white-brick factory, five bays divided by projecting piers
  E51: { type: T.PIERS, mat: MAT.BRICK, bayW: 6.5, floorH: 4.6, winW: 0.78, winH: 1, tint: 0, mcols: 6, mrows: 3, frame: '#3d4144', wall: '#e9e5dc', plinth: 0.8, attic: 1.2, cornice: 0.25, parapet: 0.6 },
  E52: { type: T.PIERS, mat: MAT.STONE, bayW: 2.6, floorH: 3.7, winW: 0.55, winH: 1, tint: 0, mcols: 2, mrows: 1, frame: '#5a4632', wall: '#d7d8c4', plinth: 1.2, attic: 1.5, cornice: 0.3, parapet: 0.8 },
  '100MD': { type: T.PUNCHED, mat: MAT.BRICK, bayW: 2.92, floorH: 3.12, winW: 0.53, winH: 0.56, tint: 1, mcols: 2, mrows: 2,
    frame: '#706c63', wall: '#905f51', plinth: 1.86, baseTrim: false, cornice: 0.045, parapet: 0.28 },
  // Hermann Building (Catalano, 1965): cast concrete, deep-set windows, upper storeys projecting over a slanted base
  E53: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 1.9, floorH: 3.8, winW: 0.62, winH: 0.66, tint: 0, mcols: 1, mrows: 1, frame: '#3a3d3f', wall: '#cfcbc1', parapet: 0.5, ground: G.LOBBY },
  E70: { ...LAB_CONC, type: T.DEEP, bayW: 1.6, floorH: 3.7 }, NE25: OFFICE_GLASS, NE36: { ...OFFICE_GLASS, type: T.RIBBON, winW: 0.97, winH: 0.55, wall: '#c9c9c4' },
  NE45: { ...OFFICE_GLASS, type: T.RIBBON, winW: 0.96, winH: 0.5, wall: '#d7d4cc', mat: MAT.CONCRETE }, NE47: { ...OFFICE_GLASS, type: T.RIBBON, winW: 0.96, winH: 0.5, wall: '#d0ccc2', mat: MAT.CONCRETE },
  NE48: OFFICE_GLASS, NE49: { ...OFFICE_GLASS, tint: 2 },
  N4: { type: T.GARAGE, mat: MAT.CONCRETE, bayW: 6, floorH: 3.2, winW: 1, winH: 1, tint: 0, mcols: 1, frame: '#444', wall: '#bdbab2', parapet: 1.1 },
  N9: { ...INDUSTRIAL, mat: MAT.METAL, wall: '#b8bbb9' }, N10: { ...INDUSTRIAL, mat: MAT.CONCRETE, wall: '#c9c6bd' }, N16: { ...INDUSTRIAL, mat: MAT.METAL, type: T.PLAIN }, N16A: INDUSTRIAL, N51: INDUSTRIAL, N52: INDUSTRIAL, N57: INDUSTRIAL, N42: INDUSTRIAL,
  NW10: { ...DORM_BRICK, wall: '#ab7e6d', winW: 0.5 }, NW12: { ...INDUSTRIAL }, NW13: INDUSTRIAL, NW14: { ...INDUSTRIAL, wall: '#a47e5c' }, NW15: INDUSTRIAL,
  NW16: { ...INDUSTRIAL, wall: '#ab7e6d' }, NW17: { ...INDUSTRIAL, wall: '#ab7e6d' }, NW20: INDUSTRIAL, NW21: { ...INDUSTRIAL, mat: MAT.CONCRETE, wall: '#c3bfb5' }, NW22: { ...INDUSTRIAL, wall: '#ab7e6d' }, NW23: { ...INDUSTRIAL, wall: '#ab7e6d' },
  NW30: { type: T.ARCHED, mat: MAT.BRICK, bayW: 3.6, floorH: 3.9, winW: 0.5, winH: 0.64, tint: 0, mcols: 2, mrows: 3, frame: '#2f3332', wall: '#9a5841', cornice: 0.3, parapet: 0.8 },
  // Ashdown House (Rawn, 2008): curved silver metal panels alternating with red brick
  NW35: { ...DORM_BRICK, wall: '#b46d52', winW: 0.55, winH: 0.6, frame: '#7d8790' }, NW61: DORM_BRICK, NW86: { ...DORM_BRICK, bayW: 3.2, wall: '#9c5a44', winW: 0.5 }, NW98: LAB_CONC,
  // Maseeh Hall (1901, the former Riverbank Court Hotel): red-brick Tudor with white trim
  W1: { ...DORM_BRICK, wall: '#a75e48', bayW: 3.2, floorH: 3.5, winW: 0.4, winH: 0.58, mrows: 3, frame: '#f2f0ea', plinth: 1.1, cornice: 0.5 },
  W2: { ...DORM_BRICK, bayW: 2.15, floorH: 3.48, winW: 0.71, winH: 0.68, wall: '#854d44', frame: '#d1c5ae', plinth: 0.74 },
  W4: { type: T.PIERS, mat: MAT.CONCRETE, bayW: 2.29, floorH: 3.1, winW: 0.54, winH: 0.74, tint: 1, mcols: 1, mrows: 2, frame: '#53554b', wall: '#b5b3a5', parapet: 0.6, ground: G.LOBBY },
  W5: { ...DORM_BRICK, wall: '#864f45', cornice: 0, parapet: 0, baseTrim: false },
  W7: { type: T.PUNCHED, mat: MAT.CLINKER, bayW: 2.85, floorH: 3.04, winW: 0.62, winH: 0.47, tint: 0, mcols: 1, mrows: 2, frame: '#98816a', wall: '#855141', cornice: 0.08, parapet: 0.31, plinth: 1.16, baseTrim: false, ground: G.SAME },
  W8: { ...LAB_CONC, type: T.RIBBON, mat: MAT.METAL, floorH: 4.48, winH: 0.46, winW: 0.91, bayW: 2.54, wall: '#98a7ab', frame: '#d9dfda', cornice: 0.16 },
  W11: { ...LAB_CONC, type: T.PLAIN, mat: MAT.SMOOTH, wall: '#bdb59c', cornice: 0.08, parapet: 0.33 },
  // MIT Chapel: windowless brick drum standing on a ring of low irregular arches over its moat
  W15: { type: T.PUNCHED, mat: MAT.CLINKER, bayW: 2.4, floorH: 2.1, winW: 0, winH: 0, tint: 0, mcols: 1, mrows: 1, frame: '#333', wall: '#7f4a3a', cornice: 0.05, parapet: 0.3, ground: G.ARCADE },
  // Linde Music Building (SANAA, 2024): three red-brick volumes with few, deep openings
  W18: { type: T.PUNCHED, mat: MAT.BRICK, bayW: 5.5, floorH: 4.6, winW: 0.3, winH: 0.5, tint: 0, mcols: 1, mrows: 1, frame: '#3a3a38', wall: '#99473a', cornice: 0.05, parapet: 0.3, ground: G.LOBBY },
  W20: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 1.7, floorH: 3.7, winW: 0.66, winH: 0.64, tint: 0, mcols: 1, frame: '#4a4e51', wall: '#d6d2c8', parapet: 0.9, ground: G.LOBBY },
  W31: { ...LAB_BRICK, bayW: 4.2, floorH: 6, winW: 0.6, winH: 0.5, wall: '#9a5b4b' },
  W34: { ...LAB_BRICK, type: T.PLAIN, wall: '#985d4c', cornice: 0.07, parapet: 0.44, ground: G.LOBBY },
  W32: { ...LAB_CONC, type: T.PLAIN }, W53: { ...LAB_CONC, type: T.PLAIN, mat: MAT.SMOOTH, wall: '#efeee9', parapet: 0, cornice: 0 }, W33: { ...LAB_CONC, bayW: 5, floorH: 5, winW: 0.8, winH: 0.3, wall: '#8c8c8a' },
  // Zesiger Center (Roche, 2002): curved wall of dark grey patterned glass
  W35: { type: T.CURTAIN, mat: MAT.METAL, bayW: 1.54, floorH: 5, winW: 1, winH: 1, tint: 1, frit: 0.62, mcols: 1, mrows: 2, frame: '#9b9e93', wall: '#a7a9a0', plinth: 4.38, parapet: 0.5, ground: G.LOBBY },
  // New Vassar (2020): alternating blocks of peach-coloured and white brick
  W46: { ...DORM_BRICK, wall: '#d9a07e', bayW: 3.2, floorH: 3.3, winW: 0.5, winH: 0.6, frame: '#4a5560', mcols: 1, mrows: 1, segPal: [[MAT.BRICK, '#d9a07e'], [MAT.BRICK, '#e6e1d8']], segBlock: 1 },
  W51: { ...DORM_BRICK, bayW: 2.7, floorH: 3.15, winW: 0.49, winH: 0.61, wall: '#a88a6a', frame: '#676456', cornice: 0.3 },
  W51C: { ...DORM_BRICK, wall: '#a17863' }, W51D: { ...DORM_BRICK, wall: '#a17863' },
  W59: { ...DORM_BRICK, wall: '#875a47', frame: '#3b4749', winW: 0.54, ground: G.LOBBY },
  // MacGregor House (Belluschi/TAC, 1970): alternating concrete and brick in a regular rhythm
  W61: { ...DORM_BRICK, wall: '#99634f', bayW: 2.0, winW: 0.3, winH: 0.62, frame: '#3b3f42', segPal: [[MAT.BRICK, '#99634f'], [MAT.CONCRETE, '#cbc4b6']], segBlock: 1 },
  // New House (Sert, 1975): six linked low-rise brick houses; Next House (1981): angular brick volumes after Baker
  W70: { ...DORM_BRICK, wall: '#b06a4e', frame: '#3b3f42' },
  W71: { ...DORM_BRICK, wall: '#845244', frame: '#a49e91', bayW: 3.01, floorH: 2.94, winW: 0.41, winH: 0.65, ground: G.LOBBY },
  W79: { type: T.GRID, mat: MAT.METAL, bayW: 0.95, floorH: 1.0, winW: 0.52, winH: 0.52, tint: 0, mcols: 1, mrows: 1, frame: '#c9cdd1', wall: '#d3d7d9', parapet: 0.3, ground: G.LOBBY },
  W84: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 2.2, floorH: 2.9, winW: 0.56, winH: 0.58, tint: 0, mcols: 1, frame: '#333', wall: '#e6e2da', parapet: 0.6 },
  // Westgate tower (1963): concrete and brick (Tang Hall beside it is all concrete); Graduate Junction (KieranTimberlake, 2024): brick and cement
  W85: { type: T.DEEP, mat: MAT.CONCRETE, bayW: 2.4, floorH: 2.9, winW: 0.55, winH: 0.56, tint: 0, mcols: 1, frame: '#333', wall: '#d6d0c3', parapet: 0.6, segPal: [[MAT.CONCRETE, '#d6d0c3'], [MAT.BRICK, '#ae8877']], segBlock: 1 },
  W85ABC: { ...DORM_BRICK, type: T.RIBBON, bayW: 3.3, winW: 0.74, winH: 0.49, wall: '#886c5d', frame: '#a9a496', cornice: 0.32 },
  W85DE: { ...DORM_BRICK, type: T.RIBBON, bayW: 3.3, winW: 0.73, winH: 0.48, wall: '#9a7463', frame: '#aaa497', cornice: 0.33 },
  W85FG: { ...DORM_BRICK, type: T.RIBBON, bayW: 3.3, winW: 0.74, winH: 0.48, wall: '#937367', frame: '#a6a394', cornice: 0.33 },
  W85HJK: { ...DORM_BRICK, type: T.RIBBON, bayW: 3.3, winW: 0.73, winH: 0.49, wall: '#927263', frame: '#a9a496', cornice: 0.33 },
  W91: { ...LAB_CONC, type: T.RIBBON, bayW: 3.1, floorH: 3.29, winW: 0.70, winH: 0.48, wall: '#c2baaa', frame: '#71888c' },
  W92: { ...LAB_BRICK, type: T.PUNCHED, bayW: 3.06, floorH: 3.57, winW: 0.62, winH: 0.59, wall: '#a67462', frame: '#444647', ground: G.LOBBY },
  W87: { ...DORM_BRICK, wall: '#9a5845', winW: 0.55, winH: 0.62, frame: '#3b3f42', segPal: [[MAT.BRICK, '#9a5845'], [MAT.CONCRETE, '#c9c5bb']], segBlock: 3 }, W88: { ...DORM_BRICK, wall: '#9a5845', winW: 0.55, winH: 0.62, frame: '#3b3f42', segPal: [[MAT.BRICK, '#9a5845'], [MAT.CONCRETE, '#c9c5bb']], segBlock: 3 }, W98: { ...LAB_CONC, type: T.RIBBON, winW: 0.95, winH: 0.5, mcols: 1 },
  // Low utility sheds in the Albany Street yard have no retail frontage.
  NW38: { ...INDUSTRIAL, type:T.PLAIN, mat:MAT.METAL, wall:'#a99e89', ground:G.SAME },
  NW38A: { ...INDUSTRIAL, type:T.PLAIN, mat:MAT.METAL, wall:'#afa89d', ground:G.SAME },
  MITR: { ...LAB_CONC, type: T.PLAIN, mat: MAT.METAL, wall: '#e8e8e6' }, PRB: { ...LAB_BRICK, wall: '#9b5d47' },
};

TEMPLATES.push(MAIN, LAB_BRICK, LAB_CONC, DORM_BRICK, OFFICE_GLASS, INDUSTRIAL);

function matFromOSM(m) {
  if (!m) return null;
  if (/brick/.test(m)) return MAT.BRICK;
  if (/concrete|cement/.test(m)) return MAT.CONCRETE;
  if (/metal|steel|alumin|copper/.test(m)) return MAT.METAL;
  if (/stone|limestone|granite|sandstone|marble/.test(m)) return MAT.STONE;
  if (/wood|vinyl/.test(m)) return MAT.SIDING;
  if (/glass/.test(m)) return 'glass';
  return null;
}
const PASTEL = ['#efeae0', '#d6e0e4', '#e8dcc2', '#c8d5c2', '#e5d0cd', '#bfcbd7', '#efe0b4', '#aab9c6', '#d8cdbd', '#9fb0a3', '#c9d2d9', '#e9d9c8'];
const BRICKS = ['#8f4a38', '#a3563f', '#7c4a3c', '#9b6450', '#b07258', '#8a5a48'];
const BROWNSTONE = ['#7f5d4b', '#8c6a55', '#9a7a62', '#745445'];

// Stata: Gehry's patchwork of brushed steel, brick, white stucco, ochre and blue-painted metal
const STATA_PAL = [[0.36, MAT.METAL, '#c4c8cc'], [0.25, MAT.BRICK, '#8f4c3c'], [0.24, MAT.SMOOTH, '#dedad1'], [0.08, MAT.METAL, '#cfa244'], [0.07, MAT.METAL, '#7d97ae']];
export function stataMaterial(h) { let a = 0; for (const p of STATA_PAL) { a += p[0]; if (h < a) return p; } return STATA_PAL[0]; }
export function palSeg(k, s) { const p = s.segPal[Math.floor(k / (s.segBlock || 1)) % s.segPal.length]; return { ...s, mat: p[0], wall: C(p[1]).multiplyScalar(0.96 + 0.06 * hsh(k * 3.1)) }; }
export function stataSeg(k, s) { const p = stataMaterial(hsh(Math.floor(k / 4) * 3.7 + 1)); const c = C(p[2]); return { ...s, mat: p[1], wall: c, seed: s.seed + Math.floor(k / 4) }; }

// The west end of the river wing is limestone beside the stair and ramp.
export function haydenWestEnd(x, z, nx) {
  return nx < -0.85 && x >= 210 && x <= 221 && z >= 65 && z <= 87;
}

// Build the spec for one building record (src = raw OSM entry, b = world record).
export function specFor(src, b, i, ctx) {
  const h = hsh(i * 7.13 + (src.p[0] || 0)), h2 = hsh(i * 3.31 + 1), h3 = hsh(i * 1.7 + 9);
  // a building number at the start of the name counts as its ref ("12 ..." is MIT.nano)
  const ref = src.ref || (src.n && /^((?:NE|NW|N|E|W)?\d{1,2}[A-C]?)(?:\s|$)/.exec(src.n)?.[1]) || '';
  let s;
  // The brick chimney beside MITR is an unlabelled separate map part.
  if (src.mat==='brick' && src.p[0]===-364.3 && src.p[1]===-47 && src.h===45.6) {
    return finish({ ...INDUSTRIAL, type:T.PLAIN, mat:MAT.BRICK, wall:'#914736',
      parapet:0, cornice:0, plinth:0, ground:G.SAME }, b, h3, i, true);
  }
  // The separate W15 glazed entrance corridor is not part of the brick drum.
  // MIT's restoration kept its stained-glass walls and stainless-steel framing:
  // https://capitalprojects.mit.edu/projects/mit-chapel-building-w15
  // Contemporary exterior description: bottle-green, translucent walls in a metal frame,
  // https://www.usmodernist.org/PA/PA-1956-01.pdf#page=18
  // The dimensions are the existing mapped footprint/height; glazing grid is approximate.
  if (ref === 'W15' && src.mat === 'glass' && b.top - b.base <= 4) {
    return finish({ ...MIT.W15, type: T.PAVILION, mat: MAT.METAL,
      bayW: 0.94, floorH: b.wallTop - b.base, winW: 1, winH: 1,
      tint: 1, mcols: 1, mrows: 2, frame: '#737f79', wall: '#52665e',
      ground: G.SAME }, b, h3, i, true);
  }
  if (ref === 'W20') {
    const tier = strattonFacade(src);
    if (tier) {
      const {role,...shape} = tier;
      const glazed = role==='double-height' || role==='vestibule';
      const upperRibbon = role==='upper-ribbon';
      // Retain existing cornice, parapet and ground-floor policy (including
      // its lobby) so no solid roof or pedestrian envelope changes.
      const type = glazed?T.CURTAIN:upperRibbon?T.RIBBON:role==='service'?T.PLAIN:T.DEEP;
      const mat = glazed?MAT.METAL:MAT.CONCRETE;
      const result=finish({...MIT.W20,...shape,type,mat},b,h3,i,true);
      // The documented clerestory directly above the heavy mass is not a
      // generic blank low penthouse. Its complete single ribbon fits the
      // surveyed 18.5–21 m wall interval, unlike typical clipped openings.
      if(upperRibbon)return {...result,type:T.RIBBON,mat:MAT.CONCRETE};
      return result;
    }
  }
  if (ref === 'NW35') {
    const { role, ...wing } = ashdownFacade(src);
    // Preserve the same roof cornice/parapet and footprint. The glass bridge
    // receives floor-height curtain glazing, not random bands of masonry.
    return finish({ ...MIT.NW35, ...wing,
      mat: role==='brick'?MAT.BRICK:MAT.METAL, type: role==='glass'?T.CURTAIN:T.PUNCHED,
      tint: role==='glass'?1:0, mcols: role==='glass'?1:2, mrows: role==='glass'?1:2,
      ground: G.SAME },b,h3,i,true);
  }
  if (ref === 'E52' && src.mat === 'glass' && b.base > 20) {
    // The seventh-floor Samberg addition is a single tall glazed volume above the old limestone cornice.
    s = { ...OFFICE_GLASS, type: T.PAVILION, floorH: b.wallTop - b.base, bayW: 2.10, tint: 1, mcols: 1, mrows: 2,
      frame: '#a1aba9', wall: '#3e525c', cornice: 0.08, parapet: 0.29, ground: G.SAME };
  } else if (ref === 'E62' && src.mat === 'glass' && b.wallTop < 15 && b.area > 500) {
    s = { ...OFFICE_GLASS, floorH: b.wallTop / 2, tint: 1, frame: '#626f77', parapet: 0.2, ground: G.SAME };
  } else if (MIT[ref]) s = { ...MIT[ref] };
  else if (ctx.domeDist < (ref ? 230 : 200) && !ctx.boston) s = { ...MAIN };
  else {
    const k = src.k || '';
    const tall = b.top - b.base > 28;
    if (['house', 'detached', 'semidetached_house', 'terrace', 'residential', 'apartments'].includes(k) || (!k && !tall && !ref && b.area < 400)) {
      if (ctx.boston) {
        const stone = h < 0.45;
        s = { type: T.PUNCHED, mat: stone ? MAT.STONE : MAT.BRICK, bayW: 2.5 + h2 * 0.6, floorH: 3.4 + h3 * 0.5, winW: 0.42 + h2 * 0.08, winH: 0.6, tint: 0, mcols: 2, mrows: 2, frame: h3 < 0.6 ? '#f1ede3' : '#1f2224', wall: stone ? pick(BROWNSTONE, h2) : pick(BRICKS, h2), cornice: 0.45, parapet: 0.5, ground: G.HOUSE, plinth: 1.2 };
      } else if (b.top - b.base < 13 && h < 0.7) {
        s = { type: T.PUNCHED, mat: MAT.SIDING, bayW: 2.8 + h2 * 0.6, floorH: 3.0, winW: 0.38, winH: 0.56, tint: 0, mcols: 2, mrows: 2, frame: '#f6f4ee', wall: pick(PASTEL, h2), cornice: 0.25, parapet: 0.2, ground: G.HOUSE };
      } else {
        s = { type: T.PUNCHED, mat: MAT.BRICK, bayW: 2.8 + h2, floorH: 3.0, winW: 0.42 + h3 * 0.1, winH: 0.56, tint: 0, mcols: 1 + Math.round(h3), mrows: 2, frame: h3 < 0.5 ? '#efebe2' : '#2a2d2f', wall: pick(BRICKS, h2), cornice: 0.3, parapet: 0.6, ground: G.HOUSE };
      }
    } else if (k === 'garage' || k === 'parking') s = { ...MIT.N4 };
    else if (k === 'shed' || k === 'roof' || k === 'service' || k === 'toilets' || b.top - b.base < 4) s = { ...LAB_CONC, type: T.PLAIN, wall: pick(['#b9b6ae', '#a9a7a1', '#c9c4b9'], h) };
    else if (tall) {
      s = pick([{ ...OFFICE_GLASS, tint: Math.floor(h2 * 4) }, { ...LAB_CONC, type: T.RIBBON, winW: 0.96, winH: 0.5, mcols: 1 }, { ...LAB_CONC, type: T.DEEP, bayW: 2 + h2 }, { ...OFFICE_GLASS, tint: 0, type: T.RIBBON, winW: 0.97, winH: 0.62 }], h);
    } else {
      s = pick([{ ...LAB_BRICK, wall: pick(BRICKS, h2) }, { ...LAB_CONC, type: T.RIBBON, winW: 0.95, winH: 0.5, mcols: 1 }, { ...OFFICE_GLASS, tint: Math.floor(h3 * 3) }, { ...LAB_BRICK, wall: '#c1ae98' }, { ...LAB_CONC }], h);
      if (!ctx.boston && b.top < 22 && h3 < 0.4) s.ground = G.SHOP;
    }
  }
  // Stata: Gehry's patchwork of brushed steel, brick, yellow and blue-painted metal and white stucco
  // The river-side dining pavilion has horizontal glazing and broad, warm-grey stone fascia.
  // Low north-side entrance and retaining walls are the darker brick of the dormitory.
  if (ref === 'W7' && b.top < 8) {
    const dining = b.cx > -310 && b.cx < -280 && b.cz > 318;
    s = dining
      ? { type: T.RIBBON, mat: MAT.CONCRETE, bayW: 2.72, floorH: 3.69, winW: 0.88, winH: 0.45, tint: 0, mcols: 2, mrows: 1, frame: '#886c52', wall: '#aaa091', cornice: 0.13, parapet: 0.32 }
      : { ...DORM_BRICK, type: b.top < 3.3 ? T.PLAIN : T.RIBBON, bayW: 2.65, floorH: 3.7, winW: 0.79, winH: 0.56, wall: '#794d43', frame: '#736b5b', cornice: 0.08, parapet: 0.27, ground: G.SAME };
    return finish(s, b, h3, i, true);
  }
  if (ref === '32') {
    const p = stataMaterial(hsh(i * 5.1 + 2));
    s = { ...s, mat: p[1], wall: p[2] };
    return finish(s, b, h3, i, true);
  }
  // OpenStreetMap's own colour and material for this piece take precedence where mapped
  // a hand-written MIT entry (with its own colour) is authoritative: OSM colour and material don't override it
  const own = MIT[ref] && !TEMPLATES.includes(MIT[ref]) && MIT[ref].wall;
  const om = own ? null : matFromOSM(src.mat);
  if (om === 'glass' && !ref && ctx.domeDist < 200) { /* main group: keep limestone */ }
  else if (om === 'glass') { if (s.type !== T.GIANT) { s = { ...s, type: T.CURTAIN, mat: MAT.METAL, bayW: Math.min(s.bayW, 1.6), tint: s.tint ?? 1 }; } }
  else if (om !== null && s.type !== T.GIANT && s.type !== T.GRID) s.mat = om;
  if (src.c && !own) { try { const c = new THREE.Color(); c.setStyle(src.c); if (!(s.type === T.GIANT && c.getHSL({}).l < 0.3)) s.wall = '#' + c.getHexString(); } catch { /* ignore bad colours */ } }
  return finish(s, b, h3, i, false);
}
function finish(s, b, h3, i, keep) {
  s.wall = C(s.wall || '#c0bdb5'); s.frame = C(s.frame || '#333');
  // washed-out pink brick colours (common in OSM tags) read as salmon under the sun: pull them to real red-brown brick
  if (s.mat === MAT.BRICK || s.mat === MAT.CLINKER) {
    const hsl = s.wall.getHSL({}, THREE.SRGBColorSpace);
    if ((hsl.h < 0.07 || hsl.h > 0.95) && (hsl.s < 0.36 || hsl.l > 0.46)) s.wall.setHSL(hsl.h, Math.max(hsl.s, 0.36), Math.min(hsl.l, 0.44), THREE.SRGBColorSpace);
  }
  s.wall.multiplyScalar(0.94 + h3 * 0.1);
  s.tint = s.tint ?? 0; s.mcols = s.mcols ?? 2; s.mrows = s.mrows ?? 1;
  s.plinth = s.plinth ?? 0; s.attic = s.attic ?? 0; s.plainAttic = !!s.plainAttic; s.ground = s.ground ?? G.SAME; s.pil = s.pil ?? 0.2;
  s.cornice = s.cornice ?? 0.3; s.parapet = s.parapet ?? 0.7;
  s.seed = hsh(i * 9.7) * 100;
  // keep zoning sane on short pieces
  const H = b.wallTop - b.base;
  if (s.type === T.GIANT && H < 8) { s.type = T.PUNCHED; s.winH = 0.62; s.mcols = 3; s.mrows = 2; s.attic = 0; }
  if (s.attic > H * 0.4) s.attic = s.type === T.GIANT ? Math.max(2.5, H * 0.25) : 0;
  if (b.base > 0.5) { s.plinth = 0; s.ground = G.SAME; }
  // pieces stacked on a roof: a giant order can't start mid-air, and penthouses / mechanical screens less than a storey tall
  // (or mapped as roof structures) are blank walls, not windowed floors
  if (b.base > 0.5 && s.type === T.GIANT) { s.type = T.PUNCHED; s.winH = 0.62; s.mcols = 3; s.mrows = 2; s.attic = 0; }
  if (b.base > 0.5 && (H < Math.max(3.2, s.floorH * 0.85) || b.kind === 'roof')) { s.type = T.PLAIN; s.mat = s.mat === MAT.BRICK || s.mat === MAT.CLINKER ? s.mat : MAT.SMOOTH; }
  s.top = b.wallTop;
  return s;
}
