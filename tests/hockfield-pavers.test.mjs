import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hockfieldPavers, HOCKFIELD_TILE_METRES, HOCKFIELD_COLORS} from '../js/hockfield-pavers.mjs';
const campus=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
test('Hockfield Court uses 6-by-12 inch concrete paver proportions',()=>{
 assert.equal(HOCKFIELD_TILE_METRES/10,.3048);
 assert.equal(HOCKFIELD_TILE_METRES/20,.1524);
 assert.ok(HOCKFIELD_COLORS.every(c=>/^#[0-9a-f]{6}$/.test(c)));
});
test('mapped desire-line paths qualify but no external street or stairs',()=>{
 const paths=campus.R.filter(hockfieldPavers);
 assert.ok(paths.length>=6 && paths.length<=30);
 assert.ok(paths.some(r=>r.p.includes(240.8)));
 assert.ok(paths.some(r=>r.p.includes(271.4)));
 assert.equal(paths.filter(r=>r.k!=='footway').length,0);
 assert.equal(hockfieldPavers({k:'steps',p:[200,-230,220,-230]}),false);
 assert.equal(hockfieldPavers({k:'footway',p:[200,-220,300,-220]}),false);
 assert.equal(hockfieldPavers({k:'footway',p:[190,-220,200,-220]}),false);
});
