import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createMapFocus} from '../js/map-focus.js';

function fixture(touch=false) {
  const listeners={}; const doc={activeElement:null,body:null,addEventListener:(k,v)=>listeners[k]=v};
  let activeTouch=touch;
  const el=(name)=>({name,isConnected:true,disabled:false,tabIndex:0,visible:true,closest(){return this.visible?null:{}},getClientRects(){return this.visible?[{}]:[]},focus(){doc.activeElement=this}});
  const body=doc.body=el('body'), opener=el('open map'), fallback=el('game'), canvas=el('map canvas'), search=el('search'), disabled=el('disabled'), hidden=el('hidden'), close=el('close');
  disabled.disabled=true; hidden.visible=false;
  const items=[canvas,search,disabled,hidden,close];
  const map={ownerDocument:doc,hidden:true,contains:e=>items.includes(e),querySelectorAll:()=>items};
  const controller=createMapFocus(map,canvas,{fallback:()=>fallback,touchActive:()=>activeTouch});
  doc.activeElement=opener;
  function open(){controller.remember();map.hidden=false;controller.enter()}
  function dismiss(){map.hidden=true;controller.restore()}
  function key(key,extra={}){let prevented=false;listeners.keydown({key,...extra,preventDefault:()=>prevented=true});return prevented;}
  return {doc,opener,fallback,canvas,search,close,disabled,hidden,map,controller,listeners,open,dismiss,key,setTouch:v=>activeTouch=v,body};
}
test('keyboard opens on map and wraps visible controls only',()=>{
  const f=fixture();f.open();assert.equal(f.doc.activeElement,f.canvas);
  assert.equal(f.key('Tab',{shiftKey:true}),true);assert.equal(f.doc.activeElement,f.close);
  assert.equal(f.key('Tab'),true);assert.equal(f.doc.activeElement,f.canvas);
  f.search.focus();assert.equal(f.key('ArrowDown'),false);assert.equal(f.key('Tab'),false);
});
test('search returns focus to map; closing restores opener',()=>{
  const f=fixture();f.open();f.search.focus();f.controller.returnToMap();assert.equal(f.doc.activeElement,f.canvas);
  f.dismiss();assert.equal(f.doc.activeElement,f.opener);
});
test('dismissal fallback handles invisible opener or body',()=>{
  const f=fixture();f.open();f.opener.visible=false;f.dismiss();assert.equal(f.doc.activeElement,f.fallback);
  f.doc.activeElement=f.body;f.open();f.dismiss();assert.equal(f.doc.activeElement,f.fallback);
});
test('Tab recovers if hidden element loses focus; no closed overlay trap',()=>{
  const f=fixture();f.open();f.disabled.focus();assert.equal(f.key('Tab'),true);assert.equal(f.doc.activeElement,f.canvas);
  f.fallback.focus();f.listeners.focusin({target:f.fallback});assert.equal(f.doc.activeElement,f.canvas);
  f.dismiss();f.fallback.focus();f.listeners.focusin({target:f.fallback});assert.equal(f.doc.activeElement,f.fallback);assert.equal(f.key('Tab'),false);
});
test('touch never forces focus when opening, selecting, or closing',()=>{
  const f=fixture(true);f.open();assert.equal(f.doc.activeElement,f.opener);
  f.search.focus();f.controller.returnToMap();assert.equal(f.doc.activeElement,f.search);
  f.opener.focus();f.listeners.focusin({target:f.opener});assert.equal(f.doc.activeElement,f.opener);
  f.dismiss();assert.equal(f.doc.activeElement,f.opener);
});
test('browser modifier shortcuts are not trapped',()=>{
  const f=fixture();f.open();f.close.focus();assert.equal(f.key('Tab',{ctrlKey:true}),false);assert.equal(f.key('Tab',{metaKey:true}),false);
});
