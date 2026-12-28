import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOBBY7_FLUTES, LOBBY7_PROFILE, lobby7FluteRadius, lobby7ShaftRings, lobby7BaseRings, lobby7ShaftNormal } from '../js/lobby7-column-profile.mjs';

test('twenty-four rounded flutes, preserved envelope, continuous normals',()=>{
  const pitch=2*Math.PI/LOBBY7_FLUTES;
  for(let k=0;k<LOBBY7_FLUTES;k++) {
    const ridge=lobby7FluteRadius(k*pitch);
    const groove=lobby7FluteRadius((k+.5)*pitch);
    assert.ok(Math.abs(ridge.radius-1)<1e-10 && Math.abs(ridge.derivative)<1e-10);
    assert.ok(Math.abs(groove.radius-.935)<1e-10 && Math.abs(groove.derivative)<1e-10);
    const q=(k+.27)*pitch;
    const diff=(lobby7FluteRadius(q+1e-6).radius-lobby7FluteRadius(q-1e-6).radius)/2e-6;
    assert.ok(Math.abs(diff-lobby7FluteRadius(q).derivative)<1e-6);
  }
});

test('visual shaft and base meet at the unchanged radius and taper; bounded vertex counts',()=>{
  for(const quality of ['low','high']) {
    const rings=lobby7ShaftRings(12.4,quality),base=lobby7BaseRings(quality);
    const n=rings[0].length;
    assert.equal(n,quality==='low'?96:144);
    assert.equal(base.at(-1).length,n);
    for(let i=0;i<n;i++) {
      const a=rings[0][i],b=base.at(-1)[i];
      assert.ok(Math.hypot(...a.slice(0,3).map((x,k)=>x-b[k]))<1e-10);
      assert.ok(Math.abs(Math.hypot(rings.at(-1)[i][0],rings.at(-1)[i][2])-.87)<1e-10);
    }
    for (const [k,row] of rings.entries()) for(const [i,p] of row.entries()) {
      const norm=lobby7ShaftNormal(rings,k,i,.72);
      assert.ok(Math.abs(Math.hypot(...norm)-1)<1e-10);
      assert.ok(norm[0]*p[0]+norm[2]*p[2] > .30);
      assert.ok(Math.hypot(p[0],p[2])<=1+1e-10);
    }
    for(const family of [rings,base]) for(let k=0;k<family.length-1;k++) for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      for(const [a,b,c] of [[family[k][i],family[k+1][j],family[k][j]],[family[k][i],family[k+1][i],family[k+1][j]]]) {
        const u=b.slice(0,3).map((v,k)=>v-a[k]),v=c.slice(0,3).map((v,k)=>v-a[k]);
        const x=u[1]*v[2]-u[2]*v[1],z=u[0]*v[1]-u[1]*v[0];
        assert.ok(x*a[0]+z*a[2]>0,'face winding remains outward');
      }
    }
    assert.ok((rings.length+base.length-2)*n*2*4<=32000);
  }
  assert.equal(LOBBY7_PROFILE[0][0],.34);
  assert.equal(Math.max(...LOBBY7_PROFILE.map(p=>p[1])),1.28);
  assert.equal(LOBBY7_PROFILE.at(-1)[0],.75);
});

test('only Lobby7 exterior opts in, shared 48-segment collision and building 10 unchanged',()=>{
  const s=readFileSync(new URL('../js/landmarks.js',import.meta.url),'utf8');
  assert.match(s,/ionicColumn\([^\n]+y0, colH, 0\.72, true\)/);
  assert.match(s,/ionicColumn\([^\n]+y0, colH, 0\.79\)/);
  assert.match(s,/const seg = 48;/);
  assert.match(s,/solidCylinder\(y0 \+ baseH, top \+ 0\.36, r \* 0\.94\)/);
  const interior=readFileSync(new URL('../js/corridor-lobbies.js',import.meta.url),'utf8');
  assert.match(interior,/LatheGeometry\(profile,48\)/);
});
