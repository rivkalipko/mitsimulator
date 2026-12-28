import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const campus = JSON.parse(fs.readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const source = fs.readFileSync(new URL('../js/east-building-audit.js',import.meta.url),'utf8');
test('Site 3 replacement targets precisely the mapped lab pieces and preserves geometry',()=>{
  const marker=source.slice(source.indexOf('  const site3Pieces ='),source.indexOf('  const officialNames ='));
  const data={B:structuredClone(campus.B)};
  vm.runInNewContext(marker,{data,Set});
  const parts=data.B.filter(p=>p.ref==='E48');
  assert.equal(parts.length,6);
  assert.equal(parts.filter(p=>p.eastAudit==='site3 lab').length,3);
  assert.equal(parts.filter(p=>p.eastAudit==='site3 plant').length,1);
  for(let i=0;i<data.B.length;i++){
    for(const k of ['p','h','m','part','r','k'])assert.deepEqual(data.B[i][k],campus.B[i][k]);
  }
  assert.match(source,/E40', 'E48', 'E70'/);
  assert.match(source,/\['E48 238 Main Street and SoMa Site 3',buildSite3\]/);
  assert.match(source,/site3FinPitch = 0\.8382, site3FinDepth = 0\.2286/);
});
