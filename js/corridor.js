// The Infinite Corridor: an interior level from Lobby 7 (Mass Ave) through Lobby 10 to Building 8.
// Local coordinates: x runs east along the corridor (0 = Lobby 7 end), +z is south (Killian Court side).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildPerson, animatePerson, randomLook } from './actors.js';
import { hash1 } from './world.js';
import { buildLobbies, lobbyFixtureAt, lobbyFixtureTop } from './corridor-lobbies.js';
import { hengeLight } from './mithenge-preview.mjs';
import { updateCorridorShadow } from './corridor-shadow.mjs';
import { MEMORIAL_ALCOVE_RECTS, memorialCeiling } from './lobby10-alcove.mjs';
import { CorridorWindows } from './corridor-windows.js';
import { BREAKERSPACE_CASE, breakerStations, drawBreakerPanel, drawBreakerHeader } from './breaker-exhibit.mjs';
import { corridorSignFaces, signAtlasUV, drawCorridorSignAtlas, SIGN_WIDTH, SIGN_HEIGHT } from './corridor-wayfinding.js';
import { UAC_FRONTAGE, isUacFrontage } from './uac-frontage-layout.mjs';
import { buildUacFrontage } from './uac-frontage.js';
import { hallTerrazzoTile, HALL_FLOOR_SHADER } from './hall-terrazzo.mjs';
import { BOARD_PROFILES, boardProfile, paintBoard } from './infinite-posters.mjs';

export const CORRIDOR_LEN = 251;
const W = 3.7, H = 3.9;
// walkable rectangles [x0, x1, z0, z1]
const RECTS = [[0, CORRIDOR_LEN, -W / 2, W / 2], [-12, 22, -11, 11], [98, 124, -6, 14], ...MEMORIAL_ALCOVE_RECTS, [CORRIDOR_LEN - 6, CORRIDOR_LEN + 4, -5, 5]];
const SEGMENTS = [[0, 22, '7'], [22, 58, '7'], [58, 98, '3'], [98, 124, '10'], [124, 185, '4'], [185, CORRIDOR_LEN + 4, '8']];

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rep = [1, 1], srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
let s0 = 99; const rnd = () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; };

function terrazzo() {
  const [c, g] = cv(768, 768);
  g.fillStyle = '#927b60'; g.fillRect(0, 0, c.width, c.height);
  const chips = ['#c6bba5', '#ad997d', '#70644f', '#c1b59f', '#84735f', '#a49076', '#d5c9b3'];
  for (let i = 0; i < 49000; i++) {
    const x = rnd() * c.width, y = rnd() * c.height, w = .65 + rnd() ** 2 * 3.0;
    g.fillStyle = chips[Math.floor(rnd() * chips.length)];
    g.fillRect(x, y, w, w * (.3 + rnd() * .7));
    if (w > 3) g.fillRect(x + w * .24, y - .65, w * .65, .95);
  }
  // Narrow poured-floor divider strips, with occasional irregular hairlines.
  g.fillStyle = '#938471'; g.fillRect(0, 0, 1.1, c.height);
  g.strokeStyle = 'rgba(83,70,54,.36)'; g.lineWidth = .7;
  g.beginPath(); g.moveTo(392, 0);
  for (let y = 0; y < 768; y += 24) g.lineTo(392 + 4 * Math.sin(y / 66) + rnd() * 3, y);
  g.stroke();
  return c;
}
function wallTex() {
  const [c, g] = cv(256, 512);
  const plaster = g.createLinearGradient(0, 0, 0, c.height);
  plaster.addColorStop(0, '#cfc7b6'); plaster.addColorStop(.13, '#ebe5d6');
  plaster.addColorStop(.65, '#ede8db'); plaster.addColorStop(1, '#d9d1c0');
  g.fillStyle = plaster; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 3800; i++) { g.fillStyle = 'rgba(88,75,52,.035)'; g.fillRect(rnd()*256,rnd()*512,2,1); }
  return c;
}
function ashlarTex() {
  const [c, g] = cv(512, 512);
  g.fillStyle = '#e3dcc9'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.05})`; g.fillRect(rnd() * 512, rnd() * 512, 3, 3); }
  g.fillStyle = 'rgba(120,105,80,0.35)';
  for (let r = 0; r < 8; r++) { g.fillRect(0, r * 64, 512, 2); for (let x = (r % 2) * 64; x < 512; x += 128) g.fillRect(x, r * 64, 2, 64); }
  return c;
}
function ceilingTex() {
  const [c, g] = cv(128, 128);
  g.fillStyle = '#e7e3d8'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1000; i++) { g.fillStyle = 'rgba(128,119,106,.05)'; g.fillRect(rnd()*128,rnd()*128,1,1); }
  return c;
}
function boardTex(seed) {
  const [c,g]=cv(768,384);
  paintBoard(g,c.width,c.height,seed);
  return c;
}
function doorTex(num, shade) {
  const [c, g] = cv(192, 384);
  g.fillStyle = '#363735'; g.fillRect(0,0,192,384);
  g.fillStyle = '#171a18'; g.fillRect(13,13,166,190);
  const glass = g.createLinearGradient(0,0,192,190);
  glass.addColorStop(0, shade ? '#c4cac4' : '#7f8c8f');
  glass.addColorStop(.65, shade ? '#d5d6ca' : '#bdc6c3');
  glass.addColorStop(1, '#93a09d');
  g.fillStyle = glass; g.fillRect(17,17,158,182);
  if (shade) for(let y=21;y<196;y+=4) {
    g.fillStyle = '#91998f'; g.fillRect(17,y,158,1);
  }
  g.fillStyle = '#f3efdc'; g.fillRect(52,113,87,44);
  g.fillStyle = '#292c2a'; g.textAlign = 'center'; g.font = 'bold 19px sans-serif'; g.fillText(num,95,139);
  g.fillStyle = '#252826'; g.fillRect(16,365,160,6);
  return c;
}

// Buildings 3, 4, and 8 have black steel transoms, glazed notice cases,
// suspended strip lights, and visible conduit beneath the concrete crossbeams.
function buildHallways(scene, { floor, ceil, wallX, add, floorM, ceilM, lightM }) {
  const wallZ = W / 2;
  const bays = [[22, 98], [124, CORRIDOR_LEN - 6]];
  const material = (color, roughness = .7, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const trim = material('#292d2b', .48), wood = material('#403c35');
  const plinth = material('#8f8575'), enamel = material('#e3dfd2');
  const conduit = material('#b5b3a7', .54, .16), aluminum = material('#a9ada8', .31, .52);
  const transom = material('#91a1a0', .29, .20);
  const back = material('#a8a399'), caseShelf = material('#8c8d86');
  const bookCovers = ['#ddd6b5','#718283','#b6a197','#a76750','#4c6884','#a19e6a','#ccbfac','#7d727c'].map((color,i)=>{
    const [c,g]=cv(96,128);
    g.fillStyle=color; g.fillRect(0,0,96,128);
    g.fillStyle=i%3===0?'#393c3c':'#e4dfd1';
    g.font='bold 9px sans-serif';
    const subject=['MATERIALS','PHYSICS','POLYMERS','METALS','DESIGN','ENERGY','CRYSTALS','CERAMICS'][i];
    g.fillText(subject,8,17,80);
    g.fillRect(8,23,64,1); g.fillRect(8,29,48,1);
    g.strokeStyle=i%2?'#c8ba96':'#626868'; g.lineWidth=1.1;
    for(let j=0;j<7;j++){g.beginPath();g.ellipse(49,75,27,8+j*2.5,(j+i)*.36,0,2*Math.PI);g.stroke();}
    g.fillRect(8,114,39,1.5); g.fillRect(8,118,22,1);
    return new THREE.MeshStandardMaterial({map:tex(c),roughness:.77});
  });
  const coverPlane=new THREE.PlaneGeometry();
  const glass = new THREE.MeshStandardMaterial({color:'#dcebec',transparent:true,opacity:.11,depthWrite:false,roughness:.16,metalness:.28});
  const notices = [0,1,2,3].map(i=>new THREE.MeshStandardMaterial({map:tex(boardTex(i)),roughness:.63}));
  const cube = new THREE.BoxGeometry(), pipe = new THREE.CylinderGeometry(1,1,1,8);
  const batches = new Map();
  const instance = (geo,mat,matrix) => {
    let group=batches.get(geo);
    if (!group) batches.set(geo,group=new Map());
    let matrices=group.get(mat);
    if (!matrices) group.set(mat,matrices=[]);
    matrices.push(matrix);
  };
  const put = (geo,mat,x,y,z,w,h,d,rotation=0) => {
    const matrix=new THREE.Matrix4().makeRotationZ(rotation);
    instance(geo,mat,matrix.scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z));
  };
  const box = (mat,x,y,z,w,h,d) => put(cube,mat,x,y,z,w,h,d);
  const doorG = new THREE.PlaneGeometry(.98,2.17), boardG = new THREE.PlaneGeometry(1,1);
  const lampSpacing = 4.4;
  // Polished aggregate catches the image of each long fixture at grazing
  // angles. Find the fixture along the reflected view ray on the ceiling.
  const hallFloor = floorM.clone();
  const aggregate=hallTerrazzoTile();
  const tile=new THREE.DataTexture(aggregate.rgba,aggregate.width,aggregate.height);
  tile.colorSpace=THREE.SRGBColorSpace;
  tile.wrapS=tile.wrapT=THREE.RepeatWrapping;tile.repeat.set(aggregate.repeat,aggregate.repeat);
  tile.minFilter=THREE.LinearMipmapLinearFilter;tile.magFilter=THREE.LinearFilter;
  tile.generateMipmaps=true;tile.anisotropy=8;tile.needsUpdate=true;
  hallFloor.map=tile;hallFloor.roughness=.24;
  hallFloor.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 hallFloorPosition;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nhallFloorPosition = (modelMatrix * vec4(transformed,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 hallFloorPosition;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
      HALL_FLOOR_SHADER+'\n#include <opaque_fragment>');
  };
  hallFloor.customProgramCacheKey=()=> 'infinite-terrazzo-strip-reflection';
  // The ceiling receives more indirect light from the linear fixtures than
  // the outdoor-style hemisphere supplies to a downward-facing surface.
  const hallCeiling = ceilM.clone();
  hallCeiling.emissive.set('#c4bba8'); hallCeiling.emissiveIntensity=.54;
  hallCeiling.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 plasterPosition;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nplasterPosition = (modelMatrix * vec4(transformed,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 plasterPosition;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float runStart=plasterPosition.x<111.?22.:124.;
      float dx=max(0.,abs(mod(plasterPosition.x-runStart,4.4)-2.2)-.65);
      float dz=plasterPosition.z;
      totalEmissiveRadiance *= .77 + .76*exp(-.65*dx*dx-.7*dz*dz);`);
  };
  const doors=[];
  for (const [a,b] of bays) {
    const len=b-a, mid=(a+b)/2;
    floor(a,b,-wallZ,wallZ,0,hallFloor);
    ceil(a,b,-wallZ,wallZ,H,hallCeiling);
    for (const s of [-1,1]) {
      const z=s*wallZ, face=sideOffset=>z-s*sideOffset;
      const rot=s>0?Math.PI:0;
      // The display cabinets occupy shallow recesses in the wall. Give the
      // glass an actual back, sill and shelves visible between the mullions.
      const advising = isUacFrontage(a,b,s);
      const cases = advising ? [[UAC_FRONTAGE.left,UAC_FRONTAGE.right]] : a<100 ? [] : s<0 ? [[152,159],[206,215]] : [[206,215]];
      let start=a;
      for (const [left,right] of cases) {
        wallX(start,left,z,-s);
        if(advising) { buildUacFrontage(scene,{floor,ceil,wallX,add}); start=right; continue; }
        const width=right-left, center=(right+left)/2, museum=left<180;
        const breakerspace=s<0 && left===BREAKERSPACE_CASE[0] && right===BREAKERSPACE_CASE[1];
        if(breakerspace) {
          // Representative view through the existing corridor-facing glass.
          // MIT's 2024 Coffee Matters photograph shows maple instrument
          // benches, charcoal worktops, monitors and a slim gold rail:
          // https://dmse.mit.edu/news/coffee-fix-mit-students-decode-the-science-behind-the-perfect-cup/
          // This is visual depth behind a non-walkable boundary, not a survey.
          const depth=3.35;
          const maple=material('#ba9360',.63), counter=material('#35393b',.42);
          const labWall=material('#eeece3',.82), labFloor=material('#a8a6a0',.6);
          const rail=material('#b89a59',.32,.5);
          const labGlow=material('#f4f2e8',.53);
          labWall.emissive.set('#bdb8aa'); labWall.emissiveIntensity=.26;
          labGlow.emissive.set('#f9f1d9');labGlow.emissiveIntensity=.7;
          floor(left,right,Math.min(face(0),face(-depth)),Math.max(face(0),face(-depth)),.008,labFloor);
          ceil(left,right,Math.min(face(0),face(-depth)),Math.max(face(0),face(-depth)),H-.1,labWall);
          box(labWall,center,H/2,face(-depth),width,H,.10);
          for (const edge of [left,right]) box(labWall,edge,H/2,face(-depth/2),.1,H,depth);
          // Recessed upper cabinets and pale timber equipment bases.
          box(maple,center,.45,face(-2.75),width-.35,.86,.62);
          box(counter,center,.94,face(-2.75),width-.35,.075,.67);
          for(let i=0;i<12;i++) box(trim,left+.25+(i+.5)*(width-.5)/12,.45,face(-2.40),.012,.76,.015);
          for(const d of [1.05,2.5])box(labGlow,center,H-.42,face(-d),width-.72,.085,.095);
          for(const d of [.6,2.9])box(enamel,center,H-.27,face(-d),width-.18,.16,.19);
          const paint=(w,h,draw)=>{const [c,g]=cv(w,h);draw(g,w,h);return new THREE.MeshStandardMaterial({map:tex(c),roughness:.6});};
          const header=paint(1536,128,drawBreakerHeader);
          add(new THREE.PlaneGeometry(width-.42,.40),header,center,3.59,face(-.025),rot,0,false);
          const prompt=paint(1024,96,(g,w,h)=>{g.fillStyle='#243033';g.fillRect(0,0,w,h);g.fillStyle='#f2efdc';g.font='bold 42px Arial';g.textAlign='center';g.fillText('INTERACTIVE EXHIBIT  ·  ACTION / E',w/2,61,w-36);});
          add(new THREE.PlaneGeometry(width-.35,.23),prompt,center,.35,face(-.035),rot,0,false);
          for(const station of breakerStations(left,right)) {
            const x=station.x;
            box(maple,x,.49,face(-1.43),station.width,.94,.73);
            box(counter,x,.99,face(-1.43),station.width+.03,.075,.8);
            for(let j=-1;j<=1;j++) {
              box(trim,x+j*station.width/3,.49,face(-1.056),.014,.78,.018);
              box(aluminum,x+(j+.42)*station.width/3,.80,face(-1.043),.18,.018,.03);
            }
            // Monitor illustrations stay legible and original; not real
            // measurements. Three existing learning stations remain intact.
            const sx=x+.49;
            box(trim,sx,1.59,face(-1.77),.95,.68,.10);
            box(trim,sx,1.15,face(-1.77),.09,.24,.12);
            box(trim,sx,1.04,face(-1.77),.43,.045,.25);
            const screen=paint(640,384,(g,w,h)=>drawBreakerPanel(g,w,h,station));
            add(new THREE.PlaneGeometry(.88,.61),screen,sx,1.59,face(-1.714),rot,0,false);
            box(counter,sx,1.045,face(-1.26),.62,.033,.19);
            // Simplified silhouettes of the three real equipment types.
            const ex=x-.54,ez=face(-1.43);
            box(aluminum,ex,1.08,ez,.72,.11,.51);
            if(station.type==='fibres') {
              box(trim,ex-.14,1.49,ez,.20,.68,.25);
              box(enamel,ex,1.85,ez,.56,.24,.38);
              box(trim,ex+.13,1.57,ez,.17,.31,.17);
              box(aluminum,ex+.10,1.33,ez,.34,.06,.28);
            } else if(station.type==='lattice') {
              box(enamel,ex,1.58,ez,.68,.90,.51);
              box(trim,ex,1.62,face(-1.166),.52,.48,.039);
            } else {
              for(const k of [-1,1])box(aluminum,ex+k*.28,1.60,ez,.085,1.02,.21);
              box(trim,ex,2.13,ez,.70,.15,.32);
              box(aluminum,ex,1.66,ez,.085,.47,.08);
            }
          }
          // Continuous slim glazed partition and handrail across the view.
          box(rail,center,.94,face(-.085),width-.12,.045,.067);
          for(let i=0;i<=5;i++)box(rail,left+.06+i*(width-.12)/5,.83,face(-.11),.027,.23,.025);
          for (const height of [.12,H-.1])box(trim,center,height,face(-.012),width,.09,.075);
          for(let i=0;i<=5;i++)box(trim,left+i*width/5,H/2,face(-.012),.022,H,.035);
          add(new THREE.PlaneGeometry(width-.04,H-.24),glass,center,H/2,face(.006),rot,0,false).name='Breakerspace corridor glass';
          start=right;
          continue;
        }
        box(back,center,H/2,face(-.55),width,H,.05);
        for (const edge of [left,right]) box(enamel,edge,H/2,face(-.275),.08,H,.58);
        for (const height of [.13,H-.12]) box(trim,center,height,face(-.255),width,.24,.60);
        for(const height of [.71,1.39,2.08]) {
          box(caseShelf,center,height,face(-.28),width,.054,.45);
          const count=Math.floor(width/.46);
          for(let j=0;j<count;j++) {
            const x=left+(j+.5)*width/count, seed=x+height*34;
            const cover=bookCovers[Math.floor(hash1(seed)*bookCovers.length)];
            const h=.24+hash1(seed+1)*.14;
            const w=museum?.23:.29;
            const tilt=.17+hash1(seed+3)*.14;
            const angle=new THREE.Euler(-tilt,rot,0,'YXZ');
            const matrix=new THREE.Matrix4().makeRotationFromEuler(angle);
            instance(coverPlane,cover,matrix.scale(new THREE.Vector3(w,h,1)).setPosition(x,height+h/2+.024,face(-.23)));
            box(wood,x,height+.044,face(-.25),w+.016,.033,.12);
          }
        }
        for(const height of [.33,1.03,2.26,3.15]) box(trim,center,height,face(.016),width,.047,.042);
        for(let i=0;i<=5;i++) box(trim,left+i*width/5,H/2,face(.024),.043,H,.052);
        add(new THREE.PlaneGeometry(width-.1,H-.3),glass,center,H/2,face(.006),rot,0,false);
        start=right;
      }
      wallX(start,b,z,-s);
      // Original black display rails terminate cleanly at each glazed case.
      let cursor=a;
      for(const [edge,next] of [...cases,[b,b]]) {
        const w=edge-cursor,x=(cursor+edge)/2;
        for(const [y,h,mat] of [[.095,.19,plinth],[.81,.055,trim],[2.32,.079,trim],[3.54,.09,trim]]) {
          box(mat,x,y,face(.018),w,h,.042);
        }
        cursor=next;
      }
      const free = (x,half) => x-half>a+.1 && x+half<b-.1 && cases.every(([l,r])=>x+half<l-.12 || x-half>r+.12);
      for(let i=0,x=a+2.3+(s<0?.65:0);x<b-1;x+=6.9,i++) {
        if (free(x,.63)) {
          const building=SEGMENTS.find(([l,r])=>x>=l && x<r)[2];
          const num=building+'-'+(100+2*i+(s<0?1:0));
          doors.push({num,blind:i%3!==0,transform:new THREE.Matrix4().makeRotationY(rot).setPosition(x,1.085,face(.051))});
          for(const k of [-1,1]) box(trim,x+k*.53,1.79,face(.046),.083,3.58,.095);
          box(trim,x,2.21,face(.048),1.13,.09,.10);
          box(transom,x,2.88,face(.045),.982,1.23,.03);
          box(trim,x,3.51,face(.055),1.10,.08,.10);
          box(aluminum,x+.35*s,1.0,face(.096),.13,.023,.072);
        }
        const bx=x+3.18;
        const profile=boardProfile(i+Math.round(a)*3,s);
        const {width,height}=BOARD_PROFILES[profile];
        if (free(bx,width/2+.06)) {
          // Existing free-wall bay, with naturally varied panel proportions.
          // Never overlap a door or an exhibit case.
          box(trim,bx,1.56,face(.050),width+.09,height+.09,.086);
          instance(boardG,notices[profile],new THREE.Matrix4().makeRotationY(rot)
            .scale(new THREE.Vector3(width,height,1)).setPosition(bx,1.56,face(.097)));
        }
      }
    }
    // Feed pipes run on the north edge and turn across the ceiling at the
    // beams. Pendants hang below them along the corridor axis.
    for (const [z,r] of [[-1.59,.041],[-1.46,.024],[-1.36,.019],[1.65,.024]]) {
      put(pipe,conduit,mid,H-.18,z,r,len,r,Math.PI/2);
    }
    for(let x=a+lampSpacing/2;x<b-.65;x+=lampSpacing) {
      box(enamel,x-1.53,H-.115,0,.24,.23,W);
      box(conduit,x-1.1,H-.155,0,.036,.033,W-.28);
      for(const k of [-1,1]) box(conduit,x+.46*k,H-.27,0,.012,.50,.012);
      box(trim,x,3.44,0,1.40,.068,.081);
      box(lightM,x,3.393,0,1.35,.042,.069);
    }
  }
  for(const [geo,materials] of batches) for (const [mat,matrices] of materials) {
    const mesh=new THREE.InstancedMesh(geo,mat,matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.receiveShadow=true; mesh.computeBoundingSphere(); scene.add(mesh);
  }
  // Keep room numbers individually legible while drawing all office doors
  // with one texture and one mesh. UVs leave a gutter around each door.
  const columns=8, rows=THREE.MathUtils.ceilPowerOfTwo(Math.ceil(doors.length/columns));
  const [atlas,ctx]=cv(columns*128,rows*256);
  ctx.fillStyle='#363735'; ctx.fillRect(0,0,atlas.width,atlas.height);
  const faces=doors.map(({num,blind,transform},i)=>{
    const x=(i%columns)*128+2,y=Math.floor(i/columns)*256+2;
    ctx.drawImage(doorTex(num,blind),x,y,124,252);
    const part=doorG.clone().applyMatrix4(transform),uv=part.attributes.uv;
    for(let v=0;v<uv.count;v++)uv.setXY(v,(x+uv.getX(v)*124)/atlas.width,1-(y+(1-uv.getY(v))*252)/atlas.height);
    return part;
  });
  const doorMat=new THREE.MeshStandardMaterial({map:tex(atlas),roughness:.53});
  add(mergeGeometries(faces),doorMat,0,0,0,0,0,false);
  return doors.length;
}

export class Corridor {
  constructor(renderer) {
    const scene = new THREE.Scene(); this.scene = scene;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color('#d9d3c4');
    scene.fog = new THREE.Fog('#e6dfcf', 60, 260);
    this.hemi = new THREE.HemisphereLight(0xfff8ec, 0x8a7e66, 1.35); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffa456, 0); this.sun.position.set(-60, 9, 0); this.sun.target.position.set(200, 0, 0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 1024);
    updateCorridorShadow(this.sun.shadow, 0);
    Object.assign(this.sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 320 }); this.sun.shadow.camera.updateProjectionMatrix();
    scene.add(this.sun, this.sun.target);
    const floorM = new THREE.MeshStandardMaterial({ map: tex(terrazzo(), [1, 1]), roughness: 0.28, metalness: 0.0, envMapIntensity: 0.9 });
    const wallT = tex(wallTex()); const wallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.85 });
    const ceilM = new THREE.MeshStandardMaterial({ map: tex(ceilingTex()), roughness: 0.9 });
    const ashlarM = new THREE.MeshStandardMaterial({ map: tex(ashlarTex()), roughness: 0.75 });
    this.lightM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 2.4 });
    this.windowM = new THREE.MeshBasicMaterial({ color: 0xcfe0ee });
    const add = (geo, mat, x, y, z, ry = 0, rx = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; m.castShadow = shadow; scene.add(m); return m; };
    const floor = (x0, x1, z0, z1, y = 0, mat = floorM) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 4, uv.getY(i) * (z1 - z0) / 4); add(g, mat, (x0 + x1) / 2, y, (z0 + z1) / 2, 0, 0, false); };
    const ceil = (x0, x1, z0, z1, y, mat = ceilM) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 1.2, uv.getY(i) * (z1 - z0) / 1.2); add(g, mat, (x0 + x1) / 2, y, (z0 + z1) / 2, 0, 0, false); };
    // wall segment along x at z, facing +z (dir=1) or -z (dir=-1)
    const wallX = (x0, x1, z, dir, h = H, mat = h > H + 0.1 ? ashlarM : wallM) => { if (x1 - x0 < 0.05) return; const g = new THREE.PlaneGeometry(x1 - x0, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 3.9, uv.getY(i) * h / 3.9); add(g, mat, (x0 + x1) / 2, h / 2, z, dir > 0 ? 0 : Math.PI, 0, false); };
    const wallZ = (z0, z1, x, dir, h = H, mat = h > H + 0.1 ? ashlarM : wallM) => { if (z1 - z0 < 0.05) return; const g = new THREE.PlaneGeometry(z1 - z0, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (z1 - z0) / 3.9, uv.getY(i) * h / 3.9); add(g, mat, x, h / 2, (z0 + z1) / 2, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0, false); };
    const doorN = buildHallways(scene, {floor,ceil,wallX,add,floorM,ceilM,lightM:this.lightM});
    const westDoorX = -12;
    this.windows = new CorridorWindows();
    buildLobbies(scene, { floor, ceil, wallX, wallZ, add, windowM: this.windowM, windows: this.windows, lightM: this.lightM, W, H });
    // Compact two-sided in-game wayfinding; one atlas and one mesh. These
    // panels are navigation aids, not models of surveyed MIT sign fixtures.
    const signFaces=corridorSignFaces(), signCanvas=document.createElement('canvas');
    drawCorridorSignAtlas(signCanvas,signCanvas.getContext('2d'),signFaces);
    const signMat=new THREE.MeshBasicMaterial({map:tex(signCanvas),color:'#f5f3e9'});
    const signGeometries=signFaces.flatMap(face=>{
      const g=new THREE.PlaneGeometry(SIGN_WIDTH,SIGN_HEIGHT);
      g.rotateY(face.rotation); g.translate(face.x,face.y,0);
      const uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,...signAtlasUV(face,uv.getX(i),uv.getY(i)));
      // Slim brackets extend to the modeled 3.9m ceiling, so the
      // suspended panels never look like floating signs.
      const brackets=[-.96,.96].map(z=>{
        const p=new THREE.PlaneGeometry(.055,.55);
        p.rotateY(face.rotation);p.translate(face.x,3.625,z);
        const uv=p.attributes.uv;
        for(let i=0;i<uv.count;i++)uv.setXY(i,.001,.001);
        return p;
      });
      return [g,...brackets];
    });
    const wayfinding=add(mergeGeometries(signGeometries),signMat,0,0,0,0,0,false);
    wayfinding.name='Infinite Corridor wayfinding';
    signGeometries.forEach(g=>g.dispose());
    // east end doors
    const E = CORRIDOR_LEN;
    floor(E - 6, E + 4, -5, 5); ceil(E - 6, E + 4, -5, 5, 6);
    wallX(E - 6, E + 4, -5, 1, 6); wallX(E - 6, E + 4, 5, -1, 6);
    wallZ(-5, -W / 2, E - 6, 1, 6); wallZ(W / 2, 5, E - 6, 1, 6);
    add(new THREE.PlaneGeometry(W,6-H),ashlarM,E-6,(6+H)/2,0,Math.PI/2,0,false);
    const eastX=E+4, edge=1.95, lintel=3.36;
    wallZ(-5,-edge,eastX,-1,6); wallZ(edge,5,eastX,-1,6);
    add(new THREE.PlaneGeometry(edge*2,6-lintel),ashlarM,eastX,(6+lintel)/2,0,-Math.PI/2,0,false);
    const entryFrame=new THREE.MeshStandardMaterial({color:'#3b3f3e',roughness:.46,metalness:.25});
    const brushed=new THREE.MeshStandardMaterial({color:'#bdc2bf',roughness:.32,metalness:.6});
    const bar=(z,y,w,h,depth=.085,mat=entryFrame,offset=0)=>add(new THREE.BoxGeometry(depth,h,w),mat,eastX-.035-offset,y,z);
    for(const z of [-edge,-1.03,0,1.03,edge])bar(z,lintel/2,.072,lintel);
    for(const y of [.05,2.25,lintel])bar(0,y,edge*2,.085);
    for(const side of [-1,1]){
      bar(side*1.48,.49,.86,.065); bar(side*.515,.19,.98,.31,.072);
      bar(side*.515,1.02,.98,.088);
      bar(side*.515,1.04,.81,.043,.045,brushed,.09);
      for(const handle of [-.32,.32])bar(side*.515+handle,1.04,.045,.052,.106,brushed,.063);
    }
    const glass=new THREE.MeshStandardMaterial({color:'#b7c7c3',transparent:true,opacity:.13,metalness:.23,roughness:.13,depthWrite:false});
    this.eastWin=add(new THREE.PlaneGeometry(edge*2,lintel),glass,eastX,lintel/2,0,-Math.PI/2,0,false);
    // The exterior still is captured from this game's actual Building 8 exit.
    // Set it back from the glass so moving across a door reveals the courtyard.
    const court= new THREE.TextureLoader().load(new URL('../assets/east-court.jpg', import.meta.url).href);
    court.colorSpace=THREE.SRGBColorSpace;
    this.eastCourtM=new THREE.MeshBasicMaterial({map:court,color:'#dfe9f2',fog:false});
    add(new THREE.PlaneGeometry(56,35),this.eastCourtM,eastX+20,1.65,0,-Math.PI/2,0,false);
    // the sun itself, seen through the Lobby 7 doors during MIThenge
    this.sunDiscM = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, depthWrite: false });
    this.sunDisc = add(new THREE.CircleGeometry(.95, 40), this.sunDiscM, westDoorX + 0.06, 1.9, 0, Math.PI / 2, 0, false);
    const haloC = document.createElement('canvas'); haloC.width = haloC.height = 256; { const hg = haloC.getContext('2d'); const rg = hg.createRadialGradient(128, 128, 0, 128, 128, 128); rg.addColorStop(0, 'rgba(255,200,120,1)'); rg.addColorStop(0.25, 'rgba(255,150,70,0.55)'); rg.addColorStop(1, 'rgba(255,120,50,0)'); hg.fillStyle = rg; hg.fillRect(0, 0, 256, 256); }
    this.haloM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(haloC), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.halo = add(new THREE.PlaneGeometry(6, 6), this.haloM, westDoorX + 0.5, 2.2, 0, Math.PI / 2, 0, false);
    // sun shafts for MIThenge
    const shaftC = document.createElement('canvas'); shaftC.width = 64; shaftC.height = 4; const sg = shaftC.getContext('2d'); const gr = sg.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,190,110,0.5)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 64, 4);
    this.shaftM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shaftC), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    for (const y of [0.6, 1.5, 2.6]) add(new THREE.PlaneGeometry(CORRIDOR_LEN + 20, 2.4), this.shaftM, CORRIDOR_LEN / 2 - 10, y, 0, 0, Math.PI / 2, false);
    for (const z of [-0.9, 0.9]) add(new THREE.PlaneGeometry(CORRIDOR_LEN + 20, 3.2), this.shaftM, CORRIDOR_LEN / 2 - 10, 1.8, z, 0, 0, false);
    this.fogBase = new THREE.Color('#e6dfcf');
    // students walking the corridor
    this.npcs = [];
    for (let i = 0; i < 26; i++) {
      const p = buildPerson(randomLook(500 + i)); scene.add(p.root);
      this.npcs.push({ p, x: hash1(i * 3.3) * CORRIDOR_LEN, z: (hash1(i * 7.1) - 0.5) * 2.2, dir: hash1(i) < 0.5 ? 1 : -1, v: 1.2 + hash1(i * 2.2) * 0.6, name: ['Maya', 'Arjun', 'Sofia', 'Wei', 'Jordan', 'Priya', 'Mateo', 'Hana', 'Kofi', 'Elena', 'Sam', 'Yuki', 'Omar'][i % 13], course: ['6-3', '18', '2', '8', '20', '15', '10', '6-4'][i % 8] });
    }
    this.mithenge = 0; this.doors = doorN;
  }
  inside(x, z, pad = 0) { return RECTS.some(([x0, x1, z0, z1]) => x >= x0 + pad && x <= x1 - pad && z >= z0 + pad && z <= z1 - pad); }
  // physics interface shared with World
  groundAt(x, z, y = 0) { return x < 22 ? lobbyFixtureTop(x, y, z) : 0; }
  typeAt() { return 0; }
  isWater() { return false; }
  solidAt(x, y, z) { if (y < 0) return true; if (!this.inside(x, z, 0.15)) return true; const roomH = x < 22 && x > -12 && Math.abs(z) > W / 2 ? 21 : x >= 98 && x <= 124 ? memorialCeiling(x,z) : x < 22 ? 21 : H; return y > roomH - 0.2 || (x < 22 && lobbyFixtureAt(x, y, z)) ? true : null; }
  collide(p, y, r, height = 1.75, prev) {
    if (this.inside(p.x, p.z, r)) {
      const column = p.x < 22 && lobbyFixtureAt(p.x, y, p.z, height, r);
      if (!column) return null;
      p.x = column.x; p.z = column.z;
      return column;
    }
    const px = prev ? prev.x : p.x, pz = prev ? prev.z : p.z;
    // slide along walls: try moving in x only, then z only
    if (this.inside(p.x, pz, r)) { const nz = Math.sign(pz - p.z) || 1; p.z = pz; return { nx: 0, nz, top: 99 }; }
    if (this.inside(px, p.z, r)) { const nx = Math.sign(px - p.x) || 1; p.x = px; return { nx, nz: 0, top: 99 }; }
    p.x = px; p.z = pz; return { nx: 1, nz: 0, top: 99 };
  }
  where(x) { const s = SEGMENTS.find(([a, b]) => x >= a && x < b); return s ? s[2] : '7'; }
  update(dt, t, player, sun) {
    // MIThenge: the setting sun lines up with the corridor axis (WSW, about 245 degrees)
    const {intensity:k,y,z}=hengeLight(sun);
    // Shift the visual disc's zero to the schematic floor sightline; real
    // third-floor altitude is tested by hengeLight, not this geometry.
    this.sunDisc.position.y=y; this.sunDisc.position.z=z;
    this.halo.position.y=y; this.halo.position.z=z;
    this.mithenge = k;
    this.sun.intensity = k * 7;
    // No direct light outside MIThenge; retain the initialized map but skip
    // shadow draws until a positive-intensity frame needs current caster positions.
    updateCorridorShadow(this.sun.shadow, this.sun.intensity);
    this.shaftM.opacity = k * 0.55;
    this.sunDiscM.opacity = k; this.sunDiscM.color.setRGB(9, 5.2, 2.2);
    this.haloM.opacity = k;
    this.scene.fog.color.copy(this.fogBase).lerp(new THREE.Color('#e7965a'), k);
    this.scene.fog.near = 60 - k * 45; this.scene.fog.far = 260 - k * 120;
    this.hemi.color.set('#fff8ec').lerp(new THREE.Color('#ffc58c'), k * 0.7);
    this.lightM.emissiveIntensity = 2.4 - k * 1.2;
    const day = Math.max(0, Math.min(1, (sun.elev + 4) / 12));
    const sky = new THREE.Color('#1b2236').lerp(new THREE.Color('#dfe9f2'), day);
    if (k > 0) sky.lerp(new THREE.Color('#ffb874'), k);
    this.windowM.color.copy(sky).multiplyScalar(1.4 + k * 2.5);
    this.eastCourtM.color.copy(sky).multiplyScalar(1.48);
    this.hemi.intensity = 1.0 + day * 0.4;
    for (const n of this.npcs) {
      if (n.talkT > 0) n.talkT -= dt;
      n.x += n.v * n.dir * dt;
      if (n.x > CORRIDOR_LEN - 1 || n.x < 1) n.dir *= -1;
      const dp = Math.hypot(n.x - player.x, n.z - player.z);
      if (dp < 0.9) n.z += (n.z > player.z ? 1 : -1) * dt * 1.5;
      n.z = Math.max(-1.4, Math.min(1.4, n.z));
      n.p.root.position.set(n.x, 0, n.z); n.p.root.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      animatePerson(n.p, dt, { speed: n.v, mode: 'walk' });
    }
  }
}
