import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nearbyTourStop, groundTourVisit, tourGuideRows} from '../js/tour-guide.js';
import {readFileSync} from 'node:fs';
const tour=[{id:'lobby7',name:'Lobby 7',ref:'7'},{id:'corridor',name:'Infinite Corridor'},{id:'dome',name:'Dome'},{id:'missing',name:'Missing'}];
const places=[{ref:'7',x:3,z:4},{ref:'10',x:12,z:0}];
test('nearest unvisited approach excludes old flags, missing/disabled destinations',()=>{
 const j=tourGuideRows(tour,{lobby7:true},places);
 assert.equal(nearbyTourStop(j,{x:0,z:0}).row.id,'corridor');
 assert.equal(nearbyTourStop(j,{x:0,z:0}).distance,5);
 assert.equal(nearbyTourStop(j,{x:12,z:0}).row.id,'dome');
 assert.equal(nearbyTourStop(tourGuideRows(tour,{},places,true),{x:0,z:0}),null);
 assert.equal(nearbyTourStop(tourGuideRows(tour,{lobby7:true,corridor:true,dome:true},places),{x:0,z:0}),null);
 assert.equal(nearbyTourStop(j,{x:NaN,z:0}),null);
});
test('ordinary visits require near-grade feet and cannot be earned swimming',()=>{
 assert(groundTourVisit({y:5},3)); assert(groundTourVisit({y:18.7},18));
 assert(!groundTourVisit({y:40},0)); assert(!groundTourVisit({y:1,swimming:true},1));
 assert(!groundTourVisit({y:NaN},0)); assert(!groundTourVisit({y:0},NaN));
});
test('real journal uses nearest approach with existing map button and ground visit guards',()=>{
 const s=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 assert.match(s,/nearbyTourStop\(journal, player\)/);
 assert.match(s,/Nearby unfinished stop/); assert.match(s,/direct to approach/);
 assert.match(s,/s\.ref\) hit = atGrade/);assert.match(s,/s\.area\) hit = atGrade/);
 assert.match(s,/Math\.abs\(player\.y - world\.bridge\.roadHeightAt\(player\.x, player\.z\)\) <= 2/);
});
