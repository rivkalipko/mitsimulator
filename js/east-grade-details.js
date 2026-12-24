import * as THREE from 'three';
import { Acc, addBox } from './world.js';

// Commonwealth 2025 aerials and Cambridge GIS G-4 terrain, Walls and Stairs.
// E14 record landscape drawings locate the two Amherst entrances and ramps.
// https://www.coroflot.com/CJMachold/MIT-Media-Lab-Expansion-Cambridge-MA
// https://listart.mit.edu/art-artists/upper-courtyard-1985
// https://listart.mit.edu/art-artists/lower-courtyard-2010
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
export const mediaOrigin = [380.7, -61.2];
export const mediaU = [0.9142, -0.4053], mediaV = [-0.4053, -0.9142];
export const mediaAt = (u, v) => [mediaOrigin[0] + mediaU[0] * u + mediaV[0] * v, mediaOrigin[1] + mediaU[1] * u + mediaV[1] * v];
export const mediaEntryHeight = 1.10;
export const upperCourtHeight = 1.38;
const lowerCourtHeight = 0.093;
const mediaRectangle = (u0, v0, u1, v1) => [mediaAt(u0, v0), mediaAt(u1, v0), mediaAt(u1, v1), mediaAt(u0, v1)].flat();
const mediaCrossing = { south:6.12, north:8.91, height:0.84, toe:68.12 };

// The tops of the granite stairs and the upper plaza meet along this edge.
const lowerStairUpperEast = [432.84, -172.0];
const lowerStairUpperWest = [407.34, -174.57];
const upperCourt = [
  326.2,-197.05, 375.44,-193.02, 378.02,-218.14, 381.0,-220.17, 389.11,-220.58,
  450.96,-213.54, 450.25,-204.06, 449.4,-194.8, 447.45,-176.21, 447.15,-168.15,
  432.79,-169.6, ...lowerStairUpperEast, ...lowerStairUpperWest, 406.9,-173.75, 406.54,-169.51,
  406.26,-168.35, 405.32,-166.51, 404.22,-165.29, 402.55,-164.23, 391.0,-159.0,
  387.22,-168.14, 380.86,-165.54, 358.05,-155.58, 348.34,-156.08, 342.39,-169.35,
  346.06,-171.01, 344.74,-173.98, 348.17,-174.82, 347.82,-175.96, 345.96,-178.64,
  343.87,-180.50, 341.76,-181.41, 339.03,-181.96, 325.02,-183.52, 325.16,-185.87,
];
const upperLawns = [
  [381.7,-185.7, 406.4,-183, 418.6,-188.4, 418,-189.8, 446.9,-202.5, 450.2,-203.9,
    451.2,-213.5, 389.1,-220, 385.5,-220.4, 384.1,-207.8],
  [431.5,-186.7, 434.6,-180.3, 444.3,-179.4, 444.2,-176.6, 447.4,-176.3,
    449,-191.9, 449.3,-194.9, 446.3,-193.5],
  [326.1,-196.9, 325.0,-185.5, 325.7,-183.65, 339.05,-182.02, 344.5,-180.62,
    346.8,-177.98, 348.22,-174.82, 352.7,-169.65, 355.1,-169.92, 376.2,-179.9, 377.5,-192.6, 375.3,-192.5],
];
const checker = [406.94,-174.56, 432.82,-172.04, 443.96,-170.93, 444.73,-178.77, 407.93,-182.5];
const lowerStair = [...lowerStairUpperEast, 432.42,-167.83, 406.92,-170.4, ...lowerStairUpperWest];
const amesStair = [348.34,-156.09, 345.4,-154.76, 338.11,-171.0, 344.69,-173.98,
  346.04,-171.01, 342.39,-169.35];
const e25RearStair = [407.62,-247.89, 406.88,-240.51, 403.54,-240.85, 404.28,-248.23];
const e25RearWalk = [378.31,-220.38, 380.52,-243.4, 382.03,-248.07, 394.21,-248.04,
  404.31,-248.2, 403.54,-240.85, 397.25,-241.14, 391.33,-241.74, 389.01,-220.02,
  385.48,-219.95, 382.70,-217.98, 379.10,-218.16];
const healthEntryStair = [473.14,-199.19, 471.36,-198.2, 471.48,-199.38, 473.04,-200.15];
const healthSouthStair = [444.71,-127.95, 442.78,-108.61, 440.87,-110.45, 442.31,-128.19];
// The east stair and the raised walk must share the same slanted edge.
// Disjoint outlines left a narrow, full-height trench above the last tread.
const healthTopNorth = [478.38,-214.51], healthTopSouth = [477.67,-206.11];
const healthToe = ([x,z]) => [x + 2.38, z + 2.38 * 0.71 / 8.40];
const healthLandingWest = [475.16,-224.98], healthLandingEast = [479.48,-224.52];

// Along the west planting bed, both footprints follow the same surveyed edge.
const lowerLawnAtPathNorth = [398.073019, -151.611680];
const lowerLawnNorthCorner = [411.06, -157.34];
const lowerLawnEastCorner = [423.3, -129.0];
const lowerLawnAtPathSouth = [417.274505, -126.418296];
const lowerWalk = [407.02,-170.32, 432.42,-167.75, 425.19,-159.33, 423.01,-149.42,
  430.21,-131.08, 440.61,-106.53, 443.44,-99.64, 437.02,-97.72, 430.99,-101.03,
  427.91,-102.99, 418.02,-124.81, ...lowerLawnAtPathSouth, ...lowerLawnEastCorner, ...lowerLawnNorthCorner,
  ...lowerLawnAtPathNorth, 397.55,-151.63, 390.68,-158.95, 402.61,-164.17, 406.80,-168.41];
const lowerLawns = [
  [395.53,-150.49, ...lowerLawnAtPathNorth, ...lowerLawnNorthCorner, ...lowerLawnEastCorner,
    ...lowerLawnAtPathSouth, 410.09,-123.34, 406.5,-125.22],
  [425.16,-167.98, 432.8,-167.73, 432.92,-168.48, 447.08,-167.45, 443.03,-130.82,
    440.52,-109.85, 422.65,-150.57],
];
const benchWest = [[409.7,-157.17],[408.23,-155.37],[407.33,-153.86],[406.13,-150.59],
  [405.8,-148.28],[405.8,-146.53],[406.48,-143.05],[407.8,-139.93],[409.98,-137.21],
  [412.22,-135.45],[414.77,-134.22],[417.72,-133.53]];
const benchEast = [[425.5,-162.56],[428.31,-161.17],[431.26,-158.83],[433.59,-155.87],
  [435.16,-152.50],[435.93,-149.27],[435.75,-144.25],[435.22,-142.34],
  [434.20,-139.91],[431.95,-136.51]];

// North Garden footpath 470, curving retaining wall 4303 and south steps 1374.
const sloanNorthWalk = [746.79,-224.49, 747.93,-231.9, 750.01,-231.42, 750.85,-235.73, 750.37,-241.8,
  748.01,-247.41, 749.77,-249.57, 757.0,-240.56, 763.03,-244.27, 769.82,-246.35,
  775.16,-246.05, 779.96,-243.87, 783.87,-239.85, 786.65,-233.09, 787.22,-226.57,
  // Follow the mapped curve around the lawn. Keep the eastern footway
  // inside the paving all the way to the south return of the retaining wall.
  786.88,-224.04, 785.63,-218.18, 784.63,-215.62, 785.52,-214.48, 784.15,-212.23, 785.9,-210.87, 783.37,-207.71,
  785.71,-205.66, 784.72,-204.72, 785.86,-200.7, 784.01,-200.16, 782.36,-205.8,
  770.72,-202.38, 771.21,-200.7, 764.17,-199.94, 757.61,-201.12, 753.59,-203.02,
  750.05,-205.73, 747.15,-209.12, 745.02,-213.04, 745.09,-211.54, 747.21,-208.22,
  743.67,-205.25, 748.76,-198.95, 751.84,-196.32, 750.45,-195.47, 752.84,-190.3,
  750.07,-189.0, 750.3,-188.18, 747.44,-187.07, 739.73,-190.49, 737.85,-189.71,
  734.85,-196.85, 740.84,-199.56, 743.63,-193.64, 745.44,-194.54, 739.48,-207.99,
  730.4,-203.88, 729.81,-202.46, 732.77,-195.92, 731.55,-195.59, 724.99,-210.15,
  725.69,-211.47, 729.12,-212.93, 730.72,-212.61, 731.58,-211.08, 736.88,-213.7, 743.52,-219.55];
const sloanNorthLawn = [752.5,-222.1, 752.77,-217.9, 754.01,-213.66, 756.02,-210.53,
  758.14,-208.63, 761.76,-206.91, 765.63,-206.39, 770.48,-207.55, 772.77,-208.56,
  776.23,-211.06, 779.31,-214.03, 783.55,-221.07, 785.09,-227.36, 785.38,-230.59,
  784.54,-235.4, 783.2,-238.8, 779.94,-242.39, 776.07,-244.41, 770.63,-244.72,
  765.48,-243.08, 761.25,-240.12, 756.49,-234.55, 753.92,-229.29];
const sloanNorthPathGrade = (x,z) => 0.655 + 0.0254*(x-750) + 0.022*(z+230);
const sloanNorthLawnGrade = (x,z) => Math.max(sloanNorthPathGrade(x,z)+0.11, 1.58+0.008*(x-765)+0.017*(z+225));
const sloanNorthTrees = [758.93,-221.87, 759.92,-224.34, 761.6,-227.67, 764.02,-231.56];

export function addSloanNorthGarden(site) {
  const stair = [748.35,-184.7, 747.44,-187.07, 750.30,-188.18, 751.15,-185.97];
  site.add(sloanNorthWalk,sloanNorthPathGrade,'plaza',[sloanNorthLawn]);
  site.add(sloanNorthLawn,sloanNorthLawnGrade,'garden');
  site.add([748.35,-184.7,751.15,-185.97,753.06,-182.15,743.45,-182.48,742.36,-184.7],2.02,'plaza');
  site.steps(stair,[748.92,-187.64],[749.63,-185.38],1.58,2.02,3,'granite');
  site.areas.push({n:'Sloan North Garden',p:sloanNorthWalk});
  site.trees.push(...sloanNorthTrees);
}

const apartmentStairWest = [486.64,-79.58, 484.19,-78.97, 483.95,-79.97, 486.40,-80.57];
const apartmentStairEast = [565.88,-116.48, 564.29,-115.62, 563.60,-119.13, 565.13,-119.82];
export const memorialRows = [
  [503.68,-88.20, 562.25,-114.87, 27, 2.22],
  [504.81,-74.22, 566.21,-88.78, 28, 2.22],
  [563.02,-109.09, 567.00,-91.07, 9, 2.16],
  [483.54,-73.4, 492.72,-75.5, 5, 2.05],
];

const gradeBetween = (from, to, low, high) => {
  const dx=to[0]-from[0], dz=to[1]-from[1], length2=dx*dx+dz*dz;
  return (x,z) => mix(low,high,clamp(((x-from[0])*dx+(z-from[1])*dz)/length2,0,1));
};
export const memorialParkingGrade = (x, z) =>
  1.84 + 0.0016*(x-530) - 0.0011*(z+92);

export function addMemorialParkingGrades(site, ring, clip) {
  const rollStart = 471.1, highStart = 484.5;
  const measure = (x) => x;
  const low = clip(ring, measure, rollStart, false);
  const ramp = clip(clip(ring, measure, rollStart, true), measure, highStart, false);
  const high = clip(ring, measure, highStart, true);
  site.add(low, (x) => mix(0.079,0.35,clamp((x-452.3)/(rollStart-452.3),0,1)), 'lot');
  site.add(ramp, (x,z) => mix(0.35,memorialParkingGrade(highStart,z),clamp((x-rollStart)/(highStart-rollStart),0,1)), 'lot');
  site.add(high, memorialParkingGrade, 'lot');
  const eastDeck = memorialParkingGrade(564.29,-115.62);
  site.steps(apartmentStairEast,[564.35,-119.48],[564.29,-115.62],0.08,eastDeck,10,'granite');
  site.steps(apartmentStairWest,[485.18,-80.25],[485.41,-79.26],0.07,memorialParkingGrade(485.41,-79.26),9,'granite');
}

export function addMediaCampusGrades(site) {
  site.add(upperCourt, upperCourtHeight, 'plaza');
  site.add(checker, upperCourtHeight + 0.011, 'checker');
  for (const ring of upperLawns) site.add(ring, upperCourtHeight + 0.035, 'garden');
  site.areas.push({n:'Fleischner Upper Courtyard',p:upperCourt}, {n:'Fleischner Lower Courtyard',p:lowerWalk});
  site.add(lowerWalk, lowerCourtHeight, 'plaza');
  site.add(lowerLawns[0], gradeBetween([418,-144],[402,-145],0.08,0.36), 'garden');
  site.add(lowerLawns[1], gradeBetween([425,-155],[442,-150],0.12,0.33), 'garden');
  site.steps(lowerStair, [419.67,-169.21],[420.08,-173.3],lowerCourtHeight,upperCourtHeight,8,'granite');
  site.steps(amesStair,[341.78,-162.88],[344.79,-164.23],0.082,upperCourtHeight,8,'granite');
  const avenueRamp = [325.05,-183.47, 339.03,-181.96, 341.76,-181.41, 343.87,-180.50, 345.96,-178.64,
    347.82,-175.96, 348.17,-174.82, 344.74,-173.98, 344.25,-175.12, 343.39,-176.45, 341.93,-177.51,
    340.53,-178.21, 325.44,-179.55];
  site.add(avenueRamp,gradeBetween([326,-181.3],[348.16,-174.82],0.08,upperCourtHeight),'granite');
  site.add(e25RearWalk,upperCourtHeight,'plaza');
  site.steps(e25RearStair,[407.22,-244.24],[403.91,-244.54],0.21,upperCourtHeight,8,'granite');

  site.add([470.37,-194.40, 471.53,-203.58, 473.18,-206.82, ...healthLandingWest, ...healthLandingEast,
    ...healthTopNorth, ...healthTopSouth, 480.31,-205.80, 479.9,-201.87, 473.20,-199.28, 471.85,-198.98], 1.38,'granite');
  // Tie the sidewalk from Deacon Street into the north end of the walk
  // instead of stopping at a vertical 1.3 m wall underneath the footpath.
  site.add([476.72,-239.26, 481.04,-238.80, ...healthLandingEast, ...healthLandingWest],
    [0.08,0.08,1.38,1.38],'granite');
  site.steps(healthEntryStair,[472.25,-198.69],[472.26,-199.80],0.49,1.38,6,'granite');
  site.steps([...healthToe(healthTopNorth), ...healthToe(healthTopSouth), ...healthTopSouth, ...healthTopNorth],
    healthToe(healthTopNorth),healthTopNorth,0.085,1.38,8,'granite');
  site.add([470.37,-194.40, 474.39,-194.05, 478.3,-192.35, 474.1,-148.22, 465.85,-143.50, 466.78,-154.93],
    gradeBetween([465.9,-143.6],[474.2,-191.4],0.18,1.38), 'lot');
  site.steps(healthSouthStair,[442.79,-118.42],[444.00,-118.30],0.083,0.28,2,'granite');

  // Two distinct public entrances at each end of the Amherst frontage, with ramps along the returns.
  const y=mediaEntryHeight;
  site.add(mediaRectangle(0.15,-2.31,5.18,0.76),y,'granite');
  site.add(mediaRectangle(-0.72,-2.31,0.15,3.61),y,'granite');
  site.steps(mediaRectangle(0.15,-4.04,5.16,-2.31),mediaAt(2.66,-4.04),mediaAt(2.66,-2.31),0.082,y,7,'granite');
  site.steps(mediaRectangle(-2.88,-4.04,-0.72,3.61),mediaAt(-2.88,0.10),mediaAt(-0.72,0.10),0.082,y,7,'granite');
  site.add(mediaRectangle(-1.92,4.56,0.15,17.9),gradeBetween(mediaAt(-0.8,17.9),mediaAt(-0.8,4.56),0.075,y),'granite');
  site.add(mediaRectangle(-1.92,3.61,0.15,4.56),y,'granite');

  site.add(mediaRectangle(59.71,3.0,62.51,12.12),y,'granite');
  // The mapped east stair used to run through the side of the ramp and both
  // glass rails. Split the climb around a level crossing on the same route.
  const {south,north,height,toe} = mediaCrossing;
  site.steps(mediaRectangle(65.72,south,toe,north),mediaAt(toe,7.5),mediaAt(65.72,7.5),0.083,height,5,'granite');
  site.add(mediaRectangle(64.48,south,65.72,north),height,'granite');
  site.steps(mediaRectangle(62.51,3.0,64.48,9.93),mediaAt(64.48,6),mediaAt(62.51,6),height,y,2,'granite');
  site.add(mediaRectangle(64.48,-1.03,65.72,south),gradeBetween(mediaAt(64.8,-1.03),mediaAt(64.8,south),0.083,height),'granite');
  site.add(mediaRectangle(64.48,north,65.72,10.94),gradeBetween(mediaAt(64.8,north),mediaAt(64.8,10.94),height,y),'granite');
  site.add(mediaRectangle(64.48,10.94,65.72,12.12),y,'granite');
  site.add(mediaRectangle(62.51,9.93,64.48,12.12),y,'granite');
  site.add(mediaRectangle(61.8,12.12,64.61,19.77),gradeBetween(mediaAt(63.2,19.77),mediaAt(63.2,12.12),0.11,y),'granite');
}

function slabRail(acc, glass, site, world, line, panels) {
  const rail = new THREE.Color('#858d88');
  const [a,b] = line;
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const count=Math.max(2,Math.ceil(len/1.40));
  const nodes=Array.from({length:count+1},(_,i)=>{
    const t=i/count, x=mix(a[0],b[0],t), z=mix(a[1],b[1],t);
    const floor=site.heightAt(x,z);
    return [x,floor,z];
  });
  for (let i=0; i<nodes.length; i++) {
    const [x,floor,z]=nodes[i];
    addBox(acc,x,floor+0.45,z,0.045,0.92,0.045,0,rail);
    if (i===0) continue;
    const [bx,y,bz]=nodes[i-1];
    const A=[bx,y+0.87,bz], B=[x,floor+0.87,z];
    const dx=x-bx,dz=z-bz, d=Math.hypot(dx,dz), tx=-dz/d*0.018,tz=dx/d*0.018;
    for (const k of [-1,1]) {
      const C=[A[0]+tx*k,A[1]+0.018,A[2]+tz*k],D=[B[0]+tx*k,B[1]+0.018,B[2]+tz*k];
      const E=[B[0]+tx*k,B[1]-0.018,B[2]+tz*k],F=[A[0]+tx*k,A[1]-0.018,A[2]+tz*k];
      if (k>0) acc.quad(C,D,E,F,rail);
      else acc.quad(F,E,D,C,rail);
    }
    if (panels) glass.quad([bx,y+0.14,bz],[x,floor+0.14,z],[x,floor+0.83,z],[bx,y+0.83,bz],new THREE.Color('#adc5c5'));
    world.addRail(bx,bz,x,z,Math.min(y,floor)+0.11,Math.max(y,floor)+0.90,0.068);
  }
}

function benchArc(acc, site, world, points, xGap) {
  const tone=new THREE.Color('#ded1b8');
  for (const inset of [0,xGap]) for (let i=1;i<points.length;i++) {
    const [ax,az]=points[i-1], [bx,bz]=points[i], x=(ax+bx)*0.5+inset,z=(az+bz)*0.5;
    const h=site.heightAt(x,z),len=Math.hypot(bx-ax,bz-az);
    addBox(acc,x,h+0.20,z,len+0.05,0.52,0.31,Math.atan2(az-bz,bx-ax),tone);
    world.addRail(ax+inset,az,bx+inset,bz,h,h+0.47,0.30);
  }
}

function drawNorthGardenArt(site,group) {
  // The north lawn's low granite chain sculpture is sited along the photographed pine line.
  // https://listart.mit.edu/sites/default/files/media/documents/2023-03/2010_guo-qiang-remediated.pdf
  const granite = new THREE.MeshStandardMaterial({color:'#c6bcad',roughness:0.85});
  const geometry = new THREE.TorusGeometry(0.57,0.117,8,20);
  const sculpture = new THREE.InstancedMesh(geometry,granite,12);
  const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion(), pose = new THREE.Vector3();
  const scale = new THREE.Vector3(1.17,1.0,1.0), euler = new THREE.Euler();
  for (let i=0;i<12;i++) {
    const t=i/11, x=mix(757.35,764.75,t), z=mix(-219.60,-232.70,t);
    rotation.setFromEuler(euler.set(i%2 ? 1.23 : -0.18,-0.48,i%2 ? 0.42 : -0.14));
    matrix.compose(pose.set(x,site.heightAt(x,z)+0.38,z),rotation,scale);
    sculpture.setMatrixAt(i,matrix);
  }
  sculpture.castShadow=true; sculpture.receiveShadow=true; group.add(sculpture);
}

export function drawEastGradeFixtures(site, world, parent) {
  const trim=new Acc(), glass=new Acc();
  const {south,north,toe} = mediaCrossing;
  benchArc(trim,site,world,benchWest,-1.08);
  benchArc(trim,site,world,benchEast,0.65);
  for (const rail of [
    [mediaAt(-1.82,4.1),mediaAt(-1.82,17.84)], [mediaAt(0.06,4.58),mediaAt(0.06,17.84)],
    [mediaAt(65.66,-0.84),mediaAt(65.66,south)], [mediaAt(64.54,-0.88),mediaAt(64.54,south)],
    [mediaAt(65.66,north),mediaAt(65.66,11.97)], [mediaAt(64.54,north),mediaAt(64.54,9.91)],
    [mediaAt(65.66,south+.04),mediaAt(toe-.08,south+.04)], [mediaAt(65.66,north-.04),mediaAt(toe-.08,north-.04)],
    [[480.92,-238.65],[479.36,-224.55]], [[479.36,-224.55],[478.28,-214.63]],
    [[478.28,-214.40],[480.63,-214.20]], [[477.62,-206.25],[479.96,-206.05]],
    [[501.4,-90.18],[562.78,-118.13]], [[564.15,-114.37],[570.31,-87.98]],
  ]) slabRail(trim,glass,site,world,rail,rail[0][0]<450);
  const ash=new THREE.Color('#c7bda9');
  for (const [x,z,r] of [[395.55,-180.58,0.52],[396.85,-181.11,0.38],[398.03,-181.56,0.58],
    [438.03,-182.80,0.45],[439.51,-183.59,0.34],[440.54,-184.08,0.55]]) {
    addBox(trim,x,upperCourtHeight+r*0.46,z,r,r*0.92,r,0.10,ash);
  }
  const group = new THREE.Group(); group.name='East campus courtyard furnishings and railings';
  const opaque = new THREE.Mesh(trim.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.82}));
  const translucent = new THREE.Mesh(glass.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,
    transparent:true,opacity:0.24,roughness:0.37,metalness:0.12,side:THREE.DoubleSide,depthWrite:false}));
  opaque.receiveShadow=true; opaque.castShadow=true;
  group.add(opaque,translucent);
  drawNorthGardenArt(site,group);
  parent.add(group);
}
