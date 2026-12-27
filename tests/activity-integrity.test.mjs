import {test} from 'node:test';
import assert from 'node:assert/strict';
import {timedTravelLocked,smootRunState} from '../js/activity-guide.mjs';
import {readFileSync} from 'node:fs';
test('instant travel is consistently locked for active timed events only',()=>{
 for(const kind of ['smoot','dome','sprint','food','bikeCircuit']) assert(timedTravelLocked({kind}));
 assert(!timedTravelLocked(null)); assert(!timedTravelLocked({kind:'mithenge'}));
});
test('bridge finish requires remaining in bridge width and near deck elevation',()=>{
 const p={y:4,swimming:false};
 assert.equal(smootRunState(p,180,8,4),'running');
 assert.equal(smootRunState(p,0,8,4),'complete');
 assert.equal(smootRunState(p,-1,8,4),'complete');
 assert.equal(smootRunState({...p,swimming:true},0,8,4),'left');
 assert.equal(smootRunState({...p,y:15},0,8,4),'left');
 assert.equal(smootRunState(p,0,15,4),'left');
 assert.equal(smootRunState(p,373,8,4),'left');
 assert.equal(smootRunState(p,NaN,8,4),'left');
});
test('map rendering, click handler and transfer path share travel gate',()=>{
 const s=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 assert.match(s,/const travelLocked = timedTravelLocked\(run\)/);
 assert.match(s,/mapTravel'\)\.disabled = !waypoint \|\| travelLocked/);
 assert.match(s,/if \(!waypoint \|\| timedTravelLocked\(run\)\) return/);
 assert.match(s,/if \(timedTravelLocked\(run\)\) endRun\(false, 'Instant travel ended/);
 assert.match(s,/if \(result === 'left'\) endRun\(false/);
});
