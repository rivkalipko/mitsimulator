import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CREW_LENGTH, CREW_SEATS, seatZ, oarSide, shellHalfWidth, crewPose, DRIVE_FRACTION, OAR_LOCK_X, OAR_LOCK_Y, OAR_BLADE_X} from '../js/rowing-crew.mjs';
const pose = t => crewPose(t,{});
test('shell fine ends, widest cockpit, alternating seats',()=>{
  assert.equal(CREW_LENGTH,17);
  assert.ok(shellHalfWidth(0)>.27); assert.ok(shellHalfWidth(8.5)<.02);
  for(let x=0;x<8.5;x+=.1){assert.equal(shellHalfWidth(-x),shellHalfWidth(x));assert.ok(shellHalfWidth(x)>=shellHalfWidth(x+.1));}
  assert.equal(CREW_SEATS,8);
  for(let i=0;i<CREW_SEATS;i++){assert.ok(Math.abs(seatZ(i))<CREW_LENGTH/2);assert.equal(Math.abs(oarSide(i)),1); if(i)assert.notEqual(oarSide(i),oarSide(i-1));}
});
test('short drive, long feathered recovery; water clearance and bowward sliding seat',()=>{
  const catchPose=pose(0), drive=pose(.35), release=pose(DRIVE_FRACTION*2), recovery=pose(1.35);
  assert.ok(catchPose.sweep>release.sweep,'drive sweeps blade sternward');
  assert.ok(catchPose.slide<release.slide);
  assert.ok(catchPose.lean<release.lean,'body opens from catch to release');
  assert.equal(drive.feather,0);
  assert.ok(OAR_LOCK_Y+Math.sin(drive.elevation)*OAR_BLADE_X<0,'blade enters water in drive');
  assert.ok(recovery.feather>1.4);
  assert.ok(OAR_LOCK_Y+Math.sin(recovery.elevation)*OAR_BLADE_X>0,'blade clears water on recovery');
  assert.ok(OAR_LOCK_X>.5,'fixed pivot outside hull');
});
test('periodic bounded pose, no churn from returned pose object',()=>{
  const reuse={};
  for(let t=0;t<2;t+=.017){
    assert.equal(crewPose(t,reuse),reuse);
    const again=pose(t+2);
    for(const k in reuse){assert.ok(Number.isFinite(reuse[k]));assert.ok(Math.abs(reuse[k]-again[k])<1e-10);}
    assert.ok(Math.abs(reuse.sweep)<=.73);
  }
});
test('boat uses shared moving instances without changing wake or travel speed',()=>{
  const s=readFileSync(new URL('../js/traffic.js',import.meta.url),'utf8');
  assert.match(s,/new THREE.InstancedMesh\(oarG, mat, CREW_SEATS\)/);
  assert.match(s,/new THREE.InstancedMesh\(rowerG, mat, CREW_SEATS\)/);
  assert.match(s,/stern = b.crew \? 8.55 : 2.12/);
  assert.match(s,/v: crew \? 4.2 : 1.6 \+ Math.random\(\)/);
  assert.match(s,/this.updateWakes\(dt\)/);
});

test('both port and starboard blades sweep sternward around separate locks',()=>{
  for(let i=0;i<CREW_SEATS;i++){
    const side=oarSide(i), z=seatZ(i);
    const point = p => {
      // Same YZX Euler local +X blade center as poseCrew.
      const yaw=(side<0?Math.PI:0)-side*p.sweep, up=p.elevation;
      return {x:side*OAR_LOCK_X+OAR_BLADE_X*Math.cos(up)*Math.cos(yaw),
              y:OAR_LOCK_Y+OAR_BLADE_X*Math.sin(up),
              z:z-OAR_BLADE_X*Math.cos(up)*Math.sin(yaw)};
    };
    const start=point(pose(0)), finish=point(pose(DRIVE_FRACTION*2));
    assert.ok(start.z>z&&finish.z<z);
    assert.ok(start.x*side>OAR_LOCK_X&&finish.x*side>OAR_LOCK_X);
    for(let t=0;t<2;t+=.03){
      const p=point(pose(t));
      assert.ok(Math.hypot(p.x,p.y-.4,p.z)<10.2-.3,'blade motion stays within fixed mesh culling bound');
    }
  }
});
