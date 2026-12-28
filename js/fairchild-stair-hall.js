import * as THREE from 'three';
import { stairHallLevels } from './fairchild-stair-plan.mjs';

// Retain the mapped wall collider and build a shallow optical scene
// slightly recessed from it. Depth writes on the solid backdrop hide
// unrelated internal building geometry through this closed facade.
export function drawFairchildStairHall(building, trim, backing, glow, glaze) {
  const [ax,az,bx,bz]=[20.8,-208.6,23,-203.4],L=Math.hypot(bx-ax,bz-az);
  const tx=(bx-ax)/L,tz=(bz-az)/L,nx=-tz,nz=tx;
  const C=hex=>new THREE.Color(hex);
  const beige=C('#b7b1a0'), gray=C('#777875'), bronze=C('#3f4748'), plaster=C('#9c9b8d');
  const red=C('#984e35'), stair=C('#c7bfaa'), rails=C('#464947');
  const P=(u,y,d)=>[ax+tx*u+nx*d,y,az+tz*u+nz*d];
  const panel=(a,u0,u1,y0,y1,d,c)=>{
    if(u1-u0<.006||y1-y0<.006)return;
    // Existing outline is clockwise; nx=-tz,nz=tx, opposite standard
    // horizontal × vertical winding, so explicitly face the plaza.
    for(const [u,y] of [[u0,y0],[u0,y1],[u1,y1],[u0,y0],[u1,y1],[u1,y0]])
      a.v(...P(u,y,d),nx,0,nz,c);
  };
  const slash=(a,u0,y0,u1,y1,thick,d,c)=>{
    const v=[[u0,y0],[u0,y0+thick],[u1,y1+thick],[u1,y1]];
    a.quad(...v.map(([u,y])=>P(u,y,d)),c);
  };
  // Structural frame edges and backing, entirely inside the original
  // footprint except the shallow facade mullion relief (at most 6cm).
  panel(backing,0,L,0,building.wallTop,-.60,gray);
  panel(trim,0,.19,0,building.wallTop,.012,beige);
  panel(trim,L-.19,L,0,building.wallTop,.012,beige);
  panel(trim,.19,L-.19,0,0.83,.012,beige);
  panel(trim,.19,L-.19,building.wallTop-.30,building.wallTop,.012,beige);
  const rows=stairHallLevels(building.wallTop);
  for(const [i,{low,high}] of rows.entries()){
    const sill=low+.14,head=high-.14,h=head-sill;
    panel(trim,.15,L-.15,low-.11,low+.12,.024,beige);
    panel(glow,.20,L-.20,sill+.035,head-.015,-.53,plaster.clone().multiplyScalar(i%3===0?.89:1));
    // Photo shows the broad orange staircase running from lower left
    // to upper right at every level, with a return flight to the landing.
    const a=.27,b=L-.27,u=L*.42;
    slash(backing,a,sill+h*.16,u,sill+h*.16,.29,-.31,red);
    slash(backing,u,sill+h*.16,b,sill+h*.79,.31,-.31,red);
    slash(backing,a,sill+h*.43,u,sill+h*.06,.20,-.34,red.clone().multiplyScalar(.72));
    slash(backing,a,sill+h*.32,u,sill+h*.32,.13,-.25,stair);
    slash(backing,u,sill+h*.32,b,sill+h*.90,.15,-.25,stair);
    // Rail line/posts are seen inside, behind the existing glass, not
    // accessible exterior rails or extra collisions.
    slash(backing,a,sill+h*.48,u,sill+h*.48,.048,-.20,rails);
    slash(backing,u,sill+h*.48,b,sill+h*.97,.048,-.20,rails);
    for(let j=0;j<=7;j++){
      const t=a+(b-a)*j/7, y=sill+h*(t<=u?.34:.34+.55*(t-u)/(b-u));
      panel(backing,t-.015,t+.015,y,Math.min(head-.04,y+.54),-.205,rails);
    }
    // Clear gray front glazing retains the street reflection and
    // blends a real depth-separated stair image; opaque floor bands
    // and corner pillars define the historical rhythm.
    panel(glaze,.20,L-.20,sill,head,0,C('#8a9b98'));
    for(let j=0;j<=5;j++){
      const t=.20+(L-.40)*j/5;
      panel(trim,t-.029,t+.029,sill,head,.040,bronze);
    }
    panel(trim,.20,L-.20,sill,sill+.045,.044,bronze);
    panel(trim,.20,L-.20,head-.045,head,.044,bronze);
    if(i===0){
      // Ground-level door seen in photos remains closed and decorative,
      // with the existing exterior grade and vestibule untouched.
      const c=L*.73,w=1.28;
      panel(trim,c-w/2,c+w/2,sill,sill+2.55,.046,bronze);
      panel(glaze,c-w/2+.065,c+w/2-.065,sill+.07,sill+2.46,.048,C('#87948f'));
      panel(trim,c-.019,c+.019,sill+.06,sill+2.48,.050,bronze);
    }
  }
  panel(trim,.15,L-.15,building.wallTop-.44,building.wallTop-.22,.024,beige);
}
