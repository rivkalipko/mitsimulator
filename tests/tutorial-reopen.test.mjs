import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
const start = source.indexOf('const TIPS = [');
const end = source.indexOf('let photo = false, flight = null;', start);
assert.ok(start >= 0 && end > start, 'Tutorial source found');
const excerpt = source.slice(start, end);

// Exercise the actual functions with a minimal DOM and save stub.
const progress = {tips: {}, best: {smoot: 12}, ach: {tim: 123}};
for (const key of ['look','climb','bike','corridor','activity','rat']) progress.tips[key] = true;
const nodes = {
  tips: {},
  tipsList: {childElementCount: 1, innerHTML: '', replaceChildren() { this.childElementCount = 0; this.innerHTML = ''; }},
  tipsClose: {}
};
let saves = 0;
const lib = new Function('$','progress','saveProgress','cam','player','inside','run','rats','state','photo','touch',
  excerpt + '\nreturn {showTutorial,updateTips};')(
  id => nodes[id], progress, () => saves++, {lastLook:0}, {}, false, null, null, 'play', false, {active:false});
lib.updateTips();
assert.equal(nodes.tips.hidden, true, 'Completed tutorial hides automatically until explicitly requested');
lib.showTutorial();
assert.equal(nodes.tips.hidden,false,'Completed tutorial can be opened again');
assert.equal(progress.tipsPinned,true);
assert.match(nodes.tipsList.innerHTML,/Look around/);
assert.match(nodes.tipsList.innerHTML,/tip done/);
assert.equal(progress.best.smoot,12);
assert.equal(progress.ach.tim,123);
nodes.tipsClose.onclick();
lib.updateTips();
assert.equal(nodes.tips.hidden,true,'Dismissing a pinned tutorial hides it again');
assert.equal(progress.tipsPinned,false);
assert.equal(progress.tipsHidden,true);
lib.showTutorial();
assert.equal(nodes.tips.hidden,false,'Previously dismissed tutorial can be opened again');
assert.ok(saves >= 3);
assert.match(source,/\$\('showTips'\)\.onclick = \(\) => \{ closeOverlays\(\); showTutorial\(\); canvas\.focus\(\); \}/);
console.log('Tutorial completion, reopening, dismissing and non-destructive persistence passed.');
