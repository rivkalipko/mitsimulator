import assert from 'node:assert/strict';
import { lobby7CheekWallPlan, drawLobby7Address } from '../js/lobby7-cheek-walls.js';

// All solids outside the original stair tread width, with matching vertical
// courses. Ramp/door access remains at its existing coordinates.
const plan = lobby7CheekWallPlan(12.5, 8, 2.2);
assert.deepEqual(plan, lobby7CheekWallPlan(12.5, 8, 2.2));
assert.equal(plan.length, 2);
assert.equal(plan[0].t, -plan[1].t);
for (const cheek of plan) {
  assert.equal(cheek.courses.length, 4);
  let prior = 0;
  for (const c of cheek.courses) {
    assert(Math.abs(cheek.t) - c.width / 2 >= 12.5);
    assert(c.start >= 0 && c.end > c.start && c.end < 8);
    assert(Math.abs(c.bottom - prior) < 1e-10);
    assert(c.top > c.bottom);
    prior = c.top;
  }
  assert(Math.abs(prior - 2.2) < 1e-10);
  const body = cheek.courses.find(c => c.tone === 'body');
  const p = cheek.panel;
  assert(p.d > body.end && p.d - body.end < .025);
  assert(p.w < body.width && p.y - p.h/2 > body.bottom && p.y+p.h/2 < body.top);
  // The panel reads outward from the entrance, before the final tread.
  assert(p.d < 8);
}
for (const w of [512, 1024]) {
  const h = Math.round(w * plan[0].panel.h / plan[0].panel.w);
  const operations = [];
  const g = { font: '', clearRect(...args) { operations.push(['clear', ...args]); },
    strokeRect(...args) { operations.push(['border', ...args]); },
    fillText(...args) { operations.push(['text', ...args]); },
    measureText(s) { return { width: s.length * parseFloat(this.font.split(' ')[1]) * .58 }; } };
  drawLobby7Address(g,w,h);
  assert.deepEqual(operations.filter(a=>a[0]==='text').map(a=>a[1]), ['MASSACHVSETTS','MASSACHVSETTS','77','77','AVENVE','AVENVE']);
  assert.equal(operations.filter(a=>a[0]==='border').length,4);
  assert(operations.every(a=>a.slice(1).filter(x=>typeof x==='number').every(Number.isFinite)));
}
console.log('Lobby 7 cheek-wall geometry and shared texture OK');
