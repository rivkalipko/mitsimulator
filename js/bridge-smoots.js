// Hand-painted Smoot stations. The two footways face their respective railings.
// Letter arrangements follow photographs of 69, 100, 150, the halfway mark
// and both ends. MIT Admissions' "Repainting the Smoots" documents the colors.
import * as THREE from 'three';

const MEASURE = 364.4;
const paint = ['#428e44', '#e7c33d', '#8061a7'].map(color => new THREE.Color(color));
const noise = seed => { const n = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return n - Math.floor(n); };

// Single-brush letterforms, on a 100-unit square. A label can mix widths,
// angles and colors without a separate texture or draw call for each letter.
const strokes = {
  '0': 'M48 11 C17 5 12 34 15 61 C17 83 26 92 51 90 C79 89 88 64 82 39 Q76 10 48 11',
  '1': 'M27 28 L51 10 50 89 M26 89 L76 89',
  '2': 'M15 30 Q23 4 55 11 Q88 13 78 39 Q72 54 16 89 L85 88',
  '3': 'M18 17 Q54 4 72 19 Q91 42 46 49 Q84 47 84 71 Q80 100 16 86',
  '4': 'M64 89 L65 11 14 62 87 63',
  '5': 'M78 12 L24 13 19 47 Q64 35 79 60 Q89 96 18 87',
  '6': 'M73 12 Q42 4 22 44 Q3 83 40 90 Q82 98 83 64 Q83 37 50 43 Q29 45 19 61',
  '7': 'M14 14 L86 12 Q57 47 39 89',
  '8': 'M47 49 C17 39 13 16 39 11 C80 0 91 32 59 46 L39 53 C5 69 18 94 48 90 C90 93 98 61 47 49',
  '9': 'M78 43 C65 64 24 63 16 40 C9 6 56 3 74 18 Q97 42 42 89',
  A:'M11 88 L46 11 86 89 M25 61 L70 59', E:'M81 12 L18 12 17 87 84 88 M19 49 L65 48',
  F:'M19 89 L20 13 84 12 M20 49 L68 48', H:'M16 12 L18 88 M81 10 L82 88 M17 48 L80 49',
  I:'M19 12 L82 12 M50 14 L49 86 M19 89 L79 89', L:'M19 11 L20 88 84 88',
  M:'M12 89 L14 12 48 56 84 10 87 88', N:'M14 89 L16 13 84 87 84 12',
  O:'M45 10 C16 10 9 36 14 65 C20 98 77 101 86 64 C91 33 80 8 45 10',
  R:'M18 90 L18 11 Q80 5 80 30 Q79 52 22 52 M49 52 L86 89',
  S:'M81 18 Q45 0 21 20 Q0 45 50 51 Q94 60 80 79 Q60 100 17 83',
  T:'M9 13 L89 12 M49 14 L51 88', V:'M11 12 L45 89 86 12',
  W:'M9 11 L25 89 49 41 69 88 91 13', Y:'M9 11 L48 52 88 12 M49 51 L49 90',
  '+':'M11 49 L87 50 M48 12 L49 85', '±':'M11 39 L87 39 M50 10 L50 67 M11 87 L84 86',
  '.':'M31 83 Q48 88 68 84', '|':'M47 13 L51 87',
  '→':'M8 49 L87 48 M58 15 L89 48 60 82', '←':'M91 50 L12 49 M40 15 L10 49 40 84',
};

function brushAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const tiles = {};
  Object.entries(strokes).forEach(([letter, path], i) => {
    const x = (i % 8) * 64, y = Math.floor(i / 8) * 64;
    tiles[letter] = [x / 512, 1 - (y + 64) / 256, (x + 64) / 512, 1 - y / 256];
    ctx.save();
    ctx.translate(x + 3, y + 3);
    ctx.scale(.58, .58);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = letter === '|' ? 22 : 19;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const outline = new Path2D(path);
    ctx.save();
    ctx.globalAlpha = .19;
    ctx.translate(2.5, -2);
    ctx.stroke(outline);
    ctx.restore();
    ctx.stroke(outline);
    ctx.restore();
  });
  // Grain and flecks in the brush leave small pieces of concrete showing.
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let state = 11791;
  for (let i = 3; i < pixels.data.length; i += 4) {
    if (!pixels.data[i]) continue;
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    const grit = state / 4294967296;
    pixels.data[i] *= grit < .025 ? .16 : .79 + .21 * grit;
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { tiles, texture };
}

const widthFor = char => char === ' ' ? .43 : char === '.' ? .32 : char === 'I' || char === '1' ? .64 : .88;

export function buildSmootMarkings(bridge, walk) {
  const { tiles, texture } = brushAtlas();
  const positions = [], colors = [], uvs = [], indices = [];
  const { ax, az, ux, uz, px, pz, L } = bridge;
  const outer = walk.distance + walk.width / 2 - .23;

  function glyph(letter, along, inset, width, height, side, seed, color) {
    const [u0, v0, u1, v1] = tiles[letter];
    const first = positions.length / 3;
    const slant = (noise(seed + 4) - .5) * .13;
    const tilt = (noise(seed + 12) - .5) * .08;
    for (const [sx, sy] of [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]]) {
      const t = along - side * (sx * width + sy * height * slant);
      const r = side * (outer - inset - sy * height - sx * width * tilt);
      positions.push(ax + t * ux + r * px, walk.top + bridge.riseAt(t) + .006, az + t * uz + r * pz);
      colors.push(color.r, color.g, color.b);
    }
    uvs.push(u0,v0, u1,v0, u1,v1, u0,v1);
    indices.push(first,first+1,first+2, first,first+2,first+3);
  }

  function row(text, station, inset, size, side, seed, colorAt) {
    const widths = Array.from(text, (char, i) => size * widthFor(char) * (.93 + .14 * noise(seed+i)));
    const lineWidth = widths.reduce((sum, w) => sum + w, 0);
    // End inscriptions extend inward along the concrete landing.
    const center = THREE.MathUtils.clamp(station, lineWidth / 2 + .05, L - lineWidth / 2 - .05);
    let x = -lineWidth / 2;
    [...text].forEach((char, i) => {
      const width = widths[i];
      if (char !== ' ') glyph(char, center - side * (x + width / 2), inset + (noise(seed+i+21)-.5)*size*.11,
        width, size * (.94 + .12 * noise(seed+i+53)), side, seed+i, paint[colorAt(i)]);
      x += width;
    });
  }

  for (const side of [-1, 1]) {
    for (let n = 0; n <= 364; n++) {
      const t = n * L / MEASURE, seed = n * 19 + side * 6;
      const base = n === 150 ? 1 : n === 100 ? 0 : Math.floor(noise(seed) * 3);
      const numbered = n > 0 && ((n % 10 === 0 && n !== 70) || n === 69);
      const dashSize = numbered ? .27 : .15 + noise(seed+29) * .07;
      const endMargin = .55 * dashSize;
      glyph('|', THREE.MathUtils.clamp(t, endMargin, L-endMargin), .16, dashSize, dashSize, side, seed, paint[base]);
      if (!numbered) continue;
      const variant = Math.floor(noise(seed + 8) * 4);
      const colorAt = i => variant === 0 ? base : (base + Math.floor(i / (variant === 1 ? 1 : 2))) % 3;
      const size = .35 + noise(seed+11)*.08;
      const numberColor = n === 150 || n === 100 ? () => base : n === 130 ? i => [2,1,2][i] : colorAt;
      const wordColor = n === 150 ? () => 1 : n === 100 ? i => [2,2,1,1,2,2][i]
        : n === 130 ? i => [1,2,0,0,2,1][i] : colorAt;
      row(String(n), t, .59, size, side, seed, numberColor);
      row(n === 69 ? 'HEAVEN' : 'SMOOTS', t, .62+size, size, side, seed+33, wordColor);
    }
    const towardMIT = side < 0 ? '→' : '←';
    const middle = L / 2;
    glyph('|', middle, .20, .29, .29, side, 73, paint[1]);
    row('HALFWAY', middle, .53, .40, side, 76, i => i < 2 || i >= 4 ? 0 : 1);
    row(side < 0 ? 'TO HELL →' : '← TO HELL', middle, .98, .40, side, 83, i => i < 2 ? 1 : 2);
    row('TO M.I.T. ' + towardMIT, 0, .43, .34, side, 91, i => i % 2);
    row('364.4 SMOOTS', 0, .80, .34, side, 93, i => (i + 1) % 2);
    row('+ 1 EAR', 0, 1.17, .34, side, 97, i => i % 2);
    glyph('|', L-.16, .18, .29, .30, side, 101, paint[0]);
    row('364.4 SMOOTS', L, .59, .38, side, 105, i => i < 3 ? 0 : i === 4 ? 2 : 1);
    row('±1 EAR', L, 1.01, .36, side, 111, () => 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, transparent: true,
    depthWrite: false, roughness: .96, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Harvard Bridge painted Smoot scale';
  mesh.receiveShadow = true;
  return mesh;
}
