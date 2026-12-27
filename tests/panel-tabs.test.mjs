import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source = await readFile(new URL('../js/panel-tabs.js', import.meta.url), 'utf8');
const {bindPanelTabs} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
function harness() {
  const doc = {activeElement:null, createElement() {
    return {attrs:{}, setAttribute(n,v){this.attrs[n]=v;}, focus(){doc.activeElement=this;}};
  }};
  const body = {id:'panelBody', attrs:{}, setAttribute(n,v){this.attrs[n]=v;}, removeAttribute(n){delete this.attrs[n];}};
  const tabs = {ownerDocument:doc, children:[], set innerHTML(v){this.children=[];}, appendChild(el){this.children.push(el);}};
  const renders = [];
  const bind = (labels=['Controls','Display','About'], selected='Display') => bindPanelTabs(tabs, body, labels, selected, t=>renders.push(t));
  const press = (i,key,extra={}) => {
    let prevented=false,stopped=false;
    tabs.children[i].onkeydown({key,preventDefault(){prevented=true;},stopPropagation(){stopped=true;},...extra});
    return {prevented,stopped};
  };
  return {doc,body,tabs,renders,bind,press};
}
test('panel tabs have one Tab stop and associated labelled body', () => {
  const {tabs,body,renders,bind} = harness(); bind();
  assert.deepEqual(tabs.children.map(t=>t.tabIndex),[-1,0,-1]);
  assert.deepEqual(tabs.children.map(t=>t.attrs['aria-selected']),['false','true','false']);
  assert.equal(body.attrs.role,'tabpanel');
  assert.equal(body.attrs['aria-labelledby'],tabs.children[1].id);
  assert.ok(tabs.children.every(t=>t.attrs['aria-controls']===body.id));
  assert.deepEqual(renders,[]);
});
test('arrows wrap and Home/End select and focus associated tab', () => {
  const {tabs,doc,body,renders,bind,press}=harness(); bind();
  assert.deepEqual(press(1,'ArrowRight'),{prevented:true,stopped:true});
  assert.equal(doc.activeElement,tabs.children[2]); assert.equal(body.attrs['aria-labelledby'],'panel-tab-2');
  press(2,'ArrowRight'); assert.equal(doc.activeElement,tabs.children[0]);
  press(0,'ArrowLeft'); assert.equal(doc.activeElement,tabs.children[2]);
  press(2,'Home'); press(0,'End');
  assert.deepEqual(renders,['About','Controls','About','Controls','About']);
  assert.deepEqual(tabs.children.map(t=>t.tabIndex),[-1,-1,0]);
});
test('native click activates once and unrelated/modifier keys pass through', () => {
  const {tabs,renders,bind,press}=harness(); bind();
  assert.deepEqual(press(1,'Tab'),{prevented:false,stopped:false});
  assert.deepEqual(press(1,'Enter'),{prevented:false,stopped:false});
  assert.deepEqual(press(1,'ArrowLeft',{ctrlKey:true}),{prevented:false,stopped:false});
  tabs.children[0].onclick(); assert.deepEqual(renders,['Controls']);
  assert.deepEqual(tabs.children.map(t=>t.tabIndex),[0,-1,-1]);
});
test('customization removes stale tabpanel labelling', () => {
  const {tabs,body,bind}=harness(); bind(); bind([],null);
  assert.equal(tabs.hidden,true); assert.equal(tabs.children.length,0);
  assert.equal(body.attrs.role,undefined); assert.equal(body.attrs['aria-labelledby'],undefined);
});