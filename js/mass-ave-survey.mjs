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
  // center line west/east, east general outer
  [-205.35,-44.20, -7.56,9.54, -4.70,-1.52,1.48,1.94,5.04],
  [-192.60,-32.75, -7.39,11.31,-4.73,-1.53,1.49,1.93,5.16],
  [-179.95,-20.65, -7.59,11.26,-4.76,-1.53,1.52,1.88,5.04],
  [-171.15,-11.75, -7.64,10.94,-4.61,-1.37,1.62,2.06,5.08],
  [-161.50,-1.40, -7.88,10.54,-4.74,-1.50,1.60,2.02,null],
  [-151.95,9.50, -8.47,10.03,-4.99,-1.76,1.27,1.67,null],
  [-143.90,19.45, -8.89,9.81,-5.21,-2.00,.95,1.48,null],
  [-134.55,31.90, -9.23,9.49,-5.72,-2.43,.48,1.01,3.98],
  [-125.60,45.15, -9.38,9.38,-5.82,-2.58,.28,.82,3.89],
];
const keys=['x','z','westEdge','eastEdge','westBikeInner','westGeneralOuter','centerWest','centerEast','eastGeneralOuter'];
export const MASS_AVE_SURVEY = Object.freeze(rows.map(row=>Object.freeze(Object.fromEntries(keys.map((k,i)=>[k,row[i]])))));
export const MASS_AVE_SOURCE = Object.freeze({
  origin:[42.35962,-71.09218], latScale:111195, roadObjectId:205,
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
