import * as THREE from 'three';
import { Acc, addFlatPoly } from './world.js';
import { haydenGarden } from './hayden-garden-layout.mjs';

export function buildHaydenGarden(world) {
  const g = haydenGarden(world.data);
  if (!g || !world.byRef.has('14')) return;
  const paving = new Acc(true, world.groundTex.concrete.size);
  addFlatPoly(paving, g.outer, [g.bed], .045, new THREE.Color('#c9c3b6'));
  if (paving.empty) return;
  const mesh = new THREE.Mesh(paving.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, map: world.groundTex.concrete.map, roughness: .92,
    polygonOffset: true, polygonOffsetUnits: -3,
  }));
  mesh.name = 'Hayden Library courtyard paved garden walk';
  mesh.receiveShadow = true;
  world.group.add(mesh);
}
