import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const formatStart=source.indexOf('function formatRunTime(seconds)');
const formatEnd=source.indexOf('function updateRun(dt)',formatStart);
const resultStart=source.indexOf('function describeRunResult(result)');
const resultEnd=source.indexOf('function placeHack(kind)',resultStart);
assert.ok(formatStart>=0&&formatEnd>formatStart&&resultStart>=0&&resultEnd>resultStart);
const {formatRunTime:f,describeRunResult:describe}=new Function(source.slice(formatStart,formatEnd)+'\n'+source.slice(resultStart,resultEnd)+'\nreturn {formatRunTime,describeRunResult};')();
test('timers format minutes and avoid 60-second rounding artifacts',()=>{
  assert.equal(f(0),'0:00.0');assert.equal(f(9.52),'0:09.5');
  assert.equal(f(59.94),'0:59.9');assert.equal(f(59.96),'1:00.0');
  assert.equal(f(119.96),'2:00.0');assert.equal(f(3600),'60:00.0');
  assert.equal(f(NaN),'—');assert.equal(f(-3),'—');
});
test('recent attempts distinguish completion, result precision and failed drops',()=>{
  assert.match(describe({success:true,t:32.57,best:30}),/Completed · 0:32.6 · \+0:02.6 vs personal best/);
  assert.match(describe({success:true,t:30.01,best:30}),/Matches personal best at displayed precision/);
  assert.match(describe({success:false,t:12.4,got:3,best:8}),/Not completed · 0:12.4 · 3 of 5 drops/);
  assert.doesNotMatch(describe({success:false,t:0,got:0,best:8}),/vs personal best/);
  assert.equal(describe(null),'');
});
