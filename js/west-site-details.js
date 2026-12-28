import * as THREE from 'three';
import { Acc, addBox, addFlatPoly, addWalls, hash1, pip } from './world.js';
import { campusBrickMaterial, exposedFaces, openingFitsFace } from './west-campus-buildings.js';
import { textTexture } from './textures.js';
import { STRATTON_STEP_LEVEL, strattonFrontStep, strattonStepTones, strattonStepCourses, strattonStoneUV, strattonStoneTile } from './stratton-step-surfaces.mjs';

const westgateStopRef = 'Tang/Westgate Shuttle Stop';
export const WEST_SITE_REFS = ['W20', 'W51', westgateStopRef];

const color = (hex) => new THREE.Color(hex);
const concrete = color('#a09a8b'), paleConcrete = color('#ada592');
const concreteJoint = color('#817b6d');
const underside = color('#8d8373'), cap = color('#bcb3a0');
const granite = color('#ae9d93'), paving = color('#a9a69c');
const metal = color('#454e50'), glass = color('#50636b');
const brick = color('#694b41'), roof = color('#b7b9b4');
const porterSash = color('#424543'), porterPane = color('#516b71');
const angle = Math.atan2(0.4099, 0.9121);

const frame = (x,z,ux,uz) => ({ x,z,tx:ux,tz:uz,nx:-uz,nz:ux,offset:x*ux+z*uz });
const stud = frame(-240.6,100.1,0.9121,-0.4099);
const porter = frame(-511.6,383.6,0.915,-0.404);
const shelter = frame(-855.1,515.1,0.9194,-0.3933);
const point = (f,u,v,y) => [f.x+f.tx*u+f.nx*v,y,f.z+f.tz*u+f.nz*v];
const xz = (f,u,v) => { const [x,,z]=point(f,u,v,0); return [x,z]; };
const rect = (f,u0,u1,v0,v1) => [...xz(f,u0,v0),...xz(f,u1,v0),...xz(f,u1,v1),...xz(f,u0,v1)];
const studTerrace = rect(stud,29.2,53.2,-4.65,4.65);
const studBalconyBase=5.92, studBalconyTop=6.56;
const studBalconies=[[7.2,28.4],[53.9,74.8]].map(([a,b])=>({ a,b,ring:rect(stud,a,b,-4.48,0.78) }));
const porterDoor = { left:27.80,right:34.65, recess:6.85 };
const porterBase = [[4.15,2.6],[porterDoor.left,2.6],[porterDoor.left,porterDoor.recess],
  [porterDoor.right,porterDoor.recess],[porterDoor.right,2.6],[37.5,2.6],[37.5,14.4],[4.15,14.4]]
  .flatMap(([u,v])=>xz(porter,u,v));

export function prepareWestSiteDetails(data) {
  const terrace=data.B.find(b=>b.ref==='W20' && b.h===5 && b.p[0]===-216 && b.p[1]===85.3);
  if(terrace) {
    Object.assign(terrace,{p:studTerrace,m:3.20,h:4.06,westSiteStructure:true});
    data.B.push({p:rect(stud,29.78,52.62,-4.57,3.12),h:3.20,part:1,ref:terrace.ref,n:terrace.n});
    for(const {ring} of studBalconies) data.B.push({p:ring,m:studBalconyBase,h:studBalconyTop,
      part:1,ref:terrace.ref,n:terrace.n,westSiteStructure:true});
  }
  const w51=data.B.find(b=>b.ref==='W51' && b.m===3 && !b.westSiteStructure);
  if(w51 && !data.B.some(b=>b.ref==='W51' && b.westSiteStructure)) {
    data.B.push({p:porterBase,h:3.0,part:1,ref:w51.ref,n:w51.n,westSiteStructure:true});
  }
  // This utility enclosure is one story. Use the current service-building outline next to W51.
  const service=data.B.find(b=>b.k==='service' && b.h===12 && b.p[0]===-544.5 && b.p[1]===401.6);
  if(service) Object.assign(service,{p:[-541.8,403.23,-538.79,410.10,-541.43,411.28,-544.48,404.44],
    h:2.87,c:'#8e8a7c'});
  const stop=data.B.find(b=>!b.ref && b.h===12 && b.p.length===8 && b.p[0]===-855.1 && b.p[1]===515.1);
  if(stop) Object.assign(stop,{ref:westgateStopRef,n:westgateStopRef,k:'roof',p:rect(shelter,0,7.85,0,2.86),m:2.55,h:2.80});
}

function panel(acc,f,u0,u1,y0,y1,shade,v=0) {
  if (u1-u0<0.007 || y1-y0<0.007) return;
  for (const [u,y] of [[u0,y0],[u1,y0],[u1,y1],[u0,y0],[u1,y1],[u0,y1]]) {
    acc.v(...point(f,u,v,y),f.nx,0,f.nz,shade,f.offset+u,y);
  }
}

function box(acc,f,u0,u1,v0,v1,y0,y1,shade) {
  const [x,y,z]=point(f,(u0+u1)/2,(v0+v1)/2,(y0+y1)/2);
  addBox(acc,x,y,z,u1-u0,y1-y0,v1-v0,Math.atan2(-f.tz,f.tx),shade);
}

function slab(a,ring,base,top,tone) {
  addWalls(a,ring,base,top,tone,1);
  addFlatPoly(a,ring,null,top,tone);
  if(base>0.25) addFlatPoly(a,ring,null,base,underside,false);
}

function walkable(world,ring,level) {
  world.addWalkSurface(ring, level);
}

function rail(world,m,f,u0,u1,v0,v1,y,joinEnd=false) {
  const [ax,az]=xz(f,u0,v0),[bx,bz]=xz(f,u1,v1);
  const length=Math.hypot(bx-ax,bz-az);
  const poles=Math.max(1,Math.ceil(length/2.2));
  const heading=Math.atan2(az-bz,bx-ax);
  for(let j=0;j<=poles-Number(joinEnd);j++) {
    const x=THREE.MathUtils.lerp(ax,bx,j/poles),z=THREE.MathUtils.lerp(az,bz,j/poles);
    addBox(m,x,y+0.48,z,0.044,0.96,0.044,heading,metal);
  }
  for (const h of [0.48,0.98]) addBox(m,(ax+bx)/2,y+h,(az+bz)/2,length+0.02,0.048,0.048,heading,metal);
  world.addRail(ax,az,bx,bz,y,y+1.05,0.12);
}

function glazing(acc,m,f,u0,u1,y0,y1,count,v,intermediate=0,baseTint=glass) {
  if(u1-u0<0.24||y1-y0<0.20) return;
  const w=(u1-u0)/count;
  for(let i=0;i<count;i++) {
    const a=u0+i*w,b=a+w;
    const glassTone=baseTint.clone().multiplyScalar(0.70+hash1((f.x+a)*5.6)*0.29);
    if(intermediate>y0+0.1&&intermediate<y1-0.1) {
      panel(acc,f,a+0.037,b-0.037,y0+0.045,intermediate-0.046,glassTone,v);
      panel(acc,f,a+0.037,b-0.037,intermediate+0.046,y1-0.045,glassTone.clone().multiplyScalar(1.09),v);
      box(m,f,a+0.036,b-0.036,v-0.044,v+0.02,intermediate-0.046,intermediate+0.046,metal);
    } else panel(acc,f,a+0.037,b-0.037,y0+0.045,y1-0.045,glassTone,v);
    box(m,f,a-0.034,a+0.037,v-0.052,v+0.022,y0,y1,metal);
  }
  box(m,f,u1-0.037,u1+0.034,v-0.052,v+0.022,y0,y1,metal);
  for(const [low,high] of [[y0,y0+0.045],[y1-0.045,y1]]) box(m,f,u0+0.037,u1-0.037,v-0.042,v+0.020,low,high,metal);
}

// Stone tread and riser geometry is deliberately separate from tiled
// plaza concrete. In-plane texture coordinates are assigned once at mesh
// creation; the tops retain the exact existing walk-surface elevations.
function studStep(m,f,u0,u1,v0,v1,base,y,k) {
  const {tread,riser}=strattonStepTones(k);
  const tones={tread:color('#bdb8b0').multiplyScalar(tread),riser:color('#b2aea6').multiplyScalar(riser)};
  const ring=rect(f,u0,u1,v0,v1);
  addWalls(m.studStone,ring,base,y,tones.riser,1);
  addFlatPoly(m.studStone,ring,null,y,tones.tread);
  // Restrained segment joints, tiny enough not to change collision or
  // pedestrian support. Avoid dark cross-wise tiled grid at every tread.
  const joints=strattonStepCourses(u0,u1);
  for(let i=1;i<joints.length;i++) {
    const c=joints[i].a;
    addFlatPoly(m.studStone,rect(f,c-.003,c+.003,v0+.008,v1-.008),null,y+.0007,tones.riser);
  }
  return ring;
}

function studFront(world,m) {
  // The broad forecourt reaches the glass ground floor in six shallow granite treads.
  const land=STRATTON_STEP_LEVEL;
  const inner=rect(stud,0.65,79.85,-4.65,3.14);
  slab(m.ground,inner,0.015,land,paving);
  walkable(world,inner,land);
  for(let k=0;k<6;k++) {
    const start=3.14+k*0.52,y=strattonFrontStep(land,k);
    const r=studStep(m,stud,.65,79.85,start,start+.52,.015,y,k);
    walkable(world,r,y);
  }
  const stairApron=rect(stud,22.8,60.0,3.14,5.04);
  slab(m.ground,stairApron,0.016,land,paving); walkable(world,stairApron,land);
  // Continue the broad steps around the projecting apron. Otherwise the
  // first step down crosses four risers at once at the foot of each flight.
  for (let k=0; k<6; k++) {
    const v=5.04+k*.42, y=strattonFrontStep(land,k);
    const ring=studStep(m,stud,22.45,60.43,v,v+.42,.015,y,k);
    walkable(world,ring,y);
  }
  const ramp=rect(stud,-3.26,0.65,-4.65,6.26);
  const grade = (v)=>THREE.MathUtils.lerp(land,0.09,(v+4.65)/10.91);
  const a=point(stud,-3.26,-4.65,land),b=point(stud,0.65,-4.65,land),
    c=point(stud,0.65,6.26,0.09),d=point(stud,-3.26,6.26,0.09);
  const aBase=point(stud,-3.26,-4.65,0.015),cBase=point(stud,0.65,6.26,0.015),dBase=point(stud,-3.26,6.26,0.015);
  m.ground.quad(d,c,b,a,paving);
  m.ground.quad(d,a,aBase,dBase,granite);
  m.ground.quad(dBase,cBase,c,d,granite);
  (world.extraGround??=[]).push((x,z)=>pip(x,z,ramp)?grade((x-stud.x)*stud.nx+(z-stud.z)*stud.nz):null);
  for(const u of [-3.26,0.65]) {
    const p=xz(stud,u,-4.64),q=xz(stud,u,6.23);
    if(u<0)world.addRail(...p,...q,0,0.92,0.12);
  }

  // The east lawn wraps the other glazed elevation. Its upper edge joins the same raised forecourt.
  const east=frame(...xz(stud,80.35,-44.25),stud.nx,stud.nz);
  for(const [a,b,c] of [[0.9,39.6,4.82],[39.6,47.35,0.50]]) {
    const sideLand=rect(east,a,b,-2.04,c);
    slab(m.ground,sideLand,0.02,land,paving); walkable(world,sideLand,land);
  }
  for(let k=0;k<6;k++) {
    const end=-2.04-k*.49,y=strattonFrontStep(land,k);
    const ring=studStep(m,east,.9,47.35,end-.49,end,.016,y,k); walkable(world,ring,y);
  }

  // Twin stair flights reach the glass stair lobby and the connecting second-level terrace.
  const terrace=studTerrace,top=4.06;
  slab(m.stone,terrace,top-0.86,top,paleConcrete); walkable(world,terrace,top);
  rail(world,m.trim,stud,29.2,53.2,4.62,4.62,top);
  for(const [u0,u1,side] of [[23.8,29.2,-1],[53.2,59.0,1]]) {
    const count=19, width=(u1-u0)/count;
    for(let i=0;i<count;i++) {
      const a=u0+i*width,b=a+width,j=side<0?i+1:count-i;
      const y=land+j*(top-land)/count;
      const ring=rect(stud,a,b,1.46,4.67);
      slab(m.stone,ring,Math.max(land-0.06,y-0.70),y,granite);
      walkable(world,ring,y);
      for(const v of [1.48,4.66]) world.addRail(...xz(stud,a,v),...xz(stud,b,v),y-0.16,y+0.95,0.11);
    }
    for(const v of [1.48,4.66]) {
      const a=side<0?point(stud,u0,v,land):point(stud,u0,v,top);
      const b=side<0?point(stud,u1,v,top):point(stud,u1,v,land);
      const delta=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
      const length=delta.length(), direction=delta.normalize();
      const up=new THREE.Vector3(0,1,0), endA=new THREE.Vector3().fromArray(a), endB=new THREE.Vector3().fromArray(b);
      for(const h of [0.58,0.98]) {
        const p=endA.clone().addScaledVector(up,h), q=endB.clone().addScaledVector(up,h);
        const sideVec=new THREE.Vector3(stud.nx*0.035,0,stud.nz*0.035);
        const top = [p.clone().sub(sideVec),p.clone().add(sideVec),q.clone().add(sideVec),q.clone().sub(sideVec)];
        const bottom = top.map(vertex=>vertex.clone().addScaledVector(up,-0.043).toArray());
        const rim = top.map(vertex=>vertex.toArray());
        m.trim.quad(...rim,metal);
        m.trim.quad(...bottom.slice().reverse(),metal);
        for(let i=0;i<rim.length;i++) {
          const next=(i+1)%rim.length;
          m.trim.quad(rim[next],rim[i],bottom[i],bottom[next],metal);
        }
      }
      for(let k=0;k<5;k++) {
        const p=endA.clone().addScaledVector(direction,length*k/4);
        addBox(m.trim,p.x,p.y+0.48,p.z,0.055,0.98,0.055,angle,metal);
      }
    }
  }
  for(const {a,b,ring} of studBalconies) {
    slab(m.stone,ring,studBalconyBase,studBalconyTop,paleConcrete);
    rail(world,m.trim,stud,a,b,0.76,0.76,studBalconyTop);
    rail(world,m.trim,stud,a,a,-4.44,0.76,studBalconyTop,true);
    rail(world,m.trim,stud,b,b,-4.44,0.76,studBalconyTop,true);
  }
}

function stratton(world,m,group) {
  const parts=world.byRef.get('W20')?.parts.filter(p=>!world.data.B[p.i]?.westSiteStructure);
  if (!parts?.length) return;
  const canopy=parts.find(p=>p.base>9&&p.base<12&&p.area>3000);
  const body=parts.find(p=>p.base<1&&p.area>2500);
  const spine=parts.find(p=>p.base<1&&p.area<80&&p.top>8);
  const lobbyGlass=color('#5b6466');
  const ribbonGlass=color('#4b575a');
  const fasciaTop=3.41, upperRecess=-0.20;
  for(const f of exposedFaces(world,parts,'W20')) {
    const {part:p,lo,hi,low,high}=f;
    if(p===body) {
      if(low<fasciaTop) {
        panel(m.stone,f,lo,hi,low,Math.min(high,1.44),concrete);
        const a=lo+0.12,b=hi-0.12,y0=Math.max(low,1.44),y1=Math.min(high,2.79);
        panel(m.stone,f,lo,hi,y0,y1,concreteJoint,-0.064);
        glazing(m.studGlass,m.trim,f,a,b,y0,y1,Math.max(1,Math.round((b-a)/2.6)),0.003,0,lobbyGlass);
        // The terrace cuts this face at 3.20 m, within the fascia rather than at its top.
        panel(m.stone,f,lo,hi,Math.max(low,2.79),Math.min(high,fasciaTop),paleConcrete);
        if(high>=fasciaTop) m.stone.quad(point(f,lo,0,fasciaTop),point(f,hi,0,fasciaTop),
          point(f,hi,upperRecess,fasciaTop),point(f,lo,upperRecess,fasciaTop),paleConcrete);
      }
      if(high>fasciaTop) {
        const b0=Math.max(low,fasciaTop),b1=Math.min(high,10.50);
        panel(m.stone,f,lo,hi,b0,b1,concreteJoint,upperRecess);
        const count=Math.max(1,Math.round((hi-lo)/7.02)),spacing=(hi-lo)/count;
        for(let i=0;i<count;i++) {
          const a=lo+i*spacing,b=a+spacing;
          box(m.stone,f,a,a+Math.min(0.64,spacing*0.34),-0.42,0.10,b0,b1,paleConcrete);
          const l=a+Math.min(.67,spacing*.38),r=b-(i===count-1?0.35:0.03);
          glazing(m.studGlass,m.trim,f,l,r,b0,b1,Math.max(1,Math.round((r-l)/2.32)),-0.12,6.02,lobbyGlass);
          if(i===count-1) box(m.stone,f,Math.max(a,b-.36),b,-0.42,0.10,b0,b1,concrete);
        }
      }
    } else if(p===canopy) {
      const seamLow=11.48,seamHigh=12.93;
      panel(m.stone,f,lo,hi,low,Math.min(high,seamLow),paleConcrete);
      const y0=Math.max(low,seamLow),y1=Math.min(high,seamHigh);
      panel(m.stone,f,lo,hi,y0,y1,concreteJoint,-0.12);
      glazing(m.studGlass,m.trim,f,lo+0.04,hi-0.04,y0,y1,Math.max(1,Math.round((hi-lo)/2.96)),-0.056,0,ribbonGlass);
      const panelLow=Math.max(low,seamHigh);
      panel(m.stone,f,lo,hi,panelLow,high,concreteJoint,-0.028);
      const count=Math.max(1,Math.round((hi-lo)/1.34)),stride=(hi-lo)/count;
      for(let i=0;i<count;i++) {
        const a=lo+i*stride,b=a+stride,shade=paleConcrete.clone().multiplyScalar(.91+.09*hash1(a+f.x));
        const edge=i===count-1?b:b-0.014;
        panel(m.stone,f,a,edge,panelLow,Math.min(high,15.76),shade);
        const upper=Math.max(panelLow,15.78);
        if(high>17.15&&low<17.12&&stride>0.70) {
          const vent=(a+b)/2, ventHalf=.045;
          panel(m.stone,f,a,edge,upper,16.85,shade);
          panel(m.stone,f,a,vent-ventHalf,16.85,17.19,shade);
          panel(m.stone,f,vent+ventHalf,edge,16.85,17.19,shade);
          panel(m.stone,f,a,edge,17.19,high,shade);
        } else panel(m.stone,f,a,edge,upper,high,shade);
      }
    } else if(p===spine) {
      panel(m.stone,f,lo,hi,low,Math.min(high,1.28),concrete);
      panel(m.stone,f,lo,hi,Math.max(low,3.17),Math.min(high,4.10),paleConcrete);
      for(const [bottom,top,pitch,transom] of [[1.28,3.17,1.80,0],[4.10,10.46,1.76,7.14]]) {
        const y0=Math.max(low,bottom),y1=Math.min(high,top);
        panel(m.stone,f,lo,hi,y0,y1,concreteJoint,-0.06);
        glazing(m.studGlass,m.trim,f,lo+0.055,hi-0.055,y0,y1,Math.max(1,Math.round((hi-lo)/pitch)),0.004,transom);
      }
      panel(m.stone,f,lo,hi,Math.max(low,10.46),high,concrete);
    } else if(p.base>16) {
      panel(m.stone,f,lo,hi,low,high,concrete);
    } else {
      // These short center projections sit below the glass stair spine and landing.
      if(low<3.2) {
        panel(m.stone,f,lo,hi,low,Math.min(high,1.30),concrete);
        panel(m.stone,f,lo,hi,Math.max(low,1.30),Math.min(high,3.20),concreteJoint,-0.06);
        glazing(m.studGlass,m.trim,f,lo+0.11,hi-0.10,Math.max(low,1.30),Math.min(high,3.20),Math.max(1,Math.round((hi-lo)/1.93)),0.003);
      }
      panel(m.stone,f,lo,hi,Math.max(low,3.20),high,concrete);
    }
  }
  for(const p of parts) {
    addFlatPoly(m.roof,p.ring,p.holes,p.top,p.base>16?roof:concrete);
    if(p===canopy) addFlatPoly(m.stone,p.ring,p.holes,p.base,underside,false);
  }
  if(body) {
    // MIT's lawn photograph places the nameplate on the east beam, one bay north of the corner.
    const signFace=frame(-171.7,65.4,-0.412,-0.911);
    const plaque=new THREE.Mesh(new THREE.PlaneGeometry(6.82,0.27),new THREE.MeshStandardMaterial({
      map:textTexture('84    THE JULIUS ADAMS STRATTON BUILDING', {
        w:1024,h:48,font:'27px Georgia, serif',color:'#373831',bg:'#dedcd2',
      }),roughness:0.77,
    }));
    plaque.name='Stratton Student Center Massachusetts Avenue nameplate';
    plaque.position.set(...point(signFace,4.65,0.045,3.10));
    plaque.rotation.y=Math.atan2(signFace.nx,signFace.nz);
    group.add(plaque);
    box(m.trim,signFace,1.0,8.3,0.052,0.142,2.875,2.93,color('#c1bbae'));
  }
  studFront(world,m);
}

function dormWall(m,f) {
  const {lo,hi,low,high,L,part}=f;
  panel(m.brick,f,lo,hi,low,high,brick.clone().multiplyScalar(0.90+0.19*hash1(f.x+f.z)));
  if(low<0.15) panel(m.stone,f,lo,hi,low,Math.min(high,0.49),underside,0.014);
  if(high>=part.top-.025) panel(m.stone,f,lo,hi,high-0.15,high,concrete,0.039);
  if(L<1.9||part.base>12) return;
  const count=Math.max(1,Math.round(L/2.76)),stride=L/count;
  for(let j=0;j<count;j++) {
    const u=(j+0.5)*stride,w=Math.min(1.25,stride*0.51);
    for(let floor=0;floor<=5;floor++) {
      const y0=1.09+floor*3.10,y1=y0+(floor===0?1.35:1.56),a=u-w/2,b=u+w/2;
      if(!openingFitsFace(f,a-.12,b+.12,y0-.10,y1+.17,0.055)) continue;
      for(const [left,right] of [[a,a+0.044],[b-0.044,b]]) box(m.trim,f,left,right,-0.012,0.052,y0,y1,metal);
      for(const [bottom,top] of [[y0,y0+0.049],[y1-0.045,y1]]) box(m.trim,f,a+0.044,b-0.044,-0.012,0.052,bottom,top,metal);
      panel(m.glass,f,a+0.042,b-0.042,y0+0.047,y1-0.043,glass.clone().multiplyScalar(0.74+hash1(u+f.z+3*floor)*0.23),0.031);
      box(m.trim,f,a+.042,b-.042,0.033,0.056,y0+0.67,y0+0.718,metal);
      box(m.stone,f,a-.11,b+.11,-0.023,0.086,y1,y1+0.16,cap);
      box(m.stone,f,a-.05,b+.05,-0.026,0.074,y0-.10,y0,concrete);
    }
  }
}

function porterGround(world,m,room) {
  // MIT's Amherst Alley photograph shows the glass room cantilevered from a continuous brick service base.
  const pad=rect(porter,-3.6,42.7,-1.77,16.45);
  slab(m.ground,pad,0.015,0.155,paving); walkable(world,pad,0.155);
  addWalls(m.brick,porterBase,0.14,room.base,brick,1,0,1,1);
  for(const u of [4.3,15.55,26.9,37.35]) {
    box(m.stone,porter,u-.27,u+.27,1.00,2.68,0.14,room.base,underside);
    world.addRail(...xz(porter,u,1.01),...xz(porter,u,2.65),0.14,room.base,0.54);
  }
  for(const u of [8.7,20.1]) {
    const bay=frame(...xz(porter,u,2.572),-porter.tx,-porter.tz);
    box(m.trim,bay,-1.29,1.29,-0.03,0.027,0.19,2.34,metal);
    for(let i=0;i<11;i++) box(m.trim,bay,-1.21,1.21,0.027,0.050,0.27+i*.177,0.315+i*.177,concrete.clone().multiplyScalar(.68));
    box(m.stone,bay,-1.43,1.43,-.055,.092,2.34,2.50,cap);
  }
  const {left,right,recess}=porterDoor;
  box(m.trim,porter,left+.09,right-.09,recess-.076,recess+.015,.157,2.53,porterSash);
  for(const [a,b] of [[left+.33,left+1.91],[left+2.01,left+3.58],[left+3.71,left+4.89],[left+5.0,right-.28]]) {
    box(m.glass,porter,a,b,recess-.095,recess-.074,.26,2.14,glass);
    box(m.glass,porter,a,b,recess-.093,recess-.074,2.20,2.45,glass);
    box(m.trim,porter,a+.12,b-.12,recess-.127,recess-.091,1.08,1.115,metal);
  }
  box(m.stone,porter,left-.045,right+.045,recess-.47,recess+.015,2.52,2.72,concrete);
  for (const u of [left+.68,(left+right)/2,right-.68]) {
    box(m.stone,porter,u-.21,u+.21,4.64,4.74,room.base-.05,room.base+.005,paleConcrete);
  }

  // A row of curb parking runs along the alley immediately in front of the covered base.
  const parking=rect(porter,-21.7,34.85,-5.44,-2.27);
  addFlatPoly(m.asphalt,parking,null,0.039,color('#ffffff'));
  const curb=rect(porter,-21.7,41.8,-2.33,-2.08);
  slab(m.ground,curb,0,0.17,paleConcrete);
  for(let j=0;j<=9;j++) {
    const u=-20.9+j*5.94;
    addFlatPoly(m.markings,rect(porter,u,u+.105,-4.56,-2.32),null,0.054,color('#dcdbcb'));
  }
  for(const j of [0,1,3,4,6,7]) {
    const [x,z]=xz(porter,-17.93+j*5.94,-3.76);
    world.site?.park(x,z,porter.tx,porter.tz,0.044,'Burton-Conner Amherst Alley',(x,z)=>pip(x,z,parking));
  }

  // The tucked west-end stair is integrated into the pedestal and leaves the alley sidewalk clear.
  for(let i=0;i<18;i++) {
    const y=0.155+(room.base-0.155)*(i+1)/18;
    const ring=rect(porter,-3.17,-0.62,5.24+i*.315,5.24+(i+1)*.315);
    slab(m.stone,ring,Math.max(.15,y-.42),y,concrete);
    walkable(world,ring,y);
  }
  const landing=rect(porter,-3.17,0.18,10.91,12.22);
  slab(m.stone,landing,room.base-.24,room.base,paleConcrete); walkable(world,landing,room.base);
  rail(world,m.trim,porter,-3.17,0.02,12.21,12.21,room.base);
  for(const u of [-3.17,-0.62]) {
    const run=10.91-5.24, rise=room.base-0.155;
    for(const [d,y] of [[0,0.155],[run/2,0.155+rise/2],[run,room.base]]) {
      box(m.trim,porter,u-.028,u+.028,5.24+d-.028,5.24+d+.028,y,y+.97,porterSash);
    }
    const lower=[point(porter,u-.024,5.24,1.12),point(porter,u+.024,5.24,1.12),
      point(porter,u+.024,5.24,1.08),point(porter,u-.024,5.24,1.08)];
    const upper=[point(porter,u-.024,10.91,room.base+.97),point(porter,u+.024,10.91,room.base+.97),
      point(porter,u+.024,10.91,room.base+.93),point(porter,u-.024,10.91,room.base+.93)];
    for(let j=0;j<4;j++) {
      const next=(j+1)%4;
      m.trim.quad(lower[next],lower[j],upper[j],upper[next],porterSash);
    }
    world.addRail(...xz(porter,u,5.25),...xz(porter,u,8.08),.15,2.67,.12);
    world.addRail(...xz(porter,u,8.08),...xz(porter,u,10.9),1.57,room.base+.97,.12);
  }
}

function porterCurtainWall(m,f,room) {
  const {lo,hi,low,high,L}=f;
  const sill = room.base + 0.54, head = room.top - 0.22;
  panel(m.stone,f,lo,hi,low,Math.min(high,room.base+.17),color('#959084'));
  panel(m.trim,f,lo,hi,Math.max(low,room.base+.17),Math.min(high,sill),porterSash);
  panel(m.trim,f,lo,hi,Math.max(low,head),high,porterSash);
  if(high <= sill || low >= head) return;
  const bays = Math.max(1,Math.round(L/2.09)), width=L/bays;
  const g0=Math.max(low,sill), g1=Math.min(high,head);
  for(let i=0;i<bays;i++) {
    const a=i*width, b=a+width;
    const left=Math.max(lo,a+.041), right=Math.min(hi,b-.041);
    panel(m.porterGlass,f,left,right,g0,g1,porterPane.clone().multiplyScalar(.94+.14*hash1(a+f.z)),.013);
    const mullion = Math.max(lo,a-.040);
    const mullionEnd = Math.min(hi,a+.041);
    if(mullionEnd>mullion) box(m.trim,f,mullion,mullionEnd,-.065,.038,g0,g1,porterSash);
  }
  if(hi >= L-.004) box(m.trim,f,Math.max(lo,L-.047),L,-.068,.038,g0,g1,porterSash);
  const topRail = room.top - 0.69;
  if(g0 < topRail && g1 > topRail+.04) box(m.trim,f,lo,hi,-.038,.024,topRail,topRail+.035,porterSash);
}

function burtonConner(world,m) {
  const parts=world.byRef.get('W51')?.parts.filter(p=>!world.data.B[p.i]?.westSiteStructure);
  const room=parts?.find(p=>p.base>2&&p.base<6&&p.area>700);
  if(!room)return;
  const walls=new Set();
  for(const f of exposedFaces(world,parts,'W51').sort((a,b)=>b.part.base-a.part.base)) {
    const {lo,hi,low,high}=f;
    if(f.part!==room) {
      // The two stair towers share a short section of the dorm wall below the parapet.
      const wall=[...xz(f,lo,0),...xz(f,hi,0),low,high].map(value=>Math.round(value*2000)).join(',');
      if(!walls.has(wall)) dormWall(m,f);
      walls.add(wall);
      continue;
    }
    porterCurtainWall(m,f,room);
  }
  for(const p of parts) addFlatPoly(m.roof,p.ring,p.holes,p.top,p===room?color('#c4c3b9'):roof);
  for (let i=0;i<4;i++) {
    const u=5.3+i*8.35;
    box(m.stone,porter,u,u+6.85,8.21,8.95,room.top,room.top+0.23,concrete);
    box(m.trim,porter,u+0.095,u+6.75,8.29,8.91,room.top+0.19,room.top+0.31,glass);
  }
  addFlatPoly(m.stone,room.ring,room.holes,room.base,underside,false);
  addFlatPoly(m.stone,room.ring,room.holes,room.base+.17,color('#827569'));
  addFlatPoly(m.stone,room.ring,room.holes,room.top-.25,color('#cfccc1'),false);
  for(const u of [3.25,11.78,20.28,28.77,37.25]) {
    box(m.stone,porter,u-.17,u+.17,2.55,2.89,room.base+.16,room.top-.25,paleConcrete);
    box(m.stone,porter,u-.132,u+.132,2.54,12.11,room.top-.43,room.top-.24,paleConcrete);
  }
  porterGround(world,m,room);
}

function westgateShuttle(world,m) {
  if(!world.byRef.has(westgateStopRef))return;
  const dark = color('#424a46'), canopy = color('#535651'), seat = color('#51453a');
  const pad = rect(shelter,-.13,7.98,-.04,3.17);
  addFlatPoly(m.ground,pad,null,.082,paving); walkable(world,pad,.082);
  const yAt = v => 2.80 - .13 * Math.abs((v-1.43)/1.43)**2;
  // Match the eight chords of the curved roof. The generic minimum
  // building thickness would otherwise extend well above this shelter.
  const roof = world.byRef.get(westgateStopRef).parts[0];
  const chord = 2.86/8;
  const height = (x,z) => {
    const v = ((x-shelter.x)*shelter.nx + (z-shelter.z)*shelter.nz) / (shelter.nx**2+shelter.nz**2);
    const t = THREE.MathUtils.clamp(v/chord,0,8), i = Math.min(7,Math.floor(t));
    return THREE.MathUtils.lerp(yAt(i*chord),yAt((i+1)*chord),t-i);
  };
  Object.assign(roof,{top:2.80,wallTop:2.80,roofHeight:height,baseHeight:(x,z)=>height(x,z)-.11});
  for (let i=0;i<8;i++) {
    const a=i*2.86/8,b=(i+1)*2.86/8;
    const p0=point(shelter,0,a,yAt(a)), p1=point(shelter,7.85,a,yAt(a));
    const p2=point(shelter,7.85,b,yAt(b)), p3=point(shelter,0,b,yAt(b));
    const lower = p => [p[0],p[1]-.11,p[2]];
    m.trim.quad(p1,p0,p3,p2,canopy);
    m.trim.quad(lower(p0),lower(p1),lower(p2),lower(p3),dark);
    m.trim.quad(p0,lower(p0),lower(p3),p3,dark);
    m.trim.quad(p2,lower(p2),lower(p1),p1,dark);
  }
  for(const v of [0,2.86]) box(m.trim,shelter,.0,7.85,v-.027,v+.027,2.55,2.68,dark);
  const back=.23, front=2.54, stationGlass=color('#77908b');
  const frameUs = [.27,2.68,5.12,7.55];
  for(const u of frameUs) box(m.trim,shelter,u-.047,u+.047,back-.042,back+.042,.08,yAt(back)-.07,dark);
  for(const u of [frameUs[0],frameUs.at(-1)]) {
    box(m.trim,shelter,u-.047,u+.047,front-.042,front+.042,.08,yAt(front)-.07,dark);
    for(const [low,high] of [[.32,.383],[1.21,1.26],[2.45,2.53]]) {
      box(m.trim,shelter,u-.035,u+.035,back,front,low,high,dark);
    }
    m.porterGlass.quad(point(shelter,u,back+.033,.385),point(shelter,u,front-.033,.385),
      point(shelter,u,front-.033,2.44),point(shelter,u,back+.033,2.44),stationGlass);
    world.addRail(...xz(shelter,u,back),...xz(shelter,u,front),.08,2.6,.10);
  }
  for (let i=1;i<frameUs.length;i++) {
    const a=frameUs[i-1],b=frameUs[i];
    for(const [low,high] of [[.32,.383],[1.21,1.26],[2.45,2.53]]) {
      box(m.trim,shelter,a,b,back-.034,back+.034,low,high,dark);
    }
    m.porterGlass.quad(point(shelter,a+.043,back,.385),point(shelter,b-.043,back,.385),
      point(shelter,b-.043,back,2.44),point(shelter,a+.043,back,2.44),stationGlass);
  }
  world.addRail(...xz(shelter,frameUs[0],back),...xz(shelter,frameUs.at(-1),back),.08,2.6,.10);
  for(const u of [1.09,3.98,6.95]) {
    box(m.trim,shelter,u-.039,u+.039,.56,1.03,.08,.52,dark);
  }
  for(let i=0;i<4;i++) {
    box(m.trim,shelter,.87,7.17,.53+i*.132,.63+i*.132,.49,.55,seat);
  }
  world.addRail(...xz(shelter,.87,.79),...xz(shelter,7.17,.79),.08,.55,.54);
  box(m.stone,shelter,-1.86,-.81,.66,1.29,0,.13,concrete);
  box(m.trim,shelter,-1.83,-.84,.69,1.26,.12,1.43,color('#bdbfb8'));
  box(m.trim,shelter,-1.46,-1.39,1.255,1.28,.67,.76,dark);
  world.addRail(...xz(shelter,-1.83,.975),...xz(shelter,-.84,.975),0,1.43,.58);
}

export function buildWestSiteDetails(world) {
  const group=new THREE.Group();group.name='Stratton, Burton-Conner and Westgate site details';
  if(!WEST_SITE_REFS.some(ref=>world.byRef.has(ref)))return;
  const m={stone:new Acc(),trim:new Acc(),glass:new Acc(),studGlass:new Acc(),studStone:new Acc(),porterGlass:new Acc(),brick:new Acc(true),
    roof:new Acc(true,world.groundTex.roof.size),ground:new Acc(true,3.9),
    asphalt:new Acc(true,world.groundTex.asphalt?.size??4),markings:new Acc()};
  stratton(world,m,group);
  burtonConner(world,m);
  westgateShuttle(world,m);
  const size=world.quality==='low'?128:256;
  const stepTexture=m.studStone.empty?null:new THREE.DataTexture(strattonStoneTile(size),size,size,THREE.RGBAFormat);
  if(stepTexture){
    stepTexture.colorSpace=THREE.SRGBColorSpace;
    stepTexture.wrapS=stepTexture.wrapT=THREE.RepeatWrapping;
    stepTexture.magFilter=THREE.LinearFilter;stepTexture.minFilter=THREE.LinearMipmapLinearFilter;
    stepTexture.generateMipmaps=true;stepTexture.needsUpdate=true;
  }
  for(const [key,name,material] of [
    ['stone','Formed concrete, terrace slabs and sash lintels',new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.86})],
    ['trim','Railing, glazing frames and service grilles',new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.70,metalness:0.13})],
    ['studStone','Stratton front stair stone',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94,map:stepTexture})],
    ['studGlass','Stratton reflective glazing',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.19,metalness:.31,envMapIntensity:1.08})],
    ['glass','Fitted Burton-Conner glazing',new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.33,metalness:0.29})],
    ['porterGlass','Porter Room and shuttle shelter clear glass',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.26,
      metalness:.19,transparent:true,opacity:.39,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true})],
    ['brick','Burton-Conner masonry and Porter Room support',campusBrickMaterial()],
    ['ground','Upper walkways, plaza stairs and Amherst Alley curb',new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.97,map:world.groundTex.concrete.map})],
    ['roof','Survey-based roof tiers',new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.96,map:world.groundTex.roof.map})],
    ['asphalt','Burton-Conner parking pavement',world.roadMat],
    ['markings','Burton-Conner curb parking stripes',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82})],
  ]) {
    if(m[key].empty)continue;
    const geometry=m[key].geometry();
    if(key==='studStone')geometry.setAttribute('uv',new THREE.Float32BufferAttribute(strattonStoneUV(m[key].pos,m[key].nor),2));
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;
    mesh.castShadow=key==='stone'||key==='trim'||key==='brick'||key==='roof';mesh.receiveShadow=true;group.add(mesh);
  }
  world.group.add(group);
  return group;
}
