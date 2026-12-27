import test from 'node:test';
import assert from 'node:assert/strict';
import { soccerGoalLayout, soccerGoalNet } from '../js/soccer-goals.js';
import {readFileSync} from 'node:fs';

test('goals match both painted grass practice pitch ends and regulation opening',()=>{
  const d=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url)));
  const fields=d.P.filter(({p,s,sf})=>s==='soccer'&&sf==='grass'&&p.length===8&&p[0]<-400&&p[0]>-820&&p[1]>215&&p[1]<440);
  assert.equal(fields.length,2);
  for(const {p} of fields){
    const first=Math.hypot(p[2]-p[0],p[3]-p[1]),last=Math.hypot(p[6]-p[0],p[7]-p[1]);
    const a=Math.max(first,last)/2-1,b=Math.min(first,last)/2-1;
    const goals=soccerGoalLayout(a,b);
    assert.equal(goals.length,2);
    for(const g of goals){
      assert.equal(g.u,g.sign*a);assert.equal(g.half*2,7.32);assert.equal(g.height,2.44);
      assert.ok(g.sign*(g.rear-g.u)>0);
      assert.ok(g.half+g.tube<b);
    }
  }
  assert.deepEqual(soccerGoalLayout(0,0),[]);
});

test('net line mesh is bounded, low quality sparser and goal opening unobstructed',()=>{
  for(const g of soccerGoalLayout(50,30)){
    const low=soccerGoalNet(g,'low'),high=soccerGoalNet(g,'high');
    assert.ok(low.length<high.length&&high.length<250);
    for(const arr of [low,high]){
      assert.equal(arr.length%2,0);
      for(const [u,y,v] of arr){
        assert.ok([u,y,v].every(Number.isFinite));
        assert.ok(g.sign*(u-g.u)>=-1e-8&&g.sign*(g.rear-u)>=-1e-8);
        assert.ok(y>=.06-1e-8&&y<=g.height+1e-8);
        assert.ok(Math.abs(v)<=g.half+1e-8);
      }
      for(let j=0;j<arr.length;j+=2){
        const a=arr[j],b=arr[j+1];
        // No segment is stretched across the front opening below the crossbar.
        assert.ok(Math.abs(a[0]-g.u)>1e-8||Math.abs(b[0]-g.u)>1e-8||a[1]===g.height||Math.abs(a[2])===g.half);
      }
    }
  }
});
