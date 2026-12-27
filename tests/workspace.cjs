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
// The same control follows real edits, including undo and reverting story text.
const controlsById={switchTemplate:{},storyText:{value:'Draft'},exitLabel:{},pauseExit:{},undo:{},readyDownload:{},
 discardExit:{},pauseDiscard:{},discardHint:{},cancelDiscard:{},confirmDiscard:{},viewMode:{},editMode:{},
 discardDialog:{open:false,showModal(){this.open=true;},close(){this.open=false;}},
 saveExit:{querySelector:()=>({toggleAttribute(){}})}};
const editor={$:id=>controlsById[id],sharedId:null,savedId:null,sourceExample:null,resident:null,saveDirty:false,exportUrl:null,
 design:{title:'Draft',nodes:[]},history:[],updateAll(){}};
vm.runInNewContext(app.slice(app.indexOf('function checkpoint()'),app.indexOf("addEventListener('beforeunload'"))+
 app.slice(app.indexOf('let baseline=null;'),app.indexOf('let kindToast'))+
 app.slice(app.indexOf("$('undo').onclick="),app.indexOf("$('treeTitle').addEventListener")),editor);
function checkExit(dirty){
 assert.equal(editor.saveDirty,dirty);
 assert.equal(controlsById.exitLabel.textContent,dirty?'Save & exit':'Exit');
 assert.equal(controlsById.pauseExit.textContent,controlsById.exitLabel.textContent);
 assert.equal(controlsById.discardExit.hidden,!dirty);
 assert.equal(controlsById.pauseDiscard.hidden,!dirty);
}
editor.markSaved();checkExit(false);
assert(controlsById.switchTemplate.hidden,'blank trees do not switch templates');
editor.sourceExample='lasttrain';editor.markSaved();
assert(!controlsById.switchTemplate.hidden,'an untouched template can be switched');
editor.savedId='local';editor.syncExit();assert(controlsById.switchTemplate.hidden,'keep saved copies separate');
editor.savedId=null;editor.syncExit();
editor.checkpoint();editor.design.title='Rename';editor.dirty();checkExit(true);
assert(controlsById.switchTemplate.hidden);
controlsById.undo.onclick();checkExit(false);assert(!controlsById.switchTemplate.hidden);
controlsById.storyText.value='New story';editor.dirty();checkExit(true);
assert(controlsById.switchTemplate.hidden);
controlsById.storyText.value='Draft';editor.dirty();checkExit(false);assert(!controlsById.switchTemplate.hidden);
editor.sharedId='read-only';editor.design.title='Visitor';editor.dirty();checkExit(false);
assert(controlsById.switchTemplate.hidden,'shared links stay on their own tree');
editor.resident={};editor.dirty();checkExit(true);
editor.markSaved();checkExit(false);

// The picker stays in the same workspace and rechecks for edits on selection.
let selectTemplate,route,viewUpdated=false;
Object.assign(editor,{sharedId:null,resident:null,viewer:true,saving:false,M,Mu:{},EXAMPLES:[],leafIcon(){},
 TreeExamplePicker:{mount(...args){selectTemplate=args.at(-1);return ()=>{};}},
 window:{LifeTree:{},history:{replaceState(a,b,url){route=url;}}},
 loadExample(ex,reset){assert(reset);editor.design.title=ex.name;editor.markSaved();},
 closeGuide(){},updateViewerStory(){viewUpdated=true;},requestAnimationFrame(){}});
Object.assign(controlsById,{reading:{},breakdown:{},inspectorBody:{}});
editor.syncExit();
vm.runInNewContext(app.slice(app.indexOf('let browseTemplates;'),app.indexOf("$('viewMode').onclick=")),editor);
controlsById.switchTemplate.onclick();
const nextTemplate={id:'drift',name:'Postmark at Low Tide'};
controlsById.storyText.value+='.';
selectTemplate(nextTemplate);
assert.equal(route,undefined,'a late edit cannot be lost while the chooser is open');
controlsById.storyText.value='Draft';editor.dirty();
selectTemplate(nextTemplate);
assert.equal(route,'/viewer?example=drift');assert(viewUpdated);checkExit(false);
editor.viewer=false;selectTemplate({id:'skyline',name:'The Forty-Ninth Floor'});
assert.equal(route,'/editor?example=skyline');assert.equal(editor.sourceExample,'skyline');checkExit(false);

// Discard never calls the save path, even for a helper editing a shared tree.
const departures=[];
editor.location={replace:url=>departures.push(url)};
vm.runInNewContext(app.slice(app.indexOf('function homeRoute()'),app.indexOf('function download(')),editor);
for(const [example,id,resident,hint] of [['skyline',null,null,/template/],[null,null,null,/new tree/],
 ['skyline',first,null,/saved tree/],[null,null,{},/saved tree/]]){
 Object.assign(editor,{sourceExample:example,savedId:id,resident,sharedId:resident?'shared':null});
 editor.markSaved();controlsById.storyText.value+='!';editor.dirty();checkExit(true);
 editor.setSaving(true);controlsById.discardExit.onclick();
 assert(!controlsById.discardDialog.open);assert(controlsById.pauseDiscard.disabled);
 editor.setSaving(false);controlsById.discardExit.onclick();
 assert(controlsById.discardDialog.open);assert.match(controlsById.discardHint.textContent,hint);
 controlsById.cancelDiscard.onclick();checkExit(true);assert(!controlsById.discardDialog.open);
 assert.equal(departures.length,0);
 controlsById.pauseDiscard.onclick();controlsById.confirmDiscard.onclick();
 assert.equal(editor.saveDirty,false,'confirmed discard bypasses the browser unload prompt');
 assert.deepEqual(departures.splice(0),[resident?'/home?people':'/home']);
 controlsById.discardDialog.close();
}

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
 const {createWalkBody}=await import(moduleURL(read('walk-body.js')));
 const body=createWalkBody(THREE),root=body.root,mesh=name=>root.getObjectByName(name);
 const pose={dt:0,x:0,z:0,feet:0,eye:1.62,yaw:0,pitch:0,dx:0,dz:0,vy:0,grounded:true,depth:0,footing:()=>0};
 const animate=(changes={},count=1)=>{
  for(let i=0;i<count;i++)body.pose({...pose,dt:1/60,...changes});
  root.updateMatrixWorld(true);
 };
 const left=mesh('Left walking boot'),right=mesh('Right walking boot'),coat=mesh('Field jacket'),head=mesh('Head');
 assert(!root.visible);
 animate({dt:0});assert(root.visible);
 const limbs=[];root.traverse(o=>{if(o.isMesh)limbs.push(o);});
 assert(limbs.length>=14&&limbs.every(o=>o.castShadow&&!o.material.colorWrite&&!o.material.depthWrite));
 const pos=o=>o.getWorldPosition(new THREE.Vector3());
 const orientation=o=>new THREE.Euler().setFromQuaternion(o.getWorldQuaternion(new THREE.Quaternion()),'YXZ');
 const chest=mesh('Chest'),pelvis=mesh('Pelvis');
 assert(body.skeleton instanceof THREE.Skeleton);
 assert.equal(body.skeleton.bones.length,20);
 assert.equal(chest.parent.parent.parent,pelvis);
 assert.equal(right.parent.parent.parent.parent,pelvis);
 const stance=pos(right);
 animate({yaw:1,pitch:-.7},30);
 assert(Math.abs(root.rotation.y)<1e-6&&Math.abs(orientation(chest).y)<.02&&Math.abs(orientation(head).y-1)<1e-5);
 assert(stance.distanceTo(pos(right))<1e-6,'a glance does not rotate the hips or shuffle the feet');
 animate({yaw:1.92});
 assert(root.rotation.y>0&&Math.abs(orientation(head).y-orientation(chest).y)<=1.151,'the shoulders follow beyond neck range');
 animate({yaw:1.92},60);assert(root.rotation.y>1.4&&root.rotation.y<1.92,'a pivot eases to rest');
 body.show(true);
 assert(!head.material.colorWrite&&!mesh('Neck').material.depthWrite&&coat.material.colorWrite&&right.material.depthWrite);
 assert(limbs.every(o=>o.castShadow));
 animate({dt:0,footing:x=>x<0?.11:0});
 assert(Math.abs(pos(left).y-pos(right).y-.11)<1e-6,'feet on separate levels');
 const idleX=pelvis.position.x;
 animate({},75);
 assert(Math.abs(pelvis.position.x-idleX)>.005,'subtle idle weight transfer');
 for(const [speed,expected] of [[1.78,2.12],[3.28,2.7],[5.84,3.15]]){
  animate({dt:0});
  let steps=0,previous=0;
  for(let i=0;i<240;i++){
   animate({dz:-speed/60});
   const d=pos(right).z-pos(left).z;
   if(d*previous<0)steps++;
   previous=d;
  }
  assert(Math.abs(steps/4-expected)<.31,'walking and running cadence');
 }
 // Track a point halfway along the sole only when heel and toe are
 // both down. The foot must remain in world space as the root moves.
 for(const speed of [1.78,3.28,5.84]){
  animate({dt:0});
  let prev=null,flat=0,drift=0,high=0;
  for(let frame=1;frame<=180;frame++){
   const z=-speed*frame/60;
   animate({z,dz:-speed/60,pace:speed,travelPhase:(-z*Math.PI/(.395+.25*speed))%(2*Math.PI)});
   const heel=right.localToWorld(new THREE.Vector3(0,-.091,.06));
   const toe=right.localToWorld(new THREE.Vector3(0,-.091,-.18));
   const low=Math.min(heel.y,toe.y);
   assert(low>-.006,'sole clears the ground');
   high=Math.max(high,low);
   const down=Math.max(heel.y,toe.y)<.014;
   const sole=right.localToWorld(new THREE.Vector3(0,-.091,-.065));
   if(prev&&down){drift+=Math.hypot(sole.x-prev.x,sole.z-prev.z);flat++;}
   prev=down?sole:null;
  }
  assert(flat>14&&drift*60/flat<.015,'hold contact through stance at '+speed);
  assert(high>(speed>3?.19:.055),'swing clears the floor');
 }
 // Reproduce looking straight down in Walk. Forward is -Z. Compare
 // against the eye as well as the hip so moving the rig alone can't
 // hide a backward lean or an overextended step.
 const neckJoint=mesh('Neck joint'),rightKnee=mesh('Right knee'),leftKnee=mesh('Left knee');
 const leftHand=mesh('Left glove'),rightHand=mesh('Right glove');
 for(const speed of [1.78,3.28,5.84]){
  animate({dt:0});
  let reach=-Infinity,kneeLead=-Infinity,counterSwing=0;
  for(let frame=1;frame<=120;frame++){
   const z=-speed*frame/60;
   animate({pitch:-1.35,z,dz:-speed/60,pace:speed,travelPhase:(-z*Math.PI/(.395+.25*speed))%(2*Math.PI)});
   if(frame<=30)continue;
   assert(pos(pelvis).z-pos(neckJoint).z>(speed>3?.15:.07),'lean into forward motion');
   reach=Math.max(reach,z-pos(right).z,z-pos(left).z);
   const r=pos(rightKnee).z,l=pos(leftKnee).z,lead=z-Math.min(r,l);
   if(lead>kneeLead){
    kneeLead=lead;
    counterSwing=(r<l?1:-1)*(pos(rightHand).z-pos(leftHand).z);
   }
  }
  assert(reach<(speed>3?.04:.16)&&kneeLead<.045,'legs stay under the viewpoint at '+speed);
  if(speed>3)assert(counterSwing>.1,'opposite hand leads at peak knee drive');
 }
 animate({dt:0});animate({pitch:-1.35,dz:3.28/60,pace:3.28},45);
 assert(pos(neckJoint).z>pos(pelvis).z,'backpedalling releases the forward lean');
 animate({dt:0,footing:(x,z)=>-.2*z});
 assert(orientation(right).x>.18,'toe follows an uphill grade');
 animate({dt:0});
 let planted=0;
 for(let i=0;i<27;i++){
  const a=pos(left),b=pos(right),rotation=root.rotation.y;
  animate({yaw:2.12});
  assert(Math.abs(rotation-root.rotation.y)<.09,'the hips cannot snap to the camera');
  if(Math.min(a.distanceTo(pos(left)),b.distanceTo(pos(right)))<.001)planted++;
 }
 assert(planted>18,'one boot supports the body during a pivot');
 const arm=mesh('Left shoulder'),poses=new Set();
 for(let i=0;i<75;i++){
  animate({dz:-5.84/60});
  poses.add(arm.rotation.x.toFixed(2));
  assert(limbs.every(o=>o.matrixWorld.elements.every(Number.isFinite)));
 }
 assert(poses.size>12&&mesh('Right elbow').rotation.x>1,'sprint swings the arms and tucks the elbows');
 animate({dx:3.28/60},45);
 assert(Math.abs(root.rotation.y+Math.PI/2)<.05,'hips follow actual lateral travel');
 assert(pos(left).z<pos(right).z,'strafe without crossing boots');
 const gap=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
 // Test world-space headings, including a turn across the -pi/+pi seam.
 for(const [look,path,expected] of [[0,.78,.78],[.32,Math.PI+.32,.32],[3,3.91,3.91],[-2.7,-3.49,-3.49]]){
  animate({dt:0,yaw:look});
  animate({yaw:look,dx:-Math.sin(path)*.05,dz:-Math.cos(path)*.05},65);
  assert(gap(root.rotation.y,expected)<.02,'turn with the route and backpedal while reversing');
  assert(gap(orientation(head).y,orientation(chest).y)<1.16,'stay within neck range');
 }
 animate({dt:0});
 animate({dz:-3.28/60},60);
 animate({},70);
 const resting=pos(right);animate({},80);
 assert(pos(right).distanceTo(resting)<.001,'breathing and weight shift keep the boots planted');
 animate({grounded:false,vy:3},10);
 assert(pos(left).y>.16&&pos(right).y>.16,'knees lift on takeoff');
 animate({grounded:false,vy:-4},10);
 animate({},4);assert(pelvis.position.y<.90,'knees absorb the landing');
 animate({depth:1.04},45);
 const reach=mesh('Right glove').getWorldPosition(new THREE.Vector3());
 animate({depth:1.04},35);
 assert(orientation(chest).x<-.4&&mesh('Right glove').getWorldPosition(new THREE.Vector3()).distanceTo(reach)>.1,'swimming stroke');
 // Track a real running jump through launch, the apex and preparation
 // for contact. Arms and legs counter one another without stretching.
 animate({dt:0});
 const rigPose={dz:-5.84/60,travelPhase:0};
 animate(rigPose,55);
 const restJacket=coat.geometry.attributes.position.array.slice();
 const chestAngle=orientation(chest).y;
 const kneeHeight=[];
 for(let frame=1;frame<=43;frame++){
  const t=frame/60,feet=6.4*t-8.8*t*t;
  animate({...rigPose,feet,eye:feet+1.62,footing:()=>feet,grounded:false,clearance:feet,vy:6.4-17.6*t,launched:true});
  const hip=pos(mesh('Right hip')),knee=pos(mesh('Right knee'));
  assert(Math.abs(hip.distanceTo(knee)-.444)<1e-5&&Math.abs(knee.distanceTo(pos(right))-.433)<1e-5);
  kneeHeight.push(knee.y-feet);
  if(frame===20){
   assert(Math.abs(orientation(chest).y-chestAngle)>.03,'spine turns in flight');
   assert(coat.geometry.attributes.position.array.some((v,i)=>Math.abs(v-restJacket[i])>.01),'jacket follows the spine');
   assert(pos(right).z<pos(left).z&&pos(mesh('Left glove')).z<pos(mesh('Right glove')).z,'opposite arm and leg lead');
  }
 }
 assert(kneeHeight[20]>kneeHeight[1]+.13&&kneeHeight[20]>kneeHeight[42]+.18,'drive and extend the lead knee');
 animate({...rigPose,touchdown:6.4});animate(rigPose,4);
 assert(pelvis.position.y<.84,'bend at the hip and knee on impact');
 body.show(false);body.exit();assert(!root.visible);
 animate({dt:0,yaw:-2.91});assert(root.rotation.y===-2.91);
 animate({yaw:3.05});assert(root.rotation.y===-2.91,'angle wrapping does not force a pivot');
 body.exit();
 console.log('PASS full shadow, optional body, head turning, steps, jumping, landing and swimming');
 const inputs={},listeners={},windowEvents=new Set();
 const listen=(key,fn)=>{listeners[key]=fn;};
 global.document={getElementById:id=>inputs[id]??={setAttribute(k,v){this[k]=v;},getAttribute(k){return this[k];},
  addEventListener:listen,showModal(){this.open=true;},close(){this.open=false;}},
  body:{classList:{toggle(){},add(){},remove(){}}},addEventListener:listen,
  hasFocus:()=>true,elementFromPoint:()=>inputs.pauseMenu,
  exitPointerLock(){this.pointerLockElement=null;listeners.pointerlockchange();}};
 let bobbing=false,sensitivity=1,reduced=false,jogging=false;
 global.window={addEventListener(type,fn){windowEvents.add(type);listen(type,fn);},DodonaUI:{jogging:()=>jogging,bobbing:()=>bobbing,sensitivity:()=>sensitivity,reduced:()=>reduced}};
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
 let barrier=false,shore=Infinity,objects=[],slope=0,splashes=[];
 const walker=createWalker({camera,controls,site:()=>place,ground:-.8,activate(){},host,colliders:()=>objects,splash:(...args)=>splashes.push(args),
  surface:(x,z)=>({land:z<shore,height:z<shore?.2+slope*Math.max(0,z-7):z<shore+.3?-.05:-3,water:-.06}),
  blocked:(x,z)=>barrier&&z>9});
 const distance=()=>Math.hypot(camera.position.x,camera.position.z);
 const key=(key,on=true)=>listeners[on?'keydown':'keyup']({key,preventDefault(){}});
 const tick=n=>{for(let i=0;i<n;i++)walker.move(.04);};
 function move(k,n){key(k);tick(n);key(k,false);}
 const start=()=>inputs.walk.onclick();
 const mouseWalk=()=>inputs.walk.onclick({detail:1,pointerType:'mouse'});
 mouseWalk();
 assert(inputs.pauseMenu.open&&inputs.pauseMenu['data-walk']==='ready'&&!document.pointerLockElement,'the corner button never captures the mouse');
 inputs.walkCancel.onclick();
 assert(!walker.active&&!inputs.pauseMenu.open);
 mouseWalk();inputs.startWalk.onclick();
 assert(walker.active&&!controls.enabled&&document.pointerLockElement===host);
 assert(Math.abs(distance()-2)<.001,'enter Walk next to the trunk');
 assert(Math.abs(camera.rotation.y-Math.atan2(camera.position.x,camera.position.z))<.001,'face the tree');
 assert(Math.abs(camera.position.y-1.02)<1e-6);
 move('s',25);
 assert(distance()>3.58&&distance()<3.69,'default walk covers a brisk human distance after acceleration');
 walker.exit();jogging=true;start();
 barrier=true;move('s',150);
 assert(camera.position.z<=9&&camera.position.z>8.8);
 barrier=false;move('ArrowDown',780);
 assert(distance()<=104.00001&&distance()>103.8);
 const assertNativePointer=()=>{
  for(const type of ['pointermove','pointerdown','pointerup','click','wheel']){
   assert(!windowEvents.has(type),'Walk should leave native '+type+' handling to the menu and viewer');
  }
 };
 key('Escape');key('Escape');
 assertNativePointer();
 const pausedView=camera.quaternion.clone();
 listeners.mousemove({movementX:24,movementY:-4});
 assert(camera.quaternion.equals(pausedView),'moving the mouse in the menu never rotates the camera');
 assert(walker.paused&&inputs.pauseMenu.open&&!document.pointerLockElement);
 assert.equal(inputs.pauseMenu['data-walk'],'paused');
 inputs.walkSettings.onclick();
 assert.equal(inputs.pauseMenu['data-walk'],'options');
 inputs.walkBack.onclick();
 assert.equal(inputs.pauseMenu['data-walk'],'paused');
 let cancelled=false;
 listeners.cancel({preventDefault(){cancelled=true;}});
 assert(cancelled,'prevent the browser dismissing a paused walk');
 inputs.pauseMenu.close();listeners.close();
 assert(inputs.pauseMenu.open,'recover if repeated Escape still closes the dialog');
 const held=camera.position.clone();move('w',5);
 assert(camera.position.equals(held));
 const requestLock=host.requestPointerLock;
 host.requestPointerLock=()=>Promise.reject(new Error('Browser is still releasing the pointer'));
 walker.resume();await Promise.resolve();
 assert(walker.paused&&inputs.pauseMenu.open&&!document.pointerLockElement,'retry a denied relock from the pause menu');
 host.requestPointerLock=requestLock;
 walker.resume();assert(!walker.paused&&!inputs.pauseMenu.open&&document.pointerLockElement===host);
 const facing=camera.quaternion.clone();
 for(const [movementX,movementY] of [[1440,-720],[Infinity,3],[0,NaN]])listeners.mousemove({movementX,movementY});
 assert(camera.quaternion.equals(facing),'relocking and invalid mouse packets do not snap the view');
 const rotation=camera.rotation.y;listeners.mousemove({movementX:22,movementY:-5});
 assert.notEqual(camera.rotation.y,rotation);
 const turn=rotation-camera.rotation.y;sensitivity=2;
 listeners.mousemove({movementX:22,movementY:0});
 assert(Math.abs(rotation-camera.rotation.y-turn*3)<1e-5);sensitivity=1;
 const normal=camera.quaternion.clone();
 listeners.mousemove({movementX:-654,movementY:318});
 assert(camera.quaternion.equals(normal),'ignore isolated cursor warps during walking');
 for(let i=0;i<50;i++)listeners.mousemove({movementX:27,movementY:5});
 assert(camera.quaternion.angleTo(normal)<.2,'a burst cannot spin the view in one frame');
 tick(1);
 const settled=camera.quaternion.clone();tick(2);
 assert(camera.quaternion.equals(settled),'no buffered turn after stopping');
 // A fast pan within a frame should cover the same angle whether the
 // browser coalesces it into a single packet or emits many small ones.
 for(const fps of [30,60,144]){
  const before=camera.rotation.y;
  for(let frame=0;frame<fps;frame++){
   for(let j=0;j<6;j++)listeners.mousemove({movementX:150/fps,movementY:0});
   walker.move(1/fps);
  }
  assert(Math.abs(before-camera.rotation.y-.0027*900)<1e-5,'input distance is independent of frame rate');
  const angle=camera.rotation.y;
  listeners.mousemove({movementX:-173,movementY:0});walker.move(1/fps);
  assert(Math.abs(camera.rotation.y-angle-.0027*173)<1e-5,'a quick pan retains input');
  const stop=camera.rotation.y;walker.move(1/fps);assert.equal(camera.rotation.y,stop);
 }
 walker.exit();bobbing=true;start();key('s');tick(7);
 for(let i=0;i<10;i++){listeners.mousemove({movementX:19,movementY:0});walker.move(1/60);}
 assert(Math.abs(camera.rotation.z)>.001&&Math.abs(camera.rotation.z)<.018,'small lean into a moving turn');
 reduced=true;walker.move(1/60);
 assert.equal(camera.rotation.z,0);assert(Math.abs(camera.position.y-1.02)<1e-6,'reduce motion levels the view');
 reduced=bobbing=false;key('s',false);
 document.exitPointerLock();assert(walker.paused);
 walker.exit();
 assert(!walker.active&&controls.enabled&&!inputs.pauseMenu.open);
 assertNativePointer();
 assert.equal(camera.near,.2);assert.equal(camera.fov,42);
 assert.deepEqual(camera.position.toArray(),[4,7,12]);
 assert.deepEqual(controls.target.toArray(),[0,2,0]);
 place.pl={cave:true};start();move('s',200);
 assert(distance()<=8.35001&&distance()>8.2);
 walker.exit();place.pl={};place.mapRadius=230;start();move('s',955);
 assert(distance()>114.8&&distance()<=115.00001,'open terrain reaches half its rendered radius');
 walker.exit();start();
 const entry=distance();
 move('s',1);const once=distance();assert(once>entry&&once<entry+.08);
 tick(1);assert(distance()>once,'coasting after release');
 walker.exit();
 function jumpArc(fps){
  start();key(' ');
  const arc=[camera.position.y];
  for(let i=0;i<fps;i++){
   walker.move(1/fps);key(' ',false);
   arc.push(camera.position.y);
  }
  walker.exit();
  return arc;
 }
 const flat=jumpArc(60);
 assert(Math.min(...flat)>1.01999,'no landing bounce with view bobbing off');
 bobbing=true;
 for(const fps of [30,60,144]){
  const arc=jumpArc(fps),at=t=>arc[Math.round(t*fps)]-arc[0];
  assert(at(.36)>1.15&&at(.36)<1.17,'standing jump height');
  assert(at(.1)>.31&&at(.1)-at(0)>at(.2)-at(.1),'decelerate during ascent');
  assert(at(.4)-at(.5)<at(.5)-at(.6),'accelerate during fall');
  assert(at(.79)<-.06&&at(.79)>-.11,'catch the landing');
  assert(at(.96)>0&&at(.96)<.015,'subtle rebound');
  assert(Math.abs(at(1))<.007,'settle at standing height');
 }
 reduced=true;assert(Math.min(...jumpArc(60))>1.01999,'reduced motion skips landing bounce');
 reduced=false;bobbing=false;
 walker.exit();start();move('s',25);
 assert(distance()-entry>2.8&&distance()-entry<3.15);
 assert(Math.abs(camera.position.y-1.02)<1e-6);
 walker.exit();bobbing=true;start();key('Shift');move('s',25);
 assert(distance()-entry>5.1&&Math.abs(camera.position.y-1.02)>.0001);
 walker.exit();bobbing=false;start();
 key('w');
 for(let i=0;i<91;i++){tick(1);assert(distance()>=1.14999,'trunk remains solid');}
 assert(camera.position.z<-1,'slide around the trunk on a direct approach');
 walker.exit();objects=shapes.slice(0,1);start();key('s');
 for(let i=0;i<86;i++){
  tick(1);assert(Math.hypot(camera.position.x-9*x,camera.position.z-9*z)>.739,'solid rock');
 }
 assert(distance()>10,'glance around a rock');
 walker.exit();
 const table=new THREE.Group();table.rotation.y=.24;table.position.set(x*8.2,-.6,z*8.2);
 table.userData.walkPart='table';table.userData.walkVolumes=[[0,0,0,1.4,.77,.8,'box']];
 objects=collectWalkShapes(THREE,table);start();key('Shift');move('s',44);
 assert(distance()>7.5&&distance()<7.57,'a rotated table blocks a sprint before the legs clip');
 walker.exit();
 table.position.set(1.46*x,-.6,1.46*z);table.userData.walkVolumes=[[0,0,0,.8,1.8,.06,'box']];
 objects=collectWalkShapes(THREE,table);start();
 assert(distance()<=2.01&&Math.abs(camera.rotation.y-.24)>.35,'choose the clear side of a fence');
 move('w',6);assert(distance()<1.55,'a clear approach reaches the trunk');
 walker.exit();objects=[];slope=8;start();move('s',92);
 assert(camera.position.z<=7.01,'a steep slope cannot be climbed with tiny steps');
 key(' ');move('s',35);assert(camera.position.z<=7.01,'jumping cannot ratchet up the slope');
 walker.exit();slope=.4;start();move('s',89);
 assert(camera.position.z>11,'walk up a gentle hill');
 walker.exit();slope=0;shore=7;place.frozen=true;start();move('s',97);
 assert(distance()>14&&Math.abs(camera.position.y-.76)<.001,'walk across ice at water surface level');
 assert.equal(splashes.length,0,'solid ice makes no wake');
 const released=distance();tick(10);
 assert(distance()>released+.82,'boots coast after letting go on ice');
 const sliding=distance();move('w',3);
 assert(distance()>sliding,'reversing on ice has to brake first');
 walker.exit();shore=Infinity;start();move('s',97);const dry=distance();tick(10);
 assert(distance()<dry+.45,'dry ground retains normal braking');
 shore=7;
 walker.exit();place.frozen=false;start();move('s',97);
 assert(splashes.length>=4,'entry and movement disturb water');
 const {createWake}=await import(moduleURL(read('water-drift.js')));
 const wake=createWake();wake.splash(...splashes[0]);
 assert(wake.advance(.3,true)&&wake.data[1]>splashes[0][1],'current carries ripples');
 assert(!wake.advance(2.3,false),'wake subsides');
 assert(camera.position.z>10&&Math.abs(camera.position.y+.28)<.001,'swim with head above the water');
 move('w',76);assert(camera.position.z<7&&camera.position.y>.9,'return to shore');
 walker.exit();
 // Enter a pier from shore, then try crossing the same edge from deep water.
 pier.position.set(8*x,-.8,8*z);pier.rotation.y=Math.PI+.24;
 objects=collectWalkShapes(THREE,world).filter(s=>s.kind==='pier');
 shore=8;start();move('s',56);
 assert(Math.abs(camera.position.y-1.265)<.01,'walk on the pier deck');
 walker.exit();shore=6.4;start();move('s',69);
 assert(distance()<7.4&&camera.position.y<0,'cannot swim through the pier');
 key(' ');move('s',20);
 assert(distance()>8&&camera.position.y>1.1,'jump onto deck');
 walker.exit();boat.position.set(10*x,-.6,10*z);boat.rotation.y=.24;
 objects=collectWalkShapes(THREE,world).filter(s=>s.kind==='boat');
 start();move('s',70);assert(distance()>8.8&&distance()<9.2,'cannot swim through the hull');
 walker.exit();
 // Probe the same controller against terrain and rotated prop footprints.
 {
  let terrain=()=>0,solids=[],player;
  const walk=createWalker({camera,controls,site:()=>place,ground:0,activate(){},host,
   colliders:()=>solids,pose:p=>{player=p;},blocked:()=>false,
   surface:(a,b)=>({land:true,height:terrain(Math.hypot(a,b))})});
  const runFor=n=>{for(let i=0;i<n;i++)walk.move(1/60);};
  const jump=()=>{key(' ');key(' ',false);};
  for(const height of [1,1.3]){
   for(const ramp of [false,true]){
    terrain=d=>ramp?Math.min(height,Math.max(0,d-4)*8):d>4?height:0;
    start();key('s');runFor(80);
    assert(Math.abs(distance()-4)<.01&&player.feet<.0001,'no walking up a sheer face');
    jump();runFor(70);
    if(height===1)assert(distance()>5&&player.feet===1,'land on the upper shelf');
    else assert(distance()<=4.01&&player.feet<.0001,'do not scale a wall beyond jump height');
    walk.exit();
   }
  }
  terrain=d=>Math.max(0,d-4)*Math.tan(75*Math.PI/180);
  start();key('s');runFor(100);
  assert(distance()>4.6&&player.feet<3.5,'climb a 75 degree ramp at a bounded speed');
  walk.exit();
  for(const fps of [30,60,144])for(const angle of [80,81]){
   terrain=d=>Math.max(0,d-4)*Math.tan(angle*Math.PI/180);
   start();key('Shift');key('s');
   for(let i=0;i<fps*2;i++)walk.move(1/fps);
   if(angle===80)assert(player.feet>8.8&&player.feet<9.1,'slope speed stays consistent at the limit');
   else assert(player.feet<.0001,'sprinting cannot bypass the slope limit');
   walk.exit();
  }
  terrain=d=>d>4&&d<4.41?-3:0;
  start();key('s');
  for(let i=0;i<90;i++){
   runFor(1);assert.equal(player.feet,0,'the player spans a trench narrower than the footprint');
  }
  assert(distance()>6);walk.exit();
  terrain=()=>0;
  const props=new THREE.Group();props.rotation.y=.24;
  const load=(...volumes)=>{props.userData.walkVolumes=volumes;solids=collectWalkShapes(THREE,props);};
  const across=()=>camera.position.x*z-camera.position.z*x;
  const along=()=>camera.position.x*x+camera.position.z*z;
  // Simulate an overlap at rest. Recovery must work without a jump
  // and remain on the near side of a solid wall.
  load([0,0,4,2,2,.18,'box']);start();
  camera.position.set(3.77*x,1.62,3.77*z);
  key('w');runFor(15);key('w',false);
  assert(along()<3.3&&Math.abs(across())<.001,'back away from an overlap');
  walk.exit();
  const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,4,16),new THREE.MeshBasicMaterial());
  pipe.rotation.z=Math.PI/2;pipe.position.set(0,2.2,5);
  props.userData={};props.add(pipe);
  solids=collectWalkShapes(THREE,props);
  assert(solids.length>1&&solids.every(s=>s.bottom>2),'a horizontal pipe has no buried vertical post');
  start();key('s');runFor(100);key('s',false);
  assert(along()>6,'walk below a horizontal pipe');
  walk.exit();props.remove(pipe);
  load([0,0,5,2,.99,2,'box']);
  start();key('s');runFor(80);jump();runFor(45);
  assert(player.grounded&&Math.abs(player.feet-.99)<1e-6,'jump onto a table');
  walk.exit();
  load([0,2.1,2,4,.2,2,'box']);
  start();jump();
  for(let i=0;i<60;i++){runFor(1);assert(player.eye<=2.101,'overhead beam stops ascent');}
  assert(player.grounded);walk.exit();
  load([.65,0,5,1,2,2,'box'],[-.65,0,5,1,2,2,'box']);
  start();key('s');runFor(100);
  assert(distance()<4&&Math.abs(across())<.003,'no sideways shove into a narrow opening');
  key('s',false);key('w');runFor(22);
  assert(distance()<3,'back out of a narrow opening');walk.exit();
  load([0,0,5,12,3,.2,'box'],[2,0,4,.3,3,6,'box']);
  start();key('s');runFor(90);key('d');runFor(70);
  assert(Math.abs(along()-4.66)<.001&&Math.abs(across()-1.61)<.001,'slide to the inside corner');
  const hold=camera.position.clone();runFor(50);
  assert(hold.distanceTo(camera.position)<.001,'settle at two contacts without jitter');
  key('s',false);key('d',false);key('w');key('a');runFor(18);
  assert(along()<4.3&&across()<1.3,'turn out of the corner freely');
  walk.exit();
 }
 console.log('PASS library, exit state, jump and landing, pointer lock recovery, sensitivity, slopes, wakes and collisions');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
