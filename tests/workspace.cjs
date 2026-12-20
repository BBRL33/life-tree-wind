'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const M=require('../dist/model');
const read=file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8');
const data=new Map(),storage={
 getItem:key=>data.get(key)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:key=>data.delete(key),
 get length(){return data.size;},key:i=>Array.from(data.keys())[i]
};
const window={};
vm.runInNewContext(read('library.js'),{window,TreeModel:M,localStorage:storage,crypto});
const L=window.DodonaLibrary;
const legacy=M.sample();
storage.setItem('life-tree-builder-v2',JSON.stringify(legacy));
storage.setItem('life-tree-story-draft','First draft');
L.migrate();
assert.equal(L.list().length,1);
assert.equal(L.get('legacy').story,'First draft');
assert.equal(L.get('legacy').design.title,legacy.title);
const first=L.fresh(),second=L.fresh();
assert.notEqual(first,second);
L.save({id:first,design:legacy,story:'One'});
L.save({id:second,design:legacy,story:'Two'});
const changed=L.get(first);
changed.design.title='Revised';
L.save(changed);
assert.equal(L.get(first).design.title,'Revised');
assert.equal(L.get(second).design.title,legacy.title);
assert.equal(L.get(second).story,'Two');
assert.throws(()=>L.save({id:'../',design:legacy}));
L.remove('legacy');L.migrate();
assert.equal(L.list().length,2,'a deleted migrated tree stays deleted');
assert(storage.getItem('life-tree-builder-v2'),'retain the original data');
let skipped=0;
storage.setItem('dodona-tree-v1:corrupt','{');
assert.equal(L.list(()=>skipped++).length,2);
assert.equal(skipped,1);

// Both blank editor routes start from the same neutral "Beginning" block.
const D=require('../dist/diary'),app=read('app.js');
const startup={M,D,localStorage:storage,design:null};
vm.runInNewContext(app.slice(app.indexOf('let kindToast'),app.indexOf('// ---- The scene:'))+
 app.slice(app.indexOf('function seedTree()'),app.indexOf("$('fitView').onclick")),startup);
let previous;
for(let i=0;i<24;i++){
 startup.seedTree();
 const tree=startup.design.tree;
 assert(M.TREES[tree]);
 assert.notEqual(tree,previous,'successive new trees use different species');
 startup.fitKind(true);
 assert.equal(startup.design.tree,tree,'the first redraw keeps the starter');
 startup.design=M.validate(startup.design);
 startup.fitKind(true);
 assert.equal(startup.design.tree,tree,'reopening a save keeps its species');
 previous=tree;
}
startup.design={...startup.design,tree:'birch',treeBy:'you'};
startup.fitKind(true);
assert.equal(startup.design.tree,'birch');
const short=['A quiet afternoon.','The window opened.','I sat on the steps.'];
assert(new Set(short.map(text=>D.story(text).plan.tree)).size>1);
for(const text of short)assert.equal(D.story(text).plan.tree,D.story(text).plan.tree);
assert.equal(D.chooseTree('I remember the station.').tree,'ginkgo');
assert.equal(D.chooseTree('I learned to play piano.').tree,'apple');
assert.equal(D.chooseTree('I started over.').tree,'birch');
assert.equal(D.chooseTree('We sat beside a birch.').tree,'birch');
assert.equal(D.chooseTree('We crossed a tidal marsh.').tree,'mangrove');
console.log('PASS starter variety, stable readings and explicit species');

const moduleURL=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
(async()=>{
 const THREE=await import(moduleURL(read('vendor/three/three.module.min.js')));
 const {createWalker,collectWalkShapes}=await import(moduleURL(read('walk.js')));
 const inputs={},listeners={};
 const listen=(key,fn)=>{listeners[key]=fn;};
 global.document={getElementById:id=>inputs[id]??={setAttribute(){},showModal(){this.open=true;},close(){this.open=false;}},
  body:{classList:{toggle(){},add(){},remove(){}}},addEventListener:listen,
  exitPointerLock(){this.pointerLockElement=null;listeners.pointerlockchange();}};
 let bobbing=false;
 global.window={addEventListener:listen,DodonaUI:{bobbing:()=>bobbing}};
 const camera=new THREE.PerspectiveCamera(42,1,.2,100);
 camera.position.set(4,7,12);
 const controls={enabled:true,target:new THREE.Vector3(0,2,0),update(){}};
 const place={pl:{urban:true}},host={addEventListener:listen,requestPointerLock(){
  document.pointerLockElement=this;listeners.pointerlockchange();
 }};
 const world=new THREE.Group(),rockGeo=new THREE.BoxGeometry(1,1.4,1);
 rockGeo.userData.walkRock=true;
 const rocks=new THREE.InstancedMesh(rockGeo,new THREE.MeshBasicMaterial(),1);
 const pier=new THREE.Group(),boat=new THREE.Group();
 pier.userData.walkShape='pier';boat.userData.walkShape='boat';
 world.add(rocks,pier,boat);
 const x=Math.sin(.24),z=Math.cos(.24);
 rocks.setMatrixAt(0,new THREE.Matrix4().makeTranslation(9*x,.1,9*z));
 pier.position.set(0,-.8,0);pier.rotation.y=.24;
 boat.position.set(-4,-.5,1);
 const shapes=collectWalkShapes(THREE,world);
 assert.deepEqual(shapes.map(s=>s.kind),['rock','pier','boat']);
 assert(Math.abs(shapes[1].top+.355)<1e-6);
 let barrier=false,shore=Infinity,objects=[];
 const walker=createWalker({camera,controls,site:()=>place,ground:-.8,activate(){},host,colliders:()=>objects,
  surface:(x,z)=>({land:z<shore,height:z<shore?.2:z<shore+.3?-.05:-3,water:-.06}),
  blocked:(x,z)=>barrier&&z>9});
 const distance=()=>Math.hypot(camera.position.x,camera.position.z);
 const key=(key,on=true)=>listeners[on?'keydown':'keyup']({key,preventDefault(){}});
 const tick=n=>{for(let i=0;i<n;i++)walker.move(.04);};
 function move(k,n){key(k);tick(n);key(k,false);}
 const start=()=>inputs.walk.onclick();
 start();
 assert(walker.active&&!controls.enabled&&document.pointerLockElement===host);
 assert(Math.abs(camera.position.y-1.02)<1e-6);
 barrier=true;move('s',150);
 assert(camera.position.z<=9&&camera.position.z>8.8);
 barrier=false;move('ArrowDown',500);
 assert(distance()<=30.00001&&distance()>29.8);
 key('Escape');
 assert(walker.paused&&inputs.pauseMenu.open&&!document.pointerLockElement);
 const held=camera.position.clone();move('w',5);
 assert(camera.position.equals(held));
 walker.resume();assert(!walker.paused&&!inputs.pauseMenu.open);
 const rotation=camera.rotation.y;listeners.mousemove({movementX:22,movementY:-5});
 assert.notEqual(camera.rotation.y,rotation);
 document.exitPointerLock();assert(walker.paused);
 walker.exit();
 assert(!walker.active&&controls.enabled&&!inputs.pauseMenu.open);
 assert.equal(camera.near,.2);assert.equal(camera.fov,42);
 assert.deepEqual(camera.position.toArray(),[4,7,12]);
 assert.deepEqual(controls.target.toArray(),[0,2,0]);
 place.pl={cave:true};start();move('s',200);
 assert(distance()<=7.50001&&distance()>7.3);
 walker.exit();place.pl={};start();
 move('s',1);const once=distance();assert(once>6.2&&once<6.28);
 tick(1);assert(distance()>once,'coasting after release');
 move(' ',7);assert(camera.position.y>1.85,'jump above ground');
 tick(30);assert(Math.abs(camera.position.y-1.02)<1e-5,'land from jump');
 walker.exit();start();move('s',25);
 assert(distance()>10&&distance()<10.3);
 assert(Math.abs(camera.position.y-1.02)<1e-6);
 walker.exit();bobbing=true;start();key('Shift');move('s',25);
 assert(distance()>12.8&&Math.abs(camera.position.y-1.02)>.0001);
 walker.exit();bobbing=false;start();
 key('w');
 for(let i=0;i<70;i++){tick(1);assert(distance()>=1.14999,'trunk remains solid');}
 assert(camera.position.z<-1,'slide around the trunk on a direct approach');
 walker.exit();objects=shapes.slice(0,1);start();key('s');
 for(let i=0;i<40;i++){
  tick(1);assert(Math.hypot(camera.position.x-9*x,camera.position.z-9*z)>.739,'solid rock');
 }
 assert(distance()>10,'glance around a rock');
 walker.exit();objects=[];shore=7;start();move('s',65);
 assert(camera.position.z>10&&Math.abs(camera.position.y+.28)<.001,'swim with head above the water');
 move('w',76);assert(camera.position.z<7&&camera.position.y>.9,'return to shore');
 walker.exit();
 // Enter a pier from shore, then try crossing the same edge from deep water.
 pier.position.set(8*x,-.8,8*z);pier.rotation.y=Math.PI+.24;
 objects=collectWalkShapes(THREE,world).filter(s=>s.kind==='pier');
 shore=8;start();move('s',19);
 assert(Math.abs(camera.position.y-1.265)<.01,'walk on the pier deck');
 walker.exit();shore=6.4;start();move('s',37);
 assert(distance()<7.4&&camera.position.y<0,'cannot swim through the pier');
 key(' ');move('s',20);
 assert(distance()>8&&camera.position.y>1.1,'jump onto deck');
 walker.exit();boat.position.set(10*x,-.6,10*z);boat.rotation.y=.24;
 objects=collectWalkShapes(THREE,world).filter(s=>s.kind==='boat');
 start();move('s',38);assert(distance()<9.2,'cannot swim through the hull');
 walker.exit();
 console.log('PASS library, walking physics, pointer lock, pause, wet shores, hull, pier and rocks');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
