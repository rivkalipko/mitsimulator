// Survey seed for the campus-side Massachusetts Avenue redesign.
// No renderer imports this yet. Keep this profile separate from generic road width:
// City curb lines and road polygon match within ~0.07 m in the sampled corridor.
// Source: Cambridge GIS Roads polygon 205, Curbs 4082/2420/4145/2564/4961;
// Pavement_Markings 95384/95387/95383/95644/95645/95611/95388/95609/
// 95610/95665/95655/95654/95653/95678, queried in WGS84.
// City GIS: https://www.cambridgema.gov/gis/gisdatadictionary/basemap/basemap_roads
// https://www.cambridgema.gov/gis/gisdatadictionary/traffic/traffic_pavementmarkings
// https://services1.arcgis.com/WnzC35krSYGuYov4/ArcGIS/rest/services/
// City bus-priority installation confirmed Oct 2022:
// https://www.cambridgema.gov/departments/transportation/gettingaroundcambridge/bytransit/buspriority
// Plan 4: https://www.cambridgema.gov/-/media/Images/departmentoftransportation/2021/southmassave/southmassave4.png
// Plan 5: https://www.cambridgema.gov/-/media/Images/departmentoftransportation/2021/southmassave/southmassave5.png
// Local projection is approximate: x=(lon+71.09218)*111195*cos(42.35962deg),
// z=(42.35962-lat)*111195. Distance to City street centerline is ~0.06–1.98 m
// along this route; preserve existing world/spine registration.
// Measurements are intersections with a normal to each source road segment,
// ordered toward Boston. East/Main Group is positive; west/Student Center
// negative. Bare line geometry contains no color or lane classification.
// These are midblock samples, not asserted paint geometry in driveway gaps.
// Northbound East general-lane outer boundary unavailable where null;
// do not infer it is a surveyed line, or use this profile in junctions.
const rows = [
  // x,z, west/east paved edges, west bike inner edge, west general outer,
  // center line west/east, east general outer, east bike outline inner/outer
  [-205.35,-44.20, -7.56,9.54, -4.70,-1.52,1.48,1.94,5.04,null,null],
  [-192.60,-32.75, -7.39,11.31,-4.73,-1.53,1.49,1.93,5.16,8.88,11.23],
  [-179.95,-20.65, -7.59,11.26,-4.76,-1.53,1.52,1.88,5.04,9.21,11.16],
  [-171.15,-11.75, -7.64,10.94,-4.61,-1.37,1.62,2.06,5.08,9.11,10.82],
  [-161.50,-1.40, -7.88,10.54,-4.74,-1.50,1.60,2.02,null,5.71,7.54],
  [-151.95,9.50, -8.47,10.03,-4.99,-1.76,1.27,1.67,null,4.86,6.35],
  [-143.90,19.45, -8.89,9.81,-5.21,-2.00,.95,1.48,null,4.46,6.04],
  [-134.55,31.90, -9.23,9.49,-5.72,-2.43,.48,1.01,3.98,null,null],
  [-125.60,45.15, -9.38,9.38,-5.82,-2.58,.28,.82,3.89,null,null],
];
const keys=['x','z','westEdge','eastEdge','westBikeInner','westGeneralOuter','centerWest','centerEast','eastGeneralOuter','eastBikeInner','eastBikeOuter'];
export const MASS_AVE_SURVEY = Object.freeze(rows.map(row=>Object.freeze(Object.fromEntries(keys.map((k,i)=>[k,row[i]])))));
export const MASS_AVE_SOURCE = Object.freeze({
  origin:Object.freeze([42.35962,-71.09218]), latScale:111195, roadObjectId:205,
  centerlineObjectId:1712, surveyedAt:'2025 pavement marking and paved road layers',
});
export function projectedMassAvePoint(lon,lat) {
  const [lat0,lon0]=MASS_AVE_SOURCE.origin;
  return [(lon-lon0)*MASS_AVE_SOURCE.latScale*Math.cos(lat0*Math.PI/180),(lat0-lat)*MASS_AVE_SOURCE.latScale];
}
// Piecewise interpolation between cross-section station samples. This is
// intentionally not a route selector: callers must first match road identity,
// exact pilot extent and junction exclusions. Never extrapolate beyond endpoints.
export function massAveSectionAt(z) {
  const points=MASS_AVE_SURVEY;
  if (!Number.isFinite(z)||z<points[0].z||z>points.at(-1).z)return null;
  const i=points.findIndex(p=>p.z>=z);
  if(points[i].z===z)return points[i];
  const a=points[i-1],b=points[i],t=(z-a.z)/(b.z-a.z);
  return Object.fromEntries(keys.map(k=>[k,a[k]==null||b[k]==null?null:a[k]+(b[k]-a[k])*t]));
}
// At a measured station, ordinary southbound traffic runs between the west
// lane line and first center line; the eastbound center similarly uses its
// second center line and outer line when measured. Bus-only west lane runs
// outside west general traffic. These offsets are a geometry seed, not a
// collision-tested driver path.
export function measuredMassAveLaneCenters(section) {
  if(!section)return null;
  const {westBikeInner,westGeneralOuter,centerWest,centerEast,eastGeneralOuter}=section;
  return {southbound:(westGeneralOuter+centerWest)/2,
    northbound:eastGeneralOuter==null?null:(centerEast+eastGeneralOuter)/2,
    southboundBus:(westBikeInner+westGeneralOuter)/2};
}

// Actual source spine points, from Vassar to the 77 crossing, preserving both
// exact OSM graph endpoints and service-drive nodes. Renderers can generate
// variable-width road triangles with a fixed positive-east normal independent
// of each raw way's (often reversed) storage order.
export const MASS_AVE_PILOT_SPINE=Object.freeze([
  [-222.5,-58.7],[-210.9,-49],[-199.8,-39.4],[-185.4,-26.1],
  [-174.5,-15.2],[-167.8,-8.3],[-161.6,-1.4],[-155.2,5.5],
  [-152.4,8.9],[-148.7,13.5],[-139.1,25.4],[-130,38.4],
  [-121.2,51.9],[-114.4,63.7],
].map(Object.freeze));
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
// Geometry transition only: within 77/Vassar edge approaches fade back to
// the existing symmetric profile; leave exact junction anchors unchanged.
// This is a bounded approximation at both ends, not GIS measurements.
export function massAvePilotProfileAt(z,width=13) {
  if(!Number.isFinite(z)||!Number.isFinite(width)||width<=0)return null;
  if(z< -49||z>51.9)return null;
  const first=MASS_AVE_SURVEY[0],last=MASS_AVE_SURVEY.at(-1);
  const p=massAveSectionAt(Math.max(first.z,Math.min(last.z,z)));
  const weight=smooth((z+49)/(first.z+49))*smooth((51.9-z)/(51.9-last.z));
  const half=width/2;
  return {weight,westEdge:lerp(-half,p.westEdge,weight),eastEdge:lerp(half,p.eastEdge,weight),
    centerWest:lerp(-.14,p.centerWest,weight),centerEast:lerp(.14,p.centerEast,weight),
    westGeneralOuter:lerp(-width/4,p.westGeneralOuter,weight),
    westBikeInner:lerp(-half+.35,p.westBikeInner,weight),
    // Keep unknown source markings unknown; guard renderers against using them.
    eastGeneralOuter:p.eastGeneralOuter==null?null:lerp(width/4,p.eastGeneralOuter,weight),
    eastBikeInner:p.eastBikeInner==null?null:lerp(half-.35,p.eastBikeInner,weight),
    eastBikeOuter:p.eastBikeOuter==null?null:lerp(half-.12,p.eastBikeOuter,weight)};
}
function sourceWay(road){return road&&(road.n??road.name)==='Massachusetts Avenue'&&!road.b&&road.k==='primary';}
// Explicit road-name and proximity guard prevents accidental effects on parallel
// paths, bridge, adjacent street or a similarly named disconnected segment.
export function massAvePilotAt(road,x,z,width=road?.w??13){
  if(!sourceWay(road)||!Number.isFinite(x)||!Number.isFinite(z))return null;
  const s=MASS_AVE_PILOT_SPINE;
  const j=s.findIndex(p=>p[1]>=z);
  if(j<=0)return null;
  const a=s[j-1],b=s[j],t=(z-a[1])/(b[1]-a[1]);
  if(Math.abs(x-lerp(a[0],b[0],t))>.26)return null;
  return massAvePilotProfileAt(z,width);
}

// Conservative nominal lane center for the missing painted east outer line:
// 1.5 m from double-yellow east stripe, only if measured bike inner edge
// leaves at least another 1.1 m. This is not an inferred paint line.
// Otherwise the pilot remains unresolved and must not be activated.
export function massAvePilotLaneCenters(profile) {
  if(!profile)return null;
  const p=profile;
  const north=p.eastGeneralOuter!=null?(p.centerEast+p.eastGeneralOuter)/2:
    p.eastBikeInner!=null&&p.eastBikeInner-p.centerEast>=2.6?p.centerEast+1.5:null;
  return {southbound:(p.westGeneralOuter+p.centerWest)/2,northbound:north,
    southboundBike:(p.westEdge+p.westBikeInner)/2,
    northboundBike:p.eastBikeInner!=null&&p.eastBikeOuter!=null?(p.eastBikeInner+p.eastBikeOuter)/2:null,
    southboundBus:(p.westBikeInner+p.westGeneralOuter)/2};
}

// Approximate continuity between surveyed bike contours. Interpolated
// center ONLY (no painted line implied); follows the northbound taper from
// the floating curbside lane to the unmarked approach. At end sections the
// default model is retained as a smooth transition before junctions.
const bikeAnchors=[[-44.2,8.4],[-32.75,10.055],[-20.65,10.185],[-11.75,9.965],[-1.4,6.625],[9.5,5.605],[19.45,5.25],[31.9,7.1],[45.15,7.1]];
function interpolateAnchors(z,anchors){
  if(z<=anchors[0][0])return anchors[0][1];
  if(z>=anchors.at(-1)[0])return anchors.at(-1)[1];
  const i=anchors.findIndex(a=>a[0]>=z),a=anchors[i-1],b=anchors[i];
  return lerp(a[1],b[1],(z-a[0])/(b[0]-a[0]));
}
export function massAveTrafficOffset(road,x,z,dz,bike=false) {
  const p=massAvePilotAt(road,x,z);
  if(!p||!p.weight||!Number.isFinite(dz))return null;
  // Signed offset convention: right hand of travel is -east for Boston.
  const towardBoston=dz>0, usual=bike?road.w/2-.9:road.w/8;
  const measured=massAveSectionAt(Math.max(MASS_AVE_SURVEY[0].z,Math.min(MASS_AVE_SURVEY.at(-1).z,z)));
  const westGeneral=-(measured.westGeneralOuter+measured.centerWest)/2;
  const westBike=-(measured.westEdge+measured.westBikeInner)/2;
  const eastGeneral=measured.eastGeneralOuter==null?measured.centerEast+1.45:(measured.centerEast+measured.eastGeneralOuter)/2;
  // No stripe is inferred across a missing marking; this center is a
  // conservative travel path behind the observed cycle-lane taper.
  const eastBike=interpolateAnchors(z,bikeAnchors);
  const offset=towardBoston?(bike?westBike:westGeneral):(bike?eastBike:eastGeneral);
  return lerp(usual,offset,p.weight);
}
export function massAvePilotRoad(road) {
  if(!sourceWay(road))return false;
  for(let i=0;i<road.p.length;i+=2) {
    const x=road.p[i],z=road.p[i+1];
    if(MASS_AVE_PILOT_SPINE.some(([a,b])=>Math.abs(a-x)<.01&&Math.abs(b-z)<.01)&&z>=-58.7&&z<=63.7)return true;
  }
  return false;
}
// A single source spine, sampled at all raw way nodes and every ≤1 m in z.
// Common normals at raw vertices remove cracks between strips. Returned
// sections are ordered toward Boston regardless of source-way orientation.
export function massAveRoadSections(road) {
  if(!massAvePilotRoad(road))return null;
  const points=Array.from({length:road.p.length/2},(_,i)=>[road.p[2*i],road.p[2*i+1]]).sort((a,b)=>a[1]-b[1]);
  if(points.some(([x,z])=>!MASS_AVE_PILOT_SPINE.some(([a,b])=>Math.abs(a-x)<.01&&Math.abs(b-z)<.01)))return null;
  const result=[];
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],amount=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));
    for(let j=0;j<=amount;j++){
      if(i&&j===0)continue;
      const f=j/amount,x=j===amount?b[0]:lerp(a[0],b[0],f),z=j===amount?b[1]:lerp(a[1],b[1],f);
      let ux=b[0]-a[0],uz=b[1]-a[1],l=Math.hypot(ux,uz);
      let nx=uz/l,nz=-ux/l;
      const node=j===0?a:j===amount?b:null;
      if(node){
        const k=MASS_AVE_PILOT_SPINE.findIndex(p=>p[0]===node[0]&&p[1]===node[1]);
        if(k>0&&k<MASS_AVE_PILOT_SPINE.length-1){
          const prev=MASS_AVE_PILOT_SPINE[k-1],next=MASS_AVE_PILOT_SPINE[k+1];
          const v=[node[0]-prev[0],node[1]-prev[1]],w=[next[0]-node[0],next[1]-node[1]];
          const vl=Math.hypot(...v),wl=Math.hypot(...w),d=1+(v[0]*w[0]+v[1]*w[1])/(vl*wl);
          nx=(v[1]/vl+w[1]/wl)/d;nz=(-v[0]/vl-w[0]/wl)/d;
        }
      }
      const p=massAvePilotProfileAt(z,road.w)??{weight:0,westEdge:-road.w/2,eastEdge:road.w/2,centerWest:-.14,centerEast:.14,westGeneralOuter:-road.w/4,eastGeneralOuter:road.w/4,westBikeInner:-road.w/2+.35,eastBikeInner:road.w/2-.35};
      result.push({...p,x,z,nx,nz});
    }
  }
  return result;
}
export function massAveStripTriangles(sections,low,high){
  const tris=[];
  const point=(p,v)=>[p.x+p.nx*v,p.z+p.nz*v];
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i],al=low(a),ah=high(a),bl=low(b),bh=high(b);
    if([al,ah,bl,bh].some(v=>v==null||!Number.isFinite(v))||ah<=al||bh<=bl)continue;
    const A=point(a,al),B=point(a,ah),C=point(b,bh),D=point(b,bl);
    tris.push([...A,...B,...C],[...A,...C,...D]);
  }
  return tris;
}
