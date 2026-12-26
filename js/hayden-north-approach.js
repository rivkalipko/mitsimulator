import * as THREE from 'three';

// The two exterior flights are Cambridge stair features 784 and 847. Their
// grade changes are measured from USGS ground returns at the north entrances.
// The west switchback follows the KVA plan and the east one the mapped paths.
const angle = Math.atan2(3.91, 8.7);
const cos = Math.cos(angle), sin = Math.sin(angle);
const { clamp, lerp } = THREE.MathUtils;

function frame(ox, oz) {
  const at = (u, v) => [ox + cos * u + sin * v, oz - sin * u + cos * v];
  return {
    at,
    u: (x, z) => (x - ox) * cos - (z - oz) * sin,
    v: (x, z) => (x - ox) * sin + (z - oz) * cos,
    rect: (x0, x1, z0, z1) => [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)].flat(),
  };
}

const connector = frame(188.1, 43.1), mcDermott = frame(249.7, 13.9);
const connectorLow = 0.075, connectorTurn = 0.65, connectorHigh = 1.47;
const mcDermottLow = 0.13, mcDermottTurnLow = 0.69, mcDermottTurnHigh = 0.91, mcDermottHigh = 1.45;

export function haydenEntranceBlocksFixture(x, z) {
  if (x > 171 && x < 193 && z > 33 && z < 52) {
    const u = connector.u(x, z), v = connector.v(x, z);
    return (u >= -15.8 && u <= 2.2 && v >= -2.2 && v <= 1.5) ||
      (u >= -2.5 && u <= 2.3 && v >= -8.0 && v <= -2.2);
  }
  if (x > 244 && x < 264 && z > 0 && z < 20) {
    const u = mcDermott.u(x, z), v = mcDermott.v(x, z);
    return u >= -1.7 && u <= 10.65 && v >= -6.6 && v <= 3.42;
  }
  return false;
}

function transition(project, a, b, low, high) {
  return (x, z) => lerp(low, high, clamp((project(x, z) - a) / (b - a), 0, 1));
}

export function registerHaydenNorthApproach(site) {
  const nw = connector;
  const lowerPath = transition(nw.v, -6.0, -1.90, 0.068, connectorLow);
  site.add(nw.rect(-2.0, 1.92, -6.0, -1.90), lowerPath, 'granite');
  // Leave a full turning landing between the last post and the library.
  // Move both ends of the eight-riser flight to keep its original pitch.
  site.steps(nw.rect(-1.71, 1.77, -2.84, .10), nw.at(0, -2.84), nw.at(0, .10),
    connectorLow, connectorHigh, 8, 'granite');
  site.add(nw.rect(-3.20, 1.77, .10, 1.24), connectorHigh, 'granite');

  // Keep the west turning landing clear of the Building 2 wall and connect
  // both runs to their corresponding ends of the stairs and campus path.
  site.add(nw.rect(-6.30, -5.0, -6.0, -0.52), connectorLow, 'granite');
  site.add(nw.rect(-13.65, -6.30, -1.77, -0.52),
    transition(nw.u, -13.65, -6.30, connectorTurn, connectorLow), 'granite');
  site.add(nw.rect(-15.50, -13.65, -1.77, 1.04), connectorTurn, 'granite');
  site.add(nw.rect(-13.65, -3.20, -0.43, 1.04),
    transition(nw.u, -13.65, -3.20, connectorTurn, connectorHigh), 'granite');
  site.add(nw.rect(-3.20, -1.71, -0.43, 1.04), connectorHigh, 'granite');

  const ne = mcDermott;
  site.add(ne.rect(-1.16, 1.63, -6.26, -1.58), transition(ne.v, -6.26, -1.58, 0.074, mcDermottLow), 'granite');
  site.steps(ne.rect(-1.16, 1.54, -1.58, 1.56), ne.at(0, -1.58), ne.at(0, 1.56),
    mcDermottLow, mcDermottHigh, 8, 'granite');
  site.add(ne.rect(-1.16, 2.17, 1.56, 3.27), mcDermottHigh, 'granite');
  site.add(ne.rect(1.63, 8.76, -4.67, -2.32),
    transition(ne.u, 1.63, 8.76, mcDermottLow, mcDermottTurnLow), 'granite');
  site.add(ne.rect(8.76, 10.23, -4.67, 2.15),
    transition(ne.v, -2.32, 0.03, mcDermottTurnLow, mcDermottTurnHigh), 'granite');
  site.add(ne.rect(1.54, 8.76, 0.03, 2.15),
    transition(ne.u, 1.54, 8.76, mcDermottHigh, mcDermottTurnHigh), 'granite');
}

export function drawHaydenNorthFixtures(world, group) {
  const rods = [];
  const railHeight = 0.89;
  const vector = (site, u, v, y) => {
    const [x, z] = site.at(u, v);
    return new THREE.Vector3(x, y, z);
  };
  const rail = (site, u0, v0, u1, v1, low, high) => {
    const a = vector(site, u0, v0, low + railHeight), b = vector(site, u1, v1, high + railHeight);
    const count = Math.ceil(a.distanceTo(b) / 1.65);
    rods.push([a, b]);
    for (let i = 0; i <= count; i++) {
      const post = a.clone().lerp(b, i / count);
      const base = post.clone();
      base.y = world.gradeAt(post.x, post.z);
      rods.push([base, post]);
      if (i) {
        const start = a.clone().lerp(b, (i - 1) / count);
        world.addRail(start.x, start.z, post.x, post.z,
          Math.min(start.y, post.y) - railHeight, Math.max(start.y, post.y) + 0.018, 0.066);
      }
    }
  };
  for (const u of [-1.62, 1.66]) rail(connector, u, -2.67, u, 0.02, connectorLow, connectorHigh);
  rail(connector, -13.62, -1.70, -6.41, -1.70, connectorTurn, connectorLow);
  rail(connector, -15.36, -1.68, -15.36, 0.90, connectorTurn, connectorTurn);
  rail(connector, -13.62, -0.41, -3.23, -0.41, connectorTurn, connectorHigh);

  for (const u of [-1.09, 1.45]) rail(mcDermott, u, -1.49, u, 1.34, mcDermottLow, mcDermottHigh);
  rail(mcDermott, 1.67, -2.36, 8.73, -2.36, mcDermottLow, mcDermottTurnLow);
  rail(mcDermott, 10.11, -4.60, 10.11, 2.04, mcDermottTurnLow, mcDermottTurnHigh);
  rail(mcDermott, 2.25, 0.08, 8.72, 0.08, mcDermottHigh, mcDermottTurnHigh);

  const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.026, 0.026, 1, 8),
    new THREE.MeshStandardMaterial({ color: '#858985', roughness: 0.52, metalness: 0.38 }), rods.length);
  const upright = new THREE.Vector3(0, 1, 0), dummy = new THREE.Object3D();
  for (const [i, [a, b]] of rods.entries()) {
    const direction = b.clone().sub(a);
    dummy.position.copy(a).lerp(b, 0.5);
    dummy.quaternion.setFromUnitVectors(upright, direction.clone().normalize());
    dummy.scale.set(1, direction.length(), 1);
    dummy.updateMatrix();
    bars.setMatrixAt(i, dummy.matrix);
  }
  bars.name = 'Hayden north entrance handrails';
  bars.castShadow = bars.receiveShadow = true;
  group.add(bars);
}
