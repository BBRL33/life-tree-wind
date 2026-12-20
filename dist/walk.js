// Build rounded footprints once on entry, in the rendered scene's coordinates.
// The hull and deck have explicit dimensions so oars and pilings don't block movement.
export function collectWalkShapes(T,scene){
 const shapes=[],matrix=new T.Matrix4(),center=new T.Vector3(),size=new T.Vector3();
 scene.updateMatrixWorld(true);
 function add(m,geometry,kind){
  const e=m.elements;
  if(kind==='pier'){center.set(0,.15,-1.91);size.set(1.3,.59,4.82);}
  else if(kind==='boat'){center.set(0,.04,0);size.set(3.34,.4,1.2);}
  else{
   if(!geometry.boundingBox)geometry.computeBoundingBox();
   geometry.boundingBox.getCenter(center);geometry.boundingBox.getSize(size);
  }
  center.applyMatrix4(m);
  const x=center.x,z=center.z;
  if(Math.hypot(x,z)>35)return;
  const w=.5*size.x*Math.hypot(e[0],e[1],e[2]),d=.5*size.z*Math.hypot(e[8],e[9],e[10]);
  const h=.5*(Math.abs(e[1])*size.x+Math.abs(e[5])*size.y+Math.abs(e[9])*size.z);
  if(h<.09||w+d<.22)return;
  const angle=Math.atan2(e[2],e[0]),round=Math.min(w,d)*(kind==='pier'?.06:1);
  shapes.push({kind,x,z,cs:Math.cos(angle),sn:Math.sin(angle),w:w-round,d:d-round,r:round+.24,
   top:center.y+h,bottom:center.y-h,reach:Math.hypot(w,d)+.35});
 }
 scene.traverseVisible(o=>{
  const kind=o.userData.walkShape;
  if(kind){add(o.matrixWorld,null,kind);return;}
  if(!o.isMesh||!o.geometry.userData.walkRock&&!o.userData.walkRock)return;
  if(!o.isInstancedMesh){add(o.matrixWorld,o.geometry,'rock');return;}
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld);add(matrix,o.geometry,'rock');
  }
 });
 return shapes;
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const directions={w:'w',a:'a',s:'s',d:'d',arrowup:'w',arrowleft:'a',arrowdown:'s',arrowright:'d'};
const standing=1.62;
export function createWalker({camera,controls,host,surface,blocked,site,ground,activate,colliders=()=>[]}){
 const get=id=>document.getElementById(id);
 const button=get('walk'),hints=get('walkHints'),menu=get('pauseMenu'),keys=new Set();
 const keyboard='WASD to move · Shift to sprint · Space to jump · Esc to pause';
 const mobile='Drag left to move, right to look · Double-tap to jump';
 let orbit=null,paused=false,shapes=[],yaw=0,pitch=0,previousLock=false;
 let vx=0,vz=0,vy=0,feet=0,grounded=true,water=false,phase=0,bob=0,jump=0;
 let drag=null,stick=null,lastTap=0,timer;
 function limit(){
  const {pl,painted}=site();
  return painted?4:pl.interior?5:pl.cave?7.5:pl.built?5:pl.roof?7:pl.id==='greenhouse'?6:
   pl.urban?30:pl.id==='skyland'?4.5:pl.isle||pl.sea?20:18;
 }
 function level(x,z){
  if(blocked(x,z))return null;
  const soil=surface(x,z);
  if(!Number.isFinite(soil.height))return null;
  if(Number.isFinite(soil.water)&&soil.height<soil.water){
   return {y:ground+Math.max(soil.height,soil.water-1.04),wet:true};
  }
  // Plant placement leaves a narrow dry margin at the water's edge.
  // Cross that margin continuously even when the ground is too wet for plants.
  const bank=Number.isFinite(soil.water)&&soil.height<=soil.water+.05;
  if(!soil.land&&!bank&&!site().pl.urban)return null;
  return {y:ground+soil.height,wet:false};
 }
 function look(){
  camera.rotation.set(pitch,yaw,0,'YXZ');
  controls.target.set(0,0,-4).applyQuaternion(camera.quaternion).add(camera.position);
 }
 function reset(){keys.clear();drag=stick=null;vx=vz=jump=0;}
 function notify(text){
  clearTimeout(timer);hints.textContent=text;hints.hidden=false;
  timer=setTimeout(()=>{hints.hidden=true;},6000);
 }
 function unlock(){
  previousLock=false;
  if(document.pointerLockElement===host)document.exitPointerLock();
  document.body.classList.remove('mouse-locked');
 }
 function lock(){
  const fallback=()=>{if(orbit&&!paused)notify('Drag to look · '+keyboard);};
  if(window.matchMedia?.('(pointer: coarse)').matches){notify(mobile);return;}
  if(!host.requestPointerLock){fallback();return;}
  notify(keyboard);
  try{host.requestPointerLock()?.catch(fallback);}catch{fallback();}
 }
 function pause(){
  if(!orbit||paused)return;
  paused=true;reset();unlock();hints.hidden=true;
  get('pauseTitle').textContent='Walk paused';
  get('pauseHint').textContent=window.matchMedia?.('(pointer: coarse)').matches?mobile:keyboard;
  get('resumeWalk').textContent='Resume walk';get('exitWalk').hidden=false;
  menu.showModal();
 }
 function resume(){
  if(!paused)return;
  menu.close();paused=false;lock();
 }
 function exit(){
  if(!orbit)return;
  if(menu.open)menu.close();
  clearTimeout(timer);reset();unlock();paused=false;hints.hidden=true;
  camera.position.copy(orbit.position);controls.target.copy(orbit.target);
  camera.fov=orbit.fov;camera.near=orbit.near;controls.enabled=true;
  orbit=null;shapes=[];controls.update();camera.updateProjectionMatrix();
  document.body.classList.remove('walking');
  button.setAttribute('aria-pressed','false');button.textContent='Walk';
 }
 // Project both displacement and velocity onto the contact tangent. A head-on
 // impact with a round trunk gets a small bias so forward motion can glance off.
 function slide(p,nx,nz,depth,round){
  p.x+=nx*depth;p.z+=nz*depth;
  const inward=vx*nx+vz*nz;
  if(inward>=0)return;
  vx-=inward*nx;vz-=inward*nz;
  const tangent=vz*nx-vx*nz;
  if(round&&Math.abs(tangent)<.64&&inward<-.04){
   const glide=tangent<-.001?-.64:.64;
   vx=-nz*glide;vz=nx*glide;
  }
 }
 function resolve(p,spawn){
  const radius=Math.hypot(p.x,p.z)||.0001;
  if(radius<1.15)slide(p,p.x/radius,p.z/radius,1.15-radius,true);
  const edge=limit();
  if(radius>edge)slide(p,-p.x/radius,-p.z/radius,radius-edge,false);
  let deck=-Infinity;
  for(const s of shapes){
   const dx=p.x-s.x,dz=p.z-s.z;
   if(Math.abs(dx)>s.reach||Math.abs(dz)>s.reach||!spawn&&feet+standing<s.bottom)continue;
   const a=dx*s.cs+dz*s.sn,b=dz*s.cs-dx*s.sn;
   const u=a-clamp(a,-s.w,s.w),v=b-clamp(b,-s.d,s.d),dist=Math.hypot(u,v);
   if(dist>=s.r)continue;
   if(spawn){
    const soil=level(p.x,p.z);
    if(soil&&s.bottom>soil.y+standing+.2)continue;
    return null;
   }
   if(feet+(grounded?(s.kind==='pier'?.54:.29):.02)>=s.top){
    deck=Math.max(deck,s.top);continue;
   }
   const na=dist?u/dist:0,nb=dist?v/dist:1;
   slide(p,na*s.cs-nb*s.sn,na*s.sn+nb*s.cs,s.r-dist,!!(dist&&(!s.w||u)&&(!s.d||v)));
  }
  const soil=level(p.x,p.z);
  if(deck>(soil?.y??-Infinity))return {y:deck,wet:false};
  return soil;
 }
 function start(){
  shapes=colliders();
  let entry;
  for(const r of [6.2,4.5,3,2,1.3]){
   if(r>limit())continue;
   for(let i=0;i<24;i++){
    const angle=.24+i*Math.PI/12,p={x:Math.sin(angle)*r,z:Math.cos(angle)*r};
    const floor=resolve(p,true);
    if(floor&&(!entry||entry.wet))entry={...p,...floor,angle};
    if(entry&&!entry.wet)break;
   }
   if(entry&&!entry.wet)break;
  }
  if(!entry){notify('No clear walking area here.');return;}
  activate();reset();
  orbit={position:camera.position.clone(),target:controls.target.clone(),fov:camera.fov,near:camera.near};
  controls.enabled=false;camera.fov=68;camera.near=.045;
  feet=entry.y;water=entry.wet;grounded=true;vy=phase=bob=0;
  camera.position.set(entry.x,feet+standing,entry.z);yaw=entry.angle;pitch=.19;
  look();camera.updateProjectionMatrix();
  button.setAttribute('aria-pressed','true');button.textContent='Pause';
  document.body.classList.add('walking');lock();
 }
 function advance(dt){
  const p=camera.position,x=p.x,z=p.z;
  const forward=Number(keys.has('w'))-Number(keys.has('s'))+(stick?.forward||0);
  const side=Number(keys.has('d'))-Number(keys.has('a'))+(stick?.side||0);
  const sprint=keys.has('shift')||stick?.sprint;
  const speed=(water?2.55:sprint?7.35:4.25)/Math.max(1,Math.hypot(side,forward));
  const response=1-Math.exp(-dt*(grounded?(forward||side?10:14):3.5));
  vx+=((side*Math.cos(yaw)-forward*Math.sin(yaw))*speed-vx)*response;
  vz+=((-forward*Math.cos(yaw)-side*Math.sin(yaw))*speed-vz)*response;
  if(jump>0&&grounded){vy=water?6.95:5.65;grounded=false;jump=0;}
  jump-=dt;
  p.x+=vx*dt;p.z+=vz*dt;
  let floor=resolve(p,false);
  const steep=f=>!f||f.y>feet+(water&&!f.wet?1.4:.56);
  // Keep the free axis at a building wall or a sharp terrain boundary.
  if(steep(floor)){
   const nextZ=p.z;p.z=z;floor=resolve(p,false);
   if(steep(floor)){
    p.x=x;p.z=nextZ;vx=0;floor=resolve(p,false);
    if(steep(floor)){p.x=x;p.z=z;vz=0;floor=level(x,z);}
   }else vz=0;
  }
  if(!floor){p.x=x;p.z=z;return;}
  vy-=14*dt;feet+=vy*dt;
  grounded=feet<=floor.y||(grounded&&feet-floor.y<.16);
  if(grounded){feet=floor.y;vy=0;}
  water=floor.wet&&grounded;
  const stride=Math.hypot(p.x-x,p.z-z);
  phase+=stride*3.8;
  const bobOn=window.DodonaUI?.bobbing?.()!==false;
  const amplitude=bobOn&&grounded&&!water?Math.min(1.45,stride/(4.25*dt))*.036:0;
  bob+=(amplitude-bob)*(1-Math.exp(-dt*12));
  const target=feet+standing+bob*Math.sin(phase);
  p.y+=(target-p.y)*(1-Math.exp(-dt*(grounded?21:42)));
 }
 function move(dt){
  if(!orbit||paused||dt<=0)return;
  const elapsed=Math.min(dt,.12),steps=Math.ceil(elapsed*90);
  for(let i=0;i<steps;i++)advance(elapsed/steps);
  look();
 }
 button.disabled=false;button.onclick=()=>orbit?pause():start();
 document.addEventListener('pointerlockchange',()=>{
  const locked=document.pointerLockElement===host;
  if(locked&&(!orbit||paused)){unlock();return;}
  document.body.classList.toggle('mouse-locked',locked);
  if(!locked&&previousLock)pause();
  previousLock=locked;
 });
 document.addEventListener('pointerlockerror',()=>{if(orbit&&!paused)notify('Drag to look · '+keyboard);});
 function key(e,on){
  if(!orbit||paused||on&&(e.altKey||e.ctrlKey||e.metaKey))return;
  if(e.key==='Escape'&&on){e.preventDefault();pause();return;}
  if(e.code==='Space'||e.key===' '){
   e.preventDefault();if(on&&!e.repeat)jump=.14;return;
  }
  const k=e.key==='Shift'?'shift':directions[e.key.toLowerCase()];
  if(!k)return;
  e.preventDefault();if(on)keys.add(k);else keys.delete(k);
 }
 window.addEventListener('keydown',e=>key(e,true));window.addEventListener('keyup',e=>key(e,false));
 window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
 function rotate(x,y){yaw-=x*.0027;pitch=clamp(pitch-y*.0027,-1.35,1.35);look();}
 document.addEventListener('mousemove',e=>{if(orbit&&!paused&&previousLock)rotate(e.movementX,e.movementY);});
 host.addEventListener('pointerdown',e=>{
  if(!orbit||paused||previousLock)return;
  host.setPointerCapture(e.pointerId);
  const point={id:e.pointerId,x:e.clientX,y:e.clientY};
  if(e.pointerType==='touch'&&e.clientX<window.innerWidth*.45){stick=point;return;}
  if(e.pointerType==='touch'){
   if(e.timeStamp-lastTap<300&&lastTap)jump=.14;
   lastTap=e.timeStamp;
  }
  drag=point;
 });
 host.addEventListener('pointermove',e=>{
  if(!orbit||paused||previousLock)return;
  if(stick?.id===e.pointerId){
   stick.side=clamp((e.clientX-stick.x)/46,-1,1);stick.forward=clamp((stick.y-e.clientY)/46,-1,1);
   stick.sprint=stick.y-e.clientY>85;return;
  }
  if(drag?.id!==e.pointerId)return;
  rotate(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
 });
 host.addEventListener('lostpointercapture',e=>{
  if(e.pointerId===drag?.id)drag=null;
  if(e.pointerId===stick?.id)stick=null;
 });
 return {get active(){return !!orbit;},get paused(){return paused;},move,pause,resume,exit};
}
