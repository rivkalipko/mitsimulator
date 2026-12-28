import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wetPaving} from '../js/rain.js';

test('Lobby 7 stair flight preserves support and registers a separate wet material', () => {
  const s = readFileSync(new URL('../js/landmarks.js', import.meta.url), 'utf8');
  const l = readFileSync(new URL('../js/campus-lighting.js', import.meta.url), 'utf8');
  assert.match(s,/stair\(0, styl \/ 2, stH \/ 2, 25, stH, styl, stairTone, true\)/);
  assert.match(s,/stair\(0, styl \+ \(k \+ 0\.5\) \* stD, h \/ 2, 25 - k \* 0\.06, h, stD, stairTone, true\)/);
  assert.match(s,/stairGeometry\.setAttribute\('uv', new THREE\.Float32BufferAttribute\(limestoneUV\(lobbyStairs\.pos,lobbyStairs\.nor\),2\)\)/);
  assert.match(s,/const stairMaterial = material\.clone\(\)/);
  assert.match(s,/world\.wetMaterials\.push\(\{ material: stairMaterial, roughness: stairMaterial\.roughness, asphalt: false \}\)/);
  assert.match(l,/landmarks\.lobbyStoneMaterial, landmarks\.lobbyStairMaterial/);
  assert.deepEqual(wetPaving(.8,0),{tint:1,roughness:.8});
  assert.deepEqual(wetPaving(.8,1),{tint:.8,roughness:.55});
});
