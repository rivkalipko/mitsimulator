// Brass Rats (MIT class rings) hidden around campus.
import * as THREE from 'three';
import { MEMORIAL_CASE } from './lobby10-alcove.mjs';
import { pip } from './world.js';

const SPOTS = [
  ['54', 'on the roof of the Green Building'],
  ['32', 'up on the Stata Center'],
  ['W79', 'on the roof of Simmons Hall'],
  ['E14', 'on top of the Media Lab'],
  ['W16', 'on top of Kresge Auditorium’s shell'],
  ['W7', 'on the roof of Baker House'],
  ['W20', 'on the roof of the Student Center'],
  ['76', 'on the roof of the Koch Institute'],
  ['W15', 'on the roof of the MIT Chapel'],
  ['bridge', 'at the halfway mark of the Harvard Bridge'],
  ['briggs', 'in the middle of Briggs Field'],
  ['lobby10', 'inside Lobby 10, on the display case'],
];

function roofSpot(world, ref) {
  const g = world.byRef.get(ref); if (!g) return null;
  const parts = g.parts.filter((p) => p.i >= 0 || p.roof === 'shell').sort((a, b) => b.top - a.top);
  for (const b of parts) {
    let best = null, bd = Infinity;
    for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) {
      const x = b.minx + (b.maxx - b.minx) * i / 14, z = b.minz + (b.maxz - b.minz) * j / 14;
      if (!world.inside(b, x, z)) continue;
      const y = world.roofAt(b, x, z);
      // keep clear of anything standing on the roof (radomes, towers, mechanical units)
      if (world.solidAt(x, y + 1.0, z) || world.solidAt(x + 2, y + 1.0, z) || world.solidAt(x - 2, y + 1.0, z) || world.solidAt(x, y + 1.0, z + 2) || world.solidAt(x, y + 1.0, z - 2)) continue;
      if (Math.hypot(x - b.cx, z - b.cz) < 7 && ref === '54') continue;
      const d = Math.hypot(x - b.cx, z - b.cz); if (d < bd) { bd = d; best = { x, z }; }
    }
    if (best) return { x: best.x, y: world.roofAt(b, best.x, best.z) + 0.9, z: best.z };
  }
  return null;
}

export class Rats {
  constructor(scene, world, progress) {
    this.progress = progress; this.list = [];
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8a945, metalness: 1, roughness: 0.22, emissive: 0x6a4708, emissiveIntensity: 0.7 });
    const ringG = new THREE.TorusGeometry(0.34, 0.09, 14, 36);
    const bezelG = new THREE.BoxGeometry(0.26, 0.22, 0.12);
    const glowC = document.createElement('canvas'); glowC.width = glowC.height = 64; { const g = glowC.getContext('2d'); const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,220,140,0.9)'); rg.addColorStop(1, 'rgba(255,200,100,0)'); g.fillStyle = rg; g.fillRect(0, 0, 64, 64); }
    this.glowMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowC), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.make = () => {
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(ringG, gold); ring.castShadow = true; grp.add(ring);
      const bez = new THREE.Mesh(bezelG, gold); bez.position.y = 0.38; grp.add(bez);
      const glow = new THREE.Sprite(this.glowMat); glow.scale.set(2.2, 2.2, 1); grp.add(glow);
      return grp;
    };
    for (const [id, hint] of SPOTS) {
      let pos = null, inside = false;
      if (id === 'bridge' && world.bridge) {
        // Keep the hovering ring beside the painted halfway inscription.
        pos = world.bridge.walkPointAt(world.bridge.L / 2 + 2.8, -1);
        pos.y += 0.84;
      } else if (id === 'briggs') {
        const a = world.data.A.find((q) => q.n === 'Briggs Field');
        if (a) { let sx = 0, sz = 0; const n = a.p.length / 2; for (let i = 0; i < a.p.length; i += 2) { sx += a.p[i]; sz += a.p[i + 1]; } pos = { x: sx / n, y: 1.0, z: sz / n }; if (!pip(pos.x, pos.z, a.p)) pos = null; }
      } else if (id === 'lobby10') { pos = { ...MEMORIAL_CASE }; inside = true; }
      else pos = roofSpot(world, id);
      if (!pos) continue;
      const mesh = this.make(); mesh.position.set(pos.x, pos.y, pos.z);
      if (!inside) scene.add(mesh);
      this.list.push({ id, hint, ...pos, inside, mesh, got: !!progress.rats?.[id] });
      if (progress.rats?.[id]) mesh.visible = false;
    }
  }
  attachInterior(scene) { for (const r of this.list) if (r.inside && !r.mesh.parent) scene.add(r.mesh); }
  get total() { return this.list.length; }
  get count() { return this.list.filter((r) => r.got).length; }
  hint() { const left = this.list.filter((r) => !r.got); return left.length ? left[Math.floor(Math.random() * left.length)].hint : null; }
  update(t, player, inside) {
    let got = null;
    for (const r of this.list) {
      if (r.got) continue;
      r.mesh.rotation.y = t * 1.8; r.mesh.position.y = r.y + Math.sin(t * 2 + r.x) * 0.12;
      if (r.inside !== inside) continue;
      if (Math.hypot(player.x - r.x, player.z - r.z) < 1.6 && Math.abs(player.y + 0.9 - r.y) < 2) {
        r.got = true; r.mesh.visible = false;
        this.progress.rats = this.progress.rats || {}; this.progress.rats[r.id] = true; got = r;
      }
    }
    return got;
  }
}
