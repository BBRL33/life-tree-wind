// Build rounded footprints once on entry, in the rendered scene's coordinates.
// The hull and deck have explicit dimensions so oars and pilings don't block movement.
export function collectWalkShapes(T,scene,range=115){
 const shapes=[],matrix=new T.Matrix4(),center=new T.Vector3(),size=new T.Vector3();
 scene.updateMatrixWorld(true);
 function add(m,geometry,kind,part,volume){
  const e=m.elements;
  if(volume){
   size.set(volume[3],volume[4],volume[5]);center.set(0,size.y/2,0);
  }else if(kind==='pier'){center.set(0,.15,-1.91);size.set(1.3,.59,4.82);}
  else if(kind==='boat'){center.set(0,.04,0);size.set(3.34,.4,1.2);}
  else if(kind==='trunk'){center.set(0,.42,0);size.set(.17,.84,.17);}
  else{
   if(!geometry.boundingBox)geometry.computeBoundingBox();
   geometry.boundingBox.getCenter(center);geometry.boundingBox.getSize(size);
  }
  center.applyMatrix4(m);
  const x=center.x,z=center.z;
  const w=.5*size.x*Math.hypot(e[0],e[1],e[2]),d=.5*size.z*Math.hypot(e[8],e[9],e[10]);
  const h=.5*(Math.abs(e[1])*size.x+Math.abs(e[5])*size.y+Math.abs(e[9])*size.z);
  const radius=Math.hypot(w,d);
  const shelf=kind==='box'&&Math.min(w,d)>.15&&Math.max(w,d)<3.2&&h>.014&&center.y+h>.18;
  if(Math.hypot(x,z)>range+radius+.5||!volume&&((h<.087&&!shelf)||w+d<.06))return;
  // Sample upright walls, boxes, posts and trunks individually. Thin horizontal
  // tiles, roof slopes and decorative trim aren't standing obstacles.
  if(!volume&&(kind==='box'||kind==='post')){
   if(Math.abs(e[5])<.97*Math.hypot(e[1],e[5],e[9])||Math.max(w,d)>44)return;
   if(h<.16&&Math.min(w,d)<.08)return;
  }
  const angle=Math.atan2(e[2],e[0]),round=Math.min(w,d)*(['pier','box','bridge','tread','platform'].includes(kind)?.06:1);
  shapes.push({kind,part,x,z,halfWidth:w,cs:Math.cos(angle),sn:Math.sin(angle),w:w-round,d:d-round,r:round+.24,
   top:center.y+h,bottom:center.y-h,reach:radius+.35});
 }
 function visit(o,source){
  if(!o.visible)return;
  const part=o.userData.walkPart||source;
  if(o.userData.walkVolumes){
   for(const v of o.userData.walkVolumes){
    matrix.makeRotationY(v[7]||0).setPosition(v[0],v[1],v[2]).premultiply(o.matrixWorld);
    add(matrix,null,v[6],part,v);
   }
   return;
  }
  if(o.userData.walkShape){add(o.matrixWorld,null,o.userData.walkShape,part||o.userData.walkShape);return;}
  for(const child of o.children)visit(child,part);
  if(!o.isMesh)return;
  const g=o.geometry;
  if(g.userData.walkTrunks){
   for(const [x,y,z,h,w] of g.userData.walkTrunks){
    matrix.makeScale(w,h,w).setPosition(x,y,z).premultiply(o.matrixWorld);
    add(matrix,g,'trunk',part);
   }
   return;
  }
  const kind=g.userData.walkRock||o.userData.walkRock?'rock':g.userData.walkTree?'trunk':
   g.userData.walkKind||o.userData.walkKind||
   (g.type==='BoxGeometry'||g.type==='ExtrudeGeometry'?'box':
    g.type==='CylinderGeometry'||g.type==='LatheGeometry'?'post':null);
  if(!kind||o.material?.wireframe||o.material?.userData?.paving)return;
  if(!o.isInstancedMesh){add(o.matrixWorld,g,kind,part);return;}
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld);add(matrix,g,kind,part);
  }
 }
 visit(scene);
 return shapes;
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const directions={w:'w',a:'a',s:'s',d:'d',arrowup:'w',arrowleft:'a',arrowdown:'s',arrowright:'d'};
// Index nearby footprints so the outer forest costs nothing on a city street.
const cell=v=>Math.floor(v/4),cellId=(x,z)=>x*1024+z;
function indexShapes(shapes){
 const grid=new Map();
 for(const s of shapes){
  for(let x=cell(s.x-s.reach);x<=cell(s.x+s.reach);x++)
   for(let z=cell(s.z-s.reach);z<=cell(s.z+s.reach);z++){
    const key=cellId(x,z);
    if(!grid.has(key))grid.set(key,[]);
    grid.get(key).push(s);
   }
 }
 return grid;
}
const trunkRadius=1.15,maxSlope=.94;
// A standing jump rises about 54 cm in a quarter second. A swimmer needs
// a higher boost to clear the edge of a pier from below the waterline.
const standing=1.62,walkSpeed=3.28,runSpeed=5.84,gravity=17.6,jumpSpeed=4.35,swimJumpSpeed=7.6;
export function createWalker({camera,controls,host,surface,blocked,site,ground,activate,deactivate=()=>{},pose=()=>{},colliders=()=>[],splash=()=>{}}){
 const get=id=>document.getElementById(id);
 const button=get('walk'),hints=get('walkHints'),menu=get('pauseMenu'),keys=new Set();
 const keyboard='WASD to move · Shift to sprint · Space to jump · Esc to pause';
 const mobile='Drag left to move, right to look · Double-tap to jump';
 let orbit=null,paused=false,shapes=new Map(),yaw=0,pitch=0,previousLock=false;
 let vx=0,vz=0,vy=0,feet=0,grounded=true,water=false,phase=0,bob=0,jump=0;
 let stepLag=0,landing=0,landingTime=0,depth=0,onDeck=false;
 // Use the resolved ground, including steps and piers. Sample nearby ground
 // separately under each boot so a planted sole can follow uneven terrain.
 function footing(x,z){
  if(onDeck||!grounded||depth>.45)return feet;
  const f=level(x,z);
  return f?clamp(f.y,feet-.18,feet+.22):feet;
 }
 function animate(dt,dx,dz){
  pose({dt,x:camera.position.x,z:camera.position.z,eye:camera.position.y,feet,
   yaw,pitch,dx,dz,vy,grounded,depth,footing,travelPhase:phase});
 }
 let drag=null,stick=null,lastTap=0,timer,hadLock=false,lockRequest=0,wakeDistance=0;
 function limit(){
  const {pl,painted,variant,mapRadius=230}=site();
  if(painted)return 6;
  if(pl.roof)return Math.hypot(8.45,7.5);
  if(pl.cave)return variant==='backrooms'?17.4:8.35;
  if(pl.built)return 7.3;
  if(pl.id==='greenhouse')return 8;
  if(pl.id==='skyland')return 4.95;
  return Math.min(mapRadius*.5,pl.urban?104:Infinity);
 }
 function level(x,z){
  if(blocked(x,z))return null;
  const soil=surface(x,z);
  if(!Number.isFinite(soil.height))return null;
  if(Number.isFinite(soil.water)&&soil.height<soil.water){
   if(site().frozen)return {y:ground+soil.water,wet:false};
   return {y:ground+Math.max(soil.height,soil.water-1.04),wet:true,line:ground+soil.water};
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
  lockRequest++;previousLock=false;
  if(document.pointerLockElement===host)document.exitPointerLock();
  document.body.classList.remove('mouse-locked');
 }
 function lock(){
  const request=++lockRequest;
  const fallback=()=>{if(request===lockRequest)lockFailed();};
  if(window.matchMedia?.('(pointer: coarse)').matches){notify(mobile);return;}
  if(!host.requestPointerLock){fallback();return;}
  notify(keyboard);
  try{host.requestPointerLock()?.catch(fallback);}catch{fallback();}
 }
 function lockFailed(){
  if(!orbit||paused||document.pointerLockElement===host)return;
  // Some browsers briefly reject a new lock after a native Escape. Keep a
  // user-gesture path back into mouse look instead of silently losing it.
  if(hadLock){
   pause();
   get('pauseHint').textContent='Mouse capture was released. Select Resume walk to try again.';
  }else notify('Drag to look · '+keyboard);
 }
 function pause(){
  if(!orbit||paused)return;
  paused=true;reset();unlock();hints.hidden=true;
  get('pauseTitle').textContent='Walk paused';
  get('pauseHint').textContent=window.matchMedia?.('(pointer: coarse)').matches?mobile:keyboard;
  get('resumeWalk').textContent='Resume walk';get('exitWalk').hidden=false;
  menu.setAttribute('closedby','none');menu.showModal();
 }
 function closePause(){
  paused=false;
  if(menu.open)menu.close();
  menu.removeAttribute?.('closedby');
 }
 function resume(){
  if(!paused||!orbit)return;
  closePause();lock();
 }
 // A second native Escape can force-close even a cancelled dialog.
 menu.addEventListener?.('cancel',e=>{if(paused)e.preventDefault();});
 menu.addEventListener?.('close',()=>{
  if(orbit&&paused&&!menu.open)menu.showModal();
 });
 function exit(){
  if(!orbit)return;
  closePause();
  clearTimeout(timer);reset();unlock();hadLock=false;hints.hidden=true;
  camera.position.copy(orbit.position);controls.target.copy(orbit.target);
  camera.fov=orbit.fov;camera.near=orbit.near;controls.enabled=true;
  orbit=null;shapes.clear();controls.update();deactivate();camera.updateProjectionMatrix();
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
  if(radius<trunkRadius)slide(p,p.x/radius,p.z/radius,trunkRadius-radius,true);
  const edge=limit();
  if(radius>edge)slide(p,-p.x/radius,-p.z/radius,radius-edge,false);
  let deck=-Infinity;
  for(const s of shapes.get(cellId(cell(p.x),cell(p.z)))||[]){
   const dx=p.x-s.x,dz=p.z-s.z;
   if(Math.abs(dx)>s.reach||Math.abs(dz)>s.reach||!spawn&&feet+standing<s.bottom)continue;
   const a=dx*s.cs+dz*s.sn,b=dz*s.cs-dx*s.sn;
   const u=a-clamp(a,-s.w,s.w),v=b-clamp(b,-s.d,s.d),dist=Math.hypot(u,v);
   if(dist>=s.r)continue;
   if(spawn){
    const soil=level(p.x,p.z);
    if(soil&&(s.bottom>soil.y+standing+.2||s.top<=soil.y+.04))continue;
    return null;
   }
   const top=s.kind==='bridge'?s.top+.55*Math.cos(Math.min(1,Math.abs(a)/s.halfWidth)*Math.PI*.5):s.top;
   const step=s.kind==='pier'||s.kind==='platform'?.54:s.kind==='bridge'?.43:.29;
   if(feet+(grounded?step:.02)>=top){
    deck=Math.max(deck,top);continue;
   }
   const na=dist?u/dist:0,nb=dist?v/dist:1;
   slide(p,na*s.cs-nb*s.sn,na*s.sn+nb*s.cs,s.r-dist,!!(dist&&(!s.w||u)&&(!s.d||v)));
  }
  const soil=level(p.x,p.z);
  if(soil&&deck>soil.y)return {y:deck,wet:false,deck:true};
  return soil;
 }
 // Start a short step from the trunk, facing it. Probe the approach as
 // well as the standing spot so a fence or steep bank isn't between them.
 function findEntry(){
  let nearest,wet;
  const edge=limit();
  for(const r of [2,1.65,1.3,2.25,2.5,3,4.5,6.2]){
   if(r>edge)continue;
   if(r>2.5&&(nearest||wet))break;
   for(let i=0;i<32;i++){
    const angle=.24+i*Math.PI/16,x=Math.sin(angle),z=Math.cos(angle);
    const sample=d=>resolve({x:x*d,z:z*d},true);
    let floor=sample(r);
    if(!floor)continue;
    const spot={x:x*r,z:z*r,...floor,angle};
    if(floor.wet){wet??=spot;continue;}
    nearest??=spot;
    const steps=Math.ceil((r-trunkRadius)/.15),step=(r-trunkRadius)/steps;
    for(let j=1;j<=steps;j++){
     const next=sample(j===steps?trunkRadius:r-step*j);
     if(!next||next.wet||Math.abs(next.y-floor.y)>step*maxSlope)break;
     if(j===steps)return spot;
     floor=next;
    }
   }
  }
  // Raised planters can surround the entire base. Stay beside the rim
  // or in nearby water instead of moving the visitor to a distant bank.
  return nearest||wet;
 }
 function start(){
  shapes=indexShapes(colliders(limit()));wakeDistance=0;
  const entry=findEntry();
  if(!entry){notify('No clear walking area here.');return;}
  activate();reset();
  orbit={position:camera.position.clone(),target:controls.target.clone(),fov:camera.fov,near:camera.near};
  controls.enabled=false;camera.fov=68;camera.near=.045;
  feet=entry.y;water=entry.wet;depth=water?entry.line-feet:0;onDeck=false;grounded=true;vy=phase=bob=stepLag=landing=landingTime=0;
  camera.position.set(entry.x,feet+standing,entry.z);yaw=entry.angle;pitch=.19;
  look();animate(0,0,0);camera.updateProjectionMatrix();
  button.setAttribute('aria-pressed','true');button.textContent='Pause';
  document.body.classList.add('walking');lock();
 }
 function advance(dt){
  const p=camera.position,x=p.x,z=p.z,wasWet=water;
  const forward=Number(keys.has('w'))-Number(keys.has('s'))+(stick?.forward||0);
  const side=Number(keys.has('d'))-Number(keys.has('a'))+(stick?.side||0);
  const sprint=keys.has('shift')||stick?.sprint;
  const speed=(water?2.34:sprint?runSpeed:walkSpeed)/Math.max(1,Math.hypot(side,forward));
  const response=1-Math.exp(-dt*(grounded?(forward||side?10:14):3.5));
  vx+=((side*Math.cos(yaw)-forward*Math.sin(yaw))*speed-vx)*response;
  vz+=((-forward*Math.cos(yaw)-side*Math.sin(yaw))*speed-vz)*response;
  if(jump>0&&grounded){vy=water?swimJumpSpeed:jumpSpeed;grounded=false;jump=0;}
  jump-=dt;
  p.x+=vx*dt;p.z+=vz*dt;
  let floor=resolve(p,false);
  let from;
  function steep(f){
   if(!f)return true;
   if(water&&!f.deck){
    from??=level(x,z);
    if(f.wet||f.y<=from?.line+.26)return false;
   }
   if(f.y>feet+.56)return true;
   if(f.deck||grounded&&f.y<=feet+.0001)return false;
   // A per-frame height limit alone lets tiny steps climb near-vertical
   // faces. Compare the rise to horizontal travel, including during jumps.
   from??=level(x,z);
   if(!from)return true;
   const distance=Math.hypot(p.x-x,p.z-z),rise=f.y-from.y;
   if(rise<=.000001||distance<.00001)return false;
   if(rise<=distance*maxSlope){
    // Check across the direction of travel too. A shallow diagonal along
    // a cliff must not let repeated jumps climb the same steep face.
    const dx=.14*(p.x-x)/distance,dz=.14*(p.z-z)/distance;
    const left=level(p.x-dz,p.z+dx),right=level(p.x+dz,p.z-dx);
    const cross=Math.max(0,(left?.y??f.y)-f.y,(right?.y??f.y)-f.y)/.14;
    return Math.hypot(rise/distance,cross)>1;
   }
   // A curb or low bank is a step only if it levels out beyond the lip.
   if(distance<.0001||rise<.12||rise>.3)return true;
   const ahead=level(p.x+(p.x-x)*.22/distance,p.z+(p.z-z)*.22/distance);
   return !ahead||ahead.y>f.y+.125;
  }
  // Keep the free axis at a building wall or a sharp terrain boundary.
  if(steep(floor)){
   const nextZ=p.z;p.z=z;floor=resolve(p,false);
   if(steep(floor)){
    p.x=x;p.z=nextZ;vx=0;floor=resolve(p,false);
    if(steep(floor)){p.x=x;p.z=z;vz=0;floor=resolve(p,false);}
   }else vz=0;
  }
  if(!floor){p.x=x;p.z=z;return;}
  const wasGrounded=grounded,oldFeet=feet;
  feet+=vy*dt-.5*gravity*dt*dt;
  vy-=gravity*dt;
  const impact=-vy;
  grounded=feet<=floor.y||(wasGrounded&&feet-floor.y<.16);
  if(grounded){feet=floor.y;vy=0;}
  water=floor.wet&&grounded;
  depth=water?floor.line-feet:0;onDeck=!!floor.deck;
  // Smooth steps and curbs only. In flight the eye follows the ballistic arc.
  if(grounded&&wasGrounded)stepLag+=oldFeet-feet;
  stepLag*=Math.exp(-21*dt);
  const stride=Math.hypot(p.x-x,p.z-z);
  if(water){
   wakeDistance+=stride;
   if(!wasWet||wakeDistance>=.66){
    splash(p.x,p.z,wasWet?.72:clamp(.85+impact*.08,.85,1.6));
    wakeDistance=0;
   }
  }
  // Same cadence as the feet. A stride advances the camera through one
  // weight transfer without tying the number of steps to frame rate.
  const run=clamp((stride/dt-walkSpeed)/(runSpeed-walkSpeed),0,1);
  if(grounded&&depth<.65)phase=(phase+stride*Math.PI/(1.82+.29*run))%(2*Math.PI);
  const bobOn=window.DodonaUI?.bobbing?.()!==false;
  const amplitude=bobOn&&grounded&&!water?Math.min(1.45,stride/(walkSpeed*dt))*.032:0;
  bob+=(amplitude-bob)*(1-Math.exp(-dt*12));
  // Knee compression and a small rebound move the eye, never the collider.
  if(!bobOn||!grounded||window.DodonaUI?.reduced?.())landing=0;
  else if(!wasGrounded){
   landing=clamp((impact-1)*.052,0,.235)*(water?.45:1);
   landingTime=0;
  }
  let dip=0;
  if(landing){
   landingTime+=dt;
   dip=landing*Math.exp(-13*landingTime)*Math.sin(17*landingTime);
   if(landingTime>.55)landing=0;
  }
  p.y=feet+standing+stepLag-bob*Math.cos(phase*2-.32-1.4*run)-dip;
 }
 function move(dt){
  if(!orbit||paused||dt<=0)return;
  const {x,z}=camera.position;
  const elapsed=Math.min(dt,.12),steps=Math.ceil(elapsed*90);
  for(let i=0;i<steps;i++)advance(elapsed/steps);
  look();animate(elapsed,camera.position.x-x,camera.position.z-z);
 }
 button.disabled=false;button.onclick=()=>orbit?pause():start();
 document.addEventListener('pointerlockchange',()=>{
  const locked=document.pointerLockElement===host;
  if(locked&&(!orbit||paused)){unlock();return;}
  document.body.classList.toggle('mouse-locked',locked);
  if(locked)hadLock=true;
  if(!locked&&previousLock)pause();
  previousLock=locked;
 });
 document.addEventListener('pointerlockerror',lockFailed);
 function key(e,on){
  if(!orbit)return;
  if(e.key==='Escape'){e.preventDefault();if(on&&!paused&&!e.repeat)pause();return;}
  if(paused||on&&(e.altKey||e.ctrlKey||e.metaKey))return;
  if(e.code==='Space'||e.key===' '){
   e.preventDefault();if(on&&!e.repeat)jump=.14;return;
  }
  const k=e.key==='Shift'?'shift':directions[e.key.toLowerCase()];
  if(!k)return;
  e.preventDefault();if(on)keys.add(k);else keys.delete(k);
 }
 window.addEventListener('keydown',e=>key(e,true));window.addEventListener('keyup',e=>key(e,false));
 window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
 function rotate(x,y){
  const rate=.0027*(window.DodonaUI?.sensitivity?.()??1);
  yaw-=x*rate;pitch=clamp(pitch-y*rate,-1.35,1.35);look();
 }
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
