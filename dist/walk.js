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
// Small tolerance for finite differences at the 80 degree boundary.
const trunkRadius=1.15,maxSlope=Math.tan(80*Math.PI/180)+1e-6;
 // 1.16 m of clearance on land. Keep the boost from the water
 // sufficient to reach a pier from below the surface.
 const standing=1.62,walkSpeed=3.28,runSpeed=5.84,gravity=17.6,jumpSpeed=6.4,swimJumpSpeed=8.05;
export function createWalker({camera,controls,host,surface,blocked,site,ground,activate,deactivate=()=>{},pose=()=>{},contact,colliders=()=>[],splash=()=>{}}){
 const get=id=>document.getElementById(id);
 const button=get('walk'),hints=get('walkHints'),menu=get('pauseMenu'),keys=new Set();
 const keyboard='WASD to move · Shift to sprint · Space to jump · Esc to pause';
 const mobile='Drag left to move, right to look · Double-tap to jump';
 let orbit=null,paused=false,shapes=new Map(),yaw=0,pitch=0,previousLock=false;
 let vx=0,vz=0,vy=0,feet=0,grounded=true,water=false,phase=0,bob=0,jump=0;
 let supportY=0,launchY=0,grace=0,launched=false,touchdown=0;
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
   yaw,pitch,dx,dz,vy,grounded,depth,footing,travelPhase:phase,launched,touchdown,
   clearance:Math.max(0,feet-supportY),jumpSpeed});
  touchdown=0;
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
 // Return a contact without moving the player. Each footprint already
 // includes the radius of the walker. Only a clear top can support a foot.
 function probe(x,z,spawn=false){
  const radius=Math.hypot(x,z)||.0001;
  if(radius<trunkRadius-1e-7)return {nx:x/radius,nz:z/radius,round:true};
  if(radius>limit())return {nx:-x/radius,nz:-z/radius};
  const soil=level(x,z);
  if(!soil)return boundary(x,z);
  let deck=-Infinity,ceiling=Infinity;
  for(const s of shapes.get(cellId(cell(x),cell(z)))||[]){
   const dx=x-s.x,dz=z-s.z;
   if(Math.abs(dx)>s.reach||Math.abs(dz)>s.reach)continue;
   const a=dx*s.cs+dz*s.sn,b=dz*s.cs-dx*s.sn;
   const u=a-clamp(a,-s.w,s.w),v=b-clamp(b,-s.d,s.d),dist=Math.hypot(u,v);
   if(dist>=s.r)continue;
   if(spawn){
    if(s.bottom>soil.y+standing+.2||s.top<=soil.y+.04)continue;
    return {};
   }
   if(s.bottom>=feet+standing-.0001){ceiling=Math.min(ceiling,s.bottom);continue;}
   const top=s.kind==='bridge'?s.top+.55*Math.cos(Math.min(1,Math.abs(a)/s.halfWidth)*Math.PI*.5):s.top;
   const step=s.kind==='pier'||s.kind==='platform'?.54:s.kind==='bridge'?.43:.29;
   if(top<=feet+(grounded?step:.0001)){
    deck=Math.max(deck,top);continue;
   }
   const na=dist?u/dist:0,nb=dist?v/dist:1;
   return {nx:na*s.cs-nb*s.sn,nz:na*s.sn+nb*s.cs,round:!s.w&&!s.d};
  }
  if(deck>soil.y)return {y:deck,wet:false,deck:true,ceiling};
  soil.ceiling=ceiling;
  // Keep support while any part of the footprint still rests on a lip.
  // Only sample below the feet so this can't pull a walker up a wall.
  if(!spawn&&soil.y<feet-.12){
   let support=-Infinity;
   for(const [a,b] of footprint){
    const sample=level(x+a,z+b);
    if(!sample||sample.wet||sample.y>feet+.000001||sample.y<=soil.y+.29)continue;
    // A shoulder of level ground supports weight. A sample halfway
    // up the side of a neighbouring cliff does not.
    const lip=level(x+1.25*a,z+1.25*b);
    if(lip&&Math.abs(lip.y-sample.y)<.07)support=Math.max(support,sample.y);
   }
   if(support>soil.y)return {y:support,wet:false,deck:true,ceiling};
  }
  return soil;
 }
 const footprint=Array.from({length:8},(_,i)=>[.235*Math.cos(i*Math.PI/4),.235*Math.sin(i*Math.PI/4)]);
 // Estimate the outward normal even for irregular map and cliff boundaries.
 function boundary(x,z){
  let nx=0,nz=0;
  for(const [a,b] of footprint){
   if(level(x+a*.3,z+b*.3)){nx+=a;nz+=b;}
  }
  const length=Math.hypot(nx,nz)||1;
  return {nx:nx/length,nz:nz/length};
 }
 function route(x,z,dx,dz){
  const f=probe(x,z);
  if(f.y===undefined)return f;
  if(f.y+standing>f.ceiling+.0001&&f.y>feet)return {};
  if(f.deck||f.y<=(grounded?feet:Math.min(feet,launchY))+1e-8||water&&f.y<=feet+depth+.26)return f;
  const distance=Math.hypot(dx,dz);
  if(distance<1e-10)return f;
  const rise=f.y-feet;
  // A local gradient catches diagonal approaches that make an almost
  // vertical incline appear gentle. A discontinuous low curb is a step.
  const h=.014;
  const sx=((level(x+h,z)?.y??f.y)-(level(x-h,z)?.y??f.y))/(2*h);
  const sz=((level(x,z+h)?.y??f.y)-(level(x,z-h)?.y??f.y))/(2*h);
  const grade=Math.hypot(sx,sz);
  const nx=grade>1e-5?-sx/grade:-dx/distance,nz=grade>1e-5?-sz/grade:-dz/distance;
  // Sample into the slope as well. Centred differences halve the gradient
  // where the base of a sheer face meets level ground.
  const uphill=level(x-h*nx,z-h*nz);
  const steep=grade>maxSlope||uphill&&uphill.y-f.y>h*maxSlope;
  if(!grounded){
   // Fly over the lip once the boots clear it. A steep face itself
   // cannot act as a launch pad for a second jump.
   if(rise<=0&&(!steep||level(x-.23*nx,z-.23*nz)?.y<=feet))return f;
  }else{
   if(!steep&&rise<=distance*maxSlope&&(rise<=.29||grade>.5))return f;
   if(rise>.065&&rise<=.29){
    const beyond=level(x-.22*nx,z-.22*nz);
    if(beyond&&beyond.y<=f.y+.06)return f;
   }
  }
  return {nx,nz};
 }
 // Sweep each short substep to the first obstruction. Only the unspent
 // distance can slide. Multiple contacts close a corner without pushing
 // the body into the opposite wall or accelerating it sideways.
 function travel(p,dx,dz,steering){
  let floor=probe(p.x,p.z),first;
  if(floor.y===undefined)return null;
  for(let pass=0;pass<3;pass++){
   const length=Math.hypot(dx,dz);
   if(length<1e-7)break;
   let hit=route(p.x+dx,p.z+dz,dx,dz);
   if(hit.y!==undefined){
    // Keep the speed along the ground finite even on a very steep ramp.
    const rise=hit.y-floor.y;
    if(grounded&&!hit.deck&&!floor.deck&&Math.abs(rise)>length*.35&&Math.abs(rise)<=length*maxSlope){
     const factor=length/Math.hypot(length,rise);
     dx*=factor;dz*=factor;
     hit=route(p.x+dx,p.z+dz,dx,dz);
     if(hit.y===undefined)break;
    }
    p.x+=dx;p.z+=dz;floor=hit;break;
   }
   let lo=0,hi=1;
   for(let j=0;j<9;j++){
    const mid=(lo+hi)*.5;
    const check=route(p.x+mid*dx,p.z+mid*dz,mid*dx,mid*dz);
    if(check.y!==undefined){lo=mid;floor=check;}
    else{hi=mid;hit=check;}
   }
   p.x+=dx*lo;p.z+=dz*lo;
   const {nx,nz}=hit;
   if(!nx&&!nz)break;
   const inward=dx*nx+dz*nz;
   if(inward>=-1e-8)break;
   const normalSpeed=vx*nx+vz*nz;
   if(normalSpeed<0){vx-=normalSpeed*nx;vz-=normalSpeed*nz;}
   let tangent=dz*nx-dx*nz;
   // A centred approach can steer around a single round trunk. Use a
   // fraction of requested travel only, never add sideways momentum.
   if(!pass&&hit.round&&Math.abs(tangent)<steering*.20){
    tangent=(tangent<-.000001?-1:1)*steering*.20;
   }
   dx=-nz*tangent*(1-lo);dz=nx*tangent*(1-lo);
   if(first&&dx*first.nx+dz*first.nz<0)break;
   first??=hit;
  }
  return floor;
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
    const sample=d=>{
     const spot=probe(x*d,z*d,true);
     return spot.y===undefined?null:spot;
    };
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
  grace=touchdown=0;launched=false;supportY=entry.y;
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
  if(grounded){grace=.09;launchY=feet;}
  else grace=Math.max(0,grace-dt);
  if(jump>0&&grace>0){
   vy=water?swimJumpSpeed:jumpSpeed;
   jump=grace=0;grounded=false;launched=true;stepLag=0;
  }
  jump-=dt;
  let floor=travel(p,vx*dt,vz*dt,speed*Math.hypot(side,forward)*dt);
  if(floor&&contact)contact(p,feet,standing,dt,(nx,nz,distance,share)=>{
   const moved=travel(p,nx*distance,nz*distance,0);
   if(moved)floor=moved;
   const inward=Math.min(0,vx*nx+vz*nz)*(1-share);
   vx-=nx*inward;vz-=nz*inward;
  });
  if(!floor){vx=vz=0;return;}
  const wasGrounded=grounded,oldFeet=feet;
  feet+=vy*dt-.5*gravity*dt*dt;
  vy-=gravity*dt;
  if(feet+standing>floor.ceiling){
   feet=floor.ceiling-standing;vy=Math.min(vy,0);
  }
  const impact=-vy;
  grounded=feet<=floor.y||(wasGrounded&&feet-floor.y<.16);
  if(grounded){
   if(!wasGrounded)touchdown=impact;
   feet=floor.y;vy=0;launched=false;
  }
  supportY=floor.y;water=floor.wet&&grounded;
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
