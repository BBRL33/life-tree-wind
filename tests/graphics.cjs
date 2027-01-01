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
 assert.doesNotMatch(shaders.finish,/\.027\*\(seed-\.5\)/);
 assert.match(shaders.finish,/shown\+=vec3f\(grain\*strength\*smoothstep/);
 // Exercise the actual WebGPU draw-list filters for a faded wall, a
 // camera-culled tree, and a deliberately invisible material.
 const stage=read('gpu-stage.js');
 // Exercise the actual render-target allocator without a browser. Every
 // read must follow its writer, including on mobile and odd-sized views.
 const allocation=new Function(`
  const canvas={},hdr='rgba16float',z='depth24plus',U={RENDER_ATTACHMENT:1,TEXTURE_BINDING:2};
  const texture=(w,h,format)=>({w,h,format,createView(){return this;},destroy(){this.released=true;}});
  const d={createTexture:({size,format})=>texture(...size,format),createBindGroup:x=>x};
  const group=(_,inputs)=>inputs,blank={},uniforms={},clamp={},light={},comparison={};
  const pipeline={getBindGroupLayout:()=>null};
  const resolveDepth=pipeline,contacts=pipeline,reduce=pipeline,expand=pipeline,extract=pipeline,scattering=pipeline,final=pipeline;
  let targets;
  ${stage.slice(stage.indexOf('function allocate('),stage.indexOf('const vp=new T.Matrix4()'))}
  return (width,height,steps,style=1)=>{
   Object.assign(canvas,{width,height});
   allocate({steps,shadow:steps*100,mirror:512},style);
   return targets;
  };
 `)();
 const wide=allocation(1001,737,20);
 assert(wide.multisample);
 assert.equal(wide,allocation(1001,737,20),'retain targets on steady frames');
 assert.deepEqual(wide.passes.map(p=>p.view.w),[501,501,251,126,63,32,63,126,251,501]);
 const pending=new Set(wide.passes.map(p=>p.view));
 for(const pass of wide.passes){
  assert(!pass.inputs.some(input=>pending.has(input)),'never sample an unfinished or current attachment');
  pending.delete(pass.view);
 }
 assert.equal(wide.finish[6],wide.passes[0].view);
 assert.equal(wide.finish[7],wide.passes.at(-1).view);
 assert(!wide.shadowGroup.includes(wide.lamps),'the lamp atlas cannot sample itself');
 assert(!allocation(2560,1440,28).multisample,'cap the cost of a high pixel count');
 assert(wide.list.every(item=>item.released),'resize frees the entire old pyramid');
 assert.equal(allocation(850,583,12).passes.length,8);
 assert.equal(allocation(850,583,8).passes.length,0);
 assert.equal(allocation(850,583,20,2).passes.length,9,'anime retains glow and omits contact shading');
 assert.equal(allocation(850,583,20,5).passes.length,0,'no photographic post passes for print');
 assert(allocation(1,1,20).list.every(r=>r.w>0&&r.h>0));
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
 // Run the actual geometry upload code, including a dynamic normal
 // change, odd short-index count and a mesh crossing the 16-bit limit.
 const stage=read('gpu-stage.js');
 const geometry=new Function('T',`
  const vertices=new Map(),B={},sequence=1;
  function upload(array){return {array:array.slice(),destroy(){}}}
  const d={queue:{writeBuffer(buf,offset,array){buf.array.set(array)}}};
  ${stage.slice(stage.indexOf(' function geometry(g){'),stage.indexOf(' const plain=upload'))}
  return geometry;
 `)(T);
 const triangle=new T.BufferGeometry();
 const p=new T.Float32BufferAttribute([1,2,3, 4,5,6, 7,8,9],3).setUsage(T.DynamicDrawUsage);
 triangle.setAttribute('position',p);
 const normals=new T.Float32BufferAttribute([-.6,.8,0, 0,1,0, 0,0,1],3);
 triangle.setAttribute('normal',normals);
 triangle.setAttribute('color',new T.Float32BufferAttribute([2,.5,.25, 1,1,1, 1,1,1],3));
 triangle.setAttribute('uv',new T.Float32BufferAttribute([-.25,256.25, 0,1, 1,1],2));
 triangle.setAttribute('aS',new T.Float32BufferAttribute([7.125,0,0],1));
 triangle.setIndex([0,1,2]);
 const record=geometry(triangle),raw=record.v.array;
 assert.equal(record.indexFormat,'uint16');
 assert.deepEqual([...record.indices.array],[0,1,2,0]);
 assert.equal(triangle.index.count,3,'padding never adds a drawn index');
 assert.equal(raw.byteLength,3*36);
 const packed=new Int16Array(raw.buffer),half=new Uint16Array(raw.buffer);
 assert.deepEqual([raw[0],raw[1],raw[2],raw[5],raw[6]],[1,2,3,-.25,256.25]);
 assert(Math.abs(packed[6]/32767+.6)<.00002);
 assert.deepEqual([...half.slice(14,18)].map(T.DataUtils.fromHalfFloat),[2,.5,.25,7.125]);
 normals.setXYZ(0,1,0,0);normals.needsUpdate=true;
 assert.equal(geometry(triangle),record);assert.equal(packed[6],32767);
 const stream=new T.BoxGeometry(),start=geometry(stream);
 const vb=start.v,ib=start.indices;
 stream.attributes.position.setX(0,3.25);stream.attributes.position.needsUpdate=true;
 geometry(stream);
 assert.equal(start.v.array[0],3.25,'stream static-hint position changes');
 const next=stream.attributes.position.clone();next.setX(0,2.75);next.needsUpdate=true;
 stream.setAttribute('position',next);
 const changed=geometry(stream);
 assert.equal(changed.v,vb);assert.equal(changed.indices,ib);assert.equal(vb.array[0],2.75);
 stream.setIndex([0,1,2]);assert.notEqual(geometry(stream).indices,ib,'rebuild after a topology change');
 const trim=new Function('vertices','copies','textures','bindings','frameGroups','sequence',
  stage.slice(stage.indexOf(' function trimCache()'),stage.indexOf(' // Render successively'))+'trimCache();');
 const dropped=[],buffer=(id,size)=>({size,destroy(){dropped.push(id);}});
 const inactive=new Map([[1,{at:190,v:buffer('recent',8192)}],[2,{at:200,v:buffer('live',50000000)}]]);
 const copies=new Map([[1,{at:49,buf:buffer('expired',16)}]]);
 const images=new Map([[1,{at:95,img:buffer('old',0),bytes:32*1024*1024}]]);
 const bindings=new Map([[1,1]]),globals=new Map([[1,1]]);
 trim(inactive,copies,images,bindings,globals,200);
 assert.deepEqual(dropped,['expired','old']);assert.equal(inactive.size,2);
 assert.equal(bindings.size+globals.size,0,'drop stale texture views');
 trim(inactive,copies,images,bindings,globals,342);
 assert.deepEqual(dropped.slice(2),['recent','live'],'release previously visible data over budget');
 const drawInstances=new Function('T',`
  const plain=null,identity=new T.Matrix4().elements,copies=new Map(),sequence=1,B={};
  let writes=0;
  const upload=array=>({array:array.slice()}),d={queue:{writeBuffer(buf,offset,array){writes++;buf.array.set(array)}}};
  ${stage.slice(stage.indexOf(' function instances(o,num)'),stage.indexOf(' let targets,ratio'))}
  return (o,n=1)=>[instances(o,n).array,writes];
 `)(T);
 const moving=new T.InstancedMesh(stream,new T.MeshBasicMaterial(),1);
 drawInstances(moving);next.needsUpdate=true;
 assert.equal(drawInstances(moving)[1],0,'changing mesh vertices leaves the instance transform alone');
 moving.setMatrixAt(0,new T.Matrix4().makeTranslation(3,4,5));moving.instanceMatrix.needsUpdate=true;
 assert.equal(drawInstances(moving)[0][13],4);
 const points=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([1,0,0],3)));
 drawInstances(points);
 points.geometry.setAttribute('position',new T.Float32BufferAttribute([4,0,0],3));
 assert.equal(drawInstances(points)[0][12],4,'replacing particle positions refreshes translations');
 const shoots=new T.InstancedMesh(stream,new T.MeshBasicMaterial(),2);
 shoots.setMatrixAt(1,new T.Matrix4().makeTranslation(7,0,0));
 shoots.setColorAt(1,new T.Color(.2,.25,.5));
 shoots.userData.patches={order:new Uint32Array([1,0])};
 const reordered=drawInstances(shoots,2)[0];
 assert.deepEqual([reordered[12],reordered[17],reordered[36]],[7,.25,0],'patches keep matching colours');
 const submit=new Function('blockBounds',stage.slice(stage.indexOf('  function geometryDraw('),
  stage.indexOf('  if(activeSpots.length){',stage.indexOf('  function geometryDraw(')))+'return geometryDraw;')(new T.Box3());
 const calls=[],pass={setBindGroup(){},setVertexBuffer(){},setIndexBuffer(){},drawIndexed(...args){calls.push(args);}};
 shoots.userData.patches.cells=[-4,0,1,4,2].map((x,i)=>({first:i*10,count:10,
  bounds:new T.Box3(new T.Vector3(x,0,0),new T.Vector3(x+.2,1,1))}));
 const rec={o:shoots,mesh:{indices:{}},count:24,start:0,num:50};
 submit(pass,rec,null,{intersectsBox:b=>b.min.x>=0&&b.min.x<3});
 assert.deepEqual(calls,[[24,20,0,0,10],[24,10,0,0,40]],'combine adjacent cells only');
 calls.length=0;
 submit(pass,rec,null,{intersectsBox:b=>b.min.x<0});
 assert.deepEqual(calls,[[24,10,0,0,0]],'reflection has independent visibility');
 const big=new T.BufferGeometry();
 big.setAttribute('position',new T.BufferAttribute(new Float32Array(65537*3),3));
 big.setIndex([0,1,65536]);
 assert.equal(geometry(big).indexFormat,'uint32');
 assert.equal(geometry(big).indices.array[2],65536);
 const {blossomShape}=await fromSource(read('botany.js'));
 const blossom=blossomShape(T);
 assert(blossom.index.count<=300&&blossom.attributes.position.count<100);
 assert(blossom.attributes.normal.array.every(Number.isFinite));
 blossom.computeBoundingBox();
 assert(blossom.boundingBox.min.x<-.82&&blossom.boundingBox.max.x>.82&&blossom.boundingBox.max.y>.5);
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
  land.position.set(120,2,70);land.rotation.y=1.7;
  floor.update(floor.group.localToWorld(closest.boundingSphere.center.clone()));
  assert(closest.geometry.index.count>count,'detail uses local distance in a transformed Woods habitat');
  function checkFamily(name,limit){
   const group=floor.group.getObjectByName(name),m=new T.Matrix4(),v=new T.Vector3();
   assert(group?.count>0&&group.count<=limit,name+' has a bounded population');
   assert(group.geometry.attributes.normal.array.every(Number.isFinite));
   let near=false;
   for(let i=0;i<group.count;i++){
    group.getMatrixAt(i,m);v.setFromMatrixPosition(m);
    assert(v.x>.5&&v.z>0&&Math.abs(v.y-v.x*.1)<1e-5,'each member has its own checked footing');
    near||=v.length()<5;
   }
   assert(near,name+' has a nearby cluster');
  }
  checkFamily('Fungi',47);
  await floor.build({...options,season:'winter'});assert(!floor.group.getObjectByName('Fungi'));
  await floor.build({...options,place:'desert'});
  checkFamily('Rosettes',80);checkFamily('Stone chips',240);
  assert(!floor.group.getObjectByName('Fungi'));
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
