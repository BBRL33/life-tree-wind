'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const load=file=>import('data:text/javascript;base64,'+fs.readFileSync(path.join(__dirname,'../dist',file)).toString('base64'));
const seeded=key=>{
 let h=971;
 for(const c of key)h=(Math.imul(31,h)+c.charCodeAt(0))>>>0;
 return ()=>((h=(Math.imul(h,1664525)+1013904223)>>>0)/4294967296);
};
(async()=>{
 const T=await load('vendor/three/three.module.min.js'),W=await load('wildlife.js');
 const world=W.createWildlife(T,new T.Group(),seeded,false,0,()=>{},W.createMovingBodies(()=>0));
 function build(place,time='day',water=false,variant='original'){
  world.build({place,variant,season:'summer',weather:'clear',time},'observation',
   ()=>({height:water?-.5:0,land:!water}),()=>true,()=>[]);
 }
 function actor(id){
  const a=world.actors.find(a=>a.id===id);
  assert(a,'missing '+id);
  return a.mount;
 }
 const mats=new Map();
 function material(name){
  const m=world.root.getObjectByName(name).material;
  mats.set(name,m);
  return m;
 }
 const mammals={cat:'town',fox:'west',doe:'forest',stag:'forest',reindeer:'aurora',
  goat:'hill',ibex:'mountain',bighorn:'badlands',camel:'desert'};
 for(const [id,place] of Object.entries(mammals)){
  build(place);
  const mount=actor(id);
  const legs=world.root.children.filter(o=>o.name.startsWith(id+' legs '));
  assert.equal(legs.length,world.actors.filter(a=>a.id===id).length);
  assert.equal(new Set(legs.map(o=>o.geometry)).size,legs.length);
  const geo=legs[0].geometry,uv=geo.attributes.uv.array.slice(),atStart=geo.attributes.position.array.slice();
  const feet=mount.children.filter(o=>['paw','hoof'].includes(o.name));
  const bones=mount.children.filter(o=>/^(upper|shin|ankle)/.test(o.name));
  assert.equal(feet.length,4);
  assert.equal(bones.length,12);
  const lengths=bones.map(b=>b.scale.y);
  const last=feet.map(g=>g.getWorldPosition(new T.Vector3()));
  const pos=new T.Vector3(),prev=mount.position.clone(),planted=[0,0,0,0];
  let resting=0,changed=false;
  for(let i=1;i<=30*20;i++){
   world.tick(i/30);
   const stopped=mount.position.distanceTo(prev)<1e-8;
   if(stopped)resting++;
   prev.copy(mount.position);
   for(let j=0;j<feet.length;j++){
    feet[j].getWorldPosition(pos);
    if(pos.y<1e-8&&last[j].y<1e-8){
     assert(pos.distanceTo(last[j])<1e-5,id+' slides on a planted foot at '+i);
     if(!stopped)planted[j]++;
    }
    last[j].copy(pos);
   }
   for(let j=0;j<bones.length;j++){
    assert(Math.abs(bones[j].scale.y-lengths[j])<1e-5,id+' stretches '+bones[j].name+' at '+i);
   }
   if(i%30===0){
    assert(geo.attributes.normal.array.every(Number.isFinite)&&geo.attributes.position.array.every(Number.isFinite));
    changed ||= atStart.some((v,j)=>Math.abs(v-geo.attributes.position.array[j])>.01);
   }
  }
  assert(changed&&resting>20&&planted.every(n=>n>50),id+' pauses and resumes without skating');
  assert.deepEqual(geo.attributes.uv.array,uv);
  world.tick(0);
  assert.deepEqual(geo.attributes.position.array,atStart,id+' poses are independent of frame history');
  if(id==='cat'){
   assert(material('cat eyes').roughness<material('cat body').roughness);
   assert(mount.getObjectByName('tail tip'));
  }
 }
 console.log('PASS all nine mammal rigs hold stance, bone lengths, independent skins, rest UVs and deterministic playback');
 const flyers={jay:'forest',swallow:'meadow',sparrow:'courtyard',finch:'sunflowers',parrot:'ruins',pigeon:'town',
  hawk:'west',eagle:'valley',owl:'town',raven:'apocalypse',gull:'lake',tern:'islands',heron:'river',kite:'skyland',
  bat:'cave',manta:'orbit',moth:'greenhouse',butterfly:'meadow'};
 for(const [id,place] of Object.entries(flyers)){
  build(place,['moth','owl'].includes(id)?'night':'day',false,id==='parrot'?'jungle':'original');
  const mount=actor(id),wing=mount.getObjectByName('wing1'),tip=mount.getObjectByName('tip1');
  const body=material(id+' body');
  if(id==='bat'||id==='manta')assert.equal(body.map,null);
  else assert.notDeepEqual(body.map.image.data,mats.get('cat body').map.image.data);
  const heights=[],sweep=[];
  for(let i=0;i<120;i++){
   world.tick(i/24);
   heights.push(wing.rotation.x);
   if(tip)sweep.push(tip.rotation.y);
   assert(mount.matrixWorld.elements.every(Number.isFinite),id);
  }
  assert(Math.max(...heights)-Math.min(...heights)>.1,id+' beats wings');
  if(tip)assert(Math.max(...sweep)-Math.min(...sweep)>.02,id+' folds on recovery');
 }
 build('lake','day',true);
 const duck=actor('duck'),head=duck.getObjectByName('head');
 let fed=false;
 for(let i=0;i<120;i++){
  world.tick(i/10);
  if(head.rotation.z<-.9){assert(duck.rotation.z<-.3);fed=true;}
 }
 assert(fed);
 console.log('PASS 18 flyers, material families, wrist recovery and duck dabbling');
})().catch(e=>{console.error(e.message,e.stack?.split('\n').filter(line=>line.includes('wildlife.cjs')).join('\n'));process.exitCode=1;});
