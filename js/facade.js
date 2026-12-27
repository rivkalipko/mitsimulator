// Procedural facades: every building wall carries its own parameters (window type, wall material,
// bay width, floor height, window proportions, colors, zoning), so each building looks distinct
// without any shared texture tiles. Rendered by one MeshStandardMaterial with an injected shader.
import * as THREE from 'three';
import { skylineLateMix, skylineLateUniform } from './skyline-night.mjs';

// window types
export const T = { PUNCHED: 0, RIBBON: 1, CURTAIN: 2, GIANT: 3, GRID: 4, DEEP: 6, GARAGE: 7, PIERS: 8, PLAIN: 9, ARCHED: 10, IRREG: 11, PAVILION: 12 };
// wall materials
export const MAT = { SMOOTH: 0, BRICK: 1, CONCRETE: 2, METAL: 3, STONE: 4, SIDING: 5, CLINKER: 6, FLATSEAM: 7 };
// ground floor treatments
export const G = { SAME: 0, SHOP: 1, LOBBY: 2, ARCADE: 3, HOUSE: 4 };

// These values, especially the room seed, must stay constant across each wall.
// Even a small interpolation error gets amplified by the procedural hash.
const FACADE_VARYINGS = /* glsl */`
#if __VERSION__ >= 300
flat varying vec4 vFa, vFb, vFc, vFd, vFe;
#else
varying vec4 vFa, vFb, vFc, vFd, vFe;
#endif
varying vec2 vM;
`;

const GLSL_COMMON = FACADE_VARYINGS + /* glsl */`
uniform float uNight;
uniform vec3 uRoomUse;
float fh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float box1(float x, float a, float b, float aa) {
  float edge = max(aa, 0.0001);
  return smoothstep(a - edge, a + edge, x) * (1.0 - smoothstep(b - edge, b + edge, x));
}
float bayFits(float lo, float hi, float bay, float width) {
  if (vFe.w <= vFe.z) return 1.0;
  float inset = min(0.068, width * 0.038);
  return step(vFe.z + inset, (bay + lo) * width) * step((bay + hi) * width, vFe.w - inset);
}
`;

const GLSL_MAIN = /* glsl */`
float fWin = 0.0; vec3 fEmis = vec3(0.0); float fRough = 0.86; float fMetal = 0.0; float fH = 0.0; float fLod = 0.0;
{
  float bayW = max(vFa.x, 0.16), floorH = max(vFa.y, 0.16), winW = clamp(vFa.z, 0.0, 0.92), winH = clamp(vFa.w, 0.0, 0.96);
  float ftype = floor(vFb.x + 0.5), fmat = floor(vFb.y + 0.5), wallTop = vFb.z, seed = vFb.w;
  vec3 frame = vFc.rgb; float packed = floor(vFc.w + 0.5);
  float tint = mod(packed, 10.0), mcols = mod(floor(packed / 10.0), 10.0), mrows = floor(packed / 100.0);
  float plinth = vFd.x, attic = vFd.y, gtype = floor(vFd.z + 0.5), pil = vFd.w;
  vec3 wall = diffuseColor.rgb;
  vec2 m = vM; float y = m.y;
  vec2 fw = max(fwidth(m), vec2(1e-4));
  // ---------------- wall material
  vec3 wc = wall;
  if (fmat == 1.0 || fmat == 6.0) { // running-bond brick; 6 = Aalto's rough clinker with burnt and pale bricks mixed in
    vec2 bq = m / vec2(0.225, 0.077); float row = floor(bq.y); bq.x += mod(row, 2.0) * 0.5;
    vec2 bf = fract(bq); float h = fh(floor(bq) + seed);
    float far = clamp(fw.y / 0.077 * 1.5 - 0.3, 0.0, 1.0);
    float mortar = max(1.0 - smoothstep(0.0, 0.12, bf.y), 1.0 - smoothstep(0.0, 0.035, bf.x));
    vec3 bc = wall * (0.8 + 0.34 * h);
    if (fmat == 6.0) {
      float h2 = fh(floor(bq) * 1.31 + seed + 7.0);
      bc = wall * (0.62 + 0.62 * h);
      if (h2 < 0.16) bc = vec3(0.17, 0.11, 0.1) + wall * 0.25 * h; else if (h2 > 0.93) bc = wall * vec3(1.25, 1.15, 0.95);
      // large-scale patchiness of the hand-laid wall
      bc *= 0.88 + 0.24 * fh(floor(m / vec2(2.7, 1.3)) + seed);
    }
    wc = mix(mix(bc, vec3(0.6, 0.58, 0.54) * dot(wall, vec3(0.5)) * 1.6, mortar * 0.8), wall * 0.96, far);
    fH -= mortar * 0.008 * (1.0 - far);
  } else if (fmat == 2.0) { // board-formed concrete with panel joints
    float n = fh(floor(vec2(m.x * 5.0, m.y * 0.4)) + seed) * 0.6 + fh(floor(m * 0.7) + seed) * 0.4;
    wc = wall * (0.92 + 0.1 * n);
    vec2 pj = fract(m / vec2(3.0, 1.5));
    float j = max(1.0 - smoothstep(0.0, 0.012 + fw.x / 3.0, pj.x), 1.0 - smoothstep(0.0, 0.03 + fw.y / 1.5, pj.y));
    wc *= 1.0 - j * 0.22;
    fH -= j * 0.012;
  } else if (fmat == 3.0 || fmat == 7.0) { // metal panels and fine flat-seam stainless cladding
    vec2 pq = m / vec2(1.5, 0.9); vec2 pj = fract(pq);
    float j = max(1.0 - smoothstep(0.0, 0.02 + fw.x / 1.5, pj.x), 1.0 - smoothstep(0.0, 0.04 + fw.y / 0.9, pj.y));
    bool flatseam = fmat == 7.0;
    wc = wall * (0.94 + 0.08 * fh(floor(pq) + seed)) * (1.0 - j * (flatseam ? 0.12 : 0.30));
    fRough = flatseam ? 0.43 : 0.32;
    fMetal = flatseam ? 0.45 : 0.55;
  } else if (fmat == 4.0) { // ashlar stone
    vec2 sq = m / vec2(1.25, 0.62); sq.x += mod(floor(sq.y), 2.0) * 0.5; vec2 sf = fract(sq);
    float j = max(1.0 - smoothstep(0.0, 0.02 + fw.x / 1.25, sf.x), 1.0 - smoothstep(0.0, 0.045 + fw.y / 0.62, sf.y));
    wc = wall * (0.95 + 0.07 * fh(floor(sq) + seed)) * (1.0 - j * 0.16);
    fH -= j * 0.008;
  } else if (fmat == 5.0) { // clapboard siding
    float s = fract(y / 0.17); float far = clamp(fw.y / 0.17 - 0.3, 0.0, 1.0);
    wc = wall * mix(0.84 + 0.16 * smoothstep(0.0, 0.85, s), 0.93, far);
  }
  // ---------------- window geometry
  float typ = ftype;
  bool pavilion = typ == 12.0;
  float bx = m.x / bayW; float idx = floor(bx); float fx = fract(bx);
  float fy, idy; float wx0 = 0.5 - winW * 0.5, wx1 = 0.5 + winW * 0.5, wy0, wy1;
  float wallBase = vFe.x;
  float groundH = min(floorH, wallTop - 0.12);
  bool ground = y < groundH && groundH > 1.55 && wallBase < 0.12 && gtype > 0.5 && plinth < 0.5;
  float aax = fw.x / bayW * 0.8;
  float win = 0.0; vec2 wl = vec2(0.5); // window mask and local coords (0..1) inside the window
  float spandrelLine = 0.0;
  bool plainAttic = vFd.y < 0.0;
  float atticH = abs(attic);
  float roomY = pavilion ? y - wallBase : y, rh = floorH;
  if (typ == 3.0) { // giant order: pilasters + multi-storey windows + entablature + attic
    float mainTop = wallTop - atticH - 2.0;
    float mainBottom = max(plinth, wallBase + 0.10);
    float pilM = box1(fx, pil * 0.5, 1.0 - pil * 0.5, aax);
    if (y < mainBottom) { wc *= 0.86; }
    else if (y < mainTop && mainTop - mainBottom > 0.65) {
      float span = mainTop - mainBottom;
      fy = (y - mainBottom) / span;
      win = box1(fx, wx0, wx1, aax) * box1(fy, 0.012, 0.985, fw.y / span) * bayFits(wx0, wx1, idx, bayW);
      wl = vec2((fx - wx0) / max(wx1 - wx0, 0.001), fy);
      // Align the room divisions, transoms and blinds with the spandrels.
      roomY = y - mainBottom;
      rh = span / max(1.0, floor(span / floorH + 0.5));
      wl.y = fract(roomY / rh);
      spandrelLine = (1.0 - smoothstep(0.0, 0.12 + fw.y / rh, wl.y)) * win;
      if (pilM < 0.5) wc *= 1.07;
    } else if (y < mainTop + 2.0) { // entablature band
      wc *= (y > mainTop + 1.3 ? 1.08 : 1.02); if (abs(y - mainTop - 1.3) < 0.08) wc *= 0.7;
    } else if (!plainAttic && atticH > 0.65) { // attic storey: small windows
      rh = atticH;
      roomY = y - (mainTop + 2.0);
      float ay = (y - mainTop - 2.0) / max(atticH, 0.5);
      win = box1(fx, 0.34, 0.66, aax) * box1(ay, 0.25, 0.72, fw.y / max(atticH, 0.5)) * bayFits(0.34, 0.66, idx, bayW);
      wl = vec2((fx - 0.34) / 0.32, (ay - 0.25) / 0.47);
    }
    if (pilM < 0.5 && y < mainTop) wc *= 1.0; // pilaster stays wall
  } else if (typ == 8.0) { // Art Deco piers: continuous recessed window strips between piers
    fy = fract(y / floorH);
    float low = max(plinth, wallBase + 0.12), high = wallTop - max(atticH, 0.8);
    float strip = box1(fx, wx0, wx1, aax) * step(low, y) * step(y, high) * bayFits(wx0, wx1, idx, bayW);
    win = strip; wl = vec2((fx - wx0) / (wx1 - wx0), fy);
    spandrelLine = strip * (1.0 - box1(fy, 0.3, 0.92, fw.y / floorH));
    if (strip < 0.5) wc *= 1.05;
  } else if (pavilion) {
    float height = max(0.2, wallTop - wallBase);
    float raisedY = (y - wallBase) / height;
    win = box1(fx, 0.048, 0.952, aax) * box1(raisedY, 0.075, 0.952, fw.y / height) * bayFits(0.048, 0.952, idx, bayW);
    wl = vec2((fx - 0.048) / 0.904, (raisedY - 0.075) / 0.877);
    wc = mix(wall, frame, box1(raisedY, 0.94, 0.99, fw.y / height) * 0.7);
    fRough = 0.39;
    fMetal = 0.35;
  } else if (typ != 9.0) {
    idy = floor(y / floorH); fy = fract(y / floorH);
    float aay = fw.y / floorH * 0.8;
    float sill = (1.0 - winH) * 0.42;
    wy0 = sill; wy1 = sill + winH;
    // a window row only appears where the whole opening fits between the wall's base and its top:
    // no half-windows sliced by the roofline, a parapet or the ledge a stacked piece stands on
    float rowB = (idy + (typ == 2.0 ? 0.24 : wy0)) * floorH, rowT = (idy + (typ == 2.0 ? 0.97 : wy1)) * floorH;
    float fits = step(max(wallBase + 0.05, plinth), rowB) * step(rowT, wallTop - 0.08);
    if (typ == 1.0) { // ribbon
      win = box1(fx, wx0, wx1, aax) * box1(fy, wy0, wy1, aay) * fits * bayFits(wx0, wx1, idx, bayW);
      wl = vec2(fract(m.x / 1.5), (fy - wy0) / winH);
    } else if (typ == 2.0) { // curtain wall: glass with spandrel band and mullion grid
      win = box1(fx, 0.046, 0.954, aax) * box1(fy, 0.24, 0.97, aay) * fits * bayFits(0.046, 0.954, idx, bayW);
      wl = vec2((fx - 0.046) / 0.908, (fy - 0.24) / 0.73);
      if (win < 0.5) { wc = mix(wc, frame * 0.55, 0.6); fRough = 0.4; fMetal = 0.4; }
    } else if (typ == 4.0) { // dense grid of small windows with colored reveals (Simmons)
      win = box1(fx, wx0, wx1, aax) * box1(fy, wy0, wy1, aay) * fits * bayFits(wx0, wx1, idx, bayW);
      float rev = box1(fx, wx0 - 0.08, wx1 + 0.08, aax) * box1(fy, wy0 - 0.08, wy1 + 0.08, aay) * (1.0 - win) * fits * bayFits(wx0 - 0.08, wx1 + 0.08, idx, bayW);
      float hc = fh(vec2(idx, idy) + seed);
      // Simmons' jambs are coded red, yellow and orange by structural stress
      vec3 rc = hc < 0.08 ? vec3(0.78, 0.2, 0.15) : hc < 0.15 ? vec3(0.96, 0.74, 0.2) : hc < 0.23 ? vec3(0.93, 0.47, 0.16) : wall * 0.72;
      wc = mix(wc, rc, rev);
      wl = vec2((fx - wx0) / winW, (fy - wy0) / winH);
      // Simmons' "porosity": a few large free-form voids that open several storeys into the building
      float cw = 24.0; float cell = floor(m.x / cw);
      float hv = fh(vec2(cell, 5.0) + seed);
      if (hv < 0.45 && wallTop > 12.0) {
        vec2 c = vec2((cell + 0.3 + 0.4 * fh(vec2(cell, 9.0) + seed)) * cw, 6.0 + (wallTop - 14.0) * fh(vec2(cell, 13.0) + seed));
        vec2 r = vec2(2.5 + 2.5 * fh(vec2(cell, 17.0) + seed), 3.0 + 4.0 * fh(vec2(cell, 21.0) + seed));
        vec2 q = (m - c) / r; float ang = atan(q.y, q.x);
        float d = length(q) * (1.0 + 0.18 * sin(3.0 * ang + seed) + 0.1 * sin(5.0 * ang + hv * 20.0));
        float vo = 1.0 - smoothstep(0.96, 1.0, d);
        if (vo > 0.0) {
          // curved white plaster interior, shaded darker toward the back of the void
          vec3 inner = vec3(0.82, 0.81, 0.78) * (0.38 + 0.5 * smoothstep(0.0, 0.95, d)) * (0.8 + 0.25 * q.y);
          wc = mix(wc, inner, vo); win *= 1.0 - vo;
          fEmis += vec3(1.0, 0.86, 0.66) * vo * uNight * 0.5 * (1.0 - d);
        }
      }
    } else if (typ == 7.0) { // parking garage: open bands, no glass
      float open = box1(fy, 0.28, 0.86, aay) * box1(fx, 0.04, 0.96, aax) * fits * bayFits(0.04, 0.96, idx, bayW);
      wc = mix(wc, vec3(0.05), open); fRough = 0.95;
    } else { // punched, deep grid, arched, irregular
      float w0 = wx0, w1 = wx1, y0 = wy0, y1 = wy1;
      if (typ == 11.0) { float r = fh(vec2(idx, idy) + seed); float s = 0.35 + r * 0.5; w0 = 0.5 - s * 0.5; w1 = 0.5 + s * 0.5; y0 = 0.25 + r * 0.1; y1 = y0 + 0.3 + 0.4 * fh(vec2(idy, idx) + seed); if (r < 0.2) { w0 = w1; } }
      if (typ == 11.0) fits = step(wallBase + 0.05, (idy + y0) * floorH) * step((idy + y1) * floorH, wallTop - 0.12);
      win = box1(fx, w0, w1, aax) * box1(fy, y0, y1, aay) * fits * bayFits(w0, w1, idx, bayW);
      wl = vec2((fx - w0) / max(w1 - w0, 1e-3), (fy - y0) / max(y1 - y0, 1e-3));
      if (typ == 10.0) { // round-headed windows
        float ww = (w1 - w0) * bayW, hh = (y1 - y0) * floorH; float r = ww * 0.5;
        vec2 p = vec2((wl.x - 0.5) * ww, (wl.y * hh) - (hh - r));
        if (p.y > 0.0) win *= 1.0 - smoothstep(r - fw.x, r + fw.x, length(p));
      }
      if (typ == 6.0) { // deep concrete grid: heavy frame shading around the opening
        float fr = box1(fx, w0 - 0.07, w1 + 0.07, aax) * box1(fy, y0 - 0.06, y1 + 0.06, aay) * (1.0 - win) * fits * bayFits(w0 - 0.07, w1 + 0.07, idx, bayW);
        wc = mix(wc, wc * 0.62, fr);
      }
    }
    // ground floor treatments
    if (ground) {
      float gy = y / groundH, gaa = fw.y / groundH * 0.8;
      if (gtype == 1.0) { // shopfront with sign band
        float sign = box1(gy, 0.8, 0.95, gaa) * box1(fx, 0.05, 0.95, aax) * bayFits(0.05, 0.95, idx, bayW);
        vec3 sc = vec3(0.55 + 0.4 * fh(vec2(idx, 3.0) + seed), 0.2 + 0.5 * fh(vec2(idx, 7.0) + seed), 0.2 + 0.5 * fh(vec2(idx, 11.0) + seed));
        wc = mix(wc, sc, sign); fEmis += sc * sign * uNight * (0.08 + 0.72 * uRoomUse.z);
        win = box1(fx, 0.06, 0.94, aax) * box1(gy, 0.04, 0.76, gaa) * bayFits(0.06, 0.94, idx, bayW); wl = vec2((fx - 0.06) / 0.88, (gy - 0.04) / 0.72);
      } else if (gtype == 2.0) { // glass lobby
        win = box1(fx, 0.04, 0.96, aax) * box1(gy, 0.02, 0.96, gaa) * bayFits(0.04, 0.96, idx, bayW); wl = vec2((fx - 0.04) / 0.92, gy);
      } else if (gtype == 3.0) { // open arcade / pilotis
        float col = 1.0 - box1(fx, 0.12, 0.88, aax);
        wc = mix(vec3(0.06, 0.06, 0.065), wc * 0.95, col); win = 0.0; fRough = 0.95;
      } else if (gtype == 4.0) { // house doors
        if (mod(idx, 3.0) == 1.0 && bayFits(0.27, 0.73, idx, bayW) > 0.5) {
          // An entrance occupies a ground-floor bay. Keep its jambs clear of glazing.
          float door = box1(fx, 0.3, 0.7, aax) * box1(gy, 0.0, 0.78, gaa);
          wc = mix(wc, vec3(0.12, 0.08, 0.06) + 0.25 * fh(vec2(idx, 1.0) + seed) * vec3(0.6, 0.1, 0.1), door);
          win = 0.0;
        }
      }
    }
  }
  if (vFe.w > vFe.z) {
    float edge = min(0.045, bayW * 0.025);
    win *= step(vFe.z + edge, m.x) * step(m.x, vFe.w - edge);
  }
  // Evaluate derivatives before discarding opaque fragments, so the mullions remain stable at the edge of a bay.
  vec2 wndFootprint = clamp(fwidth(wl), vec2(0.0001), vec2(0.16));
  vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
  vec2 mDx = dFdx(m), mDy = dFdy(m);
  // ---------------- glazing: a fake room behind every window (interior mapping), seen through Fresnel-weighted glass
  if (win > 0.001) {
    bool lobby = ground && gtype == 2.0, shop = ground && gtype == 1.0;
    bool grid = typ == 4.0;
    bool dorm = !lobby && !shop && (grid || gtype == 4.0 || (floorH < 3.35 && (fmat == 1.0 || fmat == 6.0 || typ == 8.0)));
    float wid = fh(vec2(idx, floor(roomY / rh)) + seed * 1.37);
    // mullions
    float mc = max(mcols, 1.0), mr = max(mrows, 1.0);
    vec2 mq = fract(wl * vec2(mc, mr));
    vec2 maa = min(vec2(0.23), wndFootprint * vec2(mc, mr) + 0.02);
    float mull = (mc > 1.0 ? 1.0 - box1(mq.x, maa.x * 0.6 + 0.03, 1.0 - maa.x * 0.6 - 0.03, maa.x * 0.5) : 0.0);
    mull = max(mull, mr > 1.0 ? 1.0 - box1(mq.y, maa.y * 0.6 + 0.03, 1.0 - maa.y * 0.6 - 0.03, maa.y * 0.5) : 0.0);
    float rim = 1.0 - box1(wl.x, 0.04, 0.96, wndFootprint.x) * box1(wl.y, 0.04, 0.96, wndFootprint.y);
    mull = max(mull, rim);
    // tangent frame in view space: U = world up, N = wall normal, T = along the wall in the direction m.x grows
    vec3 Nv = normalize(vNormal);
    vec3 Uv = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    vec3 Tv = cross(Uv, Nv); float tl = length(Tv); Tv = tl > 1e-4 ? Tv / tl : vec3(1.0, 0.0, 0.0);
    if (dot(Tv, dpx) * mDx.x + dot(Tv, dpy) * mDy.x < 0.0) Tv = -Tv;
    vec3 Vv = normalize(vViewPosition);
    vec3 rd = -Vv; vec3 dr = vec3(dot(rd, Tv), dot(rd, Uv), max(dot(rd, -Nv), 1e-3));
    // Simmons has nine small windows per room. Long banks of glass share an
    // interior and a light switch across several bays, with mullions in front.
    float bays = 1.0;
    if (grid) { bays = 3.0; rh *= 3.0; }
    else if (lobby || shop || pavilion || typ == 2.0 || typ == 1.0) {
      bays = clamp(floor(((lobby || shop || pavilion) ? 6.0 : 4.6) / bayW + 0.5), 1.0, 6.0);
    }
    float rw = bayW * bays, rdp = clamp(rw * 1.35, 3.2, 6.5);
    vec2 room = vec2(m.x / rw, roomY / rh);
    vec2 rid = floor(room);
    if (typ == 3.0 && y > wallTop - atticH) rid.y += 100.0;
    vec3 o = vec3(fract(room) * vec2(rw, rh), 0.0);
    float tx = dr.x > 0.0 ? (rw - o.x) / dr.x : o.x / max(-dr.x, 1e-4);
    float ty = dr.y > 0.0 ? (rh - o.y) / dr.y : o.y / max(-dr.y, 1e-4);
    float tz = rdp / dr.z;
    float tt = min(min(tx, ty), tz);
    vec3 hp = o + dr * tt;
    float r1 = fh(rid + seed * 3.1), r2 = fh(rid * 1.7 + seed + 4.0), r3 = fh(rid * 2.3 + seed + 9.0);
    vec3 paint = r2 < 0.55 ? vec3(0.8, 0.77, 0.7) : r2 < 0.75 ? vec3(0.72, 0.76, 0.78) : r2 < 0.9 ? vec3(0.82, 0.74, 0.62) : vec3(0.62, 0.7, 0.62);
    vec3 floorC = r1 < 0.5 ? vec3(0.44, 0.31, 0.2) : r1 < 0.8 ? vec3(0.3, 0.31, 0.34) : vec3(0.5, 0.48, 0.44);
    vec3 ic; float isCeil = 0.0;
    if (tt == tz) {
      ic = paint * 0.92;
      // furniture against the back wall: a desk or bench, a bookshelf, a picture or whiteboard
      float desk = box1(hp.y, 0.0, 0.76, 0.02) * box1(hp.x, rw * 0.12, rw * 0.88, 0.02) * step(r1, 0.75);
      ic = mix(ic, vec3(0.22, 0.17, 0.13) * (1.0 + 0.65 * step(0.69, hp.y)), desk * 0.9);
      if (r3 > 0.55) {
        float shelf = box1(hp.y, 0.82, min(2.26, rh * 0.78), 0.02) * box1(hp.x, rw * (0.15 + 0.3 * r3), rw * (0.45 + 0.3 * r3), 0.02);
        vec2 book = vec2(hp.x * 11.0, (hp.y - 0.82) / 0.36);
        float spine = fh(floor(book) + seed);
        vec3 cover = mix(vec3(0.09, 0.19, 0.21), vec3(0.62, 0.21, 0.09), spine);
        float books = box1(fract(book.y), 0.08, 0.5 + 0.42 * spine, 0.07);
        vec3 stack = mix(vec3(0.19, 0.11, 0.06), cover, books);
        ic = mix(ic, mix(stack, vec3(0.27, 0.16, 0.11), smoothstep(0.03, 0.14, max(fw.x, fw.y))), shelf);
      }
      float board = box1(hp.y, rh * 0.38, rh * 0.68, 0.02) * box1(hp.x, rw * 0.25, rw * 0.75, 0.02) * step(r3, 0.3);
      ic = mix(ic, vec3(0.9, 0.9, 0.88), board);
    } else if (tt == tx) {
      ic = paint * (0.72 + 0.12 * r3);
      float door = box1(hp.z, rdp * 0.55, rdp * 0.55 + 0.9, 0.02) * box1(hp.y, 0.0, 2.1, 0.02) * step(0.6, r2);
      ic = mix(ic, vec3(0.42, 0.32, 0.22), door);
    } else if (dr.y > 0.0) { ic = vec3(0.86, 0.86, 0.84); isCeil = 1.0; }
    else { ic = floorC; float rug = box1(hp.x, rw * 0.2, rw * 0.8, 0.02) * box1(hp.z, rdp * 0.25, rdp * 0.7, 0.02) * step(0.7, r2); ic = mix(ic, vec3(0.5, 0.2, 0.18), rug); }
    // The two other surfaces meeting the one we hit darken its edges.
    vec3 edgeDist = vec3(min(hp.x, rw - hp.x), min(hp.y, rh - hp.y), rdp - hp.z);
    float corner = tt == tx ? min(edgeDist.y, edgeDist.z) : min(edgeDist.x, tt == ty ? edgeDist.z : edgeDist.y);
    ic *= 0.58 + 0.42 * smoothstep(0.0, 0.48, corner);
    // A stable rank per room staggers switch-off over the evening. Common
    // areas keep enough light for circulation throughout the night.
    float rank = fh(rid * vec2(1.7, 3.1) + seed);
    float use = dorm ? uRoomUse.y : shop ? uRoomUse.z : uRoomUse.x;
    float lit = lobby ? 0.8 + 0.2 * r2 : smoothstep(rank - 0.008, rank + 0.008, use);
    float cool = dorm ? 0.48 * r3 : lobby ? 0.22 + 0.22 * r3 : smoothstep(0.05, 0.95, r3);
    vec3 lc = mix(vec3(1.0, 0.51, 0.22), vec3(0.81, 0.91, 1.0), cool);
    float dayK = 1.0 - clamp(uNight / 2.4, 0.0, 1.0);
    // Local falloff from the ceiling fixtures or a low, warm reading lamp.
    bool reading = dorm && r2 < 0.55;
    vec3 source = vec3(rw * (0.28 + r1 * 0.44), reading ? 1.22 : rh - 0.12, rdp * (reading ? 0.32 : 0.48));
    vec3 delta = hp - source;
    float fall = 0.28 + 0.93 / (1.0 + 0.24 * dot(delta, delta));
    float panel = 0.0;
    if (!reading && isCeil > 0.5) {
      float aa = clamp(max(fw.x, fw.y), 0.015, 0.24);
      float cx = rw > 4.0 ? abs(hp.x - rw * 0.5) - rw * 0.24 : delta.x;
      panel = box1(cx, -0.25, 0.25, aa) * box1(delta.z, -0.67, 0.67, aa);
    }
    float officeOn = step(r1, 0.45) * dayK;  // some offices keep their lights on in the day
    float lamps = lit * uNight * (0.71 + 0.49 * r1);
    vec3 ambient = mix(vec3(0.005, 0.009, 0.018), vec3(0.085), dayK);
    vec3 interior = ic * fall * (ambient + (lamps * 0.46 + officeOn * 0.05) * lc) + panel * lc * (lamps * 1.6 + officeOn * 0.25);
    // A desk at its own depth passes in front of the back wall as you walk by.
    // Only trace it where the furniture is resolvable and in front of the hit.
    if (uNight > 0.0 && fw.x < 0.16 && hp.z > source.z && (reading || r1 > (lobby ? 0.28 : 0.54))) {
      vec2 q = o.xy + dr.xy * (source.z / dr.z) - vec2(source.x, 0.76);
      float aa = clamp(max(fw.x, fw.y), 0.012, 0.12);
      float desk = box1(q.x, -0.88, 0.88, aa) * box1(q.y, -0.07, 0.0, aa);
      float legs = box1(abs(q.x), 0.66, 0.74, aa) * box1(q.y, -0.76, -0.04, aa);
      float stem = box1(q.x, -0.031, 0.031, aa) * box1(q.y, -0.02, 0.44, aa);
      float width = reading ? 0.21 - 0.12 * q.y : 0.32;
      float top = box1(q.x, -width, width, aa) * box1(q.y, reading ? 0.33 : 0.12, 0.51, aa);
      vec3 shade = reading ? vec3(1.0, 0.57, 0.24) : vec3(0.016, 0.023, 0.032);
      float frameMask = max(stem, legs);
      vec3 front = mix(mix(vec3(0.09, 0.052, 0.025), vec3(0.018), frameMask), shade, top) * lamps;
      float detail = (1.0 - smoothstep(0.06, 0.16, fw.x)) * (1.0 - dayK);
      interior = mix(interior, front, max(max(frameMask, desk), top) * detail);
    }
    // Roller blinds block both the light fixture and the furnishings. Fade
    // the fine slats out when their spacing is smaller than a screen pixel.
    if (wid < 0.25 && !lobby && !shop) {
      float blind = smoothstep(0.1 + wid * 2.8 - wndFootprint.y, 0.1 + wid * 2.8 + wndFootprint.y, wl.y);
      float slats = (1.0 - smoothstep(0.018, 0.064, fw.y)) * (step(0.5, fract(y * 12.0)) - 0.5);
      vec3 fabric = vec3(0.74, 0.72, 0.66) * (0.82 + 0.13 * slats);
      interior = mix(interior, fabric * (0.07 * dayK + lc * lamps * (0.13 + 0.16 * wid)), blind);
    }
    // tinted glass transmits less and reflects more
    vec3 trans = tint < 0.5 ? vec3(0.9, 0.93, 0.95) : tint < 1.5 ? vec3(0.62, 0.8, 0.78) : tint < 2.5 ? vec3(0.78, 0.62, 0.45) : vec3(0.42, 0.47, 0.52);
    float F = 0.04 + 0.96 * pow(1.0 - clamp(dot(Vv, Nv), 0.0, 1.0), 5.0);
    // recess shadow at the head of the opening
    float recess = 0.6 + 0.4 * smoothstep(0.0, 0.18, 1.0 - wl.y);
    vec3 glassDiffuse = pavilion ? vec3(0.044, 0.082, 0.103) : vec3(0.012, 0.014, 0.018);
    float frit = 0.0;
    if (vFe.y > 0.0) {
      // Ceramic dots on the pane blend to their average coverage as they become subpixel.
      float pitch = 0.085, radius = 0.215;
      float footprint = max(fw.x, fw.y) / pitch;
      float aa = clamp(footprint * 0.5, 0.001, 0.15);
      float dotMask = 1.0 - smoothstep(radius - aa, radius + aa, length(fract(m / pitch) - 0.5));
      float coverage = mix(dotMask, 3.14159 * radius * radius, smoothstep(0.25, 0.8, footprint));
      frit = coverage * vFe.y * (1.0 - spandrelLine);
      glassDiffuse = mix(glassDiffuse, vec3(0.16, 0.17, 0.185), frit);
    }
    vec3 col = mix(glassDiffuse, frame, mull);
    if (spandrelLine > 0.5) col = mix(col, frame * 0.6, 0.85);
    diffuseColor.rgb = mix(wc, col, win);
    float mirror = tint > 2.5 ? 0.55 : 0.0;
    fRough = mix(fRough, mull > 0.5 ? 0.45 : mix(pavilion ? 0.30 : 0.13, 0.46, frit), win);
    fMetal = mix(fMetal, mull > 0.5 ? 0.3 : mirror * (1.0 - frit), win);
    fWin = win * (1.0 - mull) * (1.0 - spandrelLine);
    // the glass replaces the wall's relief (no mortar lines on the pane); the opening itself sits recessed
    fH = mix(fH, -(typ == 2.0 || pavilion ? 0.016 : 0.038) * (1.0 - mull * 0.70), win);
    float transmission = 1.0 - frit * 0.7;
    fEmis += interior * trans * recess * (1.0 - F) * (1.0 - mirror * 0.6) * fWin * transmission;
  } else diffuseColor.rgb = wc;
  // far away: fade to the average so window grids don't shimmer
  float lod = smoothstep(0.18, 0.45, max(fw.x / max(bayW, 0.6), fw.y / max(floorH, 0.6))); fLod = lod;
  if (typ != 9.0 && lod > 0.0) {
    float cover = typ == 2.0 || pavilion ? 0.7 : typ == 3.0 ? winW * 0.7 : winW * winH;
    vec3 avg = mix(wc, vec3(0.1, 0.12, 0.14), cover * 0.85);
    diffuseColor.rgb = mix(diffuseColor.rgb, avg, lod);
    fRough = mix(fRough, mix(0.8, 0.25, cover), lod);
    // far away at night: only a dim average glow (a full-strength average reads as a lit-up wall, not windows)
    fEmis = mix(fEmis, vec3(1.0, 0.8, 0.55) * cover * uNight * 0.012, lod);
  }
}
`;

export const nightUniform = { value: 0 };
const roomUse = { value: new THREE.Vector3(0.55, 0.72, 0.92) };

// Approximate schedules for labs, residences and shops. Use an evening that
// runs past 24:00 so the lighting stays continuous when the clock rolls over.
export function setWindowTime(minutes) {
  skylineLateUniform.value = skylineLateMix(minutes);
  const hour = (minutes / 60 + 12) % 24 + 12;
  const fade = (start, end) => THREE.MathUtils.smoothstep(hour, start, end);
  roomUse.value.set(
    0.65 - 0.46 * (fade(20, 26.5) - fade(29.5, 32)),
    0.74 - 0.57 * (fade(21.75, 27) - fade(30, 33)),
    0.96 - 0.84 * (fade(21, 24) - fade(30, 32)),
  );
}

export function makeFacadeMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 1 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = nightUniform;
    sh.uniforms.uRoomUse = roomUse;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFa, aFb, aFc, aFd, aFe; attribute vec2 aM;\n' + FACADE_VARYINGS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFa = aFa; vFb = aFb; vFc = aFc; vFd = aFd; vFe = aFe; vM = aM;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_COMMON)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + GLSL_MAIN)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = fRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = fMetal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += fEmis;')
      // relief: window reveals and masonry joints tilt the normal (bump from screen-space derivatives of the height)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float lodB = 1.0 - smoothstep(0.1, 0.35, fLod); vec3 sp = -vViewPosition; vec3 sx = dFdx(sp), sy = dFdy(sp);
        float hx = dFdx(fH) * lodB, hy = dFdy(fH) * lodB; vec3 R1 = cross(sy, normal), R2 = cross(normal, sx);
        float det = dot(sx, R1) * faceDirection; vec3 grad = sign(det) * (hx * R1 + hy * R2);
        normal = normalize(abs(det) * normal - grad); }`);
  };
  mat.customProgramCacheKey = () => 'facade-v8';
  return mat;
}

// Accumulates walls with per-vertex facade parameters.
export class FacadeAcc {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.m = []; this.fa = []; this.fb = []; this.fc = []; this.fd = []; this.fe = []; this.wallBase = 0; this.windowMin = 0; this.windowMax = 0; }
  get empty() { return this.pos.length === 0; }
  vert(x, y, z, nx, ny, nz, u, v, s) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(s.wall.r, s.wall.g, s.wall.b); this.m.push(u, v);
    this.fa.push(s.bayW, s.floorH, s.winW, s.winH);
    this.fb.push(s.type, s.mat, s.top, s.seed);
    this.fc.push(s.frame.r, s.frame.g, s.frame.b, s.tint + 10 * s.mcols + 100 * s.mrows);
    this.fd.push(s.plinth, s.plainAttic ? -s.attic : s.attic, s.ground, s.pil);
    this.fe.push(this.wallBase, s.frit ?? 0, this.windowMin, this.windowMax);
  }
  // walls along a ring; sign=+1 faces out of the ring, -1 into it (courtyards)
  walls(ring, y0, y1, s, sign = 1, uOff = 0, segFn = null) {
    const n = ring.length; if (y1 - y0 < 0.05) return;
    let area = 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; area += ring[i] * ring[j + 1] - ring[j] * ring[i + 1]; }
    const sg = (area > 0 ? 1 : -1) * sign;
    this.wallBase = y0;
    // Lay the window grid out per *run*: a stretch of wall whose segments meet at near-straight joints (< 7 degrees,
    // e.g. collinear OSM vertices or a finely faceted smooth curve). Each run gets a whole number of bays, so a window
    // never straddles a real corner or bend; a run too short for a window stays blank.
    const m = n / 2, ang = [], lens = [];
    for (let k = 0; k < m; k++) { const i = k * 2, j = (i + 2) % n; ang.push(Math.atan2(ring[j + 1] - ring[i + 1], ring[j] - ring[i])); lens.push(Math.hypot(ring[j] - ring[i], ring[j + 1] - ring[i + 1])); }
    const turn = (k) => { let d = ang[k] - ang[(k - 1 + m) % m]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };
    const SMOOTH = s.smoothTurn ?? 0.12; // a deliberately curved wall (a bow front) can declare a larger tolerance
    const breaks = []; for (let k = 0; k < m; k++) if (lens[k] > 0.01 && turn(k) >= SMOOTH) breaks.push(k);
    // runs as lists of segment indices; a ring with no real corners (a circle) is one cyclic run
    const runs = [];
    if (!breaks.length) runs.push([...Array(m).keys()]);
    else for (let b = 0; b < breaks.length; b++) { const a = breaks[b], e = breaks[(b + 1) % breaks.length]; const run = []; for (let k = a; ; k = (k + 1) % m) { run.push(k); if ((k + 1) % m === e) break; } runs.push(run); }
    const s0 = s;
    for (const run of runs) {
      const L = run.reduce((t, k) => t + lens[k], 0); if (L < 0.01) continue;
      const bays = Math.max(1, Math.round(L / s0.bayW)); const bw = L / bays;
      const blank = (L < s0.bayW * 0.55 && s0.type !== 2) || (s0.blankShort && L < s0.blankShort);
      let u = 0;
      for (const k of run) {
        const len = lens[k]; if (len < 0.01) continue;
        const i = k * 2, j = (i + 2) % n; const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
        const dx = bx - ax, dz = bz - az; const nx = sg * dz / len, nz = -sg * dx / len;
        const sk = segFn ? segFn(k, s0) : s0;
        // A custom elevation can replace this segment without shifting subsequent bays.
        if (!sk) { u += len; continue; }
        const ss = { ...sk, bayW: bw, top: Math.min(sk.top ?? y1,y1) };
        if (blank) ss.type = T.PLAIN;
        const u0 = u, u1 = u + len; u = u1;
        // Keep near-coplanar subdivisions continuous unless the façade treatment changes.
        this.windowMin = segFn ? u0 : 0;
        this.windowMax = segFn ? u1 : L;
        const fwd = (-dz * nx + dx * nz) > 0;
        const P = [[ax, y0, az, u0, y0], [bx, y0, bz, u1, y0], [bx, y1, bz, u1, y1], [ax, y1, az, u0, y1]];
        const order = fwd ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        for (const q of order) { const p = P[q]; this.vert(p[0], p[1], p[2], nx, 0, nz, p[3], p[4], ss); }
      }
    }
  }
  // one (possibly leaning) wall: A->B along the bottom, C above B, D above A; `inside` is any point inside the solid
  quad(A, B, C, D, s, inside) {
    let ex = B[0] - A[0], ez = B[2] - A[2]; const L = Math.hypot(ex, ez) || 1; ex /= L; ez /= L;
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const out = (A[0] - inside[0]) * nx + (A[1] - inside[1]) * ny + (A[2] - inside[2]) * nz > 0;
    const P = [A, B, C, D].map((p) => [p[0], p[1], p[2], (p[0] - A[0]) * ex + (p[2] - A[2]) * ez, p[1]]);
    // Only the part of a skewed face shared by the upper and lower edges can
    // carry complete rectangular bays. Bound it before choosing the bay pitch.
    this.wallBase = Math.max(A[1], B[1]);
    const minimum = Math.max(Math.min(P[0][3], P[1][3]), Math.min(P[2][3], P[3][3]));
    const maximum = Math.min(Math.max(P[0][3], P[1][3]), Math.max(P[2][3], P[3][3]));
    const span = maximum - minimum;
    const top = Math.min(s.top ?? Infinity, C[1], D[1]);
    const bays = Math.max(1, Math.round(span / s.bayW));
    const ss = { ...s, top, bayW: Math.max(0.16, span / bays) };
    if (span < 0.22 || top - this.wallBase < 0.55) ss.type = T.PLAIN;
    for (const p of P) p[3] -= minimum;
    this.windowMin = 0;
    this.windowMax = Math.max(0, span);
    const order = out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; const sg = out ? 1 : -1;
    for (const k of order) { const p = P[k]; this.vert(p[0], p[1], p[2], nx * sg, ny * sg, nz * sg, p[3], p[4], ss); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 2));
    g.setAttribute('aFa', new THREE.Float32BufferAttribute(this.fa, 4));
    g.setAttribute('aFb', new THREE.Float32BufferAttribute(this.fb, 4));
    g.setAttribute('aFc', new THREE.Float32BufferAttribute(this.fc, 4));
    g.setAttribute('aFd', new THREE.Float32BufferAttribute(this.fd, 4));
    g.setAttribute('aFe', new THREE.Float32BufferAttribute(this.fe, 4));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
