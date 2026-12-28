import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SourceTextModule, SyntheticModule } from 'node:vm';

// Run the actual facade selection logic without requiring WebGL/Three or a package install.
const T = { PUNCHED: 0, RIBBON: 1, CURTAIN: 2, GIANT: 3, GRID: 4, DEEP: 6, GARAGE: 7, PIERS: 8, PLAIN: 9, ARCHED: 10, IRREG: 11, PAVILION: 12 };
const MAT = { SMOOTH: 0, BRICK: 1, CONCRETE: 2, METAL: 3, STONE: 4, SIDING: 5, CLINKER: 6, FLATSEAM: 7 };
const G = { SAME: 0, SHOP: 1, LOBBY: 2, ARCADE: 3, HOUSE: 4 };
class Color {
  constructor(value) { this.value = value; }
  multiplyScalar() { return this; }
  getHSL() { return { h: 0.05, s: 0.55, l: 0.4 }; }
  setHSL() { return this; }
}
const facade = new SyntheticModule(['T','MAT','G'], function() {
  this.setExport('T',T); this.setExport('MAT',MAT); this.setExport('G',G);
});
const three = new SyntheticModule(['Color','SRGBColorSpace'], function() {
  this.setExport('Color',Color); this.setExport('SRGBColorSpace','srgb');
});
const module = new SourceTextModule(readFileSync(new URL('../js/specs.js', import.meta.url),'utf8'));
const ashdown = new SourceTextModule(readFileSync(new URL('../js/ashdown-facade.mjs', import.meta.url),'utf8'));
const stratton = new SourceTextModule(readFileSync(new URL('../js/stratton-facade.mjs', import.meta.url),'utf8'));
await module.link(specifier => {
  if (specifier === 'three') return three;
  if (specifier === './ashdown-facade.mjs') return ashdown;
  if (specifier === './stratton-facade.mjs') return stratton;
  if (specifier === './facade.js') return facade;
  throw new Error('Unexpected spec module: '+specifier);
});
await module.evaluate();
const { specFor } = module.namespace;
const data = JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const parts = data.B.filter(b => b.ref === 'W15');
const geometry = src => ({ top:src.h, wallTop:src.h, base:0, area:100 });
const ctx = { domeDist:120, boston:false };

test('actual W15 low glass entrance is single-height glazed green pavilion', () => {
  const p = parts.find(b => b.mat === 'glass');
  assert.equal(p.h,3);
  const b = geometry(p), copy = {...b};
  const spec = specFor(p,b,1,ctx);
  assert.equal(spec.type,T.PAVILION);
  assert.equal(spec.mat,MAT.METAL);
  assert.equal(spec.ground,G.SAME);
  assert.equal(spec.tint,1);
  assert.equal(spec.winW,1);
  assert.equal(spec.floorH,3);
  assert.deepEqual(b,copy);
});
test('actual chapel drum remains clinker brick with low arcade, identical trim', () => {
  const p = parts.find(b => b.mat === 'brick');
  const s = specFor(p,geometry(p),0,ctx);
  assert.equal(s.type,T.PUNCHED);
  assert.equal(s.mat,MAT.CLINKER);
  assert.equal(s.ground,G.ARCADE);
  assert.equal(s.winW,0);
  const v=parts.find(b=>b.mat==='glass');
  const g=specFor(v,geometry(v),0,ctx);
  assert.equal(s.parapet,g.parapet);
  assert.equal(s.cornice,g.cornice);
});

test('actual generic selector uses W20 mapped glass and concrete treatments without modifying part geometry',()=>{
  const rows=data.B.filter(b=>b.ref==='W20');
  const specs=rows.map(p=>{
    const b={...geometry(p),base:p.m??0},before={...b};
    const s=specFor(p,b,1,ctx);
    assert.deepEqual(b,before);
    assert.equal(s.parapet,.9);
    assert.equal(s.cornice,.3);
    return s;
  });
  assert.deepEqual(specs.map(s=>s.type),[T.DEEP,T.CURTAIN,T.RIBBON,T.CURTAIN,T.DEEP,T.PLAIN,T.PLAIN]);
  assert.deepEqual(specs.map(s=>s.mat),[MAT.CONCRETE,MAT.METAL,MAT.CONCRETE,MAT.METAL,MAT.CONCRETE,MAT.SMOOTH,MAT.SMOOTH]);
  assert.equal(specs[1].ground,G.LOBBY);
  assert.equal(specs[2].ground,G.SAME);
});
