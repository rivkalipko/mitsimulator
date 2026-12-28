import test from 'node:test';
import assert from 'node:assert/strict';
import { MASS_AVE_SURVEY, MASS_AVE_SOURCE, massAveSectionAt, projectedMassAvePoint, measuredMassAveLaneCenters } from '../js/mass-ave-survey.mjs';
test('survey retains geographic calibration and actual asymmetric paved width',()=>{
  assert.deepEqual(projectedMassAvePoint(-71.09218,42.35962),[0,0]);
  assert.equal(MASS_AVE_SOURCE.roadObjectId,205);
  for(const p of MASS_AVE_SURVEY){
    assert.ok(p.eastEdge-p.westEdge>17&&p.eastEdge-p.westEdge<20);
    assert.ok(p.westEdge<p.westBikeInner&&p.westBikeInner<p.westGeneralOuter);
    assert.ok(p.westGeneralOuter<p.centerWest&&p.centerWest<p.centerEast);
    if(p.eastGeneralOuter!==null)assert.ok(p.centerEast<p.eastGeneralOuter&&p.eastGeneralOuter<p.eastEdge);
    assert.ok(Object.isFrozen(p));
  }
});
test('interpolation is bounded, exact at samples and retains unknowns',()=>{
  assert.equal(massAveSectionAt(-100),null);
  assert.equal(massAveSectionAt(46),null);
  assert.equal(massAveSectionAt(NaN),null);
  for(const p of MASS_AVE_SURVEY)assert.equal(massAveSectionAt(p.z),p);
  const m=massAveSectionAt((-44.2-32.75)/2);
  assert.ok(Math.abs(m.westEdge-(-7.475))<1e-6);
  assert.equal(massAveSectionAt(0).eastGeneralOuter,null);
  assert.equal(measuredMassAveLaneCenters(massAveSectionAt(0)).northbound,null);
});
test('ordinary and reserved lane centers do not share the same cross section',()=>{
  for(const p of MASS_AVE_SURVEY){
    const c=measuredMassAveLaneCenters(p);
    assert.ok(c.southbound>p.westGeneralOuter&&c.southbound<p.centerWest);
    assert.ok(c.southboundBus>p.westBikeInner&&c.southboundBus<p.westGeneralOuter);
    if(c.northbound!==null)assert.ok(c.northbound>p.centerEast&&c.northbound<p.eastGeneralOuter);
  }
});
