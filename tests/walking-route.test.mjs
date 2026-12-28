import test from 'node:test';
import assert from 'node:assert/strict';
import {previewWalkingRoute,addShortMappedWalks} from '../js/walking-route.mjs';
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
 assert.match(s.slice(i,j),/previewWalkingRoute\(mappedWalks,player,waypoint,routeConnector\)/);
 assert.doesNotMatch(s.slice(i,j),/teleport|waypoint\s*=/);
 assert.match(s,/No connected mapped walk found/);
});

test('short mapped steps and paths connect an omitted T-chain if checked',()=>{
 const paths=[p([0,0,20,0]),p([30,-20,30,20])];
 const roads=[{k:'footway',p:[20,0,24,0]},{k:'steps',p:[24,0,26,0]},{k:'footway',p:[26,0,30,0]}];
 const a={x:5,z:0},b={x:30,z:18};
 const augmented=addShortMappedWalks(paths,roads,a,b,()=>true);
 assert.equal(paths.length,2);assert.equal(augmented.length,5);
 assert.equal(previewWalkingRoute(paths,a,b,()=>true,2),null);
 const route=previewWalkingRoute(augmented,a,b,()=>true,2);
 assert(route);assert.equal(route.distance,43);
 const blocked=addShortMappedWalks(paths,roads,a,b,(from,to)=>!(from.x===24&&to.x===26));
 assert.equal(previewWalkingRoute(blocked,a,b,()=>true,2),null);
});
test('raw long ways and styles not used, distant short paths not sampled',()=>{
 const paths=[p([0,0,20,0])],a={x:0,z:0},b={x:20,z:0};
 let checks=0;
 const q=addShortMappedWalks(paths,[{k:'road',p:[5,0,6,0]},{k:'footway',p:[0,5,100,5]},{k:'steps',p:[500,20,501,20]}],a,b,()=>{checks++;return true});
 assert.equal(q,paths);assert.equal(checks,0);
});
test('route-only augmentation called with existing walkingHeight sampler',()=>{
 const s=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 assert.match(s,/addShortMappedWalks\(world.walkPaths,world.data.R,player,waypoint,routeConnector\)/);
 assert.match(s,/Math.ceil\(Math.hypot\(to.x-from.x,to.z-from.z\)\/\.45\)/);
});
