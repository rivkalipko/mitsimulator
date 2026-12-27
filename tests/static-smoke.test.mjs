import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, relative, dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SourceTextModule } from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const html = readFileSync(resolve(root, 'index.html'), 'utf8');

test('browser entry and complete local static ES module graph parse', () => {
  const mapMatch = html.match(/<script\s+id="simulatorImportMap"\s+type="application\/json"[^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(mapMatch, 'Browser importmap missing');
  const { imports } = JSON.parse(mapMatch[1]);
  const entryMatch = html.match(/<script\s+type="module"[^>]*\bsrc="([^"]+)"/i);
  assert.ok(entryMatch, 'Browser module entrypoint missing');
  const localPath = (specifier, directory) => {
    const target = resolve(directory, specifier.split(/[?#]/,1)[0]);
    const rel = relative(root, target);
    assert.ok(rel && !rel.startsWith('..') && !isAbsolute(rel), 'Module outside project: ' + specifier);
    assert.ok(existsSync(target), 'Missing imported module: ' + rel);
    return target;
  };
  const visited = new Set();
  function visit(path) {
    if (visited.has(path)) return;
    visited.add(path);
    let mod;
    try { mod = new SourceTextModule(readFileSync(path, 'utf8'), { identifier:path }); }
    catch (err) { throw new Error(relative(root,path) + ': ' + err.message, {cause:err}); }
    for (const name of mod.dependencySpecifiers) {
      if (name.startsWith('.')) visit(localPath(name, dirname(path)));
      else if (!/^https:\/\//.test(name)) {
        const matched = Object.keys(imports).filter(k => k === name || (k.endsWith('/') && name.startsWith(k)));
        assert.ok(matched.length, 'Unmapped import ' + name + ' in ' + relative(root,path));
      }
    }
  }
  visit(localPath(entryMatch[1],root));
  assert.ok(visited.size > 20, 'Expected substantive local module graph, got ' + visited.size);
  console.log('Parsed ' + visited.size + ' browser modules (not rendered)');
});

test('campus map data has valid coordinates and non-empty core layers', () => {
  const data = JSON.parse(readFileSync(resolve(root,'campus.json'), 'utf8'));
  assert.ok(Array.isArray(data.origin) && data.origin.length === 2 && data.origin.every(Number.isFinite));
  assert.ok(Array.isArray(data.bounds) && data.bounds.length === 4 && data.bounds.every(Number.isFinite));
  assert.ok(data.bounds[0] < data.bounds[2] && data.bounds[1] < data.bounds[3]);
  for (const key of ['B','R']) {
    assert.ok(Array.isArray(data[key]) && data[key].length > 100, 'Map layer empty: ' + key);
    for (const item of data[key]) {
      assert.ok(Array.isArray(item.p) && item.p.length >= (key === 'B' ? 6 : 4) && item.p.length % 2 === 0
        && item.p.every(Number.isFinite), 'Invalid coordinate sequence in ' + key);
    }
  }
});
