import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tourGuideRows} from '../js/tour-guide.js';
import {readFileSync} from 'node:fs';
const tour = [{id:'killian',name:'Killian Court'},{id:'lobby7',name:'Lobby 7',ref:'7'},
  {id:'dome',name:'Top of the Great Dome'},{id:'corridor',name:'Infinite Corridor'},
  {id:'briggs',name:'Briggs Field',area:'Briggs Field'},{id:'bridge',name:'Harvard Bridge'}];
const places = [{name:'Killian Court',ref:'',x:1,z:2},{name:'Lobby 7',ref:'7',x:3,z:4,entry:{}},
  {name:'Great Dome · Lobby 10',ref:'10',x:5,z:6},{name:'Briggs Field',ref:'',x:7,z:8},
  {name:'Harvard Bridge',ref:'',x:9,z:10}];
test('journal preserves old flags, puts incomplete first and counts only current tour',()=>{
 const flags=Object.freeze({lobby7:true,bridge:1,obsolete:true});
 const j=tourGuideRows(tour,flags,places);
 assert.equal(j.count,2);assert.equal(j.total,6);
 assert.deepEqual(j.rows.map(r=>r.id),['killian','dome','corridor','briggs','lobby7','bridge']);
 assert.deepEqual(flags,{lobby7:true,bridge:1,obsolete:true});
});
test('special objectives guide to outdoor approaches and never directly to a roof or interior',()=>{
 const {rows}=tourGuideRows(tour,{},places);
 const dome=rows.find(r=>r.id==='dome'),corridor=rows.find(r=>r.id==='corridor');
 assert.equal(dome.place,places[2]);assert.equal(dome.button,'Mark approach');assert.match(dome.hint,/Climb/);
 assert.equal(corridor.place,places[1]);assert.equal(corridor.button,'Mark approach');assert.match(corridor.hint,/Action/);
 assert.equal(rows.find(r=>r.id==='bridge').place,places[4]);
 assert.equal(rows.find(r=>r.id==='briggs').place,places[3]);
});
test('missing destinations and interior state disable marking without affecting achievement',()=>{
 const j=tourGuideRows(tour,{killian:true},[],true);
 assert.equal(j.count,1);assert(j.rows.every(r=>!r.canMark && r.place===null));
 const inside=tourGuideRows(tour,{},places,true);
 assert(inside.rows.every(r=>!r.canMark));assert(inside.rows.every(r=>r.place));
});
test('real tour uses standard map selector, not direct teleport or award',()=>{
 const s=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 const start=s.indexOf("} else if (panelTab === 'Campus tour')");
 const end=s.indexOf("} else {",start+1);
 const code=s.slice(start,end);
 assert.match(code,/openMap\(\)/);assert.match(code,/selectDestination\(place.x, place.z, place\)/);
 assert.doesNotMatch(code,/teleport\(|unlock\(|saveProgress\(/);
 assert.match(code,/row\?\.canMark \|\| inside \|\| state !== 'play'/);
});
