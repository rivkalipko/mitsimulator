// Ground-detail map is a linear neutral multiplier, not a new ground
// texture or geometry. Multiple physical wavelengths are sampled by a
// single added mipmapped lookup near the camera.
export const LAWN_DETAIL_SIZE=1.73;
export const LAWN_DETAIL_NEAR=9;
export const LAWN_DETAIL_FAR=27;
export const LAWN_DETAIL_STRENGTH=.48;
export function lawnDetailFade(distance,footprint){
  if(!Number.isFinite(distance)||!Number.isFinite(footprint))return 0;
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  return (1-smooth(LAWN_DETAIL_NEAR,LAWN_DETAIL_FAR,distance))*(1-smooth(.04,.13,footprint));
}
export function applyLawnDetail(material,detailMap){
  const previous=material.onBeforeCompile;
  const previousKey=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.uniforms.uLawnDetail={value:detailMap};
    shader.vertexShader='varying vec2 vLawnDetailXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vLawnDetailXZ=(modelMatrix*vec4(transformed,1.0)).xz;
    `);
    // Apply before later snow cover, so white snow never acquires grass stripes.
    // Derivatives are computed before conditional sampling; explicit gradients retain legal mip LOD.
    shader.fragmentShader='uniform sampler2D uLawnDetail; varying vec2 vLawnDetailXZ;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 lawnP=vLawnDetailXZ;
      vec2 lawnUV=vec2(lawnP.x*.819+lawnP.y*.574,-lawnP.x*.574+lawnP.y*.819)/${LAWN_DETAIL_SIZE.toFixed(2)};
      vec2 lawnDx=dFdx(lawnUV), lawnDy=dFdy(lawnUV);
      float lawnFoot=max(length(dFdx(lawnP)),length(dFdy(lawnP)));
      float lawnDetailFade=(1.0-smoothstep(${LAWN_DETAIL_NEAR.toFixed(1)},${LAWN_DETAIL_FAR.toFixed(1)},length(vViewPosition)))*
        (1.0-smoothstep(.04,.13,lawnFoot));
      if(lawnDetailFade>0.001) {
        float lawnDetail=textureGrad(uLawnDetail,lawnUV,lawnDx,lawnDy).r;
        diffuseColor.rgb*=1.0+(lawnDetail-.5)*${LAWN_DETAIL_STRENGTH.toFixed(2)}*2.0*lawnDetailFade;
      }
    `);
  };
  material.customProgramCacheKey=()=>previousKey+'-lawn-detail-v1';
}
