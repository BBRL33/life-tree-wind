'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const model=require('../dist/model.js'),examples=require('../dist/woods-examples.js');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const source=name=>read(name).replace(/^import .*$/gm,'').replace(/\bexport /g,'');
const noise=(x,z)=>.47+.16*Math.sin(x*1.93+z)*Math.cos(z*.87);

(async()=>{
 const T=await import('data:text/javascript;base64,'+Buffer.from(read('vendor/three/three.module.min.js')).toString('base64'));
 const {trails,outerTerrain}=Function('T',source('woods-scenery.js')+'\nreturn {trails,outerTerrain};')(T);
 const W=require('../dist/woods.js');
 const routes=Function('T',source('woods-routes.js')+'\nreturn {builder,routeFor,routes,elevated,passage,entryFor,transit,onLanding};')(T);
 const links=Function('T','builder',source('woods-links.js')+
  '\nreturn {sharedLayout,floorPlan,cableLayout,onIsland,joinHabitats};')(T,routes.builder);
 const {arrange,palette,landscape,lakeDepth}=Function('T','routeFor','transit','onLanding','trails','outerTerrain',source('woods-world.js')+
  '\nreturn {arrange,palette,landscape,lakeDepth};')(T,routes.routeFor,routes.transit,routes.onLanding,trails,outerTerrain);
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
 assert(open(-14,0)<.1&&open(0,-13)<.1&&open(14,0)<.1);
 assert(open(0,13)>3&&open(0,0)>3,'no shortcut to the fourth tree');
 for(const [a,b] of pairs){
  const x=.68*corners[a].x+.32*corners[b].x,z=.68*corners[a].z+.32*corners[b].z;
  assert(complete(x,z)<1,'road for '+a+' to '+b);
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
