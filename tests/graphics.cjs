'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const folder=path.join(__dirname,'../dist');
const read=file=>fs.readFileSync(path.join(folder,file),'utf8');
const fromSource=src=>import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));

async function rendering(){
 // Directional shadow tests must reject out-of-depth samples even when
 // xy lies inside the map. This affects both surfaces and light shafts.
 const shaders=await fromSource(read('gpu-shaders.js'));
 for(const pass of [shaders.scene,shaders.finish]){
  assert.match(pass,/abs\(p\.z\)/);
  assert.match(pass,/let coverage=shadowCoverage\(q\)/);
  assert.match(pass,/if\(coverage<=0\.\)/);
 }
 // Exercise the actual WebGPU draw-list filters for a faded wall, a
 // camera-culled tree, and a deliberately invisible material.
 const stage=read('gpu-stage.js');
 const gather=new Function('o','visible','cast','refl',`
  const g=o.geometry,draws=[],mode=0,num=1,water={},classify=()=>mode;
  const camera={position:{}},tmp={setFromMatrixPosition(){return this;},distanceToSquared(){return 0;}};
  ${stage.slice(stage.indexOf('const materials=Array.isArray(o.material)'),stage.indexOf('draws.sort(')).trim().replace(/\s*\}\);$/, '')}
  return draws;
 `);
 const wall={geometry:{attributes:{position:{count:3}},drawRange:{start:0,count:3}},
  material:{visible:true,opacity:0,userData:{viewFade:true,wallCoverage:true}}};
 const [cut]=gather(wall,true,true,true);
 assert(cut.cast&&!cut.visible&&!cut.refl,'the fully faded wall still blocks the sun');
 assert.equal(gather(wall,true,false,true).length,0);
 wall.material.userData={};
 assert.equal(gather(wall,true,true,true).length,0,'a non-fade invisible object stays hidden');
 wall.material.opacity=1;
 wall.material.colorWrite=wall.material.depthWrite=false;
 const [body]=gather(wall,true,true,true);
 assert(body.cast&&!body.visible&&!body.refl,'the hidden walker and head cast without blocking the camera');
 assert.equal(gather(wall,true,false,true).length,0);
 wall.material.colorWrite=wall.material.depthWrite=true;
 const [tree]=gather(wall,false,true,false);
 assert(tree.cast&&!tree.visible,'camera visibility does not limit light visibility');

 const source=read('graphics.js')
  .replace(/^import .*$/m,'const createUnderstory=null;')
  .replace(/import\('\.\/gpu-stage\.js\?v=\d+'\)/,'loadGPU()')
  .replace('export const presets','const presets')
  .replace('export async function','async function');
 const elements={};
 const document={getElementById:id=>elements[id]??={value:'auto'}};
 const navigator={},media=()=>({matches:false});
 let storage='bad storage',create,opened=0;
 const fail=()=>{throw Error('No adapter');};
 const loadGPU=async()=>({createStage:()=>{opened++;return create();}});
 const localStorage={getItem:()=>storage,setItem:(k,v)=>{storage=v;}};
 const init=new Function('document','localStorage','navigator','matchMedia','loadGPU','console',source+'\nreturn initGraphics;')
   (document,localStorage,navigator,media,loadGPU,{info(){},warn(){}});
 class WebGLRenderer {}
 const settings=await init({WebGLRenderer});
 const gl=settings.renderer;
 assert(gl instanceof WebGLRenderer);
 assert.equal(opened,0);
 assert.match(elements.graphicsStatus.textContent,/WebGPU unavailable/);
 let current;
 settings.connect(next=>current=next);
 const select=async(e,q='auto')=>{
  elements.graphicsEngine.value=e;elements.graphicsQuality.value=q;
  await elements.graphicsEngine.onchange();
 };
 navigator.gpu={};create=fail;
 await select('gpu');assert.equal(current,gl);
 let released=0;
 const device={dispose(){released++;}};
 let resolve;
 create=()=>new Promise(r=>{resolve=r;});
 const previous=select('gpu');
 await Promise.resolve();
 await select('gl','medium');
 resolve(device);await previous;
 assert.equal(current,gl);assert.equal(released,1,'stale device released');
 create=()=>device;
 await select('auto');
 assert.equal(current,device);
 assert.equal(settings.info().name,'high');
 let t=0;
 const sample=(count,dt,busy)=>{for(let i=0;i<count;i++)settings.sample(t+=dt,busy);};
 sample(69,80,true);assert.equal(settings.info().name,'medium');
 sample(70,80,true);assert.equal(settings.info().name,'low');
 sample(320,33,false);assert.equal(settings.info().name,'low','idle cap cannot promote');
 sample(360,33,true);assert.equal(settings.info().name,'medium');
 await select('gpu','ultra');
 sample(320,90,true);assert.equal(settings.info().name,'ultra');
 assert.deepEqual(JSON.parse(storage),{engine:'gpu',quality:'ultra'});
 settings.failed(new Error('simulated loss'));
 assert.equal(released,2);assert.equal(current,gl);
 assert.match(elements.graphicsStatus.textContent,/WebGL 2 is active/);
 await select('gl','high');
 assert.match(elements.graphicsBadge.textContent,/WebGL 2.*high/);
 assert.equal(opened,3);
}

async function assets(){
 const T=await fromSource(read('vendor/three/three.module.min.js'));
 const src=read('understory.js').replace('import.meta.url',JSON.stringify(pathToFileURL(path.join(folder,'understory.js')).href));
 const {decodePatch,layers,createUnderstory}=await fromSource(src);
 const mix={...layers('bamboo','autumn'),...layers('waterfall','spring')};
 assert.equal(Object.keys(mix).length,9);
 assert.equal(layers('orchard','winter').bloom,undefined);
 assert.deepEqual(layers('city','summer'),{});
 for(const key in mix){
  const patches=JSON.parse(read('vendor/habitat/'+key+'.json')).map(pair=>decodePatch(T,pair));
  assert.equal(patches.length,2);
  assert(patches[1].index.count>patches[0].index.count,key+' gains triangles near the camera');
  for(const g of patches){
   for(const attr of Object.values(g.attributes))assert(attr.array.every(Number.isFinite));
   assert(g.boundingSphere.radius>0);assert.equal(g.index.count%3,0);
   assert(g.index.array.every(k=>k<g.attributes.position.count));
  }
 }
 const land=new T.Group();
 const rng=key=>{let s=key.length;return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);};
 const {createNature}=await fromSource(read('nature.js'));
 const nature=createNature(T,true);
 const pad=new T.Matrix4().makeTranslation(0,.003,0);
 assert(nature.fitsContact(()=>({height:0,land:true}),pad));
 assert(!nature.fitsContact(x=>({height:x<.18?0:-1,land:true}),pad),'a contact shadow must not span a drop');
 assert(!nature.fitsContact((x,z)=>({height:0,land:z<=.2}),pad),'no shadow patches over the bank');
 const floor=createUnderstory(T,land,nature,-.8,rng,()=>{});
 const options={place:'forest',season:'summer',key:'tree',quality:{density:1},snow:0,
  soil:(x,z)=>({land:z>0,height:x*.1}),clearance:x=>x>.5};
 const original=global.fetch;
 let allow;
 const ready=new Promise(r=>{allow=r;});
 global.fetch=async url=>{await ready;return {ok:true,json:()=>JSON.parse(fs.readFileSync(url,'utf8'))};};
 try{
  const first=floor.build(options);
  assert(floor.pending);
  await floor.build({...options,place:'city'});
  allow();await first;
  assert(!floor.pending);assert.equal(floor.group.children.length,0,'stale ground ignored');
  await floor.build(options);
  const foliage=()=>floor.group.children.filter(o=>o.name==='fern');
  assert(foliage().length>0);
  const snapshot=()=>foliage().map(o=>Array.from(o.instanceMatrix.array));
  const initial=snapshot();
  for(const batch of foliage()){
   const matrix=new T.Matrix4(),p=new T.Vector3();
   for(let i=0;i<batch.count;i++){
    batch.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);
    assert(p.x>.5&&p.z>0,'structures and water left clear');
    assert(Math.abs(p.y-.1*p.x+.021)<.00001,'plant rests on soil');
   }
  }
  const closest=foliage()[0],count=closest.geometry.index.count;
  floor.update(closest.boundingSphere.center);
  assert(closest.geometry.index.count>count);
  floor.update(new T.Vector3(0,0,100));assert.equal(closest.geometry.index.count,count);
  await floor.build(options);assert.deepEqual(snapshot(),initial,'same story, same layout');
  await floor.build({...options,place:'lake',rootRadius:.23,clearance:()=>true,
   soil:(x,z)=>{const r=Math.hypot(x,z);return {land:r<4,height:Math.min(0,3.96-r)};}});
  let reeds=0,smallPlants=0;
  for(const batch of floor.group.children){
   if(!['reeds','fern','bloom'].includes(batch.name))continue;
   const matrix=new T.Matrix4(),p=new T.Vector3();
   for(let i=0;i<batch.count;i++){
    batch.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);
    const r=Math.hypot(p.x,p.z);
    assert(r>=.23&&r<4,'plants stay outside the trunk and on land');
    if(batch.name==='reeds'){assert(r>2.65,'reeds follow the shore');reeds++;}
    else if(r<1.4)smallPlants++;
   }
  }
  assert(reeds&&smallPlants,'lower growth can reach the roots while tall reeds hug the shore');
 }finally{global.fetch=original;}
}

(async()=>{await rendering();await assets();console.log('Graphics and ground assets passed');})()
 .catch(e=>{console.error(e);process.exitCode=1;});
