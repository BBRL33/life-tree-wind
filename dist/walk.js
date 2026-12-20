// The walker samples the same height function as the scenery. Use short steps
// and resolve one axis at a time to slide along a building or shoreline.
export function createWalker({camera,controls,host,surface,blocked,site,ground,activate}){
 const button=document.getElementById('walk'),pad=document.getElementById('walkPad');
 const hints=document.getElementById('walkHints'),keys=new Set(),touches=new Map();
 let orbit=null,yaw=0,pitch=0,drag=null,floor=0;
 const direction={w:'w',a:'a',s:'s',d:'d',arrowup:'w',arrowleft:'a',arrowdown:'s',arrowright:'d'};
 const held=k=>keys.has(k)||Array.from(touches.values()).includes(k);
 function level(x,z){
  const {pl,painted}=site(),r=Math.hypot(x,z);
  const limit=painted?4:pl.interior?5:pl.cave?7.5:pl.built?5:pl.roof?7:pl.id==='greenhouse'?6:pl.urban?30:pl.isle?pl.isle:pl.id==='skyland'?4.5:18;
  if(r<1.15||r>limit||blocked(x,z))return null;
  const soil=surface(x,z);
  if(!soil.land&&!pl.urban)return null;
  if(!Number.isFinite(soil.height))return null;
  return ground+soil.height;
 }
 function look(){
  camera.rotation.set(pitch,yaw,0,'YXZ');
  controls.target.set(0,0,-4).applyQuaternion(camera.quaternion).add(camera.position);
 }
 function move(dt){
  if(!orbit)return;
  const forward=Number(held('w'))-Number(held('s')),side=Number(held('d'))-Number(held('a'));
  const distance=Math.min(.06,dt)*2.45/Math.max(1,Math.hypot(side,forward));
  const dx=(side*Math.cos(yaw)-forward*Math.sin(yaw))*distance;
  const dz=(-forward*Math.cos(yaw)-side*Math.sin(yaw))*distance;
  const p=camera.position;
  function step(x,z){
   const value=level(x,z);
   if(value===null||Math.abs(value-floor)>.3)return;
   p.x=x;p.z=z;floor=value;
  }
  if(dx)step(p.x+dx,p.z);
  if(dz)step(p.x,p.z+dz);
  p.y+=(floor+1.62-p.y)*(1-Math.exp(-dt*12));look();
 }
 function reset(){keys.clear();touches.clear();drag=null;}
 function toggle(){
  reset();
  if(orbit){
   camera.position.copy(orbit.position);controls.target.copy(orbit.target);
   camera.fov=orbit.fov;camera.near=orbit.near;controls.enabled=true;
   orbit=null;controls.update();
  }else{
   let start=null;
   for(const radius of [6.2,4.5,3,2,1.3]){
    for(let i=0;i<24;i++){
     const angle=.24+i*Math.PI/12,x=Math.sin(angle)*radius,z=Math.cos(angle)*radius;
     const y=level(x,z);
     if(y!==null){start={x,y,z,angle};break;}
    }
    if(start)break;
   }
   if(!start){button.textContent='No walking area';return;}
   activate();
   orbit={position:camera.position.clone(),target:controls.target.clone(),fov:camera.fov,near:camera.near};
   controls.enabled=false;
   camera.fov=68;camera.near=.045;
   floor=start.y;camera.position.set(start.x,floor+1.62,start.z);yaw=start.angle;pitch=.19;
   look();
  }
  camera.updateProjectionMatrix();
  document.body.classList.toggle('walking',!!orbit);
  button.setAttribute('aria-pressed',String(!!orbit));button.textContent=orbit?'Exit walk':'Walk';
  hints.hidden=pad.hidden=!orbit;
 }
 button.disabled=false;button.onclick=toggle;
 const key=(e,on)=>{
  if(!orbit||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'&&on){toggle();return;}
  const k=direction[e.key.toLowerCase()];if(!k)return;
  e.preventDefault();if(on)keys.add(k);else keys.delete(k);
 };
 window.addEventListener('keydown',e=>key(e,true));window.addEventListener('keyup',e=>key(e,false));
 window.addEventListener('blur',reset);document.addEventListener('visibilitychange',reset);
 host.addEventListener('pointerdown',e=>{
  if(!orbit||drag)return;
  host.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 host.addEventListener('pointermove',e=>{
  if(!orbit||drag?.id!==e.pointerId)return;
  yaw-=(e.clientX-drag.x)*.004;
  pitch=Math.max(-1.35,Math.min(1.35,pitch-(e.clientY-drag.y)*.004));
  drag.x=e.clientX;drag.y=e.clientY;look();
 });
 host.addEventListener('lostpointercapture',e=>{if(e.pointerId===drag?.id)drag=null;});
 for(const b of pad.querySelectorAll('button')){
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touches.set(e.pointerId,b.dataset.step);};
  b.onlostpointercapture=e=>touches.delete(e.pointerId);
 }
 return {get active(){return !!orbit;},move};
}
