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
 corridors.iceShelf=Function('T',source('woods-ice.js')+'\nreturn iceShelf;')(T);
 const W=require('../dist/woods.js');
 const routes=Function('T',source('woods-routes.js')+'\nreturn {builder,routeFor,routes,elevated,passage,entryFor,transit,onLanding};')(T);
 const passages=Function('T','builder',source('woods-passages.js')+
  '\nreturn {cavernShell,adornEntrance,stair,doorViews};')(T,routes.builder);
 const galleries=Function('T',source('woods-galleries.js')+'\nreturn galleryNetwork;')(T);
 const links=Function('T','builder','galleryNetwork',source('woods-links.js')+
  '\nreturn {sharedLayout,floorPlan,cableLayout,onIsland,joinHabitats};')(T,routes.builder,galleries);
 const {arrange,palette,landscape,lakeDepth,ground,waterfall,reefGardens}=Function('T','routeFor','transit','onLanding','trails','outerTerrain',...Object.keys(corridors),source('woods-world.js')+
  '\nreturn {arrange,palette,landscape,lakeDepth,ground,waterfall,reefGardens};')(T,routes.routeFor,routes.transit,routes.onLanding,trails,outerTerrain,...Object.values(corridors));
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
 {
  const w=examples.build('galleries'),plan=W.setting(w),plots=seats(w);
  const points=links.sharedLayout(plots,plan.realm);
  plots.forEach((s,i)=>Object.assign(s,points[i],{direct:plan.realm,altitude:-13,stop:null}));
  const f=landscape(plots,noise,null,plan.theme,1,plan),scene=new T.Group();
  links.joinHabitats(studio,scene,plots,f,[],[]);
  const {cells,centre,pitch}=f.network;
  scene.updateMatrixWorld(true);
  const floor=scene.getObjectByName('Undulating gallery floor');
  const lamps=[];
  scene.traverse(o=>{if(o.isPointLight&&o.name==='Gallery lantern')lamps.push(o);});
  assert(lamps.length>1,'pools of light come from fixtures along the passage');
  for(const light of lamps){
   const {x,y,z}=light.position;
   const h=y-f.network.grade(x,z);
   assert(Math.min(Math.abs(h-.51),Math.abs(h-1.57))<1e-4,'lamp stays with its support on sloping ground');
  }
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  assert.equal(f.network.lines.length,plan.pairs.length);
  for(const [i,path] of f.network.lines.entries()){
   const [a,b]=plan.pairs[i].slice().sort((a,b)=>b-a);
   assert(Math.abs(path[0].x-plots[a].x)<1&&Math.abs(path.at(-1).x-plots[b].x)<1);
   assert(path.every(p=>!f.blocked(p.x,p.z)),'map stays inside the tunnel');
  }
  assert.equal(new Set([...cells.values()].map(c=>c.mine)).size,2,'both gallery types');
  let rise=0,bend=0;
  for(const c of cells.values()){
   const [x,z]=centre(c.x,c.z);
   assert(!f.blocked(x,z));
   rise=Math.max(rise,Math.abs(f.walkSurface(x,z).height+13));
   bend=Math.max(bend,Math.hypot(x-c.x*pitch,z-c.z*pitch));
   for(const [i,[dx,dz]] of [[0,1],[1,0],[0,-1],[-1,0]].entries()){
    if(!c.open[i])continue;
    let prior=f.walkSurface(x,z).height;
    for(let k=1;k<=20;k++){
     const [u,v]=centre(c.x+dx*k/20,c.z+dz*k/20),h=f.walkSurface(u,v).height;
     assert(!f.blocked(u,v)&&Math.abs(h-prior)<.11,'continuous graded passage');
     if(k===7){
      ray.ray.origin.set(u,h+1,v);
      const hit=ray.intersectObject(floor,false)[0];
      assert(hit&&Math.abs(hit.point.y-h)<.042,'the walker follows the rendered bed');
     }
     prior=h;
    }
   }
  }
  assert(rise>.35&&bend>.48);
  for(const name of ['Undulating gallery floor','Vaults','Stratified passage walls']){
   const g=scene.getObjectByName(name).geometry;
   assert(g.attributes.position.array.every(Number.isFinite));
  }
 }
 const reefs=[0,1].map(i=>({x:i*22,z:0,direct:'reef',setting:{place:'reef'},palette:{reef:true}}));
 const linkedSea=landscape(reefs,noise,null,'coast',1,{realm:'reef',pairs:[[0,1]]});
 const gardens=reefGardens(studio,linkedSea,reefs);
 let centreBanks=0;
 for(const [s,garden] of gardens)for(const p of garden){
  const x=s.x+p.x,z=s.z+p.z;
  assert(linkedSea.pathAt(x,z)>=1.49);
  if(x>7&&x<15&&Math.abs(z)<5)centreBanks++;
 }
 assert(centreBanks>=4,'coral on both sides of the passage between reefs');
 const sharedSea=landscape(reefs,noise,null,'coast',1,{realm:'reef'});
 for(let x=0;x<22;x+=.15){
  const sample=sharedSea.walkSurface(x,0);assert(sample.dive&&sample.height<-5&&sample.water===0);
 }
 const islands=[{x:0,z:0},{x:15.8,z:0},{x:8,z:16}];
 const cables=links.cableLayout(islands);
 assert.equal(cables.length,2);
 const aerial=landscape(islands.map(s=>({...s,setting:{},palette:{}})),noise,null,'woodland',1,{realm:'skyland'},cables);
 const cableScene=new T.Group();
 links.joinHabitats({...studio,nature:{...studio.nature,plant:()=>new T.BoxGeometry(),leaves:()=>new T.MeshStandardMaterial()}},cableScene,islands,aerial,[],cables);
 assert.equal(cableScene.children.filter(c=>c.name==='Wooden zipline handle').length,cables.length);
 assert(!cableScene.getObjectByName('Cable car'));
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
 // Shared street surfaces use the same lot spacing as their facades.
 {
  const district=seats(examples.build('crossings'));
  const city=landscape(district,noise,null,'city',1,{pairs:[[0,1],[1,2],[0,2]]});
  const [station,square]=district;
  assert(city.pavement(station.x,station.z+5,station,.46)[1]>.9,'brick at the café');
  assert(city.pavement(square.x,square.z+5,square,.46)[1]===0,'asphalt at the city');
  assert(city.onStreet(city.pitch*5.5,city.pitch*4),'roads pass between blocks');
  assert(!city.onStreet(city.pitch*5,city.pitch*4),'building lots stay out of the road');
  const parent=new T.Group();
  for(const s of district)s.climate={};
  ground(studio,district,parent,city,[]);
  const block=parent.getObjectByName('Shared terrain').geometry.attributes.district;
  city.streetLight(square.x,2.61,square.z+5);
  assert.equal(block.itemSize,4);
  assert(block.array.some((x,i)=>i%4===3&&x>.95),'light reaches the pavement');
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
 const sceneryNature=Function('T',source('nature.js')+'\nreturn createNature(T,true);')(T);
 for(const g of examples.list){
  const w=examples.build(g.id),group=seats(w),scale=W.sizes[w.size];
  const wider=arrange(w.trees.map(t=>({...t,...model.sceneOf(t.design)})),scale);
  group.forEach((p,i)=>assert(Math.hypot(p.x*scale-wider[i].x,p.z*scale-wider[i].z)<.001));
  // Exercise every example's entrances with its links on a shared surface.
  group.forEach(s=>{s.x*=scale;s.z*=scale;});
  const field=landscape(group,noise,sceneryNature.vent,W.background(w),scale,{pairs:W.setting(w).pairs});
  assert.equal(field.pathAt.lines.length,w.links.length);
  if(g.id==='players')assert.equal(field.routes.crossings.length,1,'use one crossing for the waterfall');
  if(g.id==='caldera')assert.equal(field.routes.decks.size,2,'refinery and lava decks');
  const spans=new Set([...field.routes.decks.values(),...field.routes.crossings]);
  for(const b of spans){
   for(let k=-1;k<=1;k+=.25){
    const x=b.x+k*b.axis.x*b.length/2,z=b.z+k*b.axis.z*b.length/2;
    assert(field.pathAt(x,z)<.001,g.id+' trail stays on the '+b.kind+' centreline');
    if(Math.abs(k)===1)assert(field.heightAt(x,z)>0,g.id+' has two dry landings');
   }
  }
  if(g.id==='players'||g.id==='caldera')for(const line of field.pathAt.lines){
   for(const p of line){
    if([...spans].some(b=>Math.hypot(b.x-p.x,b.z-p.z)<b.length/2+.3))continue;
    const q=field.walkSurface(p.x,p.z);
    assert(!q.blocked&&q.water==null,g.id+' path avoids unbridged liquid');
   }
  }
  for(const t of group){
   if(field.routes.decks.has(t))continue;
   const z=t.z+(t.palette.reef?8.7:t.palette.route==='street'?4.8:t.palette.raised?6.4:t.palette.inside?4.6:4.1);
   assert(field.pathAt(t.x,z)<.001,g.id+' approach is connected');
   assert(Number.isFinite(field.sample(t.x-26,t.z-33).height));
  }
 }
 // Moving the other tree around the crossing must not strand either
 // landing. Sample between route nodes as well as at them.
 for(const place of ['river','waterfall','volcano','waste'])for(let i=0;i<12;i++){
  const angle=i*Math.PI/6;
  const group=[{setting:{place,variant:place==='waste'?'refinery':'original'},x:0,z:0,phase:i*.92},
   {setting:{place:'forest'},x:22*Math.sin(angle),z:22*Math.cos(angle),phase:1.4}];
  group.forEach((s,k)=>{s.id='t'+k;s.site=model.PLACES[s.setting.place].land||{};s.palette=palette(s);});
  const f=landscape(group,noise,sceneryNature.vent,'woodland',1,{pairs:[[0,1]]});
  const spans=new Set([...f.routes.decks.values(),...f.routes.crossings]);
  assert(spans.size>0);
  for(const b of spans)assert(f.pathAt(b.x,b.z)<.001,'no unused crossing after moving a tree');
  const line=f.pathAt.lines[0];
  for(let j=1;j<line.length;j++)for(let k=0;k<10;k++){
   const a=line[j-1],b=line[j],x=a.x+(b.x-a.x)*k/10,z=a.z+(b.z-a.z)*k/10;
   if([...spans].some(d=>Math.hypot(x-d.x,z-d.z)<d.length/2+.3))continue;
   const q=f.walkSurface(x,z);
   assert(!q.blocked&&q.water==null,place+' route reaches the bridge on dry land at angle '+i);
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
  let jog=false;
  const {createWalker,collectWalkShapes}=Function('document','window','setTimeout',source('walk.js')+
   '\nreturn {createWalker,collectWalkShapes}')(doc,{addEventListener:listen,DodonaUI:{jogging:()=>jog}},()=>{});
  function walkIn(field,entry,parent){
   const camera=new T.PerspectiveCamera();
   const walk=createWalker({camera,controls,site:()=>({pl:{},entry,trunkRadius:0}),ground:0,activate(){},
    host:{addEventListener:listen},colliders:()=>collectWalkShapes(T,parent),
    surface:field.walkSurface,blocked:field.blocked});
   buttons.walk.onclick();
   return {p:camera.position,walk,step(n,key){
    const press=on=>events[on?'keydown':'keyup']({key,preventDefault(){}});
    if(key)press(true);
    // Routes were timed at 3.28 m/s. Cover the same distance at walking
    // pace, but keep the vehicle travel times in real seconds.
    const frames=key&&!jog?Math.round(n*3.28/1.78):n;
    for(let i=0;i<frames;i++)walk.move(1/60);
    if(key)press(false);
   }};
  }
  // The fractured coastline, visible floes and walking surface must agree.
  const winter={x:0,z:0,phase:0,setting:{place:'lake',season:'winter'},site:{},climate:{}};
  winter.palette=palette(winter);
  const coast=landscape([winter],noise,null,'coast'),iceScene=new T.Group(),ticks=[];
  ground(kit,[winter],iceScene,coast,ticks);
  const plate=iceScene.getObjectByName('Fractured lake ice'),chips=iceScene.getObjectByName('Drifting ice floes');
  assert(plate&&chips&&plate.material===chips.material&&chips.material===coast.water.material);
  assert(coast.walkSurface(-5,1).frozen&&!coast.walkSurface(17,0).frozen);
  const {pieces,contact}=coast.ice;
  assert(pieces.length>=3);
  const shard=pieces.find(p=>p.r>.4&&p.z> -8);
  assert(shard&&coast.walkSurface(shard.x,shard.z).frozen);
  const eye=new T.PerspectiveCamera(64,1,.045,120);
  eye.position.set(0,4,0);eye.lookAt(0,12,1);eye.updateMatrixWorld();
  assert(!coast.waterVisible(eye),'skip reflection when all water is behind the view');
  eye.lookAt(0,0,-9);eye.updateMatrixWorld();assert(coast.waterVisible(eye));
  const offsets=chips.geometry.attributes.uv.array.slice(),start=chips.geometry.attributes.position.array.slice();
  const tick=ticks.at(-1);
  contact(shard,shard.y,1.62,.016,()=>{});
  assert.equal(shard.load,1);
  let pushes=0;
  contact({x:shard.x+shard.r+.18,z:shard.z},-.73,1.62,.016,()=>pushes++);
  assert(pushes>0&&shard.vx<0,'a swimmer displaces a floe');
  for(let i=0;i<60;i++)tick(i/60,1/60);
  assert.notDeepEqual(start,chips.geometry.attributes.position.array);
  assert.deepEqual(offsets,chips.geometry.attributes.uv.array,'texture stays attached while drifting');
  for(const p of pieces)assert(coast.heightAt(p.x,p.z)<0&&Number.isFinite(p.y));
  const span=f.routes.crossings[0],a=span.axis;
  for(jog of [true,false])for(const kind of ['log','stone','timber','rocks']){
   const crossing=new T.Group();
   corridors.buildCorridors(kit,crossing,{routes:{roads:[],crossings:[{...span,kind}]}});
   const colliders=collectWalkShapes(T,crossing);
   assert(colliders.filter(v=>v.kind==='platform').length>=(kind==='rocks'?3:1));
   const entry={x:span.x+.8*a.x,z:span.z+.8*a.z,angle:Math.atan2(a.x,a.z),radius:1.98};
   const {p,step}=walkIn(f,entry,crossing);
   step(36,'w'); // Reach the first stone before jumping.
   const hop=()=>{events.keydown({key:' ',preventDefault(){}});events.keyup({key:' ',preventDefault(){}});};
   if(kind==='rocks')hop();
   if(kind==='rocks'&&!jog){
    step(25,'w');assert(p.y>1.81,'a walking jump reaches the middle stone');
    hop();step(38,'w');
   }else step(63,'w');
   assert((p.x-span.x)*a.x+(p.z-span.z)*a.z< -1.6&&p.y>1.81,kind+' reaches the opposite bank');
  }
  const nature=sceneryNature;
  const habitat=Function(source('vehicles.js')+'\n'+source('habitats.js')+'\nreturn createHabitats;')();
  const scenery=Function('T','createHabitats','clearFade',source('woods-places.js')+'\nreturn sceneryFor;')(T,habitat,()=>{});
  for(const [place,variant] of [['volcano','original'],['waste','refinery'],['waste','lagoon']]){
   const h={x:0,z:0,setting:{place,variant},site:{},phase:0,climate:{},id:variant};
   h.palette=palette(h);
   const plot=landscape([h],noise,nature.vent,'basalt'),parent=new T.Group();
   ground(kit,[h],parent,plot,[]);h.floor=plot.heightAt(0,0);
   scenery({...studio,nature,dressSurfaces(){}},parent,h,plot,[]);
   const hot=place==='volcano',z=hot?6.45*.315:0;
   const center=hot?.315*nature.vent.path(6.45):3.1;
   const deck=plot.routes.decks.get(h);
   for(const k of [-.49,0,.49])assert(h.crossingAt(deck.x+k*deck.length,deck.z)!=null);
   assert(h.crossingAt(center,z)!=null&&!plot.walkSurface(center,z).blocked);
   if(!hot)assert(plot.walkSurface(0,3.9).blocked,'no old land bridge through acid');
   else assert.equal(plot.walkSurface(.315*5,.315*19).water,null,'no water plane in the basin');
   assert(plot.walkSurface(hot?.315*nature.vent.path(-5):3,hot?-5*.315:-1.14).blocked,'exposed liquid remains blocked');
   const entry={x:hot?.98:2.35,z,angle:-Math.PI/2,radius:1.97};
   const rider=walkIn(plot,entry,parent);
   rider.step(hot?82:115,'w');
   assert(rider.p.x>(hot?1.96:5.13)&&h.crossingAt(rider.p.x,z)===null&&plot.heightAt(rider.p.x,z)>0,place+' crossing reaches dry land at '+rider.p.x);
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
  const eye=seat.floor+1.62;
  assert.equal(inside.length,2);
  if(variant==='mine'){
   const cable=room.getObjectByName('Suspended mine cable').geometry.parameters.path;
   assert(cable.getPoint(0).z>0&&cable.getPoint(1).z<s.length);
   assert.equal(rayHit(shell,0,eye,s.center,-1,0,0),Infinity,'ore tunnel cuts through west lining');
   for(let i=0;i<=90;i++){
    const p=cable.getPoint(i/90),clearance=p.y-p.z*(s.low-s.high)/s.length;
    assert(clearance>1.9&&clearance<2.24,'conduit hangs below the crown and above heads');
   }
  }
  for(const arch of [face,...inside]){
   const p=arch.getWorldPosition(new T.Vector3());
   for(const x of [-1.13,-.86,0,.86,1.13]){
    assert(rayHit(arch,p.x+x,p.y+2.46,p.z+1,0,0,-1)<1,variant+' header closes both corners');
   }
   assert.equal(rayHit(arch,p.x,p.y+1.62,p.z+1,0,0,-1),Infinity,'arch leaves the stairs open');
  }
  for(const x of [-2,0,2])for(let y=3.1;y<=11;y+=.46){
   assert(rayHit(shell,0,eye,s.center,x,y-1.62,4.6)<11,variant+' lining hides stairs above the doorway');
  }
  assert.equal(rayHit(shell,0,eye,s.center),Infinity,'there is a clear way into the stair');
  for(const side of [-1,1])assert(rayHit(shell,0,eye,s.center,side*1.48,0,4.6)<6,'closed jamb');
 }
 {
  const scene=new T.Scene(),world=new T.Group(),room=new T.Group(),camera=new T.PerspectiveCamera(68,1.5,.045,360);
  scene.add(world,room);
  const seat={x:0,z:0,room,id:'office',setting:{place:'liminal',variant:'backrooms'}};
  seat.floor=routes.passage(studio,world,room,seat);
  const door=seat.stop,test={transport:{portals:[door]},walking:true};
  let target=null,draws=0,width=0;
  const renderer={getRenderTarget:()=>target,setRenderTarget:v=>{target=v;},shadowMap:{autoUpdate:true},
   getDrawingBufferSize:v=>v.set(1200,800),clear(){},render(){draws++;width=target.scissor.z;}};
  passages.doorViews({...studio,scene,camera,renderer},world,test,[]);
  room.visible=false;test.prepareDoors();
  assert(draws===1&&world.visible&&!room.visible&&!target&&renderer.shadowMap.autoUpdate);
  function crossing(d,dir){
   test.below=d<0?seat:null;world.visible=d>=0;room.visible=d<0;
   camera.position.set(0,door.low+1.62,door.z+d);
   camera.lookAt(0,door.low+1.62,door.z+d+dir);camera.updateMatrixWorld();
   test.preview();
   assert(!target&&renderer.shadowMap.autoUpdate&&room.visible===(d<0));
  }
  crossing(3,-1);assert(draws===2&&width<900,'limit doorway rendering to visible pixels');
  crossing(.02,-1);assert.equal(draws,3);
  crossing(-.02,-1);assert.equal(draws,3,'skip the reverse pass behind the player');
  crossing(-.02,1);assert.equal(draws,4);
  crossing(.02,1);assert.equal(draws,4,'no extra room render on exit');
  for(const sign of [1,-1])for(const d of [.29,.041,.001,0]){
   if(!d&&sign<0)continue;
   const eye=door.z+d*sign;
   camera.position.set(.15,door.low+1.62,eye);
   camera.lookAt(.78,door.low+1.04,eye-sign);camera.updateMatrixWorld();
   test.below=sign<0?seat:null;world.visible=sign>0;room.visible=sign<0;
   test.preview();
   const face=sign>0?door.face:door.inner;
   assert.equal(face.material.uniforms.lit.value,1);
   const ray=new T.Raycaster(camera.position,camera.getWorldDirection(new T.Vector3()));
   face.updateWorldMatrix(true,false);
   assert(ray.intersectObject(face).length,'view projected even at the crossing plane');
   assert.match(face.material.fragmentShader,/gl_FragDepth/,'restore near depth after clipping tilted faces');
  }
  test.cleanup.forEach(fn=>fn());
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
