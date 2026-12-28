import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {ashdownAuditPlan} from '../js/ashdown-facade.mjs';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const src=readFileSync(new URL('../js/north-building-audit.js',import.meta.url),'utf8');
const parts=data.B.filter(b=>b.ref==='NW35');
test('actual mapped three- and five-storey Ashdown shells have exactly three/five window rows',()=>{
 for(const b of parts.filter(b=>!b.m)){
  const plan=ashdownAuditPlan(b,0,b.h);
  assert.equal(plan.rows.length,b.h===18?5:3);
  for(const y of plan.rows)assert.ok(y-.82>0&&y+.82<b.h);
  assert.deepEqual(plan.rows.slice(1),ashdownAuditPlan(b,0,b.h,true).rows);
 }
 for(const b of parts.filter(b=>b.m>=10.8)){
  const plan=ashdownAuditPlan(b,b.m,b.h);
  assert.equal(plan.rooftop,true);assert.equal(plan.rows.length,0);
  assert.equal(plan.role,'aluminum');
 }
});
test('custom audit actually consumes corrected rows and material roles',()=>{
 const i=src.indexOf('function ashdown(s, f, src)'),j=src.indexOf('\nfunction townhouse',i);
 const renderer=src.slice(i,j);assert.match(src,/case 'NW35': ashdown\(s,f,src\)/);
 const calls=[];
 const color=()=>({multiplyScalar(){return this;}});
 const track=n=>(...args)=>{calls.push([n,args]);};
 const run=new Function('ashdownAuditPlan','inward','C','panel','glass','metal','stripe','brick','punches','cap','palette',renderer+'\nreturn ashdown;')(
  ashdownAuditPlan,()=>false,color,track('panel'),track('glass'),track('metal'),track('stripe'),track('brick'),track('punches'),track('cap'),{silver:color(),bottom:color()});
 const s={skin:{},trim:{}};
 for(const b of parts.filter(b=>!b.m||b.mat==='glass')){
  calls.length=0;
  const f={L:12,lo:0,hi:12,low:b.m??0,high:b.h,part:{base:b.m??0,top:b.h,ref:'NW35'}};
  run(s,f,b);
  if(b.mat==='glass'){assert.ok(calls.some(c=>c[0]==='glass'));assert.ok(!calls.some(c=>c[0]==='brick'));continue;}
  assert.ok(calls.some(c=>c[0]===(b.mat==='brick'?'brick':'metal')));
  assert.deepEqual(calls.find(c=>c[0]==='punches')[1][2],ashdownAuditPlan(b,f.low,f.high).rows);
 }
});