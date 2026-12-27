import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('release manifest covers exact JS bytes and module entry version',()=>{
  execFileSync(process.execPath,['scripts/version-local-modules.mjs','--check'],{cwd:root,stdio:'pipe'});
  const release=JSON.parse(index.match(/<script id="simulatorLocalRelease" type="application\/json">([^<]+)<\/script>/)[1]);
  assert.match(release.version,/^[0-9a-f]{16}$/);
  assert.equal(release.modules.length,new Set(release.modules).size);
  assert.ok(release.modules.includes('js/main.js')&&release.modules.includes('js/sky.js'));
  assert.ok(index.includes('src="js/main.js?v='+release.version+'"'));
  assert.ok(index.includes("simulatorMap.imports['./' + path] = './' + path + '?v=' + localRelease.version"));
});
