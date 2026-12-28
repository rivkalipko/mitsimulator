import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAPEL_BRICK, CHAPEL_ARCHES, CHAPEL_ARCH_COURSES, CHAPEL_ARCH_COURSE, chapelArchHeight, chapelArchUV, chapelClinkerTile, chapelDoorOnFace } from '../js/chapel-masonry.mjs';
const data=JSON.parse(readFileSync(new URL('../campus.json',import.meta.url),'utf8'));
const parts=data.B.filter(b=>b.ref==='W15');
test('W15 existing arch arrangement and springline preserved; three distinct radial courses fit adjacent piers',()=>{
  assert.equal(CHAPEL_ARCHES.length,13);
  assert.equal(CHAPEL_ARCH_COURSES,3);
  for(let i=0;i<CHAPEL_ARCHES.length;i++){
    const arch=CHAPEL_ARCHES[i], [center,half,rise]=arch;
    assert.equal(chapelArchHeight(arch,center),.32+rise);
    assert.ok(Math.abs(chapelArchHeight(arch,center+half)-.32)<1e-6);
    if(i>0){
      const [prev,ph]=CHAPEL_ARCHES[i-1];
      assert.ok(center-half-(prev+ph)>2*CHAPEL_ARCH_COURSE*CHAPEL_ARCH_COURSES);
    }
    const uv=chapelArchUV(arch,center,CHAPEL_ARCH_COURSE*CHAPEL_ARCH_COURSES);
    assert.ok(Math.abs(uv[1]-CHAPEL_BRICK.height*CHAPEL_ARCH_COURSES)<1e-9);
    assert.ok(chapelArchUV(arch,center-half,0)[0]<uv[0]);
    assert.ok(chapelArchUV(arch,center+half,0)[0]>uv[0]);
  }
});
test('clinker is real brick-sized running bond with restrained color variation, mipmap-sized map and relief normals',()=>{
  const tile=chapelClinkerTile(), {width,height,rgba,normals,repeatX,repeatY}=tile;
  assert.equal(width&width-1,0);
  assert.equal(height&height-1,0);
  assert.equal(rgba.length,width*height*4);
  assert.equal(normals.length,rgba.length);
  assert.equal(repeatX,1/(CHAPEL_BRICK.width*CHAPEL_BRICK.columns));
  assert.equal(repeatY,1/(CHAPEL_BRICK.height*CHAPEL_BRICK.rows));
  const colors=new Set(), slopes=new Set();
  for(let i=0;i<rgba.length;i+=4){
    colors.add(rgba[i]+','+rgba[i+1]+','+rgba[i+2]);
    slopes.add(normals[i]+','+normals[i+1]);
    assert.equal(rgba[i+3],255);assert.equal(normals[i+3],255);
    assert.ok(normals[i+2]>220);
  }
  assert.ok(colors.size>300);
  assert.ok(slopes.size>100);
  // Brick and mortar vary over whole running-bond units, rather than dash-like shader joints.
  const x=Math.round(width/CHAPEL_BRICK.columns*.5),y=Math.round(height/CHAPEL_BRICK.rows*.5);
  const px=(x,y)=>rgba[(y*width+x)*4+1];
  assert.ok(px(x,0)>px(x,y));
});
test('mapped narthex entrance only on the two long approach faces and stays in the existing bounds',()=>{
  const {p:ring}=parts.find(p=>p.mat==='glass'), faces=[];
  for(let i=0;i<ring.length;i+=2){
    const j=(i+2)%ring.length,x=ring[i],z=ring[i+1],dx=ring[j]-x,dz=ring[j+1]-z,L=Math.hypot(dx,dz);
    const tx=dx/L,tz=dz/L,f={x,z,tx,tz,nx:-tz,nz:tx,L,lo:0,hi:L,low:0,high:3};
    const door=chapelDoorOnFace(f);
    if(door){assert.ok(door.left>=0&&door.right<=L&&door.top<3);assert.ok(Math.abs(door.right-door.left-1.72)<1e-9);faces.push(i);}
  }
  assert.deepEqual(faces,[2,10]);
  assert.equal(parts.find(p=>p.mat==='brick').h,10);
});
test('active west-campus builder selects both custom exterior facades and keeps collision unchanged',()=>{
  const source=readFileSync(new URL('../js/west-building-audit.js',import.meta.url),'utf8');
  assert.match(source,/row\.ref === 'W15' && row\.h === 10\) row\.streetFacade = 'chapel'/);
  assert.match(source,/row\.ref === 'W15' && row\.h === 3 && row\.mat === 'glass'\) row\.streetFacade = 'chapel-narthex'/);
  assert.match(source,/chapelDrum\(chapel, chapelBrick, solid\)/);
  assert.match(source,/streetFacade==='chapel-narthex'\)chapelNarthex\(f,trim,glass\)/);
  assert.match(source,/makeMesh\(group,chapelBrick,'MIT Chapel clinker masonry',\{\},chapelMasonryMaterial\(\)\)/);
  assert.match(source,/THREE\.LinearMipmapLinearFilter/);
  assert.match(source,/t\.generateMipmaps=true/);
  assert.match(source,/const depth = 0\.47/);
  assert.doesNotMatch(source.slice(source.indexOf('function chapelDrum'),source.indexOf('function westPhotoFacades')),/world\.(?:addRail|addWalkSurface|addCollider)/);
});
