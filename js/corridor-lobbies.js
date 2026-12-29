// Architectural details of the two rooms along the Infinite, in corridor coordinates.
import * as THREE from 'three';
import { DOME_RINGS, domeRing, domeCoffers } from './lobby-dome-relief.mjs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MEMORIAL_ALCOVE, MEMORIAL_CASE } from './lobby10-alcove.mjs';
import { LOBBY_FRIEZE, LOBBY_FRIEZE_Y, LOBBY_FRIEZE_HEIGHT, paintLobbyFrieze } from './lobby-frieze.mjs';
import { GALLERY_WASH_GLSL } from './lobby-gallery-wash.mjs';

const stone = color => new THREE.MeshStandardMaterial({ color, roughness: .65 });
const TAU = Math.PI * 2;

export const lobby7Doorway = { x: -12, centers: [-4.75, 0, 4.75], width: 2.4, height: 3.6 };
const westBayWidth = 4.51, westBayHeight = 14.35;

const lobbyColumns=[[-6.75,-6.6],[-6.75,6.6],[16.75,-6.6],[16.75,6.6]];
// Each clipped corner carries one of the four empty statue pedestals.
const cornerCut=3.45, plinthWidth=1.76, plinthDepth=1.12, plinthHeight=1.37;
const lobbyCorners=[];
for(const sx of [-1,1]) for(const sz of [-1,1]) {
  const nx=sx*Math.SQRT1_2,nz=sz*Math.SQRT1_2;
  lobbyCorners.push({x:(sx>0?-12:22)+sx*cornerCut/2,z:sz*(-11+cornerCut/2),nx,nz,angle:Math.atan2(nx,nz)});
}

// Profile in height/radius pairs: base moldings, tapered shaft, neck and capital.
const shaft=[[0,1.04],[.29,1.04],[.34,1.02],[.39,.96],[.43,.96],
  [.46,.985],[.51,.985],[.54,.93],[.57,.92],[.61,.885],[.64,.85],
  [.69,.85],[.72,.816],[14.13,.72],[14.18,.83],[14.25,.83],
  [14.31,.90],[14.46,.92],[14.52,.88]];
const capTop=14.89,capHalfX=.975,capHalfZ=.89;

export function lobbyFixtureTop(x,y,z) {
  if(y>=plinthHeight-.04) for(const corner of lobbyCorners) {
    const dx=x-corner.x,dz=z-corner.z;
    const face=dx*corner.nx+dz*corner.nz,side=dx*corner.nz-dz*corner.nx;
    if(face>=0 && face<=plinthDepth && Math.abs(side)<=plinthWidth/2)return plinthHeight;
  }
  if(y<capTop-.04)return 0;
  return lobbyColumns.some(([cx,cz])=>Math.abs(x-cx)<=capHalfX && Math.abs(z-cz)<=capHalfZ)?capTop:0;
}

// A character capsule occupies its entire height; a camera sample is a single point.
export function lobbyFixtureAt(x,y,z,height=0,pad=0) {
  if (y<15.2) for(const corner of lobbyCorners) {
    const {nx,nz}=corner,dx=x-corner.x,dz=z-corner.z;
    const face=dx*nx+dz*nz,side=dx*nz-dz*nx;
    if(Math.abs(side)>cornerCut/Math.SQRT2+pad)continue;
    if(face<pad) return {x:x+(pad-face)*nx,z:z+(pad-face)*nz,nx,nz,top:15.2};
    if(y>=plinthHeight-.02 || y+height<0)continue;
    const sideOverlap=plinthWidth/2+pad-Math.abs(side),faceOverlap=plinthDepth+pad-face;
    if(sideOverlap<=0 || faceOverlap<=0)continue;
    if(faceOverlap<=sideOverlap) return {x:x+faceOverlap*nx,z:z+faceOverlap*nz,nx,nz,top:plinthHeight};
    const sign=Math.sign(side)||1;
    return {x:x+sideOverlap*nz*sign,z:z-sideOverlap*nx*sign,nx:nz*sign,nz:-nx*sign,top:plinthHeight};
  }
  if(y>capTop || y+height<0)return null;
  for(const [cx,cz] of lobbyColumns) {
    const dx=x-cx,dz=z-cz;
    if(Math.abs(dx)>1.04+pad || Math.abs(dz)>1.04+pad)continue;
    const distance=Math.hypot(dx,dz),nx=distance?dx/distance:1,nz=distance?dz/distance:0;
    let radius=0;
    for(let i=1;i<shaft.length;i++) {
      const [a,r0]=shaft[i-1],[b,r1]=shaft[i];
      if(y>b || y+height<a)continue;
      const lo=Math.max(y,a),hi=Math.min(y+height,b);
      radius=Math.max(radius,r0+(r1-r0)*((r1>r0?hi:lo)-a)/(b-a));
    }
    if(radius && distance<radius+pad) return {x:cx+(radius+pad)*nx,z:cz+(radius+pad)*nz,nx,nz,top:capTop};
    if(y+height<14.52)continue;
    const gapX=capHalfX+pad-Math.abs(dx),gapZ=capHalfZ+pad-Math.abs(dz);
    if(gapX<=0||gapZ<=0)continue;
    if(gapX<gapZ) { const sign=Math.sign(dx)||1;return {x:x+sign*gapX,z,nx:sign,nz:0,top:capTop}; }
    const sign=Math.sign(dz)||1;return {x,z:z+sign*gapZ,nx:0,nz:sign,top:capTop};
  }
  return null;
}

function art(w, h, paint, cutout = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: .65, alphaTest: cutout ? .36 : 0 });
}

// One static mesh per finish per room. Thin moldings and rails share draw calls.
class Masonry {
  constructor(scene) { this.scene = scene; this.parts = new Map(); }
  part(m, geometry, x, y, z, ry = 0, rx = 0) {
    geometry.rotateX(rx); geometry.rotateY(ry); geometry.translate(x, y, z);
    if (!this.parts.has(m)) this.parts.set(m, []);
    this.parts.get(m).push(geometry);
  }
  box(m, x, y, z, w, h, d) { this.part(m, new THREE.BoxGeometry(w,h,d), x,y,z); }
  cylinder(m, x, y, z, rTop, rBase, h, sides = 24) {
    this.part(m, new THREE.CylinderGeometry(rTop,rBase,h,sides), x,y,z);
  }
  finish() {
    for (const [mat, parts] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), mat);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      parts.forEach(g => g.dispose());
    }
  }
}

function travertine() {
  const mat=art(512,512,(g,w,h) => {
    g.fillStyle='#d7c7ae';g.fillRect(0,0,w,h);
    let n=27;
    const rand=()=>(n=n*16807%2147483647)/2147483647;
    for(let row=0;row<4;row++)for(let col=-1;col<2;col++) {
      const x=col*256+(row%2)*128,y=row*128;
      g.fillStyle=['#d3c2a8','#d7c8b0','#d6c6ad','#d5c4aa'][Math.floor(rand()*4)];
      g.fillRect(x,y,256,128);g.fillStyle='#c4b398';g.fillRect(x,y,256,1.3);g.fillRect(x,y,1.1,128);
    }
    for(let i=0;i<4900;i++) {
      g.fillStyle=rand()<.37?'rgba(112,87,62,.07)':'rgba(255,249,227,.11)';
      g.fillRect(rand()*w,rand()*h,1+rand()**3*19,1);
    }
  });
  mat.map.wrapS=mat.map.wrapT=THREE.RepeatWrapping;
  return mat;
}

function lobbyFloor(memorial = false) {
  const m = art(512,512,(g,w,h) => {
    g.fillStyle = memorial ? '#afa89d' : '#cfbfaa'; g.fillRect(0,0,w,h);
    let s = 31;
    const rand = () => (s = s * 16807 % 2147483647) / 2147483647;
    const slabs = memorial ? ['#c2bcb1','#c7c1b8','#bfb9b0','#c3bdb4'] : ['#d8cbb8','#ded0bb','#d3c4af','#d6cab8'];
    for (let j=0;j<4;j++) for(let i=0;i<4;i++) {
      g.fillStyle = slabs[Math.floor(rand()*slabs.length)];
      g.fillRect(i*128+1,j*128+1,127,127);
    }
    for(let i=0;i<3300;i++) {
      g.fillStyle = rand()<.55?'rgba(124,103,78,.045)':'rgba(255,252,233,.12)';
      g.fillRect(rand()*w,rand()*h,1+rand()*8,1);
    }
    if (!memorial) {
      g.fillStyle = '#ae8c79'; g.fillRect(0,0,12,h); g.fillRect(0,0,w,12);
      g.fillStyle = '#c7a895'; g.fillRect(12,0,2,h); g.fillRect(0,12,w,2);
    }
  });
  m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
  m.roughness = .22;
  return m;
}

// Reflection of Memorial Lobby's three glazed bays on the polished gray stone.
// The grille softens with distance and the highlight follows the outdoor light.
function memorialFloor(daylight) {
  const mat = lobbyFloor(true);
  mat.onBeforeCompile = shader => {
    shader.uniforms.daylight = { value: daylight.color };
    shader.vertexShader = 'varying vec3 floorPosition;\n' + shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nfloorPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = 'varying vec3 floorPosition; uniform vec3 daylight;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ray = reflect(normalize(floorPosition - cameraPosition), vec3(0., 1., 0.));
      if (ray.z > .02) {
        float t = (14. - floorPosition.z) / ray.z;
        vec2 hit = floorPosition.xy + t * ray.xy;
        float center = 111. + 8.4 * clamp(floor((hit.x - 111.) / 8.4 + .5), -1., 1.);
        vec2 p = vec2(hit.x - center, hit.y);
        float blur = .09 + .014 * t;
        float edge = max(abs(p.x) - 3.76, abs(p.y - 6.16) - 6.16);
        float opening = 1. - smoothstep(-blur, blur, edge);
        vec2 bar = abs(fract(vec2((p.x + 3.76)/1.88, p.y/1.37) + .5) - .5);
        float grille = smoothstep(0., blur, min(bar.x * 1.88, bar.y * 1.37));
        float grazing = pow(1. - abs(ray.y), 2.);
        outgoingLight += daylight * (.04 + .35 * grazing) * opening * (.48 + .52 * grille);
      }
      #include <opaque_fragment>`);
  };
  return mat;
}

function galleryRail() {
  return art(512,96,(g,w,h) => {
    g.strokeStyle='#273e38'; g.lineWidth=4;
    for(let row=0;row<5;row++) for(let x=-32+(row%2)*16;x<w+32;x+=32) {
      g.beginPath(); g.arc(x,row*20+18,16,Math.PI,TAU); g.stroke();
    }
    g.fillStyle='#273b34'; for(let x=0;x<w;x+=64)g.fillRect(x,0,4,h);
    g.fillRect(0,0,w,6); g.fillRect(0,h-7,w,7);
  },true);
}

function clockPanel() {
  // MIT 2012 course photograph and 2023 IHTFP photograph document
  // the blue-green transom, centered Roman clock and diamond side vents.
  return art(1024,192,(g,w,h) => {
    g.fillStyle='#365c5c';g.fillRect(0,0,w,h);
    g.strokeStyle='#294446';g.lineWidth=5;g.strokeRect(8,7,w-16,h-14);
    g.strokeStyle='#557674';g.lineWidth=3;g.strokeRect(19,16,w-38,h-32);
    for(const [x1,x2] of [[36,351],[673,988]]) {
      g.save();g.beginPath();g.rect(x1,23,x2-x1,146);g.clip();
      g.fillStyle='#172724';g.fillRect(x1,23,x2-x1,146);
      g.strokeStyle='#4f716f';g.lineWidth=12;
      for(let x=x1-150;x<x2+150;x+=62) {
        g.beginPath();g.moveTo(x,23);g.lineTo(x+105,169);g.moveTo(x+105,23);g.lineTo(x,169);g.stroke();
      }
      g.restore();g.strokeStyle='#63817d';g.lineWidth=4;g.strokeRect(x1,23,x2-x1,146);
    }
    g.fillStyle='#527371';g.fillRect(366,18,292,156);
    g.fillStyle='#e3d9b6';g.textAlign='center';g.textBaseline='middle';g.font='bold 20px Georgia,serif';
    const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    for(let j=0;j<12;j++) {
      const a=j*TAU/12;
      g.save();g.translate(512+66*Math.sin(a),96-66*Math.cos(a));
      g.rotate(a);g.fillText(numerals[j],0,0);g.restore();
    }
    // Static illustrative hand position, not a real-time clock.
    g.lineCap='round';g.strokeStyle='#e8dec2';g.lineWidth=6;
    g.beginPath();g.moveTo(475,110);g.lineTo(512,96);g.lineTo(567,88);g.stroke();
    g.beginPath();g.arc(512,96,4,0,TAU);g.fill();
  });
}

function clockDedication() {
  return art(1024,72,(g,w,h)=>{
    g.fillStyle='#365c5c';g.fillRect(0,0,w,h);
    g.fillStyle='#d7d0aa';g.textAlign='center';
    g.font='32px Georgia,serif';g.fillText('IN MEMORY OF ABBOTT LAWRENCE LOWELL',w/2,31);
    g.font='20px Georgia,serif';g.fillText('GIFT OF THE ALUMNI OF THE LOWELL INSTITUTE SCHOOL 1943',w/2,58);
  });
}

function inscription(line) {
  return art(1024,72,(g,w,h) => {
    g.fillStyle='#806b50'; g.textAlign='center'; g.textBaseline='middle';
    g.font='40px Georgia, serif';g.fillText(line,w/2,h/2,w-15);
  },true);
}

// Original pane artwork remains translucent to the changing daylight material behind it.
function glasswork(memorial) {
  return art(256,768,(g,w,h) => {
    const doorW = memorial ? 104 : w*lobby7Doorway.width/westBayWidth;
    const dx=(w-doorW)/2, dy=memorial ? h*.70 : h*(1-lobby7Doorway.height/westBayHeight);
    g.fillStyle = '#35403a';
    for(let i=0;i<=4;i++) g.fillRect(i*w/4-1.6,0,3.2,h);
    for(let j=0;j<=9;j++) g.fillRect(0,j*h/9-2,w,j%3===0?5:3);
    if(!memorial) {
      g.strokeStyle='#48534a';g.lineWidth=2;
      for(let i=0;i<4;i++)for(let j=0;j<6;j++) {
        const x=i*64,y=j*85;g.beginPath();g.arc(x+32,y+42,13,0,TAU);g.stroke();
        g.beginPath();g.moveTo(x,y);g.lineTo(x+64,y+85);g.moveTo(x+64,y);g.lineTo(x,y+85);g.stroke();
      }
    }
    g.fillStyle='#293932';
    if (memorial) g.fillRect(dx,dy,doorW,h-dy);
    else g.clearRect(dx,dy,doorW,h-dy);
    g.fillRect(dx-7,dy-13,doorW+14,15);
    for(let i=0;i<5;i++) {
      g.beginPath();g.moveTo(dx+i*doorW/4-4,dy-11);g.lineTo(dx+i*doorW/4,dy-27-(i%2)*6);g.lineTo(dx+i*doorW/4+4,dy-11);g.fill();
    }
    if (memorial) {
      for (const k of [0,1]) {
        const x=dx+7+k*doorW/2;
        g.clearRect(x,dy+12,doorW/2-14,h*.18);
        g.fillStyle='#432f23';g.fillRect(x,dy+h*.205,doorW/2-14,h*.08);
      }
    }
    g.fillStyle='#344137';g.fillRect(0,h-36,dx,36);g.fillRect(dx+doorW,h-36,dx,36);
  },true);
}

function openWestDoors(b, bronze, wood) {
  const { x, centers, width, height } = lobby7Doorway;
  // The outdoor panorama starts below the Mass Ave steps. Continue the sill
  // over the 3.8 m landing to the ten stone treads visible from the doorway.
  const landing=stone('#c9c1ae'), tread=stone('#ddd6c5');
  b.box(landing,x-1.9,-.11,0,3.8,.22,25);
  for (let i=0; i<10; i++) {
    b.box(i%2?tread:landing,x-3.8-(i+.5)*.42,-(i+.5)*.22,0,.42,.22,25-i*.1);
  }
  const pane = new THREE.MeshStandardMaterial({color: '#aac2bf', transparent: true, opacity: .14, depthWrite: false, roughness: .24});
  const pull = stone('#756852'), swing = THREE.MathUtils.degToRad(85);
  const length = width/2 - .035;
  for (const center of centers) {
    b.box(bronze,x,height+.045,center,.16,.09,width+.18);
    for (const side of [-1,1]) {
      const hingeZ=center + side*width/2, dx=-Math.sin(swing), dz=-side*Math.cos(swing);
      b.box(bronze,x,height/2,hingeZ+side*.045,.16,height,.09);
      // The paired doors swing out under the Mass Ave portico. A leaf's local
      // Z axis runs from its hinge to its latch; its X axis is the face normal.
      const yaw=Math.atan2(dx,dz);
      const piece = (mat, along, y, span, h, thickness, face=0) => {
        b.part(mat,new THREE.BoxGeometry(thickness,h,span),x+dx*along+dz*face,y,hingeZ+dz*along-dx*face,yaw);
      };
      for (const along of [.045,length-.045]) piece(bronze,along,height/2,.09,height-.04,.074);
      piece(wood,length/2,.41,length,.77,.052);
      piece(bronze,length/2,.79,length,.085,.08);
      piece(pane,length/2,(height+.72)/2,length-.16,height-.88,.014);
      piece(bronze,length/2,height-.065,length,.09,.077);
      for (const face of [-.068,.068]) piece(pull,length/2,1.02,length*.72,.043,.071,face);
    }
  }
}

// Recessed modeled plaster replaces the flat painted coffer illusion.
function dome(b, rim, glazing, frieze) {
  const [bottom,,top]=DOME_RINGS.map(r=>domeRing(r).map(p=>new THREE.Vector3(...p)));
  const edges = bottom.map(v=>new THREE.Vector3(5+(v.x-5)*1.12,15.20,v.z*1.115));
  rim.side=THREE.DoubleSide;frieze.side=THREE.DoubleSide;
  const relief=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83,emissive:0xc5aa83,emissiveIntensity:.23});
  const palette=['#deceb5','#f0e0c6','#bcaa90','#d8c4a6','#cbbb9e'].map(hex=>new THREE.Color(hex));
  const positions=[],colors=[];
  for(const panel of domeCoffers()) for(const face of panel.faces) {
    for(const point of face.points){positions.push(...point);colors.push(...palette[face.tone].toArray());}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const cofferMesh=new THREE.Mesh(geometry,relief);
  cofferMesh.name='Lobby 7 recessed plaster coffers';
  cofferMesh.receiveShadow=true;b.scene.add(cofferMesh);
  for(let k=0;k<8;k++) {
    const j=(k+1)%8;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([edges[k],edges[j],bottom[j],bottom[k]].flatMap(p=>p.toArray()),3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
    geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();b.part(rim,geo,0,0,0);
  }
  // A flat soffit fills the irregular corners outside the octagonal opening.
  const shape=new THREE.Shape(); shape.moveTo(-12,-11);shape.lineTo(22,-11);shape.lineTo(22,11);shape.lineTo(-12,11);shape.closePath();
  const hole=new THREE.Path(); edges.forEach((v,i)=>i?hole.lineTo(v.x,v.z):hole.moveTo(v.x,v.z));hole.closePath();shape.holes.push(hole);
  const soffit=new THREE.ShapeGeometry(shape);soffit.rotateX(Math.PI/2);b.part(frieze,soffit,0,15.20,0);
  const sky=new THREE.CircleGeometry(1,8,Math.PI/8);sky.scale(2.22,1.55,1);b.part(glazing,sky,5,20.77,0,0,Math.PI/2);
  // Translucent glass blocks and octagonal edge trim, not surveyed glazing dimensions.
  // The actual glass-block skylight and restored ring lights are documented
  // in MIT News (2001): https://news.mit.edu/2001/lobby7-0321
  const blocks=art(512,384,(g,w,h)=>{
    g.fillStyle='rgba(100,130,132,.78)';
    for(let x=0;x<w;x+=w/12)g.fillRect(x,0,2,h);
    for(let y=0;y<h;y+=h/8)g.fillRect(0,y,w,2);
    for(let i=0;i<12;i++)for(let j=0;j<8;j++){
      const x=i*w/12,y=j*h/8;
      g.fillStyle='rgba(255,250,220,.55)';g.fillRect(x+4,y+4,w/12-8,2);
      g.fillStyle='rgba(105,135,136,.40)';g.fillRect(x+4,y+h/8-5,w/12-8,2);
    }
  },true);
  blocks.side=THREE.DoubleSide;
  const glassGrid=new THREE.CircleGeometry(1,8,Math.PI/8);glassGrid.scale(2.22,1.55,1);
  b.part(blocks,glassGrid,5,20.745,0,0,Math.PI/2);
  const glow=new THREE.MeshBasicMaterial({color:'#fff0c8',side:THREE.DoubleSide});
  const border=stone('#c7b99d');border.side=THREE.DoubleSide;
  for(const [scale,y,width,mat] of [[1.035,20.70,.07,border],[1.10,20.62,.044,glow],[1.19,20.56,.045,glow]]) {
    // Follow the existing sloped roof so the ring is visible from below.
    const loop=top.map(p=>[5+(p.x-5)*scale,y,p.z*scale]);
    for(let i=0;i<8;i++){
      const a=loop[i],d=loop[(i+1)%8],dx=d[0]-a[0],dz=d[2]-a[2];
      b.part(mat,new THREE.BoxGeometry(Math.hypot(dx,dz)+.04,.04,width),(a[0]+d[0])/2,y,(a[2]+d[2])/2,Math.atan2(-dz,dx));
    }
  }
}

// The restored concealed gallery wash is modeled in the existing stone
// materials, without adding a point light or fixture geometry. Only material
// clones used in this one lobby receive it; rails/glass/floor and Lobby10
// retain their original materials and all original physics.
function galleryLit(material) {
  const m=material.clone();
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vLobbyGalleryPoint; varying vec3 vLobbyGalleryNormal;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvLobbyGalleryPoint=(modelMatrix*vec4(transformed,1.)).xyz;\nvLobbyGalleryNormal=normalize(mat3(modelMatrix)*normal);');
    shader.fragmentShader='varying vec3 vLobbyGalleryPoint; varying vec3 vLobbyGalleryNormal;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+GALLERY_WASH_GLSL);
  };
  m.customProgramCacheKey=()=> 'lobby7-concealed-gallery-wash-'+(m.map?'textured':'solid');
  return m;
}

export function buildLobbies(scene, {floor,ceil,wallX,wallZ,add,windowM,windows,lightM,W,H}) {
  const marble=lobbyFloor(), slabs=travertine(), stoneWall=stone('#d8c6ac'), trim=stone('#e6d5b9'), bronze=stone('#334138');
  const recess=stone('#9e805c'), rail=galleryRail(), dark=stone('#453e31');
  const panel=(mat,w,h,x,y,z,ry=0)=>add(new THREE.PlaneGeometry(w,h),mat,x,y,z,ry,0,false);
  // Leave the center of both end walls open up to the existing corridor lintel.
  // A window or portal has real stone jambs and an overhead lintel.
  function wallWithBays(at, alongX, lower, upper, height, bays, openingHeight, dir, finish=slabs) {
    const wall=alongX?wallX:wallZ;
    let left=lower;
    for(const [lo,hi] of bays) {
      wall(left,lo,at,dir,height,finish);
      const geo=new THREE.PlaneGeometry(hi-lo,height-openingHeight);
      const uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*(hi-lo)/3.9,uv.getY(i)*(height-openingHeight)/3.9);
      const mid=(lo+hi)/2,ry=alongX?(dir>0?0:Math.PI):dir*Math.PI/2;
      add(geo,finish,alongX?mid:at,(height+openingHeight)/2,alongX?at:mid,ry,0,false);
      left=hi;
    }
    wall(left,upper,at,dir,height,finish);
  }
  function windowBay(b, mat, x, z, w, h, west) {
    const ry=west?Math.PI/2:Math.PI, dx=west?.032:0, dz=west?0:-.032;
    const backdrop=panel(windows.views[west ? 0 : 1].material,w,h,x,h/2,z,ry);
    if (west) {
      // The projected street is behind the propped leaves, even though its
      // projection surface is at the window for the parallax calculation.
      backdrop.material.depthWrite=false;
      backdrop.renderOrder=-1;
    }
    panel(mat,w,h,x+dx,h/2,z+dz,ry);
    for(const s of [-1,1]) b.box(bronze,x+(west?dx:s*w/2),h/2,z+(west?s*w/2:dz),west?.14:.09,h,west?.09:.14);
  }
  {
    const b=new Masonry(scene);
    const gallerySlabs=galleryLit(slabs),galleryTrim=galleryLit(trim),galleryRecess=galleryLit(recess);
    floor(-12,22,-11,11,0,marble);ceil(-12,22,-11,11,21);
    const sideDoor=art(192,384,(g,w,h)=>{
      g.fillStyle='#36463b';g.fillRect(0,0,w,h);
      const glass=g.createLinearGradient(0,0,w,300);
      glass.addColorStop(0,'#8f8a73');glass.addColorStop(.47,'#d0bb91');glass.addColorStop(1,'#686b59');
      for(const x of [7,99]) {
        g.fillStyle=glass;g.fillRect(x,80,86,185);g.fillStyle='#344935';g.fillRect(x,269,86,6);
        g.fillStyle='#49382b';g.fillRect(x,279,86,96);
      }
      g.fillStyle='#252e28';g.fillRect(0,0,w,68);g.strokeStyle='#69766a';g.lineWidth=2.5;
      for(let x=-40;x<w+40;x+=21) {
        g.beginPath();g.moveTo(x,0);g.lineTo(x+31,68);g.moveTo(x,68);g.lineTo(x+31,0);g.stroke();
      }
      g.fillStyle='#c3bfa9';g.fillRect(78,206,4,35);g.fillRect(110,206,4,35);
    });
    for(const side of [-1,1]) {
      const z=side*11,angle=side>0?Math.PI:0,doorXs=[-5.45,15.45],width=1.78,h=3.5;
      wallWithBays(z,true,-12,22,21,doorXs.map(x=>[x-width/2,x+width/2]),h,-side,gallerySlabs);
      for(const x of doorXs) {
        for(const edge of [-1,1])b.box(trim,x+edge*(width/2+.055),h/2,z+side*.16,.13,h,.40);
        b.box(trim,x,h+.07,z+side*.16,width+.24,.14,.40);
        b.box(stoneWall,x,.015,z+side*.16,width,.03,.39);
        panel(sideDoor,width,h,x,h/2,z+side*.34,angle);
      }
    }
    for(const corner of lobbyCorners) {
      const {x,z,nx,nz,angle}=corner;
      const face=(mat,w,h,depth,y,projection)=>{
        b.part(mat,new THREE.BoxGeometry(w,h,depth),x+nx*(projection-depth/2),y,z+nz*(projection-depth/2),angle);
      };
      // The corner wall continues up behind the horizontal gallery decks.
      face(stoneWall,cornerCut*Math.SQRT2+.10,15.35,.18,7.675,0);
      face(trim,plinthWidth,.20,plinthDepth,.10,plinthDepth);
      face(stoneWall,plinthWidth-.10,.15,plinthDepth-.06,.275,plinthDepth-.06);
      face(stoneWall,plinthWidth-.19,.84,plinthDepth-.12,.77,plinthDepth-.12);
      face(trim,plinthWidth-.08,.09,plinthDepth-.06,1.235,plinthDepth-.06);
      face(trim,plinthWidth,.09,plinthDepth,plinthHeight-.045,plinthDepth);
    }
    wallWithBays(22,false,-11,11,21,[[-W/2,W/2]],H,-1,gallerySlabs);
    const { x: westX, centers } = lobby7Doorway;
    wallWithBays(westX,false,-11,11,21,centers.map(z=>[z-westBayWidth/2,z+westBayWidth/2]),westBayHeight,1);
    const doorGlass=glasswork(false);
    for (const z of centers) windowBay(b,doorGlass,westX+.016,z,westBayWidth,westBayHeight,true);
    openWestDoors(b,bronze,dark);
    const profile=shaft.map(([y,r])=>new THREE.Vector2(r,y));
    for (const [x,z] of lobbyColumns) {
      b.part(stoneWall,new THREE.LatheGeometry(profile,48),x,0,z);
      b.box(trim,x,capTop-.185,z,2*capHalfX,.37,2*capHalfZ);
      for(const s of [-1,1]) {
        const scroll=new THREE.TorusGeometry(.22,.075,8,20);
        b.part(trim,scroll,x+s*.68,14.53,z+.73);
        b.part(trim,new THREE.TorusGeometry(.22,.075,8,20),x+s*.68,14.53,z-.73);
      }
    }
    for(const zSign of [-1,1]) {
      const z=zSign*11, rot=zSign>0?Math.PI:0;
      for(const y of [4.94,9.49]) {
        b.box(galleryRecess,5,y+1.43,z-zSign*.03,30,2.9,.06);
        for(const x of [-10,-5,0,5,10,15,20]) b.box(galleryTrim,x,y+2.1,z-zSign*.62,.43,4.2,1.25);
        b.box(galleryTrim,5,y+4.09,z-zSign*.72,31,.26,1.44);
        b.box(galleryTrim,5,y-.09,z-zSign*.72,31,.27,1.45);
        b.box(bronze,5,y+.05,z-zSign*1.42,31,.21,.12);
        b.box(bronze,5,y+1.13,z-zSign*1.42,31,.10,.13);
        for(const x of [-7.5,-2.5,2.5,7.5,12.5,17.5]) panel(rail,5,1.05,x,y+.59,z-zSign*1.44,rot);
      }
    }
    for(const y of [4.94,9.49]) {
      b.box(galleryRecess,21.95,y+1.44,0,.09,2.9,18.9);
      for(const z of [-9.45,-3.15,3.15,9.45]) b.box(galleryTrim,21.40,y+2.04,z,1.20,4.08,.45);
      b.box(galleryTrim,21.32,y+4.09,0,1.38,.26,19.3);
      b.box(galleryTrim,21.32,y-.11,0,1.38,.27,19.3);
      for(const z of [-6.4,0,6.4]) panel(rail,6.4,1.05,20.62,y+.58,z,-Math.PI/2);
      b.box(bronze,20.62,y+.04,0,.12,.20,19.3);
      b.box(bronze,20.62,y+1.12,0,.11,.10,19.3);
    }
    // Layer the entrance surround on the solid wall outside the existing
    // aperture. No jamb occupies the original +/- W/2 walkable opening.
    const portalTeal=stone('#365c5c'), portalEdge=stone('#4d6c69'), portalGroove=stone('#2b4544');
    for(const dir of [-1,1]) {
      b.box(portalTeal,21.96,H/2,dir*(W/2+.235),.22,H,.47);
      b.box(portalEdge,21.825,H/2,dir*(W/2+.055),.055,H,.11);
      b.box(portalGroove,21.823,H/2,dir*(W/2+.14),.06,H-.36,.034);
      b.box(portalEdge,21.815,H-.12,dir*(W/2+.235),.10,.17,.47);
      b.box(portalEdge,21.815,.10,dir*(W/2+.235),.10,.20,.47);
    }
    b.box(portalTeal,21.92,H+.47,0,.20,.94,W+.94);
    b.box(portalEdge,21.80,H+.94,0,.09,.075,W+.94);
    b.box(portalEdge,21.80,H+.245,0,.09,.065,W+.94);
    panel(clockPanel(),W+.78,.63,21.79,H+.60,0,-Math.PI/2);
    panel(clockDedication(),W+.70,.185,21.79,H+.115,0,-Math.PI/2);
    // Continuous limestone frieze beneath the flat soffit (15.20m).
    // On the west it begins above the 14.35m glazed entrance bays.
    for (const s of [-1,1]) {
      b.box(trim,5,14.85,s*10.75,34,.91,.5);
    }
    for (const x of [-11.86,21.86]) b.box(trim,x,14.85,0,.30,.91,22);
    for (const f of LOBBY_FRIEZE) {
      const textureWidth=Math.round(f.width/LOBBY_FRIEZE_HEIGHT*72);
      const mat=art(textureWidth,72,(g,w,h)=>paintLobbyFrieze(g,w,h,f.text),true);
      panel(mat,f.width,LOBBY_FRIEZE_HEIGHT,f.x,LOBBY_FRIEZE_Y,f.z,f.rotation);
    }
    dome(b,trim,windowM,stoneWall);
    b.finish();
  }
  {
    const b=new Masonry(scene), sage=stone('#b8baad'), pew=stone('#465c48');
    sage.emissive.set('#879086');sage.emissiveIntensity=.48;
    floor(98,124,-6,14,0,memorialFloor(windowM));ceil(98,124,-6,14,15);
    // MIT Facilities' photo shows a paired sage-green elevator surround
    // and taller central portal, reached via a north-side antechamber.
    // The final passage is deliberately enclosed; no fabricated elevator
    // or Building 13 interaction/navigation is offered.
    const a=MEMORIAL_ALCOVE, mid=(a.x0+a.x1)/2, pMid=(a.portalX0+a.portalX1)/2;
    wallWithBays(a.front,true,98,124,15,[[a.x0,a.x1]],a.height,1);
    const alcoveWall=stone('#c9bda7'), alcoveFloor=stone('#8e8376');
    alcoveFloor.roughness=.29;
    const alcoveCeiling=stone('#d6c8b0'), sageDoor=stone('#4c6255');
    const sageFrame=stone('#566e61'), sagePanel=stone('#3d5149'), darkSeam=stone('#35443b');
    const portalEnd=stone('#655a4e'), callPanel=stone('#403e37');
    const indicator= new THREE.MeshStandardMaterial({color:'#c8623e',emissive:'#b72a16',emissiveIntensity:.6,roughness:.45});
    floor(a.x0,a.x1,a.back,a.front,0,alcoveFloor);
    ceil(a.x0,a.x1,a.back,a.front,a.height,alcoveCeiling);
    wallZ(a.back,a.front,a.x0,1,a.height,alcoveWall);
    wallZ(a.back,a.front,a.x1,-1,a.height,alcoveWall);
    wallWithBays(a.back,true,a.x0,a.x1,a.height,[[a.portalX0,a.portalX1]],a.portalHeight,1);
    // Back-wall leaves and their shallow, projecting moulded frames.
    for (const x of [107.85,114.15]) {
      const z=a.back+.045;
      b.box(sageFrame,x,1.42,z,1.89,2.84,.12);
      for(const side of [-1,1]) {
        b.box(sageDoor,x+side*.385,1.15,z+.08,.757,2.3,.045);
        b.box(sagePanel,x+side*.385,1.23,z+.108,.66,1.92,.025);
      }
      b.box(darkSeam,x,1.15,z+.137,.022,2.3,.028);
      for(const side of [-1,1])b.box(sageFrame,x+side*.895,1.42,z+.16,.17,2.84,.16);
      b.box(sageFrame,x,2.84,z+.16,2.09,.12,.23);
      b.box(sagePanel,x,2.58,z+.148,.48,.19,.06);
      b.box(indicator,x,2.58,z+.185,.073,.057,.012);
      const callX=x<mid?x+1.18:x-1.18;
      b.box(callPanel,callX,1.3,z+.075,.135,.25,.065);
      b.box(sagePanel,callX,1.05,z+.075,.12,.13,.052);
    }
    // Deep architrave with transom and layered jambs, shown in the photo.
    for(const [x,sgn] of [[a.portalX0,-1],[a.portalX1,1]]) {
      b.box(sageFrame,x+sgn*.17,1.83,a.back+.13,.34,3.66,.32);
      b.box(sagePanel,x+sgn*.045,1.38,a.back+.17,.09,2.76,.20);
    }
    b.box(sageFrame,pMid,3.49,a.back+.13,2.88,.34,.33);
    b.box(sagePanel,pMid,3.14,a.back+.14,2.35,.38,.13);
    b.box(sageFrame,pMid,2.82,a.back+.18,2.27,.14,.21);
    // Shallow, closed-end passage with the darker floor/cream plaster from
    // the reference. Its solid rear wall matches the physics bounds.
    floor(a.portalX0,a.portalX1,a.portalBack,a.back,0,alcoveFloor);
    ceil(a.portalX0,a.portalX1,a.portalBack,a.back,a.portalHeight,alcoveCeiling);
    wallZ(a.portalBack,a.back,a.portalX0,1,a.portalHeight,alcoveWall);
    wallZ(a.portalBack,a.back,a.portalX1,-1,a.portalHeight,alcoveWall);
    wallX(a.portalX0,a.portalX1,a.portalBack,1,a.portalHeight,portalEnd);
    for(const z of [-8.25,-12.35]) b.box(lightM,pMid,z<-11.5?a.portalHeight-.045:a.height-.045,z,.78,.07,.24);
    const skirting=stone('#8b8071');
    for(const x of [a.x0,a.x1])b.box(skirting,x+(x<a.x1?.04:-.04),.10,(a.front+a.back)/2,.08,.20,a.front-a.back);

    wallWithBays(14,true,98,124,15,[102.6,111,119.4].map(x=>[x-3.765,x+3.765]),12.32,-1);
    for(const [x,dir] of [[98,1],[124,-1]]) wallWithBays(x,false,-6,14,15,[[-W/2,W/2]],H,dir);
    const glass=glasswork(true);
    for(const x of [102.6,111,119.4]) {
      windowBay(b,glass,x,13.982,7.53,12.32,false);
      b.box(dark,x,.01,12,3.9,.018,2.55);
    }
    for(const x of [98.29,106.8,115.2,123.7]) {
      b.box(trim,x,6.35,13.68,.84,12.7,.64);b.box(trim,x,.25,13.61,1.02,.5,.78);
    }
    // Coffers on the high ceiling, framed by a broad ledge around the room.
    for(let i=0;i<5;i++)for(let j=0;j<4;j++) {
      const x=100.6+i*5.2,z=-3.5+j*5;
      b.box(trim,x,14.76,z,4.80,.14,4.55);b.box(recess,x,14.65,z,4.38,.09,4.14);
      b.box(sage,x,14.59,z,4.10,.05,3.88);
    }
    for(const s of [-1,1]) {
      const z=4+s*9.78;
      for(const [y,depth] of [[12.47,.35],[12.65,.48],[13.24,.34],[13.42,.52]])
        b.box(trim,111,y,z,26,.15,depth);
    }
    const globe=lightM, bronzeBowl=stone('#5b5038');
    for(const x of [103.2,111,118.8]) {
      b.cylinder(bronzeBowl,x,11.96,4,.035,.035,5.63,8);
      b.cylinder(bronzeBowl,x,9.16,4,1.0,.56,.39);
      for(let k=0;k<10;k++) {
        const a=TAU*k/10;
        b.part(globe,new THREE.SphereGeometry(.136,10,8),x+.90*Math.cos(a),9.38,4+.90*Math.sin(a));
      }
    }
    for(const x of [100.9,121.1]) {
      b.box(pew,x,.47,-5.57,3.7,.14,.78);b.box(pew,x,.86,-5.86,3.7,.78,.16);
      for(const s of [-1,1]) b.box(pew,x+s*1.69,.23,-5.55,.13,.47,.66);
    }
    for(const [x,dir] of [[98,1],[124,-1]]) {
      const face=x+dir*.045,rot=dir*Math.PI/2;
      panel(inscription('IN MEMORY OF'),7.4,.62,face,5.36,7,rot);
      // Incised honor rolls, kept as fine lettering at this viewing scale.
      const rolls=art(896,256,(g,w,h)=>{
        g.fillStyle='#aa9470';const entries=[.58,.84,.68,.90,.63,.76,.85,.70];
        for(let col=0;col<5;col++)for(let row=0;row<18;row++) {
          const len=entries[(row*3+col)%entries.length]*115;
          for(let l=0;l<len;l+=6)g.fillRect(22+col*175+l,6+row*13,4.5,4.4);
        }
      },true);
      panel(rolls,7.7,2.13,face,3.75,7,rot);
      b.box(trim,x+dir*.12,6.23,4,.31,.21,20);
      b.box(recess,x+dir*.10,8.46,0,.13,3.74,4.18);
      for(const z of [-2.12,2.12]) {
        b.cylinder(trim,x+dir*.23,8.44,z,.14,.17,3.8,16);
        b.box(trim,x+dir*.24,10.36,z,.54,.14,.50);
      }
      b.box(trim,x+dir*.24,10.53,0,.52,.23,4.85);
      panel(rail,4.15,.90,x+dir*.38,7.17,0,rot);
    }
    // This display case contains the existing Lobby 10 collectible.
    b.box(dark,MEMORIAL_CASE.x,.50,MEMORIAL_CASE.z,4,1,1.2);
    const caseGlass=new THREE.MeshStandardMaterial({color:0xcfe0ea,roughness:.08,transparent:true,opacity:.28,depthWrite:false});
    add(new THREE.BoxGeometry(3.8,.9,1),caseGlass,MEMORIAL_CASE.x,1.45,MEMORIAL_CASE.z,0,0,false);
    b.finish();
  }
}
