import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, hash1 } from './world.js';
import { exposedFaces } from './west-campus-buildings.js';
import { textTexture } from './textures.js';

const color = (hex) => new THREE.Color(hex);
const bronze = color('#8d5849'), copper = color('#aa735d'), bronzeDark = color('#5b3d39');
const mullion = color('#444b49'), aluminum = color('#9c9b91');
const terrace = color('#9a978b'), wall = color('#7a7770');
const glazing = color('#446577'), lobbyTint = color('#829a96');
const ash = color('#9c744d'), lobbyWall = color('#49433b');
const point = (f,u,y,d=0) => [f.x+f.tx*u+f.nx*d,y,f.z+f.tz*u+f.nz*d];

function panel(acc,f,a,b,y0,y1,shade,depth=0) {
  if (b-a<.012 || y1-y0<.012) return;
  for(const [u,y] of [[a,y0],[b,y0],[b,y1],[a,y0],[b,y1],[a,y1]]) {
    acc.v(...point(f,u,y,depth),f.nx,0,f.nz,shade,f.offset+u,y);
  }
}

function trimBox(acc,f,a,b,y0,y1,shade, depth=.034, offset=.01) {
  if (b-a<.012 || y1-y0<.012) return;
  const [x,y,z]=point(f,(a+b)/2,(y0+y1)/2,offset);
  addBox(acc,x,y,z,b-a,y1-y0,depth,Math.atan2(-f.tz,f.tx),shade);
}

function label(group,f,pos,y,width,height,text,style={}) {
  if (typeof document==='undefined') return;
  const canvasHeight = Math.max(36,Math.round(1024*height/width));
  const result=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({
    map:textTexture(text,{w:1024,h:canvasHeight,font:style.font ?? `700 ${Math.round(canvasHeight*.76)}px Arial Narrow, Arial, sans-serif`,color:'#f6f4e4'}),
    transparent:true,depthWrite:false,toneMapped:false,
  }));
  result.name=style.name ?? text;
  result.position.set(...point(f,pos,y,.065));
  result.rotation.y=Math.atan2(f.nx,f.nz);
  group.add(result);
}

function frontOpening(group, b, f, u, width, name) {
  const a=u-width/2, c=u+width/2;
  const museum=name==='MIT MUSEUM';
  const y= museum ? 2.84 : 2.68;
  for(const t of [a,u,c]) trimBox(b.frame,f,t-.036,t+.036,.105,y,aluminum,.085,.040);
  for(const top of [.103,y]) trimBox(b.frame,f,a,c,top,top+.052,aluminum,.095,.053);
  for(const side of [-1,1]){
    const t=u+side*.143;
    trimBox(b.frame,f,t-.017,t+.017,.93,1.33,aluminum,.121,.066);
  }
  if(museum){
    label(group,f,u,4.11,6.42,.92,'MIT MUSEUM',{name:'MIT Museum east entrance lettering',font:'800 121px Arial Narrow, Arial, sans-serif'});
    label(group,f,u,3.59,5.95,.315,'AT THE GAMBRILL CENTER',{font:'600 58px Arial, sans-serif'});
  } else if (name === '314'){
    label(group,f,u,3.61,1.66,.63,name);
  } else if (name){
    label(group,f,u,3.55,Math.min(4.55,width+1.6),.355,name,{font:'600 55px Arial Narrow, Arial, sans-serif'});
  }
}

function museumFrontage(group,b,f,top) {
  const a=f.lo, c=f.hi;
  if (top<=f.low+.1) return;
  const east=f.nx>.85 && f.nz<.44;
  const mainStreet=f.nz<-.86;
  const service=f.nz>.86;
  const portals=[];
  const portal=(zOrX,width,label) => {
    const u=east?(zOrX-f.z)/f.tz:(zOrX-f.x)/f.tx;
    if (u-width/2>a+.16 && u+width/2<c-.16) portals.push({u,width,label});
  };
  // The leasing plan distinguishes the plaza-facing museum and cafe doors
  // from the lobby and bookstore on Main Street.
  if(east){
    portal(-261.00,2.62,'MIT MUSEUM'); portal(-267.7,1.53,'MUSEUM STORE');
    portal(-286.38,1.43,'RIPPLE CAFE'); portal(-293.41,1.47,'');
  }
  if(mainStreet){portal(452.1,2.88,'314');portal(465.30,2.25,'MIT PRESS BOOKSTORE');}

  const lo=Math.max(.079,f.low);
  const bayCount=Math.max(1,Math.round((c-a)/1.524));
  const joints=new Set([a,c]);
  for(let i=1;i<bayCount;i++){
    const u=a+(c-a)*i/bayCount;
    if(!portals.some(({u:t,width})=>Math.abs(u-t)<width/2+.11)) joints.add(u);
  }
  for(const {u,width} of portals){joints.add(u-width/2);joints.add(u+width/2);}
  const lay=[...joints].sort((x,y)=>x-y);
  const sash=2.86;
  for(let k=1;k<lay.length;k++){
    const p=lay[k-1],q=lay[k];
    const tint=lobbyTint.clone().multiplyScalar(.88 + hash1(p*8.91+f.x)*.21);
    panel(b.glass,f,p+.020,q-.020,lo,top-.04,tint,.005);
    if(k!==1)trimBox(b.frame,f,p-.018,p+.018,lo,top,mullion,.071,.013);
    if(!portals.some(({u,width}) => (p+q)/2>u-width/2 && (p+q)/2<u+width/2)){
      trimBox(b.frame,f,p,q,sash-.017,sash+.017,mullion,.062,.009);
    }
  }
  trimBox(b.frame,f,a,c,.065,.112,mullion,.083,.016);
  trimBox(b.frame,f,a,c,top-.065,top,bronzeDark,.119,.020);

  // Lobby and street shops are shallow exterior display volumes. The physical
  // building footprint remains the boundary of the explorable outdoor map.
  panel(b.lobby,f,a,c,.08,top-.02,service ? wall : lobbyWall,-3.77);
  b.lobby.quad(point(f,a,.067,0),point(f,c,.067,0),point(f,c,.067,-3.80),point(f,a,.067,-3.80),terrace);
  b.lobby.quad(point(f,a,top-.12,-3.8),point(f,c,top-.12,-3.8),point(f,c,top-.12,0),point(f,a,top-.12,0),lobbyWall);
  if(east || mainStreet){
    for(let u=a+.13;u<c-.08;u+=.27)trimBox(b.lobby,f,u-.034,u+.036,top-.21,top-.11,ash,3.72,-1.88);
    for(let u=a+1.8;u<c-.8;u+=2.5){
      trimBox(b.lamps,f,u-.16,u+.16,top-.230,top-.185,color('#ddd1a1'),.19,-1.2);
      if(!portals.some(({u:t,width})=>Math.abs(t-u)<width/2+.56) && hash1(u*9.12+f.z)>.4){
        trimBox(b.lobby,f,u-.41,u+.41,.07,.94,ash,.61,-1.87);
        trimBox(b.lobby,f,u-.45,u+.45,.94,1.02,terrace,.69,-1.87);
      }
    }
  }
  const mainEntrance = portals.find(({label})=>label==='MIT MUSEUM');
  if(mainEntrance){
    const {u} = mainEntrance;
    for(let t=u-2.05;t<u+2.05;t+=.16){
      trimBox(b.lobby,f,t,t+.063,.11,top-.23,ash,.41,-3.44);
    }
    for(const side of [-1,1]){
      const t=u+side*2.05;
      trimBox(b.lobby,f,t-.24,t+.24,.08,top-.17,ash,.71,-2.30);
    }
    trimBox(b.lamps,f,u-.96,u+.96,top-.25,top-.21,color('#e7cea6'),.06,-2.28);
  }
  for(const {u,width,label:name} of portals) frontOpening(group,b,f,u,width,name);
}

function cladding(b,f,bottom,top,where) {
  if (top-bottom<.08) return;
  const a=f.lo, c=f.hi;
  const count=Math.max(1,Math.round((c-a)/1.524));
  const bay=(c-a)/count;
  const plinth=where==='plinth';
  const interval=plinth?5.18:4.02;
  const floorCount=Math.max(1,Math.round((top-bottom)/interval));
  const floorHeight=(top-bottom)/floorCount;
  panel(b.wall,f,a,c,bottom,top,wall,-.026);
  for(let i=0;i<count;i++){
    const l=a+i*bay,r=l+bay;
    for(let k=0;k<floorCount;k++){
      const y0=bottom+k*floorHeight, y1=y0+floorHeight;
      const h=hash1(f.offset+l*.92+k*4.66);
      const tint=glazing.clone().multiplyScalar(.76+h*.46);
      const copperTone=(i%5===0?bronze:copper).clone().multiplyScalar(.85+.14*h);
      panel(b.window,f,l+.023,r-.022,y0+.060,y1-.03,tint,.006);
      const belt=plinth?.42:.33;
      panel(b.wall,f,l+.021,r-.020,y0+.058,y0+.058+belt,glazing.clone().multiplyScalar(.47),.011);
      trimBox(b.frame,f,l,r,y0+.051,y0+.075,mullion,.031,.023);
      trimBox(b.frame,f,l,r,y1-.038,y1-.011,mullion,.031,.023);
      if(plinth && bay>.66){
        const wide=[.53,.76,1.01,1.22][(i+k*2)%4];
        const width=Math.min(bay*.81,wide);
        const t=(i%7===4?r-width-.038:l+.029);
        trimBox(b.terracotta,f,t,t+width,y0+.07,y1-.023,bronze,.062,.032);
        trimBox(b.terracotta,f,l+.012,l+.066,y0+.03,y1-.014,copperTone,.178,.098);
      } else if(bay>.34){
        const d=.14+.045*(i%3);
        trimBox(b.terracotta,f,l+.011,l+.079,y0+.045,y1-.018,copperTone,d,d*.54);
        if(i%3===1 && k%4===2) trimBox(b.terracotta,f,l+.08,l+bay*.29,y0+.08,y1-.035,bronze,.043,.039);
      }
    }
  }
  trimBox(b.terracotta,f,a,c,bottom,bottom+.15,bronzeDark,.19,.07);
  trimBox(b.terracotta,f,a,c,top-.079,top,bronzeDark,.19,.06);
}

function makeMesh(group,acc,name,material,cast=true){
  if(acc.empty) return;
  const mesh=new THREE.Mesh(acc.geometry(),material);
  mesh.name=name; mesh.castShadow=cast; mesh.receiveShadow=true;
  group.add(mesh);
}

export function buildKendallMuseum(world,group) {
  const parts=world.byRef.get('E28')?.parts;
  if(!parts?.length) return;
  const b={wall:new Acc(),window:new Acc(),terracotta:new Acc(),frame:new Acc(),glass:new Acc(),lobby:new Acc(),lamps:new Acc(),roof:new Acc(true,world.groundTex?.roof?.size??8)};
  for(const f of exposedFaces(world,parts,'E28')){
    if(f.part.base<1){
      const skirting=Math.min(4.89,f.high);
      if(f.low<skirting) museumFrontage(group,b,f,skirting);
      cladding(b,f,Math.max(skirting,f.low),f.high,'plinth');
    } else if (f.part.base>20) cladding(b,f,f.low,f.high,'tower');
    else {
      cladding(b,f,f.low,Math.min(f.high,f.low+.37),'terrace');
      panel(b.window,f,f.lo,f.hi,Math.min(f.high,f.low+.37),f.high,glazing,.002);
      const n=Math.ceil((f.hi-f.lo)/1.5);
      for(let i=0;i<n;i++){
        const u=f.lo+(i/n)*(f.hi-f.lo);
        trimBox(b.frame,f,u-.02,u+.026,f.low+.36,f.high,mullion);
      }
    }
  }
  for(const p of parts){
    addFlatPoly(b.roof,p.ring,p.holes,p.top,terrace);
    if(p.base>1) addFlatPoly(b.terracotta,p.ring,p.holes,p.base,bronzeDark,false);
  }
  const mat=(params)=>new THREE.MeshStandardMaterial({vertexColors:true,...params});
  makeMesh(group,b.wall,'MIT Museum ceramic-fritted shadow boxes',mat({roughness:.79}));
  makeMesh(group,b.window,'MIT Museum plinth and tower curtain glass',mat({roughness:.28,metalness:.38}),false);
  makeMesh(group,b.terracotta,'MIT Museum segmented terracotta screens and soffits',mat({roughness:.52,metalness:.27}));
  makeMesh(group,b.frame,'MIT Museum sash and exterior doors',mat({roughness:.59,metalness:.33}));
  makeMesh(group,b.lobby,'MIT Museum visible lobby and street shop interiors',mat({roughness:.68,side:THREE.DoubleSide}));
  makeMesh(group,b.glass,'MIT Museum transparent sidewalk glazing',mat({roughness:.24,metalness:.29,transparent:true,opacity:.39,depthWrite:false}),false);
  makeMesh(group,b.lamps,'MIT Museum lobby lighting',mat({roughness:.62,emissive:'#f0c692',emissiveIntensity:.75}),false);
  makeMesh(group,b.roof,'MIT Museum terrace and measured roof tiers',mat({roughness:.89,map:world.groundTex?.roof?.map}));
}
