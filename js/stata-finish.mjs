// Stata-only finish presets. The original construction used brushed and
// polished stainless as well as painted aluminum, not one silver material.
// MIT: https://news.mit.edu/2004/stata-main-0512
// Fabricator: https://azahner.com/blog/mit-stata-center-featured-in-architectural-record/
export const STATA_FINISH={brushed:{roughness:.29,metalness:.82},polished:{roughness:.18,metalness:.91},
  painted:{roughness:.43,metalness:.16},glass:{roughness:.20,metalness:.18,envMapIntensity:1.25}};
const finishes=new WeakMap();
export function stataFacadeFinish(base,makeMaterial){
  if(finishes.has(base))return finishes.get(base);
  const material=makeMaterial();
  const previous=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    // The existing facade carries per-face finish type and coordinates.
    // The Stata-only patch runs within its scope after panel colors/relief
    // are computed, before material roughness and metalness are consumed.
    shader.fragmentShader=shader.fragmentShader.replace('  // ---------------- window geometry',`
      if (fmat == 3.0 || fmat == 7.0) {
        bool paintedStata = wall.r > wall.b * 1.40 || max(max(wall.r,wall.g),wall.b)<.20;
        if (!paintedStata) {
          vec2 stataPanel=m/vec2(1.5,.9);
          float stataStyle=fh(floor(stataPanel)+seed);
          float stataJoint=max(1.0-smoothstep(.006,.024+fw.x/1.5,fract(stataPanel.x)),
            1.0-smoothstep(.009,.035+fw.y/.9,fract(stataPanel.y)));
          float stataFine=1.0-smoothstep(.007,.036,max(fw.x,fw.y));
          float stataBrush=sin(m.x*345.0 + sin(m.y*17.0));
          // Real polished and brushed sheets yield slightly different
          // reflection strengths; do not add fake building silhouettes.
          wc*=.94+.12*stataStyle+.018*stataBrush*stataFine;
          fRough=mix(${STATA_FINISH.polished.roughness},${STATA_FINISH.brushed.roughness},smoothstep(.12,.82,stataStyle));
          fMetal=mix(${STATA_FINISH.brushed.metalness},${STATA_FINISH.polished.metalness},1.0-stataStyle);
          fRough=mix(fRough,.56,stataJoint*.45);
          fH-=stataJoint*.0017;
        } else {
          fRough=${STATA_FINISH.painted.roughness};fMetal=${STATA_FINISH.painted.metalness};
        }
      }
      // ---------------- window geometry`);
  };
  material.customProgramCacheKey=()=>key+'-stata-finish-v1';
  material.envMapIntensity=1.15;
  finishes.set(base,material);
  return material;
}
