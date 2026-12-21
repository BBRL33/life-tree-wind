'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const model=require('../dist/model.js'),examples=require('../dist/woods-examples.js');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const source=name=>read(name).replace(/^import .*$/gm,'').replace(/\bexport /g,'');
const noise=(x,z)=>.47+.16*Math.sin(x*1.93+z)*Math.cos(z*.87);

(async()=>{
 const T=await import('data:text/javascript;base64,'+Buffer.from(read('vendor/three/three.module.min.js')).toString('base64'));
 const {trails,outerTerrain,gridSearch}=Function('T',source('woods-scenery.js')+'\nreturn {trails,outerTerrain,gridSearch};')(T);
 const corridors=Function('T','gridSearch',source('woods-corridors.js')+
  '\nreturn {corridors,crossings,shapeCorridors,fallsCenter,lipHeight,reserved,buildCorridors};')(T,gridSearch);
 const W=require('../dist/woods.js');
 const routes=Function('T',source('woods-routes.js')+'\nreturn {builder,routeFor,routes,elevated,passage,entryFor,transit,onLanding};')(T);
 const passages=Function('T','builder',source('woods-passages.js')+
  '\nreturn {cavernShell,adornEntrance,stair};')(T,routes.builder);
 const links=Function('T','builder',source('woods-links.js')+
  '\nreturn {sharedLayout,floorPlan,cableLayout,onIsland,joinHabitats};')(T,routes.builder);
 const {arrange,palette,landscape,lakeDepth,ground,waterfall}=Function('T','routeFor','transit','onLanding','trails','outerTerrain',...Object.keys(corridors),source('woods-world.js')+
  '\nreturn {arrange,palette,landscape,lakeDepth,ground,waterfall};')(T,routes.routeFor,routes.transit,routes.onLanding,trails,outerTerrain,...Object.values(corridors));
 const studio={groundNoise:noise,seeded:()=>()=>.37,GT:{},nature:{rock:()=>new T.BoxGeometry()}};
 function seats(woods){
  const plans=woods.trees.map(t=>({...model.sceneOf(t.design),x:t.x,y:t.y}));
  return arrange(plans).map((p,i)=>{
   const setting=plans[i],seat={...p,setting,id:woods.trees[i].id,phase:2.4*i,site:model.PLACES[setting.place].land||{}};
   seat.palette=palette(seat);
   if(seat.palette.inside)routes.passage(studio,new T.Group(),new T.Group(),seat);
   if(seat.palette.raised)routes.elevated(studio,new T.Group(),seat);
   return seat;
  });
 }
 assert.deepEqual(Object.keys(routes.routes).sort(),Object.keys(model.PLACES).sort());
 let checked=0;
 for(const [place,variants] of Object.entries(model.VARIANTS))for(const variant of Object.keys(variants)){
  const s={setting:{place,variant},site:model.PLACES[place].land||{},x:0,z:0,phase:0};
  s.palette=palette(s);
  const field=landscape([s],noise);
  let prev;
  for(let z=9;z>=0;z-=.04){
   const point=field.walkSurface(0,z);
   assert(Number.isFinite(point.height)&&!point.blocked&&!field.blocked(0,z),place+' '+variant);
   if(prev)assert(Math.abs(point.height-prev.height)<.21,place+' has a discontinuity along its approach');
   prev=point;
  }
  if(place==='waste'||place==='volcano'){
   assert(field.walkSurface(place==='waste'?4:2.48,0).blocked,place+' must be approached over dry land');
  }
  checked++;
 }
 const catalogue=Object.entries(model.VARIANTS).flatMap(([place,v])=>Object.keys(v).map(variant=>({place,variant})));
 for(const a of catalogue)for(const b of catalogue){
  const pair=[a,b],chosen=W.resolve(pair);
  assert.deepEqual(chosen,W.resolve([b,a]));
  if(['ice','space','basalt','dunes','coast'].includes(chosen.theme))assert(pair.every(s=>W.region(s)===chosen.theme));
  if(W.layer(a)!==W.layer(b))assert.equal(chosen.realm,'surface');
  else assert.equal(chosen.realm,W.layer(a));
  assert.equal(W.resolve(pair,'fields').theme,'fields');
 }
 assert.equal(W.setting(examples.build('heights')).theme,'city');
 assert.equal(W.setting(examples.build('launch')).realm,'space');
 assert.equal(W.resolve([{place:'moon'}]).lunar,true);
 assert.equal(W.resolve([{place:'orbit'},{place:'moon'},{place:'forest'}]).theme,'woodland');
 // A diagonal pair at minimum clearance must still leave an aisle.
 for(const realm of ['tomb','cave','backrooms','rooftop']){
  const step=realm==='rooftop'?15.8:18.8;
  for(const scale of Object.values(W.sizes)){
   const points=Array.from({length:12},(_,i)=>({
    x:(i%4+Math.floor(i/4)-2)*step*scale/Math.SQRT2,
    z:(i%4-Math.floor(i/4))*step*scale/Math.SQRT2
   }));
   const seats=links.sharedLayout(points,realm);
   const {pitch,cells,half,contains}=links.floorPlan(seats,realm);
   assert.equal([...cells.values()].filter(c=>c.door).length,seats.length);
   for(const s of seats)for(let z=0;z<half+.5*pitch;z+=.06)assert(contains(s.x,s.z+z));
   const todo=[[...cells.values()][0]],seen=new Set();
   while(todo.length){
    const c=todo.pop();
    if(seen.has(c))continue;
    seen.add(c);
    assert(contains(c.x*pitch,c.z*pitch));
    for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){
     const next=cells.get((c.x+u)*10000+c.z+v);
     if(next)todo.push(next);
    }
   }
   assert.equal(seen.size,cells.size);
   assert(!contains(1000,1000));
  }
 }
 // Moving the trees must not turn 1-2-3-4 into a shorter 1-4-3-2.
 const moved=W.position(examples.build('heights'),[{x:0,y:1.4},{x:-2,y:0},{x:0,y:-1.6},{x:1,y:0}]);
 const chain=W.setting(moved).pairs;
 assert.deepEqual(chain,[[0,1],[1,2],[2,3]]);
 let web=moved;
 for(const [a,b] of [[0,3],[0,2],[1,3]])web=W.connect(web,web.trees[a].id,web.trees[b].id,'Test');
 const pairs=W.setting(web).pairs;
 assert.equal(pairs.length,6);
 // Sample the actual terrain mask between the approaches of four plots.
 const corners=[[-14,13],[-14,-13],[14,-13],[14,13]].map(([x,z])=>({x,z,direct:'space',setting:{},palette:{}}));
 const open=trails(corners,1,chain),complete=trails(corners,1,pairs);
 assert(open(0,13)>3&&open(0,0)>3,'no shortcut to the fourth tree');
 // Trace each curved road in cross sections, including the diagonals.
 // Other links and reversed endpoints must leave its centreline intact.
 for(const [a,b] of pairs){
  const road=trails(corners,1,[[b,a]]);
  const p=corners[a],dx=corners[b].x-p.x,dz=corners[b].z-p.z,len=Math.hypot(dx,dz);
  let bend=0,previous=0;
  for(let i=0;i<=40;i++){
   const x=p.x+i*dx/40,z=p.z+i*dz/40;
   let best=Infinity,offset=0;
   for(let j=-24;j<=24;j++){
    const d=road(x-dz*j/(10*len),z+dx*j/(10*len));
    if(d<best){best=d;offset=j/10;}
   }
   assert(best<.06&&Math.abs(offset-previous)<.5,'continuous, gently curving road');
   const u=x-dz*offset/len,v=z+dx*offset/len;
   assert(complete(u,v)<.06,'web keeps road '+a+' to '+b);
   if(b===a+1)assert(open(u,v)<.06,'chain keeps road '+a+' to '+b);
   if(!i||i===40)assert(road(x,z)<.001,'curve meets the entrance');
   bend=Math.max(bend,Math.abs(offset));previous=offset;
  }
  assert(bend>.55&&bend<2.4,'visible bend without a large detour');
 }
 const without=trails(corners,1,pairs.filter(([a,b])=>a!==0||b!==2));
 assert(without(-5,4.6)>3&&without(-5,-4.6)<1,'removing one diagonal leaves the other in place');
 assert.equal(trails(corners,1,[])(0,13),5,'removing the last link clears all roads');
 assert.equal(links.cableLayout(corners,pairs).length,6);
 assert(corners.every(s=>s.docks.length===3));
 assert.equal(links.cableLayout(corners,[]).length,0);
 const roofSeats=links.sharedLayout(corners,'rooftop');
 const onlyPair=links.floorPlan(roofSeats,'rooftop',[[0,2]]);
 assert.equal([...onlyPair.cells.values()].filter(c=>c.door).length,2);
 assert.equal(links.floorPlan(roofSeats,'rooftop',[]).cells.size,0);
 const reefs=[0,1].map(i=>({x:i*22,z:0,setting:{place:'reef'},palette:{reef:true}}));
 const sharedSea=landscape(reefs,noise,null,'coast',1,{realm:'reef'});
 for(let x=0;x<22;x+=.15){
  const sample=sharedSea.walkSurface(x,0);assert(sample.dive&&sample.height<-5&&sample.water===0);
 }
 const islands=[{x:0,z:0},{x:15.8,z:0},{x:8,z:16}];
 const cables=links.cableLayout(islands);
 assert.equal(cables.length,2);
 const aerial=landscape(islands.map(s=>({...s,setting:{},palette:{}})),noise,null,'woodland',1,{realm:'skyland'},cables);
 links.joinHabitats({...studio,nature:{...studio.nature,plant:()=>new T.BoxGeometry(),leaves:()=>new T.MeshStandardMaterial()}},new T.Group(),islands,aerial,[],cables);
 for(const edge of cables)for(const stop of edge.slice().reverse()){
  const p={x:stop.x,y:stop.y+1.62,z:stop.z};
  assert(aerial.transport.ride({board(time,move,done){
   const start={...p,y:p.y-1.62};
   for(let i=0;i<=250;i++){
    const q=move(i/250,start);assert(Math.abs(p.y-q.y-1.62)<.1);Object.assign(p,q);p.y+=1.62;
   }
   done();return true;
  }},p));
  assert(links.onIsland(stop.other,p.x,p.z)&&!aerial.blocked(p.x,p.z));
 }
 // Two different times of day must not create a visible district seam.
 const sharedCity=[];
 const createHabitats=()=>({root:new T.Group(),build(id,key,night,soil,clear,options){sharedCity.push({id,night,options});}});
 const places=Function('T','createHabitats','clearFade',source('woods-places.js')+'\nreturn {sceneryFor};')(T,createHabitats,()=>{});
 const rooftops=[-1,1].map(n=>({x:n*9.52,z:0,floor:8.6,palette:{night:n<0,raised:true},
  setting:{place:'rooftop',variant:'original',architecture:n<0?'european':'plain'}}));
 const district={theme:'city',realm:'rooftop',network:links.floorPlan(rooftops,'rooftop'),roofs:rooftops,plots:rooftops,
  nearest:(x,z)=>rooftops[+(x>0)]};
 const sceneRoot=new T.Group();
 for(const s of rooftops)places.sceneryFor({...studio,dressSurfaces(){}},sceneRoot,s,district,[]);
 assert.equal(sharedCity.length,1);
 const skyline=sharedCity[0].options.skyline;
 assert.equal(skyline.gardens.length,2);
 assert(skyline.litFraction>.1&&skyline.litFraction<.32);
 assert.equal(skyline(0,4.76/.33,7,8,15),null,'the footbridge stays clear');
 assert.equal(skyline(-66,-44,7,8,15),skyline(66,-44,7,8,15),'consistent skyline elevations');
 // A square cutout around the round bed used to expose the tower
 // underneath. Probe the corners and compare them with the next tile.
 const terrace=new T.Group();
 const roofLevel=routes.elevated(studio,terrace,{...rooftops[0],direct:'rooftop',x:0,z:0,
  palette:{route:'elevator'}});
 terrace.updateMatrixWorld(true);
 function paving(x,z){
  const ray=new T.Raycaster(new T.Vector3(x,roofLevel+.1,z),new T.Vector3(0,-1,0));
  return ray.intersectObject(terrace,true)[0].point.y;
 }
 const tileTop=paving(1.49,.8);
 assert(tileTop>roofLevel&&paving(.3,0)>tileTop,'planting bed sits above the paving');
 for(const x of [-1.04,1.04])for(const z of [-1.02,1.02]){
  assert(Math.abs(paving(x,z)-tileTop)<.0001,'paving reaches all four corners of the circular bed');
 }
 const dense=arrange(Array.from({length:12},()=>({x:180,y:220,place:'reef'})));
 dense.forEach((a,i)=>dense.slice(i+1).forEach(b=>assert(Math.hypot(a.x-b.x,a.z-b.z)>13.5)));
 const grove=seats(examples.build('shores')),field=landscape(grove,noise);
 const lake=grove.find(s=>s.palette.reef),bank=routes.entryFor(lake);
 assert(field.walkSurface(bank.x,bank.z+2).height>0);
 const bed=field.walkSurface(lake.x,lake.z);
 assert(bed.dive&&bed.water===0&&!bed.frozen&&bed.height===-lakeDepth);
 for(const s of grove)assert.equal(field.sample(s.x,s.z).seat,s);
 for(const g of examples.list){
  const w=examples.build(g.id),group=seats(w),scale=W.sizes[w.size];
  const wider=arrange(w.trees.map(t=>({...t,...model.sceneOf(t.design)})),scale);
  group.forEach((p,i)=>assert(Math.hypot(p.x*scale-wider[i].x,p.z*scale-wider[i].z)<.001));
  // Exercise every example's entrances with its links on a shared surface.
  const field=landscape(group,noise,null,W.background(w),scale,{pairs:W.setting(w).pairs});
  for(const t of group){
   const z=t.z+(t.palette.reef?8.7:t.palette.route==='street'?4.8:t.palette.raised?6.4:t.palette.inside?4.6:4.1);
   assert(field.pathAt(t.x,z)<.001,g.id+' approach is connected');
   assert(Number.isFinite(field.sample(t.x-26,t.z-33).height));
  }
 }
 // Use actual terrain triangles and collision volumes, including the
 // coarser mesh beyond the playable area and a crossing on a route.
 {
  const w=examples.build('players'),scale=W.sizes[w.size],group=seats(w);
  group.forEach(s=>{s.x*=scale;s.z*=scale;s.climate={};});
  const spring=group[1];spring.site.falls=true;
  const f=landscape(group,noise,null,W.background(w),scale,{pairs:W.setting(w).pairs});
  const scene=new T.Group(),kit={...studio,liquid:new T.MeshBasicMaterial()};
  ground(kit,group,scene,f,[]);
  const stream=f.routes.rivers[0],rail=f.routes.roads.find(r=>r.kind==='rail');
  assert(rail&&stream&&f.routes.crossings.length>0);
  for(const r of [stream,...f.routes.roads]){
   const last=r.line.at(-1);
   assert(f.blocked(last.x,last.z),'long routes continue outside walking bounds');
   assert(Math.hypot(last.x-r.seat.x,last.z-r.seat.z)>120);
   for(let i=1;i<r.line.length;i++){
    const a=r.line[i-1],b=r.line[i];
    for(const t of [.25,.5,.75,1]){
     const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
     if(r===stream)assert(f.heightAt(x,z)<0,'continuous river down to the horizon at '+[x,z]);
     else if(!f.blocked(x,z))assert(f.heightAt(x,z)<.47,'clear paving or rails');
    }
   }
  }
  assert.equal(rail.line[0].z,rail.seat.z-10.25*.39);
  assert.equal(rail.line[0].x,rail.seat.x+rail.side*7.8);
  assert(scene.getObjectByName('Watersheds').geometry.getAttribute('current').count>0);
  const frozen={...spring,palette:{...spring.palette,ice:true}};
  waterfall(kit,scene,frozen,()=>{},[],()=>.31);
  const sheet=scene.getObjectByName('Spring to plunge pool').geometry.getAttribute('position');
  const feed=i=>sheet.getY(i)-f.heightAt(sheet.getX(i),sheet.getZ(i));
  assert(feed(24)<0,'upstream edge buried in a rock spring');
  for(let j=7;j<=40;j++)assert(feed(49*j+24)>0,'unbroken feeder above the bed');
  assert(sheet.getY(sheet.count-25)<0&&feed(sheet.count-25)>0,'water reaches the plunge pool');
  const controls={target:new T.Vector3()},buttons={},events={};
  const listen=(k,fn)=>{events[k]=fn;},doc={getElementById:id=>buttons[id]??={setAttribute(){}},
   body:{classList:{add(){},remove(){}}},addEventListener:listen};
  const {createWalker,collectWalkShapes}=Function('document','window','setTimeout',source('walk.js')+
   '\nreturn {createWalker,collectWalkShapes}')(doc,{addEventListener:listen},()=>{});
  function walkIn(field,entry,parent){
   const camera=new T.PerspectiveCamera();
   const walk=createWalker({camera,controls,site:()=>({pl:{},entry,trunkRadius:0}),ground:0,activate(){},
    host:{addEventListener:listen},colliders:()=>collectWalkShapes(T,parent),
    surface:field.walkSurface,blocked:field.blocked});
   buttons.walk.onclick();
   return {p:camera.position,walk,step(n,key){
    const press=on=>events[on?'keydown':'keyup']({key,preventDefault(){}});
    if(key)press(true);
    for(let i=0;i<n;i++)walk.move(1/60);
    if(key)press(false);
   }};
  }
  const span=f.routes.crossings[0],a=span.axis;
  for(const kind of ['log','stone','timber','rocks']){
   const crossing=new T.Group();
   corridors.buildCorridors(kit,crossing,{routes:{roads:[],crossings:[{...span,kind}]}});
   const colliders=collectWalkShapes(T,crossing);
   assert(colliders.filter(v=>v.kind==='platform').length>=(kind==='rocks'?3:1));
   const entry={x:span.x+.8*a.x,z:span.z+.8*a.z,angle:Math.atan2(a.x,a.z),radius:1.98};
   const {p,step}=walkIn(f,entry,crossing);
   step(36,'w'); // Reach the first stone before jumping.
   if(kind==='rocks'){events.keydown({key:' ',preventDefault(){}});events.keyup({key:' ',preventDefault(){}});}
   step(63,'w');
   assert((p.x-span.x)*a.x+(p.z-span.z)*a.z< -1.6&&p.y>1.81,kind+' reaches the opposite bank');
  }
  const tower=new T.Group(),s={x:0,z:0,setting:{place:'rooftop'},site:{},phase:0};
  s.palette=palette(s);routes.elevated(studio,tower,s);
  const lobby=landscape([s],noise),{p,walk,step}=walkIn(lobby,routes.entryFor(s),tower);
  for(const down of [false,true]){
   assert(lobby.transport.ride(walk,p));step(275);
   assert(Math.hypot(p.x-s.stop.x,p.z-s.stop.z)<.001,'stand still in the open cabin');
   if(!down){
    step(28,'w');assert(p.z<3.5,'exit onto the roof manually');
    step(22,'s');
   }
  }
  step(35,'s');assert(p.z>5.7,'walk out of the lobby manually');
 }
 // Probe both faces of the throat. A solid surround must cover the
 // exposed ceiling corners while the walker's sightline stays open.
 function rayHit(object,x,y,z,dx=0,dy=0,dz=1){
  const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz).normalize());
  return ray.intersectObject(object,true)[0]?.distance??Infinity;
 }
 for(const variant of Object.keys(model.VARIANTS.cave)){
  const world=new T.Group(),room=new T.Group(),seat={x:0,z:0,room,id:variant,setting:{place:'cave',variant}};
  seat.floor=routes.passage(studio,world,room,seat);
  const s=seat.stop,dress=new T.Group(),build=routes.builder(dress);
  passages.adornEntrance(studio,dress,s,build.piece);
  passages.cavernShell(studio,room,seat);passages.stair(studio,s);
  dress.updateMatrixWorld(true);room.updateMatrixWorld(true);
  const shell=room.getObjectByName('Cavern lining'),face=dress.getObjectByName('Tunnel arch');
  const inside=room.getObjectsByProperty('name','Tunnel arch');
  assert.equal(inside.length,2);
  for(const arch of [face,...inside]){
   const p=arch.getWorldPosition(new T.Vector3());
   for(const x of [-1.13,-.86,0,.86,1.13]){
    assert(rayHit(arch,p.x+x,p.y+2.46,p.z+1,0,0,-1)<1,variant+' header closes both corners');
   }
   assert.equal(rayHit(arch,p.x,p.y+1.62,p.z+1,0,0,-1),Infinity,'arch leaves the stairs open');
  }
  const eye=seat.floor+1.62;
  for(const x of [-2,0,2])for(let y=3.1;y<=11;y+=.46){
   assert(rayHit(shell,0,eye,s.center,x,y-1.62,4.6)<11,variant+' lining hides stairs above the doorway');
  }
  assert.equal(rayHit(shell,0,eye,s.center),Infinity,'there is a clear way into the stair');
  for(const side of [-1,1])assert(rayHit(shell,0,eye,s.center,side*1.48,0,4.6)<6,'closed jamb');
 }
 const depths=seats(examples.build('depths')),below=landscape(depths,noise);
 for(const s of depths){
  const t=s.stop,p={x:s.x,y:2.08,z:t.z+.1};
  assert(!below.transport.near(p)&&!below.transport.ride({},p));
  assert.equal(below.transport.follow(p),undefined);
  const door=s.setting.variant==='backrooms';
  assert.equal(t.kind,door?'door':'passage');
  // Walk both directions without a position jump or a ride animation.
  for(const dir of [-1,1]){
   for(let i=0;i<700;i++){
    p.z+=dir*.04;
    const before={...p},active=below.transport.follow(p);
    assert.deepEqual(p,before);
    const q=below.walkSurface(p.x,p.z);
    assert(!below.blocked(p.x,p.z));
    assert(Math.abs(p.y-1.62-q.height)<.045);
    p.y=q.height+1.62;
    if(dir===-1&&p.z<t.center+1.55)break;
    if(dir===1&&p.z>=t.z+.1)break;
   }
   if(dir===-1){
    assert.equal(below.transport.inside,t);
    assert(Math.abs(p.y-1.62-t.high)<.001);
    assert(door?p.y>1.61:p.y< -8);
   }else assert(!below.transport.inside&&p.y>1.61);
  }
 }
 const heights=seats(examples.build('heights')),high=landscape(heights,noise),transport=high.transport;
 for(const s of heights){
  const stop=s.stop,entry=routes.entryFor(s),p={x:entry.x,y:high.walkSurface(entry.x,entry.z+2).height+1.62,z:entry.z+2};
  const walker={board(duration,sample,done){
   assert(duration>1);
   const start={x:p.x,y:p.y-1.62,z:p.z};
   for(let i=0;i<=100;i++){
    const point=sample(i/100,start);
    assert(Math.abs(p.y-1.62-point.y)<.38);
    Object.assign(p,point);p.y+=1.62;
   }
   if(stop.kind==='elevator'){
    assert(Math.hypot(p.x-stop.x,p.z-stop.z)<.00001,'rider stays in the cabin after either door opens');
   }
   done();return true;
  }};
  if(s.setting.place==='rooftop'){
   assert.equal(typeof stop.open,'function');
   assert(stop.car.children.length>=5,'travelling door pairs and lights');
  }
  assert.equal(transport.near(p),stop);
  assert(transport.ride(walker,p)&&transport.upper===stop);
  assert(!high.blocked(p.x,p.z)&&!high.blocked(s.x,s.z)&&high.blocked(s.x+6,s.z));
  assert.equal(high.walkSurface(s.x,s.z).height,stop.high);
  assert(transport.ride(walker,p)&&!transport.upper);
  assert(Math.abs(stop.car.position.y-stop.low)<1e-6);
  assert(Math.abs(high.walkSurface(p.x,p.z).height-stop.low)<.17);
 }
 assert(!transport.ride({},new T.Vector3(100,0,100)));
 // Walking uses the interpolated surface of the rendered mesh.
 field.heightAt=()=>.123;
 assert.equal(field.walkSurface(bank.x,bank.z).height,.123);
 const lighting=Function('T','window',source('woods-light.js')+'\nreturn atmosphere;')(T,
  {DodonaUI:{shadowStrength:()=>.82,shadowDistance:()=>0}});
 const camera=new T.PerspectiveCamera(),sun=new T.DirectionalLight(),scene=new T.Scene();
 scene.fog=new T.FogExp2(0);
 const setup={scene,camera,sun,controls:{target:new T.Vector3()},rim:new T.DirectionalLight()};
 const trees=[0,1].map(i=>({x:i*21,z:0,floor:.4,setting:{style:i?'anime':'photo'},
  palette:{night:i===1,trees:true},climate:{light:'#fff',top:'#4cb',horizon:'#dae',dim:1,cloud:0,
   hemi:1.4,sunI:i?.9:2.5,dir:[.5,.82,.3]}}));
 let sky;
 const air={top:new T.Color(),mist:new T.Color(),center:new T.Vector3(),reach:30,skyAt:s=>sky=s};
 const update=lighting(setup,air,trees,new T.HemisphereLight());
 const settings={range:51,dt:.05,time:0,motion:false,dive:0,space:0};
 camera.position.z=60;
 const wide=update(settings);
 assert.equal(wide.night,.5);assert.equal(wide.style,'real');assert.equal(sky,null);
 assert.equal(sun.shadow.camera.right,30);
 setup.controls.target.x=21;
 const close=update({...settings,focused:trees[1]});
 assert.equal(close.style,'anime');assert.equal(sky,trees[1]);assert(close.night>.95);
 assert.equal(sun.shadow.intensity,.82);assert.equal(sun.shadow.camera.right,17);
 let lastWeight=0;
 for(let i=0;i<=210;i++){
  camera.position.x=i/10;camera.position.z=0;
  const {styles}=update({...settings,walking:true,area:trees[i<105?0:1]});
  assert(Math.abs(styles.anime-lastWeight)<.025,'no sudden filter change across a border');
  if(i===105)assert(Math.abs(styles.anime-.5)<.001);
  assert(Math.abs(Object.values(styles).reduce((a,b)=>a+b)-1)<1e-7);
  lastWeight=styles.anime;
 }
 assert(lastWeight>.98);
 const dive=update({...settings,walking:true,area:trees[0],dive:1});
 assert.equal(dive.style,'photo');assert.equal(dive.rays,1.05);
 assert.equal(scene.fog.density,.128);
 assert(sun.shadow.camera.projectionMatrix.elements.every(Number.isFinite));
 console.log('Verified '+catalogue.length**2+' ordered habitat pairs, shared routes, '+checked+' Woods approaches, a walkable lake and '+(heights.length+depths.length)+' round trips, scene blends and layout spacing.');
})().catch(err=>{console.error(err.stack.slice(0,700));process.exitCode=1;});
