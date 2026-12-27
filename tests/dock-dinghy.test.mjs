import test from 'node:test';
import assert from 'node:assert/strict';
import { TECH_LENGTH, dinghyProfile, placedRing } from '../js/dock-dinghy.js';
const area=r=>r.reduce((s,[x,z],i)=>{let [a,b]=r[(i+1)%r.length];return s+x*b-a*z;},0)/2;
function inRing([x,z],r){let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [ax,az]=r[i],[bx,bz]=r[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;}return inside;}
test('Tech Dinghy has documented length, tapered hull and open cockpit',()=>{
 const {rim,bottom,cockpit}=dinghyProfile();
 assert.equal(rim[0][1]-Math.min(...rim.map(p=>p[1])),TECH_LENGTH);
 assert.ok(area(rim)>area(bottom)&&area(bottom)>0);
 assert.ok(area(rim)>area(cockpit)&&area(cockpit)>0);
 for(const p of [...bottom,...cockpit])assert.ok(inRing(p,rim));
});
test('representative dock boats fit all existing rows without overlap',()=>{
 const {rim}=dinghyProfile(); let boats=[];
 for(const [start,end,d,reverse] of [[2,24,2.2,false],[2.5,24,8.9,true],[29,61,8.8,true],[70,98,8.8,true],[125,155,8.7,true],[143,155,2.3,false]]){
   for(let u=start;u<end;u+=1.83){
    const ring=placedRing(rim,u,d,reverse);
    assert.equal(Math.sign(area(ring)),reverse?-1:1);
    const box=[Math.min(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[1]))+.12];
    assert.ok(box[0]>0&&box[1]<159.2&&box[2]>0&&box[3]<11.28);
    for(const b of boats)assert.ok(box[1]<b[0]||box[0]>b[1]||box[3]<b[2]||box[2]>b[3]);
    boats.push(box);
   }
 }
 assert.ok(boats.length>60);
});
