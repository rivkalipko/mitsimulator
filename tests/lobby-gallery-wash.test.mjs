import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GALLERY_DECK_LEVELS,GALLERY_LIGHT_TINT,galleryPlaneMask,galleryWallWash,gallerySoffitWash,GALLERY_WASH_GLSL} from '../js/lobby-gallery-wash.mjs';
test('gallery wash follows the active deck levels and falls away before pedestrian height',()=>{
  assert.deepEqual(GALLERY_DECK_LEVELS,[4.94,9.49]);
  assert.equal(GALLERY_LIGHT_TINT[0],1);
  assert.ok(GALLERY_LIGHT_TINT[1]<1&&GALLERY_LIGHT_TINT[2]<GALLERY_LIGHT_TINT[1]);
  assert.ok(galleryWallWash(5,4.4,11)>.30);
  assert.ok(galleryWallWash(5,1.65,11)<.005);
  assert.ok(galleryWallWash(5,8.95,-11)>.30);
  assert.ok(gallerySoffitWash(5,4.715,10.7)>.40);
  assert.ok(gallerySoffitWash(5,4,10.7)<1e-5);
});
test('no wash on floor, center column, west glazing, dome or Lobby10',()=>{
  for(const [x,z] of [[5,0],[-12,0],[-6.75,6.6],[111,0],[111,14]])assert.equal(galleryPlaneMask(x,z),0);
  assert.ok(galleryPlaneMask(21.9,0)>.8);
  assert.ok(galleryWallWash(5,15.2,11)<.001);
  assert.ok(galleryWallWash(5,0,11)<.001);
});
test('active Lobby 7 clones only gallery wall/trim/recess; all rails and Lobby10 remain outside gallery wash',()=>{
  const s=readFileSync(new URL('../js/corridor-lobbies.js',import.meta.url),'utf8');
  assert.match(s,/const gallerySlabs=galleryLit\(slabs\),galleryTrim=galleryLit\(trim\),galleryRecess=galleryLit\(recess\)/);
  assert.match(s,/wallWithBays\(22,false,-11,11,21,\[\[-W\/2,W\/2\]\],H,-1,gallerySlabs\)/);
  assert.match(s,/b\.box\(galleryRecess,5,y\+1\.43/);
  assert.match(s,/b\.box\(galleryTrim,5,y-\.09/);
  assert.match(s,/panel\(rail,5,1\.05/);
  assert.match(s,/dome\(b,trim,windowM,stoneWall\)/);
  // Memorial alcove now replaces the old north wall; keep the gallery wash isolated.
  assert.match(s,/function wallWithBays\([^\n]*finish=slabs\)/);
  const memorial=s.slice(s.indexOf('const b=new Masonry(scene), sage=')); 
  assert.match(memorial,/wallWithBays\(a\.front,true,98,124,15,\[\[a\.x0,a\.x1\]\],a\.height,1\)/);
  assert.doesNotMatch(memorial,/gallery(?:Lit|Slabs|Trim|Recess)/);
  assert.match(GALLERY_WASH_GLSL,/totalEmissiveRadiance \+=/);
  assert.doesNotMatch(s.slice(s.indexOf('function galleryLit'),s.indexOf('export function buildLobbies')),/PointLight|SpotLight|DirectionalLight|addRail|addCollider/);
});
