import * as THREE from 'three';

// Share one exterior view across each lobby's three window bays. Projecting
// through the pane lets scenery appear from behind a mullion as the player walks.
export class CorridorWindows {
  constructor() {
    // Two adjoining views cover the full width, even looking along the glass.
    this.camera = new THREE.PerspectiveCamera(114, 1, .3, 7000);
    this.views = ['lobby7', 'lobby10'].map(name => {
      const isWest = name === 'lobby7';
      const target = new THREE.WebGLRenderTarget(1024, 512);
      target.scissorTest = true;
      const material = new THREE.MeshBasicMaterial({ map: target.texture });
      material.onBeforeCompile = shader => {
        shader.uniforms.origin = { value: isWest ? new THREE.Vector3(-12, 4, 0) : new THREE.Vector3(111, 4, 14) };
        shader.uniforms.outward = { value: isWest ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, 0, 1) };
        shader.uniforms.viewScale = { value: Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) };
        shader.uniforms.distanceToView = { value: isWest ? 32 : 68 };
        shader.vertexShader = 'varying vec3 panePosition;\n' + shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\npanePosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = `
          varying vec3 panePosition;
          uniform vec3 origin, outward;
          uniform float viewScale, distanceToView;
        ` + shader.fragmentShader.replace('#include <map_fragment>', `
          vec3 ray = normalize(panePosition - cameraPosition);
          vec3 hit = (panePosition - origin) / distanceToView + ray / max(.001, dot(ray, outward));
          vec3 right = cross(outward, vec3(0.0, 1.0, 0.0));
          float side = dot(hit, right) < 0.0 ? -1.0 : 1.0;
          vec3 forward = (outward + side * right) * .70710678;
          vec3 across = (right - side * outward) * .70710678;
          vec2 uv = .5 + vec2(dot(hit, across), hit.y) / (2.0 * viewScale * dot(hit, forward));
          uv = clamp(uv, .001, .999);
          uv.x = (uv.x + step(0.0, side)) * .5;
          diffuseColor *= texture2D(map, uv);
        `);
      };
      return { name, target, material };
    });
  }
  update(renderer, outsideScene, landmarks, minutes, weather) {
    // The actual outdoor scene supplies the season and the light in each bay.
    if (this.weather === weather && Math.abs(minutes - this.minutes) < 12) return;
    const previousTarget = renderer.getRenderTarget();
    try {
      for (const { name, target } of this.views) {
        const entry = landmarks[name];
        if (!entry) continue;
        this.camera.position.set(entry.x + entry.ux * .65, 6.2, entry.z + entry.uz * .65);
        const p = this.camera.position;
        for (const side of [-1, 1]) {
          const left = side < 0 ? 0 : target.height;
          target.viewport.set(left, 0, target.height, target.height);
          target.scissor.copy(target.viewport);
          this.camera.lookAt(p.x + entry.ux - side * entry.uz, p.y, p.z + entry.uz + side * entry.ux);
          renderer.setRenderTarget(target);
          renderer.render(outsideScene, this.camera);
        }
      }
      this.weather = weather;
      this.minutes = minutes;
    } finally {
      renderer.setRenderTarget(previousTarget);
    }
  }
}
