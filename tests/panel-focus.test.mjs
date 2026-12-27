import test from 'node:test';
import assert from 'node:assert/strict';
import {createPanelFocus} from '../js/panel-focus.js';

function fixtures() {
  const doc = {activeElement:null,listeners:{},addEventListener(t,fn){this.listeners[t]=fn;}};
  const panel = {ownerDocument:doc,hidden:true,listeners:{},nodes:[],
    querySelectorAll(){return this.nodes},querySelector(){return this.nodes[1]},
    contains(e){return this.nodes.includes(e)},addEventListener(t,fn){this.listeners[t]=fn}};
  const el = (name,inside=false) => ({name,isConnected:true,disabled:false,tabIndex:0,hidden:false,
    closest(){return this.hidden || (inside&&panel.hidden) ? {} : null},getClientRects(){return [1]},
    focus(){doc.activeElement=this;doc.listeners.focusin?.({target:this})}});
  const opener=el('opener'), fallback=el('fallback'), closeButton=el('close',true), tab=el('tab',true), last=el('last',true);
  panel.nodes=[closeButton,tab,last];
  doc.body = el('body');
  opener.focus();
  let closes=0;
  let manager=createPanelFocus(panel,{close(){closes++;panel.hidden=true;manager.restore()},fallback:()=>fallback});
  const key=(key,shiftKey=false)=>{const e={key,shiftKey,preventDefault(){this.prevented=true},stopPropagation(){this.stopped=true}};doc.listeners.keydown(e);return e};
  function open(){manager.remember();panel.hidden=false;manager.enter()}
  return {doc,panel,opener,fallback,closeButton,tab,last,manager,open,key,get closes(){return closes}};
}
test('initial focus and bidirectional wrap',()=>{
  const f=fixtures();f.open();assert.equal(f.doc.activeElement,f.tab);
  f.last.focus();assert.ok(f.key('Tab').prevented);assert.equal(f.doc.activeElement,f.closeButton);
  assert.ok(f.key('Tab',true).prevented);assert.equal(f.doc.activeElement,f.last);
});
test('escaping closes once, restores origin and stops game hotkey',()=>{
  const f=fixtures();f.open();const e=f.key('Escape');assert.equal(f.closes,1);assert.equal(f.doc.activeElement,f.opener);assert.ok(e.stopped);
});
test('hidden opener falls back after close; repeated panel opens remember original',()=>{
  const f=fixtures();f.open();f.last.focus();f.manager.remember();f.manager.enter();f.opener.hidden=true;f.key('Escape');assert.equal(f.doc.activeElement,f.fallback);
});
test('focus cannot escape while open; closed modal does not trap',()=>{
  const f=fixtures();f.open();f.opener.focus();assert.equal(f.doc.activeElement,f.tab);f.key('Escape');f.fallback.focus();assert.equal(f.doc.activeElement,f.fallback);
});
test('disabled and hidden items are skipped in tab wrapping',()=>{
  const f=fixtures();f.open();f.last.disabled=true;f.tab.focus();assert.ok(f.key('Tab').prevented);assert.equal(f.doc.activeElement,f.closeButton);
});
test('Tab and Escape recover when rerender removed focused element',()=>{
  const f=fixtures();f.open();f.doc.activeElement=f.doc.body;
  assert.ok(f.key('Tab').prevented);assert.equal(f.doc.activeElement,f.closeButton);
  f.doc.activeElement=f.doc.body;f.key('Escape');assert.equal(f.doc.activeElement,f.opener);
});
test('body is not a useful opener, so use visible fallback',()=>{
  const f=fixtures();f.doc.activeElement=f.doc.body;f.open();f.key('Escape');
  assert.equal(f.doc.activeElement,f.fallback);
});
