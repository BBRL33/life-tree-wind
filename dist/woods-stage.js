import * as T from 'three';
import {createWoodsStudio} from './scene3d.js?v=93';
import {arrange,buildWorld} from './woods-world.js?v=93';

import {createWalker,collectWalkShapes} from './walk.js?v=93';
import {createWalkBody} from './walk-body.js?v=93';
import {entryFor} from './woods-routes.js?v=93';

const $=id=>document.getElementById(id),V=T.Vector3;
const turn=()=>new Promise(resolve=>setTimeout(resolve,0));
function dispose(root,shared){
 const resources=new Set();
 root.traverse(o=>{
  if(o.isInstancedMesh)resources.add(o);
  for(const item of [o.geometry,o.customDepthMaterial,...[].concat(o.material||[])]){
   if(item&&!shared(item))resources.add(item);
  }
 });
 root.removeFromParent();
 for(const item of resources)item.dispose?.();
 root.clear();
}

export function mount(selectTree){
 const studio=createWoodsStudio();
 const {renderer,scene,camera,controls,sun,canvas}=studio;
 const host=$('woodsWorld'),pins=$('grovePins'),loading=$('woodsLoading');
 let seats=[],world=new T.Group(),links=new T.Group(),selection=null,sounding=null;
 let previousKey=null,serial=0,shown=!host.hidden,inView=true,raf=0,dirty=true;
 let ticks=[],elapsed=0,last=0,span=6,range=14,center=new V(),size=new V();
 let motion=!window.DodonaUI.reduced();
 const hemisphere=new T.HemisphereLight('#fff9ef','#9eab9a',1.76);
 scene.add(world,links,sun,sun.target,hemisphere);
 sun.intensity=2.36;sun.color.set('#fff2d6');sun.shadow.bias=-.00025;sun.shadow.normalBias=.028;
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
 renderer.toneMappingExposure=1.13;
 camera.fov=39;camera.near=.08;camera.far=360;
 Object.assign(controls,{minDistance:2,maxPolarAngle:Math.PI*.48,enablePan:true,enableDamping:true,zoomSpeed:.95});
 const pointer=new T.Vector2(),ray=new T.Raycaster();
 let press,field,area,body,settingsHome;
 const settings=$('settingsMenu'),ride=$('ride'),sea=new T.Color('#12667a'),orbit=new T.Color('#212140');
 const selected=()=>seats.find(s=>s.id===selection)||seats[0];
 const walker=createWalker({
  camera,controls,host:$('stage3d'),ground:0,
  site:()=>({pl:{},entry:entryFor(selected()),trunkRadius:0,mapRadius:250}),
  surface:(x,z)=>field.walkSurface(x,z),
  blocked:(x,z)=>field.blocked(x,z),
  colliders:range=>collectWalkShapes(T,world,range),
  contact(p,feet,h,dt,push){
   for(const s of seats)if(s.contacts&&Math.hypot(s.x-p.x,s.z-p.z)<6){
    s.contacts.resolve({get x(){return p.x-s.x;},get z(){return p.z-s.z;}},feet,h,dt,push);
   }
  },
  activate(){
   if(settings){
    settingsHome=settings.parentNode;settings.removeAttribute('popover');$('pauseSettings').append(settings);
   }
   if(!body){body=createWalkBody(T);scene.add(body.root);}
   links.visible=false;press=null;invalidate();
  },
  pose:s=>body.pose(s),
  deactivate(){
   body.exit();links.visible=true;area=null;ride.hidden=true;
   field.transport.reset();host.classList.remove('submerged');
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
 function surroundings(){
  const {x,y,z}=camera.position,{transport}=field;
  const seat=walker.active?field.walkSurface(x,z).seat:null;
  const dive=seat?.palette.reef?T.MathUtils.smoothstep(-y,0,.84):0;
  const stop=walker.active?transport.near(camera.position):null;
  const space=seat?.stop?.kind==='ship'?T.MathUtils.smoothstep(y,5,14):0;
  field.space.value=space;field.waterDepth.value=dive;
  scene.fog.color.copy(field.mist).lerp(sea,dive).lerp(orbit,space);
  scene.fog.density=T.MathUtils.lerp(walker.active?.031:.66/(range+17),.157,dive)+.052*space;
  hemisphere.color.set('#fff9ef').lerp(sea,dive*.6).lerp(orbit,space*.62);
  hemisphere.intensity=1.79-.53*dive;
  sun.shadow.intensity=window.DodonaUI.shadowStrength()*.86;
  sun.intensity=2.36-.63*space-.34*dive;
  if(area!==seat||host.classList.contains('submerged')!==(dive>0)){
   area=seat;host.classList.toggle('submerged',dive>0);caption();
  }
  ride.hidden=!stop||walker.riding||walker.paused;
  if(!ride.hidden){
   const action=transport.upper?'Return to the ground':stop.kind==='ship'?'Fly to '+window.TreeModel.PLACES[stop.seat.setting.place].name:'Take the '+stop.name+' up';
   const hint=matchMedia('(pointer: coarse)').matches?action:'E · '+action;
   if(ride.textContent!==hint)ride.textContent=hint;
  }
 }
 canvas.addEventListener('pointerdown',e=>{press=e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null;});
 canvas.addEventListener('click',e=>{
  if(walker.active||!press||Math.hypot(e.clientX-press[0],e.clientY-press[1])>5)return;
  const r=canvas.getBoundingClientRect();
  pointer.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
  ray.setFromCamera(pointer,camera);
  const hit=ray.intersectObjects(seats.map(s=>s.model),true)[0];
  if(!hit)return;
  const root=seats.find(s=>s.model.getObjectById(hit.object.id));
  if(root)selectTree(root.id);
 });

 function caption(){
  const seat=area||seats.find(s=>s.id===(sounding||selection))||seats[0];
  if(!seat)return;
  const s=seat.setting,m=window.TreeModel;
  const variant=!['original','detail'].includes(s.variant)&&m.VARIANTS[s.place]?.[s.variant];
  $('groveTitle').textContent=(sounding===seat.id?'Playing · ':'')+seat.title;
  const where=seat.stop?seat.stop.name:seat.palette?.reef?'lake shore':seat.palette?.inside?'passage':null;
  const context=host.classList.contains('submerged')?'Underwater':where&&!area?'Walk from the '+where:m.SEASONS?.[s.season]?.name||s.season;
  $('grovePlace').textContent=[m.TREES[seat.kind]?.name,variant||m.PLACES[s.place]?.name,context].join(' · ');
  for(const t of seats){
   t.pin.setAttribute('aria-pressed',String(t.id===selection));
   t.pin.classList.toggle('sounding',t.id===sounding);
  }
  for(const line of links.children){
   const active=line.userData.ids.includes(sounding||selection);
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
   s.pin.hidden=v.z>1||v.z< -1||x<0||x>w||y<0||y>h;
   s.pin.style.transform='translate('+Math.round(x-13)+'px,'+Math.round(y-13)+'px)';
   s.pin.style.zIndex=s.id===(sounding||selection)?'2':'1';
  }
 }
 function connect(woods){
  dispose(links,studio.shared);scene.add(links);
  for(const edge of woods.links){
   const a=seats.find(t=>t.id===edge.from),b=seats.find(t=>t.id===edge.to);
   if(!a||!b)continue;
   const mid=a.anchor.clone().lerp(b.anchor,.5);mid.y+=Math.min(3,a.anchor.distanceTo(b.anchor)*.16);
   const curve=new T.QuadraticBezierCurve3(a.anchor,mid,b.anchor);
   const line=new T.Mesh(new T.TubeGeometry(curve,32,.021,5,false),new T.MeshBasicMaterial({transparent:true,depthWrite:false}));
   line.userData.ids=[a.id,b.id];line.name=edge.meaning;links.add(line);
  }
  caption();
 }
 function fit(){
  if(!seats.length||!host.clientWidth||!field||walker.active)return;
  const box=new T.Box3();
  for(const t of seats){
   box.union(t.bounds.clone().applyMatrix4(t.model.matrixWorld));
   if(t.stop){
    box.expandByPoint(new V(t.x-3.8,0,t.stop.z+1));
    box.expandByPoint(new V(t.x+3.8,t.stop.high,t.z-3.8));
   }
  }
  box.getCenter(center);box.getSize(size);
  const half=Math.tan(T.MathUtils.degToRad(camera.fov*.5)),tilt=seats.some(t=>t.palette.inside)?1.42:seats.some(t=>t.palette.reef)||size.z>11?.91:.44;
  range=Math.max(6,Math.max(size.x/camera.aspect,size.y+.65*size.z)/(half*2)*1.13+.47*size.z);
  controls.maxDistance=Math.max(45,range*1.5);controls.target.copy(center);
  camera.position.set(.045,tilt,1).normalize().multiplyScalar(range).add(center);
  controls.update();
  const reach=Math.max(size.x,size.z,size.y)*.76+7;
  sun.target.position.copy(center);sun.position.copy(center).addScaledVector(new V(-.62,1,.57),reach+10);
  Object.assign(sun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:.5,far:reach*4+36});
  sun.shadow.camera.updateProjectionMatrix();scene.fog.density=.46/(range+17);
  invalidate();
 }
 function resize(){
  const w=host.clientWidth,h=host.clientHeight;
  if(!w||!h)return;
  renderer.setSize(w,h,false);
  camera.aspect=w/h;camera.updateProjectionMatrix();
  fit();invalidate();
 }
 function clear(){
  if(walker.active)walker.exit();
  serial++;previousKey=null;field=null;$('walk').disabled=true;
  dispose(world,studio.shared);dispose(links,studio.shared);
  seats=[];ticks=[];pins.replaceChildren();loading.hidden=false;
  cancelAnimationFrame(raf);raf=0;
 }
 async function update(woods){
  const key=JSON.stringify(woods.trees);
  if(previousKey===key){connect(woods);return;}
  clear();
  const ticket=serial,plans=arrange(woods.trees.map(t=>({...window.TreeModel.sceneOf(t.design),x:t.x,y:t.y})));
  const budget=Math.min(7200,Math.round(22400/woods.trees.length));
  loading.textContent='Growing the woods…';
  // Give bark, leaf veins and ground tiles time to arrive on a cold load.
  for(let n=0;!studio.loaded()&&ticket===serial&&n<70;n++)await new Promise(resolve=>setTimeout(resolve,25));
  for(const [i,t] of woods.trees.entries()){
   if(ticket!==serial)return;
   loading.textContent='Growing tree '+(i+1)+' of '+plans.length+'…';
   const tree=studio.growTree(t.design,budget);
   const bounds=new T.Box3().setFromObject(tree.model),extent=bounds.getSize(new V());
   const scale=Math.min(1.55,(tree.setting.place==='reef'?4.77:8.3)/Math.max(1,extent.y),7.55/Math.max(1,extent.x,extent.z));
   tree.model.scale.setScalar(scale);tree.model.name=t.design.title;
   world.add(tree.model);
   const pin=document.createElement('button');pin.textContent=i+1;
   pin.title=t.design.title;pin.setAttribute('aria-label','Start with '+t.design.title);
   pin.onclick=()=>selectTree(t.id);
   seats.push({...tree,...plans[i],id:t.id,kind:t.design.tree,title:t.design.title,bounds,pin,phase:i*2.4});
   await turn();
  }
  if(ticket!==serial)return;
  field=buildWorld(studio,world,seats,ticks);
  $('walk').disabled=false;
  span=Math.max(3,...seats.map(s=>s.span));
  world.updateMatrixWorld(true);
  scene.add(world);
  pins.replaceChildren(...seats.map(s=>s.pin));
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
  if(!dirty&&!walker.active&&now-last<42){raf=requestAnimationFrame(frame);return;}
  last=now;dirty=false;
  if(!seats.length||previousKey===null)return;
  if(motion)elapsed+=dt;
  if(walker.active){
   walker.move(dt);body.show(window.DodonaUI.walkBody());
  }else controls.update();
  camera.updateMatrixWorld();surroundings();
  studio.breeze(elapsed,span);
  for(const tick of ticks)tick(elapsed,motion?dt:0);
  if(!walker.active)project();
  renderer.render(scene,camera);
  loading.hidden=true;
  if(!raf&&(motion||walker.active||dirty||!studio.loaded()))raf=requestAnimationFrame(frame);
 }
 controls.addEventListener('change',invalidate);
 new ResizeObserver(resize).observe(host);
 if('IntersectionObserver' in window)new IntersectionObserver(entries=>{
  inView=entries[0].isIntersecting;if(inView)invalidate();
 }).observe(host);
 document.addEventListener('visibilitychange',invalidate);
 window.addEventListener('dodona-preferences',()=>{motion=!window.DodonaUI.reduced();invalidate();});
 resize();
 return {update,clear,fit,walker,get walking(){return walker.active;},select(id){selection=id;caption();},playing(id){sounding=id;caption();},
  visible(show){if(shown===show)return;shown=show;if(show)resize();}};
}
