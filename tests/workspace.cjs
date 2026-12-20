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
 const {createWalker}=await import(moduleURL(read('walk.js')));
 const inputs={},listeners={};
 const listen=(key,fn)=>{listeners[key]=fn;};
 global.document={getElementById:id=>inputs[id]??={setAttribute(){},querySelectorAll:()=>[]},
  body:{classList:{toggle(){}}},addEventListener:listen};
 global.window={addEventListener:listen};
 const camera=new THREE.PerspectiveCamera(42,1,.2,100);
 camera.position.set(4,7,12);
 const controls={enabled:true,target:new THREE.Vector3(0,2,0),update(){}};
 const place={pl:{urban:true}};
 let barrier=false,shore=Infinity;
 const walker=createWalker({camera,controls,site:()=>place,ground:-.8,activate(){},
  host:{addEventListener:listen},surface:(x,z)=>({land:z<shore,height:.2}),
  blocked:(x,z)=>barrier&&z>9});
 const distance=()=>Math.hypot(camera.position.x,camera.position.z);
 function move(key,n){
  const e={key,preventDefault(){}};
  listeners.keydown(e);
  for(let i=0;i<n;i++)walker.move(.04);
  listeners.keyup(e);
 }
 inputs.walk.onclick();
 assert(walker.active&&!controls.enabled);
 assert(Math.abs(camera.position.y-1.02)<1e-6);
 barrier=true;move('s',150);
 assert(camera.position.z<=9&&camera.position.z>8.8);
 barrier=false;move('ArrowDown',500);
 assert(distance()<=30&&distance()>29.8);
 listeners.keydown({key:'Escape'});
 assert(!walker.active&&controls.enabled);
 assert.equal(camera.near,.2);assert.equal(camera.fov,42);
 assert.deepEqual(camera.position.toArray(),[4,7,12]);
 assert.deepEqual(controls.target.toArray(),[0,2,0]);
 place.pl={cave:true};inputs.walk.onclick();move('s',200);
 assert(distance()<=7.5&&distance()>7.3);
 inputs.walk.onclick();
 place.pl={};shore=7;inputs.walk.onclick();move('s',90);
 assert(camera.position.z<7&&camera.position.z>6.8);
 console.log('PASS local library, legacy migration, damaged saves, walk limits and camera restoration');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
