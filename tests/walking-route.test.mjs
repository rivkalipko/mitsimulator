import test from 'node:test';
import assert from 'node:assert/strict';
import {previewWalkingRoute} from '../js/walking-route.mjs';
import {readFileSync} from 'node:fs';
const p=(coords,links=[[],[]])=>({p:Float32Array.from(coords),links});
test('routing follows actual turns and connected endpoints, never crosses direct obstacle',()=>{
 const paths=[p([0,0,0,100],[[],[[1,0]]]),p([0,100,100,100],[[[0,1]],[]])];
 const route=previewWalkingRoute(paths,{x:0,z:10},{x:90,z:100},()=>true,3);
 assert(route); assert.equal(route.distance,180);
 assert(route.points.some(q=>q.x===0&&q.z===100));assert(route.points.every(q=>q.x===0||q.z===100));
});
test('two projections on same segment use their short path, not detour to endpoint',()=>{
 const route=previewWalkingRoute([p([0,0,100,0])],{x:20,z:2},{x:30,z:2},()=>true,5);
 assert.equal(route.distance,14);
});
test('reject disconnected graph and invalid or blocked connectors',()=>{
 const paths=[p([0,0,0,100]),p([100,0,100,100])];
 const a={x:0,z:0},b={x:100,z:100};
 assert.equal(previewWalkingRoute(paths,a,b,()=>true,5),null);
 assert.equal(previewWalkingRoute(paths,a,a,()=>false,5),null);
 assert.equal(previewWalkingRoute(paths,null,b,()=>true),null);
});
test('map preview is optional and disabled in timed activities; no new instant travel',()=>{
 const s=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 assert.match(s,/mapRoute'\)\.disabled = !waypoint \|\| travelLocked/);
 const i=s.indexOf("$('mapRoute').onclick"),j=s.indexOf("$('mapClear').onclick",i);
 assert.match(s.slice(i,j),/previewWalkingRoute\(world\.walkPaths,player,waypoint,routeConnector\)/);
 assert.doesNotMatch(s.slice(i,j),/teleport|waypoint\s*=/);
 assert.match(s,/No connected mapped walk found/);
});

test('checked interior crossing links paths without matching endpoints',()=>{
 const paths=[p([0,0,100,0]),p([50,-50,50,50])];
 const route=previewWalkingRoute(paths,{x:5,z:0},{x:50,z:40},()=>true,3);
 assert(route);assert.equal(route.distance,85);
 assert(route.points.some(q=>q.x===50&&q.z===0));
});
test('local gap bridge requires same collision check as approaches',()=>{
 const paths=[p([0,0,50,0]),p([51,-30,51,30])];
 const start={x:5,z:0},finish={x:51,z:20};
 const ok=previewWalkingRoute(paths,start,finish,()=>true,3);
 assert(ok);assert.equal(ok.distance,66);
 const blocked=previewWalkingRoute(paths,start,finish,(a,b)=>!(a.x===50&&b.x===51),3);
 assert.equal(blocked,null);
});
test('no shortcut between paths separated beyond two meters',()=>{
 const paths=[p([0,0,50,0]),p([53,-30,53,30])];
 assert.equal(previewWalkingRoute(paths,{x:5,z:0},{x:53,z:20},()=>true,3),null);
});
