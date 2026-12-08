// The Boston Landmarks Commission recorded 39 horizontal tubes, 18 nested
// triangles and a 28-second sequence. Both sides of the sign run in sync.
import * as THREE from 'three';

const SIZE = 512;
const tip = [256, 9], left = [53, 357], right = [459, 357], hub = [256, 241];
export const citgoTrimark = [tip, left, right, hub].map(([x, y]) => [x / SIZE, 1 - y / SIZE]);

// The installed channel letters have flat-sided bowls and a short, blunt G.
const word = new Path2D(
  'M143 390 Q132 383 111 383 H99 C71 383 56 400 56 425 V436 C56 459 71 475 99 475 H112 Q132 475 143 468 V448 Q131 456 113 456 H102 Q77 456 77 432 V426 Q77 402 102 402 H113 Q132 402 143 411 Z ' +
  'M157 384 H180 V474 H157 Z M193 384 H266 V404 H241 V474 H218 V404 H193 Z ' +
  'M348 390 Q335 383 317 383 H311 C285 383 268 399 268 425 V436 C268 461 285 475 311 475 H320 Q340 475 360 464 V423 H317 V441 H339 V451 Q332 456 319 456 H314 Q290 456 290 433 V426 Q290 402 315 402 H320 Q336 402 348 410 Z ' +
  'M412 383 C385 383 370 398 370 423 V437 C370 461 385 475 412 475 H418 C444 475 459 461 459 437 V423 C459 398 444 383 418 383 Z ' +
  'M413 403 H417 Q437 403 437 425 V436 Q437 455 417 455 H413 Q392 455 392 436 V425 Q392 403 413 403 Z'
);

function texture(canvas, colorSpace) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = colorSpace;
  map.anisotropy = 4;
  return map;
}

function artwork(ledMask) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE * 2;
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  g.beginPath();
  g.roundRect(1, 1, SIZE - 2, SIZE - 2, 31);
  g.clip();
  g.fillStyle = ledMask ? '#000' : '#e2e4df';
  g.fillRect(0, 0, SIZE, SIZE);

  // Each colour channel in the LED texture addresses one physical circuit.
  // Texture mipmaps average the thin tubes into stable colour across the river.
  for (let row = 0; row < 39; row++) {
    const y = (row + 0.5) * SIZE / 39;
    g.fillStyle = ledMask ? '#500000' : '#bfc1be';
    g.fillRect(0, y - 2.3, SIZE, 4.6);
    g.fillStyle = ledMask ? '#ff0000' : '#eeefed';
    g.fillRect(0, y - 1.1, SIZE, 2.2);
  }
  g.beginPath();
  g.roundRect(3.5, 3.5, SIZE - 7, SIZE - 7, 29);
  g.lineWidth = 2.0;
  g.strokeStyle = ledMask ? '#ff0000' : '#c4c8c7';
  g.stroke();

  const corners = [tip, left, right];
  const facets = ['#ee7027', '#db2634', '#ad2132'];
  for (let side = 0; side < 3; side++) {
    const a = corners[side], b = corners[(side + 1) % 3];
    g.beginPath();
    g.moveTo(...a); g.lineTo(...b); g.lineTo(...hub); g.closePath();
    g.fillStyle = ledMask ? '#000' : facets[side];
    g.fill();
    for (let loop = 0; loop < 18; loop++) {
      const s = (loop + 0.6) / 18;
      g.beginPath();
      g.moveTo(hub[0] + (a[0] - hub[0]) * s, hub[1] + (a[1] - hub[1]) * s);
      g.lineTo(hub[0] + (b[0] - hub[0]) * s, hub[1] + (b[1] - hub[1]) * s);
      g.lineWidth = ledMask ? 2.5 : 1.6;
      g.strokeStyle = ledMask ? '#00ff00' : 'rgba(255,215,182,0.35)';
      g.stroke();
    }
  }
  g.fillStyle = ledMask ? '#000' : '#123b7b';
  g.fill(word, 'evenodd');
  g.save(); g.clip(word, 'evenodd');
  g.fillStyle = ledMask ? '#0000ff' : '#6c89ac';
  for (let x = 55; x <= 460; x += 4.7) g.fillRect(x, 380, 1.9, 98);
  // The T crossbar has horizontal tubes.
  g.fillStyle = ledMask ? '#000' : '#123b7b';
  g.fillRect(193, 384, 73, 20);
  g.fillStyle = ledMask ? '#0000ff' : '#6c89ac';
  for (let y = 386; y < 404; y += 3.8) g.fillRect(194, y, 71, 1.7);
  g.restore();
  return texture(canvas, ledMask ? THREE.NoColorSpace : THREE.SRGBColorSpace);
}

function kenmoreBadge() {
  const canvas = document.createElement('canvas');
  canvas.width = 384; canvas.height = 64;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f4e4c5';
  g.beginPath(); g.roundRect(0, 0, 384, 64, 10); g.fill();
  g.fillStyle = '#242c3d'; g.font = 'bold 42px Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Kenmore Square', 192, 34, 362);
  const map = texture(canvas, THREE.SRGBColorSpace);
  return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffedd7, emissiveIntensity: 0, alphaTest: .45, roughness: .76 });
}

export function createCitgoFace() {
  const material = new THREE.MeshStandardMaterial({
    map: artwork(false), emissiveMap: artwork(true), emissive: 0xffffff,
    alphaTest: .45, roughness: .72, metalness: .05,
  });
  const badgeMaterial = kenmoreBadge();
  const cycle = { value: new THREE.Vector4(1, 1, 1, 0) };
  material.onBeforeCompile = shader => {
    shader.uniforms.signCycle = cycle;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 signCycle;')
      .replace('#include <emissivemap_fragment>', `
        vec3 tubes = texture2D(emissiveMap, vEmissiveMapUv).rgb;
        vec2 p = vec2(vEmissiveMapUv.x, 1.0 - vEmissiveMapUv.y) * 512.;
        float topWeight = (357. - p.y) / 348.;
        float rightWeight = (p.x - 53.) / 406. - topWeight * 0.5;
        float leftWeight = 1. - topWeight - rightWeight;
        float nearest = min(min(topWeight, rightWeight), leftWeight);
        float ring = clamp(1. - 3. * nearest, 0., 1.);
        vec3 trimark = nearest == rightWeight ? vec3(1.75, .25, .022)
                     : nearest == topWeight ? vec3(1.20, .032, .052) : vec3(.69, .011, .068);
        // Keep the perimeter tube lit independently of the background rows.
        vec2 corner = max(abs(p - 256.) - 223.5, 0.);
        float rim = smoothstep(26.5, 28.0, length(corner));
        float rowEdge = max(fwidth(p.y) * .5, .6);
        float rows = 1. - smoothstep(signCycle.x * 512. - rowEdge, signCycle.x * 512. + rowEdge, p.y);
        float ringEdge = max(fwidth(ring) * .5, .006);
        float rings = 1. - smoothstep(signCycle.y - ringEdge, signCycle.y + ringEdge, ring);
        vec3 white = vec3(.95, 1.30, 1.79) * tubes.r * max(rows, rim);
        vec3 blue = vec3(.025, .14, 1.65) * tubes.b;
        totalEmissiveRadiance = signCycle.w * (blue + signCycle.z * (white + trimark * tubes.g * rings));`);
  };
  function update(seconds, nightLevel) {
    const t = seconds % 28, smooth = THREE.MathUtils.smoothstep;
    const rows = 1 - smooth(t, 2.0, 7.4) + smooth(t, 8.0, 13.4);
    const rings = 1 - smooth(t, 14.3, 18.8) + smooth(t, 19.2, 23.7);
    const flashes = 1 - smooth(t, 24.8, 25.0) + smooth(t, 25.4, 25.6)
                      - smooth(t, 26.25, 26.45) + smooth(t, 26.85, 27.05);
    cycle.value.set(Math.round(rows * 39) / 39, Math.round(rings * 18) / 18, flashes, nightLevel);
    badgeMaterial.emissiveIntensity = nightLevel * .8;
  }
  return { material, badgeMaterial, update };
}
