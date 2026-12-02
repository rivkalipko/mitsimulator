import * as THREE from 'three';

const FORWARD = new THREE.Vector3(0, 0, 1);
const DOWN = new THREE.Vector3(0, -1, 0);

function part(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export class HarpoonEffects {
  constructor(scene) {
    const dark = new THREE.MeshStandardMaterial({ color: 0x233341, roughness: .76 });
    const shell = new THREE.MeshStandardMaterial({ color: 0xe2ad44, roughness: .54, metalness: .22 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x9db6bd, roughness: .37, metalness: .34 });
    const glow = new THREE.MeshBasicMaterial({ color: 0x6ee6f1, toneMapped: false });
    const box = (parent, mat, x, y, z, w, h, d) => part(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    const spool = (parent, mat, x, y, z, radius, depth) => part(parent,
      new THREE.CylinderGeometry(radius, radius, depth, 10).rotateZ(Math.PI / 2), mat, x, y, z);
    const sleeve = (parent, mat, y, z, radius, depth) => part(parent,
      new THREE.CylinderGeometry(radius, radius, depth, 10).rotateX(Math.PI / 2), mat, 0, y, z);

    this.root = new THREE.Group();
    this.root.name = 'Harpoon equipment and tether';
    this.root.visible = false;
    scene.add(this.root);

    const launcher = new THREE.Group();
    launcher.name = 'Harpoon launcher';
    this.root.add(launcher);
    const grip = box(launcher, dark, 0, -.17, -.34, .105, .23, .115);
    grip.rotation.x = .22;
    box(launcher, shell, 0, -.031, -.31, .21, .19, .30);
    box(launcher, dark, 0, .062, -.28, .12, .043, .29);
    sleeve(launcher, metal, 0, -.125, .064, .29);
    sleeve(launcher, dark, 0, -.044, .087, .088);
    sleeve(launcher, glow, 0, -.009, .067, .014);
    sleeve(launcher, dark, 0, -.002, .042, .012);
    box(launcher, shell, 0, -.202, -.21, .12, .08, .205);
    spool(launcher, dark, 0, -.172, -.173, .115, .198);
    spool(launcher, shell, 0, -.172, -.173, .101, .216);
    spool(launcher, glow, 0, -.172, -.173, .071, .222);
    spool(launcher, metal, 0, -.172, -.173, .039, .226);

    // Reuse one tapered tube for the straight and slack shapes.
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(1, .12, 1, 6, 10).rotateX(Math.PI / 2), glow);
    cable.name = 'Harpoon cable';
    cable.frustumCulled = false;
    const cablePositions = cable.geometry.attributes.position;
    cablePositions.setUsage(THREE.DynamicDrawUsage);
    this.root.add(cable);

    const head = new THREE.Group();
    head.name = 'Harpoon anchor';
    this.root.add(head);
    sleeve(head, metal, 0, -.105, .042, .21);
    sleeve(head, glow, 0, -.027, .072, .049);
    const ring = part(head, new THREE.TorusGeometry(.155, .018, 6, 16), glow, 0, 0, -.057);

    Object.assign(this, { launcher, cable, head, ring });
    this.delta = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.headAim = new THREE.Vector3();
    this.gravityAcrossCable = new THREE.Vector3();
    this.localGravity = new THREE.Vector3();
    this.inverseCableRotation = new THREE.Quaternion();
    this.straightCable = cablePositions.array.slice();
    this.cableBent = false;
  }

  bendCable(sag, radius) {
    if (!sag && !this.cableBent) return;
    const { position } = this.cable.geometry.attributes;
    const local = this.localGravity.copy(this.gravityAcrossCable)
      .applyQuaternion(this.inverseCableRotation.copy(this.cable.quaternion).invert());
    const scale = sag / radius;
    for (let i = 0; i < this.straightCable.length; i += 3) {
      const t = this.straightCable[i + 2] + .5;
      const bend = 4 * t * (1 - t) * scale;
      position.array[i] = this.straightCable[i] + local.x * bend;
      position.array[i + 1] = this.straightCable[i + 1] + local.y * bend;
    }
    position.needsUpdate = true;
    this.cableBent = sag > 0;
  }

  update(origin, direction, destination, attached, visible, slack = 0) {
    this.root.visible = visible;
    this.cable.visible = this.head.visible = visible && destination != null;
    if (!visible) return;

    this.launcher.position.copy(origin);
    this.launcher.quaternion.setFromUnitVectors(FORWARD, direction);
    if (!destination) return;

    const delta = this.delta.subVectors(destination, origin);
    const length = delta.length();
    if (length < .025) {
      this.cable.visible = this.head.visible = false;
      return;
    }

    const aim = this.aim.copy(delta).divideScalar(length);
    const thickness = .023 + Math.min(length, 160) * .00067;
    this.cable.position.copy(origin).addScaledVector(delta, .5);
    this.cable.quaternion.setFromUnitVectors(FORWARD, aim);
    this.cable.scale.set(thickness, thickness, length);

    // Gravity bends across the chord. Keep the ends fixed and damp visual sag near vertical.
    const sag = attached && slack > .025 ? Math.min(4, length * .22, Math.sqrt(.375 * length * slack)) : 0;
    this.gravityAcrossCable.copy(DOWN).addScaledVector(aim, aim.y);
    this.bendCable(sag, thickness);

    const headAim = this.headAim.copy(aim).addScaledVector(this.gravityAcrossCable, -4 * sag / length).normalize();
    this.head.position.copy(destination).addScaledVector(headAim, -.02);
    this.head.quaternion.setFromUnitVectors(FORWARD, headAim);
    this.ring.visible = attached;
    this.ring.scale.setScalar(1 + Math.min(length, 160) * .017);
  }
}
