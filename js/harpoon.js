import { Vector3 } from 'three';
import { HarpoonEffects } from './harpoon-effects.js';

const RANGE = 88;
const CHEST = 1.18;
const TERRAIN = Symbol('terrain');

function trace(world, origin, direction, range) {
  const point = new Vector3();
  const obstacle = (distance) => {
    point.copy(origin).addScaledVector(direction, distance);
    if (point.y <= world.gradeAt(point.x, point.z) && world.isLand(point.x, point.z)) return TERRAIN;
    return world.solidAt(point.x, point.y, point.z);
  };
  let near = 0;
  while (near < range) {
    let far = Math.min(near + .42, range);
    const block = obstacle(far);
    if (block) {
      for (let i = 0; i < 7; i++) {
        const mid = (near + far) / 2;
        if (obstacle(mid)) far = mid;
        else near = mid;
      }
      const surface = obstacle(far);
      return { point, anchor: surface === TERRAIN || Boolean(surface?.ring), distance: far };
    }
    near = far;
  }
  return { point, anchor: false, distance: range };
}

export class Harpoon {
  constructor(scene) {
    this.effects = new HarpoonEffects(scene);
    this.equipped = false;
    this.shot = null;
    this.momentum = 0;
    this.aim = new Vector3();
    this.chest = new Vector3();
    this.origin = new Vector3();
    this.direction = new Vector3();
    this.endpoint = new Vector3();
    this.delta = new Vector3();
  }

  fire(world, player, camera) {
    if (this.shot) return false;
    this.equipped = true;
    camera.getWorldDirection(this.aim);
    this.chest.set(player.x, player.y + CHEST, player.z);
    const view = trace(world, camera.position, this.aim, RANGE + camera.position.distanceTo(this.chest));
    this.direction.subVectors(view.point, this.chest).normalize();
    if (this.direction.dot(this.aim) < .2) this.direction.copy(this.aim);
    const hit = trace(world, this.chest, this.direction, RANGE);
    const target = hit.point;
    const mode = !hit.anchor || hit.distance < 3.2 ? 'miss' : target.y - player.y >= 5.5 ? 'swing' : 'zip';
    this.shot = { mode, target, distance: hit.distance, traveled: 0, attached: false, length: 0, age: 0 };
    return true;
  }

  release() {
    if (this.shot?.mode !== 'swing') return;
    this.cancel(this.shot.attached);
  }

  cancel(keepMomentum = false) {
    this.shot = null;
    this.momentum = keepMomentum ? .75 : 0;
  }

  step(dt, player, input, moveX, moveZ) {
    this.momentum = Math.max(0, this.momentum - dt);
    const shot = this.shot;
    if (!shot) return null;
    shot.age += dt;
    if (!shot.attached) {
      shot.traveled += 115 * dt;
      if (shot.traveled < shot.distance) return null;
      if (shot.mode === 'miss') {
        if (shot.traveled > shot.distance + 22) this.cancel();
        return null;
      }
      shot.attached = true;
      shot.length = Math.max(2.5, Math.hypot(shot.target.x - player.x, shot.target.y - player.y - CHEST, shot.target.z - player.z) - .8);
    }

    const zip = shot.mode === 'zip';
    const lift = zip ? Math.max(.2, shot.target.y - player.y - CHEST) : shot.target.y - player.y - CHEST;
    this.delta.set(shot.target.x - player.x, lift, shot.target.z - player.z);
    const distance = this.delta.length();
    if (distance < (zip ? 1.05 : 1.45) || (zip && shot.age > 2.6)) {
      if (zip) {
        player.vx *= .18;
        player.vz *= .18;
      }
      this.cancel(!zip);
      return null;
    }

    this.delta.multiplyScalar(1 / distance);
    if (zip) {
      const speed = Math.min(21, 3 + distance * 4);
      player.vx = this.delta.x * speed;
      player.vy = this.delta.y * speed;
      player.vz = this.delta.z * speed;
    } else {
      shot.length = Math.max(2.5, shot.length - (input.run ? 13 : 4.4) * dt);
      const motion = player.vx * this.delta.x + player.vy * this.delta.y + player.vz * this.delta.z;
      const tension = distance > shot.length ? Math.max(0, (distance - shot.length) * 34 - motion * 5) : 0;
      const impulse = Math.min(95, tension) * dt;
      player.vx += this.delta.x * impulse + moveX * 8 * dt;
      player.vy += this.delta.y * impulse;
      player.vz += this.delta.z * impulse + moveZ * 8 * dt;
      const speed = Math.hypot(player.vx, player.vy, player.vz);
      if (speed > 23) {
        const scale = 23 / speed;
        player.vx *= scale;
        player.vy *= scale;
        player.vz *= scale;
      }
    }
    return shot.mode;
  }

  draw(player, camera, firstPerson, visible) {
    if (!visible) {
      this.effects.update(this.origin, this.aim, null, false, false);
      return;
    }
    camera.getWorldDirection(this.aim);
    const shot = this.shot;
    this.origin.set(player.x, player.y + CHEST, player.z);
    if (firstPerson) {
      this.origin.copy(camera.position).addScaledVector(this.aim, .89);
      this.origin.y -= .24;
    } else this.origin.addScaledVector(this.aim, .53);
    const right = Math.hypot(this.aim.x, this.aim.z) || 1;
    this.origin.x -= this.aim.z * .28 / right;
    this.origin.z += this.aim.x * .28 / right;
    let endpoint = null;
    if (shot) {
      const fraction = shot.attached ? 1 : Math.min(1, shot.traveled / (shot.distance || 1));
      endpoint = this.endpoint.copy(this.origin).lerp(shot.target, fraction);
    }
    this.effects.update(this.origin, this.aim, endpoint, shot?.attached ?? false, true);
  }
}
