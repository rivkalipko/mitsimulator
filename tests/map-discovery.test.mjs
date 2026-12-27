import assert from 'node:assert/strict';
import {test} from 'node:test';
import {discoveryCategories,bindMapDiscovery} from '../js/map-discovery.js';

const lobby={ref:'7',name:'Lobby 7',x:10,z:20,entry:{x:10,z:20}};
const atrium={ref:'46',name:'B46',x:30,z:40,entry:{x:30,z:40}};
const dome={ref:'10',name:'Dome',x:100,z:20};
const river={ref:'',name:'Harvard Bridge',x:200,z:10};
const field={ref:'',name:"Fran O'Brien Field",x:-120,z:30};
const places=[lobby,atrium,dome,river,field];

test('categories preserve exact directory objects, omit missing/unmodeled destinations',()=>{
 const categories=discoveryCategories(places);
 assert.deepEqual(categories.map(c=>c.id),['icons','interiors','athletics','outdoors']);
 assert.equal(categories[1].results[0].place,lobby);
 assert.equal(categories[1].results[1].place,atrium);
 assert.equal(categories[2].results[0].place,field);
 assert.equal(categories[3].results[0].place,river);
 assert(!discoveryCategories([{ref:'7',name:'Lobby 7'}]).some(g=>g.id==='interiors'));
});
function fixture(){
 const doc={createElement:()=>new E()};
 class E{constructor(){this.ownerDocument=doc;this.value='';this.hidden=false;this.children=[];this.events={};}
 append(el){this.children.push(el)}replaceChildren(){this.children=[]}addEventListener(k,f){this.events[k]=f}fire(k){this.events[k]?.()}}
 const select=new E(),list=new E(),picked=[];let focus=0,redraw=0;
 const reset=bindMapDiscovery(select,list,places,p=>picked.push(p),()=>focus++,()=>redraw++);
 return {select,list,picked,reset,focus:()=>focus,redraw:()=>redraw};
}
test('native change reveals choices, activation picks correct destination and resets',()=>{
 const f=fixture();assert(f.list.hidden);assert.equal(f.select.children.length,4);
 f.select.value='interiors';f.select.fire('change');assert(!f.list.hidden);assert.equal(f.list.children.length,2);assert.equal(f.redraw(),1);
 f.list.children[1].fire('click');assert.equal(f.picked[0],atrium);assert(f.list.hidden);assert.equal(f.select.value,'');assert.equal(f.focus(),1);
});
test('category reset closes suggestions without selection; missing value closes',()=>{
 const f=fixture();f.select.value='outdoors';f.select.fire('change');f.reset();assert(f.list.hidden);assert.equal(f.picked.length,0);
 f.select.value='bogus';f.select.fire('change');assert(f.list.hidden);assert.equal(f.redraw(),2);
});
