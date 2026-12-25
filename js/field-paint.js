// At rooftop distances a chalk stripe covers a fraction of a pixel. Bake the
// survey geometry into a mipmapped decal so its coverage survives minification.
import * as THREE from 'three';

export function fieldPaint(group, acc, name, quality, angle = Math.atan2(.4133, .9106)) {
  if (acc.empty) return;
  const c = Math.cos(angle), s = Math.sin(angle), { pos, col } = acc;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    const u = pos[i] * c - pos[i + 2] * s, v = pos[i] * s + pos[i + 2] * c;
    x0 = Math.min(x0, u); x1 = Math.max(x1, u);
    z0 = Math.min(z0, v); z1 = Math.max(z1, v);
  }
  const w = x1 - x0 + 2, h = z1 - z0 + 2;
  const canvas = document.createElement('canvas');
  const limit = quality === 'low' ? 1024 : 2048;
  const size = d => Math.min(limit, THREE.MathUtils.ceilPowerOfTwo(d * (limit / 216)));
  canvas.width = size(w); canvas.height = size(h);
  const ctx = canvas.getContext('2d'), color = new THREE.Color();
  ctx.scale(canvas.width / w, canvas.height / h);
  ctx.translate(1 - x0, 1 - z0);
  ctx.rotate(angle);
  let ink;
  for (let i = 0; i < pos.length; i += 9) {
    const style = color.fromArray(col, i).getStyle();
    if (ink !== style) {
      if (ink) ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = ink = style;
    }
    ctx.moveTo(pos[i], pos[i + 2]); ctx.lineTo(pos[i + 3], pos[i + 5]);
    ctx.lineTo(pos[i + 6], pos[i + 8]); ctx.closePath();
  }
  ctx.fill();
  // Keep the unpainted texels pale when filtering over the edge of a line.
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = 'rgba(255,255,255,.004)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map, roughness: 1, transparent: true, alphaTest: .012,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -14 }));
  const u = (x0 + x1) / 2, v = (z0 + z1) / 2;
  mesh.rotation.y = angle;
  mesh.position.set(c * u + s * v, pos[1], c * v - s * u);
  mesh.name = name;
  mesh.receiveShadow = true;
  group.add(mesh);
}
