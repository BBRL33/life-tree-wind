'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const model=require('../dist/model.js'),examples=require('../dist/woods-examples.js');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const source=name=>read(name).replace(/^import .*$/gm,'').replace(/\bexport /g,'');
const noise=(x,z)=>.47+.16*Math.sin(x*1.93+z)*Math.cos(z*.87);

(async()=>{
 const T=await import('data:text/javascript;base64,'+Buffer.from(read('vendor/three/three.module.min.js')).toString('base64'));
 const routes=Function('T',source('woods-routes.js')+'\nreturn {routeFor,routes,elevated,entryFor,transit,onLanding};')(T);
 const {arrange,palette,landscape,lakeDepth}=Function('T','routeFor','transit','onLanding',source('woods-world.js')+
  '\nreturn {arrange,palette,landscape,lakeDepth};')(T,routes.routeFor,routes.transit,routes.onLanding);
 const studio={groundNoise:noise,seeded:()=>()=>.37};
 function seats(woods){
  const plans=woods.trees.map(t=>({...model.sceneOf(t.design),x:t.x,y:t.y}));
  return arrange(plans).map((p,i)=>{
   const setting=plans[i],seat={...p,setting,id:woods.trees[i].id,phase:2.4*i,site:model.PLACES[setting.place].land||{}};
   seat.palette=palette(seat);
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
 console.log('Verified '+checked+' Woods approaches, a walkable lake and '+heights.length+' round trips.');
})().catch(err=>{console.error(err.stack.slice(0,700));process.exitCode=1;});
