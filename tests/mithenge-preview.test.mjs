import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SourceTextModule, SyntheticModule } from 'node:vm';
import { hengeAngles,hengeLight,createHengePreview,advanceHengePreview,previewNow,HENGE_AZIMUTH,HENGE_VIEW_X } from '../js/mithenge-preview.mjs';

const three=new SyntheticModule(['Vector3'],function(){this.setExport('Vector3',class {constructor(x,y,z){Object.assign(this,{x,y,z});}});});
const rain=new SyntheticModule(['dailyWeatherKind','makeRainField','rainCount','stepRain'],function(){for(const x of ['dailyWeatherKind','makeRainField','rainCount','stepRain'])this.setExport(x,()=>{});});
const sky=new SourceTextModule(readFileSync(new URL('../js/sky.js',import.meta.url),'utf8'));
await sky.link(spec=>{if(spec==='three')return three;if(spec==='./rain.js')return rain;throw Error(spec);});
await sky.evaluate();
const {sunPosition}=sky.namespace;
const modeled=(az,elev)=>({dir:{x:Math.sin(az*Math.PI/180),z:-Math.cos(az*Math.PI/180)},elev});
test('measured MIT azimuth gates a narrow low-elevation beam',()=>{
  assert.ok(Math.abs(hengeAngles(modeled(HENGE_AZIMUTH,.4)).offset)<1e-10);
  assert.equal(hengeLight(modeled(HENGE_AZIMUTH,.4)).intensity,1);
  assert.equal(hengeLight(modeled(HENGE_AZIMUTH+2,.4)).intensity,0);
  assert.equal(hengeLight(modeled(HENGE_AZIMUTH,5)).intensity,0);
  assert.equal(hengeLight(modeled(HENGE_AZIMUTH,-1)).intensity,0);
  assert.ok(hengeLight(modeled(HENGE_AZIMUTH+.2,.4)).z<0);
  assert.ok(hengeLight(modeled(HENGE_AZIMUTH,.7)).y>hengeLight(modeled(HENGE_AZIMUTH,.3)).y);
});
test('real simulator solar function finds consistent preview on leap and common years',()=>{
  for(const year of [2024,2025,2026,2027,2028]){
    const p=createHengePreview(year,sunPosition);
    assert.ok(p&&p.intensity>.9);
    assert.equal(p.dst,false);
    assert.equal(p.month,11);
    assert.equal(p.clock,p.start);
    assert.ok(p.day>=7&&p.day<=13);
    assert.equal(p.doy,Math.floor((Date.UTC(year,10,p.day)-Date.UTC(year,0,0))/864e5));
    assert.ok(hengeLight(sunPosition(p.minutes,p.doy,p.dst)).intensity>.9);
    assert.equal(hengeLight(sunPosition(p.end,p.doy,p.dst)).intensity,0);
  }
});
test('preview clock never mutates real date, advances ten times real time and stops',()=>{
  const now={y:2026,m:7,day:1,doy:181,dst:true};
  const p=createHengePreview(2026,sunPosition);
  const next=advanceHengePreview(p,6);
  assert.equal(next.clock,p.clock+1);
  assert.equal(p.clock,p.start);
  assert.equal(advanceHengePreview(p,1000).clock,p.end);
  assert.equal(previewNow(p,now).m,11);
  assert.equal(previewNow(p,now).dst,false);
  assert.deepEqual(now,{y:2026,m:7,day:1,doy:181,dst:true});
  assert.equal(previewNow(null,now),now);
});
test('existing simulator activity does not overwrite date or saved clock mode',()=>{
  const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  const part=main.slice(main.indexOf('function watchMIThenge()'),main.indexOf('function findInteraction()'));
  assert.match(part,/createHengePreview\(now.y, sunPosition\)/);
  assert.doesNotMatch(part,/now\.doy\s*=|settings\.time\s*=|gameMinutes\s*=/);
  assert.match(main,/else mithengePreview = null/);
  assert.match(main,/mithenge: \[HENGE_VIEW_X, 0, -Math.PI \/ 2\]/);
  assert.ok(HENGE_VIEW_X>235&&HENGE_VIEW_X<245);
  assert.match(main,/corridor\.update\(dt, time, player, sunPosition\(sceneMinutes, sceneNow.doy, sceneNow.dst\)\)/);
});
