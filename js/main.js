import { CORRIDOR_STOPS, corridorGuideStep, corridorStop, drawCorridorMap } from './corridor-map.mjs';
import { DEMOS, breakerDemoNear, demoReading, drawBreakerDemo } from './breaker-demo.mjs';
import { clearCameraNearPlane } from './camera-clearance.mjs';
import { activityBearingText, circuitMapStops, timedTravelLocked, smootRunState } from './activity-guide.mjs';
import { ratJournal, nearestRatClue } from './rat-journal.mjs';
import { createPhotoCapture } from './photo-capture.mjs';
import { PHOTO_STOPS, photoCount, photoAnchor, challengeFrame, stampPhoto } from './photo-challenge.mjs';
import { releaseMovementInput, releaseMovementPointer, keyboardLookAxes, lookVerticalDelta, bindTouchButton } from './movement-input.mjs';
import { resolveBikeCircuit, bikeCheckpointReached } from './bike-circuit.js';
import { chooseFoodDrop } from './food-drops.js';
import { walkingHeight } from './footpaths.js';
import { previewWalkingRoute } from './walking-route.mjs';
import { bindPanelTabs } from './panel-tabs.js';
import { bikeDrive, bikeRecovery, bikeWheelSpeed } from './bike-recovery.js';
import { startupRetryURL, clearStartupRetryURL } from './startup-retry.mjs';
import { prepareCambridgePaths, buildCampusEntries } from './campus-paths.js';
import { prepareBostonWestPaths, buildKenmoreStation } from './boston-west-paths.js';
import { prepareBostonEastPaths, buildHynesEntrance } from './boston-east-paths.js';
import { campusDirectory, mapLanding, mapSearch } from './campus-map.js';
import { landingDescription, waypointArrivalDescription } from './map-entry-guidance.js';
import { bindMapDiscovery } from './map-discovery.js';
import { createMapTripHistory, bindMapTrips } from './map-trips.js';
import { tourGuideRows, nearbyTourStop, groundTourVisit } from './tour-guide.js';
import { FIELD_STOPS, fieldCount, fieldPlace, fieldStatus, answerFieldStop } from './field-guide.mjs';
import { campusPassport, PASSPORT_TIMED } from './campus-passport.mjs';
import { streetLabelSegments, placeStreetLabels } from './street-map-labels.js';
import { bindMapKeyboard } from './map-keyboard.js';
import { createMapFocus } from './map-focus.js';
import { waypointBearing, waypointDistance } from './waypoint-bearing.js';
import { createDialoguePicker } from './dialogue.mjs';
import { nearbyShore, isShoreLand } from './shore-guide.js';
import { setClouds } from './cloudshadow.js';
import * as THREE from 'three';
import { World, WATER_Y, STEP, SMOOT, hash1 } from './world.js';
import { resolvePrecipitation } from './rain.js';
import { createHengePreview, advanceHengePreview, previewNow, HENGE_VIEW_X } from './mithenge-preview.mjs';
import { Sky, cambridgeNow, seasonFor, weatherFor, tempAt, sunPosition } from './sky.js';
import { leafSun } from './nature.js';
import { Birds, Squirrels } from './ambient.js';
import { buildPerson, disposePerson, animatePerson, buildBeaver, buildBike, Cyclists, Crowd, Geese, LINES, TIM_LINES, turn, LOOK_OPTIONS, buildHackProp } from './actors.js';
import { Flight } from './flight.js';
import { createPanelFocus } from './panel-focus.js';
import { Renderer } from './render.js';
import { Trees, GrassField, windTime } from './nature.js';
import { buildLandmarks, LANDMARK_REFS } from './landmarks.js';
import { Traffic, Boats } from './traffic.js';
import { campusLighting } from './campus-lighting.js';
import { setWindowTime } from './facade.js';
import { buildStreet } from './street.js';
import { Corridor, CORRIDOR_LEN } from './corridor.js';
import { lobby7Doorway } from './corridor-lobbies.js';
import { LOBBY10_INTERIOR_START, lobby10InteriorDoorNear, lobby10ExteriorDoorNear, lobby10ExteriorArrival } from './lobby10-passage.mjs';
import { Sound } from './audio.js';
import { sampleAmbient } from './ambient-audio.js';
import { buildSkyline } from './skyline.js';
import { buildCitgoSign } from './citgo-sign.js';
import { buildPrudentialEntrance, preparePrudentialEntrance, PRUDENTIAL_ENTRANCE_REF } from './prudential-entrance.js';
import { buildFiller } from './filler.js';
import { Rats } from './collectibles.js';
import { EastCampus } from './east-campus.js';
import { buildSiteFences } from './site-fences.js';
import { buildNorthCampusBuildings, prepareNorthCampusBuildings } from './north-campus-buildings.js';
import { buildWestCampusBuildings, WEST_CAMPUS_REFS } from './west-campus-buildings.js';
import { buildLindeMusic, lindeGarageCuts, prepareLindeMusic, registerLindeGaragePaving } from './linde-music.js';
import { buildComputingBuilding, prepareComputingBuilding } from './computing-building.js';
import { buildVassarBuildingSite } from './vassar-building-site.js';
import { buildNewHouse, prepareNewHouse } from './new-house.js';
import { omitDetachedCanopies, prepareCampusAuditGeometry } from './campus-audit-geometry.js';
import { WEST_BUILDING_AUDIT_REFS, buildWestBuildingAudit, prepareWestBuildingAudit } from './west-building-audit.js';
import { CENTRAL_AUDIT_REFS, buildCentralCampusAudit, prepareCentralCampusAudit } from './central-campus-audit.js';
import { EAST_BUILDING_AUDIT_REFS, buildEastBuildingAudit, prepareEastBuildingAudit } from './east-building-audit.js';
import { kendallTransitCuts } from './kendall-transit.js';
import { NORTH_BUILDING_AUDIT_REFS, buildNorthBuildingAudit, prepareNorthBuildingAudit } from './north-building-audit.js';
import { CENTRAL_FACADE_DETAILS_REFS, buildCentralFacadeDetails, prepareCentralFacadeDetails } from './central-facade-details.js';
import { buildStataBuilding, prepareStataBuilding } from './stata-audit.js';
import { COGENERATION_AUDIT_REFS, buildCogenerationAudit } from './cogeneration-audit.js';
import { CAMPUS_RIVER_DETAILS_REFS, buildCampusRiverDetails, prepareCampusRiverDetails } from './campus-river-details.js';
import { buildStataGarage, stataGarageGradeCuts } from './central-campus-grades.js';
import { buildComptonCourt, comptonCourtCuts, prepareComptonCourt, registerComptonCourtPaving } from './compton-court.js';
import { buildCampusBenches } from './campus-benches.js';
import { Harpoon, HARPOON_RANGE } from './harpoon.js';
import { swimmerRipples } from './swim-surface.js';
const sfx = new Sound();

const $ = (id) => document.getElementById(id);
function trackGame(event, details = {}) {
  window.gtag?.('event', event, { game_name: 'mit_simulator', ...details });
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const miniCanvas = $('minimap'), miniContext = miniCanvas.getContext('2d');
let minimapAt = -Infinity, minimapInside;

// ------------------------------------------------------------------ persistence (best effort)
const store = {
  get(k, d) { try { const v = localStorage.getItem('mitsim:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mitsim:' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
const FUN_DEFAULT = { doubleJump: false, glider: false, moon: false, speed: false, fastClimb: false };
const settings = Object.assign({ quality: 'high', time: 'live', nightBrightness: 1, snow: 'auto', rain: 'auto', northUp: false, fps: false, help: true, sens: 1, invertLookY: false, sound: true, volume: 0.6, season: 'auto' }, store.get('settings', {}));
// A failed initial high-quality frame can evict the GPU context. The
// one-retry URL flag is page-scoped, never a persisted preference.
const safeGraphics = new URLSearchParams(location.search).get('safe-graphics') === '1';
let fallbackOriginalQuality = safeGraphics ? settings.quality : null;
if (safeGraphics) settings.quality = 'low';
settings.fun = Object.assign({}, FUN_DEFAULT, settings.fun || {});
const look = Object.assign({ name: 'You', skin: '#e4b994', hoodie: '#a31f34', pants: '#2b3242', hair: '#3b2618', hairStyle: 'short', chest: '6-3', backpack: true, shoes: '#eeeeea' }, store.get('look', {}));
const progress = Object.assign({ best: {}, tour: {}, ach: {}, hacks: [], fieldGuide: {}, photoChallenge: {} }, store.get('progress', {}));
if (!progress.photoChallenge || typeof progress.photoChallenge !== 'object' || Array.isArray(progress.photoChallenge)) progress.photoChallenge = {};
if (!progress.fieldGuide || typeof progress.fieldGuide !== 'object' || Array.isArray(progress.fieldGuide)) progress.fieldGuide = {};
const saveSettings = () => store.set('settings', fallbackOriginalQuality === null ? settings : { ...settings, quality: fallbackOriginalQuality });
const saveProgress = () => store.set('progress', progress);

// ------------------------------------------------------------------ renderer
const canvas = $('gl');
let R3;
try {
  R3 = new Renderer(canvas);
} catch (e) {
  window.showSimulatorLoadError('WebGL is unavailable. Enable WebGL or try another browser.');
  throw e;
}
const renderer = R3.r;
// A phone/browser can evict a WebGL context when it's backgrounded or under
// memory pressure. World assets and post-processing targets are not reliably
// reusable after that, so stop rendering and offer a clean restart.
let graphicsLost = false;
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  // Initial graphics loss must reject normal boot so the startup fallback
  // can decide whether to retry. Never switch boot state prematurely.
  if (state === 'loading') return;
  graphicsLost = true;
  state = 'graphics-lost';
  sfx.setEnabled(false);
  canvas.inert = true;
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  $('title').hidden = true;
  $('loading').hidden = false;
  window.showSimulatorLoadError('The graphics context was lost. Reload the page to restart the simulator.');
});
const scene = new THREE.Scene();
const updateSwimSurface = swimmerRipples(scene, WATER_Y);
const harpoon = new Harpoon(scene);
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 7000);
camera.layers.enable(1); // layer 1 = small details: drawn on screen, skipped in reflections and shadows

let world, sky, lighting, crowd, person, tim, bike, now, weather, gameMinutes = 0, trees, grass, landmarks, traffic, cyclists, boats, street, rats, geese, birds, squirrels;
let westBuildings, lindeMusic, computingBuilding, eastBuildingAudit, citgoSign;
let state = 'loading';
let inside = false, corridor = null, exits = {};
let lobby7Passages = [];
const env = () => (inside ? corridor : world);
let time = 0;

function resize() {
  const w = innerWidth, h = innerHeight;
  R3.resize(); camera.aspect = w / h; camera.updateProjectionMatrix();
  const r = miniCanvas.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1);
  const width = Math.max(1, r.width * dpr | 0), height = Math.max(1, r.height * dpr | 0);
  if (miniCanvas.width !== width) miniCanvas.width = width;
  if (miniCanvas.height !== height) miniCanvas.height = height;
  minimapAt = -Infinity;
  if (!$('mapView').hidden) { resizeBigMap(); drawBigMap(); }
}
addEventListener('resize', resize);
function applyQuality() {
  const q = settings.quality;
  R3.setup(scene, camera, q);
  if (inside && corridor) R3.setScene(corridor.scene);
  sky?.setRainQuality(q);
  sky?.setShadows(q === 'high' ? 4096 : q === 'medium' ? 2048 : 0, q === 'high' ? 180 : 100);
  world?.setWaterQuality(q);
  if (grass) grass.mesh.visible = q === 'high';
  resize();
}

// ------------------------------------------------------------------ player state
let nightLevel = 0; const _v3a = new THREE.Vector3(), _c3a = new THREE.Color();
const player = { x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, heading: Math.PI, onGround: true, climbing: false, swimming: false, gliding: false, riding: false, jumps: 0, wall: null, wallT: -1, speed: 0, airT: 0, climbStartY: 0 };
const cam = { yaw: 0, pitch: -0.115, dist: 6.5, cur: 6.5, fp: false, followForward: false, lastLook: -10, presets: [6.5, 11, 3.6] };
let spawn = { x: 0, z: 0, heading: Math.PI }, killian = { x: 0, z: 0 }, axis = { x: 0.218, z: 0.976 };
let waypoint = null, corridorGuide = null;

// ------------------------------------------------------------------ boot
function setLoad(fraction, text) {
  const bar = $('loadProgress'), label = $('loadPercent');
  if (fraction === null) {
    bar.removeAttribute('value');
    label.textContent = '';
  } else {
    const percent = Math.max(bar.value, Math.round(clamp(fraction, 0, 1) * 100));
    bar.value = percent;
    label.textContent = `${percent}%`;
  }
  if (text) $('loadText').textContent = text;
}

const paintLoad = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

async function boot(hot) {
  setLoad(null, 'Downloading the campus map…');
  let data;
  try {
    const res = await fetch('campus.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const encoding = res.headers.get('content-encoding');
    // Fetch delivers decoded bytes, while a compressed Content-Length is the transfer size.
    const total = !encoding || encoding === 'identity' ? Number(res.headers.get('content-length')) : 0;
    if (res.body && total) {
      setLoad(0.07);
      const reader = res.body.getReader();
      const chunks = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        got += value.length;
        setLoad(0.07 + 0.36 * Math.min(got / total, 1));
      }
      const buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
      data = JSON.parse(new TextDecoder().decode(buf));
    } else data = await res.json();
  } catch (e) {
    console.error('Could not load campus map', e);
    window.showSimulatorLoadError('Could not download the campus map. Check your connection and reload.');
    return;
  }
  setLoad(0.44, 'Preparing the campus map…');
  await paintLoad();
  now = cambridgeNow(); weather = weatherFor(now);
  gameMinutes = startMinutes();
  const season = settings.season && settings.season !== 'auto' ? settings.season : seasonFor(now.m);
  prepareCampusAuditGeometry(data);
  prepareWestBuildingAudit(data);
  prepareCentralCampusAudit(data);
  prepareEastBuildingAudit(data);
  prepareNorthBuildingAudit(data);
  prepareNorthCampusBuildings(data);
  prepareLindeMusic(data);
  prepareComputingBuilding(data);
  prepareNewHouse(data);
  prepareCentralFacadeDetails(data);
  prepareStataBuilding(data);
  prepareCampusRiverDetails(data);
  preparePrudentialEntrance(data);
  prepareComptonCourt(data);
  prepareCambridgePaths(data);
  prepareBostonEastPaths(data);
  prepareBostonWestPaths(data);
  omitDetachedCanopies(data);
  const site = new EastCampus();
  registerComptonCourtPaving(site);
  registerLindeGaragePaving(site);
  world = new World(data, scene, { season, quality: settings.quality,
    hideRefs: [
      ...LANDMARK_REFS, ...WEST_CAMPUS_REFS, ...WEST_BUILDING_AUDIT_REFS, ...CENTRAL_AUDIT_REFS,
      ...EAST_BUILDING_AUDIT_REFS, ...NORTH_BUILDING_AUDIT_REFS, ...CENTRAL_FACADE_DETAILS_REFS, ...COGENERATION_AUDIT_REFS,
      ...CAMPUS_RIVER_DETAILS_REFS, PRUDENTIAL_ENTRANCE_REF,
      'N4', '32', '45', '46', 'W18', 'W70', 'Kenmore',
    ], site, terrainCuts: [...stataGarageGradeCuts, ...kendallTransitCuts, ...comptonCourtCuts, ...lindeGarageCuts] });
  await world.build(setLoad);
  setLoad(0.9, 'Planting trees…');
  await paintLoad();
  trees = new Trees(scene, world, season, settings.quality);
  grass = new GrassField(scene, world, season);
  try { await Promise.race([document.fonts.load('600 64px Cinzel'), new Promise((r) => setTimeout(r, 2500))]); } catch { /* fallback serif */ }
  setLoad(0.93, 'Building campus landmarks…');
  await paintLoad();
  landmarks = buildLandmarks(scene, world);
  lobby7Passages = (landmarks.lobby7?.doors || []).map((street, i) => ({
    street,
    lobby: { x: lobby7Doorway.x, z: lobby7Doorway.centers[lobby7Doorway.centers.length - 1 - i],
      ux: 1, uz: 0, floor: 0, width: lobby7Doorway.width },
  }));
  buildNorthCampusBuildings(world);
  computingBuilding = buildComputingBuilding(world);
  buildVassarBuildingSite(world);
  buildNewHouse(world);
  buildWestBuildingAudit(world);
  buildCentralCampusAudit(world);
  buildCentralFacadeDetails(world);
  buildStataBuilding(world);
  buildStataGarage(world);
  buildComptonCourt(world);
  buildCogenerationAudit(world);
  buildCampusRiverDetails(world);
  eastBuildingAudit = buildEastBuildingAudit(world);
  buildNorthBuildingAudit(world);
  westBuildings = buildWestCampusBuildings(scene, world);
  lindeMusic = buildLindeMusic(world);
  world.fences = buildSiteFences(scene, world);
  buildCampusBenches(scene, world);
  street = buildStreet(scene, world);
  buildSkyline(scene, world);
  citgoSign = buildCitgoSign(scene, world);
  buildPrudentialEntrance(world);
  buildCampusEntries(world);
  buildKenmoreStation(world);
  buildHynesEntrance(world);
  buildFiller(scene, world);
  rats = new Rats(scene, world, progress);
  setLoad(0.96, 'Getting the campus ready…');
  await paintLoad();
  sky = new Sky(scene, renderer);
  await R3.prepareEffects();
  applyQuality();
  crowd = new Crowd(scene, world, 96);
  traffic = new Traffic(scene, world, 90);
  for (const [name, positions] of world.site.parked) traffic.addParked(positions, name);
  cyclists = new Cyclists(scene, traffic, 16);
  boats = new Boats(scene, world);
  $('statB').textContent = data.B.length.toLocaleString(); $('statT').textContent = (world.drawnTrees.length / 2).toLocaleString();

  // landmarks
  const gd = world.greatDome || { cx: 10, cz: -15, top: 51, R: 6 };
  if (landmarks.axis) axis = landmarks.axis;
  killian = landmarks.court ? { x: landmarks.court.x, z: landmarks.court.z } : { x: gd.cx + axis.x * 88, z: gd.cz + axis.z * 88 };
  const open = findOpenSpot(killian.x, killian.z); killian = open;
  spawn = { x: killian.x, z: killian.z, heading: Math.atan2(gd.cx - killian.x, gd.cz - killian.z) };
  setupActivities();
  { // chatting groups and geese
    const px = -axis.z, pz = axis.x, spots = [];
    const tryAdd = (x, z) => { const s = findOpenSpot(x, z); if (world.isLand(s.x, s.z) && !world.solidAt(s.x, 0.5, s.z)) spots.push(s); };
    tryAdd(killian.x + px * 18, killian.z + pz * 18); tryAdd(killian.x - px * 22 + axis.x * 20, killian.z - pz * 22 + axis.z * 20);
    const w16 = world.byRef.get('W16'), w20 = world.byRef.get('W20'), s32 = world.byRef.get('32'), g54 = world.byRef.get('54');
    if (w16 && w20) tryAdd((w16.cx + w20.cx) / 2, (w16.cz + w20.cz) / 2);
    if (s32) tryAdd(s32.cx + 5, s32.cz + 48);
    if (g54) tryAdd(g54.cx + 18, g54.cz + 40);
    crowd.addGroups(spots);
    crowd.addSitters(world.benches, 18);
    const gs = [];
    for (let t = 0; t < 600 && gs.length < 2; t++) {
      const x = -650 + Math.random() * 1100, z = Math.random() * 500;
      if (world.typeAt(x, z) === 3 && world.typeAt(x, z + 28) === 1 && !world.isBoston(x, z) && gs.every((g) => Math.hypot(g.x - x, g.z - z) > 200)) gs.push({ x, z });
    }
    geese = new Geese(scene, world, gs);
    birds = new Birds(scene, 4, 11); squirrels = new Squirrels(scene, world, 22);
    // sky reflections/ambient from the environment map, scaled to the lighting balance
    { const seen = new Set(); scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && !seen.has(m)) { seen.add(m); m.envMapIntensity *= sky.tune.env; } }); }
  }
  { const g8 = world.byRef.get('8'); const l7 = landmarks.lobby7;
    if (g8 && l7) { let dx = g8.cx - l7.x, dz = g8.cz - l7.z; const l = Math.hypot(dx, dz); dx /= l; dz /= l; const s = findOpenSpot(g8.cx + dx * 30, g8.cz + dz * 30); exits.east = { x: s.x - dx * 5, z: s.z - dz * 5, ux: dx, uz: dz }; } }

  person = buildPlayerModel();
  scene.add(person.root);
  tim = buildBeaver(); scene.add(tim.root);
  Object.assign(timState, findOpenSpot(killian.x + 30, killian.z - 10)); timState.target = null;
  bike = buildBike(); bike.root.visible = false; scene.add(bike.root);

  lighting = campusLighting(world, landmarks, trees, renderer);
  lighting.apply(scene);
  const h = hot && hot.p ? hot : null;
  teleport(h ? h.p[0] : spawn.x, h ? h.p[2] : spawn.z, h ? h.heading : spawn.heading);
  cam.yaw = h ? h.yaw : spawn.heading + Math.PI;
  if (progress.hacks.length) placeHack(progress.hacks[progress.hacks.length - 1]);

  setLoad(0.98, 'Drawing the starting view…');
  await paintLoad();
  if (settings.sound) sfx.prepare();
  person.root.position.set(player.x, player.y, player.z);
  person.root.rotation.y = player.heading;
  animatePerson(person, 0, { speed: 0, mode: 'idle' });
  // Submit the same camera, terrain, lights and post-processing as the first playable frame.
  // Keep input and game progress inactive until the graphics driver has finished the work.
  let width, height;
  do {
    width = canvas.width;
    height = canvas.height;
    if (!h?.playing) {
      // Exercise the title-to-ground shadow pass in the same order as Play.
      renderScene(0, 'title');
    }
    renderScene(0, 'play');
    await R3.waitForGpu();
    if (!h?.playing) {
      setLoad(0.99, 'Drawing the title view…');
      await paintLoad();
      renderScene(0, 'title');
      await R3.waitForGpu();
    }
  } while (width !== canvas.width || height !== canvas.height);

  if (graphicsLost) return;
  state = 'title';
  if (h?.playing) startPlay(); else $('title').hidden = false;
  canvas.inert = false;
  setLoad(1, 'Ready to play');
  $('loading').hidden = true;
  requestAnimationFrame(loop);
}

function findOpenSpot(x, z) {
  for (let r = 0; r < 80; r += 2) {
    for (let a = 0; a < TAU; a += r ? 0.6 / Math.max(1, r / 6) : TAU) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const grade = world.gradeAt(px, pz);
      if (!world.solidAt(px, grade + 0.8, pz) && world.isLand(px, pz) &&
        !traffic?.carAt(px, pz, 0.6, grade) && !world.collide({ x: px, z: pz }, grade, 0.6)) return { x: px, z: pz };
    }
  }
  return { x, z };
}

function resetPlayerStride() {
  person.walkFeet = null;
  person.gaitSpeed = person.gaitRun = 0;
  person.armSwing = person.handSwing = 0;
  player.prevHeading = player.heading;
}

function teleport(x, z, heading, atGrade = false, level) {
  if (timedTravelLocked(run)) endRun(false, 'Instant travel ended the timed activity.');
  stowHarpoon();
  if (player.riding) dismount();
  if (inside) setInside(false);
  let y = world.groundAt(x, z, level ?? (atGrade ? world.groundSurfaceAt(x, z) : 400));
  const parkedTop = world.site?.parkedTopAt(x, z) ?? 0;
  if ((parkedTop > 0 && Math.abs(y - parkedTop) < 0.05) || traffic?.carAt(x, z, 0.34, y)) {
    const open = findOpenSpot(x, z);
    x = open.x; z = open.z; y = world.groundAt(x, z, level ?? (atGrade ? world.groundSurfaceAt(x, z) : 400));
  }
  player.x = x; player.z = z; player.vx = player.vz = player.vy = 0;
  player.y = y;
  player.bikeBlocked = false; player.bikeReverse = false;
  if (heading !== undefined) player.heading = heading;
  player.climbing = false; player.swimming = false;
  resetPlayerStride();
}

function startMinutes() {
  const t = settings.time;
  if (t === 'live' || t === 'cycle') return cambridgeNow().minutes;
  if (t === 'golden') {
    let early = 12 * 60, late = 22 * 60;
    for (let i = 0; i < 13; i++) {
      const m = (early + late) / 2;
      if (sunPosition(m, now.doy, now.dst).elev > 5.5) early = m;
      else late = m;
    }
    return (early + late) / 2;
  }
  return { morning: 9 * 60 + 40, noon: 12 * 60 + 30, night: 22 * 60 + 10 }[t] ?? 12 * 60;
}

// ------------------------------------------------------------------ input
const keys = new Set(), pressed = new Set();
const touchButtonReleases = [];
let flightPulse = { up:0, down:0 };
const touch = { active: false, x: 0, y: 0, run: false, jump: false, jumpPressed: false, stickId: null, lookId: null, ox: 0, oy: 0, lx: 0, ly: 0 };
const overlayOpen = () => !$('panel').hidden || !$('mapView').hidden;
let harpoonTrigger = null;
let harpoonQueued = false;
let lastHarpoonFeedback;
const harpoonLabels = {
  search: `Aim at a surface within ${HARPOON_RANGE} m`, ready: 'Anchor in range', flying: 'Line out',
  swing: 'Swinging', zip: 'Zipping', miss: 'No clear anchor',
};

function updateHarpoonFeedback() {
  const feedback = harpoon.equipped ? harpoon.feedback : '';
  if (feedback === lastHarpoonFeedback) return;
  lastHarpoonFeedback = feedback;
  $('crosshair').dataset.harpoon = feedback;
  $('harpoonStatus').textContent = harpoonLabels[feedback] ?? '';
}

function updateHarpoonControls() {
  $('crosshair').hidden = !cam.fp && !harpoon.equipped;
  $('crosshair').classList.toggle('harpoon-reticle', harpoon.equipped);
  $('harpoonGuide').hidden = !harpoon.equipped || touch.active;
  $('tHarpoon').setAttribute('aria-pressed', String(harpoonTrigger !== null));
  updateHarpoonFeedback();
}

function stowHarpoon() {
  harpoon.cancel();
  harpoon.equipped = false;
  harpoonTrigger = null;
  harpoonQueued = false;
  updateHarpoonControls();
}

function canUseHarpoon() {
  if (state !== 'play' || overlayOpen() || photo) return false;
  if (inside || player.riding || player.swimming) {
    toast('Harpoon', 'Use it outdoors while on foot.');
    return false;
  }
  return true;
}

function beginHarpoon(trigger) {
  if (harpoonTrigger !== null || !canUseHarpoon()) return;
  harpoonTrigger = trigger;
  harpoon.equipped = true;
  harpoonQueued = true;
  cam.lastLook = time;
  updateHarpoonControls();
}

function endHarpoon(trigger) {
  if (harpoonTrigger !== trigger) return;
  harpoonTrigger = null;
  harpoon.release();
  cam.lastLook = time;
  updateHarpoonControls();
}

addEventListener('keydown', (e) => {
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') { if (e.code === 'Escape') e.target.blur(); return; }
  if (['Space', 'Enter'].includes(e.code) && e.target.closest?.('#touch button, #photoTools button, #photoTools a')) return;
  if (state !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (overlayOpen()) {
    if (e.code === 'Escape') closeOverlays();
    else if (e.code === 'KeyM' && !$('mapView').hidden) closeOverlays();
    else if (e.code === 'KeyJ' && panelKind === 'missions') closeOverlays();
    return;
  }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].includes(e.code)) e.preventDefault();
  if (!e.repeat) pressed.add(e.code);
  keys.add(e.code);
  if (e.repeat) return;
  if (flight) {
    if (['KeyC', 'Escape', 'KeyP'].includes(e.code)) toggleFlight();
    else if (e.code === 'KeyH' && !touch.active) $('flight').hidden = !$('flight').hidden;
    else if (e.code === 'KeyX') flight.level();
    return;
  }
  switch (e.code) {
    case 'KeyX': cam.pitch = 0; cam.lastLook = time; break;
    case 'KeyC': toggleFlight(); break;
    case 'KeyE': interact(); break;
    case 'KeyB': callBike(); break;
    case 'KeyM': openMap(); break;
    case 'KeyJ': openPanel('missions'); break;
    case 'KeyV': cam.fp = !cam.fp; updateHarpoonControls(); break;
    case 'KeyG':
      if (harpoon.equipped) stowHarpoon();
      else if (canUseHarpoon()) { harpoon.equipped = true; updateHarpoonControls(); }
      break;
    case 'KeyR': beginHarpoon('key'); break;
    case 'KeyF': { const i = cam.presets.indexOf(cam.dist); cam.dist = cam.presets[(i + 1) % cam.presets.length]; break; }
    case 'KeyH': settings.help = !settings.help; $('help').hidden = !settings.help; saveSettings(); break;
    case 'KeyP': togglePhoto(); break;
    case 'Backspace': if (run) endRun(false, 'You quit the run.'); break;
    case 'Escape': photo ? togglePhoto() : openPanel('settings'); break;
  }
});
addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'KeyR') endHarpoon('key');
});
// Reset held controls, not the player's momentum or explicitly toggled Run mode.
function releasePlayerInput() {
  for (const release of touchButtonReleases) release();
  flightPulse.up = flightPulse.down = 0;
  releaseMovementInput(touch, keys, pressed, $('tRun').classList.contains('on'));
  $('stick').style.display = 'none';
  drag = null;
  if (flight) flight.up = flight.down = false;
}
addEventListener('blur', () => {
  releasePlayerInput(); stowHarpoon();
});

function readInput() {
  let x = 0, y = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (touch.stickId !== null) { x += touch.x; y += touch.y; }
  return {
    x: clamp(x, -1, 1), y: clamp(y, -1, 1),
    run: keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.run,
    jumpHeld: keys.has('Space') || touch.jump,
    jumpPressed: pressed.has('Space') || touch.jumpPressed,
  };
}

// mouse / touch look
let drag = null;
const lookBy = (dx, dy) => {
  dy = lookVerticalDelta(dy, settings.invertLookY);
  const lens = flight || cam;
  lens.yaw -= dx * .0042 * settings.sens;
  if (flight) {
    lens.pitch = clamp(lens.pitch + dy * .0036 * settings.sens, -1.55, 1.55);
    return;
  }
  const minPitch = harpoon.equipped ? -1.25 : Math.min(-.45, cam.pitch);
  cam.pitch = clamp(cam.pitch + dy * .0036 * settings.sens, minPitch, 1.35);
  cam.lastLook = time;
};
canvas.addEventListener('pointerdown', (e) => {
  if (state !== 'play' || overlayOpen()) return;
  canvas.focus();
  if (e.pointerType === 'touch') {
    showTouch();
    if (e.clientX < innerWidth * 0.45 && touch.stickId === null) {
      touch.stickId = e.pointerId; touch.ox = e.clientX; touch.oy = e.clientY; touch.x = touch.y = 0;
      const s = $('stick'); s.style.display = 'block'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; $('knob').style.transform = '';
    } else if (touch.lookId === null) { touch.lookId = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY; }
    canvas.setPointerCapture?.(e.pointerId);
    return;
  }
  if (e.button === 0 && harpoon.equipped) beginHarpoon(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  canvas.setPointerCapture?.(e.pointerId);
  if (e.button === 0 && canvas.requestPointerLock && document.pointerLockElement !== canvas) {
    try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* optional */ }
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (state !== 'play' || overlayOpen()) return;
  if (e.pointerType === 'touch') {
    if (e.pointerId === touch.stickId) {
      let dx = e.clientX - touch.ox, dy = e.clientY - touch.oy; const d = Math.hypot(dx, dy); const R = 50;
      if (d > R) { dx = dx / d * R; dy = dy / d * R; }
      touch.x = dx / R; touch.y = -dy / R; $('knob').style.transform = `translate(${dx}px, ${dy}px)`;
      touch.run = touch.run || d > R * 1.6;
    } else if (e.pointerId === touch.lookId) { lookBy((e.clientX - touch.lx) * 1.3, (e.clientY - touch.ly) * 1.3); touch.lx = e.clientX; touch.ly = e.clientY; }
    return;
  }
  if (document.pointerLockElement === canvas) lookBy(e.movementX, e.movementY);
  else if (drag) { lookBy(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; }
});
const endPointer = (e) => {
  if (releaseMovementPointer(touch, e.pointerId, $('tRun').classList.contains('on'))) $('stick').style.display = 'none';
  if (drag?.pointerId === e.pointerId) drag = null;
};
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', e => {
  // Acquiring pointer lock may end mouse capture while look/harpoon control
  // is still active; that is not a lost touch gesture.
  if (e.pointerType !== 'touch' && document.pointerLockElement === canvas) return;
  endPointer(e);
  endHarpoon(e.pointerId);
});
addEventListener('pointerup', (e) => endHarpoon(e.pointerId));
addEventListener('pointercancel', (e) => endHarpoon(e.pointerId));
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && drag) {
    endHarpoon(drag.pointerId);
    drag = null;
  }
});
canvas.addEventListener('wheel', (e) => { if (state !== 'play') return; e.preventDefault(); if (flight) return; cam.dist = clamp(cam.dist * (e.deltaY > 0 ? 1.12 : 0.89), 2.2, photo ? 120 : 40); }, { passive: false });

function showTouch() {
  if (!touch.active) $('tipsList').replaceChildren();
  touch.active = true; $('touch').hidden = photo && !flight;
  if (flight) $('flight').hidden = false;
  updateHarpoonControls();
}
if (matchMedia('(pointer: coarse)').matches) touch.active = true;
const tb = (id, down, up, activate) => {
  const el = $(id);
  const enabled = () => state === 'play' && !overlayOpen() && !photo &&
    (id.startsWith('fly') ? !!flight : !flight);
  touchButtonReleases.push(bindTouchButton(el, {enabled, down, up, activate}));
};
tb('tJump', () => { touch.jump = true; touch.jumpPressed = true; }, () => { touch.jump = false; }, () => { touch.jumpPressed = true; });
tb('tRun', () => { touch.run = !$('tRun').classList.contains('on'); $('tRun').classList.toggle('on', touch.run); $('tRun').setAttribute('aria-pressed', String(touch.run)); });
tb('tAct', () => interact());
tb('tBike', () => callBike());
const touchHarpoon = $('tHarpoon');
touchHarpoon.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  touchHarpoon.setPointerCapture?.(e.pointerId);
  beginHarpoon(e.pointerId);
});
touchHarpoon.addEventListener('lostpointercapture', (e) => endHarpoon(e.pointerId));
touchHarpoon.addEventListener('click', (e) => {
  if (e.detail !== 0) return;
  if (harpoonTrigger === 'accessible') endHarpoon('accessible');
  else beginHarpoon('accessible');
});

// ------------------------------------------------------------------ player update
function freeGroundSpot(x, z, feet, radius, heading) {
  const b = world.bounds;
  if (x <= b.x0 + 3 || x >= b.x1 - 3 || z <= b.z0 + 3 || z >= b.z1 - 3) return null;
  const y = world.groundAt(x, z, feet);
  if (Math.abs(y - feet) > STEP || world.waterAtHeight(x, z, y)) return null;
  if (traffic.carAt(x, z, radius, y, 1.75, heading) || world.collide({ x, z }, y, radius)) return null;
  return { x, y, z };
}

function recoverFromVehicle(pos, radius) {
  let open = freeGroundSpot(player.x, player.z, player.y, radius, pos.heading);
  for (const d of [0.45, 0.85, 1.35, 1.9, 2.8, 4, 5.8, 8, 11]) {
    if (open) break;
    for (let k = 0; k < 12 && !open; k++) {
      const a = k * TAU / 12;
      open = freeGroundSpot(pos.x + Math.cos(a) * d, pos.z + Math.sin(a) * d, player.y, radius, pos.heading);
    }
  }
  if (open) { pos.x = open.x; pos.z = open.z; }
}

function collidePlayer(pos, radius, previous = player) {
  let wall = env().collide(pos, player.y, radius, 1.75, previous);
  if (inside) return { wall, vehicle: null };
  const vehicle = traffic.collide(pos, player.y, radius, previous);
  if (vehicle) wall = world.collide(pos, player.y, radius, 1.75, previous) || wall;
  if (traffic.carAt(pos.x, pos.z, radius, player.y, 1.75, pos.heading)) recoverFromVehicle(pos, radius);
  return { wall, vehicle };
}

function steerRunner(dt, wx, wz, targetSpeed, sprintSpeed) {
  const speed = Math.hypot(player.vx, player.vz);
  const turnRate = 11 - 6.2 * Math.min(1, speed / sprintSpeed);
  const heading = targetSpeed > 0.15
    ? turn(player.heading, Math.atan2(wx, wz), dt * turnRate) : player.heading;
  const dx = Math.sin(heading), dz = Math.cos(heading);
  // Brake into a cut. Push off in the new direction as the body comes around.
  const alignment = Math.max(0, dx * wx + dz * wz);
  const change = (targetSpeed * alignment - speed) * (1 - Math.exp(-14 * dt));
  const next = speed + clamp(change, -dt * sprintSpeed * 3.1, dt * sprintSpeed * 1.45);
  player.vx = dx * next;
  player.vz = dz * next;
  return heading;
}

function updatePlayer(dt) {
  const inp = overlayOpen() ? { x: 0, y: 0, run: false, jumpHeld: false, jumpPressed: false } : readInput();
  // Sideways and backward input are camera-relative. Keep that reference fixed throughout a cut.
  cam.followForward = inp.y > 0 && Math.abs(inp.x) < 0.2 * inp.y;
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  let wx = fx * inp.y + rx * inp.x, wz = fz * inp.y + rz * inp.x;
  const mag = Math.hypot(wx, wz); const m = Math.min(1, mag);
  if (mag > 1e-3) { wx /= mag; wz /= mag; }
  const fun = settings.fun;
  const gravity = fun.moon ? 6.5 : 24;
  const wasSwimming = player.swimming;
  const wasGrounded = player.onGround;
  const b = world.bounds;
  const pull = harpoon.equipped ? harpoon.step(dt, player, inp, wx * m, wz * m, gravity) : null;
  const startX = player.x, startY = player.y, startZ = player.z;
  let pullObstructed = false;

  if (player.riding) {
    const previous = { x: player.x, z: player.z, heading: player.heading };
    const backwardInput = wx * Math.sin(previous.heading) + wz * Math.cos(previous.heading) < -0.60;
    const maxS = (inp.run ? 12.5 : 8.5) * (fun.speed ? 1.6 : 1);
    const drive = bikeDrive({speed: player.speed, blocked: player.bikeBlocked, reversing: player.bikeReverse},
      {magnitude: m, backward: backwardInput, maxSpeed: maxS, dt});
    player.speed = drive.speed; player.bikeReverse = drive.reversing;
    if (drive.steering) { const rate = 2.8 * (0.35 + 0.65 * Math.min(1, player.speed / 5)); player.heading = turn(player.heading, Math.atan2(wx, wz), rate * dt + (player.speed < 0.6 ? dt * 3 : 0)); }
    const step = player.speed * dt * (player.bikeReverse ? -1 : 1);
    const pos = { x: player.x + Math.sin(player.heading) * step, z: player.z + Math.cos(player.heading) * step, heading: player.heading };
    const { wall, vehicle } = collidePlayer(pos, 0.45, previous);
    if (wall) player.speed *= 0.9;
    if (vehicle) player.speed *= 0.6;
    // A brief pause at a bumper must still allow a reverse roll.
    const inFront = player.bikeBlocked && traffic.carAt(pos.x + Math.sin(pos.heading) * 0.15,
      pos.z + Math.cos(pos.heading) * 0.15, 0.45, player.y, 1.75, pos.heading);
    // Walls and curbs can obstruct the bicycle just as vehicle bumpers can.
    // A sideways scrape alone should not engage reverse recovery.
    const wallAhead = wall && Math.sin(player.heading) * wall.nx + Math.cos(player.heading) * wall.nz < -0.3;
    player.bikeBlocked = bikeRecovery(player.bikeBlocked, vehicle || inFront || wallAhead, m, drive.reversing, drive.steering);
    player.x = clamp(pos.x, b.x0 + 3, b.x1 - 3); player.z = clamp(pos.z, b.z0 + 3, b.z1 - 3);
  } else {
    const speedScale = fun.speed ? 1.9 : 1;
    const walkSpeed = 1.85 * speedScale, sprintSpeed = 7.6 * speedScale;
    const maxS = player.swimming ? (inp.run ? 2.8 : 1.9) : inp.run ? sprintSpeed : walkSpeed;
    const acc = player.onGround ? 12 : harpoon.momentum ? .85 : 3.2;
    let runHeading;
    if (pull) player.climbing = false;
    else if (player.onGround && !player.climbing && !player.swimming && !harpoon.momentum
      && (inp.run || (person.gaitRun > 0.02 && Math.hypot(player.vx, player.vz) > walkSpeed + 0.1))) {
      runHeading = steerRunner(dt, wx, wz, maxS * m, sprintSpeed);
    } else {
      const targetSpeed = maxS * m;
      const response = player.swimming ? 1 - Math.exp(-dt * (m > 0.01 ? 3.4 : 2.8)) : Math.min(1, dt * acc);
      player.vx += (wx * targetSpeed - player.vx) * response;
      player.vz += (wz * targetSpeed - player.vz) * response;
    }
    if (player.climbing) { player.vx = 0; player.vz = 0; }
    const steps = pull ? Math.max(1, Math.ceil(Math.hypot(player.vx, player.vz) * dt / .38)) : 1;
    const step = dt / steps;
    let hit;
    for (let i = 0; i < steps; i++) {
      const pos = { x: player.x + player.vx * step, z: player.z + player.vz * step };
      if (player.climbing && player.wall) { pos.x -= player.wall.nx * 0.6 * step; pos.z -= player.wall.nz * 0.6 * step; }
      if (m > 0.001 && player.onGround && !player.climbing && !player.swimming && !inp.jumpPressed && !pull
        && walkThroughLobby7(pos)) return;
      const contact = collidePlayer(pos, 0.34);
      hit = contact.wall || hit;
      for (const wall of [contact.vehicle, pull && contact.wall]) {
        if (!wall) continue;
        const { nx, nz } = wall;
        const into = Math.min(0, player.vx * nx + player.vz * nz);
        player.vx -= nx * into; player.vz -= nz * into;
        if (pull && into < -.08) pullObstructed = true;
      }
      player.x = inside ? pos.x : clamp(pos.x, b.x0 + 3, b.x1 - 3);
      player.z = inside ? pos.z : clamp(pos.z, b.z0 + 3, b.z1 - 3);
    }
    if (hit) { player.wall = hit; player.wallT = time; }
    const touching = player.wall && time - player.wallT < 0.15;
    const pushing = touching && m > 0.2 && (wx * -player.wall.nx + wz * -player.wall.nz) > 0.3;
    if (!pull && !player.swimming && touching && pushing && inp.jumpHeld && player.y < player.wall.top - 0.02) {
      if (!player.climbing) player.climbStartY = player.y;
      player.climbing = true;
    } else if (player.climbing) {
      player.climbing = false;
      if (player.y - player.climbStartY > 30) unlock('climber');
    }
    if (player.climbing) { player.vy = fun.fastClimb ? 10 : 4.4; player.heading = turn(player.heading, Math.atan2(-player.wall.nx, -player.wall.nz), dt * 12); }
    else if (pull) player.heading = turn(player.heading, Math.atan2(player.vx, player.vz), dt * 9);
    else if (runHeading !== undefined) player.heading = runHeading;
    else if (player.swimming && Math.hypot(player.vx, player.vz) > 0.18) {
      player.heading = turn(player.heading, Math.atan2(player.vx, player.vz), dt * 6.5);
    } else if (m > 0.1) player.heading = turn(player.heading, Math.atan2(wx, wz), dt * 11);
  }

  // vertical motion
  player.gliding = false;
  if (!player.climbing && pull !== 'zip') {
    player.vy -= gravity * dt;
    if (fun.glider && inp.jumpHeld && player.vy < -2 && !player.onGround && !player.swimming && player.airT > 0.25 && !player.riding) { player.vy = Math.max(player.vy, -2.2); player.gliding = true; }
  }
  if (inp.jumpPressed && pull) {
    harpoon.finish(true);
    player.vy = Math.max(player.vy, 5.8);
    player.onGround = false;
  } else if (inp.jumpPressed && !player.climbing && !player.swimming) {
    if (player.onGround) { player.vy = player.riding ? 5.5 : 7.4; player.onGround = false; player.jumps = 1; }
    else if (fun.doubleJump && player.jumps < 2 && !player.riding) { player.vy = 7.8; player.jumps = 2; }
  }
  let rise = player.vy * dt;
  if (!inside && rise > 0 && !world.solidAt(player.x, player.y + 1.72, player.z)) {
    // Check the full head movement so a jump can't cross a thin overhead ledge.
    const samples = Math.max(2, Math.ceil(rise / 0.16));
    for (let i = 1; i <= samples; i++) {
      const ceiling = world.solidAt(player.x, player.y + 1.72 + rise * i / samples, player.z);
      if (!ceiling) continue;
      if (player.climbing && player.wall && ceiling.climbOverhang) {
        // Move the climber around the shallow cornice before continuing upward.
        const { nx, nz } = player.wall;
        const offset = ceiling.climbOverhang + 0.05;
        const p = { x: player.x + nx * offset, z: player.z + nz * offset };
        world.collide(p, player.y + rise, 0.34);
        if (!world.solidAt(p.x, player.y + 1.72 + rise, p.z)) {
          player.x = p.x; player.z = p.z;
          break;
        }
      }
      player.vy = rise = 0;
      pullObstructed ||= Boolean(pull);
      break;
    }
  }
  player.y += rise;
  const gy = env().groundAt(player.x, player.z, player.y);
  const landingSpeed = -player.vy;
  if (player.y <= gy) {
    if (!player.onGround && player.vy < -7 && (inside || !world.waterAtHeight(player.x, player.z, gy))) sfx.land(-player.vy / 6);
    player.y = gy; if (player.vy < 0) player.vy = 0; player.onGround = true; player.jumps = 0; player.airT = 0;
  } else { player.onGround = player.y - gy < 0.06 && player.vy <= 0; if (player.onGround) player.y = gy; player.airT += dt; }
  if (pull) harpoon.checkMotion(dt, world, player, Math.hypot(player.x - startX, player.y - startY, player.z - startZ), pullObstructed);
  // A jump can pass above a car, then land inside it between horizontal sweeps.
  if (!inside) {
    const radius = player.riding ? 0.45 : 0.34, heading = player.riding ? player.heading : undefined;
    if (traffic.carAt(player.x, player.z, radius, player.y, 1.75, heading)) {
      const p = { x: player.x, z: player.z, heading };
      const { vehicle } = collidePlayer(p, radius, p);
      player.x = p.x; player.z = p.z;
      if (player.riding && vehicle) { player.bikeBlocked = true; player.speed *= 0.6; }
    }
  }
  player.swimming = !inside && world.waterAtHeight(player.x, player.z, player.y);
  if (player.swimming && !wasSwimming) {
    stowHarpoon();
    if (player.riding) { dismount(); bike.root.visible = false; toast('Splash', 'Your bike sank to the bottom of the Charles. Press B for another one.'); }
    unlock('dip'); sfx.splash();
    if (run && run.kind === 'smoot') endRun(false, 'You went for a swim. That run is over.');
  }
  if (!inside && player.y > 85 && world.distToRef('54', player.x, player.z) === 0) unlock('green');
  if (!inside && world.isBoston(player.x, player.z)) unlock('boston');
  if (inside && player.y > 4.2 && player.x > 22 && player.x < 98 && Math.abs(player.z) < 2) player.y = Math.min(player.y, 3.9 - 1.8);

  // pose
  const velocity = Math.hypot(player.vx, player.vz);
  const traversed = Math.hypot(player.x - startX, player.z - startZ);
  const hs = player.riding ? player.speed : Math.min(velocity, traversed / Math.max(dt, 1e-3));
  let mode = 'walk';
  if (player.riding) mode = 'ride';
  else if (player.climbing) mode = 'climb';
  else if (player.swimming) mode = 'swim';
  else if (player.gliding) mode = 'glide';
  else if (!player.onGround && (player.vy > 0.55 || player.airT > 0.045)) mode = 'air';
  const headingChange = player.heading - (player.prevHeading ?? player.heading);
  const turnRate = Math.atan2(Math.sin(headingChange), Math.cos(headingChange)) / Math.max(dt, 1e-3);
  // bike: turn rate drives steering and lean; the rider's legs follow the cranks
  if (player.riding) {
    player.turnRate = (player.turnRate || 0) + (turnRate - (player.turnRate || 0)) * Math.min(1, dt * 8);
    const wheelSpeed = bikeWheelSpeed(player.x - startX, player.z - startZ, player.heading, dt, player.speed);
    bike.update(dt, { speed: player.speed, wheelSpeed, turnRate: player.turnRate, riding: true, night: nightLevel });
  } else if (bike.root.visible) bike.update(dt, { speed: 0, riding: false, night: nightLevel });
  player.prevHeading = player.heading;
  animatePerson(person, dt, {
    speed: hs, mode, turnRate, crank: bike.crank, steer: bike.steerA,
    running: inp.run, stopping: m < 0.001, travelX: player.x - startX, travelZ: player.z - startZ, heading: player.heading,
    verticalSpeed: player.vy, airTime: player.airT, landingSpeed: !wasGrounded && player.onGround ? landingSpeed : 0,
    climbHeight: player.y,
  });
  const stepIdx = Math.floor(person.phase / Math.PI);
  if (stepIdx !== player.stepIdx) {
    player.stepIdx = stepIdx;
    if (mode === 'walk' && hs > 0.6 && player.onGround) sfx.step(inside ? 'tile' : world.typeAt(player.x, player.z) === 3 ? 'grass' : 'stone');
    else if (mode === 'climb') sfx.step('stone');
  }
  if (player.riding) { player.tickT = (player.tickT || 0) + player.speed * dt; if (player.tickT > 1.6) { player.tickT = 0; sfx.tick(); } }
  if (player.riding) {
    bike.root.position.set(player.x, player.y, player.z); bike.root.rotation.y = player.heading;
    person.root.position.set(player.x - Math.sin(player.heading) * 0.12, player.y, player.z - Math.cos(player.heading) * 0.12);
  } else {
    person.root.position.set(player.x, player.y, player.z);
  }
  person.root.rotation.y = player.heading; person.root.rotation.z = player.riding ? bike.roll : 0;
  if (updateSwimSurface(dt, person, player.swimming)) sfx.stroke();
  person.root.visible = !cam.fp;
}

// ------------------------------------------------------------------ bike
function nearbyBikeSpot(radius, distance, side, footprintHeading) {
  const { x, y, z, heading } = player;
  for (const turn of [side, -side, 0, 4, 1, -1, 3, -3]) {
    const angle = heading + turn * Math.PI / 4;
    const spot = freeGroundSpot(x + Math.sin(angle) * distance, z + Math.cos(angle) * distance, y, radius, footprintHeading);
    if (spot) return spot;
  }
  return null;
}

function callBike() {
  if (inside || player.riding || player.swimming || state !== 'play') return;
  if (world.bcsAtrium?.contains(player)) { toast('Bike', 'Return to Vassar Street to call your bike.'); return; }
  const spot = nearbyBikeSpot(0.45, 1.3, -2, player.heading) ?? freeGroundSpot(player.x, player.z, player.y, 0.45, player.heading);
  if (!spot) { toast('Bike', 'There’s no room for a bike here.'); return; }
  Object.assign(bike, spot, { heading: player.heading });
  bike.root.position.set(bike.x, bike.y, bike.z); bike.root.rotation.y = bike.heading; bike.root.visible = true;
  toast('Bike', 'A bike rolled up next to you. Press E to ride.');
}
function mount() {
  const spot = freeGroundSpot(bike.x, bike.z, bike.y, 0.45, bike.heading) ?? nearbyBikeSpot(0.45, 1.3, -2, bike.heading);
  if (!spot) { toast('Bike', 'There’s no room to mount here.'); return; }
  stowHarpoon();
  Object.assign(player, spot, { riding: true, heading: bike.heading, bikeBlocked: false, bikeReverse: false, speed: 0, vx: 0, vy: 0, vz: 0 });
}
function dismount() {
  player.riding = false;
  player.bikeBlocked = false; player.bikeReverse = false;
  bike.x = player.x; bike.z = player.z; bike.y = player.y; bike.heading = player.heading;
  bike.root.position.set(bike.x, bike.y, bike.z); bike.root.rotation.y = bike.heading;
  const spot = player.swimming ? null : nearbyBikeSpot(0.34, 0.8, 2);
  if (spot) Object.assign(player, spot);
  player.speed = 0;
}

// ------------------------------------------------------------------ Tim the Beaver
const timState = { x: 0, z: 0, heading: 0, target: null, stuck: 0, talkT: 0, bubble: '', wait: 0 };
function updateTim(dt) {
  const t = timState;
  if (t.talkT > 0) { t.talkT -= dt; t.heading = turn(t.heading, Math.atan2(player.x - t.x, player.z - t.z), dt * 6); }
  else if (t.wait > 0) t.wait -= dt;
  else {
    if (!t.target) { const a = Math.random() * TAU, r = 10 + Math.random() * 70; t.target = findOpenSpot(killian.x + Math.cos(a) * r - axis.x * 20, killian.z + Math.sin(a) * r - axis.z * 20); }
    const dx = t.target.x - t.x, dz = t.target.z - t.z; const d = Math.hypot(dx, dz);
    if (d < 1) { t.target = null; t.wait = 2 + Math.random() * 5; }
    else {
      const p = { x: t.x + dx / d * 1.4 * dt, z: t.z + dz / d * 1.4 * dt };
      const before = Math.hypot(p.x - t.x, p.z - t.z);
      world.collide(p, 0, 0.45);
      if (Math.hypot(p.x - t.x, p.z - t.z) < before * 0.3) { t.stuck += dt; if (t.stuck > 1.5) { t.target = null; t.stuck = 0; } }
      t.x = p.x; t.z = p.z; t.heading = turn(t.heading, Math.atan2(dx, dz), dt * 4);
    }
  }
  tim.phase += dt;
  tim.root.position.set(t.x, 0, t.z); tim.root.rotation.y = t.heading;
  tim.rig.position.y = Math.abs(Math.sin(tim.phase * 4)) * 0.05;
  // a beaver's waddle: the body rocks side to side while walking
  const walking = !(t.talkT > 0) && !(t.wait > 0) && !!t.target; tim.rig.rotation.z += ((walking ? Math.sin(tim.phase * 8) * 0.09 : 0) - tim.rig.rotation.z) * Math.min(1, dt * 10);
  tim.tail.rotation.x = Math.sin(tim.phase * (t.talkT > 0 ? 14 : 3)) * (t.talkT > 0 ? 0.5 : 0.15);
}

// ------------------------------------------------------------------ interactions
let interactTarget = null;
const pickDialogue = createDialoguePicker(LINES);
let mithengePreview = null;
function setInside(v) {
  if (v) stowHarpoon();
  else mithengePreview = null;
  if (!v) corridorGuide = null;
  inside = v;
  (v ? corridor.scene : scene).add(person.root);
  R3.setScene(v ? corridor.scene : scene);
  for (const t2 of tagPool) t2.el.hidden = true;
}
const corridorStarts = {
  lobby7: [-8, 0, Math.PI / 2],
  lobby10: LOBBY10_INTERIOR_START,
  east: [CORRIDOR_LEN + 1, 0, -Math.PI / 2],
  sprint: [0.6, 0, Math.PI / 2],
  mithenge: [HENGE_VIEW_X, 0, -Math.PI / 2],
};
function walkThroughLobby7(pos) {
  // The capsule reaches a solid facade before its center reaches the sill.
  const threshold = 0.5;
  for (const { street, lobby } of lobby7Passages) {
    const from = inside ? lobby : street, to = inside ? street : lobby;
    if (Math.abs(player.y - from.floor) > 0.4) continue;
    const x = player.x - from.x, z = player.z - from.z;
    const depth = x * from.ux + z * from.uz;
    const dx = pos.x - player.x, dz = pos.z - player.z;
    const toward = -(dx * from.ux + dz * from.uz);
    if (depth < 0 || toward <= 0.00001 || depth - toward > threshold) continue;
    const side = -x * from.uz + z * from.ux, slide = -dx * from.uz + dz * from.ux;
    const fraction = clamp((depth - threshold) / toward, 0, 1);
    // Leave space on either side for the player radius and the propped leaf.
    const clearance = Math.min(from.width, to.width) / 2 - 0.34 - 0.10;
    if (Math.abs(side + slide * fraction) > clearance) continue;

    // Rotate the whole frame, including the camera and velocity. The two local
    // normals point away from each other, so their lateral axes also reverse.
    const turn = Math.atan2(-to.ux, -to.uz) - Math.atan2(from.ux, from.uz);
    const across = -clamp(side + slide, -clearance, clearance);
    const forward = 0.62 + toward * (1 - fraction);
    if (inside) exitInterior(); else openInterior();
    player.x = to.x + to.ux * forward - to.uz * across;
    player.z = to.z + to.uz * forward + to.ux * across;
    player.y = to.floor;
    const { vx, vz } = player;
    player.vx = vx * Math.cos(turn) + vz * Math.sin(turn);
    player.vz = vz * Math.cos(turn) - vx * Math.sin(turn);
    player.heading += turn;
    player.prevHeading = player.heading;
    cam.yaw += turn;
    player.wall = null; player.wallT = -1; player.vy = 0;
    player.jumps = player.airT = 0;
    person.walkFeet = null;
    person.root.position.set(player.x, player.y, player.z);
    person.root.rotation.y = player.heading;
    return true;
  }
  return false;
}
function openInterior() {
  if (!corridor) { corridor = new Corridor(renderer); rats.attachInterior(corridor.scene); }
  setInside(true);
}
function exitInterior() {
  if (run && run.kind === 'sprint') endRun(false, 'You left the corridor. That run is over.');
  setInside(false);
}
function enterCorridor(where = 'lobby7') {
  if (where !== 'mithenge') mithengePreview = null;
  const start = corridorStarts[where];
  if (!start) return;
  if (player.riding) dismount();
  openInterior();
  [player.x, player.z, player.heading] = start;
  player.y = 0; player.vx = player.vz = player.vy = 0; player.climbing = false; player.swimming = false;
  resetPlayerStride();
  cam.yaw = player.heading + Math.PI; cam.pitch = 0.12;
  if (where === 'lobby10') arrivalToast('Memorial Lobby', 'Killian Court is behind you. Lobby 7 is west and Building 8 east along the Infinite Corridor.');
  else toast('Infinite Corridor', 'Lobby 7 to Building 8 is 251 m. Lobby 10, under the Great Dome, is the halfway point.');
}
function leaveCorridor(where) {
  exitInterior();
  const e = where === 'east' ? exits.east : landmarks[where];
  if (e && where === 'lobby10') {
    const target = lobby10ExteriorArrival(e), s = findOpenSpot(target.x,target.z);
    teleport(s.x,s.z,target.heading,true);
    cam.yaw = player.heading + Math.PI; cam.pitch = .12;
    arrivalToast('Killian Court', 'Memorial Lobby is behind you.');
  } else if (e) { const s = findOpenSpot(e.x + e.ux * 9, e.z + e.uz * 9); teleport(s.x, s.z, Math.atan2(e.ux, e.uz)); cam.yaw = player.heading + Math.PI; }
}
function watchMIThenge() {
  const preview = createHengePreview(now.y, sunPosition);
  if (!preview) { toast('MIThenge', 'The approximate solar model could not find a preview window.'); return; }
  closeOverlays();
  enterCorridor('mithenge'); cam.pitch = 0.015;
  mithengePreview = preview; updateClock();
  toast('MIThenge preview', 'Face west from Building 8. The real view is on the third floor; this one-level scene is a schematic simulation. Never stare at the real sun.', 9);
}
function findInteraction() {
  if (inside) {
    if (player.x < -9) return { key: 'E', text: 'Go out onto Mass Ave', act: () => leaveCorridor('lobby7') };
    if (player.x > CORRIDOR_LEN + 1) return { key: 'E', text: 'Go out by Building 8', act: () => leaveCorridor('east') };
    if (landmarks.lobby10 && !flight && !photo && lobby10InteriorDoorNear(player)) return { key: 'E', text: 'Exit Memorial Lobby to Killian Court', act: () => leaveCorridor('lobby10') };
    const exhibit = !run && !flight && !photo && breakerDemoNear(player);
    if (exhibit) return { key:'E', text:'Explore '+exhibit.tab.toLowerCase(), act:()=>openPanel('breaker',exhibit.tab) };
    const near = corridor.npcs.find((n) => Math.hypot(n.x - player.x, n.z - player.z) < 2.2);
    if (near) return { key: 'E', text: `Talk to ${near.name}`, act: () => { near.talkT = 5; near.bubble = pickDialogue(near, { inside: true, activity: !!run }); } };
    return null;
  }
  if (player.riding) return { key: 'E', text: 'Get off the bike', act: dismount };
  if (!run && !flight && !photo && !player.swimming && player.onGround && lobby10ExteriorDoorNear(player,landmarks.lobby10))
    return { key: 'E', text: 'Enter Memorial Lobby from Killian Court', act: () => enterCorridor('lobby10') };
  const transfer = !run && !flight && !photo && !player.swimming && player.onGround && world.bcsAtrium?.interaction(player);
  if (transfer) return { key: 'E', text: transfer.text, act: () => {
    const { x, z, heading, level, pitch } = transfer.to;
    world.bcsAtrium.guideTarget=transfer.guideTarget;
    teleport(x, z, heading, false, level);
    player.wall = null;
    cam.yaw = heading + Math.PI; cam.pitch = pitch ?? .1;
    arrivalToast(transfer.title, transfer.hint);
  } };
  if (world.bcsAtrium?.contains(player)) return null;
  if (Math.hypot(timState.x - player.x, timState.z - player.z) < 3) return { key: 'E', text: 'Say hi to Tim the Beaver', act: talkTim };
  const n = crowd.nearest(player.x, player.z, 2.6);
  if (n && Math.abs(player.y) < 1) return { key: 'E', text: `Talk to ${n.npc.name}`, act: () => talkTo(n.npc) };
  if (bike.root.visible && Math.hypot(bike.x - player.x, bike.z - player.z) < 2.4 && !player.swimming) return { key: 'E', text: 'Ride the bike', act: mount };
  const entrance = landmarks.lobby7;
  if (entrance && Math.hypot(entrance.x - player.x, entrance.z - player.z) < 4.5 && player.y < 3)
    return { key: 'E', text: 'Enter Lobby 7 and the Infinite Corridor', act: () => enterCorridor('lobby7') };
  if (!run && !player.swimming) for (const a of Object.values(ACTS)) if (a.start && atActivity(a.marker.position)) return { key: 'E', text: `Start ${a.name}`, act: () => startRun(a.id) };
  if (player.wall && time - player.wallT < 0.2 && !player.climbing && player.onGround && !player.swimming) return { key: 'Space', text: 'Hold while pushing into the wall to climb', act: null };
  return null;
}
function interact() { if (state !== 'play' || overlayOpen()) return; const t = findInteraction(); if (t && t.act) t.act(); }
function talkTo(n) {
  n.talkT = 5.5;
  n.bubble = pickDialogue(n, { activity: !!run, weather: weatherKind(), jog: !!n.jog, seated: !!n.sit });
}
function talkTim() {
  timState.talkT = 4.5; timState.bubble = TIM_LINES[Math.floor(Math.random() * TIM_LINES.length)];
  unlock('tim');
}

// ------------------------------------------------------------------ markers & labels
const beamTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.06, 'rgba(255,255,255,0.8)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); const t = new THREE.CanvasTexture(c); return t; })();
const ringTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0.0)'); gr.addColorStop(0.62, 'rgba(255,255,255,0.08)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.86, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
function makeMarker(color, icon) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), new THREE.MeshBasicMaterial({ color, map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.12; g.add(disc);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 70, 10, 1, true), new THREE.MeshBasicMaterial({ color, map: beamTex, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.position.y = 35; g.add(beam);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.3 }));
  gem.scale.set(1, 1.5, 1); gem.position.y = 2.6; g.add(gem); g.userData.gem = gem;
  if (icon) { icon.position.y = 1.2; g.add(icon); g.userData.icon = icon; gem.position.y = 3.2; }
  scene.add(g); markers.add(g); return g;
}
const markers = new Set();
function atActivity(p) {
  return Math.hypot(p.x - player.x, p.z - player.z) < 4.5 && Math.abs(p.y - player.y) < 2;
}
function animateMarkers(t, view) {
  for (const m of markers) {
    if (!m.parent) { markers.delete(m); continue; }
    // At the start line the action prompt replaces the floating diamond.
    m.visible = view === 'play' && !photo && !flight && (m !== wpMarker || !atActivity(m.position)) && (!m.userData.act || (!run && !atActivity(m.position)));
    const gem = m.userData.gem; if (gem) { gem.rotation.y = t * 1.6; gem.position.y = (m.userData.icon ? 3.2 : 2.6) + Math.sin(t * 2.2) * 0.18; }
    m.children[0].material.opacity = 0.75 + Math.sin(t * 3) * 0.25;
    const dcam = Math.hypot(m.position.x - camera.position.x, m.position.z - camera.position.z);
    // Reserve tall beams for destinations the player is actively pursuing.
    m.children[1].visible = !m.userData.act && dcam > 10;
    m.children[1].material.opacity = Math.min(0.55, Math.max(0, (dcam - 10) / 40));
  }
}
function pizzaBox() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.9), new THREE.MeshStandardMaterial({ color: 0xe9e1cf, roughness: 0.9 }));
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.9), new THREE.MeshStandardMaterial({ color: 0xd7cdb6 }));
  lid.position.set(0, 0.3, -0.42); lid.rotation.x = -1.1;
  const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0xe2a13f, roughness: 0.7 }));
  pie.position.y = 0.08; g.add(box, lid, pie); return g;
}

const tagPool = [];
function tag(i) {
  if (!tagPool[i]) { const d = document.createElement('div'); d.className = 'tag'; d.innerHTML = '<div class="bub" hidden></div><div class="nm"></div>'; $('labels').appendChild(d); tagPool[i] = { el: d, bub: d.firstChild, nm: d.lastChild, key: '' }; }
  return tagPool[i];
}
const proj = new THREE.Vector3();
function updateLabels() {
  const items = [];
  if (state === 'play' && inside) {
    for (const n of corridor.npcs) {
      const dx = n.x - player.x, dz = n.z - player.z, d = dx * dx + dz * dz;
      if (d < 16 ** 2) items.push({ x: n.x, y: 2.05, z: n.z, d, name: n.name, sub: n.course, bub: n.talkT > 0 ? n.bubble : '' });
    }
  } else if (state === 'play') {
    for (const n of crowd.npcs) {
      const dx = n.x - player.x, dz = n.z - player.z, d = dx * dx + dz * dz;
      if (d < 22 ** 2 || n.talkT > 0 && d < 40 ** 2) items.push({ x: n.x, y: n.person.root.position.y + (n.sit ? 1.65 : 2.05), z: n.z, d, name: n.name, sub: n.course, bub: n.talkT > 0 ? n.bubble : '' });
    }
    const td = (timState.x - player.x) ** 2 + (timState.z - player.z) ** 2;
    if (td < 30 ** 2) items.push({ x: timState.x, y: 2.25, z: timState.z, d: td, name: 'Tim the Beaver', sub: '', bub: timState.talkT > 0 ? timState.bubble : '' });
    for (const mk of markerList()) {
      const d = Math.hypot(mk.x - player.x, mk.z - player.z);
      if (mk.pin && d < 4.5) continue;
      if (mk.activity && (d > 65 || atActivity(mk.activity.position))) continue;
      if (d < 600) items.push({ x: mk.x, y: mk.y ?? 4, z: mk.z, d: 0, name: mk.label, sub: `${Math.round(d)} m`, marker: true });
    }
  }
  items.sort((a, b) => a.d - b.d);
  const W = innerWidth, H = innerHeight; let used = 0;
  for (const it of items) {
    if (used >= 12) break;
    proj.set(it.x, it.y, it.z).project(camera);
    if (proj.z > 1 || proj.z < -1) continue;
    const sx = (proj.x * 0.5 + 0.5) * W, sy = (-proj.y * 0.5 + 0.5) * H;
    if (sx < -100 || sx > W + 100 || sy < -100 || sy > H + 100) continue;
    const t = tag(used++);
    if (t.el.hidden) t.el.hidden = false;
    if (t.marker !== !!it.marker) {
      t.marker = !!it.marker;
      t.el.classList.toggle('marker', t.marker);
    }
    const key = it.name + '|' + it.sub + '|' + it.bub;
    if (t.key !== key) {
      t.key = key;
      t.nm.innerHTML = '';
      t.nm.append(it.name); if (it.sub) { const s = document.createElement('span'); s.textContent = ' · ' + it.sub; t.nm.append(s); }
      t.bub.hidden = !it.bub; t.bub.textContent = it.bub;
    }
    t.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
  }
  for (let i = used; i < tagPool.length; i++) {
    if (!tagPool[i].el.hidden) tagPool[i].el.hidden = true;
  }
}

// ------------------------------------------------------------------ activities
const ACTS = {};
let run = null, hackProp = null, lastEndedRun = null;
const recentRunResults = Object.create(null);
const HACKS = ['cruiser', 'firetruck', 'cone'];
const HACK_NAMES = { cruiser: 'a police cruiser', firetruck: 'a fire truck', cone: 'a giant traffic cone' };
const FOOD_REFS = ['10', '32', 'W20', '26', '76', 'E14', '4', '50', 'W16', '14', '66', 'E52', '2', '6', '8', '54', 'W79', 'W7', 'E25', '16', '56', '68', '36', '34', 'E62', 'E51', 'W1', 'W4', '1', '3', '5', '7', '13', '24', '46', 'E15', 'E17', 'E19', 'E23', 'W11', 'W31', 'W35'];
const FOODS = ['pizza', 'bagels', 'dumplings', 'burritos', 'cookies', 'sandwiches', 'samosas', 'donuts', 'pad thai', 'cupcakes', 'leftover catering'];
const TOUR = [
  { id: 'killian', name: 'Killian Court' }, { id: 'lobby7', name: 'Lobby 7', ref: '7' }, { id: 'stata', name: 'Stata Center', ref: '32' },
  { id: 'green', name: 'Green Building', ref: '54' }, { id: 'kresge', name: 'Kresge Auditorium', ref: 'W16' }, { id: 'chapel', name: 'MIT Chapel', ref: 'W15' },
  { id: 'stud', name: 'Student Center', ref: 'W20' }, { id: 'baker', name: 'Baker House', ref: 'W7' }, { id: 'simmons', name: 'Simmons Hall', ref: 'W79' },
  { id: 'briggs', name: 'Briggs Field', area: 'Briggs Field' }, { id: 'media', name: 'Media Lab', ref: 'E14' }, { id: 'koch', name: 'Koch Institute', ref: '76' },
  { id: 'bridge', name: 'Harvard Bridge' }, { id: 'dome', name: 'Top of the Great Dome' }, { id: 'corridor', name: 'Infinite Corridor' },
];
const ACH = {
  dip: ['Took a dip', 'Fell into the Charles River.'],
  smoot: ['Measured in smoots', 'Crossed the Harvard Bridge in a timed run.'],
  dome: ['Hacker', 'Put a hack on top of the Great Dome.'],
  food: ['Free food champion', 'Grabbed five free-food drops in a row.'],
  tim: ['Found Tim', 'Said hi to Tim the Beaver.'],
  green: ['Above it all', 'Stood on the roof of the Green Building.'],
  climber: ['Wall climber', 'Climbed more than 30 m in one go.'],
  boston: ['Across the river', 'Walked into Boston.'],
  tour: ['Tour guide', 'Visited every stop on the campus tour.'],
  sprint: ['Infinite and beyond', 'Ran the whole Infinite Corridor in a timed sprint.'],
  mithenge: ['MIThenge', 'Watched the sunset line up with the Infinite Corridor.'],
  rats: ['Brass Rat collector', 'Found all twelve Brass Rats hidden around campus.'],
  fieldGuide: ['Campus architecture observer', 'Answered all four on-location field guide questions.'],
  photography: ['Campus photographer', 'Captured all three campus photo challenge subjects.'],
};

function setupActivities() {
  const br = world.bridge;
  const gd = world.greatDome;
  if (br) ACTS.smoot = { id: 'smoot', name: 'Smoot the Bridge', start: br.walkPointAt(br.L, -1), finish: br.walkPointAt(0, -1) };
  if (gd) ACTS.dome = { id: 'dome', name: 'Hack the Dome', start: { x: killian.x, z: killian.z } };
  ACTS.food = { id: 'food', name: 'Free Food Run' };
  ACTS.bikeCircuit = { id: 'bikeCircuit', name: 'Campus Bike Circuit' };
  ACTS.sprint = { id: 'sprint', name: 'Infinite Sprint' };
  ACTS.mithenge = { id: 'mithenge', name: 'Watch MIThenge' };
  for (const a of Object.values(ACTS)) if (a.start) { a.marker = makeMarker(0xe25569); a.marker.userData.act = true; a.marker.position.set(a.start.x, a.start.y ?? world.groundAt(a.start.x, a.start.z, 5), a.start.z); }
  for (let i = TOUR.length - 1; i >= 0; i--) if (TOUR[i].ref && !world.byRef.has(TOUR[i].ref)) TOUR.splice(i, 1);
  ACTS.foodRefs = FOOD_REFS.filter((r) => world.byRef.has(r));
}
function markerList() {
  const out = [];
  if (run && run.target) out.push(run.target);
  else if (!run) for (const a of [ACTS.smoot, ACTS.dome]) if (a) out.push({ x: a.start.x, z: a.start.z, y: 4, label: a.name, activity: a.marker });
  if (waypoint) out.push({ ...waypoint, y: (waypoint.y ?? 0) + 3, label: waypoint.name || 'Waypoint', pin: true });
  return out;
}
function smootsAt(x, z) { return world.bridge.stationAt(x, z) / SMOOT; }

function showRunTracker() {
  $('tracker').hidden = false; $('tName').textContent = run.name;
  if (run.countdown) toast(run.name, 'Get ready…');
  trackGame('level_start', { level_name: run.kind });
}

function startRun(id) {
  if (id === 'food' && (inside || flight || player.swimming)) { toast('Free Food Run', 'Head outdoors onto campus before starting.'); return; }
  if (id === 'bikeCircuit') {
    if (state !== 'play' || inside || flight || player.swimming) { toast('Campus Bike Circuit', 'Head outdoors before starting.'); return; }
    const route = resolveBikeCircuit(campusDirectory(world, landmarks, []), place => {
      const p = mapLanding(world, traffic, place.x, place.z, place);
      return p && freeGroundSpot(p.x,p.z,p.y,.45,player.heading) ? p : null;
    });
    if (!route) { toast('Campus Bike Circuit', 'One of the four outdoor checkpoints is blocked. Try again later.'); return; }
    if (run) endRun(false);
    closeOverlays();
    const first = route[0];
    teleport(first.x,first.z,Math.atan2(route[1].x-first.x,route[1].z-first.z),true,first.y);
    cam.yaw = player.heading + Math.PI;
    callBike();
    run = {kind:'bikeCircuit',name:'Campus Bike Circuit',t:0,countdown:0,route,next:0,started:false};
    run.marker = makeMarker(0xffc93c);
    setBikeCircuitTarget();
    showRunTracker();
    toast(run.name, touch.active ? 'Call a bike if needed, mount with Action, then ride into the first marker.' : 'Press B to call a bike if needed, E to mount, then ride into the first marker.');
    return;
  }
  if (id === 'mithenge') { if (timedTravelLocked(run)) endRun(false, 'You left the timed activity.'); watchMIThenge(); return; }
  if (run) endRun(false);
  closeOverlays();
  if (id === 'sprint') {
    enterCorridor('sprint');
    run = { kind: 'sprint', name: 'Infinite Sprint', t: 0, countdown: 3 };
    showRunTracker();
    return;
  }
  for (const a of Object.values(ACTS)) if (a.marker) a.marker.visible = false;
  if (id === 'smoot') {
    const a = ACTS.smoot; teleport(a.start.x, a.start.z, Math.atan2(-world.bridge.ux, -world.bridge.uz)); cam.yaw = player.heading + Math.PI;
    run = { kind: 'smoot', name: 'Smoot the Bridge', t: 0, countdown: 3, target: { ...a.finish, y: a.finish.y + 3, label: 'Boston end' } };
  } else if (id === 'dome') {
    const gd = world.greatDome;
    teleport(killian.x, killian.z, Math.atan2(gd.cx - killian.x, gd.cz - killian.z)); cam.yaw = player.heading + Math.PI; cam.pitch = 0.18;
    const kind = HACKS[progress.hacks.length % HACKS.length];
    run = { kind: 'dome', name: 'Hack the Dome', t: 0, countdown: 3, hack: kind, target: { x: gd.cx, z: gd.cz, y: gd.top + 2, label: 'Great Dome' } };
  } else if (id === 'food') {
    run = { kind: 'food', name: 'Free Food Run', t: 0, countdown: 0, got: 0, target: null, left: 0, icon: null, visited: new Set() };
    if (!nextFood()) return;
  }
  showRunTracker();
}
function setBikeCircuitTarget() {
  const p = run.route[run.next];
  run.target = {x:p.x,z:p.z,y:p.y+3,label:`${run.next+1}/${run.route.length} · ${p.name}`};
  run.marker.position.set(p.x,p.y,p.z);
}
function nextFood() {
  const drop = chooseFoodDrop(ACTS.foodRefs, run.visited, player, ref => world.byRef.get(ref), foodSpot);
  if (!drop) {
    endRun(false, 'No nearby outdoor food drop is available. Try again from central campus.');
    return false;
  }
  const {ref, building: pick, spot, distance: d} = drop;
  run.visited.add(ref);
  const food = FOODS[Math.floor(Math.random() * FOODS.length)];
  run.left = Math.round(16 + d / 4.4); run.food = food;
  run.target = { x: spot.x, z: spot.z, y: spot.y + 3.2, groundY: spot.y, label: `Free ${food} · Bldg ${pick.ref}` };
  run.where = pick.label ? `Building ${pick.ref} (${pick.label})` : `Building ${pick.ref}`;
  if (run.marker) { scene.remove(run.marker); }
  run.marker = makeMarker(0xffc93c, pizzaBox()); run.marker.position.set(spot.x, spot.y, spot.z);
  toast('Free food list', `Free ${food} outside ${run.where}. ${run.left} seconds before it is gone.`);
  return true;
}
function foodSpot(g) {
  const parts = [...g.parts].filter((p) => p.base < 1).sort((a, b) => b.area - a.area);
  for (const b of parts.slice(0, 3)) {
    const r = b.ring, n = r.length;
    let area = 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; area += r[i] * r[j + 1] - r[j] * r[i + 1]; }
    const sg = area > 0 ? 1 : -1; const start = Math.floor(Math.random() * n / 2) * 2;
    for (let k = 0; k < n; k += 2) {
      const i = (start + k) % n, j = (i + 2) % n;
      const dx = r[j] - r[i], dz = r[j + 1] - r[i + 1]; const len = Math.hypot(dx, dz); if (len < 5) continue;
      const nx = sg * dz / len, nz = -sg * dx / len;
      const x = (r[i] + r[j]) / 2 + nx * 3.2, z = (r[i + 1] + r[j + 1]) / 2 + nz * 3.2;
      const y = walkingHeight(world, x, z, null, 1.2);
      if (y == null || !world.isLand(x,z) || traffic.carAt(x,z,1.2,y)) continue;
      // Require clear ground farther out from the building facade.
      // This avoids courtyards/edges immediately blocked by another wall.
      if (walkingHeight(world, x+nx*2, z+nz*2, y, .55) == null) continue;
      return { x, z, y };
    }
  }
  return null;
}
// Round once to tenths before splitting minutes/seconds so 59.96 is 1:00.0.
function formatRunTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const tenths = Math.round(seconds * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths % 600 / 10)).padStart(2, '0')}.${tenths % 10}`;
}
function updateRun(dt) {
  if (!run) return;
  if (run.countdown > 0) {
    run.countdown -= dt;
    $('tTime').textContent = run.countdown > 0 ? 'Ready ' + Math.ceil(run.countdown) : 'Go!';
    player.vx = player.vz = 0;
    if (run.kind === 'smoot') { const a = ACTS.smoot; player.x = a.start.x; player.z = a.start.z; player.y = a.start.y; player.vy = 0; }
    if (run.kind === 'sprint') { player.x = 0.6; player.z = 0; }
    $('tObj').textContent = run.kind === 'smoot' ? 'Follow the sidewalk markings down to zero in Boston.' : run.kind === 'sprint' ? 'Run the whole Infinite Corridor to the Building 8 doors.' : `Climb onto the Great Dome and leave ${HACK_NAMES[run.hack]} on top.`;
    return;
  }
  if (run.kind !== 'bikeCircuit' || run.started) run.t += dt;
  const fmt = formatRunTime;
  if (run.kind === 'smoot') {
    const s = smootsAt(player.x, player.z); const done = clamp(364.4 - s, 0, 364.4);
    $('tTime').textContent = fmt(run.t);
    $('tObj').textContent = 'Follow the sidewalk markings down to zero in Boston.';
    $('tProg').textContent = `${done.toFixed(1)} / 364.4 smoots · ${(done * SMOOT).toFixed(0)} m`;
    $('tBar').style.width = (done / 364.4 * 100).toFixed(1) + '%';
    const result = smootRunState(player, s, world.bridge.offsetAt(player.x, player.z), world.bridge.roadHeightAt(player.x, player.z));
    if (result === 'left') endRun(false, 'You left the bridge. That run is over.');
    else if (result === 'complete') {
      const best = progress.best.smoot; const nb = !best || run.t < best;
      if (nb) progress.best.smoot = run.t; saveProgress(); unlock('smoot');
      endRun(true, `364.4 smoots and one ear in ${fmt(run.t)}${nb ? '. New personal best!' : `. Best: ${fmt(best)}`}`);
    }
  } else if (run.kind === 'dome') {
    const gd = world.greatDome;
    $('tTime').textContent = fmt(run.t);
    $('tObj').textContent = `Climb onto the Great Dome and leave ${HACK_NAMES[run.hack]} on top. Hold Space against a wall to climb.`;
    $('tProg').textContent = `Height ${Math.max(0, player.y).toFixed(1)} m of ${gd.top.toFixed(1)} m`;
    $('tBar').style.width = clamp(player.y / gd.top * 100, 0, 100).toFixed(1) + '%';
    if (Math.hypot(player.x - gd.cx, player.z - gd.cz) < Math.max(2.5, gd.R * 0.55) && player.y > gd.top - 1.2) {
      progress.hacks.push(run.hack); const best = progress.best.dome; const nb = !best || run.t < best; if (nb) progress.best.dome = run.t; saveProgress();
      placeHack(run.hack); unlock('dome');
      endRun(true, `You left ${HACK_NAMES[run.hack]} on the Great Dome in ${fmt(run.t)}${nb ? '. New personal best!' : ''}`);
    }
  } else if (run.kind === 'sprint') {
    $('tTime').textContent = fmt(run.t);
    $('tObj').textContent = 'Run the whole Infinite Corridor to the Building 8 doors.';
    const done = clamp(player.x, 0, CORRIDOR_LEN);
    $('tProg').textContent = `${done.toFixed(0)} / ${CORRIDOR_LEN} m · Building ${corridor.where(player.x)}`;
    $('tBar').style.width = (done / CORRIDOR_LEN * 100).toFixed(1) + '%';
    if (!inside) endRun(false, 'You left the corridor. That run is over.');
    else if (player.x >= CORRIDOR_LEN - 0.5) {
      const best = progress.best.sprint; const nb = !best || run.t < best; if (nb) progress.best.sprint = run.t; saveProgress(); unlock('sprint');
      endRun(true, `251 meters of Infinite Corridor in ${fmt(run.t)}${nb ? '. New personal best!' : `. Best: ${fmt(best)}`}`);
    }
  } else if (run.kind === 'bikeCircuit') {
    if (inside || player.swimming) { endRun(false, 'Stay outdoors and out of the river during the bicycle circuit.'); return; }
    const p = run.route[run.next];
    $('tTime').textContent = run.started ? fmt(run.t) : 'Ready';
    $('tObj').textContent = !player.riding ? 'Call your bike and mount it to ride through the checkpoint.' : `Ride to ${p.name}. Follow the gold marker; instant travel is disabled.`;
    $('tProg').textContent = `${run.next} of ${run.route.length} checkpoints · ${activityBearingText(waypointBearing(player,p,cam.yaw),inside)}`;
    $('tBar').style.width = (run.next / run.route.length * 100) + '%';
    if (bikeCheckpointReached(player,p)) {
      run.started = true; run.next++;
      if (run.next === run.route.length) {
        const best = progress.best.bikeCircuit, nb = !best || run.t < best;
        if (nb) progress.best.bikeCircuit = run.t;
        saveProgress(); endRun(true,`All four checkpoints in ${fmt(run.t)}${nb ? '. New personal best!' : ''}`);
      } else { setBikeCircuitTarget(); toast('Campus Bike Circuit', `Next: ${run.route[run.next].name}`); }
    }
  } else if (run.kind === 'food') {
    run.left -= dt;
    $('tTime').textContent = `${Math.max(0, run.left).toFixed(1)}s`;
    $('tObj').textContent = `Free ${run.food} outside ${run.where}.`;
    $('tProg').textContent = `${run.got} of 5 grabbed${inside ? ' · Return outdoors' : ' · ' + activityBearingText(waypointBearing(player,run.target,cam.yaw),inside)}`;
    $('tBar').style.width = (run.got / 5 * 100) + '%';
    if (run.marker?.userData.icon) run.marker.userData.icon.rotation.y += dt * 1.5;
    if (Math.hypot(run.target.x - player.x, run.target.z - player.z) < 3.2 && Math.abs(player.y - run.target.groundY) < 2 && !inside && !player.swimming) {
      run.got++;
      if (run.got >= 5) {
        const best = progress.best.food; const nb = !best || run.t < best; if (nb) progress.best.food = run.t; saveProgress(); unlock('food');
        endRun(true, `Five free-food drops in ${fmt(run.t)}${nb ? '. New personal best!' : ''}`);
      } else { toast(`Got the ${run.food}`, `${run.got} of 5.`); nextFood(); }
    } else if (run.left <= 0) {
      progress.best.foodMax = Math.max(progress.best.foodMax || 0, run.got); saveProgress();
      endRun(false, `Too slow. Someone else got the ${run.food}. You grabbed ${run.got} of 5.`);
    }
  }
}
function endRun(success, msg) {
  if (!run) return;
  trackGame('level_end', { level_name: run.kind, success, run_seconds: Math.round(run.t) });
  if (msg && ['smoot', 'dome', 'sprint', 'food', 'bikeCircuit'].includes(run.kind)) {
    lastEndedRun = run.kind;
    // Keep a read-only summary for this visit, independent of saved scores.
    recentRunResults[run.kind] = {success, t: run.t, msg, got: run.got,
      best: progress.best[run.kind]};
  }
  if (run.marker) scene.remove(run.marker);
  run = null; $('tracker').hidden = true;
  for (const a of Object.values(ACTS)) if (a.marker) a.marker.visible = true;
  if (msg) toast(success ? 'Run complete' : 'Run over', msg, 5);
}
// Reuse the regular activity button rather than inventing another start path.
// Bridge and dome attempts still require going to their starting markers.
function addRetryButton(foot, body) {
  const id = lastEndedRun;
  if (run || !id || !ACTS[id]) return;
  const normal = body.querySelector(`[data-start="${id}"]`);
  if (!normal) return;
  const retry = document.createElement('button');
  retry.className = 'btn small';
  retry.textContent = `Retry ${ACTS[id].name}`;
  retry.onclick = () => { if (!run) normal.click(); };
  foot.appendChild(retry);
}
function describeRunResult(result) {
  if (!result) return '';
  const elapsed = formatRunTime(result.t);
  let line = `${result.success ? 'Completed' : 'Not completed'} · ${elapsed}`;
  if (Number.isFinite(result.got)) line += ` · ${result.got} of 5 drops`;
  if (result.success && Number.isFinite(result.best) && result.best > 0) {
    const diff = result.t - result.best;
    // Avoid implying a 0.0-second difference means a new raw-time record.
    if (diff < .05) line += ' · Matches personal best at displayed precision';
    else line += ` · +${formatRunTime(diff)} vs personal best`;
  }
  return line;
}
function placeHack(kind) {
  const gd = world.greatDome; if (!gd) return;
  if (hackProp) scene.remove(hackProp);
  hackProp = buildHackProp(kind);
  hackProp.position.set(gd.cx, world.groundAt(gd.cx, gd.cz, gd.top + 1) + .03, gd.cz); hackProp.rotation.y = Math.atan2(axis.x, axis.z);
  scene.add(hackProp);
}
let tourCheckT = 0;
function checkTour() {
  const atGrade = !inside && groundTourVisit(player, world.groundSurfaceAt(player.x, player.z));
  for (const s of TOUR) {
    if (progress.tour[s.id]) continue;
    if (inside !== (s.id === 'corridor')) continue;
    let hit = false;
    if (s.id === 'corridor') hit = true;
    if (s.id === 'killian') hit = atGrade && Math.hypot(player.x - killian.x, player.z - killian.z) < 45;
    else if (s.id === 'bridge') hit = world.bridge?.onDeck(player.x, player.z) && !player.swimming && Math.abs(player.y - world.bridge.roadHeightAt(player.x, player.z)) <= 2 && Math.abs(smootsAt(player.x, player.z) - 182.2) < 40;
    else if (s.id === 'dome') { const gd = world.greatDome; hit = gd && Math.hypot(player.x - gd.cx, player.z - gd.cz) < gd.R + 1 && player.y > gd.wallTop - 0.5; }
    else if (s.area) hit = atGrade && world.areaAt(player.x, player.z) === s.area;
    else if (s.ref) hit = atGrade && world.distToRef(s.ref, player.x, player.z) < 12;
    if (hit) {
      progress.tour[s.id] = true; saveProgress();
      const n = TOUR.filter((t) => progress.tour[t.id]).length;
      toast('Campus tour', `${s.name} · ${n} of ${TOUR.length} stops`);
      if (n === TOUR.length) unlock('tour');
    }
  }
}
function unlock(id) {
  if (progress.ach[id]) return;
  progress.ach[id] = Date.now(); saveProgress();
  trackGame('unlock_achievement', { achievement_id: id });
  toast('Achievement · ' + ACH[id][0], ACH[id][1], 4.5);
}

// ------------------------------------------------------------------ HUD
let toastT = 0, showingArrival = false;
const toastQ = [];
// Travel can take less time than the welcome message. Replace stale location
// hints without interrupting achievements or removing other notifications.
function arrivalToast(k, m, dur = 3.6) {
  if (toastQ[0]?.arrival) toastQ.shift();
  toastQ.unshift({ k, m, dur, arrival: true });
  if (showingArrival || toastT <= 0) nextToast();
}
function toast(k, m, dur = 3.6) { toastQ.push({ k, m, dur }); if (toastT <= 0) nextToast(); }
function nextToast() {
  const t = toastQ.shift(); if (!t) { $('toast').classList.remove('show'); return; }
  showingArrival = !!t.arrival;
  if (/^Achievement|^Run complete/.test(t.k)) sfx.fanfare(); else sfx.chime();
  $('toastK').textContent = t.k; $('toastM').textContent = t.m; $('toast').classList.add('show'); toastT = t.dur;
}
function updateToast(dt) { if (toastT > 0) { toastT -= dt; if (toastT <= 0) { $('toast').classList.remove('show'); setTimeout(() => { if (toastT <= 0) nextToast(); }, 260); } } }

let customAreas = null;
const CUSTOM_AREAS = () => {
  if (customAreas) return customAreas;
  customAreas = [{ n: 'Killian Court', x: killian.x - axis.x * 10, z: killian.z - axis.z * 10, r: 48 }];
  const w16 = world.byRef.get('W16'), w20 = world.byRef.get('W20'), g54 = world.byRef.get('54');
  if (w16 && w20) customAreas.push({ n: 'Kresge Oval', x: (w16.cx + w20.cx) / 2, z: (w16.cz + w20.cz) / 2, r: 38 });
  if (g54) customAreas.push({ n: 'McDermott Court', x: g54.cx, z: g54.cz + 38, r: 30 });
  return customAreas;
};
function district(x, z) {
  if (world.isBoston(x, z)) return 'Back Bay, Boston';
  if (x > 330 && z < -60) return 'Kendall Square';
  if (x > 190) return 'East Campus';
  if (x < -560) return 'West Campus';
  if (x < -150) return z < -170 ? 'Northwest Campus' : 'West Campus';
  if (z < -230) return 'Vassar Street';
  return 'Main Group';
}
const initials = (s) => s.replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
let lastLocKey = '';
let shoreGuide = null;
function swimmingHint(x,z) {
  if (!shoreGuide || time-shoreGuide.time > 4 || time<shoreGuide.time || Math.hypot(x-shoreGuide.x,z-shoreGuide.z)>10) {
    shoreGuide={x,z,time,target:nearbyShore({x,z},(px,pz)=>isShoreLand(world,px,pz))};
  }
  const bearing=waypointBearing({x,z},shoreGuide.target,cam.yaw);
  return bearing ? `Dry land ${waypointDistance(bearing.metres)} · ${bearing.direction.toLowerCase()} (direct)` : 'Swimming · use M / Map to locate land';
}
function updateLocation() {
  const x = player.x, z = player.z;
  if (inside) {
    let name = 'Infinite Corridor', sub = `Building ${corridor.where(x)} · ${Math.round(clamp(x, 0, CORRIDOR_LEN))} of ${CORRIDOR_LEN} m`;
    if (x < 22) { name = 'Lobby 7'; sub = '77 Massachusetts Avenue'; }
    else if (x > 98 && x < 124 && (z > 2 || z < -2)) { name = 'Lobby 10'; sub = 'Under the Great Dome'; }
    if (corridor.mithenge > 0.3) sub = 'MIThenge: the sun is lined up with the corridor';
    $('locBadge').textContent = '∞'; $('locBadge').className = 'badge'; $('locName').textContent = name; $('locSub').textContent = sub;
    const key = '∞' + name; if (key !== lastLocKey) { lastLocKey = key; const p = $('plate'); p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); }
    return;
  }
  let badge = '', cls = 'place', name = '', sub = district(x, z);
  if (!player.swimming) shoreGuide=null;
  const roofB = player.onGround && player.y > 2.5 ? world.solidAt(x, player.y - 0.3, z) : null;
  if (player.swimming) { badge = '≈'; cls = 'water'; name = 'Charles River'; sub = swimmingHint(x,z); }
  else if (world.bridge?.onDeck(x, z)) { badge = 'HB'; cls = 'water'; name = 'Harvard Bridge'; sub = `${clamp(smootsAt(x, z), 0, 364.4).toFixed(1)} smoots from Boston`; }
  else if (world.bcsAtrium?.contains(player)) {
    badge = '46'; cls = ''; name = 'Brain and Cognitive Sciences'; sub = world.bcsAtrium.location(player);
  } else if (roofB && (roofB.ref || roofB.name)) {
    const g = world.byRef.get(roofB.ref);
    badge = roofB.ref || initials(roofB.name); cls = roofB.ref ? '' : 'place';
    name = 'Roof of ' + (roofB.ref ? (g?.label || `Building ${roofB.ref}`) : roofB.name); sub = `${player.y.toFixed(0)} m up · ${district(x, z)}`;
  } else {
    const ca = CUSTOM_AREAS().find((a) => Math.hypot(x - a.x, z - a.z) < a.r);
    const nb = world.nearestBuilding(x, z, 9);
    const area = ca ? ca.n : world.areaAt(x, z);
    if (area) { badge = initials(area); cls = 'place'; name = area; }
    else if (nb && nb.b.ref) { const g = world.byRef.get(nb.b.ref); badge = nb.b.ref; cls = ''; name = g?.label || `Building ${nb.b.ref}`; sub = (nb.d === 0 ? 'Inside the walls, somehow' : `Building ${nb.b.ref}`) + ' · ' + district(x, z); }
    else {
      const st = world.streetAt(x, z);
      if (st) { badge = initials(st.n); cls = 'street'; name = st.n; }
      else if (nb && nb.b.name) { badge = initials(nb.b.name); cls = 'place'; name = nb.b.name; }
      else { badge = initials(sub); cls = 'place'; name = sub; sub = 'Cambridge, MA'; if (world.isBoston(x, z)) sub = 'Boston, MA'; }
    }
  }
  const key = badge + name;
  $('locBadge').textContent = badge; $('locBadge').className = 'badge ' + cls;
  $('locName').textContent = name; $('locSub').textContent = sub;
  if (key !== lastLocKey) { lastLocKey = key; const p = $('plate'); p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); }
}
function fmtClock(min) {
  const m = ((min % 1440) + 1440) % 1440; let h = Math.floor(m / 60); const mm = Math.floor(m % 60);
  const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(mm).padStart(2, '0')} ${ap}`;
}
let weatherOverride = null;
function weatherKind() { if (weatherOverride) return weatherOverride; return resolvePrecipitation(weather.kind, settings.snow, settings.rain); }
function updateClock() {
  $('clock').textContent = mithengePreview ? 'Preview · '+fmtClock(mithengePreview.clock) : fmtClock(gameMinutes);
  $('weather').textContent = mithengePreview ? 'Clear sky · simulated November' : `${weatherKind()} · ${tempAt(weather, gameMinutes)}°F`;
}

// ------------------------------------------------------------------ minimap & big map
function drawMinimap() {
  const g = miniContext, W = miniCanvas.width, H = miniCanvas.height;
  if (inside) {
    drawCorridorMap(g,W,H,player,timedTravelLocked(run)?null:corridorGuide,true);
    return;
  }
  if (world.bcsAtrium?.contains(player)) {
    world.bcsAtrium.drawMinimap(g,W,H,player);
    return;
  }
  const mp = world.map; const scale = (W / 176) * 0.55 * (player.riding ? 0.8 : 1);
  const rot = settings.northUp ? 0 : cam.yaw;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#cfc9bd'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H / 2); g.rotate(rot); g.scale(scale, scale);
  const px = player.x - mp.x0, pz = player.z - mp.z0;
  const radius = Math.hypot(W, H) / (2 * scale) + 2;
  const left = Math.max(0, Math.floor(px - radius)), right = Math.min(mp.canvas.width, Math.ceil(px + radius));
  const top = Math.max(0, Math.floor(pz - radius)), bottom = Math.min(mp.canvas.height, Math.ceil(pz + radius));
  if (right > left && bottom > top) {
    g.drawImage(mp.canvas, left, top, right - left, bottom - top, left - px, top - pz, right - left, bottom - top);
  }
  // markers
  for (const mk of markerList()) {
    let dx = mk.x - player.x, dz = mk.z - player.z; const d = Math.hypot(dx, dz); const lim = (W / 2 - 10) / scale;
    if (d > lim) { dx = dx / d * lim; dz = dz / d * lim; }
    g.fillStyle = mk.pin ? '#1f6fd1' : run ? '#e5a800' : '#a31f34';
    g.beginPath(); g.arc(dx, dz, 6 / scale, 0, TAU); g.fill(); g.lineWidth = 2 / scale; g.strokeStyle = '#fff'; g.stroke();
  }
  g.fillStyle = '#5a6270';
  const dot = 2.2 / scale;
  g.beginPath();
  for (const n of crowd.npcs) {
    const dx = n.x - player.x, dz = n.z - player.z;
    if (Math.abs(dx) >= radius + dot || Math.abs(dz) >= radius + dot) continue;
    g.moveTo(dx + dot, dz);
    g.arc(dx, dz, dot, 0, TAU);
  }
  g.fill();
  if (bike.root.visible && !player.riding) { g.fillStyle = '#a31f34'; g.fillRect(bike.x - player.x - 3 / scale, bike.z - player.z - 3 / scale, 6 / scale, 6 / scale); }
  g.rotate(-player.heading);
  g.fillStyle = '#a31f34'; g.strokeStyle = '#fff'; g.lineWidth = 2 / scale;
  g.beginPath(); g.moveTo(0, 9 / scale); g.lineTo(6 / scale, -6 / scale); g.lineTo(0, -3 / scale); g.lineTo(-6 / scale, -6 / scale); g.closePath(); g.fill(); g.stroke();
  g.restore();
  // north tick
  g.save(); g.translate(W / 2, H / 2); g.rotate(rot); g.translate(0, -(H / 2 - 12 * (W / 176)));
  g.fillStyle = '#16181c'; g.font = `700 ${12 * (W / 176)}px "Barlow Condensed", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.rotate(-rot); g.fillText('N', 0, 0); g.restore();
}

const bigmap = { cx: 0, cz: 0, zoom: 0.6 };
let resetMapSearch, resetMapDiscovery, refreshMapTrips, mapPlaces, mapStreetSegments, mapProblem = '';
const mapTrips = createMapTripHistory();
let mapRoute = null, routeRequested = false;
function clearRoutePreview() { mapRoute = null; routeRequested = false; }
function routeConnector(from, to) {
  let y = Number.isFinite(from.y) ? from.y : world.groundSurfaceAt(from.x,from.z);
  const n = Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.45));
  for(let i=0;i<=n;i++) {
    const x=from.x+(to.x-from.x)*i/n,z=from.z+(to.z-from.z)*i/n;
    y=walkingHeight(world,x,z,y,.45);
    if(y===null || traffic.carAt(x,z,.45,y))return false;
  }
  return true;
}
const mapFocus = createMapFocus($('mapView'), $('bigmap'), {fallback:()=>canvas, touchActive:()=>touch.active});
function selectDestination(x, z, place) {
  clearRoutePreview();
  const target = mapLanding(world, traffic, x, z, place);
  waypoint = target && { ...target, name: place?.name, lookX: place?.lookX, lookZ: place?.lookZ, ref: place?.ref, entry: place?.entry };
  mapProblem = target ? '' : 'No walkable ground nearby. Pick a spot on land.';
  setWaypointMarker();
  if (place) {
    bigmap.cx = target?.x ?? x; bigmap.cz = target?.z ?? z;
    bigmap.zoom = Math.max(1.55, bigmap.zoom);
  }
  drawBigMap();
}
function openMap() {
  if (state !== 'play' || !$('mapView').hidden) return;
  if (inside) {
    if (timedTravelLocked(run)) { toast('Indoor map', 'The indoor map is unavailable during timed activities.'); return; }
    if (flight || photo) { toast('Indoor map', 'Return to normal walking mode to use the indoor map.'); return; }
    openPanel('corridorMap'); return;
  }
  stowHarpoon();
  document.exitPointerLock?.();
  mapFocus.remember();
  bigmap.cx = player.x; bigmap.cz = player.z; bigmap.zoom = Math.max(bigmap.zoom, 0.6);
  if (!mapPlaces) {
    mapPlaces = campusDirectory(world, landmarks, CUSTOM_AREAS());
    mapStreetSegments = streetLabelSegments(world.data.R);
    resetMapSearch = mapSearch($('mapSearch'), $('mapResults'), mapPlaces, p => selectDestination(p.x, p.z, p), mapFocus.returnToMap);
    resetMapDiscovery = bindMapDiscovery($('mapDiscover'), $('mapDiscoverResults'), mapPlaces, p => { resetMapSearch(); selectDestination(p.x,p.z,p); }, mapFocus.returnToMap, () => { resetMapSearch(); drawBigMap(); });
    refreshMapTrips = bindMapTrips($('mapTrips'),mapTrips,p => { resetMapSearch(); resetMapDiscovery(); selectDestination(p.x,p.z,p); },mapFocus.returnToMap);
    $('mapSearch').addEventListener('focus', () => { resetMapDiscovery(); drawBigMap(); });
    $('mapSearch').addEventListener('input', () => { resetMapDiscovery(); drawBigMap(); });
  }
  clearRoutePreview();
  mapProblem = ''; resetMapSearch(); resetMapDiscovery?.(); refreshMapTrips?.();
  $('mapView').hidden = false; releasePlayerInput(); resizeBigMap(); drawBigMap();
  mapFocus.enter();
  trackGame('map_open');
}
function resizeBigMap() { const c = $('bigmap'); const dpr = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * dpr | 0; c.height = innerHeight * dpr | 0; }
function drawBigMap() {
  const c = $('bigmap'), g = c.getContext('2d'); const dpr = c.width / innerWidth || 1; const W = c.width, H = c.height;
  const mp = world.map; const z = bigmap.zoom * dpr;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#cfc9bd'; g.fillRect(0, 0, W, H);
  g.setTransform(z, 0, 0, z, W / 2 - bigmap.cx * z, H / 2 - bigmap.cz * z);
  g.imageSmoothingEnabled = true;
  g.drawImage(mp.canvas, mp.x0, mp.z0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const toS = (x, zz) => [W / 2 + (x - bigmap.cx) * z, H / 2 + (zz - bigmap.cz) * z];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // Reserve screen space for destinations first. Add building numbers
  // and place names only when their actual text rectangles fit.
  const travelLocked = timedTravelLocked(run);
  $('mapTravel').disabled = !waypoint || travelLocked;
  $('mapRoute').disabled = !waypoint || travelLocked || !!flight || player.swimming || player.climbing;
  $('mapRoute').textContent = routeRequested ? 'Hide walking preview' : 'Preview walk';
  $('mapRoute').setAttribute('aria-pressed',String(routeRequested));
  $('mapActions').hidden = !waypoint && !mapProblem && !travelLocked;
  $('mapStatus').textContent = run?.kind === 'bikeCircuit' ? `Bicycle circuit: ${run.next} of ${run.route.length} checkpoints. Gold = next, green = completed, blue-gray = upcoming. Numbers show order, not a route. Instant travel disabled.` : travelLocked ? (mapProblem ? mapProblem + ' ' : '') + 'Instant travel disabled during timed activities. You can still mark a waypoint.' + (waypoint ? ' · ' + (waypoint.name || 'Waypoint') : '') : mapProblem || (waypoint ?
    `${waypoint.name || 'Waypoint'} · ${Math.round(Math.hypot(waypoint.x-player.x,waypoint.z-player.z))} m direct · ${landingDescription(waypoint,waypoint.entry,waypoint.ref)}` : '');
  if(routeRequested && !travelLocked) {
    $('mapStatus').textContent += mapRoute ? ' · Approx. '+Math.round(mapRoute.distance)+' m via simulated mapped paths; stairs/traffic may vary.' : ' · No connected mapped walk found. The direct waypoint remains available.';
    if(mapRoute) {
      g.save();g.lineJoin='round';g.lineCap='round';g.beginPath();
      mapRoute.points.forEach((p,i)=>{const [x,y]=toS(p.x,p.z);if(i)g.lineTo(x,y);else g.moveTo(x,y);});
      g.strokeStyle='#fff';g.lineWidth=7*dpr;g.stroke();g.strokeStyle='#207b66';g.lineWidth=3.5*dpr;g.stroke();g.restore();
    }
  }
  const used = [], labels = [];
  for (const el of document.querySelectorAll('#mapView .map-title, #mapClose, .map-tools, #mapActions, .map-credit')) {
    if (el.hidden) continue;
    const r = el.getBoundingClientRect();
    used.push({ left:r.left*dpr, right:r.right*dpr, top:r.top*dpr, bottom:r.bottom*dpr });
  }
  function label(text, x, y, size, kind) {
    const h = (size + 6) * dpr;
    g.font = `${kind === 'area' || kind === 'street' ? 600 : 700} ${size*dpr}px "IBM Plex Sans", sans-serif`;
    const w = g.measureText(text).width + 10*dpr;
    const left = x - w/2, top = y - h/2;
    if (left < 0 || top < 0 || left+w > W || top+h > H ||
      used.some(r => left < r.right && left+w > r.left && top < r.bottom && top+h > r.top)) return;
    used.push({ left: left-2*dpr, top: top-2*dpr, right: left+w+2*dpr, bottom: top+h+2*dpr });
    labels.push({ kind, x, y, w, h, text, font:g.font });
    return true;
  }
  const pins = markerList();
  // Completed and upcoming checkpoints remain visible without creating
  // navigational waypoints or implying straight lines are traversable roads.
  const circuitStops = run?.kind === 'bikeCircuit' ? circuitMapStops(run.route, run.next) : [];
  for (const stop of circuitStops) {
    if (stop.status === 'next') continue; // the existing active marker takes priority
    const [x,y] = toS(stop.x,stop.z);
    if (x < 0 || y < 0 || x > W || y > H) continue;
    used.push({left:x-11*dpr,right:x+11*dpr,top:y-11*dpr,bottom:y+11*dpr});
    g.beginPath(); g.arc(x,y,9*dpr,0,TAU);
    g.fillStyle = stop.status === 'done' ? '#287d52' : '#526778'; g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2*dpr; g.stroke();
    g.font = `700 ${11*dpr}px "IBM Plex Sans", sans-serif`; g.fillStyle = '#fff'; g.fillText(String(stop.number),x,y);
    label(stop.name,x,y-23*dpr,11,'activity');
  }
  for (const m of pins) {
    const [x,y] = toS(m.x,m.z);
    used.push({ left:x-10*dpr, right:x+10*dpr, top:y-10*dpr, bottom:y+10*dpr });
  }
  for (const m of [...pins].reverse()) {
    const [x,y] = toS(m.x,m.z);
    label(m.label, x, y + (m.activity && m.activity === ACTS.dome?.marker ? 23 : -23)*dpr, 12, m.pin ? 'pin' : 'activity');
  }
  const buildings = mapPlaces.filter(p => p.ref && p.ref.length <= 8 && p.area > (bigmap.zoom > 1 ? 0 : 600))
    .sort((a,b) => b.area - a.area);
  if (bigmap.zoom > .32) for (const p of buildings) {
    const [x,y] = toS(p.lookX,p.lookZ);
    if (x > 0 && y > 0 && x < W && y < H) label(p.ref,x,y,bigmap.zoom > 1.2 ? 14 : 12,'number');
  }
  if (bigmap.zoom > .54) for (const p of mapPlaces) {
    if (p.ref && (bigmap.zoom < 1.55 || p.lookX == null || p.name.startsWith('Building '))) continue;
    const [x,y] = toS(p.lookX ?? p.x,p.lookZ ?? p.z);
    if (x > 0 && y > 0 && x < W && y < H) label(p.name,x,y+(p.ref ? 22*dpr : 0),12,'area');
  }
  // Buildings, places and activity markers take priority over street names.
  // Keep the player symbol clear too.
  const [playerMapX,playerMapY] = toS(player.x,player.z);
  used.push({ left:playerMapX-13*dpr, right:playerMapX+13*dpr, top:playerMapY-13*dpr, bottom:playerMapY+13*dpr });
  placeStreetLabels(mapStreetSegments, toS, W, H, bigmap.zoom, dpr, label);
  for (const {kind,x,y,w,h,text,font} of labels) {
    g.font = font;
    if (kind === 'area' || kind === 'street') {
      g.strokeStyle = '#f7f6edda'; g.lineWidth = 3*dpr; g.lineJoin = 'round';
      g.strokeText(text,x,y); g.fillStyle = kind === 'street' ? '#565b5d' : '#33483e';
    } else {
      g.fillStyle = kind === 'number' ? '#fffdfaee' : kind === 'pin' ? '#165baf' : '#822037';
      g.beginPath(); g.roundRect(x-w/2,y-h/2,w,h,4*dpr); g.fill();
      g.fillStyle = kind === 'number' ? '#78192b' : '#fff';
    }
    g.fillText(text,x,y);
  }
  for (const mk of pins) {
    const [x, y] = toS(mk.x, mk.z);
    g.fillStyle = mk.pin ? '#1f6fd1' : (run?.kind === 'bikeCircuit' && mk === run.target ? '#e3ad37' : '#a31f34'); g.beginPath(); g.arc(x, y, 8 * dpr, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.stroke();
  }
  const [px, py] = toS(player.x, player.z);
  g.save(); g.translate(px, py); g.rotate(-player.heading); g.fillStyle = '#a31f34'; g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr;
  g.beginPath(); g.moveTo(0, 12 * dpr); g.lineTo(8 * dpr, -8 * dpr); g.lineTo(0, -4 * dpr); g.lineTo(-8 * dpr, -8 * dpr); g.closePath(); g.fill(); g.stroke(); g.restore();
}
{
  const c = $('bigmap');
  const pointers = new Map();
  let tap = null;
  const point = (e) => {
    const r = c.getBoundingClientRect();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  };
  const zoomAt = (from, to, factor) => {
    const oldZoom = bigmap.zoom;
    bigmap.zoom = clamp(oldZoom * factor, 0.15, 5);
    bigmap.cx += from.x / oldZoom - to.x / bigmap.zoom;
    bigmap.cz += from.y / oldZoom - to.y / bigmap.zoom;
    drawBigMap();
  };
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  c.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || pointers.size >= 2) return;
    resetMapSearch(); resetMapDiscovery?.();
    const p = point(e);
    tap = pointers.size === 0 ? { id: e.pointerId, ...p } : null;
    pointers.set(e.pointerId, p);
    c.setPointerCapture?.(e.pointerId);
  });
  c.addEventListener('pointermove', (e) => {
    const previous = pointers.get(e.pointerId);
    if (!previous) return;
    const next = point(e);
    if (tap && Math.hypot(next.x - tap.x, next.y - tap.y) >= 6) tap = null;
    pointers.set(e.pointerId, next);
    if (pointers.size === 1) { zoomAt(previous, next, 1); return; }
    const other = [...pointers].find(([id]) => id !== e.pointerId)[1];
    const before = Math.max(1, Math.hypot(previous.x - other.x, previous.y - other.y));
    const after = Math.max(1, Math.hypot(next.x - other.x, next.y - other.y));
    zoomAt(midpoint(previous, other), midpoint(next, other), after / before);
  });
  const clearPointer = (e) => {
    pointers.delete(e.pointerId);
    if (tap?.id === e.pointerId) tap = null;
  };
  c.addEventListener('pointerup', (e) => {
    if (tap?.id === e.pointerId) {
      const p = point(e);
      selectDestination(bigmap.cx + p.x / bigmap.zoom, bigmap.cz + p.y / bigmap.zoom);
    }
    clearPointer(e);
  });
  c.addEventListener('pointercancel', clearPointer);
  c.addEventListener('lostpointercapture', clearPointer);
  c.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = point(e);
    zoomAt(p, p, e.deltaY > 0 ? 0.87 : 1.15);
  }, { passive: false });
  const center = { x: 0, y: 0 };
  bindMapKeyboard(c, {
    pan: (x,z) => zoomAt(center, { x:-x, y:-z }, 1),
    zoom: factor => zoomAt(center, center, factor),
    home: () => { bigmap.cx = player.x; bigmap.cz = player.z; drawBigMap(); },
    mark: () => selectDestination(bigmap.cx, bigmap.cz),
  });
  $('mapPlus').onclick = () => zoomAt(center, center, 1.5);
  $('mapMinus').onclick = () => zoomAt(center, center, 1 / 1.5);
  $('mapHome').onclick = () => { bigmap.cx = player.x; bigmap.cz = player.z; drawBigMap(); };
  $('mapClose').onclick = closeOverlays;
  $('mapRoute').onclick = () => {
    if (!waypoint || timedTravelLocked(run) || flight || player.swimming || player.climbing) return;
    if (routeRequested) clearRoutePreview();
    else {
      routeRequested = true; mapRoute = previewWalkingRoute(world.walkPaths,player,waypoint,routeConnector);
      if(mapRoute) {
        const xs=mapRoute.points.map(p=>p.x),zs=mapRoute.points.map(p=>p.z);
        const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
        bigmap.cx=(x0+x1)/2;bigmap.cz=(z0+z1)/2;
        bigmap.zoom=clamp(Math.min(innerWidth*.62/Math.max(30,x1-x0),innerHeight*.48/Math.max(30,z1-z0)),.15,3);
      }
    }
    drawBigMap();
  };
  $('mapClear').onclick = () => { clearRoutePreview(); waypoint = null; mapProblem = ''; setWaypointMarker(); drawBigMap(); };
  $('mapTravel').onclick = () => {
    if (!waypoint || timedTravelLocked(run)) return;
    // A car may have reached the destination since the player marked it.
    const target = mapLanding(world, traffic, waypoint.x, waypoint.z, {...waypoint,preserveLanding:true});
    if (!target) {
      mapProblem = 'The selected outdoor point is temporarily blocked. Try again or mark another spot.';
      drawBigMap(); return;
    }
    mapProblem = ''; Object.assign(waypoint, target); setWaypointMarker();
    const face = waypoint.lookX == null ? undefined : Math.atan2(waypoint.lookX - target.x, waypoint.lookZ - target.z);
    // Remember only genuine map trips in free outdoor play, without changing
    // the existing travel rules, run state, or persisted save.
    const recordTrip = !run && !flight && !photo && !inside;
    const origin = recordTrip && player.onGround && !player.swimming && !player.climbing &&
      Math.abs(player.y-world.groundSurfaceAt(player.x,player.z)) < .7 ? {x:player.x,z:player.z} : null;
    teleport(target.x, target.z, face, true);
    if (recordTrip) mapTrips.record(origin,waypoint);
    if (face !== undefined) { cam.yaw = face + Math.PI; cam.pitch = 0.10; }
    closeOverlays();
    const canEnter = !run && !flight && !photo && !inside && !player.riding && !player.swimming;
    arrivalToast(waypoint.name || 'Waypoint', waypointArrivalDescription(player,waypoint,canEnter ? findInteraction() : null,canEnter));
  };
}
let wpMarker = null;
// Keep the waypoint visible even when the world's blue marker is behind
// the camera or more than 600 m away. While flying the camera, use its
// own position: the student remains standing where flight started.
function updateWaypointGuide() {
  const walkGuide = $('waypointGuide'), flyGuide = $('flightWaypointGuide');
  if(inside&&corridorGuide&&!photo&&!overlayOpen()&&state==='play'&&!timedTravelLocked(run)){
    const route=corridorGuideStep(player,corridorGuide);
    const bearing=route&&waypointBearing(player,route.next,cam.yaw);
    walkGuide.hidden=!bearing;flyGuide.hidden=true;
    if(!bearing)return;
    const arrow=walkGuide.querySelector('.wp-arrow');arrow.hidden=route.metres<2;arrow.style.transform='rotate('+bearing.angle+'rad)';
    walkGuide.querySelector('.wp-name').textContent=route.target.name;
    walkGuide.querySelector('.wp-detail').textContent=route.metres<2?'At destination · '+route.target.detail:waypointDistance(route.metres)+' modeled walk · '+(bearing.near?'Continue to bend':bearing.direction);
    return;
  }
  const view = waypoint && !inside && !photo && !overlayOpen() && state === 'play';
  walkGuide.hidden = !(view && !flight);
  flyGuide.hidden = !(view && flight);
  if (!view) return;
  const bearing = waypointBearing(flight ? flight.position : player, waypoint, flight ? flight.yaw : cam.yaw);
  if (!bearing) { walkGuide.hidden = flyGuide.hidden = true; return; }
  const el = flight ? flyGuide : walkGuide;
  const title = waypoint.name || 'Waypoint';
  const detail = waypointDistance(bearing.metres) + ' direct · ' + (bearing.near && flight ? 'Above waypoint' : bearing.direction);
  const arrow = el.querySelector('.wp-arrow'), nameEl = el.querySelector('.wp-name'), detailEl = el.querySelector('.wp-detail');
  arrow.style.transform = 'rotate(' + bearing.angle + 'rad)';
  arrow.hidden = bearing.near;
  if (nameEl.textContent !== title) nameEl.textContent = title;
  if (detailEl.textContent !== detail) detailEl.textContent = detail;
}
function setWaypointMarker() {
  if (!waypoint) {
    if (wpMarker) { scene.remove(wpMarker); markers.delete(wpMarker); }
    return;
  }
  if (!wpMarker) wpMarker = makeMarker(0x4a9bff);
  else if (!wpMarker.parent) { scene.add(wpMarker); markers.add(wpMarker); }
  const { x, z } = waypoint;
  waypoint.y = Number.isFinite(waypoint.y) ? waypoint.y : world.groundSurfaceAt(x, z);
  wpMarker.position.set(x, waypoint.y, z);
}

// ------------------------------------------------------------------ panels
let panelKind = null, panelTab = null;
const panelFocus = createPanelFocus($('panel'), {
  close: () => closeOverlays(),
  fallback: () => state === 'title' ? $('btnCustomize') : canvas,
});
function openPanel(kind, tab) {
  stowHarpoon();
  document.exitPointerLock?.();
  panelFocus.remember();
  panelKind = kind; releasePlayerInput();
  const tabs = { corridorMap:[], breaker: DEMOS.map(d=>d.tab), settings: ['Controls', 'Fun mode', 'Display', 'About'], missions: ['Activities', 'Passport', 'Campus tour', 'Brass Rats', 'Field guide', 'Photo challenge', 'Achievements'], customize: [] }[kind];
  panelTab = tab || tabs[0] || null;
  $('panelTitle').textContent = { corridorMap:'Infinite Corridor map', breaker:'Breakerspace · 8-102', settings: 'Settings', missions: 'Activities', customize: 'Your character' }[kind];
  bindPanelTabs($('panelTabs'), $('panelBody'), tabs, panelTab, t => { panelTab = t; renderPanel(); });
  $('panel').hidden = false; renderPanel();
  panelFocus.enter();
}
function closeOverlays() {
  resetMapSearch?.(); resetMapDiscovery?.();
  $('panel').hidden = true; $('mapView').hidden = true; panelKind = null;
  if (state === 'customize') { state = 'title'; $('title').hidden = false; }
  panelFocus.restore();
  mapFocus.restore();
}
$('panelClose').onclick = closeOverlays;
$('panel').addEventListener('pointerdown', (e) => { if (e.target === $('panel')) closeOverlays(); });

const KEYMAP = [
  ['Move', 'WASD / arrows'], ['Run', 'Shift'], ['Jump', 'Space'], ['Climb a wall', 'Hold Space + push into it'], ['Talk, ride, start', 'E'], ['Call a bike', 'B'],
  ['Equip or stow harpoon', 'G'], ['Fire and hold the tether', 'Hold R or left mouse'], ['Reel in faster while swinging', 'Hold Shift'],
  ['Look around', 'Mouse / U O left right / I K up down'], ['Level the view', 'X'], ['Zoom camera', 'Scroll'], ['Camera distance', 'F'], ['First person', 'V'], ['Map', 'M'], ['Activities', 'J'], ['Quit a run', 'Backspace'], ['Fly camera', 'C'], ['Fly up / down', 'Space / Q'], ['Look while flying', 'I J K L / X level'], ['Photo mode', 'P'], ['Hide controls', 'H'], ['Settings', 'Esc'],
];
function swatchRow(key, options) {
  return `<div class="swatches">${options.map((c) => `<button class="sw" style="background:${c}" data-k="${key}" data-v="${c}" aria-label="${key} ${c}" aria-pressed="${look[key] === c}"></button>`).join('')}</div>`;
}
function chipRow(key, options, labels) {
  return `<div class="chips">${options.map((c, i) => `<button class="chip" data-k="${key}" data-v="${c}" aria-pressed="${look[key] === c}">${labels ? labels[i] : c || 'Blank'}</button>`).join('')}</div>`;
}
const fmtT = s => s ? formatRunTime(s) : '—';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function renderPanel() {
  const body = $('panelBody'), foot = $('panelFoot'); foot.innerHTML = '';
  if (panelKind === 'corridorMap') {
    body.innerHTML='<p>Choose a modeled destination. Follow the marked route on your minimap; no instant travel.</p><canvas id="corridorMapCanvas" width="720" height="320" role="img" aria-label="Schematic map of the Infinite Corridor buildings 7, 3, 10, 4 and 8" style="width:100%;height:auto;border-radius:8px"></canvas><div id="corridorMapStops"></div><p class="muted" style="font-size:12px">Game layout only, not a real-world safety or accessibility map. <a href="https://web.mit.edu/planning/www/mithenge.html" target="_blank" rel="noopener noreferrer">MIT Infinite Corridor</a></p>';
    const view=$('corridorMapCanvas');drawCorridorMap(view.getContext('2d'),view.width,view.height,player,corridorGuide);
    $('corridorMapStops').innerHTML=CORRIDOR_STOPS.map(stop=>{
      const route=corridorGuideStep(player,stop.id);
      return `<div class="row"><span>${stop.name}<small>${stop.detail} · ${route?Math.round(route.metres)+' m modeled walk':'No clear modeled route from here'}</small></span><button class="btn small ${corridorGuide===stop.id?'primary':''}" data-corridor-stop="${stop.id}" ${route?'':'disabled'}>${corridorGuide===stop.id?'Marked':'Mark'}</button></div>`;
    }).join('');
    $('corridorMapStops').querySelectorAll('[data-corridor-stop]').forEach(btn=>btn.onclick=()=>{
      if (!inside || timedTravelLocked(run)) return;
      corridorGuide=btn.dataset.corridorStop;closeOverlays();toast('Indoor route',corridorStop(corridorGuide).name+' marked on minimap.');
    });
    foot.innerHTML='<button class="btn" id="corridorMapClear">Clear mark</button><button class="btn primary" id="corridorMapReturn">Return to corridor</button>';
    $('corridorMapClear').onclick=()=>{corridorGuide=null;renderPanel();$('corridorMapClear').focus();};
    $('corridorMapReturn').onclick=closeOverlays;
  } else if (panelKind === 'breaker') {
    const demo=DEMOS.find(d=>d.tab===panelTab)||DEMOS[0];
    body.innerHTML=`<h3>${demo.title}</h3><p>${demo.summary}</p><canvas id="breakerDemoCanvas" width="640" height="350" role="img" aria-label="Illustrative ${demo.title} diagram" style="width:100%;height:auto;border-radius:8px;background:#20282b"></canvas>
      <label class="row"><span>${demo.control}</span><input id="breakerDemoRange" type="range" min="${demo.min}" max="${demo.max}" step="${demo.step}" value="${demo.default}"></label>
      <p id="breakerDemoReading" aria-live="polite" style="font-size:13px;margin:0"></p><p class="muted" style="font-size:12px">Illustrative simulation only, not real instrument data or training. <a href="https://dmse.mit.edu/education/dmse-breakerspace/" target="_blank" rel="noopener noreferrer">MIT DMSE Breakerspace</a></p>`;
    const view=$('breakerDemoCanvas'),slider=$('breakerDemoRange'),reading=$('breakerDemoReading');
    const paint=()=>{drawBreakerDemo(view.getContext('2d'),view.width,view.height,demo.id,slider.value);reading.textContent=demoReading(demo.id,slider.value);};
    slider.addEventListener('input',paint);paint();
    foot.innerHTML='<button class="btn primary" id="breakerReturn">Return to corridor</button>';
    $('breakerReturn').onclick=closeOverlays;
  } else if (panelKind === 'settings') {
    if (panelTab === 'Controls') {
      body.innerHTML = `<div class="keys">${KEYMAP.map(([a, k]) => `<div class="row"><span>${a}</span><kbd>${k}</kbd></div>`).join('')}</div>
        <p class="muted" style="margin:0;font-size:13px">On a phone: drag the left side to walk, drag the right side to look, and use the round buttons.</p>
        <label class="row"><span>Invert vertical look<small>Reverse up/down for mouse, touch and keyboard camera controls.</small></span><input type="checkbox" class="switch" id="invert-look" ${settings.invertLookY ? 'checked' : ''}></label>
        <div class="row"><span>Tutorial checklist<small>See the getting-started tips again, without resetting your progress.</small></span><button class="btn small" id="showTips">Show tutorial</button></div>`;
      $('invert-look').onchange = e => { settings.invertLookY = e.target.checked; saveSettings(); };
      $('showTips').onclick = () => { closeOverlays(); showTutorial(); canvas.focus(); };
    } else if (panelTab === 'Fun mode') {
      const F = [['doubleJump', 'Double jump', 'Jump again in mid-air.'], ['glider', 'Glider', 'Hold Space while falling to glide down.'], ['fastClimb', 'Fast climbing', 'Scale the Green Building in seconds.'], ['moon', 'Moon gravity', 'Jumps go much higher. Landings are gentle.'], ['speed', 'Super speed', 'Run and ride about twice as fast.']];
      body.innerHTML = F.map(([k, t, d]) => `<label class="row"><span>${t}<small>${d}</small></span><input type="checkbox" class="switch" id="fun-${k}" data-fun="${k}" ${settings.fun[k] ? 'checked' : ''}></label>`).join('');
      body.querySelectorAll('[data-fun]').forEach((el) => { el.onchange = () => { settings.fun[el.dataset.fun] = el.checked; saveSettings(); }; });
    } else if (panelTab === 'Display') {
      body.innerHTML = `
        <label class="row"><span>Graphics quality<small>Lower this if the game feels slow.</small></span><select id="set-quality"><option value="high">High</option><option value="medium">Medium</option><option value="low">Low (simplified shadows)</option></select></label>
        <label class="row"><span>Time of day<small>Cambridge time follows the real clock in Massachusetts.</small></span><select id="set-time"><option value="live">Cambridge time (live)</option><option value="cycle">Fast day cycle</option><option value="morning">Morning</option><option value="noon">Midday</option><option value="golden">Golden hour</option><option value="night">Night</option></select></label>
        <label class="row"><span>Night brightness<small>Adjusts outdoor light after sunset.</small></span><select id="set-night"><option value="0.65">Dim</option><option value="1">Standard</option><option value="1.65">Bright</option></select></label>
        <label class="row"><span>Snow<small>Weather is simulated from Boston averages for today's date.</small></span><select id="set-snow"><option value="auto">Match the weather</option><option value="on">Always snow</option><option value="off">Never snow</option></select></label>
        <label class="row"><span>Rain<small>Simulated precipitation, not live conditions. Always snow takes priority.</small></span><select id="set-rain"><option value="auto">Match the weather</option><option value="on">Always rain</option><option value="off">Never rain</option></select></label>
        <label class="row"><span>Mouse sensitivity</span><select id="set-sens"><option value="0.5">Low</option><option value="1">Normal</option><option value="1.6">High</option><option value="2.4">Very high</option></select></label>
        <label class="row"><span>Minimap points north</span><input type="checkbox" class="switch" id="set-north" ${settings.northUp ? 'checked' : ''}></label>
        <label class="row"><span>Show controls in the corner</span><input type="checkbox" class="switch" id="set-help" ${settings.help ? 'checked' : ''}></label>
        <label class="row"><span>Show frame rate</span><input type="checkbox" class="switch" id="set-fps" ${settings.fps ? 'checked' : ''}></label>
        <label class="row"><span>Sound<small>City hum, wind, birds, footsteps. Generated live, no downloads.</small></span><input type="checkbox" class="switch" id="set-sound" ${settings.sound ? 'checked' : ''}></label>
        <label class="row"><span>Volume</span><select id="set-volume"><option value="0.25">Quiet</option><option value="0.6">Normal</option><option value="1">Loud</option></select></label>
        <label class="row"><span>Season<small>Changes the trees and grass. Takes effect after a reload.</small></span><select id="set-season"><option value="auto">Match today's date</option><option value="spring">Spring</option><option value="summer">Summer</option><option value="fall">Fall</option><option value="winter">Winter</option></select></label>`;
      $('set-quality').value = settings.quality; $('set-time').value = settings.time; $('set-snow').value = settings.snow; $('set-sens').value = String(settings.sens);
      $('set-quality').onchange = (e) => {
        settings.quality = e.target.value;
        fallbackOriginalQuality = null;
        const normalURL = clearStartupRetryURL(location.href);
        if (normalURL) history.replaceState(history.state, '', normalURL);
        settings.qualityChosen = true; saveSettings(); applyQuality();
      };
      $('set-time').onchange = (e) => { mithengePreview = null; settings.time = e.target.value; saveSettings(); gameMinutes = startMinutes(); updateClock(); };
      $('set-night').value = String(settings.nightBrightness);
      $('set-night').onchange = (e) => { settings.nightBrightness = +e.target.value; saveSettings(); };
      $('set-snow').onchange = (e) => { settings.snow = e.target.value; saveSettings(); updateClock(); };
      $('set-rain').value = settings.rain || 'auto';
      $('set-rain').onchange = (e) => { settings.rain = e.target.value; saveSettings(); updateClock(); };
      $('set-sens').onchange = (e) => { settings.sens = +e.target.value; saveSettings(); };
      $('set-north').onchange = (e) => { settings.northUp = e.target.checked; saveSettings(); };
      $('set-help').onchange = (e) => { settings.help = e.target.checked; $('help').hidden = !settings.help; saveSettings(); };
      $('set-volume').value = String(settings.volume); $('set-season').value = settings.season || 'auto';
      $('set-sound').onchange = (e) => { settings.sound = e.target.checked; saveSettings(); sfx.setEnabled(settings.sound, settings.volume); if (settings.sound) sfx.start(); };
      $('set-volume').onchange = (e) => { settings.volume = +e.target.value; saveSettings(); sfx.setEnabled(settings.sound, settings.volume); };
      $('set-season').onchange = (e) => { settings.season = e.target.value; saveSettings(); toast('Season', 'Reload the page to see the new season.'); };
      $('set-fps').onchange = (e) => { settings.fps = e.target.checked; $('fps').hidden = !settings.fps; saveSettings(); };
    } else {
      body.innerHTML = `<p style="margin:0;line-height:1.55;max-width:60ch">A walkable model of the MIT campus and its neighborhood, generated from OpenStreetMap: building footprints and heights, roads, footpaths, lawns, trees, and the Charles River. Heights come from the map where mappers recorded them, so some buildings are estimates.</p>
        <p class="muted" style="margin:0;line-height:1.55;font-size:13px">Unofficial fan project, not affiliated with or endorsed by MIT. Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" style="color:inherit">OpenStreetMap contributors</a>, available under the Open Database License. ${esc(world.data.credit.split('Snapshot')[1] ? 'Snapshot' + world.data.credit.split('Snapshot')[1] : '')}.</p>
        <div class="row"><span>Reset progress<small>Clears best times, the tour, field guide, photo challenge, achievements and dome hacks on this device.</small></span><button class="btn small" id="resetBtn">Reset</button></div>`;
      $('resetBtn').onclick = (e) => {
        const b = e.currentTarget;
        if (b.dataset.armed) { progress.best = {}; progress.tour = {}; progress.fieldGuide = {}; progress.photoChallenge = {}; selectedPhotoSubject = null; progress.ach = {}; progress.hacks = []; progress.rats = {}; lastEndedRun = null; for (const id of Object.keys(recentRunResults)) delete recentRunResults[id]; for (const r of rats.list) { r.got = false; r.mesh.visible = true; } saveProgress(); if (hackProp) { scene.remove(hackProp); hackProp = null; } b.textContent = 'Progress cleared'; b.disabled = true; }
        else { b.dataset.armed = '1'; b.textContent = 'Click again to confirm'; }
      };
    }
    if (state === 'play' && !photo) {
      const fly = document.createElement('button');
      fly.className = 'btn small'; fly.textContent = 'Fly camera';
      fly.onclick = () => { closeOverlays(); toggleFlight(); };
      foot.appendChild(fly);
      const cameraBtn = document.createElement('button');
      cameraBtn.className = 'btn small'; cameraBtn.textContent = 'Photo mode';
      cameraBtn.onclick = () => { closeOverlays(); togglePhoto(); };
      foot.appendChild(cameraBtn);
    }
    const done = document.createElement('button'); done.className = 'btn primary small'; done.textContent = 'Resume'; done.onclick = closeOverlays; foot.appendChild(done);
    if (state === 'play') { const mm = document.createElement('button'); mm.className = 'btn small'; mm.textContent = 'Customize character'; mm.onclick = () => openPanel('customize'); foot.prepend(mm); }
  } else if (panelKind === 'customize') {
    body.innerHTML = `<div class="cust-grid">
      <div><label class="lbl" for="c-name">Name</label><input type="text" id="c-name" maxlength="18" value="${esc(look.name)}"></div>
      <div><span class="lbl">Hoodie</span>${swatchRow('hoodie', LOOK_OPTIONS.hoodie)}</div>
      <div><span class="lbl">Hoodie print (your course number)</span>${chipRow('chest', LOOK_OPTIONS.chest)}</div>
      <div><span class="lbl">Skin</span>${swatchRow('skin', LOOK_OPTIONS.skin)}</div>
      <div><span class="lbl">Hair</span>${chipRow('hairStyle', LOOK_OPTIONS.hairStyle, ['Short', 'Long', 'Bun', 'Beanie', 'Buzz', 'Curly'])}</div>
      <div><span class="lbl">Hair color</span>${swatchRow('hair', LOOK_OPTIONS.hair)}</div>
      <div><span class="lbl">Pants</span>${swatchRow('pants', LOOK_OPTIONS.pants)}</div>
      <label class="row"><span>Backpack</span><input type="checkbox" class="switch" id="c-pack" ${look.backpack ? 'checked' : ''}></label>
    </div>`;
    body.querySelectorAll('[data-k]').forEach((el) => {
      el.onclick = () => { look[el.dataset.k] = el.dataset.v; body.querySelectorAll(`[data-k="${el.dataset.k}"]`).forEach((x) => x.setAttribute('aria-pressed', String(x === el))); rebuildPerson(); };
    });
    $('c-name').oninput = (e) => { look.name = e.target.value.trim() || 'You'; store.set('look', look); };
    $('c-pack').onchange = (e) => { look.backpack = e.target.checked; rebuildPerson(); };
    const done = document.createElement('button'); done.className = 'btn primary small'; done.textContent = state === 'customize' ? 'Done' : 'Back to the game'; done.onclick = closeOverlays; foot.appendChild(done);
  } else if (panelKind === 'missions') {
    if (panelTab === 'Activities') {
      const b = progress.best;
      const acts = [
        ['01', 'smoot', 'Smoot the Bridge', 'In 1958, fraternity pledge Oliver Smoot was laid end to end across the Harvard Bridge to measure it: 364.4 smoots, plus or minus one ear. Cross from Cambridge to Boston as fast as you can without leaving the bridge.', `Best <b>${fmtT(b.smoot)}</b>`],
        ['02', 'dome', 'Hack the Dome', 'Students have put a police cruiser, a fire truck and plenty more on the Great Dome. Start in Killian Court, climb Building 10, and leave your own hack on top. Hold Space against any wall to climb.', `Best <b>${fmtT(b.dome)}</b> · ${progress.hacks.length} hack${progress.hacks.length === 1 ? '' : 's'} placed`],
        ['03', 'food', 'Free Food Run', 'Someone just posted to the free food list. Get there before it is gone, then the next post goes up somewhere else. Five in a row wins.', `Best <b>${fmtT(b.food)}</b>${b.foodMax ? ` · most grabbed ${b.foodMax}` : ''}`],
        ['08', 'bikeCircuit', 'Campus Bike Circuit', 'Ride west to east through Simmons Hall, the Student Center, Stata and the Media Lab. Mount your bike at the first marker to begin the timer. All four checkpoints require riding; use the map for navigation, not instant travel.', `Best <b>${fmtT(b.bikeCircuit)}</b>`],
        ['05', 'sprint', 'Infinite Sprint', 'Run the whole Infinite Corridor, Lobby 7 to Building 8: 251 meters of terrazzo. Dodge the students.', `Best <b>${fmtT(b.sprint)}</b>`],
        ['06', 'mithenge', 'Watch MIThenge', 'Twice a year the setting sun aligns with MIT’s third-floor corridor. Try a short clear-sky simulation from the Building 8 end; your normal clock resumes on exit.', progress.ach.mithenge ? '<b>Seen it</b>' : 'Not seen yet'],
        ['07', 'rats', 'Brass Rats', 'Class rings are hidden around campus, mostly on rooftops. Climb, explore, and collect them all. Open the Brass Rats journal for optional clues.', `<b>${rats.count}</b> of ${rats.total} found`],
        ['04', 'tim', 'Find Tim', 'Tim the Beaver is wandering around the Main Group. Find him and say hi.', progress.ach.tim ? '<b>Found</b>' : 'Not found yet'],
      ];
      body.innerHTML = acts.map(([n, id, t, d, s]) => `<div class="act"><div class="num">${n}</div><div><h3>${t}</h3><p>${d}</p><div class="best">${s}</div>${recentRunResults[id] ? `<p class="muted" style="font-size:12px;margin-top:8px" title="${esc(recentRunResults[id].msg)}"><b>Last attempt:</b> ${esc(describeRunResult(recentRunResults[id]))}${recentRunResults[id].success ? "" : `<br>${esc(recentRunResults[id].msg)}`}</p>` : ''}</div><div style="display:grid;gap:6px;justify-items:end">${id === 'rats' ? '<button class="btn small" data-hint="1">Nearby clue</button><button class="btn small" data-rat-journal="1">Open journal</button>' : ''}${id === 'tim' || id === 'rats' ? '' : `<button class="btn small primary" data-start="${id}">${['food', 'sprint', 'mithenge', 'bikeCircuit'].includes(id) ? 'Start now' : 'Go to start'}</button>`}${ACTS[id]?.start ? `<button class="btn small" data-mark="${id}">Mark on map</button>` : ''}</div></div>`).join('');
      const fieldLink = document.createElement('button');
      fieldLink.className = 'btn small'; fieldLink.textContent = 'Architecture field guide · ' + fieldCount(progress.fieldGuide) + '/4 stamps';
      fieldLink.onclick = () => openPanel('missions','Field guide');
      body.prepend(fieldLink);
      const photoLink = document.createElement('button');
      photoLink.className='btn small'; photoLink.textContent='Photo challenge · '+photoCount(progress.photoChallenge)+' / '+PHOTO_STOPS.length;
      photoLink.onclick=()=>openPanel('missions','Photo challenge'); body.prepend(photoLink);
      const passportLink = document.createElement('button');
      passportLink.className = 'btn small primary'; passportLink.textContent = 'Campus Passport · see your next goal';
      passportLink.onclick = () => openPanel('missions','Passport');
      body.prepend(passportLink);
      body.querySelectorAll('[data-hint]').forEach((el) => { el.onclick = () => { const h = nearestRatClue(rats.list, player, inside); closeOverlays(); toast('Brass Rat hint', h ? `Try looking ${h}.` : 'You found them all.'); }; });
      body.querySelectorAll('[data-rat-journal]').forEach(el => { el.onclick = () => openPanel('missions', 'Brass Rats'); });
      body.querySelectorAll('[data-start]').forEach((el) => { el.onclick = () => {
        const id = el.dataset.start;
        if (['food', 'sprint', 'mithenge', 'bikeCircuit'].includes(id)) return startRun(id);
        const a = ACTS[id], bridge = world.bridge;
        const s = id === 'smoot' ? bridge.walkPointAt(bridge.L - 2.4, -1) : findOpenSpot(a.start.x, a.start.z);
        teleport(s.x, s.z, id === 'dome' ? spawn.heading : Math.atan2(-bridge.ux, -bridge.uz));
        cam.yaw = player.heading + Math.PI; closeOverlays(); toast(a.name, touch.active ? 'Tap Action to start.' : 'Press E to start.');
      }; });
      body.querySelectorAll('[data-mark]').forEach((el) => { el.onclick = () => { const a = ACTS[el.dataset.mark]; waypoint = { x: a.start.x, z: a.start.z }; setWaypointMarker(); closeOverlays(); toast('Waypoint set', `Follow the blue beam to ${a.name}.`); }; });
      if (run) { const q = document.createElement('button'); q.className = 'btn small'; q.textContent = 'Quit current run'; q.onclick = () => { endRun(false, 'You quit the run.'); renderPanel(); }; foot.appendChild(q); }
      else addRetryButton(foot, body);
    } else if (panelTab === 'Photo challenge') {
      const directory=campusDirectory(world,landmarks,[]);
      body.innerHTML=`<p style="margin:0">Choose a subject, approach it, and frame its roof in photo mode. Capture a local PNG to earn a stamp when the roof’s modeled center is in view. This checks approximate camera geometry, not image recognition; trees and people may overlap. No photo is uploaded or kept in the save.</p>
        <p class="mono" style="margin:0">${photoCount(progress.photoChallenge)} / ${PHOTO_STOPS.length} subjects</p>
        <progress class="tour-progress" aria-label="Photo challenge progress" max="${PHOTO_STOPS.length}" value="${photoCount(progress.photoChallenge)}"></progress>
        <div class="tour">${PHOTO_STOPS.map(stop=>{
          const done=progress.photoChallenge[stop.id]===true,active=selectedPhotoSubject===stop.id,available=!!photoAnchor(stop,world);
          return `<article class="tour-stop"><div><b class="${done?'done':''}">${done?'✓':'○'} ${esc(stop.name)}</b><small>${esc(stop.hint)}${active?' · Selected':''}</small></div><div style="display:grid;gap:6px">
          ${!done&&available?`<button class="btn small" data-photo-subject="${stop.id}" aria-label="Select ${esc(stop.name)}" aria-pressed="${active}">${active?'Selected':'Select'}</button>`:''}
          ${available&&!inside?`<button class="btn small" data-photo-mark="${stop.id}" aria-label="Mark ${esc(stop.name)}">Mark on map</button>`:''}
          </div></article>`;
        }).join('')}</div>
        <button class="btn small" id="enterPhotoChallenge" ${!selectedPhotoSubject||inside||run||flight?'disabled':''}>Open photo mode</button>
        <button class="btn small" id="clearPhotoChallenge" ${!selectedPhotoSubject?'disabled':''}>Clear selection</button>`;
      body.querySelectorAll('[data-photo-subject]').forEach(button=>button.onclick=()=>{
        selectedPhotoSubject=button.dataset.photoSubject;renderPanel();
        body.querySelector('[data-photo-subject="'+selectedPhotoSubject+'"]')?.focus();
      });
      body.querySelectorAll('[data-photo-mark]').forEach(button=>button.onclick=()=>{
        const stop=PHOTO_STOPS.find(s=>s.id===button.dataset.photoMark),place=directory.find(p=>p.ref===stop?.ref);
        if(!place||inside||state!=='play')return;
        closeOverlays();openMap();if(!$('mapView').hidden)selectDestination(place.x,place.z,place);
      });
      $('clearPhotoChallenge').onclick=()=>{selectedPhotoSubject=null;renderPanel();$('panelClose').focus();};
      $('enterPhotoChallenge').onclick=()=>{if(!selectedPhotoSubject||inside||run||flight)return;closeOverlays();if(!photo)togglePhoto();};
    } else if (panelTab === 'Passport') {
      const passport = campusPassport({progress,tour:TOUR,fieldCount:fieldCount(progress.fieldGuide),fieldTotal:FIELD_STOPS.length,
        fieldNext:FIELD_STOPS.find(stop=>progress.fieldGuide[stop.id]!==true)?.name,
        rats:rats.list,timed:PASSPORT_TIMED.filter(([id])=>ACTS[id])});
      const next = passport.next;
      body.innerHTML = `<p style="margin:0">Your campus passport pulls together progress from the activities and journals you already use. No extra score or reset: the titles follow your existing progress.</p>
        <div class="tour-stop" style="display:block"><div><small>Current title</small><b>${esc(passport.title)}</b></div>
        ${passport.nextLevel?`<p>Next title: <b>${esc(passport.nextLevel.title)}</b></p>`:'<p>All passport milestones reached.</p>'}
        ${next?`<p class="muted">Suggested next goal: ${esc(next.next||next.title)} · ${next.count}/${next.target} for the next title</p><button class="btn small primary" style="max-width:none" data-passport-tab="${esc(next.tab)}">Open ${esc(next.tab)}</button>`:''}</div>
        <div class="tour">${passport.rows.map(row=>`<article class="tour-stop"><div style="flex:1"><b class="${row.done?'done':''}">${row.done?'✓':'○'} ${esc(row.title)}</b><small>${row.available?`${row.count} / ${row.total} ${esc(row.unit)}`:'Unavailable in this model'}</small>${row.available?`<progress class="tour-progress" aria-label="${esc(row.title)} progress" max="${row.total}" value="${row.count}"></progress>`:''}</div><button class="btn small" data-passport-tab="${esc(row.tab)}" aria-label="Open ${esc(row.title)}">Open</button></article>`).join('')}</div>
        <div class="tour">${passport.levels.map(level=>`<article class="tour-stop" style="display:block"><div><b class="${level.met?'done':''}">${level.met?'✓':'○'} ${esc(level.title)}</b><small>${level.goals.map(g=>`${g.met?'✓ ':'○ '}${esc(g.title)}: ${g.available?`${Math.min(g.count,g.target)}/${g.target}`:'unavailable'}`).join(' · ')}</small></div></article>`).join('')}</div>`;
      body.querySelectorAll('[data-passport-tab]').forEach(button=>{
        button.onclick=()=>openPanel('missions',button.dataset.passportTab);
      });
    } else if (panelTab === 'Field guide') {
      const directory = campusDirectory(world, landmarks, []);
      const stateAt = stop => {
        const place = fieldPlace(stop,directory,landmarks);
        const anchor = stop.landmark && landmarks[stop.landmark];
        const distance = anchor ? Math.hypot(player.x-anchor.x,player.z-anchor.z)
          : stop.ref ? world.distToRef(stop.ref,player.x,player.z) : Infinity;
        const status = fieldStatus(stop,player,{available:!!place,play:state==='play',inside,flight,photo,run,
          grade:inside?NaN:world.groundSurfaceAt(player.x,player.z),distance});
        return {place,status};
      };
      const count = fieldCount(progress.fieldGuide);
      body.innerHTML = `<p style="margin:0">Explore four MIT landmarks and answer one observation question at each one. Visit on foot at ground level, then reopen this guide. Map travel is allowed; visiting alone does not earn a stamp. Untimed, optional, modeled details are approximate.</p>
        <p style="margin:0" class="mono">${count} / ${FIELD_STOPS.length} stamps</p>
        <progress class="tour-progress" aria-label="Field guide progress" max="${FIELD_STOPS.length}" value="${count}"></progress>
        <div class="tour">${FIELD_STOPS.map(stop=>{
          const {place,status}=stateAt(stop), done=progress.fieldGuide[stop.id]===true;
          const desc = done ? stop.explanation : status==='unavailable' ? 'This landmark is unavailable in the current model.' : status==='ready' ? stop.hint : status==='ground' ? 'Stand outdoors on foot, exit other activities or flight, then reopen this guide.' : stop.hint+' Approach the landmark to unlock its question.';
          return `<article class="tour-stop" style="display:block"><div><b tabindex="-1" id="field-${stop.id}" class="${done?'done':''}">${done?'✓':'○'} ${esc(stop.name)}</b><small>${esc(desc)}</small></div>
          ${done ? `<a href="${esc(stop.source)}" target="_blank" rel="noopener noreferrer" style="color:inherit;font-size:12px">MIT source</a>` : `
          ${status==='ready' ? `<p style="margin:8px 0">${esc(stop.question)}</p><div role="group" aria-label="${esc(stop.question)}" style="display:grid;gap:6px">${stop.choices.map((choice,i)=>`<button class="btn small" style="max-width:none;white-space:normal;text-align:left" data-field-answer="${stop.id}" data-choice="${i}">${esc(choice)}</button>`).join('')}</div><p role="status" id="field-feedback-${stop.id}" class="muted"></p>`:' '}
          ${place&&!inside&&state==='play'?`<button class="btn small" style="margin-top:8px" data-field-mark="${stop.id}" aria-label="Mark ${esc(stop.name)} on map">Mark on map</button>`:''}`}</article>`;
        }).join('')}</div>`;
      body.querySelectorAll('[data-field-answer]').forEach(button=>{
        button.onclick=()=>{
          const stop=FIELD_STOPS.find(s=>s.id===button.dataset.fieldAnswer);
          if(!stop)return;
          const result=answerFieldStop(progress.fieldGuide,stop,Number(button.dataset.choice),stateAt(stop).status);
          if(result==='retry'||result==='locked'){
            const message=$('field-feedback-'+stop.id);
            if(message)message.textContent=result==='retry'?'Not quite. Look again or try another answer.':'Move to the landmark on foot to answer.';
            return;
          }
          if(result==='stamped'||result==='complete'){
            saveProgress();
            if(result==='complete')unlock('fieldGuide');
            else toast('Field guide stamp',stop.name+' · '+fieldCount(progress.fieldGuide)+' of '+FIELD_STOPS.length);
            renderPanel(); $('field-'+stop.id)?.focus();
          }
        };
      });
      body.querySelectorAll('[data-field-mark]').forEach(button=>{
        button.onclick=()=>{
          const stop=FIELD_STOPS.find(s=>s.id===button.dataset.fieldMark);
          if(!stop||inside||state!=='play')return;
          const place=stateAt(stop).place;
          if(!place)return;
          closeOverlays();openMap();
          if(!$('mapView').hidden)selectDestination(place.x,place.z,place);
        };
      });
    } else if (panelTab === 'Campus tour') {
      const journal = tourGuideRows(TOUR, progress.tour, campusDirectory(world, landmarks, CUSTOM_AREAS()), inside);
      const nearby = nearbyTourStop(journal, player);
      body.innerHTML = `<p style="margin:0">Explore in any order. Stops check off as you reach them. <span class="mono">${journal.count} / ${journal.total}</span></p>
        <progress class="tour-progress" aria-label="Campus tour progress" max="${journal.total}" value="${journal.count}"></progress>
        ${inside ? '<p class="muted">Leave the corridor to mark an outdoor destination.</p>' : ''}
        ${nearby ? `<p class="muted"><b>Nearby unfinished stop:</b> ${esc(nearby.row.name)} · ${Math.round(nearby.distance)} m direct to approach <button class="btn small" data-tour-mark="${esc(nearby.row.id)}" aria-label="${esc(nearby.row.button + ': ' + nearby.row.name)}">${nearby.row.button}</button></p>` : ''}
        <div class="tour">${journal.rows.map(row => `<article class="tour-stop"><div><b class="${row.done ? 'done' : ''}">${row.done ? '✓' : '○'} ${esc(row.name)}</b><small>${row.done ? 'Visited · ' : ''}${esc(row.hint)}</small></div><button class="btn small" data-tour-mark="${esc(row.id)}" aria-label="${esc(row.button + ': ' + row.name)}" ${row.canMark ? '' : 'disabled'}>${row.button}</button></article>`).join('')}</div>`;
      body.querySelectorAll('[data-tour-mark]').forEach(button => {
        button.onclick = () => {
          const row = journal.rows.find(item => item.id === button.dataset.tourMark);
          if (!row?.canMark || inside || state !== 'play') return;
          const place = row.place;
          closeOverlays();
          openMap();
          if (!$('mapView').hidden) selectDestination(place.x, place.z, place);
        };
      });
    } else if (panelTab === 'Brass Rats') {
      const rows = ratJournal(rats.list);
      body.innerHTML = `<p style="margin:0">Collect hidden rings while exploring. Clues are optional; they never teleport you. <span class="mono">${rats.count} / ${rats.total}</span></p>
        <progress class="tour-progress" aria-label="Brass Rat collection progress" max="${Math.max(1, rats.total)}" value="${rats.count}"></progress>
        <div class="tour">${rows.map(row => `<article class="tour-stop"><div><b class="${row.found ? 'done' : ''}">${row.found ? '✓ Found' : '○ Hidden'} · Ring ${row.index}</b><small>${esc(row.category)}${row.found ? ' · ' + esc(row.clue) : ''}</small></div>${row.found ? '' : `<button class="btn small" data-rat-clue="${esc(row.id)}" aria-label="Reveal clue for ring ${row.index}">Reveal clue</button>`}</article>`).join('')}</div>`;
      body.querySelectorAll('[data-rat-clue]').forEach(button => {
        button.onclick = () => {
          const row = rows.find(item => item.id === button.dataset.ratClue);
          if (!row || row.found) return;
          const hint = button.parentElement.querySelector('small');
          hint.textContent = row.category + ' · ' + row.clue;
          button.textContent = 'Clue revealed';
          button.setAttribute('aria-label', 'Clue revealed for ring ' + row.index);
        };
      });
    } else {
      body.innerHTML = `<div class="ach">${Object.entries(ACH).map(([k, [t, d]]) => `<div class="${progress.ach[k] ? 'got' : ''}"><b>${progress.ach[k] ? '✓ ' : ''}${t}</b>${d}</div>`).join('')}</div>`;
    }
    const done = document.createElement('button'); done.className = 'btn primary small'; done.textContent = 'Close'; done.onclick = closeOverlays; foot.appendChild(done);
  }
}
function buildPlayerModel() {
  const model = buildPerson(look);
  world.shadeSwimmer(model.body, () => player.swimming && !inside);
  lighting?.apply(model.root);
  return model;
}
function rebuildPerson() {
  store.set('look', look);
  const old = person; person = buildPlayerModel();
  person.root.position.copy(old.root.position); person.root.rotation.copy(old.root.rotation);
  scene.remove(old.root); disposePerson(old); scene.add(person.root);
}

// ------------------------------------------------------------------ screens
const TIPS = [
  ['look', 'Look around: click the view, then move the mouse', 'Look around by dragging the right side'],
  ['climb', 'Climb a building: hold Space while walking into a wall', 'Hold Jump while moving into a wall to climb'],
  ['bike', 'Ride a bike: press B, then E', 'Tap Bike, then Action to ride'],
  ['corridor', 'Walk through the open Lobby 7 doors on Mass Ave'],
  ['activity', 'Start an activity: press J', 'Open Activities with the flag button'],
  ['rat', 'Find a Brass Rat hidden on campus'],
];
function showTutorial() {
  progress.tipsHidden = false;
  progress.tipsPinned = true;
  saveProgress();
  $('tipsList').replaceChildren();
  updateTips();
}
function updateTips() {
  progress.tips = progress.tips || {};
  const t = progress.tips; let changed = false;
  const mark = (k, v) => { if (v && !t[k]) { t[k] = true; changed = true; } };
  mark('look', cam.lastLook > 0); mark('climb', player.climbing); mark('bike', player.riding); mark('corridor', inside); mark('activity', !!run); mark('rat', rats && rats.count > 0);
  const all = TIPS.every(([k]) => t[k]);
  const show = state === 'play' && !photo && !progress.tipsHidden && (!all || progress.tipsPinned);
  $('tips').hidden = !show;
  if (changed) saveProgress();
  if (show && (changed || !$('tipsList').childElementCount)) {
    $('tipsList').innerHTML = TIPS.map(([k, s, touchText]) => `<div class="tip ${t[k] ? 'done' : ''}"><i>${t[k] ? '✓' : ''}</i><span>${touch.active && touchText ? touchText : s}</span></div>`).join('');
  }
}
$('tipsClose').onclick = () => { progress.tipsHidden = true; progress.tipsPinned = false; saveProgress(); $('tips').hidden = true; };
let photo = false, flight = null;
let selectedPhotoSubject = null;
const photoCapture = createPhotoCapture(canvas, URL, (status, url, shot) => {
  const capture = $('photoCapture'), save = $('photoSave');
  capture.disabled = status === 'pending';
  capture.textContent = status === 'pending' ? 'Capturing…' : 'Capture photo';
  $('photoStatus').textContent = status === 'ready' ? 'Ready to save' :
    status === 'error' ? 'Could not capture this frame. Try again.' : '';
  if (status==='ready' && shot?.subject) {
    const stop=PHOTO_STOPS.find(s=>s.id===shot.subject);
    if (stop && shot.valid) {
      const award=stampPhoto(progress.photoChallenge,stop.id);
      if(award!=='none'){saveProgress();if(award==='complete')unlock('photography');}
      $('photoStatus').textContent=stop.name+' · '+(award==='none'?'Already stamped':'Stamp earned')+' · Ready to save';
    } else if(stop) $('photoStatus').textContent='Ready to save · '+stop.name+' not framed; try a clearer view';
  }
  if (status==='idle' && photo && selectedPhotoSubject) $('photoStatus').textContent='Photo challenge: '+(PHOTO_STOPS.find(s=>s.id===selectedPhotoSubject)?.name||'');
  if (url) save.href = url;
  else save.removeAttribute('href');
  save.hidden = !url;
});
$('photoCapture').onclick = () => { if (photo && !overlayOpen()) photoCapture.request(); };
$('photoExit').onclick = () => { if (photo) togglePhoto(); };
addEventListener('pagehide', () => photoCapture.cancel());
function toggleFlight() {
  if (!flight) {
    if (photo) togglePhoto();
    if (inside || run || player.riding || player.swimming || !player.onGround) {
      toast('Fly camera', 'Stand outdoors on foot, outside an activity, to fly.');
      return;
    }
    stowHarpoon();
    flight = new Flight(camera, cam);
    const pos = flight.position;
    const { x0, x1, z0, z1 } = world.bounds;
    if (pos.x < x0 || pos.x > x1 || pos.z < z0 || pos.z > z1 ||
        pos.y < world.groundAt(pos.x, pos.z, pos.y) + .58 || world.solidAt(pos.x, pos.y, pos.z)) {
      pos.set(player.x, player.y + 1.6, player.z);
    }
    $('flightHeight').textContent = Math.round(pos.y) + ' m';
  } else {
    flight = null;
    person.root.visible = !cam.fp;
    $('flyFast').classList.remove('on');
    $('flyFast').setAttribute('aria-pressed', 'false');
    resize();
  }
  keys.clear(); pressed.clear();
  for (const release of touchButtonReleases) release();
  flightPulse.up = flightPulse.down = 0;
  touch.jump = touch.jumpPressed = touch.run = false;
  touch.stickId = touch.lookId = null;
  $('stick').style.display = 'none';
  $('tRun').classList.remove('on');
  $('tRun').setAttribute('aria-pressed', 'false');
  $('flight').hidden = !flight;
  $('touch').classList.toggle('flying', !!flight);
  $('touch').hidden = !touch.active;
  $('hud').hidden = $('labels').hidden = !!flight;
  canvas.focus();
}
$('exitFlight').onclick = toggleFlight;
for (const [id, direction] of [['flyUp', 'up'], ['flyDown', 'down']]) {
  tb(id, () => { if (flight) flight[direction] = true; }, () => { if (flight) flight[direction] = false; }, () => { flightPulse[direction] = .24; });
}
tb('flyFast', () => {
  if (!flight) return;
  flight.fast = !flight.fast;
  $('flyFast').classList.toggle('on', flight.fast);
  $('flyFast').setAttribute('aria-pressed', String(flight.fast));
});
function togglePhoto() {
  photo = !photo;
  releasePlayerInput();
  photoCapture.cancel();
  if (photo) stowHarpoon();
  $('hud').hidden = photo; $('labels').hidden = photo; $('touch').hidden = photo || !touch.active;
  $('photoTools').hidden = !photo;
  if (photo) { cam.distBeforePhoto = cam.dist; document.exitPointerLock?.(); $('photoCapture').focus(); }
  else { cam.dist = cam.distBeforePhoto || cam.dist; resize(); canvas.focus(); }
}
// Drop graphics quality once if the first seconds of play run slowly.
let perf = { t: 0, frames: 0, checked: false };
function autoQuality(dt) {
  if (perf.checked || settings.qualityChosen || dt === 0) return;
  perf.t += dt; perf.frames++;
  if (perf.t < 5) return;
  const fps = perf.frames / perf.t; perf.t = 0; perf.frames = 0;
  if (fps < 33 && settings.quality !== 'low') {
    settings.quality = settings.quality === 'high' ? 'medium' : 'low'; saveSettings(); applyQuality();
    toast('Graphics', `Switched to ${settings.quality === 'medium' ? 'Medium' : 'Low'} quality for smoother play (${Math.round(fps)} fps). Change it in Settings.`, 5);
    if (settings.quality === 'low') perf.checked = true;
  } else perf.checked = true;
}
function startPlay() {
  if (state !== 'title') return;
  state = 'play'; $('title').hidden = true; $('hud').hidden = false;
  trackGame('game_start');
  sfx.setEnabled(settings.sound, settings.volume); if (settings.sound) sfx.start();
  $('help').hidden = !settings.help; $('fps').hidden = !settings.fps;
  if (touch.active) showTouch();
  cam.cur = cam.dist; updateClock(); updateLocation(); resize();
  if (!progress.seenIntro) { progress.seenIntro = true; saveProgress(); arrivalToast('Welcome to Killian Court', touch.active ? 'Drag the left side to walk and the right side to look. The flag button lists activities.' : 'Click the view to look around. Press J for activities, M for the map.', 6); }
}
$('btnPlay').onclick = () => startPlay();
$('btnCustomize').onclick = () => { state = 'customize'; $('title').hidden = true; openPanel('customize'); };
$('btnMissions').onclick = () => openPanel('missions');
$('btnMap').onclick = () => openMap();
$('btnSettings').onclick = () => openPanel('settings');
$('tQuit').onclick = () => endRun(false, 'You quit the run.');

// ------------------------------------------------------------------ camera
const head = new THREE.Vector3(), camDir = new THREE.Vector3(), skyFocus = new THREE.Vector3();
let flyover = null;
function buildFlyover() {
  const gd = world.greatDome || { cx: 10, cz: -15, top: 51 };
  const ax = axis.x, az = axis.z, px = -az, pz = ax;
  const court = landmarks?.court || { x: gd.cx + ax * 90, z: gd.cz + az * 90 };
  const g54 = world.byRef.get('54') || { cx: 233, cz: -77 }, st = world.byRef.get('32') || { cx: 97, cz: -190 };
  const br = world.bridge || { ax: 178, az: 851, bx: -35, bz: 269 };
  const bm = { x: (br.ax + br.bx) / 2, z: (br.az + br.bz) / 2 };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // Approach along the axis of Killian Court, arc west over the athletic
  // complex, then turn past Stata and the Green Building toward the Charles.
  const shots = [
    [V(court.x + ax * 330 + px * 60, 110, court.z + az * 330 + pz * 60), V(gd.cx, 28, gd.cz)],
    [V(court.x + ax * 70, 33, court.z + az * 70), V(gd.cx, 24, gd.cz)],
    [V(gd.cx + px * 86 + ax * 26, 65, gd.cz + pz * 86 + az * 26), V(gd.cx, 34, gd.cz)],
    [V(-354, 112, 62), V(-112, 13, 58)],
    [V(-181, 108, -151), V(4, 19, -55)],
    [V(st.cx + 45, 108, st.cz - 155), V(st.cx, 23, st.cz)],
    [V(g54.cx + 165, 98, g54.cz - 104), V(g54.cx, 44, g54.cz)],
    [V(484, 89, 123), V(92, 26, 12)],
    [V(410, 65, 415), V(bm.x - 40, 8, bm.z - 270)],
    [V(bm.x + 195, 54, bm.z + 9), V(bm.x - 30, 10, bm.z - 185)],
  ];
  const curve = i => new THREE.CatmullRomCurve3(shots.map(pair => pair[i]), true, 'centripetal');
  const pos = curve(0);
  pos.arcLengthDivisions = 1000;
  return { pos, look: curve(1) };
}
let debugCam = null, debugFollow = null, debugTrack = null;
function cameraPointBlocked(space, distance) {
  const x = head.x + camDir.x * distance, y = head.y + camDir.y * distance, z = head.z + camDir.z * distance;
  return space.solidAt(x, y, z) || y < space.groundAt(x, z, y) + 0.25;
}
function updateCamera(dt, view) {
  if (flight) {
    const turn = keyboardLookAxes(keys, true, settings.invertLookY, overlayOpen());
    flight.look(turn.x, turn.y, dt);
    const input = readInput();
    if (!overlayOpen() && flightPulse.up > 0) input.jumpHeld = true;
    flight.update(camera, world, input, keys.has('KeyQ') || (!overlayOpen() && flightPulse.down > 0), dt);
    flightPulse.up = Math.max(0, flightPulse.up - dt);
    flightPulse.down = Math.max(0, flightPulse.down - dt);
    const height = Math.round(camera.position.y) + ' m';
    if ($('flightHeight').textContent !== height) $('flightHeight').textContent = height;
    return;
  }
  if (debugCam) { camera.position.set(debugCam[0], debugCam[1], debugCam[2]); camera.lookAt(debugCam[3], debugCam[4], debugCam[5]); return; }
  if (debugTrack) { const [o, ang, d, h] = debugTrack; const r = o.root || o; const a = r.rotation.y + ang; camera.position.set(r.position.x + Math.sin(a) * d, r.position.y + h, r.position.z + Math.cos(a) * d); camera.lookAt(r.position.x, r.position.y + 0.9, r.position.z); return; }
  if (debugFollow) { const [ang, d, h] = debugFollow; const a = player.heading + ang; camera.position.set(player.x + Math.sin(a) * d, player.y + h, player.z + Math.cos(a) * d); camera.lookAt(player.x, player.y + 0.95, player.z); return; }
  if (view === 'title') {
    if (!flyover) flyover = buildFlyover();
    // Share one time parameter so the camera reaches each sightline and
    // position together even when consecutive shots target the same place.
    const t = flyover.pos.getUtoTmapping((time / 108) % 1);
    flyover.pos.getPoint(t, camera.position);
    camera.lookAt(flyover.look.getPoint(t, camDir));
    return;
  }
  if (view === 'customize') {
    const a = player.heading + Math.sin(time * 0.4) * 0.5;
    camera.position.set(player.x + Math.sin(a) * 3.1, player.y + 1.45, player.z + Math.cos(a) * 3.1);
    camera.lookAt(player.x, player.y + 1.05, player.z); return;
  }
  // auto-follow behind the player while moving, unless the player is steering the camera
  const moving = player.riding ? player.speed > 1 : Math.hypot(player.vx, player.vz) > 1;
  // Ease from the opening view of the Dome to the path on the first walk.
  // Once the player aims the camera, leave their chosen pitch alone.
  if (moving && cam.lastLook < 0 && !cam.fp && !inside && !player.climbing && cam.pitch < 0.18) {
    cam.pitch = THREE.MathUtils.damp(cam.pitch, 0.18, 2.4, dt);
  }
  if (moving && (player.riding || cam.followForward) && time - cam.lastLook > 1.6 && !cam.fp && !player.climbing) {
    let d = (player.heading + Math.PI) - cam.yaw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    cam.yaw += d * Math.min(1, dt * (player.riding ? 1.6 : 0.6));
  }
  const swimFocus = cam.swimFocus = THREE.MathUtils.damp(cam.swimFocus || 0, player.swimming ? 1 : 0, 10, dt);
  const reach = swimFocus * (person.swimEffort || 0) * (cam.fp ? 0.57 : 0.22);
  const eyeHeight = THREE.MathUtils.lerp(player.riding ? 1.75 : 1.6, cam.fp ? 0.18 : 0.27, swimFocus);
  head.set(player.x + Math.sin(player.heading) * reach, player.y + eyeHeight, player.z + Math.cos(player.heading) * reach);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  camDir.set(Math.sin(cam.yaw) * cp, sp, Math.cos(cam.yaw) * cp);
  const space = env();
  if (cam.fp) {
    camera.position.copy(head);
    if (!cameraPointBlocked(space, -0.15)) camera.position.addScaledVector(camDir, -0.15);
    camera.lookAt(head.x - camDir.x, head.y - camDir.y, head.z - camDir.z);
    return;
  }
  let d = inside ? Math.min(cam.dist, 4.2) : cam.dist;
  // Check the full camera arm, including close walls and the zoom endpoint.
  const steps = Math.ceil(d / 0.35);
  for (let i = 1; i <= steps; i++) {
    const s = d * i / steps;
    if (cameraPointBlocked(space, s)) { d = Math.max(0, s - 0.4); break; }
  }
  // Retract on the frame that finds an obstruction, and ease back out when clear.
  cam.cur = Math.min(d, cam.cur + (d - cam.cur) * Math.min(1, dt * 4));
  cam.cur = clearCameraNearPlane(cam.cur, cam.yaw, cam.pitch, camera.near, camera.fov, camera.aspect,
    (dx, dy, dz) => {
      const x = head.x + dx, y = head.y + dy, z = head.z + dz;
      return space.solidAt(x, y, z) || y < space.groundAt(x, z, y) + 0.08;
    });
  camera.position.copy(head).addScaledVector(camDir, cam.cur);
  camera.lookAt(head.x - camDir.x, head.y - camDir.y, head.z - camDir.z);
  person.root.visible = cam.cur > 1.25;
}

// ------------------------------------------------------------------ loop
let audioT = 0, audioEnv = null, mithengeSounded = false;
let renderedAt, renderedMode, sceneElapsed = 0;
let last, hudT = 0, waypointGuideT = 0, slowT = 0, fpsAcc = 0, fpsN = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { releasePlayerInput(); stowHarpoon(); }
  last = undefined;
  renderedAt = undefined; renderedMode = undefined; sceneElapsed = 0;
  fpsAcc = 0; fpsN = 0;
  perf.t = 0; perf.frames = 0;
});
function renderScene(dt, view) {
  if (harpoon.shot) cam.lastLook = time;
  updateCamera(dt, view);
  if (flight) skyFocus.set(camera.position.x, Math.min(32, camera.position.y), camera.position.z);
  else if (view === 'play' || view === 'customize') skyFocus.set(player.x, player.y, player.z);
  else skyFocus.set(world.greatDome?.cx || 0, 0, world.greatDome?.cz || 0);
  const sceneMinutes=mithengePreview?.clock ?? gameMinutes;
  const sceneNow=previewNow(mithengePreview,now), sceneWeather=mithengePreview?'Clear':weatherKind();
  const { night } = sky.update(sceneMinutes, sceneNow, sceneWeather, mithengePreview?'off':settings.snow, skyFocus, camera, dt);
  if (inside || world.bcsAtrium?.contains(camera.position)) sky.rain.visible = false;
  if (world.bcsAtrium?.contains(camera.position)) {
    sky.snow.visible = false;
    // The room uses baked light. Match the character to the warm lobby
    // fixtures. sky.update restores the outdoor hemisphere every frame.
    sky.hemi.color.set('#fff5ec');
    sky.hemi.groundColor.set('#c5b4a1');
    sky.hemi.intensity = 1.84 - .24 * night;
  }
  world.setNight(night); nightLevel = night;
  setWindowTime(sceneMinutes);
  lighting.update(inside ? 0 : night, inside ? null : sky.lightDir);
  if (!inside) {
    const amb = flight ? camera.position : view === 'play' ? player : { x: camera.position.x, z: camera.position.z, y: 0 };
    crowd.update(dt, flight ? camera.position : player);
    street.update(time);
    traffic.update(dt, amb, night, street, time);
    cyclists?.update(dt, amb, night);
    boats.update(dt, time);
    if (view === 'play') geese.update(dt, player, flight ? null : sfx);
    birds?.update(dt, time, amb, night); squirrels?.update(dt, amb);
  } else { corridor.update(dt, time, player, sunPosition(sceneMinutes, sceneNow.doy, sceneNow.dst)); if (corridor.mithenge > 0.5 && state === 'play') unlock('mithenge'); }
  updateTim(dt);
  animateMarkers(time, view);
  const harpoonVisible = state === 'play' && harpoon.equipped;
  if (harpoonVisible) {
    if (harpoonQueued) {
      harpoonQueued = false;
      harpoon.fire(world, player, camera, cam.fp);
      if (harpoonTrigger === null) harpoon.release();
      sfx.tick();
    }
    harpoon.updateAim(dt, world, player, camera);
    updateHarpoonFeedback();
  }
  harpoon.draw(player, camera, cam.fp, harpoonVisible);
  setClouds(sky.cloudTime, sky.cloud, night);
  if (sky.lightDir) { leafSun.dir.value.copy(sky.lightDir); leafSun.col.value.copy(sky.sun.color).multiplyScalar(sky.sun.intensity * 0.22 * (1 - night)); }
  world.update(dt, time, sky); landmarks?.update?.(dt, time, night);
  westBuildings?.update(dt, time, night); lindeMusic?.update(night); computingBuilding?.update(night);
  eastBuildingAudit?.update(night);
  world.bcsAtrium?.update(night, sky);
  // Kenmore Square's LEDs run from dusk until midnight, including during a time-lapse.
  const evening = gameMinutes % 1440 >= 12 * 60;
  citgoSign.update(time, evening ? night : 0);
  if (inside) R3.setExposure(1);
  else R3.setExposure(sky.exposure, sky.adaptation, settings.nightBrightness);
  // sun shafts only when the sun is low and in front of the camera, and the sky isn't overcast
  {
    const sd = sky.u.sunDir.value; const e = sky.elev;
    const low = THREE.MathUtils.smoothstep(e, -1.5, 3) * (1 - THREE.MathUtils.smoothstep(e, 16, 32)) * (1 - sky.cloud * 0.8);
    const fwd = camera.getWorldDirection(_v3a); const facing = THREE.MathUtils.smoothstep(fwd.dot(sd), 0.15, 0.55);
    R3.setSun(sd, inside ? 0 : low * facing * 0.85, _c3a.setRGB(1.0, 0.8 + 0.12 * THREE.MathUtils.smoothstep(e, 2, 20), 0.55 + 0.2 * THREE.MathUtils.smoothstep(e, 2, 20)));
  }
  windTime.value = time;
  if (inside) corridor.windows.update(renderer, scene, landmarks, sceneMinutes, sceneWeather);
  R3.setScene(inside ? corridor.scene : scene);
  if (state === 'play') {
    audioT -= dt;
    if (audioT <= 0) {
      audioT = 0.25;
      const listener = flight ? camera.position : player;
      let w = 0; if (!inside) for (const [dx, dz] of [[25, 0], [-25, 0], [0, 25], [0, -25], [0, 0]]) if (world.typeAt(listener.x + dx, listener.z + dz) === 1) w += 0.2;
      const spatial = sampleAmbient(listener, camera.getWorldDirection(_v3a), traffic.cars, crowd.npcs, inside);
      audioEnv = { inside, height: Math.max(0, listener.y), nearWater: w, day: sky.elev > 0 ? 1 : 0, ...spatial, wind: sky.cloud, swimming: player.swimming, season: world.season };
    }
    if (audioEnv) sfx.update(dt, audioEnv);
    if (inside && corridor.mithenge > 0.5 && !mithengeSounded) { mithengeSounded = true; sfx.pad(); }
    if (!inside || corridor.mithenge < 0.1) mithengeSounded = false;
  }
  // The distant title flyover can reuse the close-up vegetation already placed at spawn.
  if (!inside && view !== 'title') {
    const center = view === 'play' && !flight ? player : camera.position;
    // Above rooftop level the blades occupy subpixels. Skip resampling
    // thousands of placements while the free camera traverses campus.
    grass.mesh.visible = settings.quality === 'high' && camera.position.y < 26;
    if (grass.mesh.visible) grass.update(camera.position.x * 0.3 + center.x * 0.7, camera.position.z * 0.3 + center.z * 0.7);
    trees.updateGroundCover(camera.position.x, camera.position.z, settings.quality);
  }
  R3.render(dt);
  if (photo && !overlayOpen()) photoCapture.afterRender(()=>{
    if(!selectedPhotoSubject)return undefined;
    const stop=PHOTO_STOPS.find(s=>s.id===selectedPhotoSubject),anchor=stop&&photoAnchor(stop,world);
    const subject=selectedPhotoSubject;
    if(!anchor||inside||run||flight||state!=='play'||debugCam||debugTrack||debugFollow)return {subject,valid:false};
    const projected=new THREE.Vector3(anchor.x,anchor.y,anchor.z).project(camera);
    const valid=challengeFrame(anchor,camera.position,projected,(x,y,z)=>world.solidAt(x,y,z)||y<world.groundSurfaceAt(x,z));
    return {subject,valid};
  });
}

function loop(t) {
  if (graphicsLost) return;
  requestAnimationFrame(loop);
  const frameSeconds = Math.max(0, (t - (last ?? t)) / 1000);
  const dt = Math.min(frameSeconds, 0.05); last = t; time += dt;
  const overlay = overlayOpen();
  const mode = state + ':' + overlay;
  if (mode !== renderedMode) {
    renderedMode = mode; renderedAt = undefined; sceneElapsed = 0;
    perf.t = 0; perf.frames = 0; fpsAcc = 0; fpsN = 0;
  }
  sceneElapsed = Math.min(0.1, sceneElapsed + dt);
  if (mithengePreview) mithengePreview = advanceHengePreview(mithengePreview,dt);
  if (settings.time === 'live') gameMinutes += dt / 60;
  else if (settings.time === 'cycle') gameMinutes += dt;
  if (state === 'play' && !flight && !overlay) {
    const turn = keyboardLookAxes(keys, false, settings.invertLookY, false);
    if (turn.x || turn.y) {
      cam.yaw -= turn.x * 1.45 * dt * settings.sens;
      const low = harpoon.equipped ? -1.25 : Math.min(-.45, cam.pitch);
      cam.pitch = clamp(cam.pitch + turn.y * 1.15 * dt * settings.sens, low, 1.35);
      cam.lastLook = time;
    }
  }
  if (flight) {
    const eye = flight.position;
    person.root.visible = Math.hypot(eye.x - player.x, eye.z - player.z) > .68 || eye.y > player.y + 2.2;
    animatePerson(person, dt, { speed: 0, mode: 'idle' });
  } else if (state === 'play') { updatePlayer(dt); updateRun(dt); }
  else if (state === 'customize') { person.root.position.set(player.x, player.y, player.z); animatePerson(person, dt, { speed: 0, mode: 'idle' }); person.root.visible = true; }
  // Keep input, HUD and physics ticking even while the previous GPU frame drains.
  // A background flyover or menu must never fill the GPU submission queue.
  let renderedSeconds = 0;
  if (R3.frameGate.ready(t, state, overlay)) {
    renderedSeconds = renderedAt === undefined ? 0 : Math.max(0, (t - renderedAt) / 1000);
    renderedAt = t;
    renderScene(sceneElapsed, state);
    sceneElapsed = 0;
    R3.frameGate.submitted(t, state, overlay);
    if (state === 'play' && !overlay) autoQuality(renderedSeconds);
  }
  updateToast(dt);
  waypointGuideT -= dt;
  if (waypointGuideT <= 0) { waypointGuideT = .12; updateWaypointGuide(); }
  if (state === 'play' && !flight) {
    if (!photo) {
      updateLabels();
      // Sample the minimap at 25 Hz while keeping its position responsive.
      if (t + 1 >= minimapAt || minimapInside !== inside) {
        minimapAt = t - minimapAt >= 40 || minimapInside !== inside ? t + 40 : minimapAt + 40;
        minimapInside = inside;
        drawMinimap();
      }
    }
    hudT -= dt;
    if (hudT <= 0) {
      hudT = 0.25; updateLocation(); updateClock();
      const it = findInteraction(); interactTarget = it; $('prompt').hidden = !it || overlayOpen();
      if (it) {
        $('promptKey').textContent = touch.active ? (it.key === 'Space' ? 'Jump' : 'Action') : it.key;
        $('promptText').textContent = it.text;
      }
    }
    tourCheckT -= dt; if (tourCheckT <= 0) { tourCheckT = 0.5; checkTour(); updateTips(); }
    const rat = rats.update(time, player, inside);
    if (rat) { saveProgress(); toast('Brass Rat', `Found one ${rat.hint}. ${rats.count} of ${rats.total}.`); if (rats.count === rats.total) unlock('rats'); }
    if (settings.fps && !overlay && renderedSeconds > 0) { fpsAcc += renderedSeconds; fpsN++; if (fpsAcc > 0.5) { $('fps').textContent = `${Math.round(fpsN / fpsAcc)} fps · ${renderer.info.render.calls} draws`; fpsAcc = 0; fpsN = 0; } }
  } else { for (const t2 of tagPool) t2.el.hidden = true; }
  pressed.clear(); touch.jumpPressed = false;
  slowT += dt; if (slowT > 2 && state === 'play') { slowT = 0; snapshotState(); }
}

// keep the player where they were if the page is updated while open
let lastSnap = null;
function snapshotState() { lastSnap = { p: [player.x, player.y, player.z], heading: player.heading, yaw: cam.yaw, playing: state === 'play' }; }
window.claude?.hot?.snapshot?.(() => { snapshotState(); return lastSnap; });
if (/[?&]debug\b/.test(location.search)) window.__sim = { player, cam, settings, progress, get world() { return world; }, get run() { return run; }, get landmarks() { return landmarks; }, shotCam(...a) { debugCam = a.length ? a : null; return 0; }, followCam(...a) { debugFollow = a.length ? a : null; return 0; }, trackCam(...a) { debugTrack = a.length ? a : null; return 0; }, get cyclists() { return cyclists; }, get traffic() { return traffic; }, get sky() { return sky; }, setEnv(k) { scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial) m.envMapIntensity = (m.userData.env0 ??= m.envMapIntensity) * k; }); return k; }, get renderer() { return R3.r; }, setWeather(k) { weatherOverride = k; return k; }, get birds() { return birds; }, get squirrels() { return squirrels; }, sunDir() { const d = sky.u.sunDir.value; return { x: d.x, y: d.y, z: d.z }; }, get crowd() { return crowd; },
  // aerial view of a building from a compass bearing: elevation angle in degrees, distance from its edge
  aerial(ref, bearing, dist = 90, elev = 25) {
    const g = world.byRef.get(ref); if (!g) return 'no ' + ref;
    let sx = 0, sz = 0, sa = 0, top = 0; for (const p of g.parts) { sx += p.cx * p.area; sz += p.cz * p.area; sa += p.area; top = Math.max(top, p.top); }
    const cx = sx / sa, cz = sz / sa; const ux = Math.sin(bearing * Math.PI / 180), uz = -Math.cos(bearing * Math.PI / 180);
    const e = elev * Math.PI / 180; const ty = top * 0.45;
    debugCam = [cx + ux * dist * Math.cos(e), ty + dist * Math.sin(e), cz + uz * dist * Math.cos(e), cx, ty, cz];
    teleport(cx + ux * (dist * 0.7), cz + uz * (dist * 0.7), 0); return g.name || ref;
  },
  viewFrom(ref, bearing, dist = 40, pitch = 0.1) {
    const g = world.byRef.get(ref); if (!g) return 'no ' + ref;
    let sx = 0, sz = 0, sa = 0; for (const p of g.parts) { sx += p.cx * p.area; sz += p.cz * p.area; sa += p.area; }
    const cx = sx / sa, cz = sz / sa; const ux = Math.sin(bearing * Math.PI / 180), uz = -Math.cos(bearing * Math.PI / 180);
    let t = 0; while (t < 400 && g.parts.some((p) => world.inside(p, cx + ux * t, cz + uz * t))) t += 1;
    let d = t + dist; while (d > t + 8 && (!world.isLand(cx + ux * d, cz + uz * d) || world.solidAt(cx + ux * d, 1, cz + uz * d))) d -= 2;
    teleport(cx + ux * d, cz + uz * d, Math.atan2(-ux, -uz)); cam.yaw = player.heading + Math.PI; cam.pitch = pitch; cam.dist = 3.5; return (g.name || ref) + ' d=' + d.toFixed(0);
  },
  viewRef(ref, dist = 45, pitch = 0.12) {
    const g = world.byRef.get(ref); if (!g) return 'no ' + ref;
    let best = null;
    for (const p of g.parts) { if (p.i < 0 || p.base > 1) continue; const r = p.ring, n = r.length; const sg = (() => { let a = 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a > 0 ? 1 : -1; })();
      for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; const len = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); const nx = sg * (r[j + 1] - r[i + 1]) / len, nz = -sg * (r[j] - r[i]) / len; const mx = (r[i] + r[j]) / 2, mz = (r[i + 1] + r[j + 1]) / 2;
        let ok = 0; for (let d = dist; d >= 14; d -= 4) { const x = mx + nx * d, z = mz + nz * d; if (!world.isLand(x, z) || world.solidAt(x, 1, z)) continue;
          let clear = true; for (let q = 3; q < d; q += 2) if (world.solidAt(mx + nx * q, 2.5, mz + nz * q)) { clear = false; break; }
          if (clear) { ok = d; break; } }
        if (!ok) continue; const sc = len * ok; if (!best || sc > best.sc) best = { sc, x: mx + nx * ok, z: mz + nz * ok, nx, nz }; } }
    if (!best) return 'no view';
    teleport(best.x, best.z, Math.atan2(-best.nx, -best.nz)); cam.yaw = player.heading + Math.PI; cam.pitch = pitch; cam.dist = 3.5; return g.name || ref;
  }, startRun, teleport, interact, enterCorridor, get rats() { return rats; }, get inside() { return inside; }, get corridor() { return corridor; }, callBike, openPanel, openMap, closeOverlays, get state() { return state; }, get gameMinutes() { return gameMinutes; }, set gameMinutes(v) { gameMinutes = v; }, renderer, scene, camera };
const hot = window.claude?.hot;
function startBoot(data) {
  boot(data).catch(error => {
    console.error('Could not start MIT Simulator', error);
    const retry = startupRetryURL(location.href, settings.quality, R3.r.getContext().isContextLost(), error);
    if (retry) {
      $('loadText').textContent = 'Retrying with lower graphics settings…';
      location.replace(retry);
      return;
    }
    window.showSimulatorLoadError('Could not finish loading the simulator. Reload to try again.');
  });
}
if (hot?.ready) hot.ready((data) => startBoot(data || {})); else startBoot(hot?.data ?? {});
