import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, hash1, pip } from './world.js';
import { atriumLiftNear, atriumExitNear } from './bcs-atrium-navigation.mjs';
import { BRAIN_VIEW, brainNodes } from './bcs-anamorph.mjs';
import { textTexture } from './textures.js';
import { drawAtriumMap, atriumMapLevel, atriumMapHeading } from './bcs-atrium-map.mjs';

// The third-floor gathering space spans the tracks. Work in metres aligned
// with the lab wings. The glazing and truss seats use the surveyed roof in
// campus coordinates, so the view from above and below uses the same opening.
export const atriumLevel = 10.5;
const height = 35.28 - atriumLevel;
const theta = .584, c = Math.cos(theta), s = Math.sin(theta);
const plan = (x, z) => [37 + c*x + s*z, -293 - s*x + c*z];
const local = ([x,y,z]) => [c*(x-37) - s*(z+293), y-atriumLevel, s*(x-37) + c*(z+293)];
const rect = (l,r,b,f) => [...plan(l,b), ...plan(r,b), ...plan(r,f), ...plan(l,f)];
const room = rect(-17, 17, -13, 12);
const color = x => new THREE.Color(x);
const white = '#f3f2ef', gold = '#ffb851', silver = '#afb9ba', dark = '#435055';
const gallery = 4.95;

function destination(x, z, y, yaw, pitch) {
  const [wx,wz] = plan(x,z);
  return { x:wx, z:wz, level:atriumLevel+y, heading:theta+yaw, pitch };
}
function access() {
  const hall = destination(2, 6.6, 0, Math.PI+.28, -.18);
  const lookout = destination(-9, -8.95, gallery, .63, .13);
  const lobby = destination(-9, -8.95, 0, .44, .02);
  return {
    room,
    guideTarget:'lift',
    contains(p) {
      return p.y >= atriumLevel-.08 && p.y < 35.28 && pip(p.x,p.z,room);
    },
    location(p) {
      return atriumMapLevel(p.y-atriumLevel)===4 ? 'Atrium gallery · Floor 4' : 'Atrium · Floor 3';
    },
    drawMinimap(g,w,h,p) {
      const [x,y,z]=local([p.x,p.y,p.z]);
      drawAtriumMap(g,w,h,{x,y,z,heading:atriumMapHeading(p.heading,theta),guideTarget:this.guideTarget});
    },
    interaction(p) {
      const door = this.entrance;
      if (door && Math.abs(p.y-door.level)<.7 && Math.hypot(p.x-door.x,p.z-door.z)<3.35)
        return { text:'Enter the Building 46 atrium', to:hall, guideTarget:'lift', title:'Building 46 · Atrium', hint:'Follow the minimap’s dashed line to the lift. E at the lift takes you to Floor 4.' };
      if (!this.contains(p)) return;
      const [x,y,z] = local([p.x,p.y,p.z]);
      if (atriumExitNear(x,y,z))
        return { text:'Exit to Vassar Street', to:door, guideTarget:'lift', title:'Vassar Street', hint:'Picower Institute entrance' };
      if (atriumLiftNear(x,y,z)) {
        if (y < 1) return { text:'Take the elevator to Floor 4', to:lookout, guideTarget:'lift', title:'Atrium gallery', hint:'Press E in the lift lobby to return to Floor 3.' };
        if (Math.abs(y-gallery)<1) return { text:'Return to Floor 3', to:lobby, guideTarget:'exit', title:'Atrium', hint:'The green exit marker is toward Vassar Street.' };
      }
    },

  };
}
// Indirect light is stronger near the high glass. Project the roof grid
// along the current sun direction to keep the moving patch of direct light
// confined to the opening, including at low graphics settings.
function atriumMaterial(light) {
  const material = new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    shader.uniforms.atriumSun = { value: light };
    const vary = 'varying vec3 hallPoint, hallNormal;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n hallPoint = position; hallNormal = normal;');
    shader.fragmentShader = vary + 'uniform vec4 atriumSun;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 h = hallPoint;
      vec3 N = normalize(hallNormal);
      float edge = max(abs(h.x)/17.,abs(h.z+.5)/12.5);
      float cove = smoothstep(.51,1.,edge);
      float up = smoothstep(0.,24.,h.y);
      float bounce = mix(.79,1.18,up) * (1.-.38*cove);
      bounce *= .91 + dot(N,vec3(.09,.25,.065));
      float night = atriumSun.w;
      vec3 illumination = mix(vec3(bounce), vec3(.57,.48,.39) * (1.-.34*up), night);
      // Warm pools from the soffit lights.
      vec2 q = abs(fract(h.xz/vec2(3.,3.)+.5)-.5);
      illumination += vec3(.49,.37,.23) * cove * (.15 + .85*exp(-7.*dot(q,q)));
      vec2 projected = h.xz + atriumSun.xz * (25.4-h.y) / max(.14,atriumSun.y);
      float v = (projected.y+7.9+.04*projected.x)/(16.9+.12*projected.x);
      vec2 uv = vec2((projected.x+11.1+v*2.)/(26.+1.5*v),v);
      vec2 bar = abs(fract(uv*vec2(15.,10.)+.5)-.5);
      float beam = smoothstep(.025,.09,min(bar.x,bar.y)) * smoothstep(.0,.018,.5-max(abs(uv.x-.5),abs(uv.y-.5)));
      illumination += vec3(1.6,1.47,1.28) * beam * max(0.,dot(N,atriumSun.xyz)) * (1.-night);
      if (abs(h.y)<.001 && N.y>.98) {
        vec2 t = h.xz/vec2(1.22,.61);
        t.x += mod(floor(t.y),2.)*.5;
        vec2 gap = abs(fract(t+.5)-.5);
        vec2 aa = max(fwidth(t), vec2(.002));
        vec2 joint = 1.-smoothstep(vec2(.0),aa+vec2(.004,.008),gap);
        float variation = fract(sin(dot(floor(t),vec2(11.31,8.41)))*412.1);
        illumination *= .88+.13*variation-.23*max(joint.x,joint.y);
        illumination *= .75+.25*smoothstep(.0,.07,1.-edge);
      }
      // The real atrium's white slab fascias return to subtly warm, dark
      // recessed soffits (MIT BCS department photograph, Oct 26 2024).
      // Only the actual underside of a gallery deck gets this finish:
      // leave walls, fascia and walkable tops unchanged.
      float soffitY = mod(h.y + .45 + 4.95 * .5, 4.95) - 4.95 * .5;
      float soffit = (1. - smoothstep(.001,.003,abs(soffitY))) *
        step(-h.y,-4.) * step(h.y,20.) * smoothstep(.98,1.,-N.y);
      diffuseColor.rgb *= mix(vec3(1.),vec3(.36,.33,.30),soffit);
      diffuseColor.rgb *= illumination;
      // Preserve a little reflected blue in the amber walls to keep the
      // high-contrast display curve from clipping a color channel.
      diffuseColor.b = max(diffuseColor.b, .105 * diffuseColor.r + .022);
    `);
  };
  return material;
}

export function buildAtrium(world, parent, vault, opening) {
  const atrium = access(), root = new THREE.Group();
  root.name = 'Building 46 · Third floor atrium';
  root.position.set(37,atriumLevel,-293);
  root.rotation.y = theta;
  parent.add(root);
  const surfaces = new Acc(), panes = new Acc(), lamps = new Acc();
  const box = (x,y,z,w,h,d,tone,ry=0,batch=surfaces) =>
    addBox(batch,x,y,z,w,h,d,ry,color(tone));
  const light = new THREE.Vector4();
  function solid(x,z,w,d,lo,hi) {
    const ring = rect(x-w/2,x+w/2,z-d/2,z+d/2);
    const [cx,cz] = plan(x,z), dx = (w*c+d*s)/2, dz = (w*s+d*c)/2;
    world.indexSolid({ring, cx, cz, minx:cx-dx,maxx:cx+dx,minz:cz-dz,maxz:cz+dz,
      i:-1, ref:'', name:'', holes:[], kind:'atrium', roof:'flat',
      base:lo+atriumLevel, top:hi+atriumLevel, wallTop:hi+atriumLevel});
  }
  function wall(x,z,w,d,a,b,tone=white) {
    box(x,(a+b)/2,z,w,b-a,d,tone);
    solid(x,z,w,d,a,b);
  }
  function tube(a,b,r,tone,n=6) {
    const axis = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const t = new THREE.Vector3(Math.abs(axis.y)>.95?1:0, Math.abs(axis.y)>.95?0:1, 0);
    const u = new THREE.Vector3().crossVectors(axis,t).normalize();
    const v = new THREE.Vector3().crossVectors(axis,u);
    const end = (p,i) => {
      const rad=2*Math.PI*i/n;
      return new THREE.Vector3(...p).addScaledVector(u,r*Math.cos(rad)).addScaledVector(v,r*Math.sin(rad)).toArray();
    };
    for (let i=0;i<n;i++) {
      const shine = n>10 ? .78+.42*Math.pow(Math.sin(i*2*Math.PI/n+.4),4) : 1;
      surfaces.quad(end(a,i),end(a,i+1),end(b,i+1),end(b,i),color(tone).multiplyScalar(shine));
    }
  }
  // Smooth penumbra for fixtures on sheltered floors where the outdoor
  // shadow map cannot see. One small vertex-coloured batch for both floors.
  const shade = new Acc();
  function shadow(x,y,z,r) {
    const v = (i,k) => {
      const a=i*Math.PI/8;
      const p=[x+Math.cos(a)*k*r, y+.012, z+Math.sin(a)*k*r];
      const value=1-.46*(1-k)*(1-k);
      shade.v(...p,0,1,0,new THREE.Color(value,value,value));
    };
    for(let i=0;i<16;i++) {
      v(i,0); v(i+1,.38); v(i,.38);
      v(i,.38); v(i+1,.38); v(i+1,1);
      v(i,.38); v(i+1,1); v(i,1);
    }
  }
  function disk(x,y,z,r,tone) {
    const p = i => [x+r*Math.cos(i*Math.PI/10),y,z+r*Math.sin(i*Math.PI/10)];
    for (let i=0;i<20;i++) surfaces.tri(x,y,z,...p(i+1),...p(i),color(tone));
  }
  function sign(text,x,y,z,w,back=false) {
    const map = textTexture(text,{w:768,h:96,font:'600 54px Arial',bg:'#343c40'});
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w,w/8),new THREE.MeshBasicMaterial({map}));
    panel.position.set(x,y,z);
    panel.rotation.y = back?Math.PI:0;
    root.add(panel);
  }
  function rail(x1,z1,x2,z2,y) {
    const length = Math.hypot(x2-x1,z2-z1), n = Math.ceil(length/1.55);
    const midX = (x1+x2)/2, midZ = (z1+z2)/2, ry = Math.atan2(z1-z2,x2-x1);
    const p=(t,h)=>[x1+(x2-x1)*t,y+h,z1+(z2-z1)*t];
    for(let i=0;i<n;i++) {
      const a=i/n,b=(i+1)/n;
      panes.quad(p(a,.05),p(b,.05),p(b,1.04),p(a,1.04),color('#90bdc2'));
      box(...p(a,.54),.038,1.08,.038,silver);
    }
    box(...p(1,.54),.038,1.08,.038,silver);
    box(midX,y+1.065,midZ,length,.056,.066,dark,ry);
    box(midX,y+.05,midZ,length,.10,.09,silver,ry);
    solid(midX,midZ,Math.abs(x2-x1)+.06,Math.abs(z2-z1)+.06,y,y+1.09);
  }

  // Return the slab all the way to the actual outline, including the
  // slightly skewed corners of the vaulted opening.
  const rim = [];
  for (let i=0;i<opening.length;i+=2) {
    const [x,,z]=local([opening[i],35.28,opening[i+1]]);
    rim.push(x,z);
  }
  const perimeter = [-17,-13,17,-13,17,12,-17,12];
  addFlatPoly(surfaces,perimeter,[rim],height,color(white),false);
  addFlatPoly(surfaces,perimeter,null,0,color('#e2cdb6'));
  box(0,height/2,-13.1,34,height,.2,white);
  box(0,height/2,12.1,34,height,.2,white);
  for (const side of [-1,1]) box(side*17.1,height/2,-.5,.2,height,25,white);
  // Paired steel chords and fine diagonal stays sit below the curved glazing.
  for (let i=0;i<=15;i+=3) {
    const seat = (j,dy) => local(vault(i/15,j/10,dy));
    const lower = j => { const a=seat(j,0); a[1]=23.5; return a; };
    tube(lower(0),lower(10),.065,white);
    for(let j=0;j<10;j++) {
      tube(seat(j,-.005),seat(j+1,-.005),.077,white);
      tube(seat(j,-.005),lower(j),.025,silver);
      tube(seat(j+(j%2),0),lower(j+1-(j%2)),.026,silver);
    }
    tube(seat(10,0),lower(10),.026,silver);
    for(const j of [0,10]) {
      const [x,y,z]=lower(j);
      box(x,(height+y)/2,z,.31,height-y,.38,white);
    }
  }

  // Mezzanine with a continuous, walkable U-shaped gallery.
  function deck(x,z,w,d,y) {
    wall(x,z,w,d,y-.45,y);
    const nx=Math.floor(w/3), nz=Math.floor(d/3);
    for (let i=0;i<nx;i++) for(let j=0;j<nz;j++) {
      const u=x+w*((i+.5)/nx-.5), v=z+d*((j+.5)/nz-.5);
      box(u,y-.47,v,.34,.05,.34,silver);
      box(u,y-.50,v,.26,.02,.26,'#fff3ce',0,lamps);
    }
  }
  deck(0,-9.2,34,7.6,gallery);
  rail(-12,-5.35,12,-5.35,gallery);
  // Two flights with a level landing. The gallery stops at the edge of
  // the stairwell. Each nosing meets its collision tread at the same height.
  const tread = .36, landing = 1.42, rise = gallery/28;
  const foot = -5.4 + 28*tread + landing;
  deck(14.5,3.3,5,17.4,gallery);
  deck(-13,3.3,2,17.4,gallery);
  deck(-15.5,(12+foot)/2,3,12-foot,gallery);
  rail(-17,foot,-14,foot,gallery);
  rail(-14,-5.4,-14,foot,gallery);
  tube([-14.14,gallery+1,-5.4],[-14,gallery+1.065,-5.4],.04,dark);
  let z0 = foot;
  for(let i=1;i<=29;i++) {
    const h = (i>14?i-1:i)*rise;
    const run = i===15 ? landing : tread;
    const mid = z0-run/2;
    wall(-15.5,mid,3,run,0,h,'#ebdfcc');
    if (i!==15) box(-15.5,h+.006,z0-.03,2.92,.012,.045,'#826e56');
    for(const x of [-16.61,-14.14]) {
      const next = i===15?h:h-rise;
      if (i===1 || i%3===0 || i===29) box(x,h+.46,mid,.038,.92,.038,silver);
      tube([x,next+1,z0],[x,h+1,z0-run],.04,dark);
      if (x>-15) {
        solid(x,mid,.06,run,h,h+1);
        panes.quad([x,next,z0],[x,h,z0-run],[x,h+.97,z0-run],[x,next+.97,z0],color('#a4c8ce'));
      }
    }
    z0-=run;
  }
  for(const side of [-1,1]) {
    rail(12*side,-5.35,12*side,12,gallery);
    for(const z of [-7.48,6.4]) {
      const x=side*13;
      tube([x,0,z],[x,9.8,z],.41,silver,24);
      solid(x,z,.78,.78,0,9.8);
      shadow(x,0,z,1.47); shadow(x,gallery,z,1.09);
      for(const y of [.08,4.42,5.02,9.26]) tube([x,y-.06,z],[x,y+.06,z],.438,dark,20);
    }
    // Ribbon windows along the tea rooms.
    for(const y of [0,gallery,2*gallery,3*gallery]) {
      box(16.94*side,y+1.99,0,.10,2.5,20,'#668188');
      for(let j=-10;j<=10;j+=2) box(16.85*side,y+1.99,j,.13,2.5,.07,silver);
      box(16.85*side,y+.72,0,.23,.11,20,white);
      box(16.85*side,y+2.79,0,.13,.04,20,silver);
    }
  }
  // Floor-to-floor yellow recesses behind the cut-out white wall.
  for (const y of [gallery*2,gallery*3,gallery*4]) {
    deck(0,-10.75,34,4.5,y);
    deck(-14.55,1.75,4.9,20.5,y);
    deck(14.7,1.75,4.6,20.5,y);
    deck(.15,10.7,24.5,2.6,y);
    rail(-12.08,9.4,12.38,9.4,y);
    rail(-12.08,-8.5,-12.08,9.4,y);
    rail(12.38,-8.5,12.38,9.4,y);
    if (y===gallery*2 || y===gallery*3) rail(-3,-8.55,4.5,-8.55,y);
  }
  for(const [x,w] of [[-12.25,9.5],[8.75,16.5]]) box(x,9.65,-12.92,w,19.3,.14,gold);
  box(-9,2.21,-12.83,6.5,4.42,.08,gold);
  box(3,12,-12.80,9.5,14,.09,gold);
  wall(-1,-8.2,5,.6,0,9.45);
  wall(0,-8.2,34,.6,9.45,10.02);
  wall(0,-8.2,34,.6,18.65,height);
  // Two inset projecting windows flanking the tall central opening.
  function windowBay(left,right,x,angle) {
    const y=12.4, w=3.95;
    const strip = (l,r,b,t) => wall((l+r)/2,-8.2,r-l,.6,b,t);
    strip(left,right,10.02,y-1);
    strip(left,right,y+1,18.65);
    strip(left,x-w/2,y-1,y+1);
    strip(x+w/2,right,y-1,y+1);
    box(x,y,-8.58,w+.2,2.1,.12,'#45585d');
    for(const dy of [-1,1]) box(x,y+dy,-7.56,w+.26,.17,1.26,white,angle);
    for(const dx of [-w/2,w/2]) box(x+dx,y,-7.56-dx*angle,.14,2.13,1.26,white,angle);
    box(x,y,-7.13,w,1.91,.04,'#91aeb3',angle,panes);
    box(x,y,-7.12,.052,1.91,.08,silver);
  }
  windowBay(-17,-3,-8.2,-.095);
  windowBay(4.5,17,8.1,.105);
  for(const [x,w] of [[-15.85,2.3],[15.85,2.3]]) {
    wall(x,-8.1,w,1,4.95,9.45);
    wall(x,9.6,w,.65,9.9,16.8);
  }
  for (const [a,b] of [[-6.55,-3.5],[1.5,13]]) {
    box((a+b)/2,7.15,-12.74,b-a,2.65,.14,'#4a5b5e');
    for(let i=a;i<=b;i+=1.55) box(i,7.15,-12.64,.055,2.65,.08,silver);
  }
  // Dark ventilation grille tucked up against the top of the north wall.
  box(0,23.91,-7.85,30,1.24,.12,'#222a2d');
  for(let i=-15;i<=15;i+=.25) box(i,23.91,-7.71,.026,1.24,.17,silver);
  for(let i=0;i<6;i++) box(0,23.29+i*.25,-7.71,30,.025,.17,silver);

  // Exit doors below the upper reading rooms. Layer the glazing, metal
  // reveals and handles instead of putting a single painted panel on the wall.
  for (const side of [-1,1]) {
    box(side*10.25,4.7,11.93,13.5,9.4,.12,side<0?'#eda442':'#e2e0db');
    for (let i=0;i<5;i++) {
      const x=side*(4.73+i*2.44);
      box(x,2.05,11.81,2.36,3.95,.16,'#758787');
      box(x,2.94,11.71,2.36,.075,.12,silver);
      box(x,4.12,11.72,2.44,.095,.15,dark);
      box(x,7.1,11.81,2.36,3.05,.16,'#acb9b9');
    }
    box(side*1.64,1.5,11.85,3.24,3,.2,'#6f868a');
    for(let i=0;i<=3;i++) box(side*i*1.11,1.5,11.7,.083,3,.19,silver);
    for(let i=0;i<3;i++) box(side*(i+.5)*1.11,1.1,11.54,.92,.075,.15,dark);
  }
  box(0,3.15,11.77,6.84,.34,.4,dark);
  sign('EXIT   /   Vassar Street',0,3.15,11.558,3.15,true);
  for(const y of [0,gallery]) {
    box(-9,y+1.43,-12.72,3.08,2.86,.49,dark);
    for(const side of [-1,1]) box(-9+side*.66,y+1.32,-12.46,1.3,2.64,.055,silver);
    box(-7.22,y+1.18,-12.75,.22,.44,.14,dark);
    box(-7.22,y+1.23,-12.65,.095,.095,.05,'#fff5cc',0,lamps);
    sign(y?'↓   3    Atrium':'↑   4    Gallery',-9,y+3.16,-12.5,3.2);
    solid(-9,-12.71,3.12,.58,y,y+2.86);
  }
  for(let i=0;i<7;i++) {
    const x=2.92+i*2;
    box(x,1.96,-12.76,1.94,3.86,.18,'#586768');
    box(x,2.67,-12.57,1.94,.06,.21,silver);
    box(x,1.22,-12.62,1.94,.14,.17,'#d1d6cc');
  }
  sign('McGovern Institute',6,4.1,-12.53,3.32);
  // Department wayfinding on the pier opposite the Vassar exit.
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const g = canvas.getContext('2d');
  g.fillStyle='#edece9'; g.fillRect(0,0,1024,512);
  g.fillStyle='#aa213f'; g.fillRect(0,0,22,512);
  g.font='bold 128px Arial'; g.fillText('46',68,166);
  g.fillStyle='#353d43'; g.font='bold 50px Arial';
  g.fillText('Brain and Cognitive',260,107); g.fillText('Sciences Complex',260,168);
  g.fillRect(76,216,870,4); g.font='38px Arial';
  g.fillText('←    Elevator   /   Gallery',76,309);
  g.fillText('→    McGovern Institute',76,388);
  g.fillText('↓     Vassar Street',76,467);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.55,1.775),new THREE.MeshBasicMaterial({map}));
  board.position.set(-1,1.76,-7.83);
  root.add(board);
  box(-1,1.76,-7.87,3.63,1.855,.065,dark);
  for (let i=0;i<4;i++) {
    const x= -1.9+i*1.71;
    for(const y of [11.93,16.9]) box(x,y,-12.67,1.65,2.67,.09,'#708385');
  }

  // The central axis stays clear during events. The cafe tables, plants
  // and seats are placed outside the path to the lift.
  function cafe(x,z,y) {
    shadow(x,y,z,1.75);
    tube([x,y,z],[x,y+.73,z],.068,dark);
    disk(x,y+.025,z,.35,dark);
    tube([x,y+.71,z],[x,y+.77,z],.73,'#ac8059',20);
    disk(x,y+.77,z,.73,'#e4bd87');
    solid(x,z,1.31,1.31,y,y+.77);
    for(let i=0;i<4;i++) {
      const ang = i*1.571+.34;
      const pos=(u,v)=>[x+Math.sin(ang)*v+Math.cos(ang)*u,z+Math.cos(ang)*v-Math.sin(ang)*u];
      const [cx,cz]=pos(0,1.03), [bx,bz]=pos(0,1.26);
      for(const u of [-.18,.18]) for(const v of [.85,1.21]) {
        const [tx,tz]=pos(u,v);
        box(tx,y+.22,tz,.043,.44,.043,silver,ang);
      }
      box(cx,y+.46,cz,.49,.08,.48,'#a9673c',ang);
      box(bx,y+.64,bz,.48,.36,.06,'#be8250',ang);
      solid(cx,cz,.46,.46,y,y+.82);
      shadow(cx,y,cz,.56);
    }
  }
  for(const x of [-8.1,8.1]) for(const z of [1.1,5.45]) cafe(x,z,0);
  cafe(14.68,2.2,gallery);
  // Outward-facing bench seats on the mezzanine.
  for (let i=0;i<3;i++) {
    const x=3.4+2.95*i;
    wall(x,-7.36,2.83,.68,gallery,gallery+.44,'#b98950');
    wall(x,-7.72,2.83,.13,gallery+.44,gallery+.91,'#eac360');
  }
  function tree(x,z,y) {
    shadow(x,y,z,1.53);
    tube([x,y,z],[x,y+.71,z],.49,'#888984',18);
    disk(x,y+.715,z,.49,'#513f32');
    solid(x,z,.92,.92,y,y+.71);
    tube([x,y+.71,z],[x,y+2.68,z],.065,'#685039');
    for(let k=0;k<9;k++) {
      const a=k*2.4, r=.76-k*.054, h=y+1.92+k*.137;
      const X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r;
      tube([x,h-.64,z],[X,h,Z],.022,'#76573a',4);
      for(let i=0;i<21;i++) {
        const l = hash1(i+k*35)*6.28, d = hash1(133*k+i)*.43;
        const px=X+Math.sin(l)*d,pz=Z+Math.cos(l)*d,py=h+hash1(k+i*7)*.4;
        const leaf=color(i%2?'#79904c':'#476946').multiplyScalar(.7+hash1(i*4.32));
        surfaces.quad([px,py,pz],[px+.088,py+.09,pz-.09],[px+.3*Math.sin(l),py-.13,pz+.3*Math.cos(l)],[px-.1,py+.018,pz+.09],leaf);
      }
    }
  }
  for(const side of [-1,1]) {
    tree(11.2*side,-3.32,0);
    tree(14.5*side,9.8,0);
    tree(14.6*side,9.6,gallery);
  }

  // An original educational interpretation of the anamorphic principle
  // documented in Building 46: individual neuron-like gold forms align
  // from a marked viewpoint. This is not a copy of the actual artwork.
  // All forms hang in the open central void, clear of the ground and gallery.
  const neurons=new Acc();
  const wirePositions=[];
  function branch(a,b,r,tone){
    const axis=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const t=new THREE.Vector3(0,Math.abs(axis.y)>.95?0:1,Math.abs(axis.y)>.95?1:0);
    const u=new THREE.Vector3().crossVectors(axis,t).normalize(),v=new THREE.Vector3().crossVectors(axis,u);
    const end=(p,i,scale)=>new THREE.Vector3(...p).addScaledVector(u,r*scale*Math.cos(i*Math.PI/3)).addScaledVector(v,r*scale*Math.sin(i*Math.PI/3)).toArray();
    for(let i=0;i<6;i++)neurons.quad(end(a,i,1),end(a,i+1,1),end(b,i+1,.48),end(b,i,.48),color(tone));
  }
  for(const node of brainNodes()) {
    const {x,y,z,radius:r,azimuth}=node,p=[x,y,z];
    // Faceted central body and branching processes, all in one static batch.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=(i+1)*Math.PI/4;
      const a0=[x+r*Math.cos(a),y,z+r*Math.sin(a)],b0=[x+r*Math.cos(b),y,z+r*Math.sin(b)];
      neurons.tri(x,y+r*1.24,z,...a0,...b0,color('#e9bf70'));
      neurons.tri(x,y-r*1.1,z,...b0,...a0,color('#ac7333'));
    }
    for(let j=0;j<5;j++){
      const a=azimuth+j*Math.PI*2/5;
      const tip=[x+2.25*r*Math.cos(a),y+r*Math.sin(a*2),z+2.25*r*Math.sin(a)];
      branch(p,tip,r*.21,'#c8954a');
      for(const side of [-1,1]){
        const f=a+side*.48;
        branch(tip,[tip[0]+1.1*r*Math.cos(f),tip[1]+side*.67*r,tip[2]+1.1*r*Math.sin(f)],r*.11,'#d4a454');
      }
    }
    wirePositions.push(x,y+r,z,x,24.78,z);
  }
  const installation=new THREE.Mesh(neurons.geometry(),atriumMaterial(light));
  installation.name='Building 46 schematic anamorphic neuroscience installation';root.add(installation);
  const wireGeometry=new THREE.BufferGeometry();
  wireGeometry.setAttribute('position',new THREE.Float32BufferAttribute(wirePositions,3));
  root.add(new THREE.LineSegments(wireGeometry,new THREE.LineBasicMaterial({color:'#b7b2a3',transparent:true,opacity:.20,depthWrite:false})));
  const mark=document.createElement('canvas');mark.width=512;mark.height=512;
  const ink=mark.getContext('2d');
  ink.fillStyle='#35494b';ink.beginPath();ink.arc(256,256,234,0,Math.PI*2);ink.fill();
  ink.lineWidth=6;ink.strokeStyle='#e3d0a7';ink.beginPath();ink.arc(256,256,218,0,Math.PI*2);ink.stroke();
  ink.fillStyle='#e3d0a7';ink.textAlign='center';ink.font='bold 40px Arial';
  ink.fillText('LOOK UP',256,196);ink.font='25px Arial';ink.fillText('NEURON OPTICS',256,233);
  ink.fillText('Stand here',256,312);ink.font='20px Arial';ink.fillText('SIMULATOR VIEWPOINT',256,345);
  ink.beginPath();ink.moveTo(256,252);ink.lineTo(243,275);ink.lineTo(269,275);ink.fill();
  const markMap=new THREE.CanvasTexture(mark);markMap.colorSpace=THREE.SRGBColorSpace;
  const marker=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.6),new THREE.MeshBasicMaterial({map:markMap,transparent:true,alphaTest:.4,depthWrite:false}));
  marker.rotation.x=-Math.PI/2;marker.position.set(BRAIN_VIEW.x,.017,BRAIN_VIEW.z);root.add(marker);

  const contact = new THREE.Mesh(shade.geometry(),new THREE.MeshBasicMaterial({
    vertexColors:true, blending:THREE.MultiplyBlending, transparent:true, depthWrite:false, fog:false
  }));
  root.add(contact);
  // Batch the interior separately from the campus lighting. Use the
  // simulator's real sun instead of adding many local shadow-casting lights.
  root.add(new THREE.Mesh(surfaces.geometry(),atriumMaterial(light)));
  root.add(new THREE.Mesh(lamps.geometry(),new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color(2.2,2.05,1.8)})));
  const glass = new THREE.Mesh(panes.geometry(),new THREE.MeshBasicMaterial({
    vertexColors:true, side:THREE.DoubleSide, transparent:true, opacity:.27, depthWrite:false
  }));
  glass.renderOrder=1;
  root.add(glass);
  atrium.update = (night,sky) => {
    const {x,y,z}=sky.u.sunDir.value;
    light.set(c*x-s*z,y,s*x+c*z,night);
  };
  return atrium;
}
