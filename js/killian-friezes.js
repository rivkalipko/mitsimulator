// Killian Court's ten 1916 carved-name panels, from MIT Institute Archives
// "Names on Attics of Pavilions" (official names and 1935 photographs):
// https://web.archive.org/web/20100519104929/http://libraries.mit.edu/archives/exhibits/names/index.html
// https://web.archive.org/web/20100521161855/http://libraries.mit.edu/archives/exhibits/names/buildings.html
// Roman-letter spellings and clockwise face order checked against a 2025
// photographic transcription: https://devjoe.appspot.com/hunt25/Killian%20Court%20Names.html
// Newton's surviving carving: https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/resources/8-01scf16/
// Actual panel orientations/names; dimensions below are visual approximations
// on the mapped pavilion walls, not surveyed carving dimensions.
export const KILLIAN_PANELS = [
  ['1','river','COPERNICVS',['BLACK · RVMFORD · JOVLE · CLAVSIVS','CARNOT · TELFORD · STEPHENSON','DE LESSEPS · RANKINE · EADS']],
  ['1','east','DARWIN',['GVERICKE · TORRICELLI · CHLADNI','HVYGENS · YOVNG · ARAGO · FRESNEL','DAGVERRE · KIRCHHOFF · ROWLAND']],
  ['1','inland','LEONARDO DA VINCI',['ICTINVS · PHIDIAS · VITRVVIVS','ANTHEMIVS · DE COVCY · GIOTTO','BRVNELLESCHI · WREN · BVLFINCH']],
  ['3','river','ARCHIMEDES',['GVTENBERG · WATT · ARKWRIGHT','WHITNEY · PERKINS · FVLTON · FAIRBAIRN','FROVDE · OTTO · DE LAVAL · WRIGHT']],
  ['3','east','FARADAY',['GILBERT · COVLOMB · VOLTA · OERSTED','AMPERE · OHM · HENRY · MAXWELL','MORSE · SIEMENS · GRAMME · HERTZ']],
  ['4','west','LAVOISIER',['BOYLE · CAVENDISH · PRIESTLEY · DALTON','GAY LVSSAC · BERZELIVS · WOHLER · LIEBIG','BVNSEN · MENDELEJEFF · PERKIN · VANT HOFF']],
  ['4','river','PASTEVR',['HARVEY · LINNAEVS · JENNER','AGRICOLA · HVTTON · LYELL · DANA','DE BEAVMONT · SVESS · BESSEMER']],
  ['2','inland','FRANKLIN',['DEMOCRITVS · PLATO · AVERROES','BACON · DESCARTES · PASCAL','NAPIER · DAVY · REGNAVLT · FOVCAVLT']],
  ['2','west','NEWTON',['TYCHO BRAHE · GALILEO · KEPLER','EVLER · D ALEMBERT · LA GRANGE · LA PLACE','HERSCHEL · ADAMS · HILL · POINCARE']],
  ['2','river','ARISTOTLE',['THALES · PYTHAGORAS · EVCLID','APOLLONIVS · HIPPARCHVS · PTOLEMY','FOVRIER · HELMHOLTZ · KELVIN · GIBBS']],
];

// Fit only the tall corner pavilion (not the entire Main Group wing).
// Some mapped edges are divided into short nearly-collinear segments;
// project their outer support vertices instead of discarding short edges.
export function killianPanelFaces(partsByRef, axis) {
  const norm = Math.hypot(axis.x, axis.z);
  if (!(norm > 0)) return [];
  const u = axis.x / norm, v = axis.z / norm;
  const normals = { river:[u,v], inland:[-u,-v], east:[v,-u], west:[-v,u] };
  const result = [];
  for (const [index, panel] of KILLIAN_PANELS.entries()) {
    const [ref, side, label] = panel;
    const p = partsByRef.get(ref)?.parts.find(b => !b.hidden && !b.duplicate && b.base < .5 && Math.abs(b.top - 24) < .1 && b.ring?.length >= 8);
    if (!p) continue;
    const [nx,nz] = normals[side], fx = -nz, fz = nx;
    let support = -Infinity;
    for (let i=0;i<p.ring.length;i+=2) support=Math.max(support,p.ring[i]*nx+p.ring[i+1]*nz);
    let lo=Infinity,hi=-Infinity;
    for (let i=0;i<p.ring.length;i+=2) {
      const x=p.ring[i],z=p.ring[i+1];
      if(support-x*nx-z*nz<.36) {
        const t=x*fx+z*fz;lo=Math.min(lo,t);hi=Math.max(hi,t);
      }
    }
    const span=hi-lo;
    if (!(span>10 && span<20)) continue;
    const mid=(lo+hi)/2;
    // Measured photo proportions: a tall three-line attic tablet and lower,
    // separately framed large-name frieze. Geometry masks the generic
    // facade's small attic windows where the actual carved panels sit.
    result.push({ index,ref,side,label,nx,nz,x:support*nx+mid*fx,z:support*nz+mid*fz,
      w:span-1.4,top:p.wallTop??p.top });
  }
  return result;
}

// Atlas cells: 4 across, 4 rows (10 cells used). Each contains the three-line attic tablet
// in the upper half, and the large name below. Transparent ink only, shared
// by a single combined mesh. Add gutters to limit mip bleed.
export function killianAtlasSize(quality) {
  const cellW = quality==='low'?256:512;
  return { cellW, cellH:cellW*.25, width:4*cellW, height:cellW };
}
export function killianAtlasUV(index, upper) {
  const col=index%4,row=Math.floor(index/4);
  // Canvas y increases down; texture v increases up.
  const u0=(col+.025)/4,u1=(col+.975)/4;
  const top=row+(upper ? .025 : .56),bottom=row+(upper ? .53 : .975);
  return [u0,1-bottom/4,u1,1-top/4];
}
export function drawKillianAtlas(ctx,quality) {
  const { cellW,cellH,width,height }=killianAtlasSize(quality);
  ctx.clearRect(0,0,width,height);
  ctx.textAlign='center';ctx.textBaseline='middle';
  const draw=(txt,x,y,limit,nominal)=>{
    let size=nominal;
    const font=()=>{ctx.font=`400 ${size}px "Times New Roman", serif`;};font();
    const measured=ctx.measureText(txt).width;
    if(measured>limit){size*=limit/measured;font();}
    const edge=cellW/512;
    ctx.fillStyle='rgba(255,248,233,.50)';ctx.fillText(txt,x+edge,y+edge);
    ctx.fillStyle='rgba(70,62,50,.79)';ctx.fillText(txt,x,y);
  };
  for (const [i,p] of KILLIAN_PANELS.entries()) {
    const x=(i%4+.5)*cellW,y=Math.floor(i/4)*cellH;
    for(let j=0;j<3;j++)draw(p[3][j],x,y+cellH*(.125+j*.15),cellW*(.88-j*.04),cellH*.145);
    draw(p[2],x,y+cellH*.77,cellW*.83,cellH*.30);
  }
}
