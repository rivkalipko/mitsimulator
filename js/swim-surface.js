import * as THREE from 'three';

// Broken arcs spread from the point where a limb re-enters the surface.
function rippleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  g.lineCap = 'round';
  for (const radius of [36, 47]) {
    for (const [start, end] of [[0.17, 1.86], [2.35, 4.07], [4.54, 5.89]]) {
      for (const [width, opacity] of [[6, 0.14], [2, 0.34]]) {
        g.strokeStyle = 'rgba(218,236,229,' + opacity + ')';
        g.lineWidth = width;
        g.beginPath();
        for (let step = 0; step <= 16; step++) {
          const a = start + (end - start) * step / 16 + radius * .037;
          const r = radius + 2.1 * Math.sin(3 * a + radius) + 1.6 * Math.cos(5 * a);
          const x = 64 + r * Math.cos(a), y = 64 + .72 * r * Math.sin(a);
          if (step === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
    }
  }
  for (const [x, y, rx, ry, angle] of [[54, 62, 12, 3, -.38], [67, 69, 8, 2, .16], [60, 53, 5, 2, -.27]]) {
    const wash = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    wash.addColorStop(0, 'rgba(218,236,229,.54)');
    wash.addColorStop(1, 'rgba(218,236,229,0)');
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(rx, ry);
    g.fillStyle = wash;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function swimmerRipples(scene, waterY) {
  const marks = [];
  const previous = Array.from({ length: 4 }, () => new THREE.Vector3());
  const contact = new THREE.Vector3();
  let tracking = false, next = 0;
  function stamp(x, z, heading, hand) {
    if (!marks.length) {
      const texture = rippleTexture(), plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      for (let i = 0; i < 8; i++) {
        const mark = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
        mark.name = 'Swim ripple';
        mark.renderOrder = 1;
        mark.visible = false;
        scene.add(mark);
        marks.push(mark);
      }
    }
    const mark = marks[next];
    next = (next + 1) % marks.length;
    mark.position.set(x, waterY + 0.014, z);
    mark.rotation.y = heading + .2 * Math.sin(2.4 * x + z);
    mark.userData.age = 0;
    mark.userData.hand = hand;
    mark.visible = true;
  }
  return (dt, person, swimming) => {
    const stroking = swimming && person.swimEffort > 0.45;
    let entry = false;
    if (stroking) {
      for (let i = 0; i < 4; i++) {
        const hand = i < 2;
        if (hand) (i === 0 ? person.aL : person.aR).wrist.localToWorld(contact.set(0, -0.063, 0.014));
        else (i === 2 ? person.lL : person.lR).foot.localToWorld(contact.set(0, -0.062, -0.058));
        const last = previous[i];
        if (tracking && last.y > waterY && contact.y <= waterY && last.distanceToSquared(contact) < 1) {
          // Interpolate to the surface even on a slow frame.
          const t = (last.y - waterY) / (last.y - contact.y);
          stamp(THREE.MathUtils.lerp(last.x, contact.x, t), THREE.MathUtils.lerp(last.z, contact.z, t), person.root.rotation.y + i * 1.8, hand);
          if (hand) entry = true;
        }
        last.copy(contact);
      }
    }
    tracking = stroking;
    for (const mark of marks) {
      if (!mark.visible) continue;
      const hand = mark.userData.hand;
      const age = mark.userData.age += dt / (hand ? 1 : .62);
      mark.visible = age < 1;
      mark.scale.setScalar(hand ? 0.19 + 0.85 * age : 0.15 + 0.34 * age);
      mark.material.opacity = (hand ? .7 : .54) * (1 - Math.min(age, 1)) ** 1.4;
    }
    return entry;
  };
}
