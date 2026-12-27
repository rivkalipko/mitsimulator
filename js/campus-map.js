import { fixtureLanes } from './fixture-clearance.js';
import { walkingHeight } from './footpaths.js';
import { BRIDGE_CURB } from './harvard-bridge.js';
import { modeledEntry, atModeledEntry } from './map-entry-guidance.js';

// Test at street level, even when the selected point sits below a canopy,
// a skybridge or an upper floor. A clear point inside a walled court isn't
// enough. Check that there is also a way out on foot, without jumping.
function connectedGround(world) {
  const cells = new Map(), stride = 10000, step = 1.1;
  const { x0, z0 } = world.bounds;
  const key = (x, z) => x * stride + z;
  function cell(x, z) {
    const id = key(x, z);
    if (!cells.has(id)) cells.set(id, { x, z, y: walkingHeight(world, x0 + x*step, z0 + z*step, null, .34) });
    return cells.get(id);
  }
  return (x, z, y) => {
    const start = cell(Math.round((x - x0)/step), Math.round((z - z0)/step));
    if (start.y === null || Math.abs(start.y - y) > .5) return false;
    if (start.reachable !== undefined) return start.reachable;
    const seen = new Set([start]), pending = [start];
    let open = false;
    while (pending.length) {
      const p = pending.pop();
      if (p.reachable || Math.abs(p.x - start.x) > 50 || Math.abs(p.z - start.z) > 50) { open = true; break; }
      for (const [dx, dz] of [[0,1],[0,-1],[-1,0],[1,0]]) {
        const q = cell(p.x + dx, p.z + dz);
        if (seen.has(q) || q.reachable === false || q.y === null || Math.abs(q.y - p.y) > .5) continue;
        if (walkingHeight(world, x0 + (p.x + dx * .5)*step, z0 + (p.z + dz * .5)*step, p.y, .34) === null) continue;
        pending.push(q); seen.add(q);
      }
    }
    for (const p of seen) p.reachable = open;
    return open;
  };
}

export function mapLanding(world, traffic, x, z, place) {
  const b = world.bounds;
  if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return null;
  const bridge = world.bridge, lanes = fixtureLanes(world);
  const connected = connectedGround(world);
  if (bridge?.onDeck(x, z)) {
    const p = bridge.walkPointAt(bridge.stationAt(x, z), bridge.offsetAt(x, z) < 0 ? -1 : 1);
    x = p.x; z = p.z;
  }
  // Preserve precise clicks on walkable land. Resolve roofs and streets to
  // nearby dry ground, with a bounded search for points near the shoreline.
  const ref = place?.ref || world.solidAt(x, world.groundSurfaceAt(x, z) + .9, z)?.ref;
  const building = ref && world.byRef.get(ref);
  const limit = world.isWater(x, z) ? 34 : 80;
  let best, score = Infinity;
  for (let r = 0; r <= limit && r < score; r += 1.5) {
    const count = Math.max(1, Math.ceil(2 * Math.PI * r / 1.6));
    for (let i = 0; i < count; i++) {
      const a = 2 * Math.PI * i / count;
      const px = x + r * Math.cos(a), pz = z + r * Math.sin(a);
      const y = walkingHeight(world, px, pz, null, .58);
      if (y === null || traffic.carAt(px, pz, .65, y)) continue;
      if (bridge?.onDeck(px, pz)) {
        if (Math.abs(bridge.offsetAt(px, pz)) < BRIDGE_CURB.distance + .65) continue;
      } else if (lanes.near(px, pz, .42, false)) continue;
      const landedY = world.groundAt(px, pz, y);
      if (Math.abs(landedY - y) > .15) continue;
      // Stand far enough back to see the building. Prefer an unobstructed
      // camera arm and a paved walkway over an equally close patch of turf.
      let cost = r;
      const atEntry = atModeledEntry({x:px,z:pz,y:landedY}, place?.entry);
      // Revalidating an already selected point should not relocate it
      // unless the original point has become blocked.
      const preserve = r === 0 && place?.preserveLanding && (!place.entry || atEntry);
      if (building && !atEntry && !preserve) {
        const dx = px - building.cx, dz = pz - building.cz;
        const distance = Math.hypot(dx, dz) || 1;
        for (const d of [2, 4, 6]) {
          if (world.solidAt(px + dx*d/distance, y + 1.6 + d*.1, pz + dz*d/distance)) { cost += 9; break; }
        }
        if (world.typeAt(px, pz) === 3) cost += 3;
        if (cost >= score) continue;
        const gap = world.distToRef(ref, px, pz);
        cost += Math.max(0, 6-gap)*2.6 + Math.max(0, gap-12);
      }
      if (place?.entry && !atEntry) cost += 12;
      if (cost >= score || !connected(px, pz, y)) continue;
      score = cost;
      best = { x: px, z: pz, y: landedY };
      if ((!building && !place?.entry) || preserve || r === 0 && cost === 0) return best;
    }
  }
  return best || null;
}

const names = {
  '7': 'Lobby 7 · Rogers Building', '10': 'Great Dome · Lobby 10', '12': 'MIT.nano · Su Building',
  '46': 'Brain and Cognitive Sciences · Atrium',
  '14': 'Hayden Library', '62': 'East Campus', '64': 'East Campus', E28: 'MIT Museum',
  E62: 'Sloan School of Management', W35: 'Z Center · Zesiger Sports & Fitness Center',
};
// Common names are tied to MIT building references, not guessed coordinates.
// Sources: https://whereis.mit.edu/ and the MIT Facilities campus basemap.
// Preserve surveyed labels when present; aliases are searchable but aren't
// all drawn on the map, avoiding duplicate text at neighborhood scale.
const aliases = {
  '32': ['Stata Center', 'Ray and Maria Stata Center', 'CSAIL', 'LIDS'],
  '54': ['Green Building'], '50': ['Walker Memorial', 'Morss Hall'],
  '7': ['Rogers Building', '77 Massachusetts Avenue'], '10': ['Great Dome', 'Barker Library'],
  'E14': ['Media Lab'], 'E15': ['Wiesner Building', 'Media Lab', 'List Visual Arts Center', 'MIT Game Lab', 'Bartos Theater'],
  'W15': ['MIT Chapel'], 'W16': ['Kresge Auditorium', 'Kresge Little Theater'],
  'W18': ['Linde Music Building'], 'W20': ['Stratton Student Center', 'Student Center', 'Stud', 'Lobdell'],
  'W31': ['du Pont Gymnasium'], 'W32': ['du Pont Athletic Center'], 'W33': ['Rockwell Cage'],
  'W34': ['Johnson Athletic Center'], 'W35': ['Z Center', 'Zesiger Sports and Fitness Center'],
  'W46': ['New Vassar'], 'W51': ['Burton-Conner House', 'Burton Conner'],
  'W4': ['McCormick Hall'], 'W70': ['New House'], 'W71': ['Next House'],
  'W79': ['Simmons Hall'], 'W84': ['Tang Residence Hall'],
};
const fold = str => str.toLowerCase().replace(/[^a-z0-9]/g, '');

// MIT room numbers (32-141, 32-G470, E14-374L) should locate their
// buildings. Do not invent interior rooms or alter the landing point.
export function searchCampusPlaces(places, text, limit = 12) {
  const raw = text.trim().replace(/^building\s+/i,'');
  const room = raw.match(/^([a-z]*\d+[a-z]*)\s*-\s*[a-z]*\d+[a-z]*$/i);
  const building = room && places.find(p => fold(p.ref) === fold(room[1]));
  if (building) return [building];
  const q = fold(raw);
  if (!q) return [];
  function rank(p) {
    const ref = fold(p.ref), name = fold(p.name);
    const other = (aliases[p.ref.toUpperCase()] || []).map(fold);
    if (ref === q) return 0;
    if (name === q || other.includes(q)) return 1;
    if (ref.startsWith(q)) return 2;
    if ([name, ...other].some(v => v.startsWith(q))) return 3;
    if ([ref, name, ...other].some(v => v.includes(q))) return 4;
    return 5;
  }
  return places.map(p => ({ p, rank: rank(p) })).filter(r => r.rank < 5)
    .sort((a,b) => a.rank-b.rank || Number(!a.p.ref)-Number(!b.p.ref) || a.p.name.length-b.p.name.length)
    .slice(0,limit).map(r => r.p);
}

export function campusDirectory(world, landmarks, areas) {
  const places = [];
  for (const g of world.byRef.values()) {
    const label = names[g.ref] || g.label || aliases[g.ref.toUpperCase()]?.[0] || (g.ref.length > 8 ? g.ref : 'Building ' + g.ref);
    let x = g.cx, z = g.cz;
    const entry = modeledEntry(g.ref, landmarks, world);
    if (entry) {
      // Target the actual modeled E/Action interaction zone; mapLanding
      // still tests walking height, road traffic and connected ground.
      ({x,z} = entry);
    } else if (g.ref === '10' && landmarks.lobby10) {
      const f = landmarks.lobby10;
      x = f.x + f.ux * 14; z = f.z + f.uz * 14;
    }
    places.push({ ref: g.ref, name: label, x, z, lookX: g.cx, lookZ: g.cz, area: g.area, entry });
  }
  for (const a of areas) places.push({ name:a.n, ref:'', x:a.x, z:a.z });
  const { x0, z0, x1, z1 } = world.bounds;
  for (const a of world.data.A) {
    if (!a.n || !a.p.length || places.some(p => p.name === a.n)) continue;
    let x = 0, z = 0;
    for (let k = 0; k < a.p.length; k += 2) { x += a.p[k]; z += a.p[k + 1]; }
    x *= 2 / a.p.length; z *= 2 / a.p.length;
    // Some mapped polygons extend far beyond the playable area.
    if (x > x0 && x < x1 && z > z0 && z < z1) places.push({ name: a.n, ref: '', x, z });
  }
  if (world.bridge) places.push({name: 'Harvard Bridge', ref: '', ...world.bridge.walkPointAt(world.bridge.L/2)});
  places.sort((a,b) => a.ref.localeCompare(b.ref, 'en', { numeric:true }) || a.name.localeCompare(b.name));
  return places;
}

export function mapSearch(input, list, places, pick, returnToMap = () => {}) {
  let active = 0;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded','false'); input.removeAttribute('aria-activedescendant'); };
  function highlight() {
    [...list.children].forEach((el,i) => el.setAttribute('aria-selected', String(i === active)));
    input.setAttribute('aria-activedescendant', 'place-' + active);
  }
  function update() {
    list.replaceChildren(); input.removeAttribute('aria-activedescendant');
    if (!fold(input.value)) { close(); return; }
    const results = searchCampusPlaces(places, input.value);
    list.hidden = false; input.setAttribute('aria-expanded','true'); active = 0;
    if (!results.length) { list.textContent = 'No matching places'; return; }
    for (const p of results) {
      const btn = document.createElement('button'), badge = document.createElement('b');
      badge.textContent = p.ref && p.ref.length <= 8 ? p.ref : '·';
      btn.id = 'place-' + list.children.length; btn.setAttribute('role','option'); btn.tabIndex = -1;
      btn.append(badge, p.name);
      // Keep focus on the combobox when Safari would blur it before click.
      btn.onmousedown = e => e.preventDefault();
      btn.onclick = () => { close(); input.value = ''; input.blur(); pick(p); returnToMap(); };
      list.append(btn);
    }
    highlight();
  }
  input.oninput = input.onfocus = update;
  input.onkeydown = e => {
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation(); close(); input.blur(); returnToMap(); return;
    }
    if (list.hidden || !list.children.length) return;
    if (e.key === 'Enter') { e.preventDefault(); list.children[active].click(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + list.children.length) % list.children.length;
      highlight(); list.children[active].scrollIntoView({block:'nearest'});
    }
  };
  input.parentElement.onfocusout = e => { if (!input.parentElement.contains(e.relatedTarget)) close(); };
  return () => { close(); input.value = ''; input.blur(); };
}
