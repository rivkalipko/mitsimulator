import { Vector3 } from 'three';
import { HarpoonEffects } from './harpoon-effects.js';

export const HARPOON_RANGE = 160;
const MIN_RANGE = 3.2;
const CHEST = 1.18;
const RETRACT_TIME = .18;
const TAKEOFF_TIME = .67;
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
    let far = Math.min(near + .36, range);
    if (obstacle(far)) {
      for (let i = 0; i < 7; i++) {
        const mid = (near + far) / 2;
        if (obstacle(mid)) far = mid;
        else near = mid;
      }
      return { point, surface: obstacle(far), distance: far };
    }
    near = far;
  }
  return { point, surface: null, distance: range };
}

function attachable(surface) {
  return surface === TERRAIN || Boolean(surface?.ring);
}

export class Harpoon {
  constructor(scene) {
    this.effects = new HarpoonEffects(scene);
    this.equipped = false;
    this.shot = null;
    this.momentum = 0;
    this.aimWait = 0;
    this.aimState = 'search';
    this.aim = new Vector3();
    this.chest = new Vector3();
    this.origin = new Vector3();
    this.direction = new Vector3();
    this.endpoint = new Vector3();
    this.delta = new Vector3();
    this.motion = new Vector3();
    this.steer = new Vector3();
  }

  target(world, player, camera) {
    camera.getWorldDirection(this.aim);
    const chest = this.chest.set(player.x, player.y + CHEST, player.z);
    const view = trace(world, camera.position, this.aim, HARPOON_RANGE + camera.position.distanceTo(chest));
    const direction = this.direction.subVectors(view.point, chest);
    const distance = direction.length();
    direction.normalize();
    if (direction.dot(this.aim) < .2) direction.copy(this.aim);

    // Only latch onto the surface under the reticle. Check it again from the
    // player, since the third-person camera can see around an intervening edge.
    const hit = trace(world, chest, direction, Math.min(HARPOON_RANGE, Math.max(MIN_RANGE, distance + .08)));
    const valid = attachable(view.surface) && distance >= MIN_RANGE && distance <= HARPOON_RANGE &&
      hit.surface === view.surface && hit.point.distanceToSquared(view.point) < 1.44;
    const mode = hit.point.y - player.y >= 5.5 ? 'swing' : 'zip';
    return {
      mode: valid ? mode : 'miss',
      target: hit.point,
      distance: hit.distance,
      ground: valid && hit.surface === TERRAIN,
    };
  }

  updateAim(dt, world, player, camera) {
    if (this.shot && this.shot.phase !== 'retract') return;
    this.aimWait -= dt;
    if (this.aimWait > 0) return;
    this.aimWait = .1;
    this.aimState = this.target(world, player, camera).mode === 'miss' ? 'search' : 'ready';
  }

  get feedback() {
    const shot = this.shot;
    if (!shot) return this.aimState;
    if (shot.phase === 'outbound') return 'flying';
    if (shot.phase === 'retract') return shot.mode === 'miss' ? 'miss' : this.aimState;
    return shot.mode;
  }

  muzzle(player, camera, firstPerson) {
    const origin = this.origin.set(player.x, player.y + CHEST, player.z);
    if (firstPerson) {
      origin.copy(camera.position).addScaledVector(this.aim, .89);
      origin.y -= .24;
    } else origin.addScaledVector(this.aim, .53);
    const side = .28 / (Math.hypot(this.aim.x, this.aim.z) || 1);
    origin.x -= this.aim.z * side;
    origin.z += this.aim.x * side;
    return origin;
  }

  fire(world, player, camera, firstPerson = false) {
    const aim = this.target(world, player, camera);
    this.equipped = true;
    const launch = this.muzzle(player, camera, firstPerson).clone();
    this.shot = {
      ...aim, launch, phase: 'outbound', clock: 0, flight: .11 + aim.distance * .0019,
      released: false, attached: false, length: 0, reelSpeed: 0, slack: 0, stalled: 0, clearanceWait: 0,
    };
  }

  release() {
    const shot = this.shot;
    if (shot?.mode !== 'swing') return;
    if (shot.attached) this.finish(true);
    else shot.released = true;
  }

  finish(keepMomentum = false) {
    this.shot.phase = 'retract';
    this.shot.clock = 0;
    this.shot.attached = false;
    this.momentum = keepMomentum ? 1.1 : 0;
    this.aimWait = 0;
  }

  cancel() {
    this.shot = null;
    this.momentum = 0;
    this.aimWait = 0;
    this.aimState = 'search';
  }

  step(dt, player, input, moveX, moveZ, gravity = 24) {
    this.momentum = Math.max(0, this.momentum - dt);
    const shot = this.shot;
    if (!shot) return null;
    shot.clock += dt;
    if (shot.phase === 'retract') {
      if (shot.clock >= RETRACT_TIME) this.shot = null;
      return null;
    }
    this.delta.set(shot.target.x - player.x, shot.target.y - player.y - (shot.ground ? 0 : CHEST),
      shot.target.z - player.z);
    const distance = this.delta.length();
    if (shot.phase === 'outbound') {
      if (shot.clock < shot.flight) return null;
      if (shot.mode === 'miss' || shot.released) {
        this.finish();
        return null;
      }
      shot.phase = 'attached';
      shot.attached = true;
      shot.length = Math.max(2.35, distance);
      shot.takeoff = shot.mode === 'swing' && player.onGround ? TAKEOFF_TIME : 0;
    }

    const zip = shot.mode === 'zip';
    if (zip && distance < .85) {
      this.finish();
      return null;
    }
    if (distance < .05) return shot.mode;

    const direction = this.delta.divideScalar(distance);
    const motion = this.motion.set(player.vx, player.vy, player.vz);
    if (zip) {
      const remaining = Math.max(0, distance - .60);
      const speed = Math.min(28, Math.sqrt(2 * 42 * remaining), 5.2 * remaining);
      // Ease onto the tether, then slow as a function of distance so a long
      // throw keeps pulling and a close throw doesn't hit full speed.
      this.steer.copy(direction).multiplyScalar(speed).sub(motion).clampLength(0, 46 * dt);
      motion.add(this.steer);
    } else {
      const reelTarget = input.run ? 14 : 5.7;
      shot.reelSpeed += (reelTarget - shot.reelSpeed) * (1 - Math.exp(-dt * 6));
      const previousLength = shot.length;
      shot.length = Math.max(2.35, shot.length - shot.reelSpeed * dt);
      const shortening = dt > 0 ? (previousLength - shot.length) / dt : 0;
      const stretch = distance - shot.length;
      const inwardSpeed = motion.dot(direction);
      const predictedStretch = stretch - inwardSpeed * dt;
      const correction = Math.min(10, Math.max(0, stretch) * 7);
      if (stretch >= 0 || predictedStretch > 0) {
        const tension = Math.max(0, shortening + correction - inwardSpeed);
        motion.addScaledVector(direction, Math.min(62 * dt, tension * (1 - Math.exp(-dt * 13))));
      }
      const steer = this.steer.set(moveX, 0, moveZ);
      steer.addScaledVector(direction, -steer.dot(direction));
      const steering = Math.max(0, 1 - Math.max(0, motion.dot(steer)) / 23);
      motion.addScaledVector(steer, 8.5 * steering * dt);
      if (shot.takeoff > 0) {
        const ramp = Math.min(1, (TAKEOFF_TIME - shot.takeoff) / .16, shot.takeoff / .20);
        const lift = gravity + Math.max(0, 5.2 - motion.y) * 10;
        motion.y += Math.min(62, lift) * ramp * dt;
        shot.takeoff = Math.max(0, shot.takeoff - dt);
      }
      shot.slack = Math.max(0, -stretch);
    }
    player.vx = motion.x;
    player.vy = motion.y;
    player.vz = motion.z;
    return shot.mode;
  }

  checkMotion(dt, world, player, moved, obstructed) {
    const shot = this.shot;
    if (!shot?.attached) return;
    const stopped = moved < .9 * dt && (obstructed || shot.mode === 'zip');
    shot.stalled = stopped ? shot.stalled + dt : 0;
    if (shot.stalled > .38) {
      this.finish(shot.mode === 'swing');
      return;
    }
    // Check the cable as the player swings across a corner. Leave the final
    // half metre to the anchor itself, which is deliberately on its surface.
    if (shot.mode !== 'swing') return;
    shot.clearanceWait -= dt;
    if (shot.clearanceWait > 0) return;
    shot.clearanceWait = .12;
    const chest = this.chest.set(player.x, player.y + CHEST, player.z);
    const direction = this.delta.subVectors(shot.target, chest);
    const distance = direction.length();
    if (distance > 1 && trace(world, chest, direction.divideScalar(distance), distance - .5).surface) {
      this.finish(true);
    }
  }

  draw(player, camera, firstPerson, visible) {
    if (!visible) {
      this.effects.update(this.origin, this.aim, null, false, false);
      return;
    }
    camera.getWorldDirection(this.aim);
    const origin = this.muzzle(player, camera, firstPerson);
    const shot = this.shot;
    let endpoint = null;
    if (shot?.phase === 'outbound') {
      endpoint = this.endpoint.copy(shot.launch).lerp(shot.target, Math.min(1, shot.clock / shot.flight));
    } else if (shot?.phase === 'retract') {
      endpoint = this.endpoint.copy(origin).lerp(shot.target, Math.max(0, 1 - shot.clock / RETRACT_TIME));
    } else if (shot) endpoint = shot.target;
    const direction = !firstPerson && endpoint && origin.distanceToSquared(endpoint) > .01
      ? this.direction.subVectors(endpoint, origin).normalize() : this.aim;
    this.effects.update(origin, direction, endpoint, shot?.attached ?? false, true, shot?.attached ? shot.slack : 0);
  }
}
