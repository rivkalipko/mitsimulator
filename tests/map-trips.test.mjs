import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../js/map-trips.js',import.meta.url),'utf8');
const {createMapTripHistory,bindMapTrips}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('history offers prior ground and selected destination without altering input',()=>{
  const history=createMapTripHistory();
  assert.deepEqual(history.options(),[]);
  const place={x:100,z:30,name:'Lobby 7',entry:{x:101,z:30},lookX:101,ref:'7'};
  history.record({x:0,z:0},place);
  const [prior,last]=history.options();
  assert.equal(prior.label,'Previous outdoor stop');
  assert.equal(prior.place.x,0);
  assert.equal(last.place.ref,'7');
  assert.equal(last.place.entry.x,101);
  assert.equal(last.place.preserveLanding,true);
  last.place.entry.x=0;
  assert.equal(history.options()[1].place.entry.x,101);
  assert.equal(place.preserveLanding,undefined);
});
test('nearby destinations dedupe and history remains bounded in recent order',()=>{
  const history=createMapTripHistory(2);
  history.record(null,{x:0,z:0,name:'A'});
  history.record(null,{x:100,z:0,name:'B'});
  history.record(null,{x:4,z:0,name:'A2'});
  history.record({x:200,z:0},{x:200,z:0,name:'C'});
  assert.deepEqual(history.options().map(p=>p.label),['C','A2']);
});
test('invalid or roof/swim origin can be omitted and invalid destination ignored',()=>{
  const history=createMapTripHistory();
  history.record(null,{x:10,z:20});
  history.record({x:0,z:0},{x:NaN,z:0});
  assert.equal(history.options().length,1);
  assert.equal(history.options()[0].label,'Map waypoint');
});
test('native select starts hidden, refreshes and picks waypoint without travel',()=>{
  let onChange,picked,focused=0;
  const select={ownerDocument:{createElement:()=>({})},children:[],replaceChildren(...opts){this.children=opts},append(o){this.children.push(o)},addEventListener(t,fn){onChange=fn}};
  const history=createMapTripHistory();
  const refresh=bindMapTrips(select,history,p=>picked=p,()=>focused++);
  assert.equal(select.hidden,true);
  history.record({x:5,z:5},{x:20,z:20,name:'Next House'});
  refresh();
  assert.equal(select.hidden,false);
  assert.deepEqual(select.children.map(o=>o.textContent),['Recent map trips…','Previous outdoor stop','Next House']);
  select.value='1';onChange();
  assert.equal(picked.name,'Next House');
  assert.equal(select.value,'');
  assert.equal(focused,1);
});

test('using previous outdoor stop never adds a duplicate generic history row',()=>{
  const history=createMapTripHistory();
  history.record({x:0,z:0},{x:100,z:0,name:'Lobby 7',entry:{x:100,z:0},ref:'7'});
  history.record({x:100,z:0},history.options()[0].place);
  const options=history.options();
  assert.deepEqual(options.map(p=>p.label),['Previous outdoor stop','Lobby 7']);
  assert.equal(options[0].place.x,100);
  assert.equal(options[1].place.ref,'7');
  assert.deepEqual(options[1].place.entry,{x:100,z:0});
  history.record({x:0,z:0},options[0].place);
  assert.deepEqual(history.options().map(p=>p.label),['Previous outdoor stop','Lobby 7']);
  assert.equal(history.options()[0].place.x,0);
  assert.equal(history.options()[1].place.ref,'7');
});
test('returning to an earlier named destination preserves metadata and recent ordering',()=>{
  const history=createMapTripHistory(2);
  const a={x:0,z:0,name:'A',ref:'7',entry:{x:1,z:0}};
  history.record({x:-100,z:0},a);
  history.record({x:0,z:0},{x:100,z:0,name:'B'});
  const returnPoint=history.options()[0].place;
  history.record({x:100,z:0},returnPoint);
  const options=history.options();
  assert.deepEqual(options.map(p=>p.label),['Previous outdoor stop','A','B']);
  assert.equal(options[1].place.ref,'7');
  assert.deepEqual(options[1].place.entry,{x:1,z:0});
});
