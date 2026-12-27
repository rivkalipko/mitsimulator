import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LOBBY_FRIEZE,LOBBY_FRIEZE_Y,LOBBY_FRIEZE_HEIGHT,paintLobbyFrieze} from '../js/lobby-frieze.mjs';

test('the full documented charter inscription runs around four walls',()=>{
  assert.equal(new Set(LOBBY_FRIEZE.map(f=>f.wall)).size,4);
  assert.equal(LOBBY_FRIEZE.map(f=>f.text).join(' ') .replace('INDVSTRY','INDUSTRY').replace('AGRICVLTVRE','AGRICULTURE').replace(' ·',''),
    'ESTABLISHED FOR ADVANCEMENT AND DEVELOPMENT OF SCIENCE ITS APPLICATION TO INDUSTRY THE ARTS AGRICULTURE AND COMMERCE CHARTER MDCCCLXI');
});
test('frieze panels face the lobby and fit between glazing and soffit',()=>{
  assert.ok(LOBBY_FRIEZE_Y-LOBBY_FRIEZE_HEIGHT/2>14.35);
  assert.ok(LOBBY_FRIEZE_Y+LOBBY_FRIEZE_HEIGHT/2<15.20);
  for(const f of LOBBY_FRIEZE){
    const nx=Math.sin(f.rotation),nz=Math.cos(f.rotation);
    assert.ok(nx*(5-f.x)+nz*(0-f.z)>0,f.wall+' faces interior');
    assert.ok(f.width < (Math.abs(nx)>.5?22:34));
  }
});
test('cut-in lettering paints offset highlight then shadow, constrained to each canvas',()=>{
  const calls=[];const g={ fillText(...args){calls.push([this.fillStyle,...args]);} };
  paintLobbyFrieze(g,2048,72,'CHARTER MDCCCLXI');
  assert.equal(calls.length,2);
  assert.notEqual(calls[0][0],calls[1][0]);
  assert.equal(calls[0][1],calls[1][1]);
  assert.equal(calls[0][2],1024);
  assert.ok(calls[0][3]>calls[1][3]);
  assert.equal(calls[1][4],2024);
});
