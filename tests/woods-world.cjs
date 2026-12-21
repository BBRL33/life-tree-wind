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
 const routes=Function('T',source('woods-routes.js')+'\nreturn {routeFor,routes,elevated,passage,entryFor,transit,onLanding};')(T);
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
  const field=landscape(group,noise,null,W.background(w),scale);
  for(const t of group){
   const z=t.z+(t.palette.reef?8.7:t.palette.route==='street'?4.8:t.palette.raised?6.4:t.palette.inside?4.6:4.1);
   assert(field.pathAt(t.x,z)<.001,g.id+' approach is connected');
   assert(Number.isFinite(field.sample(t.x-26,t.z-33).height));
  }
 }
 const depths=seats(examples.build('depths')),below=landscape(depths,noise);
 for(const s of depths){
  const p={x:s.x,y:2.08,z:s.stop.z+2};
  const walker={board(duration,sample,done){
   const start={...p,y:p.y-1.62};
   assert(duration>0);
   for(let t=0;t<=100;t++){
    const q=sample(t/100,start);Object.assign(p,q);p.y+=1.62;
    if(t===50)assert.equal(below.transport.blackout,1);
   }
   done();return true;
  }};
  assert(below.transport.ride(walker,p));
  assert(p.y< -8&&!below.blocked(p.x,p.z));
  assert.equal(below.walkSurface(s.x,s.z).height,s.stop.high);
  assert(below.transport.ride(walker,p));
  assert(p.y>1.6&&p.z-s.stop.z>1.13&&below.transport.blackout===0);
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
 console.log('Verified '+checked+' Woods approaches, a walkable lake and '+(heights.length+depths.length)+' round trips, scene blends and layout spacing.');
})().catch(err=>{console.error(err.stack.slice(0,700));process.exitCode=1;});
