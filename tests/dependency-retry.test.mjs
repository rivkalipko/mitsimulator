import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const map = html.match(/<script id="simulatorImportMap" type="application\/json">([\s\S]*?)<\/script>/)[1];
const manifest = html.match(/<script id="simulatorLocalRelease" type="application\/json">([^<]+)<\/script>/)[1];
const boot = html.match(/<script id="simulatorDependencyBoot">([\s\S]*?)<\/script>/)[1];

function setup(href) {
  const el = {
    simulatorImportMap: {textContent: map}, simulatorLocalRelease: {textContent: manifest}, loadText: {textContent: ''},
    loadRetry: {hidden: true}
  };
  const installed = [], replaces = [], errors = [];
  const window = {showSimulatorLoadError: msg => { errors.push(msg); el.loadRetry.hidden = false; }};
  runInNewContext(boot, {window, URL, location: {href, replace: url => replaces.push(url)}, document: {
    getElementById: id => el[id], createElement: () => ({}),
    currentScript: {before: node => installed.push(node)}
  }});
  return {el, installed, replaces, errors, window};
}

test('module boot installs exactly one pinned provider map before main', () => {
  const primary = setup('https://rivka.me/mitsimulator/');
  const secondary = setup('https://rivka.me/mitsimulator/?alternate-cdn=1');
  const original = JSON.parse(map).imports;
  const {version, modules} = JSON.parse(manifest);
  for (const path of modules) original['./'+path] = './'+path+'?v='+version;
  for (const state of [primary, secondary]) {
    assert.equal(state.installed.length, 1);
    assert.equal(state.installed[0].type, 'importmap');
  }
  assert.deepEqual(JSON.parse(primary.installed[0].textContent).imports, original);
  assert.deepEqual(JSON.parse(secondary.installed[0].textContent).imports,
    Object.fromEntries(Object.entries(original).map(([key, url]) =>
      [key, url.replace('https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/')])));
  assert.match(html, /src="js\/main\.js[^"]*" onerror="showSimulatorModuleError\(\)"/);
  assert.ok(html.indexOf('simulatorDependencyBoot') < html.indexOf('src="js/main.js'));
});

test('network module failure retries only once, preserving safe-graphics and hash', () => {
  const primary = setup('https://rivka.me/mitsimulator/?safe-graphics=1&debug=1#map');
  primary.window.showSimulatorModuleError();
  assert.deepEqual(primary.replaces, ['https://rivka.me/mitsimulator/?safe-graphics=1&debug=1&alternate-cdn=1#map']);
  assert.equal(primary.errors.length, 0);
  const secondary = setup(primary.replaces[0]);
  secondary.window.showSimulatorModuleError();
  assert.equal(secondary.replaces.length, 0);
  assert.match(secondary.errors[0], /either library server/);
  secondary.el.loadRetry.onclick();
  assert.deepEqual(secondary.replaces, ['https://rivka.me/mitsimulator/?safe-graphics=1&debug=1#map']);
});

test('specific simulator startup errors are not replaced or automatically retried', () => {
  const state = setup('https://rivka.me/mitsimulator/');
  state.window.showSimulatorLoadError('WebGL is unavailable');
  state.window.showSimulatorModuleError();
  assert.deepEqual(state.errors, ['WebGL is unavailable']);
  assert.deepEqual(state.replaces, []);
});
