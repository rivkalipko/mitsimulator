import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SourceTextModule,SyntheticModule } from 'node:vm';

// Execute the actual Birds renderer with small structural stand-ins for
// Three.js. Preserve Euler, position and scale parameters for exact parity.
const hash1=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
class Vec{
  constructor(...values){this.values=values;}
  set(...values){this.values=values;return this;}
}
class Quat{setFromEuler(e){this.values=e.values.slice();return this;}}
class Matrix{compose(p,q,s){this.values=[...p.values,...q.values,...s.values];return this;}}
class Geometry{setAttribute(){}computeVertexNormals(){}}
class Material{constructor(opts){Object.assign(this,opts);}}
class Mesh{
  constructor(g,m,n){this.count=n;this.visible=true;this.matrices=[];this.writes=0;
    this.instanceMatrix={version:0,setUsage(){},set needsUpdate(value){if(value)this.version++;}};
  }
  setMatrixAt(i,m){this.matrices[i]=m.values.slice();this.writes++;}
}
const shim={BufferGeometry:Geometry,Float32BufferAttribute:class{},MeshBasicMaterial:Material,InstancedMesh:Mesh,Matrix4:Matrix,Quaternion:Quat,Euler:Vec,Vector3:Vec,DoubleSide:2,DynamicDrawUsage:35048};
const three=new SyntheticModule(Object.keys(shim),function(){for(const k of Object.keys(shim))this.setExport(k,shim[k]);});
const world=new SyntheticModule(['hash1','STEP'],function(){this.setExport('hash1',hash1);this.setExport('STEP',.27);});
const prefix=new SourceTextModule(readFileSync(new URL('../js/instance-prefix-upload.mjs',import.meta.url),'utf8'));
const module=new SourceTextModule(readFileSync(new URL('../js/ambient.js',import.meta.url),'utf8'));
await module.link(specifier=>{
  if(specifier==='three')return three;
  if(specifier==='./world.js')return world;
  if(specifier==='./instance-prefix-upload.mjs')return prefix;
  throw Error('Unexpected module '+specifier);
});
await module.evaluate();
const {Birds}=module.namespace;
const scene={add(){}};

test('actual bird renderer suppresses hidden matrix uploads without changing flight state or dawn pose',()=>{
  const prior=new Birds(scene),gated=new Birds(scene);
  function step(k,night){
    const t=k/60,focus={x:40+Math.sin(t)*12,z:-30+Math.cos(t*.9)*8};
    prior.update(1/60,t,focus,0);
    gated.update(1/60,t,focus,night);
    assert.deepEqual(gated.flocks,prior.flocks);
    assert.equal(gated.time.value,prior.time.value);
  }
  step(0,0);
  assert.equal(gated.mesh.writes,44);
  assert.equal(gated.mesh.instanceMatrix.version,1);
  assert.deepEqual(gated.mesh.matrices,prior.mesh.matrices);
  for(let k=1;k<=120;k++)step(k,.9);
  assert.equal(gated.mesh.visible,false);
  assert.equal(gated.mesh.writes,44);
  assert.equal(gated.mesh.instanceMatrix.version,1);
  assert.equal(prior.mesh.writes,121*44);
  step(121,.599);
  assert.equal(gated.mesh.visible,true);
  assert.equal(gated.mesh.writes,88);
  assert.equal(gated.mesh.instanceMatrix.version,2);
  assert.deepEqual(gated.mesh.matrices,prior.mesh.matrices);
  step(122,.6);
  assert.equal(gated.mesh.visible,false);
  assert.equal(gated.mesh.writes,88);
});
