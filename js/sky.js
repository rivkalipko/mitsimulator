// Sky (Preetham scattering + procedural clouds + stars + moon), sun/moon light with stable
// shadows, fog, environment lighting, snow, and a simulated Cambridge clock + weather.
import * as THREE from 'three';
import { dailyWeatherKind, makeRainField, rainCount, stepRain } from './rain.js';

const D2R = Math.PI / 180;
const LAT = 42.36, LON = -71.09;

export function cambridgeNow() {
  const d = new Date();
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour12: false, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', timeZoneName: 'short' }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  const y = +get('year'), m = +get('month'), day = +get('day');
  let h = +get('hour'); if (h === 24) h = 0;
  const minutes = h * 60 + +get('minute') + +get('second') / 60;
  const dst = (get('timeZoneName') || '').includes('DT');
  const doy = Math.floor((Date.UTC(y, m - 1, day) - Date.UTC(y, 0, 0)) / 864e5);
  return { y, m, day, minutes, dst, doy };
}
export function seasonFor(month) {
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'fall';
}
const NORMALS = [[23, 37], [25, 40], [31, 46], [41, 57], [50, 67], [60, 77], [66, 82], [65, 81], [58, 73], [47, 62], [38, 52], [29, 42]];
export function weatherFor(now) {
  let s = now.y * 372 + now.m * 31 + now.day; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  rnd(); rnd();
  const [lo, hi] = NORMALS[now.m - 1];
  const offset = (rnd() - 0.5) * 12;
  const r = rnd();
  const cold = hi + offset < 40;
  const kind = dailyWeatherKind(now.m, r, cold);
  return { kind, lo: lo + offset, hi: hi + offset };
}
export function tempAt(w, minutes) {
  const phase = ((minutes / 60 - 15) / 24) * Math.PI * 2;
  return Math.round((w.lo + w.hi) / 2 + (w.hi - w.lo) / 2 * Math.cos(phase));
}
export function sunPosition(minutes, doy, dst) {
  const lat = LAT * D2R;
  const decl = -23.44 * D2R * Math.cos((2 * Math.PI / 365) * (doy + 10));
  const B = (2 * Math.PI / 364) * (doy - 81);
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const solar = minutes / 60 - (dst ? 1 : 0) + (LON + 75) / 15 + eot / 60;
  const H = (solar - 12) * 15 * D2R;
  const sinE = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const e = Math.asin(sinE);
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
  const ce = Math.cos(e);
  return { dir: new THREE.Vector3(-Math.sin(az) * ce, sinE, Math.cos(az) * ce), elev: e / D2R };
}

// Low-precision lunar orbit (mean elements + principal perturbations). This is a
// visual approximation, not an almanac: it keeps the Moon's direction and phase
// tied to the selected Cambridge date/time instead of placing a full Moon
// opposite the sun every night.
export function moonPosition(minutes, now) {
  const jd = Date.UTC(now.y, now.m - 1, now.day) / 864e5 + 2440587.5
    + (minutes / 60 + (now.dst ? 4 : 5)) / 24;
  const d = jd - 2451545.0;
  const rad = a => (a % 360) * D2R;
  const L = rad(218.316 + 13.176396 * d), M = rad(134.963 + 13.064993 * d);
  const F = rad(93.272 + 13.229350 * d), D = rad(297.850 + 12.190749 * d);
  const S = rad(357.529 + 0.98560028 * d);
  const lon = L + D2R * (6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M)
    + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * M) - 0.186 * Math.sin(S));
  const b = D2R * (5.128 * Math.sin(F) + 0.280 * Math.sin(M + F)
    + 0.277 * Math.sin(M - F) + 0.173 * Math.sin(2 * D - F));
  const ob = 23.439 * D2R;
  const xe = Math.cos(b) * Math.cos(lon);
  const ye = Math.cos(b) * Math.sin(lon) * Math.cos(ob) - Math.sin(b) * Math.sin(ob);
  const ze = Math.cos(b) * Math.sin(lon) * Math.sin(ob) + Math.sin(b) * Math.cos(ob);
  const ra = Math.atan2(ye, xe), dec = Math.asin(Math.max(-1, Math.min(1, ze)));
  const H = rad(280.46061837 + 360.98564736629 * d + LON) - ra, lat = LAT * D2R;
  return new THREE.Vector3(
    -Math.cos(dec) * Math.sin(H),
    Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H),
    Math.sin(lat) * Math.cos(dec) * Math.cos(H) - Math.cos(lat) * Math.sin(dec)
  ).normalize();
}

const CLOUD = { Clear: 0.16, 'Partly cloudy': 0.42, Overcast: 0.86, 'Light snow': 0.92, 'Light rain': 0.94 };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const SKY_VERT = /* glsl */`
uniform vec3 sunDir; uniform float rayleigh; uniform float turbidity; uniform float mieCoefficient;
varying vec3 vDir; varying vec3 vBetaR; varying vec3 vBetaM; varying float vSunE;
const float e = 2.718281828459045; const float pi = 3.141592653589793;
const vec3 totalRayleigh = vec3(5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5);
const vec3 MieConst = vec3(1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14);
const float cutoffAngle = 1.6110731556870734; const float steepness = 1.5; const float EE = 1000.0;
float sunIntensity(float c) { c = clamp(c, -1.0, 1.0); return EE * max(0.0, 1.0 - pow(e, -((cutoffAngle - acos(c)) / steepness))); }
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p;
  vSunE = sunIntensity(sunDir.y);
  vBetaR = totalRayleigh * rayleigh;
  vBetaM = 0.434 * (0.2 * turbidity) * 10E-18 * MieConst * mieCoefficient;
}`;

const SKY_FRAG = /* glsl */`
uniform vec3 sunDir; uniform vec3 moonDir; uniform float moonPhase; uniform float mieDirectionalG; uniform float skyGain;
uniform float night; uniform float twilight; uniform float coverage; uniform float cloudTime; uniform vec3 cloudLit; uniform vec3 cloudShade;
uniform vec3 fogColor; uniform vec3 nightTop; uniform vec3 nightHorizon; uniform vec3 cityGlow; uniform float sunVisible; uniform float starAmt;
varying vec3 vDir; varying vec3 vBetaR; varying vec3 vBetaM; varying float vSunE;
const float pi = 3.141592653589793;
float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 6; i++) { v += a * noise(p); p = m * p; a *= 0.5; } return v; }
void main() {
  vec3 d = normalize(vDir);
  float up = d.y;
  // --- Preetham daylight
  float zenithAngle = acos(max(0.0, up));
  float inv = 1.0 / (cos(zenithAngle) + 0.15 * pow(93.885 - ((zenithAngle * 180.0) / pi), -1.253));
  vec3 Fex = exp(-(vBetaR * 8.4E3 * inv + vBetaM * 1.25E3 * inv));
  float cosTheta = dot(d, sunDir);
  float rPhase = 0.05968310365946075 * (1.0 + pow(cosTheta * 0.5 + 0.5, 2.0));
  float g2 = mieDirectionalG * mieDirectionalG;
  float mPhase = 0.07957747154594767 * ((1.0 - g2) / pow(1.0 - 2.0 * mieDirectionalG * cosTheta + g2, 1.5));
  vec3 bt = (vBetaR * rPhase + vBetaM * mPhase) / (vBetaR + vBetaM);
  vec3 Lin = pow(vSunE * bt * (1.0 - Fex), vec3(1.5));
  Lin *= mix(vec3(1.0), pow(vSunE * bt * Fex, vec3(0.5)), clamp(pow(1.0 - sunDir.y, 5.0), 0.0, 1.0));
  vec3 L0 = vec3(0.1) * Fex;
  float sundisk = smoothstep(0.99995, 0.999975, cosTheta);
  L0 += (vSunE * 19000.0 * Fex) * sundisk * sunVisible;
  vec3 day = pow((Lin + L0) * 0.04 + vec3(0.0, 0.0003, 0.00075), vec3(1.0 / 2.4)) * skyGain;
  // --- night sky
  float hz = clamp(up, 0.0, 1.0);
  vec3 nsky = mix(nightHorizon, nightTop, pow(hz, 0.45));
  // Back Bay and downtown light up the low cloud deck over the Charles.
  float boston = max(0.0, dot(d.xz, vec2(0.60, 0.80)));
  vec3 amber = cityGlow * (0.20 + 0.80 * boston * boston) * (0.70 + coverage);
  nsky += amber * exp(-hz * 6.0);
  // Preetham loses the sun just below the horizon. Keep a blue vault
  // and a low warm band facing the sunset until the end of twilight.
  float sunward = max(0.0, dot(d.xz, sunDir.xz));
  float band = exp(-hz * 7.0);
  vec3 dusk = mix(vec3(0.042, 0.088, 0.204), vec3(0.26, 0.25, 0.31), band);
  dusk += vec3(0.94, 0.22, 0.035) * pow(sunward, 4.0) * band * (1.0 - 0.8 * coverage);
  vec3 col = mix(mix(day, dusk, twilight), nsky, night);
  // stars
  vec3 cell = floor(d * 240.0);
  float h = hash13(cell);
  if (h > 0.9955 && up > 0.0) {
    vec3 c = normalize(cell + 0.5 + (vec3(hash13(cell + 1.7), hash13(cell + 4.1), hash13(cell + 9.3)) - 0.5) * 0.7);
    float s = 1.0 - smoothstep(0.0, 0.0017, length(d - c));
    float tw = 0.7 + 0.3 * sin(cloudTime * 2.5 + h * 300.0);
    col += vec3(0.85, 0.9, 1.0) * s * (h - 0.9955) * 260.0 * tw * starAmt * smoothstep(0.05, 0.3, up);
  }
  // moon
  float md = dot(d, moonDir);
  float halo = pow(max(md, 0.0), 36.0);
  vec3 moonlight = vec3(0.76, 0.85, 1.0) * mix(0.3, 1.0, night) * (1.0 - coverage * 0.7)
    * smoothstep(-0.015, 0.035, moonDir.y) * (1.0 - smoothstep(0.96, 0.9995, dot(moonDir, sunDir)));
  col += moonlight * moonPhase * (0.070 * halo + 0.22 * halo * halo * halo * halo);
  if (md > 0.9999) {
    // Slightly enlarge the apparent lunar disk for visibility on small screens.
    vec3 offset = (d - md * moonDir) * 136.0;
    float r = length(offset);
    float disk = 1.0 - smoothstep(0.90, 1.05, r);
    vec3 normal = offset - moonDir * sqrt(max(0.0, 1.0 - r * r));
    float illumination = smoothstep(-0.03, 0.06, dot(normal, sunDir));
    float maria = noise((normal.xy + normal.yz) * 7.0);
    col += moonlight * disk * (0.025 + illumination * (1.8 - 0.6 * r * r - 0.65 * maria));
  }
  // --- clouds on a virtual plane
  if (up > 0.0) {
    vec2 p = d.xz / (up + 0.08) * 1.6 + vec2(cloudTime * 0.012, cloudTime * 0.004);
    float n = fbm(p);
    float thr = mix(0.78, 0.30, coverage);
    float dens = smoothstep(thr, thr + 0.3, n) * smoothstep(0.0, 0.18, up);
    vec2 toSun = normalize(mix(sunDir.xz, moonDir.xz, night) + 1e-4) * 0.09;
    float n2 = fbm(p + toSun);
    float lit = clamp(0.62 + (n - n2) * 4.0, 0.0, 1.0);
    vec3 cc = mix(cloudShade, cloudLit, lit);
    cc += cloudLit * pow(max(cosTheta, 0.0), 10.0) * (1.0 - dens) * 0.8 * sunVisible;
    cc += amber * night * (0.50 + 0.50 * lit) * exp(-hz * 2.0);
    cc += moonlight * moonPhase * halo * (0.03 + 0.37 * (1.0 - dens));
    col = mix(col, cc, dens * mix(0.92, 0.98, coverage));
    col = mix(col, cloudShade * 1.05, coverage * coverage * 0.55 * smoothstep(0.0, 0.3, up));
  }
  // horizon blends into fog
  col = mix(fogColor, col, smoothstep(-0.03, 0.16, up));
  gl_FragColor = vec4(col, 1.0);
}`;

// JS port of the daylight model, used to pick fog and light colors that match the sky.
const TR = [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5];
const MC = [1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14];
function preetham(dir, sun, P, out) {
  const sunE = 1000 * Math.max(0, 1 - Math.exp(-((1.6110731556870734 - Math.acos(Math.max(-1, Math.min(1, sun.y)))) / 1.5)));
  const za = Math.acos(Math.max(0, dir.y));
  const inv = 1 / (Math.cos(za) + 0.15 * Math.pow(93.885 - za * 180 / Math.PI, -1.253));
  const cosT = dir.x * sun.x + dir.y * sun.y + dir.z * sun.z;
  const rP = 0.05968310365946075 * (1 + Math.pow(cosT * 0.5 + 0.5, 2));
  const g = P.mieG, g2 = g * g;
  const mP = 0.07957747154594767 * ((1 - g2) / Math.pow(1 - 2 * g * cosT + g2, 1.5));
  const k = Math.min(1, Math.max(0, Math.pow(1 - sun.y, 5)));
  for (let i = 0; i < 3; i++) {
    const bR = TR[i] * P.rayleigh, bM = 0.434 * (0.2 * P.turbidity) * 1e-17 * MC[i] * P.mie;
    const Fex = Math.exp(-(bR * 8.4e3 * inv + bM * 1.25e3 * inv));
    const bt = (bR * rP + bM * mP) / (bR + bM);
    let Lin = Math.pow(sunE * bt * (1 - Fex), 1.5);
    Lin *= (1 - k) + k * Math.pow(sunE * bt * Fex, 0.5);
    const v = (Lin + 0.1 * Fex) * 0.04 + [0, 0.0003, 0.00075][i];
    out[i] = Math.pow(v, 1 / 2.4) * P.gain;
  }
  return out;
}

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.P = { turbidity: 3.2, rayleigh: 1.6, mie: 0.0045, mieG: 0.82, gain: 0.56 };
    this.u = {
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonDir: { value: new THREE.Vector3(0, 1, 0) }, moonPhase: { value: 1 },
      rayleigh: { value: 1.6 }, turbidity: { value: 3 }, mieCoefficient: { value: 0.005 }, mieDirectionalG: { value: 0.82 }, skyGain: { value: 0.9 },
      night: { value: 0 }, twilight: { value: 0 }, coverage: { value: 0.3 }, cloudTime: { value: 0 }, cloudLit: { value: new THREE.Color() }, cloudShade: { value: new THREE.Color() },
      fogColor: { value: new THREE.Color() }, nightTop: { value: new THREE.Color('#0d1932') }, nightHorizon: { value: new THREE.Color('#314465') },
      cityGlow: { value: new THREE.Color('#39221b') }, sunVisible: { value: 1 }, starAmt: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(4500, 48, 24), mat);
    this.dome.renderOrder = -10; this.dome.frustumCulled = false;
    scene.add(this.dome);
    // lights
    this.hemi = new THREE.HemisphereLight(0xbfd4ea, 0x5d5a52, 0.4); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.autoUpdate = false;
    this.sun.shadow.needsUpdate = true;
    this.shadowHalf = 110;
    this.shadowAge = 0;
    this.shadowFocus = new THREE.Vector3();
    this.shadowDirection = new THREE.Vector3();
    this.shadowRight = new THREE.Vector3();
    this.shadowUp = new THREE.Vector3();
    this.shadowCenter = new THREE.Vector3();
    const sc = this.sun.shadow.camera; sc.near = 1; sc.far = 900;
    this.sun.shadow.bias = -0.00025; this.sun.shadow.normalBias = 0.35;
    scene.add(this.sun); scene.add(this.sun.target);
    scene.fog = new THREE.FogExp2(0xcccccc, 0.0006);
    // snow
    const sn = 4000; const sp = new Float32Array(sn * 3); this.snowSpeed = new Float32Array(sn);
    for (let i = 0; i < sn; i++) { sp[i * 3] = (Math.random() - 0.5) * 80; sp[i * 3 + 1] = Math.random() * 36; sp[i * 3 + 2] = (Math.random() - 0.5) * 80; this.snowSpeed[i] = 0.7 + Math.random() * 0.8; }
    const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const flake = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
    this.snow = new THREE.Points(sgeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, map: flake, transparent: true, opacity: 0.95, depthWrite: false }));
    this.snow.frustumCulled = false; this.snow.visible = false; this.snowReady = false; scene.add(this.snow);
    // Rain uses a fixed buffer and quality-dependent visible count. No texture,
    // material changes or particle work in dry weather.
    const rainField = makeRainField(rainCount('high'));
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainField.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.rainSpeeds = rainField.speeds;
    this.rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xb3c4d4, transparent: true, opacity: 0.40, depthWrite: false }));
    this.rain.frustumCulled = false; this.rain.visible = false; this.rainReady = false;
    this.setRainQuality('high'); scene.add(this.rain);
    this.raining = false;
    // lighting balance: more direct sun and less flat ambient fill than before, for depth and readable shadows
    this.tune = { sun: 1.08, amb: 0.87, exp: 1.0, env: 0.81 };
    this.cloud = 0; this.elev = 30; this.nightK = 0; this.cloudTime = Math.random() * 500;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene(); this.envDome = new THREE.Mesh(this.dome.geometry, mat); this.envScene.add(this.envDome);
    this.lastEnv = { elev: 999, cloud: -1 }; this.envRT = null;
    this._c = [0, 0, 0];
  }

  setRainQuality(quality) {
    this.rainN = rainCount(quality);
    this.rain.geometry.setDrawRange(0, this.rainN * 2);
  }

  setShadows(size, half = 110) {
    this.sun.castShadow = size > 0; this.shadowHalf = half;
    this.sun.shadow.needsUpdate = size > 0;
    const sc = this.sun.shadow.camera; sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.updateProjectionMatrix();
    if (size > 0) { this.sun.shadow.mapSize.set(size, size); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
  }

  update(minutes, now, weatherKind, snowMode, focus, camera, dt) {
    const { dir, elev } = sunPosition(minutes, now.doy, now.dst);
    this.elev = elev;
    const cloud = CLOUD[weatherKind] ?? 0.3; this.cloud = cloud;
    const u = this.u, P = this.P;
    this.cloudTime += dt * (1 + cloud);
    u.cloudTime.value = this.cloudTime;
    u.sunDir.value.copy(dir);
    const night = smooth(1, -10, elev); this.nightK = night;
    const twilight = smooth(1.5, -2, elev);
    u.twilight.value = twilight;
    const golden = smooth(18, 2, elev) * (1 - night);
    P.turbidity = 1.9 + golden * 2.2 + cloud * 1.6; P.rayleigh = 1.7 + golden * 1.1;
    u.turbidity.value = P.turbidity; u.rayleigh.value = P.rayleigh; u.mieCoefficient.value = P.mie; u.skyGain.value = P.gain;
    u.night.value = night; u.coverage.value = cloud; u.sunVisible.value = 1 - smooth(0.4, 0.95, cloud);
    u.starAmt.value = night * (1 - cloud * 0.95);
    const moon = moonPosition(minutes, now);
    const moonPhase = THREE.MathUtils.clamp((1 - moon.dot(dir)) / 2, 0, 1);
    u.moonDir.value.copy(moon); u.moonPhase.value = moonPhase;
    // sun color: warm and dim near the horizon
    const sunCol = new THREE.Color().setRGB(1, 0.55 + 0.42 * smooth(0, 25, elev), 0.3 + 0.62 * smooth(2, 35, elev));
    // clouds
    const litDay = new THREE.Color().copy(sunCol).lerp(new THREE.Color(1, 1, 1), 0.5).multiplyScalar(1.05 - cloud * 0.35);
    const litNight = new THREE.Color('#354461');
    u.cloudLit.value.copy(litDay).lerp(litNight, night);
    u.cloudShade.value.set('#8a919c').lerp(new THREE.Color('#6d7480'), cloud * 0.6).lerp(new THREE.Color('#1c2942'), night);
    u.cloudShade.value.lerp(new THREE.Color('#9a7c86'), golden * 0.5);
    // fog color = sky near the horizon, averaged around the compass
    const c = this._c; const acc = [0, 0, 0]; const v = new THREE.Vector3();
    for (let a = 0; a < 6; a++) { v.set(Math.cos(a), 0.06, Math.sin(a)).normalize(); preetham(v, dir, P, c); acc[0] += c[0] / 6; acc[1] += c[1] / 6; acc[2] += c[2] / 6; }
    const dayFog = new THREE.Color(acc[0], acc[1], acc[2]);
    dayFog.multiplyScalar(0.86).lerp(new THREE.Color('#9aa4ae'), cloud * 0.6);
    const nightFog = new THREE.Color('#324362').lerp(new THREE.Color('#524755'), cloud * 0.6);
    const fogC = dayFog.lerp(new THREE.Color('#a39098'), twilight).lerp(nightFog, night);
    u.fogColor.value.copy(fogC);
    this.scene.fog.color.copy(fogC);
    const snowing = weatherKind === 'Light snow';
    this.snowing = snowing;
    this.raining = weatherKind === 'Light rain';
    this.scene.fog.density = snowing ? 0.0038 : this.raining ? 0.0012 : 0.00037 + cloud * 0.00029 + night * 0.0001 + golden * 0.00012;
    // lights
    const day = smooth(-2.5, 6, elev);
    const zen = preetham(new THREE.Vector3(0, 1, 0), dir, P, [0, 0, 0]);
    if (elev > -2) {
      this.sun.color.copy(sunCol).lerp(new THREE.Color('#e9eef5'), cloud * 0.5);
      this.sun.intensity = (day * (3.1 - cloud * 2.0) * (0.75 + 0.25 * smooth(0, 20, elev)) + golden * 0.6) * this.tune.sun;
      // Fade out before changing direction so the shadows do not jump.
      this.sun.intensity *= smooth(-2, 0, elev);
      this.lightDir = dir;
    } else {
      this.sun.color.set('#aecaff'); this.sun.intensity = 0.72 * moonPhase * moonPhase
        * smooth(-0.015, 0.12, moon.y) * (1 - cloud * 0.75) * smooth(-2, -6, elev);
      this.lightDir = moon;
    }
    this.hemi.color.setRGB(zen[0], zen[1], zen[2]).lerp(new THREE.Color('#9fb0c8'), 0.4)
      .lerp(new THREE.Color('#a6b9db'), twilight).lerp(new THREE.Color('#7087ac'), night);
    this.hemi.groundColor.set('#5f5a50').lerp(new THREE.Color('#655554'), night);
    // Fill in the gap between direct sun and moonlight. The outdoor
    // contrast adjustment reaches its full strength before the sky goes dark.
    const fill = smooth(6, -2, elev) * (1.8 - 0.8 * smooth(-10, -35, elev));
    this.hemi.intensity = (0.45 + day * 0.3 + cloud * 0.45) * this.tune.amb + fill;
    this.adaptation = smooth(1, -2.5, elev);
    this.updateShadow(focus, dt);
    this.exposure = (0.86 + cloud * 0.12 + golden * 0.15) * this.tune.exp + night * 0.52;
    this.dome.position.copy(camera.position);
    // snow
    this.snow.visible = snowing;
    if (snowing) this.updateSnow(camera, dt); else this.snowReady = false;
    this.rain.visible = this.raining;
    if (this.raining) this.updateRain(camera, dt, night); else this.rainReady = false;
    // reflections / ambient light from the sky, refreshed when it changes noticeably
    if (Math.abs(elev - this.lastEnv.elev) > 1.2 || Math.abs(cloud - this.lastEnv.cloud) > 0.05) {
      this.lastEnv = { elev, cloud };
      this.envDome.position.set(0, 0, 0);
      const rt = this.pmrem.fromScene(this.envScene, 0.035, 1, 6000);
      if (this.envRT) this.envRT.dispose();
      this.envRT = rt; this.scene.environment = rt.texture;
    }
    return { elev, night, day, cloud, golden };
  }

  updateShadow(focus, dt) {
    const { lightDir, sun } = this;
    if (!sun.castShadow) {
      sun.target.position.copy(focus);
      sun.position.copy(focus).addScaledVector(lightDir, 450);
      sun.target.updateMatrixWorld();
      return;
    }
    // Refresh moving shadows about 30 times a second at steady frame rates.
    // Recenter immediately when traveling or changing the lighting or quality.
    this.shadowAge += dt;
    if (this.shadowAge < 1 / 32 && !sun.shadow.needsUpdate &&
        this.shadowFocus.distanceToSquared(focus) < 4 &&
        this.shadowDirection.dot(lightDir) > 0.9999) return;
    this.shadowAge = 0;
    this.shadowFocus.copy(focus);
    this.shadowDirection.copy(lightDir);

    // Snap the shadow camera to its texel grid so its edges remain stable.
    const texel = (this.shadowHalf * 2) / sun.shadow.mapSize.x;
    const right = this.shadowRight.set(Math.abs(lightDir.y) > 0.99 ? 1 : 0, Math.abs(lightDir.y) > 0.99 ? 0 : 1, 0).cross(lightDir).normalize();
    const up = this.shadowUp.crossVectors(lightDir, right).normalize();
    const x = Math.round(focus.dot(right) / texel) * texel, y = Math.round(focus.dot(up) / texel) * texel;
    const center = this.shadowCenter.copy(right).multiplyScalar(x).addScaledVector(up, y).addScaledVector(lightDir, focus.dot(lightDir));
    sun.position.copy(center).addScaledVector(lightDir, 450);
    sun.target.position.copy(center);
    sun.target.updateMatrixWorld();
    sun.shadow.needsUpdate = true;
  }

  updateRain(camera, dt, night) {
    const p = this.rain.position, c = camera.position;
    const x = c.x, y = c.y - 8, z = c.z;
    const dx = this.rainReady ? p.x - x : 0, dy = this.rainReady ? p.y - y : 0, dz = this.rainReady ? p.z - z : 0;
    p.set(x, y, z); this.rainReady = true;
    const attr = this.rain.geometry.attributes.position;
    stepRain(attr.array, this.rainSpeeds, this.rainN, dt, dx, dy, dz);
    attr.needsUpdate = true;
    this.rain.material.opacity = 0.40 - 0.20 * night;
  }

  updateSnow(camera, dt) {
    const pos = this.snow.position;
    const x = camera.position.x, y = camera.position.y - 14, z = camera.position.z;
    // Particle offsets counteract camera motion, so snow remains in world space
    // instead of jumping across grid cells or following the camera up stairs.
    const dx = this.snowReady ? pos.x - x : 0;
    const dy = this.snowReady ? pos.y - y : 0;
    const dz = this.snowReady ? pos.z - z : 0;
    pos.set(x, y, z); this.snowReady = true;
    const a = this.snow.geometry.attributes.position.array; const t = performance.now() * 0.001;
    const wrap = (v, min, size) => v - Math.floor((v - min) / size) * size;
    for (let i = 0; i < a.length; i += 3) {
      a[i] = wrap(a[i] + dx + Math.sin(t * 0.7 + i) * 0.3 * dt, -40, 80);
      a[i + 1] = wrap(a[i + 1] + dy - this.snowSpeed[i / 3] * dt, 0, 36);
      a[i + 2] = wrap(a[i + 2] + dz + Math.cos(t * 0.5 + i) * 0.2 * dt, -40, 80);
    }
    this.snow.geometry.attributes.position.needsUpdate = true;
  }
}
