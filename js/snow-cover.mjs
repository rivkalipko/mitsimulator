// Visual snow cover is a game-only effect; never changes grade, traction or collisions.
export function snowCoverAfter(amount, snowing, dt) {
  const cover = Number.isFinite(amount) ? Math.max(0, Math.min(1, amount)) : 0;
  const seconds = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const target = snowing ? 1 : 0;
  // Time-based accumulation and thaw; equivalent for different frame rates.
  return target + (cover - target) * Math.exp(-seconds / (snowing ? 12 : 28));
}

// Retain earlier hooks (e.g. grass wind and campus lighting). The same uniform
// controls lawns and tufts, and the same spatial function keeps coverage aligned.
export function applySnowCover(material, cover) {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uGroundSnow = cover;
    shader.vertexShader = 'varying vec2 vGroundSnowXZ;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vGroundSnowXZ = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xz;
      #else
        vGroundSnowXZ = (modelMatrix * vec4(transformed, 1.0)).xz;
      #endif
    `);
    shader.fragmentShader = 'uniform float uGroundSnow; varying vec2 vGroundSnowXZ;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (uGroundSnow > 0.001) {
          // Broad, world-stable drifts rather than camera-relative noise.
          vec2 p = vGroundSnowXZ;
          float driftThreshold = .48 + .23*sin(p.x*.59 + sin(p.y*.39))
                       + .18*sin(p.y*.93 + p.x*.21)
                       + .08*sin(p.x*2.3 - p.y*1.7);
          float layer = smoothstep(driftThreshold - .13, driftThreshold + .11, uGroundSnow);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.83,.88,.92), layer*.90);
        }
      `);
  };
  material.customProgramCacheKey = () => previousKey + '-snow-cover-v1';
}
