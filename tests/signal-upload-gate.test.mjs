import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { signalState, signalUploadGate } from '../js/signal-upload-gate.mjs';

test('signal upload gate initializes and only repacks on a head transition, including jumps and rewind',()=>{
  const heads=[{phase:0},{phase:15},{phase:7.25}];
  const gate=signalUploadGate(heads);
  assert.deepEqual(gate(0),['green','red','green']);
  assert.equal(gate(.001),null);
  assert.deepEqual(gate(3.75),['green','red','amber']);
  assert.equal(gate(4),null);
  assert.deepEqual(gate(11),['amber','red','red']);
  assert.deepEqual(gate(30),['green','red','green']);
  assert.equal(gate(0),null);
  assert.deepEqual(gate(14),['red','red','red']);
  assert.deepEqual(gate(0),['green','red','green']);
  const rebuilt=signalUploadGate(heads);
  assert.deepEqual(rebuilt(0),['green','red','green']);
  assert.deepEqual(signalUploadGate([])(0),[]);
});

test('30-second phase cycle preserves legacy lens output while avoiding inactive frames',()=>{
  // Representative junction phases, including paired signal heads.
  const heads=Array.from({length:30},(_,i)=>[{phase:i+.13},{phase:i+15.13}]).flat();
  const gate=signalUploadGate(heads);
  let state=null,uploads=0,frames=0;
  for(let f=0;f<1800;f++){
    const t=f/60, updated=gate(t);
    if(updated){state=updated.slice();uploads++;}
    const expected=heads.map(({phase})=>{
      const cycle=(t+phase)%30;
      return cycle<11?'green':cycle<14?'amber':'red';
    });
    assert.deepEqual(state,expected);
    assert.deepEqual(state,heads.map(({phase})=>signalState(t,phase)));
    frames++;
  }
  assert.ok(uploads>=30&&uploads<180);
  assert.ok(uploads*3*heads.length<frames*3*heads.length*.1);
});

test('mapped major-road junction phase workload: avoid over 85% of lens repacks',()=>{
  const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
  const major=new Set(['primary','secondary','tertiary','trunk']);
  const nodes=new Map();
  for(const r of data.R){
    if(!major.has(r.k))continue;
    for(let i=0;i<r.p.length;i+=2){
      const key=Math.round(r.p[i]/2)+','+Math.round(r.p[i+1]/2);
      const a=nodes.get(key)||{x:r.p[i],z:r.p[i+1],roads:new Set(),dirs:[]};
      nodes.set(key,a);a.roads.add(r);
      for(const j of [i+2,i-2])if(j>=0&&j<r.p.length){
        const dx=r.p[j]-r.p[i],dz=r.p[j+1]-r.p[i+1],len=Math.hypot(dx,dz);
        if(len>.1)a.dirs.push([dx/len,dz/len]);
      }
    }
  }
  // This includes map-derived candidates before clearance and pole-spacing filters,
  // a deterministic phase stress test rather than a claim about live head count.
  const candidates=[...nodes.values()].filter(a=>a.roads.size>=2&&a.dirs.length>=3&&a.dirs.some(([dx,dz])=>Math.abs(dx*a.dirs[0][1]-dz*a.dirs[0][0])>.7));
  const heads=candidates.flatMap(({x,z})=>{
    const q=Math.sin((x*.37+z)*127.1+311.7)*43758.5453,phase=(q-Math.floor(q))*30;
    return [{phase},{phase:phase+15}];
  });
  assert.equal(heads.length,98);
  const gate=signalUploadGate(heads);
  let uploads=0;
  for(let frame=0;frame<1800;frame++)if(gate(frame/60))uploads++;
  assert.equal(uploads,269);
  assert.ok(uploads/1800<.15);
});
