import * as T from 'three';
import {createHabitats} from './habitats.js?v=102';
import {createUnderstory} from './understory.js?v=102';
import {createWildlife,createMovingBodies} from './wildlife.js?v=102';
import {fadeObstruction,clearFade} from './setkit.js?v=102';
import {collectWalkShapes} from './walk.js?v=102';

const {abs,hypot,min,max}=Math;
const green=new Set(['bamboo','orchard','sunflowers','paddies','vineyard','tea']);
const cities=new Set(['city','town']);
const buildings=new Set(['city','town','liminal','courtyard','apocalypse','west','waste','ruins','greenhouse','zen','salt']);
const existing=new Set(['river','waterfall','lake','marsh','desert','aurora','dunes','arch','aqueduct','volcano',
 'stacks','hoodoos','scree','quarry','crevasse','cornice','fjord','canyon','mesa','crater','karst','valley','islands',
 'atoll','rooftop','gorge','badlands','orbit','cave',...green,...buildings]);
const available=(s,x,z)=>!(z>0&&abs(x)<1.38)&&!s.obstacles?.some(q=>hypot(x-q.dx,z-q.dz)<q.radius+.34);

// Assemblies such as a shop, a railway canopy or a ruin move as one unit.
// Only trim individual instances for far scenery batched across a whole map.
function contain(root,span){
 const m=new T.Matrix4(),colour=new T.Color();
 for(const o of root.children){
  if(o.isGroup||!o.isInstancedMesh){
   if(abs(o.position.x)>span||abs(o.position.z)>span)o.visible=false;
   continue;
  }
  if(o.instanceMatrix.usage===T.DynamicDrawUsage)continue;
  let n=0;
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);
   const e=m.elements;
   if(abs(e[12])>span||abs(e[14])>span)continue;
   // Streets are continuous strips. End their paving within this district.
   if(o.geometry.type==='BoxGeometry'&&abs(e[5])<.35){
    for(const [axis,k] of [[12,0],[14,10]]){
     const w=abs(e[k]);
     if(w<2)continue;
     const lo=max(-span,e[axis]-w/2),hi=min(span,e[axis]+w/2);
     e[axis]=(lo+hi)/2;e[k]=Math.sign(e[k])*(hi-lo);
    }
   }
   o.setMatrixAt(n,m);
   if(i!==n&&o.instanceColor){o.getColorAt(i,colour);o.setColorAt(n,colour);}
   n++;
  }
  o.count=n;o.visible=n>0;o.boundingBox=o.boundingSphere=null;
 }
}

function street(studio,group,seat,field){
 const s=seat.setting,scale=.39;
 // Only extend a street where the entire footprint belongs to the city.
 // Keep the front approach and neighbouring districts open.
 function woodsFloor(x,z,w,d){
  const distance=hypot(x,z)*scale;
  if(z>0&&z<51&&abs(x)<23||distance>49)return null;
  if(field.theme==='city'&&field.roofs.length&&distance>21*field.scale)return null;
  let low=Infinity,high=-Infinity;
  for(const a of [-.5,.5])for(const b of [-.5,.5]){
   const u=seat.x+scale*(x+a*w),v=seat.z+scale*(z+b*d);
   if(field.reserved(u,v,1)||field.nearest(u,v)!==seat||field.pathAt(u,v)<1.3)return null;
   const y=field.heightAt(u,v);
   low=min(low,y);high=max(high,y);
  }
  if(field.reserved(seat.x+x*scale,seat.z+z*scale,max(w,d)*scale*.58)||field.pathAt(seat.x+x*scale,seat.z+z*scale)<3.9)return null;
  if(low<0||high-low>.72)return null;
  return (low-seat.floor)/scale-.18;
 }
 // Every district shares a block origin, even after a layout edit.
 woodsFloor.offset=[seat.x,seat.z].map(n=>(Math.round(n/field.pitch)*field.pitch-n)/scale);
 const town=studio.buildSettlement(s.place,s.architecture,{
  hazed:m=>m,seeded:studio.seeded,glowTex:studio.glowTex,groundTextures:studio.GT,
  compact:true,variant:s.variant,woodsFloor
 });
 town.pit.removeFromParent();
 town.g.scale.setScalar(scale);town.g.position.y=-.022;
 town.dress(seat.climate,+seat.palette.ice);
 group.add(town.g);
 return town;
}

export function sceneryFor(studio,world,seat,field,ticks){
 const {setting:s,palette:p}=seat,id=s.place;
 const root=seat.district=new T.Group();
 root.name='Setting · '+seat.title;
 root.position.set(seat.x,seat.floor,seat.z);world.add(root);
 if(p.reef||s.variant==='tomb')return;
 if(cities.has(id)){
  const block=street(studio,root,seat,field);
  (field.cleanup??=[]).push(()=>{block.g.removeFromParent();block.dispose();});
 }
 if(!existing.has(id))return;
 const atrium=s.variant==='backrooms',cave=id==='cave',volcano=id==='volcano';
 const roof=id==='rooftop';
 // A roof is a garden on a building in the shared city. Generate one
 // grid, window atlas and set of street elevations for the entire view.
 if(roof&&field.roofs[0]!==seat)return;
 const scale=roof?.33:atrium?.42:cave?.47:volcano?.315:id==='orbit'?.27:
  id==='town'||id==='city'?.39:id==='greenhouse'?.64:
  ['waste','liminal','west','apocalypse','ruins','arch','aqueduct'].includes(id)?.43:green.has(id)?.68:.78;
 const high=roof?.29:atrium?.93:cave?.58:id==='greenhouse'?.78:scale;
 const floor=volcano?.46:seat.floor;
 const soil=(x,z)=>{
  const y=p.raised||p.inside?seat.floor:field.heightAt(seat.x+x*scale,seat.z+z*scale);
  return {height:(y-floor)/high,land:p.inside||y>.04,water:p.liquid?-floor/high:null};
 };
 const clear=(x,z)=>{
  const u=x*scale,v=z*scale,r=hypot(u,v);
  return !(field.pathAt?.(seat.x+u,seat.z+v)<1.08)&&!field.reserved?.(seat.x+u,seat.z+v,.18)&&r<(p.raised?3.54:8.13*field.scale)&&available(seat,u,v)&&field.nearest(seat.x+u,seat.z+v)===seat;
 };
 function skyline(x,z,w,d,y){
  const u=x*scale,v=z*scale,hw=w*scale/2,hd=d*scale/2;
  if(field.reserved?.(u,v,hypot(hw,hd)))return null;
  if(field.realm==='rooftop'){
   for(const c of field.network.cells.values()){
    const pitch=field.network.pitch;
    if(abs(u-c.x*pitch)<hw+pitch&&abs(v-c.z*pitch)<hd+pitch)return null;
   }
  }else if(field.pathAt(u,v)<3.15)return null;
  let dist=Infinity,front=false;
  for(const s of field.plots){
   const dx=abs(u-s.x),dz=v-s.z,r=hypot(dx,dz);
   const own=s.setting.place==='rooftop';
   if(own)dist=min(dist,r);
   if(r<(own?8.85:13.6)||dx<hw+3.4&&dz>0&&dz<17)return null;
   if(dz>0&&dx<hw+8)front=true;
  }
  // Outside rooftop territory continue the same streets only on a
  // city backdrop. Leave the local buildings of other towns untouched.
  if(field.nearest(u,v).setting.place!=='rooftop'){
   if(field.theme!=='city'||field.plots.some(s=>hypot(s.x-u,s.z-v)<21*field.scale))return null;
  }
  if(dist>56&&field.theme!=='city')return null;
  if(dist>83&&field.plots.every(s=>hypot(s.x-u,s.z-v)>53))return null;
  if(front&&dist<25)return null;
  return max(-17,min(front?5:24,y*.63));
 }
 let lamps=p.night;
 if(roof){
  const lots=field.theme==='city'?field.plots:field.roofs;
  skyline.step=(field.pitch||6)/scale;
  skyline.width=Math.ceil((max(...lots.map(s=>abs(s.x)))+58)/(skyline.step*scale));
  skyline.depth=Math.ceil((max(...lots.map(s=>abs(s.z)))+58)/(skyline.step*scale));
  skyline.gardens=field.roofs.map(s=>[s.x/scale,s.z/scale]);
  skyline.range=(x,z)=>min(...field.roofs.map(s=>hypot(x-s.x/scale,z-s.z/scale)));
  const fraction=field.roofs.filter(s=>s.palette.night).length/field.roofs.length;
  lamps=fraction>.5;
  skyline.litFraction=.055+.3*fraction;
 }
 const kit=createHabitats(T,root,{compact:true,nature:studio.nature,seeded:studio.seeded,
  fadeObstruction:(o,blocked,dt,min)=>{
   if(o.userData.wall)fadeObstruction(o,blocked,dt,min,!dt);
  },clearFade,woods:true});
 const deck=field.routes?.decks?.get(seat);
 const crossing=deck&&{a:(deck.x-seat.x-deck.length/2)/scale,b:(deck.x-seat.x+deck.length/2)/scale,z:(deck.z-seat.z)/scale};
 kit.build(id,roof?'Woods skyline':s.picture||seat.id,lamps,soil,clear,roof?{...s,architecture:'plain',skyline}:crossing?{...s,crossing}:s);
 if(volcano||id==='waste')seat.crossingAt=(x,z)=>{
  const deck=kit.crossingAt((x-seat.x)/scale,(z-seat.z)/scale);
  return deck===null?null:floor+high*deck;
 };
 const g=kit.root;
 if(roof)g.position.set(-seat.x,0,-seat.z);
 else g.position.y=floor-seat.floor;
 g.scale.set(scale,high,scale);
 if(!volcano&&!atrium&&!cave&&!roof)contain(g,(p.raised?4.6:8.1*field.scale)/scale);
 studio.dressSurfaces(root,seat.finish);
 if(cave||atrium)(field.cleanup??=[]).push(()=>root.traverse(clearFade));
 let walking=false;
 ticks.push((time,dt)=>{
  if(!walking&&field.walking&&(cave||atrium))root.traverse(clearFade);
  walking=field.walking;
  kit.tick(studio.camera.position,dt,time,walking||!cave&&!atrium);
 });
}

// Hit testing is in each tree's local coordinates, just like its wildlife
// paths. A moving body can still push the visitor across a terrain border.
function animate(studio,seat,field,ticks,shapes,crowded){
 const {palette:p,setting:s}=seat;
 if(p.reef)return;
 const root=new T.Group();
 root.position.set(seat.x,0,seat.z);
 seat.district.parent.add(root);
 const base=seat.altitude||0;
 const contacts=seat.contacts=createMovingBodies(()=>base);
 const animals=createWildlife(T,root,studio.seeded,crowded,base,
  (x,z,size)=>studio.wake.splash(seat.x+x,seat.z+z,size),contacts);
 const obstacles=()=>shapes.filter(o=>abs(o.x-seat.x)<14&&abs(o.z-seat.z)<14)
  .map(o=>({...o,x:o.x-seat.x,z:o.z-seat.z}));
 const soil=(x,z)=>{
  if(p.raised||p.inside)return {land:hypot(x,z)<3.49,height:0};
  const y=field.heightAt(seat.x+x,seat.z+z);
  return {land:y>.05,height:y};
 };
 const clearance=(x,z)=>hypot(x,z)<(p.raised||p.inside?3.48:8.3*field.scale)&&available(seat,x,z)
  &&field.nearest(seat.x+x,seat.z+z)===seat;
 animals.build(s,s.picture||seat.id,soil,clearance,obstacles,p.ice);
 ticks.push((t,dt)=>{
  contacts.step(dt);
  animals.advance(dt,!dt,contacts.changed());
 });
}

export function groundLife(studio,world,seats,field,ticks){
 const shapes=collectWalkShapes(T,world,120);
 const patches=new Map(),pending=[],cleanups=field.cleanup??=[];
 // An instanced patch can have switched level since its last draw. Release
 // both meshes' geometry, even the level no longer attached to the scene.
 cleanups.push(()=>{
  for(const job of patches.values())job.then(pair=>pair?.forEach(g=>g.dispose()));
  patches.clear();
 });
 // Select a fixed light budget independently for each render layer.
 // Competing across hidden rooms changed NUM_POINT_LIGHTS as the eye
 // moved, compiling new shader variants mid-stride and at the doorway.
 const pos=new T.Vector3();
 for(const layer of [field.surface,...seats.map(s=>s.room).filter(Boolean)]){
  const lamps=[];
  layer.traverse(o=>{if(o.isPointLight||o.isSpotLight)lamps.push(o);});
  if(!lamps.length)continue;
  function rank(){
   for(const l of lamps){
    const d=l.getWorldPosition(pos).distanceToSquared(studio.camera.position);
    l.userData.priority=l.intensity/(1+d)+(l.userData.beacon?1:0);
   }
   lamps.sort((a,b)=>b.userData.priority-a.userData.priority);
   let point=0,spot=0;
   for(const l of lamps)l.visible=l.isSpotLight?spot++<2:point++<5;
  }
  rank();ticks.push(rank);
 }
 for(const seat of seats){
  animate(studio,seat,field,ticks,shapes,seats.length>1);
  const {setting:s,palette:p}=seat;
  if(seat.direct==='reef'||seat.offworld||p.route==='vault'||p.raised&&s.place!=='skyland'&&s.place!=='moon')continue;
  const parent=new T.Group();parent.position.set(seat.x,0,seat.z);(seat.room||field.surface).add(parent);
  const bed=createUnderstory(T,parent,studio.nature,seat.altitude||0,studio.seeded,
   group=>studio.dressSurfaces(group,seat.finish),patches);
  cleanups.push(()=>bed.cancel());
  const soil=(x,z)=>{
   if(p.raised||p.inside)return {height:0,land:hypot(x,z)<3.5};
   const height=field.heightAt(seat.x+x,seat.z+z);
   return {height,land:height>.02};
  };
  const clearance=(x,z)=>{
   if(s.variant==='mine'&&studio.nature.mineReserve(x/.47,z/.47,.54))return false;
   if(!p.raised&&!p.inside&&field.pavement&&field.onStreet(seat.x+x,seat.z+z,.18))return false;
   if(field.reserved(seat.x+x,seat.z+z,.27)||field.pathAt(seat.x+x,seat.z+z)<.93||seat.docks?.some(d=>abs(x*d.v-z*d.u)<1.21&&x*d.u+z*d.v>0))return false;
   if(((p.raised||p.inside)&&hypot(x,z)>3.47)||!available(seat,x,z))return false;
   return hypot(x,z)<8.2*field.scale&&field.nearest(seat.x+x,seat.z+z)===seat&&(!p.reef||hypot(x,z)>5.55);
  };
  pending.push(bed.build({place:p.reef?'lake':s.place,variant:s.variant,season:s.season,soil,clearance,
   key:s.picture||seat.id,quality:studio.quality,snow:+p.ice,
   rootRadius:max(.13,(seat.trunkRadius-.24)*seat.model.scale.x)}));
  ticks.push(()=>bed.update(studio.camera.position));
 }
 return Promise.all(pending);
}
