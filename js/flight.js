// An independent camera. Moving it never teleports the student, advances
// an activity, or changes the heading used for walking and cycling.
import * as THREE from 'three';

export class Flight {
  constructor(camera, cam) {
    this.yaw = cam.yaw;
    this.pitch = cam.pitch;
    this.position = camera.position.clone();
    this.velocity = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.up = this.down = this.fast = false;
  }

  look(horizontal, vertical, dt) {
    // Keyboard look is independent of the movement vector and frame rate.
    this.yaw -= horizontal * 1.45 * dt;
    this.pitch = THREE.MathUtils.clamp(this.pitch + vertical * 1.15 * dt, -1.55, 1.55);
  }

  level() { this.pitch = 0; }

  update(camera, world, input, descending, dt) {
    const { velocity, position, target, yaw, pitch } = this;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const lift = Number(this.up || input.jumpHeld) - Number(this.down || descending);
    // Horizontal movement remains level while looking straight down.
    target.set(c * input.x - s * input.y, lift, -s * input.x - c * input.y);
    target.clampLength(0, 1).multiplyScalar(input.run || this.fast ? 52 : 15);
    velocity.lerp(target, 1 - Math.exp(-dt * (target.lengthSq() ? 7 : 12)));
    if (velocity.lengthSq() < .0001) velocity.setScalar(0);
    const { x0, z0, x1, z1 } = world.bounds;
    // A camera can pass under a thin canopy. Walking step assistance
    // would otherwise lift the floor to an overhead sheet of metal.
    const count = Math.ceil(velocity.length() * dt / .22);
    for (let i = 0; i < count; i++) {
      for (const axis of ['y', 'x', 'z']) {
        if (!velocity[axis]) continue;
        const previous = position[axis];
        position[axis] += velocity[axis] * dt / count;
        const { x, y, z } = position;
        if (x < x0 || x > x1 || z < z0 || z > z1 || y > 395 || y < .58 ||
            world.solidAt(x, y, z) || y < world.groundAt(x, z, y, 0) + .58 ||
            world.solidAt(x + (axis === 'x' ? .38 * Math.sign(velocity.x) : 0),
              y + (axis === 'y' ? .38 * Math.sign(velocity.y) : 0),
              z + (axis === 'z' ? .38 * Math.sign(velocity.z) : 0))) {
          position[axis] = previous;
          velocity[axis] = 0;
        }
      }
    }
    camera.position.copy(position);
    camera.rotation.set(-pitch, yaw, 0, 'YXZ');
  }
}
