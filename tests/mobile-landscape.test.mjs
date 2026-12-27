import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('compact coarse landscape reserves right-side touch controls and groups notices',()=>{
 const marker='@media (pointer: coarse) and (orientation: landscape) and (max-height: 430px)';
 const s=html.slice(html.indexOf(marker),html.indexOf('@media (prefers-reduced-motion: reduce)'));
 assert.match(s,/--compact-control-right: calc\(var\(--gxr\) \+ var\(--compact-map\) \+ 12px\)/);
 assert.match(s,/--compact-harpoon-right: calc\(var\(--compact-control-right\) \+ 2 \* var\(--compact-button\)/);
 assert.match(s,/#mobileNotices \{ display: flex; position: absolute; flex-direction: column-reverse/);
 assert.match(s,/right: calc\(var\(--compact-harpoon-right\) \+ var\(--compact-button\) \+ 10px\)/);
 assert.match(s,/pointer-events: none/);
 assert.match(s,/#mobileNotices \.toast:not\(\.show\) \{ display: none/);
 assert.match(html,/#mobileNotices \{ display: contents; pointer-events: none/);
 assert.match(html,/<div id="mobileNotices">\s*<div id="toast"[\s\S]*?<div id="prompt"/);
});
