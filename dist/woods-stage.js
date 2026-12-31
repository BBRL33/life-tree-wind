import * as T from 'three';
import {createWoodsStudio} from './scene3d.js?v=113';
import {arrange,buildWorld,landscape,palette} from './woods-world.js?v=113';

import {createWalker,collectWalkShapes} from './walk.js?v=113';
import {createWalkBody} from './walk-body.js?v=113';
import {atmosphere,qualityControl,woodsQuality} from './woods-light.js?v=113';
import {sharedLayout} from './woods-links.js?v=113';
import {entryFor} from './woods-routes.js?v=113';

const $=id=>document.getElementById(id),V=T.Vector3;
const turn=()=>new Promise(resolve=>setTimeout(resolve,0));
function dispose(root,shared){
 const resources=new Set();
 root.traverse(o=>{
  if(o.isInstancedMesh)resources.add(o);
  for(const mat of [].concat(o.material||[])){
   if(mat.map?.userData.habitat||mat.userData.wildlife&&mat.map)resources.add(mat.map);
  }
  for(const item of [o.geometry,o.customDepthMaterial,...[].concat(o.material||[])]){
   if(item&&!shared(item))resources.add(item);
  }
 });
 root.removeFromParent();
 for(const item of resources)item.dispose?.();
 root.clear();
}

export function mount(selectTree){
 const studio=createWoodsStudio(woodsQuality());
 const {renderer,scene,camera,controls,sun,canvas}=studio;
 const host=$('woodsWorld'),pins=$('grovePins'),loading=$('woodsLoading');
 let seats=[],world=new T.Group(),links=new T.Group(),selection=null,sounding=[];
 let previousKey=null,serial=0,shown=!host.hidden,inView=true,raf=0,dirty=true;
 let ticks=[],elapsed=0,last=0,span=6,range=14,center=new V(),size=new V();
 let motion=!window.DodonaUI.reduced();
 const hemisphere=new T.HemisphereLight('#fff9ef','#9eab9a',1.76);
 scene.add(world,links,sun,sun.target,hemisphere,studio.rim);
 sun.intensity=2.36;sun.color.set('#fff2d6');sun.shadow.bias=-.00025;sun.shadow.normalBias=.028;
 let lighting,flight,portrait,portraitRange;
 renderer.toneMappingExposure=1.13;
 camera.fov=39;camera.near=.08;camera.far=360;
 Object.assign(controls,{minDistance:2,maxPolarAngle:Math.PI*.48,enablePan:true,enableDamping:true,zoomSpeed:.95});
 const pointer=new T.Vector2(),ray=new T.Raycaster();
 let press,field,area,body,settingsHome;
 const settings=$('settingsMenu'),ride=$('ride'),legend=host.querySelector('.grove-legend');
 qualityControl(settings,studio,invalidate);
 const selected=()=>seats.find(s=>s.id===selection)||seats[0];
 const walker=createWalker({
  camera,controls,host:$('stage3d'),ground:0,
  site:()=>({pl:{},entry:entryFor(selected()),trunkRadius:0,mapRadius:field.walkDiameter||250}),
  surface:(x,z)=>field.walkSurface(x,z),
  splash:studio.wake.splash,
  blocked:(x,z)=>field.blocked(x,z),
  collisionLayer:p=>field.transport.follow(p),
  gradeAt:(x,z)=>field.transport.gradeAt(x,z),
  colliders:range=>{
   const shown=field.surface.visible;field.surface.visible=true;
   const shapes=collectWalkShapes(T,field.surface,range);field.surface.visible=shown;
   for(const s of seats)if(s.room){
    const visible=s.room.visible;s.room.visible=true;
    for(const shape of collectWalkShapes(T,s.room,range)){shape.layer=s;shapes.push(shape);}
    s.room.visible=visible;
   }
   return shapes;
  },
  contact(p,feet,h,dt,push){
   if(!field.transport.inside)field.ice?.contact(p,feet,h,dt,push);
   for(const s of seats)if(s.contacts&&(s.room?field.transport.inside?.seat===s:!field.transport.inside)&&Math.hypot(s.x-p.x,(s.room?s.stop.center:s.z)-p.z)<13){
    s.contacts.resolve({get x(){return p.x-s.x;},get z(){return p.z-(s.room?s.stop.center:s.z);}},feet,h,dt,push);
   }
  },
  activate(){
   if(settings){
    settingsHome=settings.parentNode;settings.removeAttribute('popover');$('pauseSettings').append(settings);
   }
   if(!body){body=createWalkBody(T);scene.add(body.root);}
   flight=null;links.visible=false;press=null;invalidate();
  },
  pose:s=>body.pose(s),
  deactivate(){
   body.exit();links.visible=!portrait;area=null;ride.hidden=true;legend.hidden=false;
   host.style.removeProperty('--descent');field.transport.reset();host.classList.remove('submerged');
   if(settingsHome){settingsHome.append(settings);settings.setAttribute('popover','auto');}
   caption();invalidate();
  }
 });
 $('walk').disabled=true;
 $('resumeWalk').onclick=walker.resume;
 $('exitWalk').onclick=walker.exit;
 function board(){
  if(walker.active&&!walker.paused&&field.transport.ride(walker,camera.position)){
   ride.hidden=true;invalidate();
  }
 }
 ride.onclick=board;
 window.addEventListener('keydown',e=>{
  if(walker.active&&!walker.paused&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='e')board();
 });
 function surroundings(dt){
  const {x,y,z}=camera.position,{transport}=field;
  const surface=walker.active?field.walkSurface(x,z):null;
  const seat=surface?.seat||null;
  const dive=field.realm==='reef'?1:surface?.dive?T.MathUtils.smoothstep(-y,0,.84):0;
  const stop=walker.active?transport.near(camera.position):null;
  const focused=walker.active?null:portrait;
  field.walking=walker.active;
  const below=walker.active?transport.inside?.seat:focused?.room&&(!flight||flight.k>.5)?focused:null;
  field.below=below;field.surface.visible=!below;
  for(const s of seats)if(s.room)s.room.visible=s===below;
  const cover=!walker.active&&focused?.room&&flight?1-T.MathUtils.smoothstep(Math.abs(flight.k-.5),0,.23):0;
  host.style.setProperty('--descent',String(cover));
  const space=field.realm==='space'?1:(seat||focused)?.stop?.kind==='ship'?T.MathUtils.smoothstep(y,5,14):0;
  field.space.value=space;field.waterDepth.value=dive;
  if(area!==seat||host.classList.contains('submerged')!==(dive>0)){
   area=seat;host.classList.toggle('submerged',dive>0);caption();
  }
  // The floor display is at eye level above the moving cab doors.
  if(legend.hidden!==walker.riding)legend.hidden=walker.riding;
  ride.hidden=!stop||walker.riding||walker.paused;
  if(!ride.hidden){
   const action=stop.kind==='cable'?'Zipline to '+stop.other.title:transport.upper?'Return to the ground':stop.kind==='ship'?'Fly to '+window.TreeModel.PLACES[stop.seat.setting.place].name:'Take the '+stop.name+' up';
   const hint=matchMedia('(pointer: coarse)').matches?action:'E · '+action;
   if(ride.textContent!==hint)ride.textContent=hint;
  }
  return lighting({walking:walker.active,dt,motion,time:elapsed,dive,space,area,range,focused});
 }
 canvas.addEventListener('pointerdown',e=>{press=e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null;});
 canvas.addEventListener('click',e=>{
  if(walker.active||!press||Math.hypot(e.clientX-press[0],e.clientY-press[1])>5)return;
  const r=canvas.getBoundingClientRect();
  pointer.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
  ray.setFromCamera(pointer,camera);
  const hit=ray.intersectObjects(seats.filter(s=>field.below?s===field.below:!s.room).map(s=>s.model),true)[0];
  if(!hit)return;
  const root=seats.find(s=>s.model.getObjectById(hit.object.id));
  if(root)selectTree(root.id);
 });

 function caption(){
  const seat=area||seats.find(s=>s.id===(sounding[0]||selection))||seats[0];
  if(!seat)return;
  const s=seat.setting,m=window.TreeModel;
  const variant=!['original','detail'].includes(s.variant)&&m.VARIANTS[s.place]?.[s.variant];
  $('groveTitle').textContent=(sounding.includes(seat.id)?'Playing · ':'')+seat.title;
  const where=seat.direct?null:seat.stop?seat.stop.name:seat.palette?.reef?'lake shore':seat.palette?.inside?'passage':null;
  const context=host.classList.contains('submerged')?'Underwater':seat.direct&&field.label!==(variant||m.PLACES[s.place]?.name)?field.label:where&&!area?'Walk from the '+where:m.SEASONS?.[s.season]?.name||s.season;
  $('grovePlace').textContent=[m.TREES[seat.kind]?.name,variant||m.PLACES[s.place]?.name,context].join(' · ');
  for(const t of seats){
   t.pin.setAttribute('aria-pressed',String(t.id===selection));
   t.pin.classList.toggle('sounding',sounding.includes(t.id));
  }
  for(const line of links.children){
   const active=sounding.length>1?line.userData.ids.every(id=>sounding.includes(id)):line.userData.ids.includes(sounding[0]||selection);
   line.material.opacity=active?.93:.45;
   line.material.color.set(active?'#ffda81':'#fff6d9');
  }
  invalidate();
 }
 function project(){
  const v=new V(),w=host.clientWidth,h=host.clientHeight;
  for(const s of seats){
   v.copy(s.anchor).project(camera);
   const x=(.5+v.x/2)*w,y=(.5-v.y/2)*h;
   s.pin.hidden=!!portrait||v.z>1||v.z< -1||x<0||x>w||y<0||y>h;
   s.pin.style.transform='translate('+Math.round(x-13)+'px,'+Math.round(y-13)+'px)';
   s.pin.style.zIndex=(sounding.length?sounding.includes(s.id):s.id===selection)?'2':'1';
  }
 }
 function connect(woods){
  dispose(links,studio.shared);scene.add(links);
  for(const [i,edge] of woods.links.entries()){
   const a=seats.find(t=>t.id===edge.from),b=seats.find(t=>t.id===edge.to);
   if(!a||!b)continue;
   const mid=a.anchor.clone().lerp(b.anchor,.5);mid.y+=Math.min(3,a.anchor.distanceTo(b.anchor)*.16);
   const path=(field.network?.lines||field.pathAt.lines)?.[i];
   let curve=new T.QuadraticBezierCurve3(a.anchor,mid,b.anchor);
   if(path){
    const [u,v]=field.pairs[i];
    const points=path.map(({x,z})=>{
     const y=field.network?field.walkSurface(x,z).height+.21:
      field.realm==='reef'?field.heightAt(x,z)+.21:Math.max(.74,field.heightAt(x,z)+.19);
     return new V(x,y,z);
    });
    const ends=[seats[Math.max(u,v)].anchor,seats[Math.min(u,v)].anchor];
    if(points[0].distanceTo(ends[0])>.04)points.unshift(ends[0]);
    if(points.at(-1).distanceTo(ends[1])>.04)points.push(ends[1]);
    curve=new T.CatmullRomCurve3(points);
   }
   const line=new T.Mesh(new T.TubeGeometry(curve,Math.max(32,(path?.length||0)*2),.021,5,false),new T.MeshBasicMaterial({transparent:true,depthWrite:false,depthTest:false,fog:false}));
   // The overview connector remains legible across tall city blocks.
   line.renderOrder=100;
   line.userData.ids=[a.id,b.id];line.name=edge.meaning;links.add(line);
  }
  caption();
 }
 // Frame the saved crown rather than the surrounding buildings. Clicking
 // a pin a second time returns to the overview without changing playback.
 function frameTree(s,animate=true){
  if(!field||!previousKey||!shown||walker.active||!s)return;
  if(portrait===s&&animate){fit();return;}
  const box=s.bounds.clone().applyMatrix4(s.model.matrixWorld),extent=box.getSize(new V());
  const target=box.getCenter(new V());
  const inside=s.palette.inside,reef=s.palette.reef;
  const reach=Math.max(5,Math.max(extent.y+1.13,extent.x/camera.aspect+1.4)*1.61+extent.z*.28);
  const bearing=s.setting.place==='rooftop'?-1.56:s.stop?-.43:s.site.falls||s.site.cliffFalls?-.32:.19;
  const direction=new V(inside?0:bearing,inside?.08:reef?1.23:s.setting.place==='rooftop'?.72:.21,1).normalize();
  // Look out from the entrance rather than down through a cave roof.
  const distance=s.setting.variant==='tomb'?3.04:inside?Math.min(reach,Math.max(3.8,extent.y*.72+extent.z*.25)):reef?Math.max(reach,11):reach;
  let fov=39;
  if(inside){
   target.x=s.x;target.z=s.room?s.stop.center:s.z;
   if(s.setting.variant==='tomb')target.y=s.floor+2.48;
   const span=Math.max(extent.y+.65,extent.x/camera.aspect+.45);
   fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(span*.55/(distance-.24*extent.z))),62,99);
  }
  const end=target.clone().addScaledVector(direction,distance);
  end.y=s.setting.variant==='tomb'?s.floor+1.88:Math.max(end.y,s.floor+2);
  if(s.setting.variant==='tomb')fov=Math.max(fov,99);
  portrait=s;portraitRange=Math.max(20,end.distanceTo(target)*1.4);links.visible=false;
  flight={start:camera.position.clone(),look:controls.target.clone(),end,target,from:camera.fov,fov,k:animate&&motion?0:1};
  invalidate();
 }
 function advanceCamera(dt){
  if(flight){
   const f=flight;
   f.k=Math.min(1,f.k+dt*1.24);
   const k=T.MathUtils.smoothstep(f.k,0,1);
   camera.position.lerpVectors(f.start,f.end,k);
   camera.fov=T.MathUtils.lerp(f.from,f.fov,k);camera.updateProjectionMatrix();
   camera.position.y+=Math.sin(k*Math.PI)*2.65;
   controls.target.lerpVectors(f.look,f.target,k);
   if(f.k===1)flight=null;
  }
  controls.update();
 }
 function fit(){
  if(!seats.length||!host.clientWidth||!field||walker.active)return;
  portrait=flight=null;links.visible=true;camera.fov=39;camera.updateProjectionMatrix();
  const box=new T.Box3();
  for(const t of seats){
   if(t.room){
    box.expandByPoint(new V(t.x-4,0,t.z-3));
    box.expandByPoint(new V(t.x+4,4,t.z+4));
   }else box.union(t.bounds.clone().applyMatrix4(t.model.matrixWorld));
   if(t.stop&&!t.room){
    box.expandByPoint(new V(t.x-3.8,0,t.stop.z+1));
    box.expandByPoint(new V(t.x+3.8,t.stop.high,t.z-3.8));
   }
  }
  if(field.network){
   for(const t of seats){
    const r=field.indoor?8:5;
    box.expandByPoint(new V(t.x-r,t.floor-.24,t.z-r));
    box.expandByPoint(new V(t.x+r,t.floor+.22,t.z+r));
   }
   for(const c of field.network.cells?.values()||[]){
    box.expandByPoint(new V(c.x*field.network.pitch,field.network.height,c.z*field.network.pitch));
   }
  }
  box.getCenter(center);box.getSize(size);
  const half=Math.tan(T.MathUtils.degToRad(camera.fov*.5)),tilt=field.indoor?2.31:seats.some(t=>t.palette.inside)?1.42:seats.some(t=>t.palette.reef)||size.z>11?.91:.44;
  range=Math.max(6,Math.max(size.x/camera.aspect,size.y+.65*size.z)/(half*2)*1.13+.47*size.z);
  camera.far=Math.max(360,range*1.7+160);camera.updateProjectionMatrix();
  controls.maxDistance=Math.max(45,range*1.5);controls.target.copy(center);
  camera.position.set(.045,tilt,1).normalize().multiplyScalar(range).add(center);
  controls.update();
  const reach=Math.max(size.x,size.z,size.y)*.76+7;
  field.center=center;field.reach=reach;
  invalidate();
 }
 function resize(){
  const w=host.clientWidth,h=host.clientHeight;
  if(!w||!h)return;
  studio.resize();
  camera.aspect=w/h;camera.updateProjectionMatrix();
  if(portrait&&!walker.active)frameTree(portrait,false);
  else fit();
  invalidate();
 }
 function clear(){
  if(walker.active)walker.exit();
  for(const release of field?.cleanup||[])release();
  studio.wake.clear();
  serial++;previousKey=null;field=null;$('walk').disabled=true;
  dispose(world,studio.shared);dispose(links,studio.shared);
  portrait=flight=null;seats=[];ticks=[];pins.replaceChildren();loading.hidden=false;
  cancelAnimationFrame(raf);raf=0;
 }
 // Number the actual layout like the pins in the finished scene. Update only
 // between trees, independent of the animation loop and the GPU.
 function openingLayout(woods,current){
  const canvas=$('openingLayout'),c=canvas.getContext('2d');
  if(!c)return;
  const styles=getComputedStyle(document.documentElement);
  const ink=styles.getPropertyValue('--ink').trim(),paper=styles.getPropertyValue('--paper').trim(),accent=styles.getPropertyValue('--brand').trim();
  const {width,height}=canvas,pts=woods.trees;
  const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
  const left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top;
  const k=Math.min((width-98)/Math.max(1,w),(height-98)/Math.max(1,h));
  const positions=new Map(pts.map(p=>[p.id,[width/2+(p.x-left-w/2)*k,height/2+(p.y-top-h/2)*k]]));
  c.clearRect(0,0,width,height);
  c.strokeStyle=ink;c.lineWidth=2;c.globalAlpha=.42;
  for(const edge of woods.links){
   const a=positions.get(edge.from),b=positions.get(edge.to);
   if(!a||!b)continue;
   c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
  }
  c.globalAlpha=1;c.textAlign='center';c.textBaseline='middle';c.font='500 32px "Source Sans 3",sans-serif';
  pts.forEach((p,i)=>{
   const [x,y]=positions.get(p.id);
   c.strokeStyle=i===current?accent:ink;
   c.fillStyle=i===current?accent:i<current?ink:paper;
   c.beginPath();c.arc(x,y,28,0,2*Math.PI);c.fill();c.stroke();
   c.fillStyle=i<=current?paper:ink;c.fillText(i+1,x,y+1);
   if(i===current){c.beginPath();c.arc(x,y,38,0,2*Math.PI);c.stroke();}
  });
 }
 async function update(woods){
  const scale=window.TreeWoods.sizes[woods.size]||1,plan=window.TreeWoods.setting(woods);
  const key=JSON.stringify([woods.trees,plan,scale]);
  if(previousKey===key){connect(woods);return;}
  clear();
  const ticket=serial,plans=sharedLayout(arrange(woods.trees.map(t=>({...window.TreeModel.sceneOf(t.design),x:t.x,y:t.y})),scale),plan.realm);
  const budget=Math.min(26000,Math.floor((matchMedia('(max-width: 820px)').matches?52000:112000)/woods.trees.length));
  const status=$('woodsStatus');
  status.textContent='Loading textures…';
  openingLayout(woods,-1);
  // Give bark, leaf veins and ground tiles time to arrive on a cold load.
  for(let n=0;!studio.loaded()&&ticket===serial&&n<70;n++)await new Promise(resolve=>setTimeout(resolve,25));
  for(const [i,t] of woods.trees.entries()){
   if(ticket!==serial)return;
   status.textContent=(i+1)+' / '+plans.length+'　'+(t.design.title||'Untitled');
   openingLayout(woods,i);
   const tree=studio.growTree(t.design,budget);
   const bounds=new T.Box3().setFromObject(tree.model),extent=bounds.getSize(new V());
   const interior=tree.setting.variant==='tomb'||tree.setting.variant==='backrooms'||tree.setting.place==='cave';
   const height=tree.setting.place==='reef'?4.77:interior?6.55:8.3;
   const scale=Math.min(1.55,height/Math.max(1,extent.y),(interior?5.25:7.55)/Math.max(1,extent.x,extent.z));
   tree.model.scale.setScalar(scale);tree.model.name=t.design.title;
   world.add(tree.model);
   const leafMeshes=tree.model.children.filter(m=>m.isInstancedMesh&&m.instanceMatrix.count>2200);
   const pin=document.createElement('button');pin.textContent=i+1;
   pin.title=t.design.title;pin.setAttribute('aria-label','Start with '+t.design.title);
   pin.onclick=()=>selectTree(t.id);
   seats.push({...tree,...plans[i],id:t.id,kind:t.design.tree,title:t.design.title,bounds,pin,leafMeshes,phase:i*2.4});
   await turn();
  }
  if(ticket!==serial)return;
  status.textContent='Building terrain…';
  openingLayout(woods,plans.length);
  await turn();
  if(ticket!==serial)return;
  field=buildWorld(studio,world,seats,ticks,plan.theme,scale,plan);
  await field.ready;
  if(ticket!==serial)return;
  lighting=atmosphere(studio,field,seats,hemisphere);
  $('walk').disabled=false;
  span=Math.max(3,...seats.map(s=>s.span));
  world.updateMatrixWorld(true);
  scene.add(world);
  pins.replaceChildren(...seats.map(s=>s.pin));
  if(field.prepareDoors){
   status.textContent='Connecting paths…';
   await turn();
   if(ticket!==serial)return;
   field.prepareDoors();
  }
  connect(woods);previousKey=key;resize();invalidate();
 }
 function invalidate(){
  dirty=true;
  if(!raf&&shown&&inView&&!document.hidden)raf=requestAnimationFrame(frame);
 }
 function frame(now){
  raf=0;
  if(!shown||!inView||document.hidden)return;
  const dt=Math.min(.1,(now-last)/1000||.016);
  if(!dirty&&!walker.active&&now-last<1000/studio.quality.fps-1){raf=requestAnimationFrame(frame);return;}
  last=now;dirty=false;
  if(!seats.length||previousKey===null)return;
  if(motion)elapsed+=dt;
  if(walker.active){
   walker.move(dt);
   // The last physics substep may have crossed a threshold. Switch the
   // rendered layer now, before drawing the camera's new position.
   field.transport.follow(camera.position);
   body.show(window.DodonaUI.walkBody());
  }else advanceCamera(dt);
  if(portrait&&!flight&&!walker.active&&camera.position.distanceTo(controls.target)>portraitRange){
   portrait=null;links.visible=true;camera.fov=39;camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();const effects=surroundings(dt);
  studio.breeze(elapsed,span);
  for(const tick of ticks)tick(elapsed,motion?dt:0);
  if(!walker.active)project();

  for(const s of seats){
   const d=camera.position.distanceTo(s.anchor);
   const density=portrait===s?1:1-T.MathUtils.smoothstep(d,10,36);
   for(const m of s.leafMeshes){
    const limit=studio.quality.density*(2200+23800*density);
    m.count=Math.min(m.instanceMatrix.count,Math.round(limit));
   }
  }
  // Reflection, door and main passes see the same transforms. Updating
  // the whole forest once per pass was costly on densely planted plots.
  const auto=scene.matrixWorldAutoUpdate;
  if(auto){scene.updateMatrixWorld();scene.matrixWorldAutoUpdate=false;}
  try{
   if(field.water&&!field.below&&field.realm!=='reef')studio.reflect(field.water,field,elapsed,motion?dt:0);
   field.preview?.();
   studio.draw(effects);
  }finally{scene.matrixWorldAutoUpdate=auto;}
  loading.hidden=true;
  if(!raf&&(motion||walker.active||dirty||!studio.loaded()))raf=requestAnimationFrame(frame);
 }
 controls.addEventListener('start',()=>{flight=null;});
 controls.addEventListener('change',invalidate);
 new ResizeObserver(resize).observe(host);
 if('IntersectionObserver' in window)new IntersectionObserver(entries=>{
  inView=entries[0].isIntersecting;if(inView)invalidate();
 }).observe(host);
 document.addEventListener('visibilitychange',invalidate);
 window.addEventListener('dodona-preferences',()=>{motion=!window.DodonaUI.reduced();invalidate();});
 resize();
 // Project the same world geometry into the portable SVG map. Leave
 // its plain connection lines available if the 3D stage cannot load.
 function routeMap(woods){
  const plan=window.TreeWoods.setting(woods),scale=window.TreeWoods.sizes[woods.size]||1;
  let plots=seats,terrain=field;
  if(previousKey!==JSON.stringify([woods.trees,plan,scale])){
   // Editing connections in Map should not require rebuilding the scene.
   if(plan.realm!=='surface')return;
   const settings=woods.trees.map(t=>({...window.TreeModel.sceneOf(t.design),x:t.x,y:t.y}));
   plots=arrange(settings,scale).map((p,i)=>{
    const setting=settings[i],site=window.TreeModel.PLACES[setting.place].land||{};
    const s={...p,setting,site,id:woods.trees[i].id,phase:i*2.4};
    s.palette=palette(s);return s;
   });
   terrain=landscape(plots,studio.groundNoise,studio.nature.vent,plan.theme,scale,plan);
  }
  const lines=terrain?.network?.lines||terrain?.pathAt.lines;
  if(!lines)return;
  const {decks,crossings}=terrain.routes;
  return {seats:plots,lines,pairs:plan.pairs,spans:new Set([...decks.values(),...crossings])};
 }
 return {update,clear,fit,walker,routeMap,get walking(){return walker.active;},select(id,zoom=false){selection=id;caption();if(zoom)frameTree(selected());},playing(id){sounding=Array.isArray(id)?id:id?[id]:[];caption();},
  visible(show){if(shown===show)return;shown=show;if(show)resize();}};
}
