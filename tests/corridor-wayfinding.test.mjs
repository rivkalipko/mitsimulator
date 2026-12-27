import test from 'node:test';
import assert from 'node:assert/strict';
import {corridorSignFaces,signAtlasUV,drawCorridorSignAtlas,SIGN_WIDTH,SIGN_HEIGHT,SIGN_BOTTOM} from '../js/corridor-wayfinding.js';

test('opposed panels face approach and fit modeled corridor clearance',()=>{
  const faces=corridorSignFaces();
  assert.equal(faces.length,8);
  assert.ok(SIGN_WIDTH<3.7&&SIGN_BOTTOM>2.9&&SIGN_BOTTOM+SIGN_HEIGHT<3.9);
  for(let i=0;i<faces.length;i+=2){
    const [a,b]=faces.slice(i,i+2);
    assert.ok(a.x<b.x&&Math.sin(a.rotation)<0&&Math.sin(b.rotation)>0);
    assert.ok((a.x>22&&b.x<98)||(a.x>124&&b.x<245));
    assert.ok(a.text.includes('Building 8'));
    assert.ok(b.text.includes('Lobby 7'));
  }
});

test('one atlas contains all distinct faces, respects gutters and draws both directions',()=>{
  const canvas={}, labels=[], mock={fillRect(){},fillText(s){labels.push(s)}};
  drawCorridorSignAtlas(canvas,mock);
  assert.equal(canvas.width,1024);assert.equal(canvas.height,384);
  assert.equal(labels.filter(s=>s.includes('EASTBOUND')).length,4);
  assert.equal(labels.filter(s=>s.includes('WESTBOUND')).length,4);
  const uv=corridorSignFaces().map(f=>[signAtlasUV(f,0,0),signAtlasUV(f,1,1)]);
  for(const [[a,b],[c,d]] of uv)assert.ok(a>0&&b>0&&c<1&&d<1&&a<c&&b<d);
  for(let i=0;i<uv.length;i++)for(let j=i+1;j<uv.length;j++){
    const [[a,b],[c,d]]=uv[i],[[e,f],[g,h]]=uv[j];
    assert.ok(c<e||g<a||d<f||h<b);
  }
});
