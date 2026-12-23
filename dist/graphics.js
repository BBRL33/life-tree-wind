import {createUnderstory} from './understory.js?v=100';
// The scene owns simulation, growth and camera. Each backend owns its surface.
export const presets={
 low:   {ratio:.86,pixels:1100000,shadow:1024,mirror:320,density:.46,steps:8,fps:30},
 medium:{ratio:1.16,pixels:2000000,shadow:1536,mirror:512,density:.78,steps:12,fps:45},
 high:  {ratio:1.65,pixels:3200000,shadow:2048,mirror:768,density:1,steps:20,fps:60},
 ultra: {ratio:2.25,pixels:5500000,shadow:3072,mirror:1024,density:1.42,steps:28,fps:60},
};
const levels=Object.keys(presets);
export async function initGraphics(T){
 const engine=document.getElementById('graphicsEngine'),quality=document.getElementById('graphicsQuality');
 const badge=document.getElementById('graphicsBadge'),status=document.getElementById('graphicsStatus');
 const storageKey='life-tree.graphics.1';
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(storageKey))||{};}catch{}
 if(['gl','gpu','auto'].includes(saved.engine))engine.value=saved.engine;
 if([...levels,'auto'].includes(saved.quality))quality.value=saved.quality;
 let level=matchMedia('(max-width: 820px)').matches?1:2,active,gl,gpu,reason='',pending=0;
 let frames=0,total=0,slow=0,fast=0,last=0,activeFrames=0,activate;
 function info(){
  const name=quality.value==='auto'?levels[level]:quality.value;
  return {name,...presets[name]};
 }
 function describe(){
  const label=active===gpu&&gpu?'WebGPU':'WebGL 2',q=info().name;
  badge.textContent=active?label+' · '+q:'Unavailable';
  status.textContent=active?reason+label+' is active. '+(quality.value==='auto'?'Detail adapts to frame times.':'Quality is fixed at '+q+'.'):'No compatible 3D renderer. Plan is still available.';
 }
 function webgl(){return gl??=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}
 function change(next){
  const old=active;active=next;
  last=frames=total=slow=fast=activeFrames=0;
  describe();activate?.(active,old);
 }
 function fallback(){
  let renderer;
  try{renderer=webgl();}catch(e){console.warn(e);}
  change(renderer||null);
 }
 function failed(error){
  console.warn('Dodona WebGPU fallback',error);
  const lost=gpu;gpu=null;
  if(lost&&active===lost){reason='WebGPU stopped responding. ';fallback();}
  lost?.dispose();
 }
 async function startGPU(ticket){
  // Shader initialization can stall on a driver that advertises support.
  // A late device must never take over from the chosen fallback.
  let timer,expired=false,candidate;
  const timeout=new Promise((_,reject)=>{
   timer=setTimeout(()=>{expired=true;reject(Error('WebGPU startup timed out'));},12000);
  });
  const start=async()=>{
   const {createStage}=await import('./gpu-stage.js?v=100');
   if(expired||ticket!==pending)return;
   candidate=await createStage(T,e=>{if(gpu&&candidate===gpu)failed(e);});
   if(expired||ticket!==pending){candidate.dispose();return;}
   return candidate;
  };
  try{return await Promise.race([start(),timeout]);}finally{clearTimeout(timer);}
 }
 async function choose(){
  const ticket=++pending;
  try{localStorage.setItem(storageKey,JSON.stringify({engine:engine.value,quality:quality.value}));}catch{}
  reason='';
  if(engine.value!=='gl'){
   try{
    status.textContent='Checking WebGPU support…';
    if(!navigator.gpu)throw new Error('No WebGPU API');
    if(!gpu){
     const candidate=await startGPU(ticket);
     if(ticket!==pending||!candidate)return;
     gpu=candidate;
    }
    change(gpu);return;
   }catch(e){
    if(ticket!==pending)return;
    reason='WebGPU unavailable. ';
    console.info('Using WebGL 2',e.message);
   }
  }
  fallback();
 }
 engine.onchange=quality.onchange=choose;
 document.getElementById('graphicsReset').onclick=()=>{engine.value=quality.value='auto';choose();};
 await choose();
 return {createUnderstory,get renderer(){return active;},info,failed,connect(fn){activate=fn;},
  sample(time,busy=true){
   if(quality.value!=='auto'||document.hidden)return;
   const dt=time-last;last=time;
   if(dt<=0||dt>1500)return;
   if(busy)activeFrames++;
   frames++;total+=Math.min(dt,150);
   if(total<2300)return;
   const avg=total/frames,interacting=activeFrames>frames*.72;
   frames=total=activeFrames=0;
   // At 60 Hz both the 30 and 45 fps caps can yield 33 ms intervals.
   // Idle frames must never trigger a spurious promotion.
   slow=avg>46?slow+1:0;
   if(interacting)fast=avg<35?fast+1:0;
   // Two slow windows to back off, four fast ones to increase detail.
   if(slow>=2&&level>0){level--;change(active);}
   else if(fast>=4&&level<2){level++;change(active);}
  }
 };
}
