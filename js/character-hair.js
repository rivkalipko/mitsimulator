// Reusable hair and accessories in the head joint's local coordinates.
// Angle zero faces forward. Positive angles run from the forehead to the right ear.
import * as THREE from 'three';

const { cos, sin, exp, abs, PI } = Math;
const { lerp, smoothstep, clamp } = THREE.MathUtils;
const signed = (a) => Math.atan2(sin(a), cos(a));
const bell = (x, width) => exp(-((x / width) ** 2));
const volume = { short: 0.015, curly: 0.021, long: 0.012, bun: 0.006, buzz: 0.0024, beanie: 0.021 };

// The temple comes forward of the ear. The hairline rises over its helix before
// turning down behind the ear and narrowing at the base of the neck.
const hairline = [
  [0, 0.207], [0.46, 0.211], [0.77, 0.207], [0.96, 0.196], [1.08, 0.177],
  [1.22, 0.17], [1.27, 0.142], [1.33, 0.14], [1.4, 0.155], [1.59, 0.16],
  [1.76, 0.153], [1.93, 0.125], [2.2, 0.119], [2.51, 0.105], [2.83, 0.098], [PI, 0.1],
];
function edgeAt(style, a) {
  const side = abs(signed(a));
  const i = Math.max(1, hairline.findIndex(([angle]) => angle >= side));
  const [lo, from] = hairline[i - 1], [hi, to] = hairline[i];
  const edge = lerp(from, to, smoothstep(side, lo, hi));
  if (style === 'beanie') return 0.153 + 0.039 * (1 + cos(a)) / 2 + 0.003 * sin(a);
  if (style === 'long') {
    const part = abs(signed(a - 0.19));
    return 0.219 - 0.226*smoothstep(part, 0.23, 1.68)
      + (0.009*sin(7*a) + 0.007*cos(3*a))*smoothstep(side, 0.6, 1.5);
  }
  if (style === 'short') {
    const fringe = bell(signed(a + 0.44), 0.80);
    const tips = 0.004*sin(12*a + 0.61*sin(4*a)) + 0.0018*cos(22*a);
    return edge - fringe*(0.018 + tips) + 0.006*bell(signed(a - 0.69), 0.21);
  }
  if (style === 'curly') return edge - 0.022 * bell(side, 0.95) + 0.0055 * cos(14*a + sin(4*a)) * (0.72 + 0.28*cos(a));
  return edge + (style === 'buzz' ? 0.004 : 0.002) * cos(a);
}

// Neighbouring coils overlap on the unit scalp. Each has its own orientation,
// radius and crescent-shaped ridge, all belonging to the same continuous mesh.
const coils = Array.from({ length: 78 }, (_, i) => {
  const up = -0.32 + (i + 0.5)*1.32/78;
  const angle = 2.39996323*i + 0.06*sin(i);
  const radius = Math.sqrt(1-up*up);
  return { x: sin(angle)*radius, y: up, z: cos(angle)*radius,
    sideways: cos(angle), forward: -sin(angle), radius: 0.17 + 0.035*sin(7*i),
    phase: 3.4*i, size: 0.8 + 0.2*cos(2.4*i) };
});
function curlVolume(a, t) {
  const lat = lerp(-0.22, PI/2, t);
  const dx = sin(a)*cos(lat), dy = sin(lat), dz = cos(a)*cos(lat);
  let mass = 0, highlight = 0;
  for (const coil of coils) {
    const x = dx - coil.x, y = dy - coil.y, z = dz - coil.z;
    const dist2 = (x*x + y*y + z*z) / (coil.radius*coil.radius);
    if (dist2 > 4) continue;
    const u = (x*coil.sideways + z*coil.forward)/coil.radius;
    const w = (y - coil.y*(x*coil.x + y*coil.y + z*coil.z))/coil.radius;
    const phi = Math.atan2(w, u) - coil.phase;
    const r = Math.sqrt(dist2);
    const roll = exp(-(((r - (0.66 + 0.14*sin(phi)))/0.26)**2));
    const body = exp(-0.8*dist2);
    mass += coil.size*(0.005*body + 0.0068*roll*(0.76 + 0.24*cos(phi)));
    highlight += roll - 0.38*exp(-2.4*dist2);
  }
  return [mass, highlight];
}

export function makeHairstyles(scalp, rings) {
  // Sample one continuous hair mass even beneath separated locks and the part.
  // Elevation above the head increases toward the crown. The taper hugs the skull.
  function surface(style, a, t, relief = 0, strand = a, clearance = 0.004) {
    const edge = edgeAt(style, a), top = clamp(t, 0, 1);
    const rise = t < 0 ? t : 1 - (1 - top) ** 1.6;
    const y = lerp(edge, 0.268, rise);
    let [rx, rz, center] = scalp(y);
    const sides = smoothstep(abs(signed(a)), 0.75, 1.65);
    const arc = cos(top * PI / 2), lift = volume[style];
    const taper = smoothstep(y, 0.139, 0.218);
    let mantle = lift, crown = lift, shift = 0, drift = 0, shade = 1;
    if (style === 'short') {
      const wave = bell(signed(a + 0.37), 0.95) * (0.5 + 0.5 * sin(top * PI));
      const part = bell(signed(strand - 0.69 + 0.04*sin(4*top)), 0.085);
      // Broad ribbons of volume follow the part across the crown, breaking into
      // finer strokes near the ear and nape. All locks share the same silhouette.
      const phase = 13*strand + 0.75*sin(3*strand) + 0.8*cos(2*strand + 4*top) - 1.8*top;
      const ridge = 0.5 + 0.5*cos(phase);
      const fine = cos(3*phase + 0.7*sin(5*top + strand));
      const texture = 0.8*ridge + 0.2*fine;
      const flowWeight = (0.35 + 0.65*taper)*(1 - part);
      const seam = 0.007*part*arc;
      mantle = 0.003 + taper*(0.007 + 0.015*wave) + 0.0055*texture*flowWeight - seam;
      crown = lift + arc*(0.011*wave + 0.004*texture*flowWeight - seam);
      shift = -0.012 * top ** 1.4;
      drift = 0.004 * top;
      shade = 0.81 + 0.18*taper + (0.14*(ridge - 0.5) + 0.07*fine)*flowWeight - 0.24*part*arc;
    } else if (style === 'curly') {
      // Several staggered whorls share a surface so the curls interlock across the crown.
      const [curl, light] = curlVolume(a, top);
      mantle = 0.005 + taper*(0.016 + curl);
      crown = lift + curl;
      shade = 0.88 + 0.19*light;
      shift = -0.004 * top;
    } else if (style === 'long') {
      const fall = 1 - smoothstep(y, -0.014, 0.153);
      const fallLine = a + 0.64*top*sin(a - 0.19) + 0.055*sin(7*top - 3*a);
      const wave = sin(7*fallLine + 0.6*sin(3*a));
      const lock = cos(13*fallLine + 1.1*sin(2*a) + 0.65*sin(5*a + 3*top));
      rx = lerp(rx, 0.073 + 0.004*wave, fall);
      rz = lerp(rz, 0.069 + 0.004*cos(5*a + 16*y), fall);
      center = lerp(center, -0.019, fall);
      mantle += 0.003*wave + 0.0028*lock + 0.015*bell(y - 0.135, 0.038)*sides;
      shift = -0.005 * top;
      shade = 0.95 + arc*(0.06*wave + 0.07*lock);
    } else if (style === 'bun') {
      const drawn = cos(12*a + 5*sin(a) + top*4*cos(a));
      mantle = 0.002 + lift*taper + 0.0009*drawn;
      shade = 0.95 + 0.04*drawn*arc;
      drift = -0.003*top;
    } else if (style === 'beanie') {
      mantle += 0.004*sin(5*a + 4*top) * sin(PI*top) + 0.003*sides;
      crown += 0.009;
      drift = -0.014*top**2;
    } else {
      mantle *= 0.48 + 0.52*taper;
    }
    const rim = style === 'short' || style === 'curly' ? 0.3 + 0.7*smoothstep(top, 0, 0.17) : 1;
    const width = mantle * arc * rim;
    let x = (rx + width)*sin(a) + shift;
    let z = center + (rz + width)*cos(a) + drift;
    const h = y + crown*top;
    // The skin widens above the nape. Moving a section up or sideways for the
    // cut changes its clearance, so fit the *displaced* section to the head.
    if (h <= 0.268 && (style !== 'long' || h >= 0.12)) {
      const [sx, sz, sc] = scalp(h);
      const r = Math.hypot(x/(sx + clearance), (z - sc)/(sz + clearance));
      if (r > 0 && r < 1) { x /= r; z = sc + (z - sc)/r; }
    }
    return { point: [x + relief*arc*sin(a), h + relief*sin(top*PI/2), z + relief*arc*cos(a)], shade };
  }

  // Store the azimuth as a unit vector. Interpolation remains continuous at the
  // last segment of each ring, so the fine strand pattern can wrap the full cut.
  function fiberAngle(style, source, t, point) {
    if (style === 'long') return source + 0.64*t*sin(source - 0.19) + 0.055*sin(7*t - 3*source);
    if (style === 'curly') return source + 0.16*sin(12*source + 21*t + 0.65*sin(4*source - 8*t)) + 0.13*sin(8*source - 18*t);
    if (style === 'bun') return Math.atan2(point[0], point[1] - 0.198 + 0.28*point[2]);
    return source;
  }
  function addFiber(geometry, values) {
    if (values.length) geometry.setAttribute('fiber', new THREE.Float32BufferAttribute(values, 3));
  }

  function clippedRoots(style, a, y) {
    const temple = smoothstep(abs(signed(a)), 1.04, 1.66);
    const extent = (0.014 + 0.020*temple)*(0.94 + 0.06*cos(11*a));
    const fade = 1 - smoothstep(y - edgeAt(style, a), 0, extent);
    return fade*fade*(style === 'buzz' ? 0.16 + 0.17*temple : 0.29*temple);
  }
  function addFade(geometry, values) {
    if (values.length) geometry.setAttribute('hairFade', new THREE.Float32BufferAttribute(values, 1));
  }

  function shell(style, detail) {
    const rows = detail ? (style === 'curly' ? 40 : 24) : 8;
    const segments = detail ? ({ curly: 128, short: 152, long: 100 }[style] ?? 48) : 16;
    const tones = [], fibers = [], fades = [];
    // Turn the long cut inward at its hem. From underneath it reads as hair
    // draped down the neck, with a rounded and shaded lower edge.
    const hem = style === 'long' ? 2 : 0;
    const geo = rings(rows + hem, segments, (row, strand) => {
      const t = Math.max(0, row - hem)/(rows - 1);
      const sweep = style === 'short' ? t*(0.48 - 0.80*sin(strand - 0.69) + 0.20*sin(2*strand + 0.3)) : 0;
      const knitFold = style === 'beanie' && !detail && row === 1 ? 0.005 : 0;
      const clearance = !detail && (style === 'short' || style === 'long') ? 0.0065 : 0.004;
      const { point, shade } = surface(style, strand + sweep, t, knitFold, strand, clearance);
      if (row < hem) {
        const fold = row === 0 ? 1 : 0.22;
        point[0] *= 1 - 0.24*fold;
        point[2] = -0.014 + (point[2] + 0.014)*(1 - 0.26*fold);
        point[1] += 0.017*fold;
      }
      tones.push(row < hem ? shade*0.76 : shade);
      if (style === 'buzz' || style === 'short') fades.push(clippedRoots(style, strand + sweep, point[1]));
      if (detail && style !== 'buzz' && style !== 'beanie') {
        const orientation = fiberAngle(style, strand, t, point);
        fibers.push(cos(orientation), sin(orientation), t);
      }
      return point;
    }, [rows + hem - 1]);
    geo.setAttribute('shade', new THREE.Float32BufferAttribute(tones, 1));
    addFiber(geo, fibers);
    addFade(geo, fades);
    return geo;
  }

  function haircut(style, detail) {
    const pieces = [];
    const add = (geo, dye = 'hair') => pieces.push({ geo, dye });
    add(shell(style, detail), style === 'beanie' ? 'hat' : style === 'buzz' ? 'stubble' : 'hair');
    if (style === 'bun') {
      const rows = detail ? 17 : 7;
      const fibers = [];
      const knot = rings(rows, detail ? 34 : 10, (row, a) => {
        const lat = (row/(rows - 1) - 0.5)*PI;
        const fold = 1 + 0.12*cos(3*a + 2.8*lat) + 0.06*sin(6*a + 3.7*lat);
        const r = cos(lat)*fold;
        if (detail) {
          const twist = a + 1.7*lat + 0.25*sin(3*a + lat);
          fibers.push(cos(twist), sin(twist), row/(rows - 1));
        }
        return [0.004 + 0.042*r*sin(a) + 0.003*sin(lat), 0.226 + 0.038*sin(lat),
          -0.116 + 0.039*r*cos(a) - 0.008*sin(lat)];
      }, [0, rows - 1]);
      addFiber(knot, fibers);
      add(knot);
      if (detail) {
        const tie = new THREE.TorusGeometry(0.030, 0.0030, 6, 32);
        tie.scale(1, 0.85, 1).rotateX(-0.24).translate(0.003, 0.223, -0.103);
        add(tie, 'tie');
      }
    } else if (style === 'beanie') {
      const fold = [[0, -0.0015], [0, 0.003], [0.018, 0.0055], [0.108, 0.0065], [0.148, 0.0055], [0.162, 0.0025], [0.163, -0.0012]];
      if (detail) {
        const cuff = rings(fold.length, 96, (row, a) => {
          const [t, pad] = fold[row];
          const rib = 0.0011*cos(32*a + 0.09*sin(4*a));
          return surface(style, a, t, pad + rib).point;
        });
        add(cuff, 'cuff');
      }
      // Only the clipped nape and temples peek out beneath the knit.
      const underRows = detail ? 9 : 4;
      const fades = [];
      const under = rings(underRows, detail ? 48 : 16, (row, a) => {
        const { point } = surface('buzz', a, 0.47*row/(underRows - 1));
        fades.push(clippedRoots('buzz', a, point[1]));
        return point;
      });
      addFade(under, fades);
      add(under, 'hair');
    }
    return pieces;
  }
  return Object.fromEntries(Object.keys(volume).map(style => [style, [haircut(style, true), haircut(style, false)]]));
}
