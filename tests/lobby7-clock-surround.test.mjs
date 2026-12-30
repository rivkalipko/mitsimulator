import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
test('Lobby 7 corridor portal retains original opening and documented clock trim',()=>{
 const s=readFileSync(new URL('../js/corridor-lobbies.js',import.meta.url),'utf8');
 assert.match(s,/wallWithBays\(22,false,-11,11,21,\[\[-W\/2,W\/2\]\],H,-1,gallerySlabs\)/);
 assert.match(s,/dir\*\(W\/2\+\.235\),\.22,H,\.47/);
 assert.match(s,/IN MEMORY OF ABBOTT LAWRENCE LOWELL/);
 assert.match(s,/const numerals=\['XII','I','II','III'/);
});
