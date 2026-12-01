import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1, offsetRing } from './world.js';
import { campusBrickMaterial, exposedFaces } from './west-campus-buildings.js';

export const COGENERATION_AUDIT_REFS = ['42', '42C', '43'];

const C = (hex) => new THREE.Color(hex);
const silver = C('#b0b5b8'), seam = C('#90989b'), orange = C('#c4502c'), black = C('#343635');
const concrete = C('#aaa9a0'), roof = C('#acaba3'), mullion = C('#a7b1ad');
const glass = C('#52716c'), cream = C('#c9c8b9');

const point = (f, u, y, d = 0) => [f.x + u * f.tx + d * f.nx, y, f.z + u * f.tz + d * f.nz];

function panel(acc, f, a, b, low, high, depth, color) {
  a = Math.max(a, f.lo);
  b = Math.min(b, f.hi);
  low = Math.max(low, f.low);
  high = Math.min(high, f.high);
  if (b - a < .006 || high - low < .007) return;
  for (const [u, y] of [[a,low],[b,low],[b,high],[a,low],[b,high],[a,high]]) {
    acc.v(...point(f, u, y, depth), f.nx, 0, f.nz, color, f.offset + u, y);
  }
}

function block(acc, f, u0, u1, low, high, depth, thickness, color) {
  u0 = Math.max(u0, f.lo);
  u1 = Math.min(u1, f.hi);
  low = Math.max(low, f.low);
  high = Math.min(high, f.high);
  if (u1-u0 < .009 || high-low < .009) return;
  addBox(acc, ...point(f, (u0+u1)/2, (low+high)/2, depth), u1-u0, high-low, thickness, Math.atan2(-f.tz,f.tx), color);
}

function panes(s, f, a, b, low, high, cols, rows, tint = glass, ribbon = false) {
  const side = .11, vertical = .10;
  if (ribbon) {
    const nominalWidth = (b-a)/cols, nominalHeight = (high-low)/rows;
    a = Math.max(a, f.lo + side); b = Math.min(b, f.hi - side);
    low = Math.max(low, f.low + vertical); high = Math.min(high, f.high - vertical);
    if (b-a < .58 || high-low < .48) return;
    cols = Math.max(1, Math.round((b-a)/nominalWidth));
    rows = Math.max(1, Math.round((high-low)/nominalHeight));
  } else if (a < f.lo + side || b > f.hi - side || low < f.low + vertical || high > f.high - vertical) return;
  const depth = .036, frame = .038, gasket = .027;
  const w = (b-a)/cols, h = (high-low)/rows;
  if (w < .078 || h < .078) return;
  panel(s.trim,f,a-frame,b+frame,low-frame,low,depth,mullion);
  panel(s.trim,f,a-frame,b+frame,high,high+frame,depth,mullion);
  panel(s.trim,f,a-frame,a,low,high,depth,mullion);
  panel(s.trim,f,b,b+frame,low,high,depth,mullion);
  const outline = [[a-frame,low-frame],[b+frame,low-frame],[b+frame,high+frame],[a-frame,high+frame]];
  for(let i=0;i<outline.length;i++) {
    const first=outline[i], next=outline[(i+1)%outline.length];
    s.trim.quad(point(f,...first,depth),point(f,...first,-.050),point(f,...next,-.050),point(f,...next,depth),mullion);
  }
  for(let i=0;i<=cols;i++) {
    const u=a+i*w;
    panel(s.trim,f,Math.max(a,u-gasket),Math.min(b,u+gasket),low,high,depth,black);
  }
  for(let i=0;i<cols;i++) for(let j=0;j<rows;j++) {
    const start=a+i*w+gasket, end=a+(i+1)*w-gasket, floor=low+j*h;
    panel(s.trim,f,start,end,floor,floor+gasket,depth,black);
    panel(s.trim,f,start,end,floor+h-gasket,floor+h,depth,black);
    const q = hash1(f.offset*2.61+i*21.8+j*53.4+a*11.1+low*3.29);
    const color = tint.clone().multiplyScalar(.80+q*.39);
    if(j===rows-1) color.lerp(C('#879fa5'),.19);
    panel(s.glass,f,start,end,floor+gasket,floor+h-gasket,depth,color);
  }
}

function panelCourses(s, f, a, b, low, high, options = {}) {
  const { depth = .014, thickness = .06, base = silver, panelHeight = 1.20, panelWidth = 3.15, accents = false } = options;
  const rows = Math.max(1, Math.round((high-low)/panelHeight));
  const columns = Math.max(1,Math.round((b-a)/panelWidth));
  const dy = (high-low)/rows, du = (b-a)/columns;
  const end = depth+thickness/2;
  block(s.trim,f,a,b,low,high,depth,thickness,base);
  for(let j=1;j<rows;j++) panel(s.trim,f,a,b,low+j*dy-.031,low+j*dy+.030,end+.017,seam);
  for(let i=1;i<columns;i++) {
    const u=a+i*du;
    panel(s.trim,f,u-.027,u+.028,low,high,end+.017,seam);
    if(accents && i%3===0) {
      block(s.trim,f,u-.112,u+.112,low+.025,high-.025,end+.072,.16,orange);
      panel(s.trim,f,u-.051,u+.038,low+.032,high-.028,end+.154,C('#e2743d'));
    }
  }
}

function screen(s, f, low, high, base = C('#848e8e'), pitch = .33) {
  panel(s.trim,f,.02,f.L-.02,low,high,.019,base);
  for(let u=Math.floor(f.lo/pitch)*pitch;u<f.hi;u+=pitch) {
    block(s.trim,f,u,u+.071,low,high,.066,.11,base.clone().multiplyScalar(1.09));
  }
}

function oldPlant(s, f, src) {
  const h = f.part.top;
  const nx = f.nx, nz = f.nz;
  const midX = f.x + f.tx*f.L/2;
  const outsideVassar = nx*.55+nz*.83 > .91;
  const c = src.c;
  if(c === '#c7705e') {
    panelCourses(s,f,0,f.L,0,h,{base:C('#a84d3c'),panelHeight:2.06,panelWidth:1.43,depth:.024});
    return;
  }
  if(src.mat === 'glass') {
    panes(s,f,.04,f.L-.04,.17,h-.18,Math.max(1,Math.round(f.L/1.45)),Math.max(1,Math.round(h/1.88)),C('#48716a'),true);
    return;
  }
  if(src.mat === 'metal' || f.part.base >= 14.9) {
    const dark = c === '#656065';
    panelCourses(s,f,0,f.L,f.part.base,h,{base:dark?C('#5e6664'):C('#acb2ae'),panelHeight:1.34,panelWidth:2.19});
    if(h-f.part.base>5.0 && f.L>5.1) {
      const start = Math.max(.28,f.L*.18), end = f.L*.82;
      panel(s.trim,f,start,end,h-2.28,h-1.41,.064,C('#4e5653'));
      for(let y=h-2.14;y<h-1.42;y+=.16) panel(s.trim,f,start,end,y,y+.024,.069,C('#7d8279'));
    }
    return;
  }
  const tone = C(midX < -102 ? '#946045' : '#89745c');
  panel(s.brick,f,0,f.L,0,h,0.001,tone);
  panel(s.trim,f,0,f.L,0,.47,.022,concrete);
  const isLandmarkBay = midX > -137 && midX < -127 && f.L > 28 && outsideVassar;
  if (isLandmarkBay) return;
  const glassHall = outsideVassar && midX > -97 && f.L >= 12
    || nx > .79 && midX > -70 && f.L > 6;
  if(glassHall) {
    panes(s,f,.29,f.L-.29,.28,Math.min(h-.42,14.7),Math.max(1,Math.round((f.L-.6)/1.62)),7,C('#456e67'),true);
    block(s.trim,f,0,f.L,.09,.22,.092,.16,C('#7c8075'));
    return;
  }
  if (f.L<3.0) return;
  const count=Math.max(1,Math.round(f.L/4.25)), w=f.L/count;
  for(let i=0;i<count;i++) {
    const a=i*w+.42,b=(i+1)*w-.42;
    panes(s,f,a,b,2.04,5.5,3,3,C('#454e4d'));
    if(h>10.8) panes(s,f,a,b,h-6.64,h-2.25,3,4,C('#4f6260'));
  }
  block(s.trim,f,0,f.L,h-.35,h,.064,.16,concrete);
}

function albanyPlant(s,f,src) {
  const base = f.part.base, top = f.part.top;
  if(src.mat==='glass') {
    panes(s,f,.05,f.L-.05,base+.32,top-.23,Math.max(1,Math.round(f.L/1.59)),4,C('#4d716a'),true);
    block(s.trim,f,0,f.L,base,base+.26,.041,.16,black);
    return;
  }
  if(base>=22.7) {
    if(src.c === '#a97d6e') panelCourses(s,f,0,f.L,base,top,{base:C('#8c756a'),panelWidth:2.20});
    else screen(s,f,base,top,C('#8d999a'),.27);
    return;
  }
  const isFullShell = src.p[0]===-147.2 && src.p.length===22 && base===0;
  if(!isFullShell) {
    const south = f.nz > .76;
    panelCourses(s,f,0,f.L,base,top,{base:south?C('#777c79'):silver,depth:.045,thickness:.15,panelWidth:2.68});
    return;
  }
  const alongAlbany = f.nx * -.55 + f.nz * -.84 > .93 && f.L > 22;
  const side = f.nx < -.74 || f.nx > .74;
  panel(s.trim,f,0,f.L,0,top-.01,.008,C('#4a4540'));
  if(alongAlbany) {
    // The north elevation has lower glazed strips and deep horizontal joints
    // between the three stacked metal cowls, with different joint offsets.
    const layout = [[4.21,8.61,.29],[9.08,14.91,.44],[15.33,top,.62]];
    for(const [i,[low,high,dep]] of layout.entries()) {
      const lo = i===0?7.1:i===1?6.25:0;
      const hi = i===0?f.L-11.2:f.L;
      panelCourses(s,f,lo,hi,low,high,{depth:dep,thickness:dep*1.55,panelHeight:1.39,panelWidth:3.38,accents:true});
    }
    panes(s,f,.12,6.95,.32,8.69,5,5,C('#56746d'),true);
    panes(s,f,.12,6.10,8.83,14.85,5,3,C('#56746d'),true);
    panes(s,f,7.5,f.L-1.04,.32,3.72,Math.max(1,Math.round((f.L-8.54)/1.54)),2,C('#527470'),true);
    panes(s,f,f.L-11.06,f.L-.04,4.25,8.61,8,3,C('#52716c'),true);
    block(s.trim,f,0,f.L,.08,.28,.05,.12,C('#727267'));
    if (f.high >= top-.02) {
      const screen = { ...f, lo: 0, hi: f.L, low: top-.05, high: top+1.63 };
      block(s.trim,screen,2.6,f.L-2.6,top-.05,top+1.33,-.56,.12,C('#849498'));
      for(let u=3.10;u<f.L-3.10;u+=.24) {
        const rise = 1.61 * Math.min(1,(u-2.5)/2.4,(f.L-u-2.5)/2.4);
        block(s.trim,screen,u,u+.073,top-.05,top+rise,-.48,.18,C('#a3adaa'));
      }
    }
    return;
  }
  if (side) {
    const cowlStart = Math.min(6.18,f.L*.43);
    panes(s,f,.20,cowlStart-.14,.34,Math.min(14.74,top-.65),Math.max(1,Math.round(cowlStart/1.31)),6,C('#426568'),true);
    for(const [low,high,depth] of [[4.28,8.57,.24],[9.11,14.97,.39],[15.42,top,.55]]) {
      panelCourses(s,f,cowlStart,f.L,low,high,{depth,thickness:depth*1.40,panelHeight:1.32,panelWidth:2.64});
    }
  } else {
    panelCourses(s,f,0,f.L,4.4,top,{base:C('#8d9391'),depth:.038,panelHeight:1.28,panelWidth:2.99});
    if(f.L>8.0) panes(s,f,1.12,f.L-1.12,.42,3.42,Math.max(1,Math.round(f.L/1.50)),2,glass,true);
  }
}

function industrialFrame(s,f,src) {
  const H=f.part.top;
  if(src.mat==='metal') {
    panelCourses(s,f,0,f.L,0,H,{base:C('#575f5e'),panelWidth:2.78,panelHeight:1.3});
    return;
  }
  panel(s.brick,f,0,f.L,0,H,.003,C('#945a46'));
  panel(s.trim,f,0,f.L,0,0.43,.036,concrete);
  const rows = [[1.0,4.15],[5.55,8.82]];
  const columns = Math.max(1,Math.round(f.L/4.18));
  const w = f.L/columns;
  for(const [a,b] of rows) {
    for(let i=0;i<columns;i++) panes(s,f,i*w+w*.23,(i+1)*w-w*.23,a,b,4,5,C('#4d5958'));
  }
  for(let i=0;i<=columns;i++){
    const x=i*w;
    block(s.trim,f,x-.215,x+.215,.14,H,.071,.24,cream);
  }
  for(const [a,b] of [[.11,.44],[4.60,5.06],[H-.51,H]]) block(s.trim,f,0,f.L,a,b,.087,.23,cream);
}

function mesh(group,acc,name,options={},material=null) {
  if(acc.empty) return;
  const m = new THREE.Mesh(acc.geometry(),material??new THREE.MeshStandardMaterial({vertexColors:true,...options}));
  m.name=name;
  m.castShadow = name!=='Plant curtain glazing';
  m.receiveShadow = true;
  group.add(m);
}

function rooftopStacks(group,world) {
  if(!world.byRef.has('42C')) return;
  const shell = new THREE.MeshStandardMaterial({color:C('#dfdfd5'),roughness:.52,metalness:.23});
  const lip = new THREE.MeshStandardMaterial({color:C('#768080'),roughness:.57,metalness:.31});
  const interior = new THREE.MeshStandardMaterial({color:C('#373c3d'),roughness:.89});
  // Ortho centers and photograph-scaled rise for the two visible Albany Street stacks.
  for(const [x,z,base,top,r] of [[-112.35,-219.54,29.7,42.45,1.04],[-110.15,-221.07,29.7,42.45,1.04]]) {
    const add = (rb,rt,y,h,mat,name)=>{
      const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,30,1,false),mat);
      m.position.set(x,y,z); m.castShadow=m.receiveShadow=true; m.name=name; group.add(m);
    };
    add(r,r,(base+top)/2,top-base,shell,'Albany plant stack');
    for(let y=base+1.39;y<top-.6;y+=2.84) add(r+.037,r+.037,y,.060,lip,'Stack collar');
    add(r+.061,r+.06,top+.07,.16,shell,'Stack lip');
    add(r-.105,r-.105,top+.151,.026,interior,'Stack interior');
  }
}

export function buildCogenerationAudit(world) {
  const group=new THREE.Group();
  group.name='Buildings 42, 42C, and 43 reconstructed plant exteriors';
  world.group.add(group);
  const s={brick:new Acc(true),trim:new Acc(),glass:new Acc(),roof:new Acc(true,world.groundTex?.roof?.size??8)};
  for(const ref of COGENERATION_AUDIT_REFS) {
    const parts=world.byRef.get(ref)?.parts.filter(p=>p.i>=0&&p!==world.cogenStack)??[];
    for(const face of exposedFaces(world,parts,ref)){
      const src=world.data.B[face.part.i];
      if(ref==='42C') albanyPlant(s,face,src);
      else if(ref==='43') industrialFrame(s,face,src);
      else oldPlant(s,face,src);
    }
    for(const part of parts) {
      const src=world.data.B[part.i];
      if (ref==='42' && part.ring.length >= 32 && part.area < 4.5 && part.top < 20) {
        const top = part.top + .74;
        addWalls(s.trim,part.ring,part.top,top,C('#a8aaa2'),1);
        addFlatPoly(s.roof,part.ring,null,top,concrete);
        addFlatPoly(s.roof,offsetRing(part.ring,-.14),null,top+.017,black);
        continue;
      }
      const skin=src.mat==='brick'?s.brick:s.trim;
      const neutral=src.mat==='brick'?C('#88614d'):ref==='42C'?C('#777b78'):concrete;
      addWalls(skin,offsetRing(part.ring,-.025),part.base,part.wallTop,neutral,1,0,1,1);
      addFlatPoly(s.roof,part.ring,part.holes,part.top,src.c==='#656065'?C('#646968'):roof);
      if(part.base>.5) addFlatPoly(s.roof,part.ring,part.holes,part.base,black,false);
    }
  }
  mesh(group,s.brick,'Utility buildings brick infill',{},campusBrickMaterial());
  mesh(group,s.trim,'Metal cowls, louvers, and concrete frame',{roughness:.77,metalness:.12});
  mesh(group,s.glass,'Plant curtain glazing',{roughness:.35,metalness:.23});
  mesh(group,s.roof,'Utility buildings roof decks',{roughness:.9,map:world.groundTex?.roof?.map??null});
  rooftopStacks(group,world);
  return group;
}
